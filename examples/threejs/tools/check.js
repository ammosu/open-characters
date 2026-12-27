import { readFile,stat } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { looks, motions, profile } from '../src/catalog.js'

const credits = await readFile('CREDITS.txt','utf8')
const rows = []
const args = process.argv.slice(2)
const names = args.includes('--all') ? looks : args.length ? args : ['runner','granny','student-dress']
for (const name of names) {
  profile(name)
  const prefix='models/'+name+'/'
  assert.equal((await readFile(prefix+'CREDITS.txt','utf8')).replaceAll('\r',''),credits.replaceAll('\r',''),name)
  for (const lod of [0,1,2]) {
    const path=prefix+name+'_lod'+lod+'.glb'
    const b=await readFile(path)
    assert.equal(b.toString('ascii',0,4),'glTF',path)
    assert.equal(b.readUInt32LE(4),2,path)
    assert.equal(b.readUInt32LE(8),(await stat(path)).size,path)
    assert.equal(b.toString('ascii',16,20),'JSON',path)
    const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
    assert.deepEqual(j.animations.map(a=>a.name).sort(),[...motions].sort(),path)
    assert.ok(j.skins?.length && j.skins.every(s=>s.joints.length>=55),path)
    assert.ok(![...j.buffers,...j.images].some(x=>x.uri),path)
    let triangles=0
    for (const n of j.nodes) if (n.mesh!==undefined) {
      for (const p of j.meshes[n.mesh].primitives) {
        assert.equal(p.mode??4,4,path)
        triangles+=j.accessors[p.indices??p.attributes.POSITION].count/3
      }
    }
    rows.push([name,lod,b.length,triangles,j.skins[0].joints.length,j.animations.length])
  }
}
console.log('look,lod,bytes,triangles,firstSkinJoints,clips')
for (const row of rows) console.log(row.join(','))
for (const k of [0,1,2,'all']) {
  const r=rows.filter(row=>row[1]===k || k==='all')
  console.error('LOD',k,'files',r.length,'bytes',r.reduce((s,a)=>s+a[2],0),'triangles',r.reduce((s,a)=>s+a[3],0))
}
