const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const root = __dirname
const args = process.argv.slice(2)
function option(name, fallback) {
  const inline = args.find(arg => arg.startsWith(`--${name}=`))
  if (inline) return inline.slice(name.length + 3)
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback
}
const host = option('host', process.env.HOST || '127.0.0.1')
const port = Number(option('port', process.env.PORT || '7100'))
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
  '.mp4': 'video/mp4', '.webm': 'video/webm'
}

http.createServer((req, res) => {
  let pathname
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname) }
  catch { res.writeHead(400).end('Bad request'); return }
  const file = path.resolve(root, `.${pathname}${pathname.endsWith('/') ? 'index.html' : ''}`)
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403).end('Forbidden'); return
  }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404).end('Not found'); return }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    })
    if (req.method === 'HEAD') res.end()
    else fs.createReadStream(file).pipe(res)
  })
}).listen(port, host, () => console.log(`Dragonfall preview: http://${host}:${port}/`))
