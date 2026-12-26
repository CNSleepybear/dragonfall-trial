import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const probe = process.argv.includes('--probe')
const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || 'critical'
const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
mkdirSync('tests/.combat', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})
const errors = []
try {
  for (const hero of probe ? [0] : [0, 1, 2, 3]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await labs(page)
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.goto(`${base}/expression-lab.html?hero=${hero}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.__captureReady === 'hurt', null, { timeout: 120000 })
    await page.locator('canvas').screenshot({ path: `tests/.combat/${label}-hero${hero}-hurt.png` })
    await page.evaluate(() => window.setExpressionState('dead'))
    await page.waitForTimeout(200)
    await page.locator('canvas').screenshot({ path: `tests/.combat/${label}-hero${hero}-dead.png` })
    await page.goto(`${base}/cast.html?hero=${hero}#motion`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#studio:not([hidden])', { timeout: 120000 })
    await page.locator('#modes button').nth(2).click()
    await page.locator('#zoom').click()
    await page.locator('#stop').click()
    await page.locator('#acts button', { hasText: '翻滚' }).click()
    await page.evaluate(() => { for (let index = 0; index < 16; index++) document.querySelector('#step').click() })
    await page.locator('#acts button', { hasText: '待机' }).click()
    await page.evaluate(() => { for (let index = 0; index < 24; index++) document.querySelector('#step').click() })
    await page.waitForTimeout(180)
    await page.locator('#studio').screenshot({ path: `tests/.combat/${label}-hero${hero}-roll.png` })
    await page.close()
  }
  console.log('Errors:', JSON.stringify(errors))
  if (errors.length) process.exitCode = 1
} catch (error) {
  console.error('Captured browser errors:', JSON.stringify(errors))
  throw error
} finally {
  await browser.close()
}
