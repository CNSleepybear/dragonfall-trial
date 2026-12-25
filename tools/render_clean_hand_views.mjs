// Render pure hand-skin orthographic views (ONLY triangles with base Hand weight > 0.6) of static bind GLBs.
// Pure-skin filtering removes cuffs, sleeves, props, ornaments and the other hand from view, so 2D connected
// components cleanly separate individual fingers.
//
// Usage: node tools/render_clean_hand_views.mjs <keep_and_frames.json> <outDir>
//   input json: { "SCR": "<scratch abs path>", "keep": { "1": { "_R": [0/1,...], "_L": [...] } },
//                 "frames": { "1": { "_R": { "dMean": [...], "uLat": [...], "ctr": [...] } } } }
// Output: <outDir>/g{gid}{R|L}_az{0,45,...}_raw.png and <outDir>/meta.json (camera bases per tag/az).
import { chromium } from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SCR_DEFAULT = 'C:/Users/Administrator/AppData/Local/Temp/dragonfall-lab-scratch'
const THREE_DIR = `${process.env.THREE_DIR || `${SCR_DEFAULT}/m2m-node/node_modules/three`}`
const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf-8'))
const outDir = process.argv[3]
fs.mkdirSync(outDir, { recursive: true })
const SCR = input.SCR || SCR_DEFAULT
const keepMap = input.keep
const frameMap = input.frames

const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<style>body{margin:0;background:#182230}</style></head><body>
<script type="module">
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.outputColorSpace = THREE.SRGBColorSpace
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x182230)
scene.add(new THREE.HemisphereLight(0xffffff, 0x7788aa, 2.5))
const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 2, 1); scene.add(k1)
let curRoot = null
window.setup = async (url, keepR, keepL) => {
  if (curRoot) scene.remove(curRoot)
  const gltf = await new GLTFLoader().loadAsync(url)
  curRoot = gltf.scene
  scene.add(curRoot)
  curRoot.traverse(o => {
    if (o.isMesh) {
      const g = o.geometry.clone()
      const pos = g.attributes.position.array
      if (pos.length / 3 !== keepR.length) { o.visible = false; return }
      const idx = g.index ? g.index.array : null
      if (idx) {
        const out = []
        for (let i = 0; i < idx.length; i += 3) {
          const a = idx[i], b = idx[i + 1], c = idx[i + 2]
          if ((keepR[a] && keepR[b] && keepR[c]) || (keepL[a] && keepL[b] && keepL[c])) out.push(a, b, c)
        }
        g.setIndex(out)
      }
      o.geometry = g
      o.material = new THREE.MeshStandardMaterial({ color: 0xf3d5c5, roughness: 0.7, metalness: 0, side: THREE.DoubleSide })
      o.frustumCulled = false
    }
  })
  curRoot.updateMatrixWorld(true)
  return true
}
window.shoot = (sp) => {
  const S = 700
  renderer.setSize(S, S)
  const dMean = new THREE.Vector3(...sp.dMean).normalize()
  const uLat0 = new THREE.Vector3(...sp.uLat)
  const uLat = uLat0.clone().sub(dMean.clone().multiplyScalar(uLat0.dot(dMean))).normalize()
  let nPalm = new THREE.Vector3().crossVectors(dMean, uLat).normalize()
  if (sp.sfx === '_R') nPalm.negate()
  const ctr = new THREE.Vector3(...sp.ctr)
  const az = sp.az * Math.PI / 180
  const dirOut = nPalm.clone().multiplyScalar(Math.cos(az)).addScaledVector(uLat, Math.sin(az)).normalize()
  const camF = dirOut.clone().negate()
  const right = new THREE.Vector3().crossVectors(camF, dMean).normalize()
  const camUp = new THREE.Vector3().crossVectors(right, camF).normalize()
  const HALF_MM = 56.0
  const half = HALF_MM * 0.001
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.5 - 0.042, 0.5 + 0.042)
  cam.position.copy(ctr).addScaledVector(dirOut, 0.5)
  cam.up.copy(camUp)
  cam.lookAt(ctr)
  cam.updateMatrixWorld(true)
  renderer.render(scene, cam)
  return {
    data: renderer.domElement.toDataURL('image/png'),
    right: right.toArray(), up: camUp.toArray(), fwd: camF.toArray(), halfMm: HALF_MM, ctr: ctr.toArray()
  }
}
window.ready = true
</script></body></html>`

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0])
  if (u === '/page.html') { res.writeHead(200, 'text/html'); res.end(html); return }
  if (u.startsWith('/three/')) {
    const fp = path.join(THREE_DIR, u.slice(7))
    if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': 'application/javascript' }); fs.createReadStream(fp).pipe(res); return
  }
  if (u.startsWith('/file/')) {
    const fp = decodeURIComponent(u.slice(6))
    if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': 'model/gltf-binary' }); fs.createReadStream(fp).pipe(res); return
  }
  res.writeHead(404); res.end()
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist'] })
try {
  const p = await browser.newPage({ viewport: { width: 720, height: 720 } })
  p.on('pageerror', e => console.log('PAGEERR', e.message))
  await p.goto(`http://127.0.0.1:${port}/page.html`)
  await p.waitForFunction(() => window.ready === true)
  const meta = {}
  for (let gid = 1; gid <= 5; gid++) {
    await p.evaluate(([u, kr, kl]) => window.setup(u, kr, kl), [
      `http://127.0.0.1:${port}/file/${encodeURIComponent(`${SCR}/static-glb-backup/girl${gid}.glb`)}`,
      keepMap[String(gid)]._R, keepMap[String(gid)]._L
    ])
    for (const sfx of ['_R', '_L']) {
      const f = frameMap[String(gid)][sfx]
      const tag = `g${gid}${sfx === '_R' ? 'R' : 'L'}`
      meta[tag] = {}
      for (const az of [0, 45, 90, 135, 180, 225, 270, 315]) {
        const r = await p.evaluate(sp => window.shoot(sp), { dMean: f.dMean, uLat: f.uLat, ctr: f.ctr, sfx, az })
        fs.writeFileSync(`${outDir}/${tag}_az${az}_raw.png`, Buffer.from(r.data.split(',')[1], 'base64'))
        meta[tag][az] = { right: r.right, up: r.up, fwd: r.fwd, halfMm: r.halfMm, ctr: r.ctr }
      }
    }
  }
  fs.writeFileSync(`${outDir}/meta.json`, JSON.stringify(meta, null, 2))
} finally {
  await browser.close()
  await new Promise(r => server.close(r))
}
console.log('clean hand views rendered to', outDir)
