import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {basename,join} from 'node:path'
import {mkdirSync,readdirSync,writeFileSync,readFileSync} from 'node:fs'
import '../src/surface.js'
const run=10.03/30,rise=4.97/30
// Exercise real skinned rigs without loading textures or needing a renderer.
const base='../../build/repaired/light'
const files=process.argv.length>2?process.argv.slice(2):readdirSync(base).filter(n=>/_lod[012]\.glb$/.test(n)).map(n=>join(base,n))
if(!files.length)throw Error('Build the light assets first')
const output='../../build/terrain'
if(process.env.MATRICES)mkdirSync(output,{recursive:true})
for(const file of files){
  const buf=readFileSync(file),size=buf.readUInt32LE(12)
  const doc=JSON.parse(buf.subarray(20,20+size))
  delete doc.images;delete doc.textures;delete doc.materials
  for(const m of doc.meshes)for(const p of m.primitives)delete p.material
  doc.buffers[0].uri='data:application/octet-stream;base64,'+buf.subarray(28+size).toString('base64')
  globalThis.ProgressEvent??=class{}
  const g=await new GLTFLoader().parseAsync(JSON.stringify(doc),'')
  const matrices=[]
  const root=g.scene,mixer=new T.AnimationMixer(root)
  const surface=OCSurface(T,root,doc.asset.extras.soleVertices)
  let mesh
  root.traverse(o=>{if(o.isSkinnedMesh&&/^(Character|Outfit)/.test(o.name))mesh=o})
  const walk=mixer.clipAction(g.animations.find(a=>a.name==='Walk')).play()
  const sprint=mixer.clipAction(g.animations.find(a=>a.name==='Run')).play()
  let worst=0,delta=0,last,drift=0
  for(const sign of [1,-1,0]){
    last=null
    const height=(x,z)=>sign?rise*(1+Math.floor(z/run)):.2*z+.045*x
    for(let i=0;i<80;i++){
      surface.restore()
      const g=i/80,t=10.5+sign*2*(g-.275)
      const phase=sign?(g+.98)%1:g
      const w=sign?0:.5-.5*Math.cos(g*2*Math.PI)
      walk.time=phase*walk.getClip().duration;walk.setEffectiveWeight(1-w)
      sprint.time=((phase+.39)%1)*sprint.getClip().duration;sprint.setEffectiveWeight(w)
      mixer.update(0)
      root.rotation.set(0,sign<0?Math.PI:0,0)
      root.position.set(0,sign?(t+.5)*rise:0,sign?t*run:0)
      const stairs={amount:1,phase:g,rise:sign*rise}
      for(const [key,u] of [['right',g],['left',(g+.5)%1]]){
        const z0=(.275-u)*2*run,y0=height(0,t*run+sign*z0)
        stairs[key]={z0,z1:z0+2*run,y0,y1:y0+sign*2*rise}
      }
      surface.apply(height,1/60,w>.5?'Run':'Walk',Math.min(w,1-w),sign?stairs:null)
      if(process.env.MATRICES){
        mesh.skeleton.update()
        matrices.push(...mesh.skeleton.boneMatrices)
      }
      const [l,r]=surface.feet.map(f=>f.clearance)
      const e=Math.min(l,r)
      if(!Number.isFinite(e))throw Error(file)
      if(sign){
        worst=Math.max(worst,Math.abs(e))
        if(last!=null)delta=Math.max(delta,Math.abs(root.position.y-last))
        last=root.position.y
        drift=Math.max(drift,Math.abs(g<.5?r:l))
        if(process.env.DETAIL&&i%4===0)console.log(sign,i,...[root.position.y-(t+.5)*rise,l,r].map(x=>Math.round(x*1000)))
      } else if(e<-.001)throw Error('slope penetration '+e)
    }
  }
  if(matrices.length)writeFileSync(join(output,basename(file,'.glb')+'.bones'),new Float32Array(matrices))
  console.log(basename(file),...[worst,delta,drift].map(x=>+(x*1000).toFixed(3)))
  if(worst>.001||delta>.04||drift>.001)throw Error('Tread contact or hip discontinuity: '+file)
}
