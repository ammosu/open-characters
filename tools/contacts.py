"""Bake contact corrections into light GLB clips without touching the release payload."""
import struct
import numpy as np
from scipy.spatial.transform import Rotation
from surfaces import Surface, pose, tracks
from motion_audit import sample


def norm(x):
    return np.linalg.norm(x,axis=-1,keepdims=True)


def unit(x):
    return x/np.maximum(norm(x),1e-9)


def smooth(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)


def align(a,b):
    a,b=unit(a),unit(b)
    return Rotation.from_quat(np.column_stack((np.cross(a,b),1+(a*b).sum(-1)))).as_matrix()


def inv(r):
    return r.transpose(0,2,1)


def arm(w,side,offset):
    # Two-link IK, original elbow pole and world-space wrist orientation.
    keys=[k+'_'+side for k in ('clavicle','upperarm','lowerarm','hand')]
    p,a,b,c=[w[k] for k in keys]
    A,B,C=[m[:,:3,3] for m in (a,b,c)]
    l1,l2=norm(B-A),norm(C-B)
    direction=unit(C+offset-A)
    d=np.clip(norm(C+offset-A),abs(l1-l2)+.00001,l1+l2-.00001)
    elbow=B-A
    pole=align(C-A,direction) @ unit(elbow-(elbow*unit(C-A)).sum(1,keepdims=True)*unit(C-A))[:,:,None]
    pole=pole[:,:,0]
    along=(l1*l1-l2*l2+d*d)/(2*d)
    E=A+along*direction+np.sqrt(np.maximum(0,l1*l1-along*along))*pole
    target=A+d*direction
    parent=p[:,:3,:3]
    for k,r in zip(keys[1:],[align(B-A,E-A)@a[:,:3,:3],align(C-B,target-E)@b[:,:3,:3],c[:,:3,:3]]):
        q=Rotation.from_matrix(inv(parent)@r).as_quat()
        q[1:]*=np.cumprod(np.where((q[1:]*q[:-1]).sum(1)<0,-1,1))[:,None]
        yield (k,'rotation'),q
        parent=r


