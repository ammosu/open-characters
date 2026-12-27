import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Character,CharacterPool } from '../src/characters.js'
import { motions,looks,level,profile } from '../src/catalog.js'

function source(duration=2) {
  const scene=new T.Group(), bone=new T.Bone()
  bone.name='hip'
  const mesh=new T.SkinnedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial())
  mesh.add(bone)
  mesh.bind(new T.Skeleton([bone]))
  scene.add(mesh)
  const animations=motions.map(name=>new T.AnimationClip(name,duration,[
    new T.NumberKeyframeTrack('hip.position[x]',[0,duration],[0,1])
  ]))
  return {scene,animations}
}
function poolFor(loadAsync,maxIdle=4) { return new CharacterPool({loader:{loadAsync},maxIdle}) }
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function deferred() {
  let resolve
  const promise=new Promise(r=>{resolve=r})
  return {resolve,promise}
}

test('17 looks, exact profile mapping and one-second world displacement',async()=>{
  const pool=poolFor(()=>source())
  const expected={engineer:[.75,2.3],student:[.78,2.2],granny:[.36,1.1],boss:[.74,2],
    runner:[1.13,2.7],rider:[1.09,2.4],uncle:[.66,1.6],pupil:[.8,2.3],clerk:[.84,1.9],lanky:[.98,2.3]}
  assert.equal(new Set(looks).size,17)
  assert.throws(()=>profile('student'))
  for(const name of looks) {
    const actor=new Character(pool,name,'Walk')
    await actor.select(0)
    const [walk,run]=expected[name.split('-')[0]]
    actor.update(1); near(actor.root.position.z,walk)
    actor.root.rotation.y=Math.PI/2
    actor.play('Run'); actor.update(1); near(actor.root.position.x,run)
    actor.play('Idle'); actor.update(1); near(actor.root.position.x,run)
    actor.dispose()
  }
})

test('initial levels and hysteresis, including transformed parent',async()=>{
  assert.deepEqual([4.99,5,13.99,14].map(d=>level(d)),[0,1,1,2])
  assert.deepEqual([level(5.25,0),level(5.5,0),level(14.1,1),level(14.5,1),level(13.9,2)],[0,1,1,2,1])
  const actor=new Character(poolFor(()=>source()),'boss')
  const parent=new T.Group()
  parent.add(actor.root);parent.position.z=18
  const camera=new T.Vector3()
  await actor.follow(camera)
  assert.equal(actor.lod,2)
  parent.position.z=8
  const pending=actor.follow(camera)
  assert.equal(actor.view.model.visible,false)
  await pending
  assert.equal(actor.lod,1)
  assert.equal(actor.view.model.visible,true)
})

test('one concurrent parse, independent mixers, shared geometry, dispose only after last release',async()=>{
  const gltf=source()
  let disposed=0
  gltf.scene.children[0].geometry.addEventListener('dispose',()=>disposed++)
  const pool=poolFor(url=>{assert.equal(url,'./models/runner/runner_lod1.glb');return gltf},0)
  const [a,b]=['Walk','Wave'].map(m=>new Character(pool,'runner',m))
  assert.equal(pool.loads,0)
  await Promise.all([a.select(1),b.select(1)])
  assert.equal(pool.loads,1)
  assert.notEqual(a.view.mixer,b.view.mixer)
  const [x,y]=[a,b].map(c=>c.view.model.children[0])
  assert.equal(x.geometry,y.geometry)
  assert.notEqual(x.skeleton.bones[0],y.skeleton.bones[0])
  a.update(.6)
  near(x.skeleton.bones[0].position.x,.3)
  near(y.skeleton.bones[0].position.x,0)
  a.dispose();pool.trim();assert.equal(disposed,0)
  b.dispose();assert.equal(disposed,1)
})

test('sample the latest motion and phase after network delay, even for unequal durations',async()=>{
  const wait=deferred()
  const a=new Character(poolFor(url=>url.includes('lod1')?wait.promise:source(2)),'boss','Walk')
  await a.select(0)
  const pending=a.select(1)
  a.update(.4)
  a.play('Wave');a.update(1.3)
  wait.resolve(source(4))
  await pending
  near(a.phase,.65);near(a.view.action.time,2.6)
  near(a.root.position.z,.296)
  assert.equal(a.motion,'Wave')
  a.update(1.5);assert.equal(a.motion,'Idle')
  a.play('SitDown');a.update(5);assert.equal(a.motion,'Sit')
  a.play('StandUp');a.update(5);assert.equal(a.motion,'Idle')
})

test('out-of-order loads and removal during loading cannot resurrect stale views',async()=>{
  const first=deferred(),last=deferred()
  const pool=poolFor(url=>url.includes('lod0')?first.promise:url.includes('lod2')?last.promise:source(),0)
  const a=new Character(pool,'clerk')
  const slow=a.select(0)
  await a.select(1)
  first.resolve(source())
  assert.equal(await slow,false)
  assert.equal(a.lod,1)
  const late=a.select(2)
  a.dispose()
  last.resolve(source())
  assert.equal(await late,false)
  assert.equal(a.root.children.length,0);assert.equal(pool.entries.size,0)
})

test('failed target holds current view without retry storm, then retries',async()=>{
  let fail=true
  const pool=poolFor(url=>{if(fail && url.includes('lod0')) throw Error('404'); return source()})
  const a=new Character(pool,'granny')
  await a.select(1)
  const camera=new T.Vector3()
  assert.equal(await a.follow(camera),false)
  await a.follow(camera)
  assert.equal(pool.loads,2);assert.equal(a.lod,1);assert.match(a.error.message,/404/)
  fail=false
  assert.equal(await a.retry(),true);assert.equal(a.lod,0)
})

test('LRU keeps the newest idle source and never evicts active leases',async()=>{
  const pool=poolFor(()=>source(),1)
  const a=new Character(pool,'rider')
  for (const lod of [0,1,0,2]) await a.select(lod)
  assert.equal(pool.loads,3)
  assert.equal(pool.hits,1)
  assert.equal(pool.entries.size,2)
  pool.trim();assert.equal(pool.entries.size,1)
  a.dispose();pool.trim();assert.equal(pool.entries.size,0)
})
