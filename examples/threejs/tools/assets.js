import { readFile, mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'

const archive = JSON.parse(await readFile('release.json'))
const args = process.argv.slice(2)
const queue = args.includes('--all') ? Object.keys(archive) :
  args.length ? [...new Set(args)] : ['runner','granny','student-dress']
const source = 'https://github.com/ammosu/open-characters/releases/download/light-v1.0/'
for (const name of queue) if (!Object.hasOwn(archive, name)) throw Error('未知造型 ' + name)
const dir = await mkdtemp('.download-')
async function install(name) {
  const [size, digest] = archive[name]
  const file = join(dir, name + '.zip')
  await promisify(execFile)('curl', ['-fsSL','--retry','2','--max-time','180','-o',file,source+name+'.zip'])
  const bytes = await readFile(file)
  if (bytes.length !== size || createHash('sha256').update(bytes).digest('hex') !== digest)
    throw Error('版本與 release.json 不符，請先核對 GitHub Release')
  const files = unzipSync(bytes)
  const paths = ['CREDITS.txt', ...[0,1,2].map(i=>name+'_lod'+i+'.glb')].map(f=>name+'/'+f)
  for (const path of paths) if (!files[path]) throw Error('缺少 '+path)
  await mkdir('models/'+name, {recursive:true})
  for (const path of paths) await writeFile('models/'+path, files[path])
  console.log('OK', name, size)
}
async function worker() {
  while (queue.length) {
    const name = queue.shift()
    try { await install(name) }
    catch (error) { console.error(name,error.message.split('\n').at(-1) || error.message.slice(0,120)); process.exitCode=1 }
  }
}
try { await Promise.all([worker(),worker(),worker()]) }
finally { await rm(dir, {recursive:true,force:true}) }
