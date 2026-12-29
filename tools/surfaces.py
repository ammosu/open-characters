"""Measure skinned surfaces in model space, including the inverse bind transforms."""
from motion_audit import tracks, pose
import numpy as np


def attr(doc, tail, idx):
    a = doc['accessors'][idx]
    v = doc['bufferViews'][a['bufferView']]
    n = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    dt = {5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(tail,dt,offset=8+v.get('byteOffset',0)+a.get('byteOffset',0),
                         count=a['count']*n).reshape(-1,n)


class Surface:
    def __init__(self,g,b):
        self.g,self.b=g,b
        self.nodes={n['name']:n for n in g['nodes']}
        self.outfit=self.nodes.get('Outfit',self.nodes.get('Character'))
        self.skin=g['skins'][self.outfit['skin']]
        self.names=[g['nodes'][i]['name'] for i in self.skin['joints']]
        self.bind=attr(g,b,self.skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        self.p=g['meshes'][self.outfit['mesh']]['primitives'][0]
        self.X,self.J,self.W=self.read(self.p)
        self.joint=np.array(self.names)[self.J[:,0]]
        self.faces=attr(g,b,self.p['indices']).reshape(-1,3)
        self.body=self.nodes.get('Body')
        self.bodydata=self.read(g['meshes'][self.body['mesh']]['primitives'][0]) if self.body else (self.X,self.J,self.W)

    def read(self,p):
        return tuple(attr(self.g,self.b,p['attributes'][n]) for n in ('POSITION','JOINTS_0','WEIGHTS_0'))

    def matrices(self,world):
        return (np.stack([world[n] for n in self.names],axis=1) @ self.bind)[:,:,:3].astype('f')

    def skin_points(self,mat,mask,body=False):
        xyz,j,w=self.bodydata if body else (self.X,self.J,self.W)
        v=np.column_stack([xyz[mask],np.ones(len(xyz[mask]),'f')])
        j,w=j[mask],w[mask]
        out=np.zeros((len(mat),len(v),mat.shape[2]),'f')
        for c in range(j.shape[1]):
            for k in np.unique(j[w[:,c]>0,c]):
                ix=np.flatnonzero((j[:,c]==k)&(w[:,c]>0))
                out[:,ix]+=np.einsum('fij,nj->fni',mat[:,k],v[ix]*w[ix,c,None])
        return out

    def soles(self,mat):
        # Retain the vertices on each rigid sole's convex hull, and every
        # blended point that can become the lowest point during toe-off.
        from scipy.spatial import ConvexHull
        if not hasattr(self,'support'):
            self.support=[]
            for side in ('l','r'):
                ids=[]
                for name in ['foot_'+side,'ball_'+side]:
                    mask=(self.X[:,1]<.087)&(self.joint==name)
                    rigid=np.flatnonzero(mask&(self.W[:,0]>.99999))
                    if len(rigid)>5:
                        rigid=rigid[ConvexHull(self.X[rigid],qhull_options='QJ').vertices]
                    ids.extend(rigid)
                    ids.extend(np.flatnonzero(mask&(self.W[:,0]<=.99999)))
                self.support.append(np.array(ids))
        if not hasattr(self,'extremes'):
            self.extremes=set()
        soles=[]
        for i in self.support:
            y=self.skin_points(mat[:,:,1:2,:],i)[:,:,0]
            self.extremes.update(i[y.argmin(1)].tolist())
            soles.append(y.min(1))
        return np.stack(soles,axis=1)
