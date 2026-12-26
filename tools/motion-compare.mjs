import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const probe = process.argv.includes('--probe')
const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
const frames = probe ? [578] : Array.from({ length: 85 }, (_, index) => 548 + index)
const root = path.resolve('tests/.motion/compare')
mkdirSync(root, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})
const errors = []
try {
  for (const version of [1, 2]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 750 }, deviceScaleFactor: 1 })
    await labs(page)
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('requestfailed', request => errors.push(`${request.url()} ${request.failure()?.errorText}`))
    await page.goto(`${base}/court.html?play=1&test=1&quality=high&motion=1`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('#cover')?.hidden, null, { timeout: probe ? 20000 : 120000 })
    await page.locator('#pause').click()
    for (let guard = 0; guard < 3; guard++) {
      if (await page.locator('#sword40').getAttribute('data-version') === String(version)) break
      await page.keyboard.press('t')
    }
    if (await page.locator('#sword40').getAttribute('data-version') !== String(version)) throw Error('Version switch failed')
    await page.evaluate(label => {
      document.body.classList.add('clean')
      const element = document.createElement('div')
      element.id = 'motion-label'
      element.textContent = label
      element.style.cssText = 'display:block!important;position:fixed;left:24px;top:20px;z-index:10000;padding:9px 15px;border:1px solid #d9b87588;border-radius:4px;background:#07101dcc;color:#ffe3ae;font:600 20px/1.2 "Microsoft YaHei",sans-serif;letter-spacing:.06em;pointer-events:none'
      document.body.append(element)
      const note = document.createElement('div')
      note.textContent = '同一回放帧 · 0.5× 慢放'
      note.style.cssText = 'display:block!important;position:fixed;left:25px;top:66px;z-index:10000;color:#e4e9ef;font:14px/1.2 "Microsoft YaHei",sans-serif;text-shadow:0 1px 4px #000;pointer-events:none'
      document.body.append(note)
    }, version === 1 ? 'V40 旧版' : 'V41 新版 · 肩峰联动')
    const directory = path.join(root, `v${39 + version}`)
    mkdirSync(directory, { recursive: true })
    for (const frame of frames) {
      await page.locator('#timeline').evaluate((element, value) => {
        element.value = String(value)
        element.dispatchEvent(new Event('input', { bubbles: true }))
      }, frame)
      await page.waitForTimeout(probe ? 500 : 320)
      await page.screenshot({ path: path.join(directory, `${probe ? 'probe-' : ''}${frame}.jpg`), type: 'jpeg', quality: 92 })
    }
    console.log(`V${39 + version}: ${frames.length} frame(s) captured`)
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
