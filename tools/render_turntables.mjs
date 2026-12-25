// Offline-render 96-angle transparent turntable sprite sheets (12x8 grid, 360x400 cells)
// for the 5 Silver Girls. Wider cell aspect (0.9 vs legacy 0.75) prevents long weapons
// (girl1 rapier / girl3 greatsword) from clipping at the left/right frame borders.
// Sheets are packed directly in-browser to WebP (no PNG temp files left behind).
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'

export const TT_FRAMES = 96
export const TT_COLS = 12
export const TT_ROWS = 8
export const TT_CELL_W = 360
export const TT_CELL_H = 400

const PORT = Number(process.env.TURNTABLE_PORT || 8155)
const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('turntable server timeout')), 10000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(timer); resolve() } })
  server.on('error', reject)
})
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 900 } })
  page.setDefaultTimeout(0)
  await page.goto(`http://127.0.0.1:${PORT}/silver-codex.html`)
  await page.waitForFunction(() => window.__codexReady === true, null, { timeout: 90000 })
  fs.mkdirSync('art/silver-turntables', { recursive: true })

  for (let idx = 0; idx < 5; idx++) {
    // Single synchronous evaluate per character: codex's own RAF _loop cannot reset
    // camera position / size in between frames.
    const dataUrl = await page.evaluate(({ idx, cellW, cellH, cols, rows, frames }) => {
      const app = window.__codexApp
      return (async () => {
        const a = await app.ensureActor(idx)
        app.charIdx = idx
        app.lineup = false; app.followBone = null; app.autoRotate = false
        app.actors.forEach((x, k) => { if (x) x.outer.visible = k === idx })
        app.floor.visible = false; app.pedestal.visible = false
        app.scene.background = null
        app.renderer.setPixelRatio(1)
        app.renderer.setClearColor(0x000000, 0)
        app.renderer.setSize(540, 600, false)
        app.camera.aspect = 540 / 600; app.camera.fov = 34
        app.camera.updateProjectionMatrix()
        app.camera.position.set(0, 1.02, 4.55)
        app.camera.lookAt(0, 0.99, 0)
        // Signature knightly salute pose (held mid-salute) — heroic silhouette instead of limp neutral idle
        const poseClip = a.player.clips['aj_sword_salute']
        a.player.play('aj_sword_salute', 0); a.player.paused = true
        a.player.time = (poseClip ? poseClip.duration : 3.2) * 0.46
        a.player._apply()
        if (a.trail && a.trail.mesh) a.trail.mesh.visible = false

        const sheet = document.createElement('canvas')
        sheet.width = cols * cellW; sheet.height = rows * cellH
        const sctx = sheet.getContext('2d')
        const scratch = document.createElement('canvas')
        scratch.width = 540; scratch.height = 600
        const sc = scratch.getContext('2d')

        for (let f = 0; f < frames; f++) {
          a.outer.rotation.y = (f / frames) * Math.PI * 2
          a.outer.position.set(0, 0, 0)
          a.outer.updateMatrixWorld(true)
          app.scene.updateMatrixWorld(true)
          app.renderer.render(app.scene, app.camera)
          sc.clearRect(0, 0, 540, 600)
          sc.drawImage(app.canvas, 0, 0, 540, 600)
          const col = f % cols, row = Math.floor(f / cols)
          sctx.drawImage(scratch, 0, 0, 540, 600, col * cellW, row * cellH, cellW, cellH)
        }
        a.outer.rotation.y = 0
        return sheet.toDataURL('image/webp', 0.92)
      })()
    }, { idx, cellW: TT_CELL_W, cellH: TT_CELL_H, cols: TT_COLS, rows: TT_ROWS, frames: TT_FRAMES })

    const outPath = `art/silver-turntables/g${idx + 1}.webp`
    const tmpPath = outPath + '.tmp'
    fs.writeFileSync(tmpPath, Buffer.from(dataUrl.split(',')[1], 'base64'))
    fs.renameSync(tmpPath, outPath)
    console.log(`Rendered 96-angle turntable g${idx + 1}.webp (${Math.round(fs.statSync(outPath).size / 1024)} KB)`)
  }
} finally {
  await browser.close()
  server.kill()
}
