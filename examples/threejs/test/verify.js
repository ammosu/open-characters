import { CharacterPool, Character } from '../src/characters.js'
import { looks,motions } from '../src/catalog.js'
import { Vector3 } from 'three'
const out=document.querySelector('#result')
const check=(value,message)=>{if (!value) throw Error(message)}
const equal=(a,b)=>check(Math.abs(a-b)<1e-6,a+' != '+b)
const pool=new CharacterPool({base:'../models',maxIdle:0})
function skeleton(actor) {
  let first
  actor.view.model.traverse(o=>{if(o.isSkinnedMesh) first??=o.skeleton})
  return first
}
async function load(actor,lod) {
  check(await actor.select(lod),actor.error?.message??'stale')
}
async function verify() {
  const a=new Character(pool,'runner','Walk'),b=new Character(pool,'runner','Idle')
  await Promise.all([load(a,1),load(b,1)])
  check(pool.loads===1 && pool.hits===1,'cache')
  check(skeleton(a).bones.every(bone=>!skeleton(b).bones.includes(bone)),'shared bones')
  const pose=skeleton(b).bones.map(bone=>bone.quaternion.clone())
  a.update(.37)
  equal(a.root.position.z,1.13*.37)
  equal(b.phase,0)
  check(skeleton(b).bones.every((bone,i)=>bone.quaternion.equals(pose[i])),'pose changed')
  const promise=load(a,0)
  a.update(.12)
  const phase=a.phase
  await promise
  equal(phase,a.phase)
  check(a.motion==='Walk','walk lost')
  a.play('Wave')
  a.update(.2)
  const wave=a.phase
  await load(a,2)
  equal(a.phase,wave)
  check(a.motion==='Wave','wave lost')
  a.update(30)
  check(a.motion==='Idle','wave repeated')
  a.dispose();b.dispose()
  out.textContent='PASS  cache, skeletons, Walk 1→0, Wave 0→2\n'
  const names=location.search==='?all' ? looks : ['runner','granny','student-dress']
  for(const name of names){
    const actor=new Character(pool,name)
    for(const lod of [0,1,2]){
      await load(actor,lod)
      check(skeleton(actor).bones.length>=55,'skin '+name)
      for (const motion of motions) {
        actor.play(motion)
        const before=actor.root.position.clone(), seconds=actor.view.action.getClip().duration*.25
        actor.update(seconds)
        equal(actor.phase,.25)
        equal(before.distanceTo(actor.root.position),actor.speed*seconds)
        const head=actor.view.model.getObjectByName('head')
        check(head && Number.isFinite(head.getWorldPosition(new Vector3()).y),'head '+name)
      }
      out.textContent+='PASS  '+name+' LOD '+lod+' × 16\n'
    }
    actor.dispose()
    check(pool.entries.size===0,'leak')
  }
  out.textContent+='DONE  '+names.length*3+' GLBs, '+names.length*48+' motion samples'
  out.dataset.state='pass'
}
verify().catch(error=>{out.textContent+='\nFAIL  '+error.stack; out.dataset.state='fail'; console.error(error)})
