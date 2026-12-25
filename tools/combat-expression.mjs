import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const probe = process.argv.includes('--probe')
const selected = process.argv.find(arg => arg.startsWith('--hero='))?.slice(7)
const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || 'combat'
const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
mkdirSync('tests/.combat', { recursive: true })
const states = [
  ['idle', '待机', 45],
  ['light', '轻击', 18],
  ['heavy', '重击', 28],
  ['parry', '弹反', 12],
  ['skill', '战技', 24],
]
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})
const errors = []
try {
  for (const hero of probe ? [0] : selected === undefined ? [0, 1, 2, 3] : [Number(selected)]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.goto(`${base}/cast.html?hero=${hero}#motion`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#studio:not([hidden])', { timeout: 120000 })
    await page.locator('#modes button').nth(2).click()
    await page.locator('#zoom').click()
    await page.locator('#stop').click()
    for (const [state, text, frames] of states) {
      await page.locator('#acts button', { hasText: text }).click()
      await page.evaluate(count => {
        for (let index = 0; index < count; index++) document.querySelector('#step').click()
      }, frames)
      await page.waitForTimeout(180)
      await page.locator('#studio').screenshot({ path: `tests/.combat/${label}-hero${hero}-${state}.png` })
    }
    await page.close()
  }
  console.log('Errors:', JSON.stringify(errors))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
