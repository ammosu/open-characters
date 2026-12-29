import test from 'node:test'
import assert from 'node:assert/strict'
import '../src/surface.js'

test('interrupting a crossfade preserves the previous mixture and retires inactive clips',()=>{
  const actions=Array.from({length:3},()=>({
    weight:1,
    getEffectiveWeight(){return this.weight},
    setEffectiveWeight(w){this.weight=w},
    stop(){this.stopped=true}
  }))
  const view={actions:[actions[0]]}
  OCSurface.transition(view,actions[1],.2)
  view.advanceFade(.1)
  OCSurface.transition(view,actions[2],.2)
  view.advanceFade(0)
  assert.deepEqual(actions.map(a=>a.weight),[.5,.5,0])
  for(let i=0;i<5;i++){
    view.advanceFade(.04)
    assert.ok(Math.abs(actions.reduce((sum,a)=>sum+a.weight,0)-1)<1e-8)
  }
  assert.deepEqual(view.actions,[actions[2]])
  assert.ok(actions[0].stopped&&actions[1].stopped)
})
