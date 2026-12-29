"""Local light-v1.0 motion corrections. Keep source data and shared samplers immutable."""
import re
import struct
import numpy as np
from motion_audit import tracks, pose

ARM = re.compile(r'(clavicle|upperarm|lowerarm|hand|(?:thumb|index|middle|ring|pinky)_0[123])_[lr]$')


def repair(g, tail):
    clips = {a['name']: tracks(g, tail, a) for a in g['animations']}
    raw = bytearray(tail[8:])
    views, accessors = g['bufferViews'], g['accessors']

    def replace(track, values):
        sampler, times, original = track
        result = np.asarray(values, dtype='<f4')
        if result.shape != original.shape or not np.isfinite(result).all():
            raise ValueError('invalid replacement track')
        if np.array_equal(original, result):
            return
        a = dict(accessors[sampler['output']])
        a.update(bufferView=len(views), byteOffset=0)
        for key, fn in [('min', np.min), ('max', np.max)]:
            if key in a:
                a[key] = fn(result, axis=0).tolist()
        views.append(dict(buffer=0, byteOffset=len(raw), byteLength=result.nbytes))
        raw.extend(result.tobytes())
        sampler['output'] = len(accessors)
        accessors.append(a)

    # The authored seated clips start at the chair. Preserve their trajectories
    # and move the ENTIRE family together to use the same origin as standing.
    root = ('Root','translation')
    offset = clips['SitDown'][root][2][0,2] - clips['Idle'][root][2][0,2]
    for name in ('SitDown','Sit','SitTalk','StandUp'):
        track = clips[name][root]
        points = track[2].copy()
        points[:,2] -= offset
        replace(track, points)

    # Preserve breathing, in-loop gestures and foot placement. For folded
    # or clasped resting poses, use the character's own relaxed arm chain.
    idle = clips['Idle']
    neutral = clips['Nod']
    for key,track in idle.items():
        bone,channel = key
        if not ARM.fullmatch(bone) or channel!='rotation':
            continue
        _,times,q = track
        rest = neutral[key][2][0]
        if len(times)==2:
            replace(track, np.tile(rest,(2,1)))
        else:
            # Rebase each animated joint to its relaxed rotation. Limit small
            # wrist adjustments on formerly folded poses, retain glasses gestures.
            def mul(a,b):
                v,w = a[..., :3],a[..., 3:]
                x,y = b[..., :3],b[..., 3:]
                return np.concatenate([w*x+y*v+np.cross(v,x),w*y-(v*x).sum(-1,keepdims=True)],axis=-1)
            delta = mul(q[0]*[-1,-1,-1,1], q)
            if abs(float(q[0] @ rest)) < .996:
                delta = np.where(delta[:,3:]<0,-delta,delta)
                delta = .22*delta + [0,0,0,.78]
            result = mul(rest,delta)
            replace(track,result/np.linalg.norm(result,axis=1,keepdims=True))
    def lead(name):
        p = pose(g,clips[name])
        span = (p['ball_l']-p['ball_r'])[:-1,2]
        return span.argmax()/len(span)
    g['asset'].setdefault('extras',{})['runPhaseOffset'] = round(float((lead('Run')-lead('Walk'))%1),6)
    g['asset'].setdefault('extras',{})['motionRevision'] = 1
    g['asset']['extras']['seatBehindMetres'] = round(float(offset),6)
    g['buffers'][0]['byteLength'] = len(raw)
    return struct.pack('<I4s',len(raw),b'BIN\0')+raw
