// Browser verification of Silver playable hero action polish on real rigs inside main game.
// Runs deterministic synchronous animation sequences on live pool instances so game RAF cannot interleave.
import { instrument } from './instrument.mjs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = Number(process.env.SA_PORT || 8183)
const BASE = `http://127.0.0.1:${PORT}`
const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('server timeout')), 8000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(timer); resolve() } })
  server.on('error', reject)
})
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await instrument(page)
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)) })
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`) })
  await page.addInitScript(() => { try { localStorage.setItem('dragonfall.lastSelectedHero.v1', '0') } catch {} })

  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-action="solo"]', { timeout: 25000 })
  await page.click('[data-action="solo"]')
  await page.waitForSelector('.choose .cf-card.cf-center', { timeout: 20000 })
  await page.waitForTimeout(500)
  await page.click('[data-action="enter"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.some(x => x && x.inUse), null, { timeout: 120000 })
  await page.waitForTimeout(800)

  const report = await page.evaluate(() => {
    const inst = window.__silverMainPool.find(x => x && x.inUse)
    const sa = inst.sa
    const bones = sa.player.bones
    const V = inst.root.position.constructor
    const out = {}

    const qAngle = (ax, ay, az, aw, bx, by, bz, bw) => {
      const d = Math.min(1, Math.abs(ax * bx + ay * by + az * bz + aw * bw))
      return 2 * Math.acos(d)
    }
    const snapBoneQ = () => bones.map(b => [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w])
    const maxAngleBetween = (A, B) => {
      let m = 0
      for (let i = 0; i < A.length; i++) m = Math.max(m, qAngle(A[i][0], A[i][1], A[i][2], A[i][3], B[i][0], B[i][1], B[i][2], B[i][3]))
      return m
    }
    const warmIdle = (frames = 40) => {
      for (let i = 0; i < frames; i++) inst.animate(1 / 60, i / 60, { state: 'idle', phase: 0, speed: 0 })
    }

    // 1. Crossfade attenuation on idle -> light attack (zero-fade hard cut eliminated)
    warmIdle(40)
    const qBefore = snapBoneQ()
    const sLight = { state: 'light', hero: 0, combo: 0, duration: 0.455, age: 0.0076, phase: 0.0076 / 0.455, attack: { hits: [0.155], duration: 0.455 } }
    inst.animate(1 / 60, 1, sLight)
    const st1 = inst.getActionState()
    const qAfter = snapBoneQ()
    const player = sa.player
    let snapMax = 0
    for (let i = 0; i < bones.length; i++) {
      const o = i * 4
      snapMax = Math.max(snapMax, qAngle(player.fromQ[o], player.fromQ[o + 1], player.fromQ[o + 2], player.fromQ[o + 3], player.targetQ[o], player.targetQ[o + 1], player.targetQ[o + 2], player.targetQ[o + 3]))
    }
    const actualMax = maxAngleBetween(qBefore, qAfter)
    out.crossfade = { fadeDur: st1.fadeDur, snapMaxRad: +snapMax.toFixed(3), actualFirstFrameRad: +actualMax.toFixed(3), ratio: +(actualMax / Math.max(1e-6, snapMax)).toFixed(3) }

    // 2. Physical blade-tip velocity peak alignment to sim hit tick (light combo 0, combo 2, heavy)
    const measurePeakPhase = (makeState) => {
      warmIdle(35)
      const dur = makeState(0).duration
      const N = 200
      const dt = dur / N
      const pts = []
      for (let k = 0; k <= N; k++) {
        const t = (k / N) * dur
        const s = makeState(t)
        s.age = t; s.phase = t / dur
        inst.animate(dt, t, s)
        sa.outer.updateMatrixWorld(true)
        const sword = inst.blades[0].sword
        pts.push(sword.localToWorld(sword.userData.tip.clone()))
      }
      let bestK = 1, bestV = -1
      for (let k = 1; k <= N; k++) {
        const ph = (k - 0.5) / N
        if (ph < 0.1) continue // exclude initial crossfade tail
        const v = pts[k].distanceTo(pts[k - 1]) / dt
        if (v > bestV) { bestV = v; bestK = k }
      }
      return +(bestK / N).toFixed(4)
    }
    out.tipPeakLight0 = { measured: measurePeakPhase(() => ({ state: 'light', hero: 0, combo: 0, duration: 0.455, attack: { hits: [0.155], duration: 0.455 } })), expected: +(0.155 / 0.455).toFixed(4) }
    out.tipPeakLight2 = { measured: measurePeakPhase(() => ({ state: 'light', hero: 0, combo: 2, duration: 0.67, attack: { hits: [0.24], duration: 0.67 } })), expected: +(0.24 / 0.67).toFixed(4) }
    out.tipPeakHeavy = { measured: measurePeakPhase(() => ({ state: 'heavy', hero: 0, duration: 0.95, attack: { hits: [0.45], duration: 0.95 } })), expected: +(0.45 / 0.95).toFixed(4) }

    // 3. Trail gating: active during strike window, decays to zero in late recovery
    warmIdle(20)
    let trailAtHit = null
    for (let k = 0; k <= 90; k++) {
      const t = (k / 90) * 0.455
      inst.animate(0.455 / 90, 5 + t, { state: 'light', hero: 0, combo: 0, duration: 0.455, age: t, phase: t / 0.455, attack: { hits: [0.155], duration: 0.455 } })
      if (Math.abs(t - 0.155) < 0.004) trailAtHit = inst.getActionState().trailActive
    }
    // Extra late-recovery settle frames past window (still in light state near end)
    for (let k = 0; k < 20; k++) inst.animate(1 / 60, 9 + k / 60, { state: 'light', hero: 0, combo: 0, duration: 0.455, age: 0.43, phase: 0.945, attack: { hits: [0.155], duration: 0.455 } })
    const trailAtEnd = inst.getActionState().trailEnergy
    out.trailGating = { trailAtHit, trailAtEnd }

    // 4. Skill hero 0 sequence through real adapter
    const skillClips = []
    for (let k = 0; k <= 120; k++) {
      const t = (k / 120) * 0.72
      inst.animate(0.72 / 120, 20 + t, { state: 'skill', hero: 0, duration: 0.7176, age: t, phase: Math.min(1, t / 0.7176), attack: { hits: [0.12 * 0.92, 0.24 * 0.92, 0.36 * 0.92, 0.5 * 0.92], duration: 0.7176 } })
      const c = inst.getActionState().clip
      if (skillClips[skillClips.length - 1] !== c) skillClips.push(c)
    }
    out.skillSequence = skillClips

    // 5. Directional dodge & lock-on locomotion via real adapter
    const dodgeCases = [[0, 'ual_slide'], [Math.PI / 2, 'st_sidestep_L'], [-Math.PI / 2, 'st_sidestep_R'], [Math.PI, 'st_backstep_L']]
    out.dodge = dodgeCases.map(([rel, want]) => {
      for (let i = 0; i < 10; i++) inst.animate(1 / 60, 30 + i / 60, { state: 'dodge', yaw: 0.8, dodgeYaw: 0.8 + rel, phase: 0.35, duration: 0.54 })
      return { rel: +rel.toFixed(2), got: inst.getActionState().clip, want }
    })
    const locoCases = [
      [{ state: 'run', moveForward: 0, moveSide: 1, speed: 0.79 }, 'loco', 'st_sidestep_L', 1],
      [{ state: 'run', moveForward: 0, moveSide: -1, speed: 0.79 }, 'loco', 'st_sidestep_R', 1],
      [{ state: 'run', moveForward: -1, moveSide: 0, speed: 0.79 }, 'loco', 'st_run', -1],
      [{ state: 'sprint', moveForward: 1, moveSide: 0, speed: 1 }, 'loco', 'st_sprint', 1],
      [{ state: 'idle', moveForward: 0, moveSide: 0, speed: 0 }, 'idle', 'cb_idle', 0]
    ]
    out.loco = locoCases.map(([s, kind, clip, sign]) => {
      for (let i = 0; i < 30; i++) inst.animate(1 / 60, 40 + i / 60, s)
      const a = inst.getActionState()
      return { kind: a.kind, clip: a.clip, rate: a.locoCycleRate, pass: a.kind === kind && a.clip === clip && (sign === 0 || Math.sign(a.locoCycleRate) === sign) }
    })

    // 6. Heal potion pose + bottle real-world scale & visibility window
    let handHeadAtTick = 0, bottleVisibleAtTick = false, bottleWorldScale = 0, bottleLipDist = 0
    for (let k = 0; k <= 60; k++) {
      const ph = k / 60
      inst.animate(0.95 / 60, 60 + k * 0.015, { state: 'heal', phase: ph, duration: 0.95, age: ph * 0.95 })
      if (Math.abs(ph - 0.55) < 0.01) {
        const b = sa.boneByName
        const hp = b.Hand_L.getWorldPosition(new V())
        const hd = b.Head.getWorldPosition(new V())
        handHeadAtTick = hp.distanceTo(hd)
        bottleVisibleAtTick = inst.bottle.visible
        bottleWorldScale = inst.bottle.getWorldScale(new V()).x
        bottleLipDist = inst.getActionState().bottleMouthDist
      }
    }
    inst.animate(1 / 60, 70, { state: 'idle', phase: 0, duration: 1 })
    const bottleAfterHeal = inst.bottle.visible
    out.heal = { handHeadDist: +handHeadAtTick.toFixed(3), bottleLipDist, bottleVisibleAtTick, bottleWorldScale: +bottleWorldScale.toFixed(3), bottleAfterHeal }

    // 7. Down -> revive standUp -> idle
    for (let i = 0; i < 20; i++) inst.animate(1 / 60, 80 + i / 60, { state: 'dead', down: true, phase: 1, duration: 1.2 })
    const downClip = inst.getActionState().clip
    const standFrames = []
    for (let i = 0; i < 85; i++) {
      inst.animate(1 / 60, 82 + i / 60, { state: 'idle', down: false, phase: 0, duration: 1 })
      if (i % 18 === 0) standFrames.push(inst.getActionState().clip)
    }
    out.revive = { downClip, sequence: standFrames, afterClip: inst.getActionState().clip, standUpFlagSeen: standFrames.includes('ual_getup') }

    // 8. Directional hit lean on real rig: head local position responds to push direction
    const headRootLocal = () => {
      sa.outer.updateMatrixWorld(true)
      return sa.outer.worldToLocal(sa.boneByName.Head.getWorldPosition(new V())).clone()
    }
    const runHurtLean = (knockYaw) => {
      // Settle in hurt pose for 8 frames so crossfade completes and envelope is near peak
      for (let i = 0; i < 8; i++) {
        const age = 0.02 + i * (1 / 60)
        inst.animate(1 / 60, 200 + i / 60, { state: 'hurt', yaw: 0, knockYaw, duration: 0.305, age, phase: age / 0.305, reactionAge: age, hitForce: 0.8 })
      }
      return headRootLocal()
    }
    const headFrontNeutral = runHurtLean(Math.PI) // push straight back (-Z)
    const headPushLeft = runHurtLean(Math.PI / 2) // push toward char left (+X)
    const headPushRight = runHurtLean(-Math.PI / 2) // push toward char right (-X)
    const headPushBackFromBehind = runHurtLean(0) // pushed forward (+Z, hit from behind)
    out.directionalHit = {
      leftPushHeadX: +headPushLeft.x.toFixed(3), rightPushHeadX: +headPushRight.x.toFixed(3),
      frontalPushBackHeadZ: +headFrontNeutral.z.toFixed(3), backHitPushFwdHeadZ: +headPushBackFromBehind.z.toFixed(3),
      leanWeight: inst.getActionState().hitLeanWeight
    }

    // 9. Armored shudder during heavy does NOT switch to hurt clip
    for (let i = 0; i < 5; i++) inst.animate(1 / 60, 220 + i / 60, { state: 'heavy', yaw: 0, knockYaw: Math.PI / 2, duration: 0.95, age: 0.2 + i / 60, phase: (0.2 + i / 60) / 0.95, reactionAge: 0.04, attack: { hits: [0.45], duration: 0.95 } })
    const armInfo = inst.getActionState()
    out.armored = { clip: armInfo.clip, armoredHit: armInfo.armoredHit, hitLeanWeight: armInfo.hitLeanWeight }

    // 10. Explicit jump hang & land states
    for (let i = 0; i < 12; i++) inst.animate(1 / 60, 240 + i / 60, { state: 'jump', duration: 0.68, phase: 0.5, age: 0.34 })
    const jumpInfo = inst.getActionState()
    for (let i = 0; i < 6; i++) inst.animate(1 / 60, 250 + i / 60, { state: 'land', duration: 0.24, phase: 0.4, age: 0.1 })
    const landInfo = inst.getActionState()
    out.explicitJumpLand = { jumpClip: jumpInfo.clip, jumpAir: jumpInfo.jumpAir, landClip: landInfo.clip, land: landInfo.land }

    // 11. Automatic terrain-drop landing detection from root Y velocity + combat cancel
    for (let i = 0; i < 20; i++) inst.animate(1 / 60, 300 + i / 60, { state: 'idle', duration: 1 })
    let simY = inst.root.position.y
    for (let i = 0; i < 7; i++) { simY -= 0.09; inst.root.position.y = simY; inst.animate(1 / 60, 310 + i / 60, { state: 'run', moveForward: 1, moveSide: 0, duration: 1 }) }
    let autoLandSeen = false
    for (let i = 0; i < 18; i++) { inst.root.position.y = simY; inst.animate(1 / 60, 315 + i / 60, { state: 'run', moveForward: 0, moveSide: 0, duration: 1 }); if (inst.getActionState().land) autoLandSeen = true }
    const landPhaseClip = inst.getActionState().clip
    // Combat cancels landing immediately
    inst.animate(1 / 60, 330, { state: 'light', combo: 0, duration: 0.455, age: 0.01, phase: 0.02, attack: { hits: [0.155], duration: 0.455 } })
    const afterCancel = inst.getActionState()
    out.autoLand = { autoLandSeen, landPhaseClip, cancelLandFlag: afterCancel.land, cancelClip: afterCancel.clip }
    inst.root.position.y = 0

    return out
  })

  console.log(JSON.stringify(report, null, 2))

  // Assertions
  assert.ok(report.crossfade.fadeDur >= 0.07 && report.crossfade.snapMaxRad > 0.2 && report.crossfade.ratio < 0.32,
    `crossfade attenuates first-frame pose snap: ${JSON.stringify(report.crossfade)}`)
  for (const key of ['tipPeakLight0', 'tipPeakLight2', 'tipPeakHeavy']) {
    const p = report[key]
    assert.ok(Math.abs(p.measured - p.expected) <= 0.035, `${key} physical tip-speed peak ${p.measured} aligns with sim hit ${p.expected}`)
  }
  assert.ok(report.trailGating.trailAtHit === true && report.trailGating.trailAtEnd === 0, `trail gated to strike window: ${JSON.stringify(report.trailGating)}`)
  assert.deepEqual(report.skillSequence, ['cb_slash1', 'cb_slash2', 'cb_thrust', 'cb_slash3'], 'skill0 runs four distinct sword swings')
  for (const d of report.dodge) assert.equal(d.got, d.want, `dodge mapping rel=${d.rel}`)
  for (const l of report.loco) assert.ok(l.pass, `locomotion mapping: ${JSON.stringify(l)}`)
  assert.ok(report.heal.bottleVisibleAtTick && (report.heal.bottleLipDist > 0 && report.heal.bottleLipDist < 0.045) && report.heal.bottleWorldScale > 0.85 && report.heal.bottleWorldScale < 1.2 && report.heal.bottleAfterHeal === false,
    `heal potion pose & flask: ${JSON.stringify(report.heal)}`)
  assert.equal(report.revive.downClip, 'cb_down')
  assert.ok(report.revive.standUpFlagSeen && report.revive.afterClip === 'cb_idle', `revive plays standUp then idle: ${JSON.stringify(report.revive)}`)

  const dh = report.directionalHit
  assert.ok(dh.leftPushHeadX > dh.rightPushHeadX + 0.05, `left vs right push produce opposite lateral head lean: ${JSON.stringify(dh)}`)
  assert.ok(dh.backHitPushFwdHeadZ > dh.frontalPushBackHeadZ + 0.04, `back-hit forward push vs front-hit backward lean differ in Z: ${JSON.stringify(dh)}`)
  assert.ok(report.armored.clip === 'cb_heavy' && report.armored.armoredHit === true && report.armored.hitLeanWeight > 0, `armored hit shudders without interrupting heavy swing: ${JSON.stringify(report.armored)}`)
  assert.ok(report.explicitJumpLand.jumpClip === 'ual_jump_start' && report.explicitJumpLand.jumpAir && report.explicitJumpLand.landClip === 'ual_land' && report.explicitJumpLand.land, `explicit jump/land: ${JSON.stringify(report.explicitJumpLand)}`)
  assert.ok(report.autoLand.autoLandSeen && report.autoLand.cancelLandFlag === false && report.autoLand.cancelClip === 'cb_slash1', `terrain-drop auto landing & combat cancel: ${JSON.stringify(report.autoLand)}`)

  // Let real game resume and perform a real J-key attack smoke test
  await page.waitForTimeout(300)
  await page.keyboard.press('KeyJ')
  await page.waitForTimeout(900)

  // 12. Standalone Silver Trial (silver-play.html) real X-key jump parabola & landing cushion
  await page.goto(BASE + '/silver-play.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__silverReady === true, null, { timeout: 90000 })
  await page.waitForTimeout(300)
  await page.click('[data-pick="2"]')
  await page.click('#btn-start-trial')
  await page.waitForFunction(() => window.__silverGame?.getDebugState().mode === 'playing', null, { timeout: 30000 })
  await page.waitForTimeout(500)
  await page.keyboard.press('KeyX')
  const jumpTrack = []
  for (let i = 0; i < 34; i++) {
    const st = await page.evaluate(() => window.__silverGame.getDebugState())
    jumpTrack.push({ y: st.jumpY, clip: st.clip })
    await page.waitForTimeout(42)
  }
  const maxJumpY = Math.max(...jumpTrack.map(s => s.y))
  const sawAir = jumpTrack.some(s => s.clip === 'ual_jump_start' || s.clip === 'ual_jump_air')
  const sawLandCushion = jumpTrack.some(s => s.clip === 'ual_land')
  const endTrack = await page.evaluate(() => window.__silverGame.getDebugState())
  console.log('Trial X jump track:', JSON.stringify({ maxJumpY, sawAir, sawLandCushion, endY: endTrack.jumpY, endClip: endTrack.clip }))
  assert.ok(maxJumpY > 0.42, `trial jump reaches real airborne height (peak ${maxJumpY}m), not floor slide`)
  assert.ok(sawAir && sawLandCushion, `trial jump plays air pose then landing cushion pose (${sawAir}, ${sawLandCushion})`)
  assert.ok(endTrack.jumpY === 0, `trial lands cleanly back to ground height (endY=${endTrack.jumpY})`)

  const fatal = errors.filter(e => !/AudioContext was not allowed/i.test(e))
  assert.deepEqual(fatal, [], 'browser errors: ' + JSON.stringify(fatal, null, 2))
  console.log('All browser rig-level action polish checks passed with zero errors.')
} catch (err) {
  console.error('Captured page errors on failure:', errors.slice(0, 20))
  throw err
} finally {
  await browser.close()
  server.kill()
}
