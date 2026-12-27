// Loopback-only static server for the demo. Run from the project directory.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.txt':'text/plain','.glb':'model/gltf-binary'}
const port=Number(process.env.PORT || 8080)
createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost')
    const path = url.pathname==='/' ? 'index.html' : url.pathname.slice(1)
    if (!/^[a-z0-9_./-]+$/i.test(path) || path.includes('..') || !types[extname(path)] ||
      !/^(index\.html|CREDITS\.txt|src\/|test\/|models\/|node_modules\/three\/)/.test(path)) throw Error()
    const info=await stat(path)
    if (!info.isFile()) throw Error()
    res.writeHead(200,{'Content-Type':types[extname(path)]+'; charset=utf-8','Content-Length':info.size,'Cache-Control':'no-cache'})
    createReadStream(path).on('error',()=>res.destroy()).pipe(res)
  } catch { res.writeHead(404);res.end('Not found') }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
