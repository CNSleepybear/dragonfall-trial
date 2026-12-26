import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu']
})
const page = await browser.newPage({ viewport: { width: 700, height: 700 } })
await labs(page)
await page.goto('http://127.0.0.1:8077/model-lab.html?w=700&h=700', { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.labReady === true)

for (const h of [0, 2, 3]) {
  await page.evaluate(h => window.lab.load(h), h)
  await page.evaluate((h) => {
    const T = window.lab.T
    if (window.__maskMesh) { window.lab.scene.remove(window.__maskMesh); window.__maskMesh = null }
    const scales = [0.995, 1.011, 1.027, 1.067]
    const scale = scales[h], mul = 1000 / scale
    let skin = null
    window.lab.scene.traverse(o => { if (!skin && o.isSkinnedMesh && o.material?.map) skin = o })
    const g = skin.geometry, mapTex = skin.material.map
    const img = mapTex.image
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0)
    const texData = ctx.getImageData(0, 0, c.width, c.height).data
    const tw = c.width, th = c.height
    const rest = g.attributes.dfRest.array, uv = g.attributes.uv.array
    const n = g.attributes.position.count
    const skinCh = new Float32Array(n)
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    for (let i = 0; i < n; i++) {
      const u = uv[i * 2] / 65535, v = uv[i * 2 + 1] / 65535
      const tx = Math.min(tw - 1, Math.max(0, Math.round(u * tw)))
      const ty = Math.min(th - 1, Math.max(0, Math.round((1 - v) * th)))
      const o = (ty * tw + tx) * 4
      const r = lin(texData[o]), gg = lin(texData[o + 1]), b = lin(texData[o + 2])
      skinCh[i] = sm(.008, .078, r - b) * sm(.129, .29, gg)
    }
    const colArr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const x = rest[i * 3] * mul, y = rest[i * 3 + 1] * mul, z = rest[i * 3 + 2] * mul, k = Math.abs(x)
      const headZone = sm(1385, 1415, y) * (1 - sm(1680, 1710, y)) * (1 - sm(105, 135, k)) * sm(-120, -80, z)
      const neckZone = (1 - sm(1395, 1425, y)) * sm(-10, 30, z)
      const hw = headZone * (1 - sm(.08, .35, skinCh[i])) * (1 - neckZone)
      const isSkin = sm(.35, .75, skinCh[i]) * headZone
      colArr[i * 3] = hw
      colArr[i * 3 + 1] = isSkin * (1 - hw)
      colArr[i * 3 + 2] = Math.max(0, 1 - hw - isSkin) * (y > 1390 ? 1 : 0.3)
    }
    const geo = new T.B()
    geo.setAttribute('position', new T.b(new Float32Array(rest), 3))
    geo.setAttribute('color', new T.b(colArr, 3))
    geo.setIndex(new T.b(g.index.array, 1))
    const mat = new T.M({ vertexColors: true, side: 2, roughness: 0.8, metalness: 0 })
    const mesh = new T.c(geo, mat)
    window.lab.scene.add(mesh)
    window.__maskMesh = mesh
    // group original character root to hide
    window.__origRoots = []
    window.lab.scene.traverse(o => { if (o.isSkinnedMesh) window.__origRoots.push(o) })
  }, h)

  for (const [key, yaw] of [['front', 0], ['side', 1.5708], ['threeq', 0.6]]) {
    await page.evaluate(yaw => {
      window.lab.scene.traverse(o => { if (o.isMesh && o !== window.__maskMesh) o.visible = false })
      const t = window.lab.scene.getObjectByProperty('type', 'Scene')
      window.lab.shot({ yaw, pitch: 0.05, dist: 0.72, fov: 30, target: [0, 1.52, 0], settle: 0 })
    }, yaw)
    const buf = await page.locator('canvas').screenshot()
    writeFileSync(`tests/.model-lab/mask3d-h${h}-${key}.png`, buf)
  }
}
await browser.close()
console.log('done')
