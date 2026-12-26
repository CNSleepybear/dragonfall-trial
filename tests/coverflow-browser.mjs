// Cover Flow hero select verification (polished celestial edition):
// last-hero memory, spring-driven continuous glide & interruption, center-largest 3D geometry,
// rubber-band drag, Canvas2D turntable pixel rotation & toggle, idle DOM-write suppression,
// keyboard bottom-row intent, co-op badge flight & slot assignment.
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = Number(process.env.CF_PORT || 8156)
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

async function samplePos(durationMs = 420) {
  // Run inside page so samples are taken on real animation frames
  return page.evaluate(async ms => {
    const api = window.__silverCoverflow
    const out = []
    const t0 = performance.now()
    while (performance.now() - t0 < ms) {
      out.push(+api.getState().pos)
      await new Promise(r => requestAnimationFrame(r))
    }
    return out
  }, durationMs)
}

async function figureHash(pageRef) {
  return pageRef.$eval('.cf-card.cf-center .cf-figure canvas', cv => {
    const ctx = cv.getContext('2d')
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    let h = 2166136261, opaque = 0
    for (let i = 0; i < d.length; i += 64) {
      if (d[i + 3] > 16) opaque++
      h = Math.imul(h ^ d[i] ^ (d[i + 1] << 8) ^ d[i + 3], 16777619) >>> 0
    }
    return `${h}:${opaque}`
  })
}

