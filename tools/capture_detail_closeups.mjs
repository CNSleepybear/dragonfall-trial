// Close-up verification sheet for detail polish: straight thrust blade axis, skirt/hair follow, smooth ribbon trails.
import { instrument } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const PORT = Number(process.env.DETAIL_PORT || 8238)
const BASE = `http://127.0.0.1:${PORT}`
const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise(r => server.stdout.on('data', d => String(d).includes('Dragonfall preview') && r()))
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await instrument(page)
  page.setDefaultTimeout(120000)
  page.on('pageerror', e => console.error('PAGEERROR:', e.message))
  await page.goto(BASE + '/credits.html', { waitUntil: 'domcontentloaded' })
  const b64 = await page.evaluate(async () => {
    document.body.innerHTML = ''
    const cv = document.createElement('canvas'); cv.width = 440; cv.height = 330
    document.body.appendChild(cv)
    const T = await import('/l-BkoRo2O1y41P.js')
    const { preloadSilverHeroes, createSilverGameHero } = await import('/actors/silver-hero-actor.js')
    await preloadSilverHeroes()
    const pool = window.__silverMainPool
    const renderer = new T.a2({ canvas: cv, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(440, 330, false)
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = T.S
    const scene = new T.a4(); scene.background = new T.C(0x141f33)
    scene.add(new T.ah(0xe6eeff, 0x38445c, 2.3))
    const key = new T.ac(0xfff0dc, 2.8); key.position.set(3, 5, 4); scene.add(key)
    const rim = new T.ac(0x9cc4ff, 1.4); rim.position.set(-4, 3, -3); scene.add(rim)
    const ground = new T.c(new T.a9(0, 12, 64), new T.g({ color: 0x1d2b44 }))
    ground.rotation.x = -Math.PI / 2; scene.add(ground)
    for (let r = 0.5; r <= 4; r += 0.5) {
      const ring = new T.c(new T.a9(r, r + 0.01, 80), new T.g({ color: 0x3b5682 }))
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; scene.add(ring)
    }
    const cam = new T.y(34, 440 / 330, 0.1, 80)

    const specs = [
      { title: '反击突刺 cb_thrust 直线穿刺（刀轴正前伸出，不再像横甩）', hero: 2, dur: 0.72, co: [-2.9, 1.2, 1.5], lookY: 0.8, phases: [0.06, 0.16, 0.26, 0.34, 0.42, 0.52, 0.68, 0.9], st: u => ({ state: 'heavy', phase: u, duration: 0.72, age: u * 0.72, attack: { reverse: true, hits: [0.26], duration: 0.72 } }) },
      { title: '横斩 cb_slash1 右后侧机位：裙摆侧片让腿 + 发束惯性随摆 + 连续刀光', hero: 2, dur: 0.75, co: [2.4, 1.4, -2.2], lookY: 0.85, phases: [0.06, 0.16, 0.26, 0.32, 0.38, 0.48, 0.64, 0.88], st: u => ({ state: 'light', combo: 0, phase: u, duration: 0.75, age: u * 0.75, attack: { hits: [0.22], duration: 0.75 } }) },
      { title: '反斩 cb_slash2 左后侧机位：裙摆侧片与长发惯性跟随', hero: 2, dur: 0.82, co: [-2.4, 1.4, -2.2], lookY: 0.85, phases: [0.06, 0.16, 0.26, 0.32, 0.38, 0.48, 0.64, 0.88], st: u => ({ state: 'light', combo: 1, phase: u, duration: 0.82, age: u * 0.82, attack: { hits: [0.25], duration: 0.82 } }) },
      { title: '蓄力重劈 cb_heavy：平滑弧线刀光（无直角折线方框）+ 裙摆随弓步外张', hero: 2, dur: 1.1, co: [-2.7, 1.35, 2.3], lookY: 0.78, phases: [0.08, 0.22, 0.36, 0.44, 0.5, 0.56, 0.66, 0.86], st: u => ({ state: 'heavy', phase: u, duration: 1.1, age: u * 1.1, attack: { hits: [0.44], duration: 1.1 } }) },
      { title: '前闪低身突进 ual_slide：宽距低弓步 + 裙摆不压腿 + 发束后扬', hero: 2, dur: 0.4, co: [-2.6, 1.1, 1.4], lookY: 0.62, phases: [0.06, 0.18, 0.3, 0.42, 0.54, 0.66, 0.8, 0.96], st: u => ({ state: 'dodge', yaw: 0, dodgeYaw: 0, phase: u, duration: 0.4 }) },
      { title: '滞空循环 ual_jump_air：前倾角约 22°（自然空姿）+ 头发微动', hero: 0, dur: 1.4, co: [-2.6, 1.65, 2.3], lookY: 1.05, phases: [0.04, 0.2, 0.36, 0.52, 0.68, 0.8, 0.9, 0.99], st: u => ({ state: 'air', phase: u, duration: 1.4 }) }
    ]

    async function runRow(sp) {
      for (const p of pool) { if (p) { p.root.visible = false; p.sa.outer.visible = false; if (p.sa.trail) p.sa.trail.clear() } }
      const inst = createSilverGameHero(sp.hero, scene)
      if (inst.root.parent !== scene) scene.add(inst.root)
      inst.root.visible = true; inst.sa.outer.visible = true
      if (inst.sa.trail?.mesh) inst.sa.trail.mesh.visible = true
      inst.sa.trail?.clear()
      inst._standUpAge = -1; inst._prevDown = false; inst._landAge = -1
      inst.root.position.set(0, 0, 0); inst.root.rotation.set(0, 0, 0)
      let simT = 200
      for (let i = 0; i < 24; i++) { simT += 1 / 60; inst.animate(1 / 60, simT, { state: 'idle', yaw: 0 }) }
      inst.sa.trail?.clear()

      const shots = new Map()
      const steps = 180, dt = sp.dur / steps
      let cursor = 0
      const targets = [...sp.phases].sort((a, b) => a - b)
      for (let k = 1; k <= steps && cursor < targets.length; k++) {
        const u = k / steps
        if (sp.hero === 0 && sp.st(u).state === 'air') inst.root.position.y = 0
        inst.animate(dt, simT, sp.st(u), null)
        simT += dt
        inst.root.updateMatrixWorld(true)
        if (u >= targets[cursor] - 1e-9) {
          cam.position.set(inst.root.position.x + sp.co[0], sp.co[1] + (inst.root.position.y || 0), inst.root.position.z + sp.co[2])
          cam.lookAt(inst.root.position.x, (inst.root.position.y || 0) + sp.lookY, inst.root.position.z)
          renderer.render(scene, cam)
          shots.set(cursor, { img: cv.toDataURL('image/jpeg', 0.92), label: `相位 ${targets[cursor].toFixed(2)} · ${inst.getActionState().clip}` })
          cursor++
        }
      }
      while (shots.size < 8) shots.set(shots.size, shots.get(shots.size - 1))
      return { title: sp.title, cells: [...shots.values()] }
    }

    const rows = []
    for (const sp of specs) rows.push(await runRow(sp))

    const cW = 400, cH = 300, lH = 26, hH = 36, tH = 54
    const out = document.createElement('canvas')
    out.width = cW * 8; out.height = tH + rows.length * (cH + lH + hH + 8) + 12
    const ctx = out.getContext('2d')
    ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, out.width, out.height)
    ctx.fillStyle = '#f5dcaa'; ctx.font = 'bold 26px sans-serif'
    ctx.fillText('细节打磨特写验收（突刺刀轴 / 裙摆让腿 / 发束惯性 / Catmull-Rom 平滑刀光）', 18, 36)
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
    let y = tH
    for (const r of rows) {
      ctx.fillStyle = '#1d2d4a'; ctx.fillRect(0, y, out.width, hH)
      ctx.fillStyle = '#8fe8c8'; ctx.font = 'bold 19px sans-serif'
      ctx.fillText(r.title, 16, y + 25)
      y += hH
      for (let c = 0; c < 8; c++) {
        const im = await loadImg(r.cells[c].img)
        ctx.drawImage(im, c * cW, y, cW, cH)
        ctx.strokeStyle = '#273a5c'; ctx.strokeRect(c * cW, y, cW, cH)
        ctx.fillStyle = '#152238'; ctx.fillRect(c * cW, y + cH, cW, lH)
        ctx.fillStyle = '#d7e5ff'; ctx.font = '14px sans-serif'
        ctx.fillText(r.cells[c].label, c * cW + 8, y + cH + 18)
      }
      y += cH + lH + 8
    }
    return out.toDataURL('image/jpeg', 0.88).split(',')[1]
  })
  fs.writeFileSync('stills/detail-polish-verified.jpg', Buffer.from(b64, 'base64'))
  console.log('Saved stills/detail-polish-verified.jpg', (fs.statSync('stills/detail-polish-verified.jpg').size / 1048576).toFixed(2), 'MB')
} finally {
  await browser.close()
  server.kill()
}
