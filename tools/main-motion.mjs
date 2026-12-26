import { spireCapture } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/.motion', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
page.on('requestfailed', request => errors.push(`${request.url()} ${request.failure()?.errorText}`))
try {
  const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
  await spireCapture(page, base)
  await page.waitForTimeout(8000)
  console.log('Before start:', (await page.locator('body').innerText()).slice(0, 1800))
  await page.screenshot({ path: 'tests/.motion/main-before.png' })
  await page.keyboard.press('Space')
  await page.waitForTimeout(3500)
  console.log('After start:', (await page.locator('body').innerText()).slice(0, 1800))
  await page.screenshot({ path: 'tests/.motion/main-start.png' })
  const renderer = await page.evaluate(() => {
    const canvas = document.querySelector('#scene canvas')
    const gl = canvas?.getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unavailable'
  })
  const performanceSample = await page.evaluate(() => new Promise(resolve => {
    const times = []
    function frame(time) {
      times.push(time)
      if (times.length < 181) requestAnimationFrame(frame)
      else {
        const intervals = times.slice(1).map((value, index) => value - times[index]).sort((a, b) => a - b)
        resolve({
          fps: Math.round(180000 / (times[180] - times[0])),
          p95: Number(intervals[Math.floor(intervals.length * .95)].toFixed(2))
        })
      }
    }
    requestAnimationFrame(frame)
  }))
  console.log('Renderer:', renderer)
  console.log('Combat frame sample:', JSON.stringify(performanceSample))
  await page.keyboard.press('j')
  await page.waitForTimeout(280)
  await page.screenshot({ path: 'tests/.motion/main-light.png' })
  await page.waitForTimeout(1000)
  await page.keyboard.press('k')
  await page.waitForTimeout(420)
  await page.screenshot({ path: 'tests/.motion/main-heavy.png' })
  await page.waitForTimeout(900)
  await page.keyboard.press('f')
  await page.waitForTimeout(180)
  await page.screenshot({ path: 'tests/.motion/main-parry.png' })
  await page.setViewportSize({ width: 1100, height: 700 })
  await page.waitForTimeout(350)
  const resized = await page.locator('#scene canvas').evaluate(canvas => ({
    width: Math.round(canvas.getBoundingClientRect().width),
    height: Math.round(canvas.getBoundingClientRect().height)
  }))
  console.log('Resized canvas:', JSON.stringify(resized))
  console.log('Errors:', JSON.stringify(errors))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
