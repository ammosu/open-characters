import * as T from 'three'
import { CharacterPool, Character } from './characters.js'
import { motions } from './catalog.js'
const $ = s=>document.querySelector(s)
const renderer = new T.WebGLRenderer({canvas:$('canvas'),antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30,1,0.1,80)
scene.background = new T.Color(0xe2ebe8)
scene.fog = new T.Fog(0xe2ebe8,10,40)
scene.add(new T.HemisphereLight(0xfffbf6,0xdbefed,1.8))
const key = new T.DirectionalLight(0xfff1dc,2.15)
key.position.set(4,6,4)
scene.add(key)
const grid = new T.GridHelper(70,70,0x94b4ab,0xbdd1ca)
grid.position.y=-0.005
scene.add(grid)
const terrain=new URLSearchParams(location.search).get('terrain')
const run=10.03/30,rise=4.97/30*(terrain==='down'?-1:1)
const flight=terrain==='up'||terrain==='down',slope=terrain==='slope'
const heightAt=(_,z)=>flight?rise*Math.floor(z/run+.5):slope ? .2*z : 0
function stairsAt(x,z){
  const phase=((.275+z/run*.5)%1+1)%1
  const step={amount:1,phase,rise,base:rise*z/run}
  for(const [key,u] of [['right',phase],['left',(phase+.5)%1]]){
    const z0=(.275-u)*2*run,y0=heightAt(x,z+z0)
    step[key]={z0,z1:z0+2*run,y0,y1:y0+2*rise}
  }
  return step
}
if(flight||slope){
  grid.visible=false
  const material=new T.MeshStandardMaterial({color:0xb0bfbd})
  if(flight){
    const tread=new T.BoxGeometry(5,1.8,run)
    for(let i=-7;i<=7;i++){
      const box=new T.Mesh(tread,material)
      box.position.set(0,i*rise-.9,i*run)
      scene.add(box)
    }
  }else{
    const ramp=new T.Mesh(new T.PlaneGeometry(7,6),material)
    ramp.rotation.x=-Math.PI/2-Math.atan(.2)
    scene.add(ramp)
  }
}
const pool = new CharacterPool()
const names = new URLSearchParams(location.search).get('looks')?.split(',').slice(0,4)
  || ['runner','runner','granny','student-dress']
const cast = names.map((name,i)=>{
  const actor = new Character(pool,name,flight||slope?'Walk':i===1?'Wave':'Idle')
  actor.heightAt=heightAt
  if(flight)actor.stairsAt=stairsAt
  actor.root.position.x=(i-(names.length-1)/2)*1.16
  scene.add(actor.root)
  const shadow = new T.Mesh(new T.CircleGeometry(0.34,40),new T.MeshBasicMaterial({color:0x214737,transparent:true,opacity:0.15}))
  shadow.rotation.x=-Math.PI/2
  shadow.scale.y=0.7
  shadow.visible=!flight&&!slope
  actor.root.add(shadow)
  const ui = $('#control').content.firstElementChild.cloneNode(true)
  $('#cast').append(ui)
  ui.querySelector('b').textContent='0'+(i+1)
  ui.querySelector('strong').textContent=name
  const select = ui.querySelector('select')
  select.setAttribute('aria-label',name+' '+(i+1)+' 動作')
  for (const m of motions) select.add(new Option(m,m))
  select.value=actor.motion
  let last=actor.motion
  select.onchange=()=>actor.play(last=select.value)
  const button=ui.querySelector('button')
  button.onclick=()=>actor.error ? actor.retry() : actor.play(last)
  return {actor,ui,select,button,progress:ui.querySelector('progress'),lod:ui.querySelector('em'),info:ui.querySelector('small')}
})
let paused=false
$('#pause').onclick=()=>{ paused=!paused; $('#pause').textContent=paused?'繼續':'暫停' }
$('#reset').onclick=()=>cast.forEach(({actor})=>{actor.root.position.z=0;actor.play('Idle')})
function resize(){
  const {clientWidth:w,clientHeight:h}=$('#stage')
  const d=Number($('#zoom').value)
  $('#meters').textContent=d.toFixed(1)+' m'
  renderer.setSize(w,h,false)
  if(flight||slope){
    const angle=terrain==='down' ? .92 : 2.24
    camera.position.set(Math.sin(angle)*d,1.22+.24*d,Math.cos(angle)*d)
  }else camera.position.set(0,1.22,d)
  camera.lookAt(0,0.88,0)
  camera.aspect=w/h
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(flight||slope ? 4.1 : 2.6,d*0.32,(names.length*1.16+0.8)/camera.aspect)/(2*d)))
  camera.updateProjectionMatrix()
  scene.fog.near=d+1
  scene.fog.far=d+17
}
$('#zoom').oninput=resize
for(const button of document.querySelectorAll('[data-m]')) button.onclick=()=>{ $('#zoom').value=button.dataset.m;resize() }
new ResizeObserver(resize).observe($('#stage'))
resize()
let then=performance.now(), refresh=0
renderer.setAnimationLoop(now=>{
  const dt=paused?0:Math.min(0.1,Math.max(0,(now-then)/1000))
  then=now
  for (const {actor} of cast) {
    const end=Math.min(1.6,0.15*Math.hypot(camera.position.x,camera.position.z))
    if (actor.root.position.z>end) actor.root.position.z=-end
    actor.update(dt)
    actor.follow(camera.position)
  }
  renderer.render(scene,camera)
  if (now<refresh) return
  refresh=now+100
  const errors=[]
  for (const {actor,ui,select,button,progress,lod,info} of cast) {
    if (document.activeElement!==select) select.value=actor.motion
    lod.textContent='LOD '+(actor.lod??'…')+(actor.lod!==actor.target?' → '+actor.target:'')
    progress.value=actor.phase
    info.textContent=actor.motion+' · '+actor.speed.toFixed(2)+' m/s · '+Math.floor(100*actor.phase)+'%'
    button.textContent=actor.error?'重試':'重播'
    ui.title=actor.error?.message??actor.look
    if (actor.error) errors.push(actor.look)
  }
  $('#status').textContent=errors.length?'載入失敗　'+[...new Set(errors)].join(', ')+'　請執行 npm run assets 後重試。':''
  $('#stats').textContent='載入 '+pool.loads+' 次　命中 '+pool.hits+' 次　快取 '+pool.entries.size+' 檔'
})
