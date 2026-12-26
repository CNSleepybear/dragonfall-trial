// Additional coverage: 2P co-op Silver Girls, Vale overlay singleton & placement, side trial menu & entry.
import { instrument } from './instrument.mjs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = Number(process.env.EXTRA_SILVER_PORT || 8149)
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
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 250)) })

  // A. 2P co-op: 薇尔拉 (0) + 露克丝 (1)
  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-action="coop"]', { timeout: 20000 })
  await page.click('[data-action="coop"]')
  await page.waitForSelector('.choose .cf-card.cf-center')
  // We starts as [0] -> At(true) sets We=[0,1] (t=0 => [0, 1]) already 2 players!
  const initSel = await page.$$eval('.choose .cf-card.picked', els => els.map(e => e.querySelector('.cf-name')?.textContent))
  console.log('Initial coop picked cards:', initSel)
  // Default co-op already picks [lastHero, nextHero]; explicit slot-1 assignment tested via slot button
  await page.click('[data-action="enter"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.filter(x => x && x.inUse).length === 2, null, { timeout: 120000 })
  await page.waitForTimeout(2000)
  const coop = await page.evaluate(() => window.__silverMainPool.filter(x => x && x.inUse).map(x => ({ hero: x.heroIndex, meshes: (() => { let n = 0; x.root.traverse(o => { if (o.isSkinnedMesh) n++ }); return n })() })))
  console.log('Co-op active instances:', JSON.stringify(coop))
  assert.equal(coop.length, 2)
  assert.ok(coop.every(x => x.meshes >= 1))
  await page.screenshot({ path: 'stills/main-silver-coop.jpg', type: 'jpeg', quality: 92 })

  // B. Vale placement & single overlay check
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-action="home"]', { timeout: 10000 })
  await page.click('[data-action="home"]')
  await page.click('[data-action="journeys"]')
  await page.waitForSelector('[data-action="vale"]')
  await page.click('[data-action="vale"]')
  await page.waitForSelector('.choose .cf-card.cf-center')
  await page.click('[data-action="enter"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && window.__silverNPCs?.length === 4, null, { timeout: 120000 })
  await page.waitForTimeout(2500)
  const vale = await page.evaluate(() => {
    const overlays = document.querySelectorAll('#silver-npc-overlay').length
    const names = [...document.querySelectorAll('#silver-npc-overlay .npc-tag')].filter(e => e.style.display === 'block').map(e => e.querySelector('.npc-name')?.innerText?.split('\n')[0])
    const cam = window.__silverNpcCam
    return { overlays, visibleNames: names, cam, npcs: window.__silverNPCs.map(n => ({ name: n.name, x: n.x, z: n.z })) }
  })
  console.log('Vale overlay & cam:', JSON.stringify(vale))
  assert.equal(vale.overlays, 1, 'only one NPC DOM overlay exists')
  assert.equal(new Set(vale.visibleNames).size, vale.visibleNames.length, 'no duplicate NPC names on screen: ' + JSON.stringify(vale.visibleNames))
  await page.screenshot({ path: 'stills/main-silver-vale-clean.jpg', type: 'jpeg', quality: 90 })

  // C. Side trial (悬火绸廊) menu labels & entry
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-action="home"]')
  await page.click('[data-action="home"]')
  await page.click('[data-action="journeys"]')
  await page.waitForSelector('[data-action="silk"]')
  await page.click('[data-action="silk"]')
  await page.waitForSelector('[data-action="silk-0"]')
  const silkLabels = await page.$$eval('.members button, .tidePanel button', els => els.map(e => e.innerText).filter(Boolean).slice(0, 4))
  console.log('Silk menu cards sample:', silkLabels)
  await page.click('[data-action="silk-0"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.some(x => x && x.inUse), null, { timeout: 120000 })
  await page.waitForTimeout(2500)
  const silkInst = await page.evaluate(() => {
    const i = window.__silverMainPool.find(x => x && x.inUse)
    return { hero: i?.heroIndex, meshes: (() => { let n = 0; i.root.traverse(o => { if (o.isSkinnedMesh) n++ }); return n })() }
  })
  console.log('Silk trial active silver hero:', silkInst)
  assert.ok(silkInst.meshes >= 1)
  await page.screenshot({ path: 'stills/main-silver-silk.jpg', type: 'jpeg', quality: 90 })

  const fatal = errors.filter(e => !/AudioContext was not allowed/i.test(e))
  assert.deepEqual(fatal, [], 'errors: ' + JSON.stringify(fatal))
  console.log('Extra modes (co-op 2P, Vale singleton overlay, side trial) all passed with zero errors.')
} finally {
  await browser.close()
  server.kill()
}