def bake(g,b,name):
    s=Surface(g,b)
    raw=bytearray(b[8:])
    table={}
    def store(values):
        x=np.asarray(values,dtype='<f4')
        assert np.all(np.isfinite(x))
        data=x.tobytes()
        key=(x.shape,data)
        if key in table:return table[key]
        a=dict(componentType=5126,count=len(x),bufferView=len(g['bufferViews']),
               type='SCALAR' if x.ndim==1 else 'VEC'+str(x.shape[1]))
        if x.ndim==1:a.update(min=[float(x[0])],max=[float(x[-1])])
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(raw),byteLength=len(data)))
        raw.extend(data)
        table[key]=len(g['accessors'])
        g['accessors'].append(a)
        return table[key]

    skirt='skirt_f_l' in s.names
    parents={g['nodes'][i]['name']:n['name'] for n in g['nodes'] for i in n.get('children',[])}
    who=name.split('-')[0]
    for anim in g['animations']:
        clip=tracks(g,b,anim)
        w=pose(g,clip,True)
        mat=s.matrices(w)
        kind=anim['name']
        n=len(mat)
        times=np.linspace(0,max(t[-1] for _,t,_ in clip.values()),n)
        changes={}
        # Use the lowest support shoe. Preserve airborne running frames.
        support_times=times
        if kind in ('SitDown','StandUp','Walk','Run'):
            fine=pose(g,clip,True,hz=60)
            support_times=np.linspace(0,times[-1],len(fine['Root']))
            low=s.soles(s.matrices(fine)).min(1)
        else:
            low=s.soles(mat).min(1)
        root=('Root','translation')
        p=sample(clip[root],support_times).copy()
        rise=-low
        if kind=='Run':
            rise=np.maximum(rise,.024)
        p[:,1]+=rise
        changes[root]=p
        down=kind in ('SitDown','StandUp')
        sitting=kind in ('Sit','SitTalk')
        phase=times/times[-1] if kind=='SitDown' else 1-times/times[-1] if kind=='StandUp' else np.full(n,float(sitting))
        if skirt and (down or sitting or kind in ("Walk","Run")):
            for k in s.names:
                if not k.startswith('skirt_'):continue
                # Slide the rear panel behind both calves, open the sides,
                # and lift the front edge over the patella during flexion.
                f=smooth((phase-.16)/.42)
                z={'b':-.103,'e':-.064,'f':.006}[k[6]]
                off=np.column_stack((f*(.013 if '_e_' in k else .004)*(1 if k[-1]=='l' else -1),
                                     f*(.002 if '_f_' in k else 0),f*z))
                if kind in ('Walk','Run'):
                    # The back panel follows a bent calf. Support the front
                    # panel with the leading knee even near the centre seam.
                    running=kind=='Run'
                    stride=1 if running else .3
                    lift=smooth((np.maximum(w['calf_l'][:,2,3],w['calf_r'][:,2,3])-.17)/.15)
                    off[:,2]=(-.099 if k[6]=='b' else -.014 if k[6]=='e' else .072*lift)*stride
                    off[:,1]=lift*stride*(.048 if k[6]=='f' else .014)
                    off[:,0]=(.016 if k[6]=='e' else .002)*stride*(1 if k[-1]=='l' else -1)
                    if running and name=='clerk' and k[6]=='f':
                        # Pivot the front panels around the waistband so
                        # knee lift does not pull the top through the knit.
                        rot=(k,'rotation')
                        parent=w[parents[k]][:,:3,:3]
                        tilt=Rotation.from_euler('x',-.18*lift[:,None]).as_matrix()
                        changes[rot]=Rotation.from_matrix(inv(parent)@tilt@w[k][:,:3,:3]).as_quat()
                        off[:,1]=.006*lift
                        off[:,2]=.008*lift
                key=(k,'translation')
                changes[key]=sample(clip[key],times)+np.einsum('fji,fj->fi',w[parents[k]][:,:3,:3],off)

        for side,sign in [('r',-1),('l',1)]:
            wrist=w['hand_'+side][:,:3,3]
            pelvis=w['pelvis'][:,:3,3]
            limit=.277 if skirt else {'boss':.306,'rider':.26,'engineer':.246}.get(who,.238)
            edge=smooth((pelvis[:,1]+.21-wrist[:,1])/.18)
            dx=np.maximum(0,limit-(wrist[:,0]-pelvis[:,0])*sign)*edge
            dx*=smooth((.245-np.abs(wrist[:,2]-pelvis[:,2]))/.10)
            if kind=='Walk':
                dx+=edge*{'engineer':.052,'granny':.05,'lanky':.032}.get(who,0)
            dy=np.zeros(n);dz=np.zeros(n)
            if down or sitting:
                # Lift clear of the lap before the hands turn inwards.
                lap=smooth((phase-.26)/.49)
                reach=smooth((phase-.1)/.29)*(1-smooth((phase-.53)/.39))
                dx=dx*(1-lap)+reach*.041
                dz=reach*.112
                if who=='lanky':dz+=.042*reach
                height={'clerk':.102,'student':.14 if name=='student-dress' else .122 if skirt else .092,'pupil':.091,
                        'engineer':.16,'runner':0,'granny':.071,'boss':.076,'lanky':.122,'rider':.111}.get(who,.07)
                rest=smooth((pelvis[:,1]+.23-wrist[:,1])/.11)
                dy=lap*height*rest+reach*(.224 if who=='engineer' else .152)
                # Settle onto the lap only after the elbows have cleared it.
                # Measured vertical clearance varies with fabric and arm length.
                lower={'clerk':.019,'student-pleat':.015,'student-dress':.008,
                       'student-knit':0,'student-crew':.048,'student-hoodie':.051,
                       'student-vest':.031,'lanky':.032,'boss':.022,
                       'uncle':.01,'pupil':.05,'rider':.025}.get(name,.077 if who=='engineer' else 0)
                dy-=lower*rest*smooth((phase-.8)/.18)
                if who=='pupil' or skirt:
                    dz+=.021*rest*lap
                if who=='engineer':
                    dz+=.064*lap*rest
                if who=='runner':
                    dx*=1-lap;dz*=0;dy*=0
            if np.max(dx+np.abs(dy)+np.abs(dz))>.0001:
                changes.update(arm(w,side,np.column_stack([sign*dx,dy,dz])))
        for ch in anim['channels']:
            target=ch['target']
            key=(g['nodes'][target['node']]['name'],target['path'])
            if key not in changes:continue
            values=changes[key]
            constant=np.max(abs(values-values[0]))<1e-6
            sl=[0,-1] if constant else slice(None)
            new=dict(input=store((support_times if key==root else times)[sl]),output=store(values[sl]),interpolation='LINEAR')
            idx=ch['sampler']
            if sum(c['sampler']==idx for c in anim['channels'])>1:
                ch['sampler']=len(anim['samplers'])
                anim['samplers'].append(new)
            else:
                anim['samplers'][idx]=new
    g['asset']['extras']['grounded']=True
    g['asset']['extras']['soleVertices']=sorted(s.extremes)
    g['buffers'][0]['byteLength']=len(raw)
    return struct.pack('<I4s',len(raw),b'BIN\0')+raw
