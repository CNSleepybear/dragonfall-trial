import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || 'before'
const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
mkdirSync('tests/.face', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})
const errors = []
try {
  for (const hero of [0, 1, 3]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.goto(`${base}/cast.html?hero=${hero}#portrait`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#studio:not([hidden])', { timeout: 120000 })
    await page.waitForTimeout(700)
    const canvas = page.locator('#studio')
    await canvas.screenshot({ path: `tests/.face/${label}-hero${hero}-front.png` })
    const box = await canvas.boundingBox()
    const x = box.x + box.width * .12, y = box.y + box.height * .52
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 115, y, { steps: 14 })
    await page.mouse.up()
    await page.waitForTimeout(650)
    await canvas.screenshot({ path: `tests/.face/${label}-hero${hero}-side.png` })
    await page.close()
  }
  console.log('Errors:', JSON.stringify(errors))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
