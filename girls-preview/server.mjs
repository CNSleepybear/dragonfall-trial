import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

let port = 7100, host = '127.0.0.1'
const argv = process.argv.slice(2)
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a === '--port' && argv[i + 1]) port = Number(argv[++i])
  else if (a.startsWith('--port=')) port = Number(a.slice(7))
  else if (a === '--host' && argv[i + 1]) host = argv[++i]
  else if (a.startsWith('--host=')) host = a.slice(7)
  else if (/^\d+$/.test(a) && !a.startsWith('-')) port = Number(a)
}
if (process.env.PORT && !argv.some(a => a.startsWith('--port'))) port = Number(process.env.PORT)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
}

http.createServer((req, res) => {
  try {
    const u = decodeURIComponent((req.url || '/').split('?')[0])
    const rel = u === '/' || u === '' ? '/silver-girls.html' : u
    const full = rel === '/silver-girls.html' ? path.join(root, 'tools/fixtures/silver-girls.html.txt') : path.resolve(root, '.' + rel)
    if (!full.startsWith(root + path.sep)) { res.writeHead(403); res.end('Forbidden'); return }
    fs.stat(full, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end('Not Found'); return }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'no-cache'
      })
      fs.createReadStream(full).pipe(res)
    })
  } catch (e) {
    res.writeHead(500); res.end(String(e))
  }
}).listen(port, host, () => {
  console.log(`Silver girls showcase dev server at http://127.0.0.1:${port}/ (serving ${root})`)
})
