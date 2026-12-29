"""Build local Open Characters GLBs from published files. Python 3.10+."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import shutil
import struct
import urllib.request
import zipfile

from contacts import bake
from motion import repair
from geometry import add_tangents, root_meshes

ROOT = Path(__file__).resolve().parents[1]
LOCK = json.loads((ROOT / 'tools/releases.json').read_bytes())
CLIPS = set('Idle Walk Run Sit SitTalk Wave Bow Talk Cheer Nod Shake Point Clap Give SitDown StandUp'.split())
FACE = set('blink_l blink_r squint_l squint_r smile browup jaw viseme_aa viseme_E viseme_I viseme_O viseme_U viseme_PP viseme_FF angry sad surprise'.split())


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()


def unpack(data):
    magic, version, length, n, kind = struct.unpack_from('<4sIII4s', data)
    require((magic, version, length, kind) == (b'glTF', 2, len(data), b'JSON') and n % 4 == 0, 'GLB header')
    doc = json.loads(data[20:20+n])
    tail = data[20+n:]
    size, kind = struct.unpack_from('<I4s', tail)
    require(kind == b'BIN\0' and size == len(tail)-8 and size % 4 == 0, 'GLB binary length')
    require(len(doc['buffers']) == 1 and 0 <= size-doc['buffers'][0]['byteLength'] < 4, 'buffer')
    for v in doc['bufferViews']:
        require(v['buffer'] == 0 and 0 <= v.get('byteOffset', 0) <= size-v['byteLength'], 'buffer range')
    return doc, tail


def pack(doc, tail):
    raw = json.dumps(doc, separators=(',', ':'), allow_nan=False).encode()
    raw += b' ' * (-len(raw) % 4)
    return struct.pack('<4sIII4s', b'glTF', 2, 20+len(raw)+len(tail), len(raw), b'JSON') + raw + tail


def validate(doc, name):
    require(doc['skins'] and doc['meshes'], 'missing rig or mesh')
    clips = doc.get('animations', [])
    if '_lod' in name:
        require(len(clips) == 16 and {c['name'] for c in clips} == CLIPS, 'clip mismatch')
        if '_lod0' in name:
            body = next(m for m in doc['meshes'] if m['name'] == 'Body')
            require(FACE <= set(body['extras']['targetNames']), 'face controls')
    else:
        require(len(clips) == int('-' in name), 'full version clips')
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            require(0 <= p['material'] < len(doc['materials']), 'material reference')


def tune(doc):
    # Split only the shared surface. The eyes on the light rig belong to Outfit.
    for mesh in doc['meshes']:
        if mesh['name'] != 'Body':
            continue
        for prim in mesh['primitives']:
            skin = copy.deepcopy(doc['materials'][prim['material']])
            if skin['name'] != 'Character.001':
                continue
            skin['name'] = 'Skin'
            skin['normalTexture']['scale'] = .78
            skin['occlusionTexture']['strength'] = .81
            prim['material'] = len(doc['materials'])
            doc['materials'].append(skin)
    for mat in doc['materials']:
        p = mat.get('pbrMetallicRoughness', {})
        name = mat['name']
        if name == 'Hair':
            # Dielectric hair cards need back faces at the temples.
            mat['doubleSided'] = True
            p['metallicFactor'] = 0
            if mat.get('alphaMode') == 'MASK':
                p['roughnessFactor'] = .59
                mat['alphaCutoff'] = .34
        elif name in ('g_body', 'g_ears'):
            p['roughnessFactor'] = .575
        elif name in ('g_Lashes.001', 'g_Brows.001', 'Lashes'):
            p['roughnessFactor'] = .72
        elif name == 'g_lips':
            p['roughnessFactor'] = .46


def build_one(data, dest):
    doc, tail = unpack(data)
    validate(doc, dest.name)
    tune(doc)
    root_meshes(doc)
    animated = repair(doc, tail) if '_lod' in dest.name else tail
    if '_lod' in dest.name:
        animated = bake(doc, animated, dest.stem.split('_lod')[0])
    result = pack(doc, add_tangents(doc, animated))
    check, binary = unpack(result)
    require(binary[8:len(tail)] == tail[8:], 'changed binary payload')
    validate(check, dest.name)
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp = dest.with_suffix('.tmp')
    temp.write_bytes(result)
    temp.replace(dest)
    return hashlib.sha256(result).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--download', action='store_true', help='fetch missing, pinned release assets')
    parser.add_argument('--light-only', action='store_true')
    args = parser.parse_args()
    cache = ROOT / 'build/source'
    cache.mkdir(parents=True, exist_ok=True)
    out = ROOT / 'build/repaired'
    report = {}
    for name, spec in LOCK.items():
        src = cache / name
        if args.light_only and src.suffix != '.zip':
            continue
        if not src.exists() and args.download:
            temp = src.with_suffix('.part')
            with urllib.request.urlopen(spec['url'], timeout=120) as resp, temp.open('wb') as f:
                shutil.copyfileobj(resp, f)
            require(digest(temp) == spec['sha256'], 'download failed ' + name)
            temp.replace(src)
        require(src.is_file() and digest(src) == spec['sha256'], 'missing or modified source ' + name)
        if src.suffix == '.zip':
            with zipfile.ZipFile(src) as z:
                for level in range(3):
                    model = f'{src.stem}_lod{level}.glb'
                    entry, = [e for e in z.namelist() if Path(e).name == model]
                    report['light/'+model] = build_one(z.read(entry), out/'light'/model)
        else:
            report['full/'+name] = build_one(src.read_bytes(), out/'full'/name)
    for rel in ('LICENSE', 'light/CREDITS.txt', 'licenses/Handcraft-MIT.txt'):
        (out/rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT/rel, out/rel)
    for folder in ('light', 'characters', 'tools'):
        for source in (ROOT/folder).rglob('*'):
            if source.is_file() and source.suffix in {'.md', '.jpg', '.py', '.json', '.cjs'} and 'node_modules' not in source.parts:
                target = out/source.relative_to(ROOT)
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, target)
    shutil.copyfile(ROOT/'README.md', out/'README.md')
    (out/'SHA256SUMS').write_text(''.join(f'{v}  {k}\n' for k,v in sorted(report.items())), encoding='utf8')
    print(f'{len(report)} GLBs validated and built in {out}')


if __name__ == '__main__':
    main()
