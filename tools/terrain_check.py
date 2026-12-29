"""Check exported Three.js terrain poses against the rebuilt skinned meshes."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import csv
import numpy as np
from build import ROOT, unpack
from contact_check import check
from surfaces import Surface


def inspect(path):
    model = ROOT / 'build/repaired/light' / (path.stem + '.glb')
    surface = Surface(*unpack(model.read_bytes()))
    data = np.fromfile(path, dtype='<f4').reshape(240, len(surface.names), 4, 4)
    if not np.isfinite(data).all():
        raise ValueError(path)
    matrices = data.transpose(0, 1, 3, 2)[:, :, :3]
    results = []
    for hand in (True, False):
        samples = check(surface, matrices, np.arange(240), hand)
        results.extend([len(samples), sum(bool(len(points)) for points in samples.values())])
    return [path.stem, *results]


if __name__ == '__main__':
    folder = ROOT / 'build/terrain'
    files = sorted(folder.glob('*_lod*.bones'))
    if len(files) != 51:
        raise ValueError('Run the terrain test with MATRICES=1 for all 51 rebuilt light rigs')
    with ProcessPoolExecutor(5) as pool:
        rows = list(pool.map(inspect, files))
    with (folder / 'contacts.csv').open('w', newline='', encoding='utf-8') as file:
        writer = csv.writer(file)
        writer.writerow(['model', 'hand_samples', 'hand_hits', 'skirt_samples', 'skirt_hits'])
        writer.writerows(rows)
    print('samples and hits (hands, skirts)', np.sum([r[1:] for r in rows], axis=0))
    if any(row[2] or row[4] for row in rows):
        raise SystemExit('Mesh crossings found. See build/terrain/contacts.csv')
