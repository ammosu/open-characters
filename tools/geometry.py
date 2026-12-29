"""Preserve authored vertex splits and append angle-weighted tangent frames."""
import struct
import numpy as np


def root_meshes(doc):
    nodes = doc['nodes']
    roots, = (scene['nodes'] for scene in doc['scenes'])
    parents = {child: i for i, n in enumerate(nodes) for child in n.get('children', [])}
    animated = {ch['target']['node'] for a in doc.get('animations', []) for ch in a['channels']}
    for i, mesh in enumerate(nodes):
        if 'skin' not in mesh or i not in parents:
            continue
        j = parents[i]
        while True:
            # Toss has a scaled HandcraftRoot. Keep it on the joint branch.
            # Skinned vertices use jointWorld * inverseBind, never parentWorld twice.
            props = mesh.get('name') == 'Props' and nodes[j].get('name') == 'HandcraftRoot'
            if j in animated or (not props and any(key in nodes[j] for key in ('matrix', 'scale', 'translation', 'rotation'))):
                raise ValueError('non-identity mesh ancestor')
            if j in roots:
                break
            j = parents[j]
        nodes[parents[i]]['children'].remove(i)
        roots.append(i)


def tangent_frame(pos, normal, uv, triangles):
    xyz = pos[triangles]
    ab, ac = xyz[:, 1]-xyz[:, 0], xyz[:, 2]-xyz[:, 0]
    du, dv = uv[triangles[:, 1]]-uv[triangles[:, 0]], uv[triangles[:, 2]]-uv[triangles[:, 0]]
    det = du[:, 0]*dv[:, 1]-dv[:, 0]*du[:, 1]

    def length(v):
        return np.linalg.norm(v, axis=1, keepdims=True)

    def unit(v):
        return v / np.maximum(length(v), 1e-14)

    orient = np.where(abs(det) > 1e-14, np.sign(det), 0)[:, None]
    u = unit(ab*dv[:, 1:] - ac*du[:, 1:]) * orient
    v = unit(ac*du[:, :1] - ab*dv[:, :1]) * orient
    tangent, bitangent = np.zeros_like(pos), np.zeros_like(pos)
    for i in range(3):
        a = xyz[:, (i+1)%3] - xyz[:, i]
        b = xyz[:, (i+2)%3] - xyz[:, i]
        angle = np.arctan2(length(np.cross(a, b)), (a*b).sum(1, keepdims=True))
        np.add.at(tangent, triangles[:, i], angle*u)
        np.add.at(bitangent, triangles[:, i], angle*v)
    n = unit(normal)
    t = tangent - n*(tangent*n).sum(1, keepdims=True)
    # Zero-area UV triangles have no defined tangent. Pick a stable perpendicular.
    bad = length(t).ravel() < 1e-9
    t[bad] = np.cross(n[bad], np.eye(3)[np.argmin(abs(n[bad]), axis=1)])
    t = unit(t)
    w = np.where((np.cross(n, t)*bitangent).sum(1) < 0, -1, 1)
    if not np.allclose(length(t), 1) or not np.allclose((t*n).sum(1), 0, atol=1e-5):
        raise ValueError('invalid tangent frame')
    return np.column_stack((t, w)).astype('<f4')


def add_tangents(doc, tail):
    accessors, views = doc['accessors'], doc['bufferViews']
    payload = bytearray(tail[8:])

    def read(index):
        a = accessors[index]
        v = views[a['bufferView']]
        if 'sparse' in a or 'byteStride' in v:
            raise ValueError('unexpected accessor layout')
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        dtype = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(tail, dtype, a['count']*width, 8+offset).reshape(-1, width)

    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            mat = doc['materials'][p['material']]
            attr = p['attributes']
            if 'normalTexture' not in mat or 'TANGENT' in attr:
                continue
            uv = 'TEXCOORD_' + str(mat['normalTexture'].get('texCoord', 0))
            tangent = tangent_frame(*(read(attr[k]).astype(float) for k in ('POSITION', 'NORMAL', uv)),
                                    read(p['indices']).reshape(-1, 3))
            attr['TANGENT'] = len(accessors)
            accessors.append(dict(bufferView=len(views), componentType=5126, count=len(tangent), type='VEC4'))
            views.append(dict(buffer=0, byteOffset=len(payload), byteLength=tangent.nbytes, target=34962))
            payload.extend(tangent.tobytes())
    if len(payload) == len(tail)-8:
        return tail
    doc['buffers'][0]['byteLength'] = len(payload)
    return struct.pack('<I4s', len(payload), b'BIN\0') + payload
