import { instrument } from './instrument.mjs'
// E2E test: five Silver Girls replace playable companions in Dragonfall main game;
// original four companions become NPCs in scenes; legacy cast archive preserved.
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = Number(process.env.MAIN_SILVER_PORT || 8147)
const BASE = `http://127.0.0.1:${PORT}`
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('server timeout')), 8000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(timer); resolve() } })
  server.on('error', reject)
})

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await instrument(page)
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)) })
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`) })

  // 1. Main menu & 5-hero select cards
  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-action="solo"]', { timeout: 30000 })
  await page.click('[data-action="solo"]')
  await page.waitForSelector('.choose .cf-card.cf-center', { timeout: 15000 })
  await page.waitForTimeout(500)
  const cards = await page.$$eval('.choose .cf-card', els => els.map(e => e.querySelector('.cf-name')?.textContent))
  assert.deepEqual(cards, ['薇尔拉', '露克丝', '赤璃', '月眠', '青栀'], 'hero select has 5 Silver Girls')
  await page.screenshot({ path: 'stills/main-silver-select.jpg', type: 'jpeg', quality: 90 })
  console.log('[1/5] Main game hero select shows 5 Silver Girls with splash art.')

  // 2. Pick 5th girl 青栀 (hero index 4) and enter city
  await page.keyboard.press('End') // jump carousel to 5th card (青栀)
  await page.waitForTimeout(650)
  assert.equal(await page.locator('.cf-card.cf-center').getAttribute('data-cf-idx'), '4')
  await page.click('[data-action="enter"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.some(x => x && x.inUse), null, { timeout: 120000 })
  await page.waitForTimeout(2500)

  const info = await page.evaluate(() => {
    const inst = window.__silverMainPool.find(x => x && x.inUse)
    const npcs = window.__silverNPCs || []
    return {
      heroIndex: inst.heroIndex,
      clip: inst.sa.player.current?.name,
      pos: [inst.root.position.x, inst.root.position.y, inst.root.position.z],
      rootVisible: inst.root.visible,
      meshCount: (() => { let n = 0; inst.root.traverse(o => { if (o.isMesh) n++ }); return n })(),
      npcNames: npcs.map(n => n.name),
      npcVisible: npcs.filter(n => n.h.root.visible).length,
      visibleTags: [...document.querySelectorAll('#silver-npc-overlay .npc-tag')].filter(e => e.style.display === 'block').length,
      activeBubbles: document.querySelectorAll('#silver-npc-overlay .npc-bubble.on').length
    }
  })
  console.log('Cyan in-game info:', JSON.stringify(info))
  assert.equal(info.heroIndex, 4, '青栀 pool instance is active player')
  assert.ok(info.meshCount > 0 && info.rootVisible, 'Silver Girl skinned mesh rendered in main game')
  assert.deepEqual(info.npcNames, ['绫夜', '白凛', '烬羽', '沧衡'])
  assert.equal(info.npcVisible, 4, 'all 4 legacy companions visible as NPCs')
  assert.ok(info.visibleTags >= 2, 'NPC nameplates projected on screen: ' + info.visibleTags)
  await page.screenshot({ path: 'stills/main-silver-spawn-npc.jpg', type: 'jpeg', quality: 92 })
  console.log('[2/5] 青栀 playable in main city; 4 legacy NPCs present with nameplates.')

  // 3. Real keyboard combat/movement in main game
  const z0 = (await page.evaluate(() => window.__silverMainPool.find(x => x && x.inUse).root.position.clone().toArray()))[2]
  await page.keyboard.down('KeyW'); await page.waitForTimeout(850); await page.keyboard.up('KeyW')
  await page.waitForTimeout(150)
  const afterMove = await page.evaluate(() => {
    const inst = window.__silverMainPool.find(x => x && x.inUse)
    return { pos: inst.root.position.toArray(), clip: inst.sa.player.current?.name }
  })
  assert.ok(Math.abs(afterMove.pos[2] - z0) > 0.8, `W moved player in main game (${z0} -> ${afterMove.pos[2]})`)
  await page.keyboard.press('KeyJ')
  await page.waitForTimeout(90)
  const atkClip = await page.evaluate(() => window.__silverMainPool.find(x => x && x.inUse).sa.player.current?.name)
  assert.ok(atkClip.startsWith('cb_'), 'main game light attack plays baked cb_ sword clip: ' + atkClip)
  await page.waitForTimeout(900)
  await page.keyboard.press('KeyQ')
  await page.waitForTimeout(220)
  const skillClip = await page.evaluate(() => window.__silverMainPool.find(x => x && x.inUse).sa.player.current?.name)
  console.log('After Q skill clip for hero 4:', skillClip)
  assert.ok(skillClip === 'spin' || skillClip === 'magic', 'skill plays skill clip: ' + skillClip)
  await page.screenshot({ path: 'stills/main-silver-combat.jpg', type: 'jpeg', quality: 92 })
  console.log('[3/5] Main game keyboard W/J/Q drives Silver Girl locomotion, cb_ sword clips and skill clip.')

  // 4. Return to title, enter 风鸣原 with 薇尔拉 (hero 0) and check Vale NPC placement & pool release
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-action="home"]', { timeout: 10000 })
  await page.click('[data-action="home"]')
  await page.click('[data-action="journeys"]')
  await page.waitForSelector('[data-action="vale"]', { timeout: 15000 })
  await page.click('[data-action="vale"]')
  await page.waitForSelector('.choose .cf-card.cf-center', { timeout: 10000 })
  await page.keyboard.press('Home') // jump carousel to 1st card (薇尔拉)
  await page.waitForTimeout(650)
  await page.click('[data-action="enter"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.some(x => x && x.inUse && x.heroIndex === 0), null, { timeout: 120000 })
  await page.waitForTimeout(2500)
  const valeInfo = await page.evaluate(() => {
    const inst = window.__silverMainPool.find(x => x && x.inUse)
    const othersInUse = window.__silverMainPool.filter(x => x && x.inUse && x !== inst).length
    const npcs = window.__silverNPCs || []
    return { heroIdx: inst.heroIndex, othersInUse, npc0x: npcs[0]?.x, playerX: npcs[0]?.h.root.position.x }
  })
  assert.equal(valeInfo.heroIdx, 0)
  assert.equal(valeInfo.othersInUse, 0, 'old pool instance released cleanly on rebind')
  assert.ok(Math.abs(valeInfo.npc0x - (-125.4)) < 0.5, 'NPCs placed near Vale 听风驿: ' + valeInfo.npc0x)
  const overlayCount = await page.evaluate(() => document.querySelectorAll('#silver-npc-overlay').length)
  assert.equal(overlayCount, 1, 'only one NPC overlay after scene switch')
  await page.screenshot({ path: 'stills/main-silver-vale.jpg', type: 'jpeg', quality: 92 })
  console.log('[4/5] 风鸣原 switch to 薇尔拉 works; pool releases old hero; NPCs relocated to 听风驿.')

  // 5. Legacy cast.html 故人图鉴 intact with 4 original companions & valid SRI
  await page.goto(BASE + '/cast.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#tabs button', { timeout: 15000 })
  const tabNames = await page.$$eval('#tabs button', els => els.map(e => e.textContent))
  assert.deepEqual(tabNames, ['绫夜', '白凛', '烬羽', '沧衡'])
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'stills/legacy-cast-archive.jpg', type: 'jpeg', quality: 88 })
  const fatal = errors.filter(e => !/AudioContext was not allowed/i.test(e))
  assert.deepEqual(fatal, [], 'no fatal errors across main game / vale / legacy cast: ' + JSON.stringify(fatal, null, 2))
  console.log('[5/5] Legacy 故人图鉴 renders original 4 with valid SRI; zero page/console/HTTP errors.')
} finally {
  await browser.close()
  server.kill()
}
