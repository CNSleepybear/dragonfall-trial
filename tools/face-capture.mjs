import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const label = process.argv.find(arg => arg.startsWith('--label='))?.slice(8) || 'before'
const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
const output = path.resolve('tests/.face')
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
await labs(page)
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
page.on('requestfailed', request => errors.push(`${request.url()} ${request.failure()?.errorText}`))
try {
  await page.goto(`${base}/court.html?portrait=1&quality=high`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('#cover')?.hidden, null, { timeout: 120000 })
  await page.evaluate(() => document.body.classList.add('clean'))
  for (let shot = 1; shot <= 5; shot++) {
    if (shot > 1) await page.keyboard.press('p')
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(output, `${label}-${shot}.png`) })
  }
  console.log('Errors:', JSON.stringify(errors))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
