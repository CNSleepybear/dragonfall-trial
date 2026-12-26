// End-to-end browser verification for the Silver Five game integration and Silver Codex.
// Starts an isolated server.cjs on port 8142 (never touches Kimi's 7100 preview server).
// Usage: npm run test:silver-browser
import { instrument } from './instrument.mjs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = Number(process.env.SILVER_TEST_PORT || 8142)
const BASE = `http://127.0.0.1:${PORT}`
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], {
  stdio: ['ignore', 'pipe', 'pipe']
})
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('server start timeout')), 8000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(timer); resolve() } })
  server.on('error', reject)
  server.on('exit', code => { clearTimeout(timer); reject(new Error('server exited early: ' + code)) })
})

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 860 } })
  const page = await ctx.newPage()
  await instrument(page)
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`) })

  // 1. Main game menu entry & integrity
  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
  await page.click('[data-action="journeys"]')
  await page.waitForSelector('[data-action="silver"]', { timeout: 30000 })
  await page.waitForSelector('a[href="./silver-codex.html"]', { timeout: 10000 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: 'stills/main-menu-silver-entry.jpg', type: 'jpeg', quality: 88 })
  console.log('[1/7] Main menu shows 星门试炼 and 白银图鉴 entries (SRI accepted).')

  // Navigate to Silver Codex via folio link
  await page.click('a[href="./silver-codex.html"]')
  await page.waitForFunction(() => window.__codexReady === true, null, { timeout: 90000 })
  assert.ok(page.url().includes('silver-codex.html'))
  console.log('[2/7] Folio link opens Silver Codex cleanly.')

  assert.equal(await page.locator('[data-tab="npr"], [data-npr], #btn-wireframe, a[download$="glb"], #btn-reset-save').count(), 0)
  // 2. Codex: character seals, action codex lighting, tabs & persistence
  for (let i = 0; i < 5; i++) {
    await page.click(`[data-char="${i}"]`)
    await page.waitForTimeout(650)
    const st = await page.evaluate(() => window.__codex.state())
    assert.equal(st.charIdx, i)
    assert.ok(st.seenChars.includes(i))
  }
  assert.equal(await page.evaluate(() => document.getElementById('rt-lock').textContent), '(已解锁)')

  await page.click('[data-tab="actions"]')
  for (const k of ['idle', 'dance', 'st_run', 'st_sprint', 'st_crouchWalk', 'st_turn_l90', 'st_vault_R']) {
    await page.click(`[data-clip="${k}"]`)
    await page.waitForTimeout(120)
    const st = await page.evaluate(() => window.__codex.state())
    assert.equal(st.clip, k, `clip played ${k}`)
  }
  // Light all remaining clips to unlock the 星辉传说 master badge
  await page.evaluate(() => {
    const app = window.__codexApp
    const all = ['idle', 'walk', 'run', 'wave', 'heart', 'bow', 'dance', 'magic', 'jump', 'spin', 'peace', 'pose',
      'st_idle', 'st_walk', 'st_run', 'st_sprint', 'st_jump', 'st_crouchDown', 'st_crouchIdle', 'st_crouchWalk', 'st_standUp',
      'st_turn_l45', 'st_turn_r45', 'st_turn_l90', 'st_turn_r90', 'st_turn_l180', 'st_turn_r180', 'st_sidestep_L', 'st_sidestep_R', 'st_backstep_L', 'st_backstep_R',
      'st_vault_L', 'st_vault_R', 'st_climb_L', 'st_climb_R', 'st_stepUp_L', 'st_stepUp_R', 'st_stepDown_L', 'st_stepDown_R', 'st_drop_L', 'st_drop_R']
    for (const k of all) app.playClip(k)
    app.playClip('peace')
  })
  await page.click('[data-cam="threeq"]')
  await page.click('#chk-weapon') // off for clean V-sign finger photo
  await page.waitForTimeout(700)
  assert.equal(await page.evaluate(() => document.getElementById('title-badge').hidden), false)
  assert.equal(await page.evaluate(() => window.__codex.state().seenClips.length), 41)

  // Select 露克丝 and capture codex action screenshot (V-sign fingers, clean hands without staff crossing)
  await page.click('[data-char="1"]')
  await page.waitForTimeout(700)
  await page.evaluate(() => window.__codexApp.playClip('peace'))
  await page.click('[data-cam="bust"]')
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'stills/silver-codex-actions.jpg', type: 'jpeg', quality: 90 })
  await page.click('#chk-weapon') // weapon back on

  // Compare overlay screenshot
  await page.click('[data-tab="art"]')
  await page.click('[data-am="compare"]')
  await page.evaluate(() => window.__codexApp.playClip('idle'))
  await page.click('[data-cam="front"]')
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'stills/silver-codex-compare.jpg', type: 'jpeg', quality: 90 })
  const cmpBg = await page.evaluate(() => {
    const app = window.__codexApp
    return { bgHex: app.scene.background.getHex(), floorVisible: app.floor.visible }
  })
  assert.equal(cmpBg.floorVisible, false, 'dark floor hidden during compare')
  assert.ok(cmpBg.bgHex > 0xb0b0b0, 'compare scene background matches bright concept art bg: ' + cmpBg.bgHex.toString(16))

  // Lineup with all 5 visible & staffs crown-up
  await page.click('[data-tab="actions"]')
  await page.click('#btn-lineup')
  await page.waitForFunction(() => window.__codex.state().loadedActors === 5 && window.__codex.state().lineup, null, { timeout: 60000 })
  await page.waitForTimeout(1600)
  await page.screenshot({ path: 'stills/silver-codex-lineup.jpg', type: 'jpeg', quality: 90 })

  // Battle clip codex group: 9 buttons, plays real baked sword clip without changing 41 core progress
  await page.click('[data-f="battle"]')
  const bCount = await page.locator('#panel-actions [data-clip]').count()
  assert.equal(bCount, 9, 'battle filter shows 9 battle clips')
  const seenBeforeB = await page.evaluate(() => window.__codex.state().seenClips.length)
  await page.click('[data-clip="cb_slash1"]')
  await page.waitForTimeout(150)
  assert.equal((await page.evaluate(() => window.__codex.state())).clip, 'cb_slash1')
  assert.equal((await page.evaluate(() => window.__codex.state())).seenClips.length, seenBeforeB)
  // Ajian 10 full-body clips group & playback (excluded from 41 core progress)
  await page.click('[data-f="ajian"]')
  assert.equal(await page.locator('#panel-actions [data-clip]').count(), 10, 'Ajian filter shows 10 clips')
  await page.click('[data-clip="aj_sword_salute"]')
  await page.waitForTimeout(350)
  assert.equal((await page.evaluate(() => window.__codex.state())).clip, 'aj_sword_salute')
  assert.equal((await page.evaluate(() => window.__codex.state())).seenClips.length, 41, 'Ajian preview does not alter 41 core progress')
  await page.click('[data-cam="threeq"]')
  await page.waitForTimeout(150)
  await page.screenshot({ path: 'stills/silver-codex-ajian.jpg', type: 'jpeg', quality: 90 })

  // Wallpaper download works
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#btn-photo')])
  assert.ok(dl.suggestedFilename().endsWith('.png'))
  await page.click('[data-f="all"]')

  // Persistence across reload
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__codexReady === true, null, { timeout: 90000 })
  const reloaded = await page.evaluate(() => window.__codex.state())
  assert.equal(reloaded.seenClips.length, 41, 'seen clips persisted after reload')
  assert.equal(reloaded.seenChars.length, 5, 'seen chars persisted after reload')
  console.log('[3/7] Codex 41 clips, 5 seals, master badge, compare overlay, lineup and persistence passed.')

  // 3. Legacy cast.html link to Silver Codex
  await page.goto(BASE + '/cast.html', { waitUntil: 'domcontentloaded' })
  const link = await page.waitForSelector('header a[href="./silver-codex.html"]', { timeout: 15000 })
  assert.ok(link)
  await page.click('header a[href="./silver-codex.html"]')
  await page.waitForFunction(() => window.__codexReady === true, null, { timeout: 90000 })
  console.log('[4/7] Legacy 故人图鉴 header link to 白银图鉴 passed.')

  // 4. Gameplay: enter Silver Trial from main menu button navigation
  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
  await page.click('[data-action="journeys"]')
  await page.waitForSelector('[data-action="silver"]', { timeout: 20000 })
  await page.click('[data-action="silver"]')
  await page.waitForFunction(() => window.__silverReady === true, null, { timeout: 90000 })
  assert.ok(page.url().includes('silver-play.html'))
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'stills/silver-trial-select.jpg', type: 'jpeg', quality: 88 })

  // Choose full 5-girl squad & start with 赤璃 (index 2)
  await page.click('[data-ally="4"]')
  await page.click('[data-pick="2"]')
  await page.click('#btn-start-trial')
  await page.waitForTimeout(600)
  let st = await page.evaluate(() => window.__silverGame.getDebugState())
  assert.equal(st.mode, 'playing')
  assert.equal(st.onFieldCount, 5, 'full five-girl squad deployed')

  // Locomotion keyboard checks
  const z0 = st.z
  await page.keyboard.down('KeyW'); await page.waitForTimeout(600); await page.keyboard.up('KeyW')
  st = await page.evaluate(() => window.__silverGame.getDebugState())
  assert.ok(st.z > z0 + 1.2, `W moves forward: z0=${z0} z=${st.z}`)

  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW')
  await page.waitForTimeout(450)
  const sprintClip = (await page.evaluate(() => window.__silverGame.getDebugState())).clip
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft')
  assert.equal(sprintClip, 'st_sprint')

  await page.keyboard.press('KeyC'); await page.waitForTimeout(350)
  assert.equal((await page.evaluate(() => window.__silverGame.getDebugState())).clip, 'st_crouchIdle')
  await page.keyboard.press('KeyC')

  // Trial combat cannot be overridden by the old animation sampler.
  await page.keyboard.press('KeyB')
  assert.equal(await page.locator('#action-drawer, [data-emote], [data-hud="npr"], #btn-pause-npr').count(), 0)
  assert.equal(await page.evaluate(() => window.__silverGame.mode), 'playing')
  await page.keyboard.down('KeyW'); await page.waitForTimeout(600); await page.keyboard.up('KeyW')

  // Wait for wave 1 and fight
  await page.waitForFunction(() => window.__silverGame.getDebugState().enemiesAlive > 0, null, { timeout: 20000 })
  await page.evaluate(() => window.__silverGame.debugTeleportNearEnemy(2.2))
  await page.waitForTimeout(200)
  const hpBefore = await page.evaluate(() => window.__silverGame.getDebugState().enemiesHp.reduce((a, b) => a + b.hp, 0))
  await page.keyboard.press('KeyJ')
  await page.waitForTimeout(90)
  const lightClip = (await page.evaluate(() => window.__silverGame.getDebugState())).clip
  assert.ok(lightClip.startsWith('cb_'), `real baked sword clip during light attack: ${lightClip}`)
  await page.waitForTimeout(160)
  for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(220) }
  // Parry guard animation check
  await page.keyboard.press('KeyF')
  await page.waitForTimeout(80)
  const guardClip = (await page.evaluate(() => window.__silverGame.getDebugState())).clip
  assert.equal(guardClip, 'cb_guard', 'parry plays cb_guard')
  await page.keyboard.press('KeyK')
  await page.waitForTimeout(800)
  await page.keyboard.press('KeyQ') // Akari rose skill
  await page.waitForTimeout(950)
  await page.screenshot({ path: 'stills/silver-trial-party-combat.jpg', type: 'jpeg', quality: 90 })
  st = await page.evaluate(() => window.__silverGame.getDebugState())
  const hpAfter = st.enemiesHp.reduce((a, b) => a + b.hp, 0)
  assert.ok(hpAfter < hpBefore, `combat reduces enemy HP (${hpBefore} -> ${hpAfter})`)
  assert.ok(st.stats.kills + st.stats.hits >= 3, 'hits/kills recorded')
  assert.ok(st.skillCd > 0, 'skill cooldown triggered')

  // Lantern E interaction
  await page.evaluate(() => {
    const g = window.__silverGame, L = g.world.lamps[0], u = g.units[g.activeIdx]
    u.x = L.x + 2.0; u.z = L.z; u.flasks = 1; u.hp = u.maxHp * 0.5
  })
  await page.waitForTimeout(150)
  await page.keyboard.press('KeyE')
  await page.waitForTimeout(200)
  st = await page.evaluate(() => window.__silverGame.getDebugState())
  assert.equal(st.lampsLit, 1, 'lantern lit via E')
  assert.equal(st.flasks, 3, 'flasks refilled at lantern')

  // Switch to 月眠 (Digit5) and cast team heal
  await page.keyboard.press('Digit5')
  await page.waitForTimeout(250)
  assert.equal((await page.evaluate(() => window.__silverGame.getDebugState())).activeName, '月眠')
  await page.keyboard.press('KeyQ')
  await page.waitForTimeout(1000)
  assert.ok((await page.evaluate(() => window.__silverGame.getDebugState())).skillCd > 0, 'Luna skill cast')

  // Pause & resume via Esc
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)
  assert.equal((await page.evaluate(() => window.__silverGame.getDebugState())).mode, 'paused')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)
  assert.equal((await page.evaluate(() => window.__silverGame.getDebugState())).mode, 'playing')

  console.log('[5/7] Silver Trial gameplay (5-person squad, WASD/Shift/C/B, J/K/Q combat, lantern E, 1-5 switch, Luna heal, Esc pause) passed.')

  // Main menu link via browser back/home URL check
  await page.goto(BASE + '/silver-codex.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('a.nav-play[href="./silver-play.html"]')
  await page.click('a.nav-play[href="./silver-play.html"]')
  await page.waitForFunction(() => window.__silverReady === true, null, { timeout: 90000 })
  console.log('[6/7] Codex -> Silver Trial CTA link passed.')

  // Filter out benign AudioContext autoplay warnings (not errors)
  const realErrors = errors.filter(e => !e.includes('AudioContext was not allowed to start'))
  assert.deepEqual(realErrors, [], 'no page/console/HTTP errors: ' + JSON.stringify(realErrors))
  console.log('[7/7] Zero page errors, console errors or HTTP >= 400 across all three pages.')
} finally {
  await browser.close()
  server.kill()
}
