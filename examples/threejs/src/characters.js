import { Group, Vector3, AnimationMixer, LoopOnce, LoopRepeat } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { profile, level, loops, motions } from './catalog.js'

function disposeSkeletons(root) {
  const skeletons = new Set()
  root.traverse(o=>{ if (o.isSkinnedMesh) skeletons.add(o.skeleton) })
  for (const s of skeletons) s.dispose()
}

// Only the cache owns geometry, materials and textures. Assumes self-contained GLBs.
function disposeSource({scene}) {
  disposeSkeletons(scene)
  const items = new Set(), images = new Set()
  scene.traverse(o=>{
    if (o.geometry) items.add(o.geometry)
    for (const m of [o.material].flat()) if (m) {
      items.add(m)
      for (const t of Object.values(m)) if (t?.isTexture) {
        items.add(t)
        images.add(t.image)
      }
    }
  })
  for (const item of items) item.dispose()
  for (const image of images) image?.close?.()
}

export class CharacterPool {
  constructor({base='./models/',loader=new GLTFLoader(),maxIdle=4}={}) {
    if (!Number.isInteger(maxIdle) || maxIdle<0) throw RangeError('maxIdle')
    this.base = base.replace(/\/?$/, '/')
    this.loader = loader
    this.maxIdle = maxIdle
    this.entries = new Map()
    this.loads = this.hits = this.clock = 0
  }

  async acquire(look,lod) {
    profile(look)
    if (![0,1,2].includes(lod)) throw RangeError('LOD')
    const url = this.base + look + '/' + look + '_lod' + lod + '.glb'
    let entry = this.entries.get(url)
    if (!entry) {
      this.loads++
      entry = {refs:0}
      this.entries.set(url,entry)
      entry.promise = Promise.resolve().then(()=>this.loader.loadAsync(url)).then(gltf=>{
        entry.source = gltf
        return gltf
      }).catch(error=>{
        this.entries.delete(url) // failed downloads can be retried
        throw new Error(url+' — '+error.message,{cause:error})
      })
    } else this.hits++
    entry.refs++ // reserve while awaiting, so eviction cannot race a waiter
    const source = await entry.promise
    let released = false
    return {source,release:()=>{
      if (released) return
      released = true
      entry.refs--
      entry.used = ++this.clock
      this.trim(this.maxIdle)
    }}
  }

  trim(keep=0) {
    const idle = [...this.entries].filter(([,e])=>!e.refs).sort((a,b)=>b[1].used-a[1].used)
    for (const [url,entry] of idle.slice(keep)) {
      this.entries.delete(url)
      disposeSource(entry.source)
    }
  }
}

function start(view,name,phase) {
  const clip = view.clips.get(name)
  if (!clip || !(clip.duration>0)) throw Error('找不到有效動作 '+name)
  view.mixer.stopAllAction()
  const repeat = loops.includes(name)
  const action = view.mixer.clipAction(clip).reset()
  action.setLoop(repeat ? LoopRepeat : LoopOnce,repeat ? Infinity : 1)
  action.clampWhenFinished = !repeat
  action.time = phase * clip.duration
  view.action = action.play()
  view.mixer.update(0)
}
function retire(view) {
  if (!view) return
  view.model.removeFromParent()
  view.mixer.stopAllAction()
  view.mixer.uncacheRoot(view.model)
  disposeSkeletons(view.model)
  view.release()
}

export class Character {
  constructor(pool,look,motion='Idle') {
    this.pool = pool
    this.look = look
    this.speeds = profile(look)
    this.root = new Group()
    this.point = new Vector3()
    this.lod = this.target = this.view = null
    this.ticket = 0
    this.disposed = false
    this.play(motion)
  }
  get phase() {
    const a = this.view?.action
    return a ? a.time/a.getClip().duration : 0
  }
  get speed() {
    return this.motion==='Walk' || this.motion==='Run' ? this.speeds[this.motion] : 0
  }
  play(name) {
    if (!motions.includes(name)) throw Error('未知動作 '+name)
    if (this.view) start(this.view,name,0)
    this.motion = name
  }

  // Safe to call each frame. Reject once per failed target, retry explicitly.
  follow(cameraWorldPosition) {
    const distance = this.root.getWorldPosition(this.point).distanceTo(cameraWorldPosition)
    if (this.view) this.view.model.visible = this.lod!==2 || distance>=14
    const next = level(distance,this.target)
    if (next!==this.target) return this.select(next)
    return this.pending
  }
  retry() { return this.select(this.target) }

  select(next) {
    if (this.disposed) return Promise.resolve(false)
    if (![0,1,2].includes(next)) throw RangeError('LOD')
    const id = ++this.ticket
    this.target = next
    this.error = null
    if (next===this.lod) return this.pending=Promise.resolve(true)
    return this.pending=this.swap(next,id)
  }
  async swap(next,id) {
    let lease, candidate
    try {
      lease = await this.pool.acquire(this.look,next)
      if (this.ticket!==id) { lease.release(); return false }
      const model = clone(lease.source.scene) // clone the complete rig, including helper bones
      candidate = {model,mixer:new AnimationMixer(model),release:lease.release,
        clips:new Map(lease.source.animations.map(c=>[c.name,c]))}
      // Sample on completion: the old view may have advanced or changed motion.
      start(candidate,this.motion,this.phase)
      const previous = this.view
      this.root.add(model)
      this.view = candidate
      this.lod = next
      retire(previous)
      return true
    } catch (error) {
      if (candidate && candidate!==this.view) retire(candidate)
      else if (!candidate) lease?.release()
      if (id===this.ticket) this.error=error
      return false
    }
  }

  update(seconds) {
    if (!this.view || this.disposed) return
    if (!(seconds>=0 && Number.isFinite(seconds))) throw RangeError('seconds')
    this.view.mixer.update(seconds)
    this.root.translateZ(this.speed * seconds)
    if (!loops.includes(this.motion) && this.view.action.paused)
      this.play(this.motion==='SitDown' ? 'Sit' : 'Idle')
  }
  dispose() {
    ++this.ticket
    this.disposed = true
    retire(this.view)
    this.view = null
    this.root.removeFromParent()
  }
}
