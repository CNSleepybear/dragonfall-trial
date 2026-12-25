// Render orthographic world-position buffers (Float32 RGBA per pixel, hardware z-buffered)
// of Silver Girls hands in bind pose for exact 3D cross-section analysis.
//
// Usage: node tools/render_hand_worldpos.mjs <specs.json> <outDir>
// specs.json: [{ "gid": 1, "sfx": "_R", "tag": "g1_R_dorsal", "camPos": [x,y,z], "tgt": [x,y,z], "up": [x,y,z], "halfH": 0.052, "res": 800 }]
// Output: <outDir>/<tag>.f32 (row-major RGBA32F starting at BOTTOM-LEFT of render target; flip vertically in Python with np.flipud)
//         <outDir>/meta.json
//
// Note: materials are replaced with FrontSide/DoubleSide matching EACH ORIGINAL mesh material side.
// Never force DoubleSide on all meshes: backfaces that are normally culled (e.g. skirt inner layers)
// would render in front of the hand and occlude it in the z-buffer.

import { chromium } from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SCR = process.env.DF_SCRATCH || 'C:/Users/Administrator/AppData/Local/Temp/dragonfall-lab-scratch'
const THREE_DIR = process.env.THREE_DIR || `${SCR}/m2m-node/node_modules/three`
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const specs = JSON.parse(fs.readFileSync(process.argv[2], 'utf-8'))
const OUT = process.argv[3] || '.fix-work/wpos'
fs.mkdirSync(OUT, { recursive: true })

const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<style>body{margin:0}</style></head><body>
<script type="module">
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
renderer.outputColorSpace = THREE.SRGBColorSpace
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
let curRoot = null
const loader = new GLTFLoader()
const wpMat = new THREE.MeshBasicMaterial({ side: THREE.FrontSide })
const wpMats = { [THREE.FrontSide]: wpMat }
wpMat.onBeforeCompile = (shader) => {
  const NL = String.fromCharCode(10)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>' + NL + 'varying vec3 vWPos;')
    .replace('#include <project_vertex>', '#include <project_vertex>' + NL + 'vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>' + NL + 'varying vec3 vWPos;')
    .replace('#include <dithering_fragment>', 'gl_FragColor = vec4(vWPos, 1.0);')
}
window.setup = async (gid) => {
  if (curRoot) scene.remove(curRoot)
  const gltf = await loader.loadAsync('/glb/girl' + gid + '.glb')
  curRoot = gltf.scene
  scene.add(curRoot)
  curRoot.traverse(o => {
    if (o.isSkinnedMesh) {
      const orig = Array.isArray(o.material) ? o.material : [o.material]
      const mats = orig.map(om => {
        const sd = om.side
        if (!wpMats[sd]) { const m = new THREE.MeshBasicMaterial({ side: sd }); m.onBeforeCompile = wpMat.onBeforeCompile; wpMats[sd] = m }
        return wpMats[sd]
      })
      o.material = Array.isArray(o.material) ? mats : mats[0]
      o.frustumCulled = false
    }
  })
  curRoot.updateMatrixWorld(true)
  return true
}
let rt = null
window.shoot = (spec) => {
  const S = spec.res || 800
  if (!rt || rt.width !== S) rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true })
  renderer.setRenderTarget(rt)
  renderer.setClearColor(0x000000, 0)
  renderer.clear()
  const hh = spec.halfH
  const cam = new THREE.OrthographicCamera(-hh, hh, hh, -hh, 0.005, 5)
  cam.position.set(...spec.camPos)
  cam.up.set(...spec.up)
  cam.lookAt(...spec.tgt)
  cam.updateMatrixWorld(true)
  renderer.render(scene, cam)
  const buf = new Float32Array(S * S * 4)
  renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf)
  renderer.setRenderTarget(null)
  const bytes = new Uint8Array(buf.buffer)
  let bin = ''
  const CH = 0x8000
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH))
  return btoa(bin)
}
window.ready = true
</script></body></html>`

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0])
  if (u === '/page.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(html); return }
  if (u.startsWith('/three/')) {
    const fp = path.join(THREE_DIR, u.slice(7))
    if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': 'application/javascript' }); fs.createReadStream(fp).pipe(res); return
  }
  if (u.startsWith('/glb/')) {
    const fp = path.join(ROOT, 'assets/silver-girls', path.basename(u))
    if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': 'model/gltf-binary' }); fs.createReadStream(fp).pipe(res); return
  }
  res.writeHead(404); res.end()
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist'] })
try {
  const p = await browser.newPage({ viewport: { width: 900, height: 900 } })
  p.on('pageerror', e => console.log('PAGEERR', e.message))
  await p.goto(`http://127.0.0.1:${port}/page.html`)
  await p.waitForFunction(() => window.ready === true)
  const meta = {}
  let lastG = null
  for (const s of specs) {
    if (s.gid !== lastG) { await p.evaluate(g => window.setup(g), s.gid); lastG = s.gid }
    const b64 = await p.evaluate(sp => window.shoot(sp), s)
    fs.writeFileSync(`${OUT}/${s.tag}.f32`, Buffer.from(b64, 'base64'))
    meta[s.tag] = { ...s }
  }
  fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta, null, 1))
} finally {
  await browser.close()
  await new Promise(r => server.close(r))
}
console.log('world-position buffers written:', specs.length, '->', OUT)
