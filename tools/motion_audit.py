"""Measure skeletal motion at the authored 30 Hz in metres, including loop and rest boundaries."""
import json
from pathlib import Path
import numpy as np


def data(g, binary, i):
    a = g['accessors'][i]
    v = g['bufferViews'][a['bufferView']]
    assert a['componentType'] == 5126 and 'byteStride' not in v
    return np.frombuffer(binary, '<f4', count=a['count']*int(a['type'][-1] if a['type'] != 'SCALAR' else 1),
                         offset=8+v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(a['count'], -1)


def tracks(g, binary, animation):
    out = {}
    for channel in animation['channels']:
        target = channel['target']
        s = animation['samplers'][channel['sampler']]
        t = data(g,binary,s['input']).ravel()
        values = data(g,binary,s['output']).reshape(len(t),-1)
        if not np.all(np.isfinite(values)) or np.any(np.diff(t)<=0):
            raise ValueError('Invalid keyframe')
        out[g['nodes'][target['node']]['name'],target['path']] = (s,t,values)
    return out


def sample(track, times):
    s,t,v = track
    if len(t)==2 and np.array_equal(v[0],v[1]):
        return np.broadcast_to(v[0], (len(times), v.shape[1]))
    i = np.clip(np.searchsorted(t,times,side='right')-1,0,len(t)-1)
    if s.get('interpolation')=='STEP':
        return v[i]
    a = np.minimum(i,len(t)-2)
    u = np.clip((times-t[a])/(t[a+1]-t[a]),0,1)[:,None]
    x,y = v[a],v[a+1]
    if v.shape[1]==4:
        y = np.where((x*y).sum(1,keepdims=True)<0,-y,y)
        z = x*(1-u)+y*u
        return z/np.linalg.norm(z,axis=1,keepdims=True)
    return x*(1-u)+y*u


def pose(g, clip, matrices=False, hz=30):
    times = np.linspace(0, max(t[-1] for s,t,v in clip.values()),round(max(t[-1] for s,t,v in clip.values())*hz)+1)
    world = {}
    def visit(i,parent):
        node = g['nodes'][i]
        k = node['name']
        def read(path,default):
            if (k,path) in clip:
                return sample(clip[k,path],times)
            return np.broadcast_to(node.get(path,default),(len(times),len(default)))
        x,y,z,w = read('rotation',[0,0,0,1]).T
        mat = np.zeros((len(times),4,4))
        mat[:,3,3] = 1
        mat[:,:3,:3] = np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
            [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
            [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]).transpose(2,0,1)*read('scale',[1]*3)[:,None,:]
        mat[:,:3,3] = read('translation',[0]*3)
        mat = parent @ mat
        world[k] = mat if matrices else mat[:,:3,3]
        for child in node.get('children',[]):
            visit(child,mat)
    for i in g['scenes'][0]['nodes']:
        visit(i,np.eye(4))
    return world


LOOPS = {'Walk','Run','Idle','Sit','SitTalk'}
def boundaries(name):
    if name in LOOPS:
        return name,name
    return ('Sit' if name=='StandUp' else 'Idle','Sit' if name=='SitDown' else 'Idle')


def audit(g, binary):
    poses = {a['name']:pose(g,tracks(g,binary,a)) for a in g['animations']}
    report = {}
    for name,p in poses.items():
        before,after = boundaries(name)
        def seam(keys):
            return round(1000*max(np.linalg.norm(p[k][j]-poses[n][k][-1-j])
                                  for k in keys for j,n in [(0,before),(-1,after)]))
        hands = ['hand_r','hand_l'] + [f'{finger}_03_{side}' for side in 'rl'
                for finger in ('thumb','index','middle','ring','pinky')]
        clip = next(a for a in g['animations'] if a['name']==name)
        curves = tracks(g,binary,clip)
        def wrist(side):
            q = curves['hand_'+side,'rotation'][2].astype(float)
            q /= np.linalg.norm(q,axis=1,keepdims=True)
            return np.degrees(2*np.arccos(np.abs((q[:-1]*q[1:]).sum(1)).clip(0,1))).max()
        def loop_error(keys):
            return round(1000*max(np.linalg.norm(p[k][-1]-p[k][0]) for k in keys))
        def min_height(keys):
            return round(1000*min(p[k][:,1].min() for k in keys))
        feet = ['ball_r','ball_l','foot_l','foot_r']
        def peak(keys):
            return round(1000*max(np.linalg.norm(np.diff(p[k],axis=0),axis=1).max() for k in keys))
        report[name] = [seam(hands),seam(feet),seam(['head','pelvis']),peak(hands),peak(feet),
                        *np.round(np.r_[p['hand_r'][0],p['hand_l'][0]]*100).astype(int).tolist(),
                        round(max(wrist('r'),wrist('l')),2),loop_error(hands),min_height(feet)]
    return report


if __name__=='__main__':
    import sys
    from build import unpack
    result = {}
    for file in sorted(Path(sys.argv[1]).glob('*_lod*.glb')):
        result[file.stem] = audit(*unpack(file.read_bytes()))
    Path(sys.argv[2]).write_text(json.dumps(result,indent=1))
    print(len(result), 'models',sum(map(len,result.values())),'clips')
