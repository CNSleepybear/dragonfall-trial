import { labs, spireCapture } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
const outDir = process.env.LAB_OUT || path.resolve('tests/.model-lab')
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})

const errors = []
async function capturePage(url, name, fn, viewport = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
  await labs(page)
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`))
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('status of 404')) errors.push(`${name}: ${m.text().slice(0, 300)}`)
    if (m.text().includes('program not valid') || m.text().includes('Shader Error')) errors.push(`${name}: ${m.text().slice(0, 300)}`)
  })
  try {
    if (name === 'game-main') await spireCapture(page, base)
    else await page.goto(url, { waitUntil: 'domcontentloaded' })
    await fn(page)
  } catch (e) {
    errors.push(`${name}: capture failed ${e.message}`)
  } finally {
    await page.close()
  }
}

try {
  // 1. Cast page studio close-ups (4 heroes)
  for (let h = 0; h < 4; h++) {
    await capturePage(`${base}/cast.html?hero=${h}#portrait`, `cast-h${h}`, async page => {
      await page.waitForSelector('#studio:not([hidden])', { timeout: 30000 })
      await page.waitForTimeout(1500)
      await page.locator('#studio').screenshot({ path: path.join(outDir, `game-cast-h${h}.png`) })
      // Switch to face focus via zoom button or click face lens through motion mode? In portrait mode use studio directly via keyboard P? Use mouse wheel to zoom in slightly for face portrait.
      const box = await page.locator('#studio').boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.35)
      await page.mouse.wheel(0, -360)
      await page.waitForTimeout(600)
      await page.locator('#studio').screenshot({ path: path.join(outDir, `game-cast-face-h${h}.png`) })
    }, { width: 1440, height: 900 })
  }

  // 2. Silk court portrait (Jinyu lantern-lit scene)
  await capturePage(`${base}/court.html?portrait=1&quality=high`, 'court', async page => {
    await page.waitForFunction(() => document.querySelector('#cover')?.hidden, null, { timeout: 120000 })
    await page.evaluate(() => document.body.classList.add('clean'))
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(outDir, 'game-court-p1.png') })
    await page.keyboard.press('p')
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(outDir, 'game-court-p2.png') })
  }, { width: 1440, height: 900 })

  // 3. Main game direct boss preview (in-game characters in scene)
  await capturePage(base, 'game-main', async page => {
    await page.waitForTimeout(8000)
    await page.screenshot({ path: path.join(outDir, 'game-main-spire.png') })
  }, { width: 1440, height: 900 })

  console.log('Game captures done. Errors:', JSON.stringify(errors))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