let page
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)) })
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`) })

  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-action="solo"]', { timeout: 25000 })
  await page.click('[data-action="solo"]')
  await page.waitForSelector('.choose .cf-card.cf-center', { timeout: 15000 })
  await page.waitForTimeout(900) // entrance + sprite decode
  assert.equal(await page.locator('.cf-card').count(), 5, '5 coverflow cards rendered')

  // Sprite canvas aspect preserved (no 3:4 -> card stretch)
  const figRatio = await page.$eval('.cf-card.cf-center .cf-figure', el => el.getBoundingClientRect().width / el.getBoundingClientRect().height)
  assert.ok(Math.abs(figRatio - 360 / 448) < 0.02, `figure keeps calibrated canvas aspect: ${figRatio}`)

  // 1. Click side card 2 -> spring glide, persists localStorage
  await page.click('.cf-card[data-cf-idx="2"]')
  const clickSamples = await samplePos(320)
  await page.waitForTimeout(420)
  let st = await page.evaluate(() => window.__silverCoverflow.getState())
  console.log('After click card 2:', JSON.stringify({ center: st.centerIndex, pos: st.pos, We: st.We, samples: clickSamples.length }))
  assert.ok(clickSamples[0] < 1.99, `card glides continuously instead of teleporting (first pos=${clickSamples[0]})`)
  assert.equal(st.centerIndex, 2)
  assert.deepEqual(st.We, [2])
  assert.equal(st.lastSavedHero, 2)

  // Leave back to title and re-enter choose: defaults to last chosen (2)
  await page.click('[data-action="back"]')
  await page.waitForSelector('[data-action="solo"]')
  await page.click('[data-action="solo"]')
  await page.waitForSelector('.choose .cf-card.cf-center')
  await page.waitForTimeout(700)
  st = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.equal(st.centerIndex, 2, 're-entering choose defaults to last selected hero (2)')
  await page.screenshot({ path: 'stills/coverflow-default-center.jpg', type: 'jpeg', quality: 92 })

  // 2. Geometry hierarchy
  const geo = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.cf-card')]
    return {
      widths: cards.map(c => +c.getBoundingClientRect().width.toFixed(1)),
      transforms: cards.map(c => c.style.transform),
      zs: cards.map(c => +c.style.zIndex),
      transitions: cards.map(c => getComputedStyle(c).transitionProperty)
    }
  })
  console.log('Coverflow geometry widths:', geo.widths, 'zs:', geo.zs)
  assert.ok(geo.widths[2] > geo.widths[1] && geo.widths[2] > geo.widths[3], 'center card is widest')
  assert.ok(geo.widths[1] > geo.widths[0] && geo.widths[3] > geo.widths[4], 'inner neighbors wider than outer neighbors')
  const scaleOf = t => parseFloat((t.match(/scale\(([0-9.]+)\)/) || [])[1] || '0')
  assert.ok(scaleOf(geo.transforms[2]) > 0.999, 'center has scale ~1: ' + geo.transforms[2])
  const rotOf = t => parseFloat((t.match(/rotateY\(([-0-9.]+)deg\)/) || [])[1] || '0')
  assert.ok(Math.abs(rotOf(geo.transforms[1])) > 25 && Math.abs(rotOf(geo.transforms[3])) > 25, 'neighbors rotated in 3D')
  assert.ok(geo.zs[2] > geo.zs[1] && geo.zs[2] > geo.zs[3], 'center highest z-index')
  assert.ok(geo.transitions.every(t => !t.split(',').some(p => ['transform', 'all'].includes(p.trim()))), 'no CSS transform transition on cards')

  // 3. Keyboard spring glide continuity + selection + bio
  await page.keyboard.press('ArrowRight')
  const kbSamples = await samplePos(460)
  await page.waitForTimeout(220)
  st = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.ok(kbSamples[0] < 2.99, `ArrowRight starts from current position smoothly: ${kbSamples[0]}`)
  let maxStep = 0
  for (let i = 1; i < kbSamples.length; i++) maxStep = Math.max(maxStep, Math.abs(kbSamples[i] - kbSamples[i - 1]))
  assert.ok(maxStep < 0.42, `spring velocity bounded, no frame spike (maxStep=${maxStep.toFixed(3)})`)
  assert.equal(st.centerIndex, 3, 'ArrowRight settles center to index 3')
  assert.deepEqual(st.We, [3], 'solo selection follows center card')
  const bioText = await page.$eval('.bio', e => e.innerText)
  assert.ok(bioText.includes('月眠'), 'bio panel updates to 月眠: ' + bioText.slice(0, 40))

  // Mid-flight interruption: 3 -> press Left (toward 2), reverse to 3 before settling
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(65)
  const posAtInterrupt = await page.evaluate(() => window.__silverCoverflow.getState().pos)
  assert.ok(posAtInterrupt > 2.15 && posAtInterrupt < 3, `interrupted mid-glide at fractional position ${posAtInterrupt}`)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(700)
  st = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.equal(st.centerIndex, 3, 'reversed mid-flight transition settles cleanly at 3')

  // Idle DOM write suppression (no per-frame transform churn once settled)
  const lwA = (await page.evaluate(() => window.__silverCoverflow.getState())).layoutWrites
  await page.waitForTimeout(260)
  const lwB = (await page.evaluate(() => window.__silverCoverflow.getState())).layoutWrites
  assert.equal(lwA, lwB, `zero layout style writes while settled (${lwA} vs ${lwB})`)

  // 4. Pointer drag follow-finger & velocity snap
  const box = await page.$eval('.cf-stage', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  await page.mouse.move(box.x + box.w * 0.45, box.y + box.h * 0.22)
  await page.mouse.down()
  for (let s = 1; s <= 8; s++) { await page.mouse.move(box.x + box.w * 0.45 + s * 26, box.y + box.h * 0.22, { steps: 1 }); await page.waitForTimeout(20) }
  const midDrag = await page.evaluate(() => window.__silverCoverflow.getState().pos)
  await page.mouse.up()
  await page.waitForTimeout(700)
  st = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.ok(midDrag > 2.02 && midDrag < 2.85, `fractional follow-finger position during drag: ${midDrag}`)
  assert.equal(st.centerIndex, 2, 'swiping right settles center to index 2')

  // 5. Canvas2D turntable pixel-level rotation advances and stops cleanly on toggle
  const fA = await page.evaluate(() => window.__silverCoverflow.getState().frame)
  const hashA = await figureHash(page)
  assert.ok(!hashA.endsWith(':0'), 'figure canvas has non-transparent pixels drawn')
  await page.waitForTimeout(500)
  const fB = await page.evaluate(() => window.__silverCoverflow.getState().frame)
  const hashB = await figureHash(page)
  assert.notEqual(fA, fB, 'turntable frame advances over time')
  assert.notEqual(hashA, hashB, 'rendered canvas pixels actually change as character rotates')
  await page.click('[data-cf-auto]') // off
  await page.waitForTimeout(320) // allow mechanical flywheel decel envelope to reach 0
  const fC = await page.evaluate(() => window.__silverCoverflow.getState().frame)
  const hashC = await figureHash(page)
  await page.waitForTimeout(380)
  const fD = await page.evaluate(() => window.__silverCoverflow.getState().frame)
  const hashD = await figureHash(page)
  assert.equal(fC, fD, 'turntable stops when auto-rotate toggled off')
  assert.equal(hashC, hashD, 'canvas pixels stay identical when rotation is off')
  await page.click('[data-cf-auto]') // back on

  // 6. Rubber-band overscroll at left boundary (go to 0 first)
  await page.keyboard.press('Home')
  await page.waitForTimeout(750)
  await page.mouse.move(box.x + box.w * 0.5, box.y + box.h * 0.55)
  await page.mouse.down()
  for (let s = 1; s <= 6; s++) { await page.mouse.move(box.x + box.w * 0.5 + s * 28, box.y + box.h * 0.55, { steps: 1 }); await page.waitForTimeout(18) }
  const overPos = await page.evaluate(() => window.__silverCoverflow.getState().pos)
  await page.mouse.up()
  await page.waitForTimeout(750)
  st = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.ok(overPos < -0.04 && overPos > -0.42, `rubber-band resistance allows slight overscroll past 0: ${overPos}`)
  assert.ok(Math.abs(st.pos) < 0.005 && st.centerIndex === 0, 'springs back cleanly to 0 from overscroll')

  // 7. Bottom action row keyboard intent: ArrowDown highlights primary, ArrowLeft moves to 返回, Enter activates exact button
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.$eval('[data-action="enter"]', b => b.classList.contains('highlight')), true, 'ArrowDown highlights primary enter button')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.$eval('[data-action="back"]', b => b.classList.contains('highlight')), true, 'ArrowLeft moves highlight to back button')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-action="solo"]', { timeout: 10000 })
  console.log('[7] Bottom-row keyboard intent triggers exact highlighted button.')

  // 8. Reload -> last chosen hero remembered (from 0 -> set 4)
  await page.evaluate(() => localStorage.setItem('dragonfall.lastSelectedHero.v1', '4'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-action="solo"]', { timeout: 25000 })
  await page.click('[data-action="solo"]')
  await page.waitForSelector('.choose .cf-card.cf-center')
  await page.waitForTimeout(650)
  st = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.equal(st.centerIndex, 4, 'fresh page load defaults center to persisted last hero 4 (青栀)')

  // Choose 露克丝 (idx 1) via Home -> ArrowRight
  await page.keyboard.press('Home')
  await page.waitForTimeout(280)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(750)
  await page.screenshot({ path: 'stills/coverflow-lux-selected.jpg', type: 'jpeg', quality: 92 })
  await page.click('.cf-card.cf-center')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.some(x => x && x.inUse), null, { timeout: 120000 })
  await page.waitForTimeout(1000)
  const playingHero = await page.evaluate(() => window.__silverMainPool.find(x => x && x.inUse).heroIndex)
  assert.equal(playingHero, 1, 'clicking center card starts game with selected 露克丝')
  console.log('[8] Solo flow, spring physics, rubber band, Canvas2D rotation, idle efficiency and start passed.')

  // 9. Co-op slot assignment + badge flight + distinct colors
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-action="home"]')
  await page.click('[data-action="home"]')
  await page.waitForSelector('[data-action="coop"]')
  await page.click('[data-action="coop"]')
  await page.waitForSelector('.choose .cf-card.cf-center')
  await page.waitForTimeout(600)
  assert.equal(await page.locator('[data-cf-slot]').count(), 2, 'co-op shows 1P/2P slot buttons')
  await page.click('[data-cf-slot="0"]')
  await page.evaluate(() => window.__silverCoverflow.goTo(2))
  await page.waitForTimeout(420)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(110)
  const flyingCount = await page.locator('.cf-fly-token').count()
  assert.ok(flyingCount >= 1, 'co-op assignment launches badge flight animation toward slot')
  await page.waitForTimeout(500)

  await page.click('[data-cf-slot="1"]')
  await page.evaluate(() => window.__silverCoverflow.goTo(3))
  await page.waitForTimeout(420)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(700)
  const coopWe = await page.evaluate(() => window.__silverCoverflow.getState().We)
  console.log('Co-op selected We:', coopWe)
  assert.equal(new Set(coopWe).size, 2, 'co-op We has two distinct heroes: ' + JSON.stringify(coopWe))
  assert.ok(coopWe.includes(2) && coopWe.includes(3), 'co-op We contains 2 and 3')
  assert.equal(await page.locator('.cf-pick-badge.slot-1').count(), 1, '1P badge present with dedicated style')
  assert.equal(await page.locator('.cf-pick-badge.slot-2').count(), 1, '2P badge present with dedicated style')
  await page.screenshot({ path: 'stills/coverflow-coop.jpg', type: 'jpeg', quality: 92 })

  // 10. Spin pad tap gives a 45° sector nudge; raw gamepad dpad/stick & buttons work via pollGamepad
  const sfA = parseFloat((await page.evaluate(() => window.__silverCoverflow.getState())).frame)
  await page.click('.cf-spin-btn')
  await page.waitForTimeout(120)
  const sfB = parseFloat((await page.evaluate(() => window.__silverCoverflow.getState())).frame)
  const deltaF = ((sfB - sfA) % 96 + 96) % 96
  assert.ok(deltaF >= 9 && deltaF <= 20, `spin pad tap rotates character by ~12 frames (45°), got delta=${deltaF.toFixed(2)}`)

  const gpTargetBefore = await page.evaluate(() => window.__silverCoverflow.getState().targetPos)
  const expectedNext = Math.min(4, gpTargetBefore + 1)
  await page.evaluate(() => {
    const held = new Array(16).fill(false); held[15] = true // dpad right
    window.__silverCoverflow.pollGamepad([{ held, pressed: [], axes: [0, 0] }])
  })
  assert.equal(await page.evaluate(() => window.__silverCoverflow.getState().targetPos), expectedNext, 'gamepad dpad right advances carousel target')
  const slotBefore = await page.evaluate(() => window.__silverCoverflow.getState().slot)
  await page.evaluate(() => {
    const held = new Array(16).fill(false), pressed = new Array(16).fill(false); pressed[3] = true // Y button in co-op switches slot
    window.__silverCoverflow.pollGamepad([{ held, pressed, axes: [0, 0] }])
  })
  assert.equal(await page.evaluate(() => window.__silverCoverflow.getState().slot), 1 - slotBefore, 'gamepad Y switches 1P/2P slot in co-op')
  await page.evaluate(() => {
    const held = new Array(16).fill(false), pressed = new Array(16).fill(false); pressed[0] = true // A button assigns center
    window.__silverCoverflow.pollGamepad([{ held, pressed, axes: [0, 0] }])
  })
  const gpCoop = await page.evaluate(() => window.__silverCoverflow.getState())
  assert.equal(gpCoop.We[gpCoop.slot], gpCoop.targetPos, 'gamepad A assigns center card to active slot')

  // 11. Compact 1280x720 viewport: no bottom action overflow or stage/bio overlap
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(350)
  const compact = await page.evaluate(() => {
    const r = s => document.querySelector(s).getBoundingClientRect()
    return { actionsBottom: r('.chooseActions').bottom, bioBottom: r('.bio').bottom, actionsTop: r('.chooseActions').top, vh: innerHeight, stageH: r('.cf-stage').height }
  })
  assert.ok(compact.actionsBottom <= compact.vh, `720p bottom actions inside viewport: ${compact.actionsBottom} <= ${compact.vh}`)
  assert.ok(compact.actionsTop >= compact.bioBottom - 1, `720p action row does not overlap bio: top=${compact.actionsTop} bioBottom=${compact.bioBottom}`)
  console.log('Spin pad, raw gamepad polling and 1280x720 compact layout all passed.')

  const fatal = errors.filter(e => !/AudioContext was not allowed/i.test(e))
  assert.deepEqual(fatal, [], 'errors: ' + JSON.stringify(fatal, null, 2))
  console.log('All Cover Flow polish & regression tests passed with zero errors.')
} finally {
  await browser.close()
  server.kill()
}
