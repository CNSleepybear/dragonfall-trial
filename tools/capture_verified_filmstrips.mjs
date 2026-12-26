// Renders phase-accurate 8-frame continuous filmstrips using the production SilverMainHero adapter.
// Uses deterministic real-dt stepping (crossfade + trail + CCD bottle + stand-up state machine all live).
import { instrument } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const PORT = Number(process.env.FILM_PORT || 8221)
const BASE = `http://127.0.0.1:${PORT}`

const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('server timeout')), 10000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(t); resolve() } })
  server.on('error', reject)
})

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await instrument(page)
  page.setDefaultTimeout(120000)
  page.on('pageerror', e => console.error('PAGEERROR:', e.message))
  page.on('console', m => { if (m.type() === 'log' || m.type() === 'error') console.log('[page]', m.text()) })
  await page.goto(BASE + '/credits.html', { waitUntil: 'domcontentloaded' })

  const result = await page.evaluate(async ({ BASE }) => {
    document.body.innerHTML = ''
    document.body.style.cssText = 'margin:0;background:#0d1422;overflow:hidden'
    const cv = document.createElement('canvas')
    cv.width = 440; cv.height = 330
    document.body.appendChild(cv)

    const T = await import('/l-BkoRo2O1y41P.js')
    const { preloadSilverHeroes, createSilverGameHero } = await import('/actors/silver-hero-actor.js')
    await preloadSilverHeroes()
    const pool = window.__silverMainPool

    const renderer = new T.a2({ canvas: cv, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(440, 330, false)
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = T.S
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = 2

    const scene = new T.a4()
    scene.background = new T.C(0x131d31)
    scene.add(new T.ah(0xdde9ff, 0x2a3348, 2.1))
    const key = new T.ac(0xfff0d8, 2.6)
    key.position.set(3.5, 6, 4.5)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    scene.add(key)
    const rim = new T.ac(0x88b8ff, 1.6)
    rim.position.set(-4, 3, -4)
    scene.add(rim)

    // Ground disc + concentric rings + axis cross so foot placement / slide travel is legible
    const ground = new T.c(new T.a9(0, 14, 64), new T.g({ color: 0x1c2940 }))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)
    for (let r = 0.5; r <= 6.0; r += 0.5) {
      const ring = new T.c(new T.a9(r, r + (r % 1 === 0 ? 0.014 : 0.007), 96), new T.g({ color: r % 1 === 0 ? 0x44618f : 0x2b3e5e }))
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.004
      scene.add(ring)
    }
    // Radial spokes every 45 degrees built from thin rotated plane strips (RingGeometry arcs)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const strip = new T.c(new T.a9(0.01, 6, 1, 1, a, 0.0016), new T.g({ color: 0x334b73 }))
      strip.rotation.x = -Math.PI / 2
      strip.position.y = 0.003
      scene.add(strip)
    }

    const camera = new T.y(34, 440 / 330, 0.1, 80)
    const camOffset = new T.V(-2.05, 1.5, 3.55)
    const lookTarget = new T.V(0, 0.78, 0)
    function placeCamera(fx, fz, specOff) {
      const co = specOff || [camOffset.x, camOffset.y, camOffset.z]
      camera.position.set(fx + co[0], co[1], fz + co[2])
      lookTarget.set(fx, 0.78, fz)
      camera.lookAt(lookTarget)
    }

    function settleAll(exceptIdx) {
      for (const inst of pool) {
        if (!inst) continue
        if (inst.sa.trail?.mesh) inst.sa.trail.mesh.visible = false
        inst.sa.trail?.clear()
        if (inst.heroIndex !== exceptIdx) {
          inst.root.visible = false
          inst.sa.outer.visible = false
          if (inst.bottle) inst.bottle.visible = false
        }
      }
    }

    async function captureRow(spec) {
      const heroIdx = spec.hero ?? 0
      const inst = createSilverGameHero(heroIdx, scene)
      if (inst.root.parent !== scene) scene.add(inst.root)
      settleAll(heroIdx)
      inst.root.visible = true
      inst.sa.outer.visible = true
      if (inst.sa.trail?.mesh) inst.sa.trail.mesh.visible = true
      inst.sa.trail?.clear()

      // Reset state machine internals
      inst._standUpAge = -1; inst._prevDown = false; inst._landAge = -1; inst._vySmooth = 0; inst._airDropTime = 0
      let simTime = 100
      let baseX = 0, baseZ = 0
      inst.root.position.set(baseX, 0, baseZ)
      inst.root.rotation.set(0, spec.yaw || 0, 0)
      inst._lastRootY = 0

      // Warm idle settle (or custom pre-roll for getup / combo follow-through)
      if (spec.preRoll) {
        for (let i = 0; i < 45; i++) {
          simTime += 1 / 60
          inst.root.position.set(baseX, 0, baseZ)
          const s = spec.preRoll(i / 45)
          inst.animate(1 / 60, simTime, s)
          if (inst.sa.trail) inst.sa.trail.clear()
        }
      } else {
        for (let i = 0; i < 24; i++) {
          simTime += 1 / 60
          inst.animate(1 / 60, simTime, { state: 'idle', yaw: spec.yaw || 0 })
        }
      }
      inst.sa.trail?.clear()

      const targets = spec.phases || Array.from({ length: 8 }, (_, i) => (i + 0.5) / 8)
      const frames = []
      let tLocal = 0
      const dur = spec.duration
      const steps = 160
      const dt = dur / steps
      let cursor = 0
      for (let step = 1; step <= steps && cursor < targets.length; step++) {
        tLocal = (step / steps) * dur
        const u = tLocal / dur
        const s = spec.stateAt(u, tLocal, inst)
        const dx = inst.root.position.x, dz = inst.root.position.z
        inst.animate(dt, simTime, s, new T.V(baseX + camOffset.x, 1.5, baseZ + camOffset.z))
        simTime += dt
        // Track horizontal root offset for ground-relative camera (shows real foot travel vs world origin)
        const fx = inst.root.position.x, fz = inst.root.position.z
        if (Math.abs(inst.root.position.y) > 2) inst.root.position.y = 0
        placeCamera(fx * (spec.followRoot ? 1 : 0), fz * (spec.followRoot ? 1 : 0), spec.camOffset)
        renderer.render(scene, camera)
        while (cursor < targets.length && u >= targets[cursor] - 1e-9) {
          const snapU = targets[cursor]
          const st = inst.getActionState()
          frames.push({
            img: cv.toDataURL('image/jpeg', 0.92),
            label: `相位 ${snapU.toFixed(2)} · ${st.clip} @${(st.phase || 0).toFixed(2)}${st.trailActive ? ' · 刀光' : ''}${st.healOverlay ? ` · 瓶距${(st.bottleMouthDist || 0).toFixed(3)}m` : ''}${st.standUp ? ' · 起身' : ''}`
          })
          cursor++
        }
      }
      while (frames.length < 8) frames.push(frames[frames.length - 1])
      return frames.slice(0, 8)
    }

    const atkPhases = [0.04, 0.14, 0.24, 0.32, 0.42, 0.56, 0.74, 0.92]
    const specsA = [
      {
        title: '赤璃 · 星刃横斩 cb_slash1（下蹲拧腰蓄力 → 跨步挥砍刀光 → 随挥）',
        hero: 2, duration: 0.75, phases: atkPhases,
        stateAt: u => ({ state: 'light', combo: 0, phase: u, duration: 0.75, age: u * 0.75, yaw: 0, attack: { hits: [0.22], duration: 0.75 } })
      },
      {
        title: '赤璃 · 回身反斩 cb_slash2（骨盆反转衔接回砍）',
        hero: 2, duration: 0.82, phases: atkPhases,
        stateAt: u => ({ state: 'light', combo: 1, phase: u, duration: 0.82, age: u * 0.82, yaw: 0, attack: { hits: [0.245], duration: 0.82 } })
      },
      {
        title: '赤璃 · 星辉终结斩 cb_slash3（高举过顶 → 深弓步劈落）',
        hero: 2, duration: 0.96, phases: [0.02, 0.12, 0.24, 0.34, 0.44, 0.58, 0.76, 0.94],
        stateAt: u => ({ state: 'light', combo: 2, phase: u, duration: 0.96, age: u * 0.96, yaw: 0, attack: { hits: [0.30], duration: 0.96 } })
      },
      {
        title: '赤璃 · 蓄力碎星重劈 cb_heavy（充分后仰抬剑 → 重心猛沉砸地）',
        hero: 2, duration: 1.1, phases: [0.04, 0.18, 0.32, 0.44, 0.52, 0.64, 0.78, 0.94],
        stateAt: u => ({ state: 'heavy', phase: u, duration: 1.1, age: u * 1.1, yaw: 0, attack: { hits: [0.44], duration: 1.1 } })
      },
      {
        title: '赤璃 · 反击突刺 cb_thrust（低重心大弓步直线穿刺）',
        hero: 2, duration: 0.95, phases: atkPhases,
        stateAt: u => ({ state: 'heavy', phase: u, duration: 0.95, age: u * 0.95, yaw: 0, attack: { reverse: true, hits: [0.26], duration: 0.95 } })
      },
      {
        title: '薇尔拉 · 时隙斩 4 段连击战技（cb_slash1 → cb_slash2 → cb_thrust → cb_slash3）',
        hero: 0, duration: 0.76, phases: [0.04, 0.14, 0.24, 0.36, 0.46, 0.58, 0.72, 0.9],
        stateAt: u => ({ state: 'skill', phase: u, duration: 0.76, age: u * 0.76, yaw: 0, attack: { hits: [0.08, 0.16, 0.25, 0.35], duration: 0.76 } })
      },
      {
        title: '露克丝 · 长杖普攻（杖首武器轴标定 + 贴地弓步横扫）',
        hero: 1, duration: 0.85, phases: atkPhases,
        stateAt: u => ({ state: 'light', combo: 0, phase: u, duration: 0.85, age: u * 0.85, yaw: 0, attack: { hits: [0.25], duration: 0.85 } })
      }
    ]

    const specsB = [
      {
        title: '星盾格挡 cb_guard（Sword_Block 架挡保持段 · 剑身斜架身前拦截）',
        hero: 0, duration: 0.65, camOffset: [-3.3, 1.4, 1.8], phases: [0.02, 0.16, 0.32, 0.48, 0.64, 0.78, 0.9, 0.99],
        stateAt: u => ({ state: 'parry', phase: u, duration: 0.65, age: u * 0.65, yaw: 0 })
      },
      {
        title: '受击后仰 cb_hit（Idle_Shield_Break 站立顿挫后仰段 + 方向受击倾斜，不再前扑深蹲）',
        hero: 0, duration: 0.48, phases: [0.02, 0.14, 0.26, 0.38, 0.52, 0.68, 0.84, 0.98],
        stateAt: (u, t) => ({ state: 'hurt', phase: u, duration: 0.48, age: t, reactionAge: t, hitForce: 0.6, knockYaw: Math.PI, yaw: 0 })
      },
      {
        title: '前闪低身突进 ual_slide（Shield_Dash 低弓步压身冲刺 · 镜头跟随角色显示位移）',
        hero: 2, duration: 0.4, followRoot: true, phases: [0.02, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.98],
        stateAt: (u, t, inst) => {
          inst.root.position.z += (u < 0.7 ? 3.2 : 1.0) * (0.4 / 160)
          return { state: 'dodge', yaw: 0, dodgeYaw: 0, phase: u, duration: 0.4, age: t }
        }
      },
      {
        title: '原生喝药 ual_consume + CCD 药瓶对嘴（手与瓶随手臂自然送至嘴边）',
        hero: 3, duration: 1.05, phases: [0.04, 0.16, 0.28, 0.4, 0.52, 0.62, 0.76, 0.94],
        stateAt: u => ({ state: 'heal', phase: u, duration: 1.05, age: u * 1.05, yaw: 0 })
      },
      {
        title: '跳跃三段：起跳 ual_jump_start → 滞空 ual_jump_air → 落地 ual_land（峰值 0.72m）',
        hero: 0, duration: 1.0, phases: [0.03, 0.14, 0.26, 0.4, 0.54, 0.68, 0.8, 0.95],
        stateAt: (u, t, inst) => {
          // Simulate real ballistic arc peaking at 0.72m
          const airT = Math.max(0, Math.min(1, (u - 0.16) / 0.56))
          inst.root.position.y = u > 0.16 && u < 0.72 ? 4 * 0.72 * airT * (1 - airT) : 0
          if (u < 0.18) return { state: 'jump', phase: u / 0.18, duration: 0.18, age: t, yaw: 0 }
          if (u < 0.72) return { state: 'air', phase: (u - 0.18) / 0.54, duration: 0.54, age: t, yaw: 0 }
          return { state: 'land', phase: (u - 0.72) / 0.28, duration: 0.28, age: t, yaw: 0 }
        }
      },
      {
        title: '力竭倒地 cb_down（Hit_Knockback 仰面平躺保持，非旧版单膝跪地）',
        hero: 0, duration: 0.9, phases: [0.04, 0.16, 0.3, 0.44, 0.56, 0.7, 0.85, 0.98],
        stateAt: u => ({ state: 'dead', down: true, phase: u, duration: 0.9, age: u * 0.9, yaw: 0 })
      },
      {
        title: '救起撑地起身 ual_getup（LayToIdle 真实状态机触发 → 回 cb_idle）',
        hero: 0, duration: 1.15, phases: [0.02, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1.0],
        preRoll: () => ({ state: 'dead', down: true, phase: 1, duration: 0.9, yaw: 0 }),
        stateAt: u => ({ state: 'idle', down: false, phase: 0, duration: 1, age: u, yaw: 0 })
      }
    ]

    const rowsA = []
    for (const sp of specsA) { console.log('Rendering', sp.title); rowsA.push(await captureRow(sp)) }
    const rowsB = []
    for (const sp of specsB) { console.log('Rendering', sp.title); rowsB.push(await captureRow(sp)) }

    async function composeSheet(title, specs, rows) {
      const cW = 400, cH = 300, lH = 28, hH = 40, tH = 64
      const out = document.createElement('canvas')
      out.width = cW * 8
      out.height = tH + rows.length * (cH + lH + hH + 12) + 16
      const ctx = out.getContext('2d')
      ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, out.width, out.height)
      ctx.fillStyle = '#f5dcaa'; ctx.font = 'bold 30px sans-serif'
      ctx.fillText(title, 24, 42)
      const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
      let y = tH
      for (let r = 0; r < rows.length; r++) {
        ctx.fillStyle = '#1d2d4a'; ctx.fillRect(0, y, out.width, hH)
        ctx.fillStyle = '#8fe8c8'; ctx.font = 'bold 20px sans-serif'
        ctx.fillText(specs[r].title, 16, y + 28)
        y += hH
        for (let c = 0; c < 8; c++) {
          const im = await loadImg(rows[r][c].img)
          ctx.drawImage(im, c * cW, y, cW, cH)
          ctx.strokeStyle = '#273a5c'; ctx.strokeRect(c * cW, y, cW, cH)
          ctx.fillStyle = '#152238'; ctx.fillRect(c * cW, y + cH, cW, lH)
          ctx.fillStyle = '#d7e5ff'; ctx.font = '14px sans-serif'
          ctx.fillText(rows[r][c].label.slice(0, 44), c * cW + 6, y + cH + 19)
        }
        y += cH + lH + 12
      }
      return out.toDataURL('image/jpeg', 0.88).split(',')[1]
    }

    const b64A = await composeSheet('星门少女战斗动作打磨验收 · 进攻与战技（生产 SilverMainHero 适配器 · 按真实 dt 连续推进）', specsA, rowsA)
    const b64B = await composeSheet('星门少女战斗动作打磨验收 · 格挡 / 受击 / 滑步 / 喝药 / 跳跃 / 倒地起身（真实运行时连续推进）', specsB, rowsB)
    return { b64A, b64B }
  }, { BASE })

  fs.writeFileSync('stills/combat-filmstrips-attacks.jpg', Buffer.from(result.b64A, 'base64'))
  fs.writeFileSync('stills/combat-filmstrips-reactions.jpg', Buffer.from(result.b64B, 'base64'))
  console.log('Saved stills/combat-filmstrips-attacks.jpg and stills/combat-filmstrips-reactions.jpg',
    (fs.statSync('stills/combat-filmstrips-attacks.jpg').size / 1048576).toFixed(2) + 'MB',
    (fs.statSync('stills/combat-filmstrips-reactions.jpg').size / 1048576).toFixed(2) + 'MB')
} finally {
  await browser.close()
  server.kill()
}
