from scipy.spatial import cKDTree
import numpy as np


def triangles(s, hand=False):
    bp=s.g['meshes'][s.body['mesh']]['primitives'][0] if s.body else s.p
    from surfaces import attr
    f=attr(s.g,s.b,bp['indices']).reshape(-1,3)
    v,j,w=s.bodydata
    j=np.array(s.names)[j[:,0]]
    mask=np.char.startswith(j,('hand' if hand else 'calf'))
    if hand:
        mask|=np.array([n.startswith(('index_','middle_','ring_','pinky_','thumb_')) for n in j])
    else:
        mask|=np.char.startswith(j,'thigh')
        mask&=v[:,1]>.26
    a=f[mask[f].all(1)]
    if hand:
        cmask=np.array([n.startswith(('pelvis','spine','calf','thigh','skirt','apron')) for n in s.joint])
    else:
        cmask=np.char.startswith(s.joint,'skirt')
    b=s.faces[cmask[s.faces].any(1)]
    return a,b


def segments(a,b):
    # Intersect triangle edges in both directions, excluding coplanar faces.
    def cross(x,y):
        return np.cross(x,y)
    def dot(x,y):
        return (x*y).sum(-1)
    u,v=b[:,1]-b[:,0],b[:,2]-b[:,0]
    n=cross(u,v)
    dist=dot(a-b[:,:1],n[:,None])
    idx,e=np.where((dist*np.roll(dist,-1,axis=1))<0)
    f=(e+1)%3
    t=dist[idx,e]/(dist[idx,e]-dist[idx,f])
    p=a[idx,e]*(1-t[:,None])+a[idx,f]*t[:,None]
    q=p-b[idx,0]
    inv=1/np.maximum(1e-30,dot(n[idx],n[idx]))
    s=dot(cross(q,v[idx]),n[idx])*inv
    r=dot(cross(u[idx],q),n[idx])*inv
    return p[(s>=0)&(r>=0)&(s+r<=1)]


def intersect(a,b):
    for i in range(2):
        lo,hi=b.min((0,1)),b.max((0,1))
        a=a[((a.max(1)>=lo)&(a.min(1)<=hi)).all(1)]
        if not len(a):return np.empty((0,3))
        a,b=b,a
    x,y=a.mean(1),b.mean(1)
    ra=np.linalg.norm(a-x[:,None],axis=2).max(1)
    rb=np.linalg.norm(b-y[:,None],axis=2).max(1)
    # Split by radius so a single long triangle cannot flood the broad phase.
    bins=np.floor(np.log2(rb+.0001)).astype(int)
    ii,jj=[],[]
    for label in np.unique(bins):
        ix=np.flatnonzero(bins==label)
        pairs=cKDTree(x).sparse_distance_matrix(cKDTree(y[ix]),ra.max()+rb[ix].max(),output_type='ndarray')
        selected=pairs['v']<=ra[pairs['i']]+rb[ix[pairs['j']]]
        ii.append(pairs['i'][selected]);jj.append(ix[pairs['j'][selected]])
    i,j=np.concatenate(ii),np.concatenate(jj)
    sel=((a.max(1)[i]>=b.min(1)[j])&(b.max(1)[j]>=a.min(1)[i])).all(1)
    a,b=a[i[sel]],b[j[sel]]
    return np.concatenate([segments(a,b),segments(b,a)])


def check(s,mat,ids,hand=False):
    a,b=triangles(s,hand)
    if not len(a) or not len(b):return {}
    x,ix=np.unique(a,return_inverse=True);y,iy=np.unique(b,return_inverse=True)
    u=s.skin_points(mat[ids],x,True)
    v=s.skin_points(mat[ids],y)
    return {k:intersect(l[ix.reshape(-1,3)],r[iy.reshape(-1,3)]) for k,l,r in zip(ids,u,v)}

def inspect(file):
    from build import unpack
    from surfaces import Surface,pose,tracks
    g,tail=unpack(file.read_bytes())
    s=Surface(g,tail)
    out={}
    for a in g['animations']:
        name=a['name']
        mat=s.matrices(pose(g,tracks(g,tail,a),True,hz=60))
        sole=s.soles(mat).min(1)
        # Use every 60 Hz frame during lifts, gait and chair transitions.
        stride=1 if name in ('SitDown','StandUp','Walk','Run') else 10 if name in ('SitTalk','Idle','Give','Talk') else 20
        ids=np.unique(np.r_[np.arange(0,len(mat),stride),len(mat)-1])
        row={'frames':len(mat),'lowest_mm':round(float(sole.min())*1000,3),
             'highest_mm':round(float(sole.max())*1000,3)}
        for hand in (True,False):
            tag='hand' if hand else 'skirt'
            hits=check(s,mat,ids,hand)
            row[tag+'_samples']=len(hits)
            row[tag+'_hits']=[int(i) for i,p in hits.items() if len(p)]
        out[name]=row
    print(file.stem,{n:(r['hand_hits'][:6],r['skirt_hits'][:6]) for n,r in out.items() if r['hand_hits'] or r['skirt_hits']},flush=True)
    return file.stem,out


if __name__=='__main__':
    from pathlib import Path
    from concurrent.futures import ProcessPoolExecutor
    import json,sys
    with ProcessPoolExecutor(5) as pool:
        files=sorted(Path(sys.argv[1]).glob('*_lod*.glb'))
        if len(files)!=51:
            raise ValueError('Expected all 51 light models')
        result=dict(pool.map(inspect,files))
    Path(sys.argv[2]).write_text(json.dumps(result,indent=2))
