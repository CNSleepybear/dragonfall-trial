import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || ''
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
    await page.goto(`http://127.0.0.1:8077/cast.html?hero=${hero}#portrait`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#studio:not([hidden])', { timeout: 20000 })
    await page.waitForTimeout(800)
    await page.locator('#studio').screenshot({ path: `tests/.face/${label ? label + '-' : ''}hero${hero}.png` })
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
