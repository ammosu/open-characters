// Open Characters light rigs. World-space, Y up, metres. No dependency on a
// specific THREE build. Restore procedural edits BEFORE sampling the mixer.
globalThis.OCSurface = function (T, root, ids) {
  const V=T.Vector3,Q=T.Quaternion, up=new V(0,1,0)
  const pos=b=>new V().setFromMatrixPosition(b.matrixWorld)
  const rot=b=>b.getWorldQuaternion(new Q())
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  const bones={}, saved=new Map()
  let shoe
  root.traverse(b=>{
    if(b.isBone)bones[b.name]=b
    if(b.isSkinnedMesh && /^(Character|Outfit)(?:_[0-9]+)?$/.test(b.name))shoe=b
  })
  if(!shoe||!bones.foot_l||!bones.foot_r)return null
  const {position:p,skinIndex:j}=shoe.geometry.attributes
  const feet=['l','r'].map(side=>({side,ids:[],foot:bones['foot_'+side],lag:0}))
  // Include the sole perimeter even when only central vertices win on flat ground.
  const keep=new Set(ids), cells=new Map()
  const torso=shoe.skeleton.bones.map(b=>/^(pelvis|thigh_l|thigh_r|spine_01)$/.test(b.name))
  let width=.16
  for(let i=0;i<p.count;i++){
    if(torso[j.getX(i)])width=Math.max(width,Math.abs(p.getX(i)))
    if(p.getY(i)>.09)continue
    const name=shoe.skeleton.bones[j.getX(i)]?.name
    if(!/^(foot|ball)_[lr]$/.test(name))continue
    const cell=Math.floor(p.getX(i)*45)+','+Math.floor(p.getZ(i)*70)
    if(!cells.has(cell)||p.getY(i)<p.getY(cells.get(cell)))cells.set(cell,i)
  }
  for(const i of cells.values())keep.add(i)
  for(const i of keep)if(i<p.count)feet[shoe.skeleton.bones[j.getX(i)].name.endsWith('_l')?0:1].ids.push(i)
  if(feet.some(f=>!f.ids.length))return null
  function save(b){
    if(!saved.has(b))saved.set(b,[b.position.clone(),b.quaternion.clone()])
  }
  function restore(){
    for(const [b,[p,q]] of saved){b.position.copy(p);b.quaternion.copy(q)}
    saved.clear()
  }
  function orient(b,q){
    save(b)
    b.quaternion.copy(rot(b.parent).invert().multiply(q))
    b.updateMatrixWorld(true)
  }
  function aim(b,from,to){
    orient(b,new Q().setFromUnitVectors(from.normalize(),to.normalize()).multiply(rot(b)))
  }
  // Solve a two-link chain in the animated bend plane. Preserve end rotation.
  function solve(a,b,c,target,forward){
    const A=pos(a),B=pos(b),C=pos(c),q=rot(c)
    const l=A.distanceTo(B),m=B.distanceTo(C),axis=C.clone().sub(A).normalize()
    const dest=target.clone().sub(A),d=clamp(dest.length(),Math.abs(l-m)+.0001,l+m-.00001)
    dest.normalize()
    const pole=B.clone().sub(A)
    pole.addScaledVector(axis,-pole.dot(axis))
    if(pole.length()<.012) pole.copy(forward).addScaledVector(axis,-forward.dot(axis))
    pole.normalize().applyQuaternion(new Q().setFromUnitVectors(axis,dest))
    const h=(l*l-m*m+d*d)/(2*d)
    const joint=dest.clone().multiplyScalar(h).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-h*h)))
    aim(a,B.clone().sub(A),joint)
    aim(b,pos(c).sub(pos(b)),target.clone().sub(pos(b)))
    orient(c,q)
    return pos(b).sub(B)
  }
  const v=new V()
  function sample(f,height){
    let gap=Infinity, low=Infinity
    for(const id of f.ids){
      shoe.getVertexPosition(id,v).applyMatrix4(shoe.matrixWorld)
      gap=Math.min(gap,v.y-height(v.x,v.z))
      low=Math.min(low,v.y)
    }
    f.low=low
    return gap
  }
  function apply(height,dt,clip,blend=0,stairs=null){
    root.parent?.updateWorldMatrix(true,false)
    root.updateMatrixWorld(true)
    const origin=pos(root),forward=new V(0,0,1).applyQuaternion(rot(root))
    const right=new V(forward.z,0,-forward.x)
    const base=height(origin.x,origin.z)
    const ground=(x,z)=>{
      const h=height(x,z)
      return Number.isFinite(h)&&Math.abs(h-base)<.48?h:base
    }
    const gait=clip==='Run'||clip==='Walk'
    const flight=clip==='Run'?1-blend:0
    let minLow=Infinity
    for(const f of feet){
      const a=pos(f.foot)
      f.along=0
      f.stride=null
      if(stairs?.amount>0){
        const q=stairs[f.side==='r'?'right':'left'],w=stairs.amount
        const phase=(stairs.phase+(f.side==='r'?0:.5))%1
        const t=clamp((phase-.525)/.475,0,1)
        const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
        const upStep=stairs.rise>0
        const u=ease(upStep?(t-.24)/.76:t/.76),h=ease(upStep?t/.51:(t-.49)/.51)
        const arc=Math.sin(t*Math.PI)
        const mid=q.z0+(q.z1-q.z0)*u
        f.stride={stance:t===0,y:q.y0+(q.y1-q.y0)*h+.084*arc,w}
        // Centre the shoe on its tread, not the ankle. Flatten pitch in stance.
        for(const b of [f.foot,bones['ball_'+f.side]]){
          const bind=shoe.skeleton.boneInverses[shoe.skeleton.bones.indexOf(b)]
          if(!bind)continue
          const neutral=rot(root).multiply(new Q().setFromRotationMatrix(bind.clone().invert()))
          orient(b,rot(b).slerp(neutral,w))
        }
        let min=Infinity,max=-Infinity
        for(const id of f.ids){
          const z=shoe.getVertexPosition(id,v).applyMatrix4(shoe.matrixWorld).sub(origin).dot(forward)
          min=Math.min(min,z);max=Math.max(max,z)
        }
        const margin=Math.max(.012,(max-min)*.5-(q.z1-q.z0)*.25+.012)
        f.along=(mid-(min+max)*.5-Math.sign(stairs.rise)*margin)*w
      }
      const dx=ground(a.x+.055,a.z)-ground(a.x-.055,a.z)
      const dz=ground(a.x,a.z+.055)-ground(a.x,a.z-.055)
      const normal=new V(Math.abs(dx)<.055?-dx/.11:0,1,Math.abs(dz)<.055?-dz/.11:0).normalize()
      if(normal.y<.999999)orient(f.foot,new Q().setFromUnitVectors(up,normal).multiply(rot(f.foot)))
      f.gap=sample(f,ground)
      minLow=Math.min(minLow,f.low)
    }
    let lift=Infinity
    for(const f of feet){
      const a=pos(f.foot),side=f.side
      const hip=pos(bones['thigh_'+side]),knee=pos(bones['calf_'+side])
      const swing=Math.max(0,f.low-(minLow+flight*Math.max(0,origin.y-minLow)))
      const ahead=ground(a.x+forward.x*.32,a.z+forward.z*.32)
      const behind=ground(a.x-forward.x*.15,a.z-forward.z*.15)
      const step=Math.abs(ahead-behind)>.085
      const extra=gait&&step?Math.min(.115,Math.abs(ahead-behind)*.8)*clamp(swing/.046,0,1):0
      f.dy=clamp(swing+extra-f.gap,-.39,.39)
      if(f.stride)f.dy+=(f.stride.y-f.low-f.dy)*f.stride.w
      if(f.stride){
        // A long shoe may reach a riser before the ankle does.
        let need=-Infinity
        for(const id of f.ids){
          shoe.getVertexPosition(id,v).applyMatrix4(shoe.matrixWorld).addScaledVector(forward,f.along)
          need=Math.max(need,ground(v.x,v.z)-v.y)
        }
        f.dy=Math.max(f.dy,need)
      }
      // Lower the pelvis just enough to keep the supporting leg reachable.
      const reach=hip.distanceTo(knee)+knee.distanceTo(a)-.00002
      a.addScaledVector(forward,f.along)
      const vertical=Math.sqrt(Math.max(0,reach*reach-(hip.x-a.x)**2-(hip.z-a.z)**2))
      lift=Math.min(lift,f.stride?f.dy+.09:f.dy,vertical+a.y+f.dy-hip.y)
    }
    if(stairs?.amount)lift=Math.min(lift,-.044*stairs.amount)
    lift=clamp(lift,-.36,.36)
    save(root)
    root.position.y+=lift/(root.parent?.getWorldScale(new V()).y||1)
    root.updateMatrixWorld(true)
    let front=0,back=0
    for(const f of feet){
      const s=f.side,delta=f.dy-lift
      if(Math.abs(delta)+Math.abs(f.along)>.00012){
        const move=solve(bones['thigh_'+s],bones['calf_'+s],f.foot,pos(f.foot).addScaledVector(up,delta).addScaledVector(forward,f.along),forward)
        front=Math.max(front,move.dot(forward)+move.y*.5)
        back=Math.max(back,-move.dot(forward))
      }
    }
    if(stairs?.amount>.99){
      // Re-evaluate the actual skinned sole after leg flexion; some boots
      // blend calf weights into the heel. Correct this leg, not its neighbour.
      for(const f of feet){
        const gap=sample(f,ground)
        const dy=f.stride.stance?-gap:Math.max(0,-gap)
        if(Math.abs(dy)<.0002)continue
        const s=f.side
        solve(bones['thigh_'+s],bones['calf_'+s],f.foot,pos(f.foot).addScaledVector(up,dy),forward)
      }
    }
    // Coupled skirt panels: support the centre seam with the leading knee;
    // let the fabric settle more slowly than it lifts.
    for(const f of feet){
      const support=clamp(front*.72+blend*.012,0,.158)
      f.lag=Math.max(support,f.lag*Math.exp(-dt*14))
      for(const part of ['f','e','b']){
        const b=bones['skirt_'+part+'_'+f.side]
        if(!b)continue
        save(b)
        const sign=f.side==='l'?1:-1
        const move=forward.clone().multiplyScalar(part==='f'?f.lag*.21:part==='b'?-Math.min(.075,back+.34*f.lag):0)
        if(part==='e')move.addScaledVector(right,sign*f.lag*.13)
        b.position.add(move.applyQuaternion(rot(b.parent).invert()))
        if(part==='f')orient(b,new Q().setFromAxisAngle(right,-f.lag*1.87).multiply(rot(b)))
        else if(part==='b'){
          const sweep=.155*(stairs?.amount||0)+.19*blend
          orient(b,new Q().setFromAxisAngle(right,sweep).multiply(rot(b)))
        }else b.updateMatrixWorld(true)
      }
      // Keep a crossing hand outside the thigh during a fade or high step.
      const hand=bones['hand_'+f.side]
      if(hand&&(blend>.001||front>.01||gait)){
        const h=pos(hand),hip=pos(bones['thigh_'+f.side]),axis=pos(bones['calf_'+f.side]).sub(hip)
        const offset=h.clone().sub(hip)
        offset.addScaledVector(axis,-clamp(offset.dot(axis)/axis.lengthSq(),0,1))
        const side=f.side==='l'?1:-1
        const target=h.clone()
        if(gait){
          let gap=0
          const wide=bones.skirt_f_l
          for(const name of ['hand','index_03','middle_03','pinky_03','thumb_03','ring_03']){
            const b=bones[name+'_'+f.side]
            if(!b)continue
            const rel=pos(b).sub(pos(bones.pelvis))
            const extent=wide ? .267 : width+.051
            const radius=extent*clamp((.32-rel.y)/.19,0,1)*clamp((.55-Math.abs(rel.dot(forward)))/.14,0,1)
            gap=Math.max(gap,radius-side*rel.dot(right))
          }
          target.addScaledVector(right,side*Math.min(.148,gap))
        }else{
          const push=clamp(.157-offset.length(),0,.075)*clamp(blend+front*9,0,1)
          target.addScaledVector(offset.normalize(),push)
        }
        if(target.distanceToSquared(h)>1e-8)solve(bones['upperarm_'+f.side],bones['lowerarm_'+f.side],hand,target,forward.clone().negate())
      }
    }
    // Bound errors from skinning, blended toe weights and riser edges.
    let gap=Infinity
    for(const f of feet){f.clearance=sample(f,ground);gap=Math.min(gap,f.clearance)}
    const correction=clamp(gap-Math.max(gap,0)*flight,-.12,.12)
    if(Math.abs(correction)>.00001){
      root.position.y-=correction/(root.parent?.getWorldScale(new V()).y||1)
      root.updateMatrixWorld(true)
      for(const f of feet)f.clearance-=correction
    }
  }
  return {apply,restore,feet}
}

// Rebase interrupted fades on the current pose. At every step weights sum
// to one, so the bind pose never leaks into an in-progress transition.
globalThis.OCSurface.transition=function(view,next,duration){
  const sources=(view.actions||[]).map(a=>[a,a.getEffectiveWeight()])
  view.actions=[...new Set([...sources.map(([a])=>a),next])]
  let elapsed=0
  view.advanceFade=dt=>{
    elapsed+=dt
    const u=Math.min(1,elapsed/duration),fade=u*u*(3-2*u)
    for(const a of view.actions){
      const old=sources.find(([b])=>b===a)?.[1]||0
      a.setEffectiveWeight(sources.length?old*(1-fade)+(a===next?fade:0):1)
      if(u===1&&a!==next)a.stop()
    }
    if(u===1){view.actions=[next];view.advanceFade=null}
  }
}
