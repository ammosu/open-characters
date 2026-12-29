const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../build')
const validator = require(require.resolve('gltf-validator', {paths:[path.join(root, 'check')]}))

async function check() {
  const base = path.join(root, 'repaired')
  const files = fs.readFileSync(path.join(base, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/)
  const report = {}
  let failures = 0
  for (const row of files) {
    const [hash, name] = row.split('  ')
    if (!/^(light|full)\/[\w-]+\.glb$/.test(name)) throw Error('Invalid path')
    const data = fs.readFileSync(path.join(base, name))
    if (require('node:crypto').createHash('sha256').update(data).digest('hex') !== hash) throw Error(name)
    const {issues} = await validator.validateBytes(data, {writeTimestamp:false})
    failures += issues.numErrors + issues.numWarnings
    report[name] = {errors:issues.numErrors, warnings:issues.numWarnings, messages:issues.messages.filter(m=>m.severity<2)}
  }
  fs.writeFileSync(path.join(root, 'validation.json'), JSON.stringify(report, null, 2))
  console.log(files.length, 'models,', failures, 'errors or warnings')
  if (failures) process.exitCode = 1
}
check().catch(err=>{console.error(err);process.exitCode=1})
