import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const label = process.argv.find(a => a.startsWith('--label='))?.slice(8) || 'moe'
const heroesArg = process.argv.find(a => a.startsWith('--heroes='))?.slice(9) || '0,1,2,3'
const heroes = heroesArg.split(',').map(Number)
const base = process.env.MOTION_URL || 'http://127.0.0.1:8077'
const outDir = process.env.LAB_OUT || path.resolve('tests/.model-lab')
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run']
})

const viewDefs = [
  { key: 'front', yaw: 0, pitch: 0.02, dist: 0.56, fov: 25, headOffset: [0, -0.075, 0.03] },
  { key: 'threeq', yaw: 0.58, pitch: 0.05, dist: 0.58, fov: 25, headOffset: [0, -0.075, 0.03] },
  { key: 'profile', yaw: 1.5708, pitch: 0.02, dist: 0.56, fov: 25, headOffset: [0, -0.075, 0.03] },
  { key: 'bust', yaw: 0.25, pitch: 0.04, dist: 0.92, fov: 28, headOffset: [0, -0.11, 0.02] },
  { key: 'full', yaw: 0.32, pitch: 0.05, dist: 3.55, fov: 28, target: [0, 0.88, 0] }
]

const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 })
  await labs(page)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('status of 404')) errors.push(m.text())
    if (m.type() === 'warning' && m.text().includes('program not valid')) errors.push(m.text())
  })
  await page.goto(`${base}/model-lab.html?w=900&h=900`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.labReady === true, null, { timeout: 30000 })

  for (const hero of heroes) {
    await page.evaluate(h => window.lab.load(h), hero)
    for (const v of viewDefs) {
      await page.evaluate(o => window.lab.shot(o), { yaw: v.yaw, pitch: v.pitch, dist: v.dist, fov: v.fov, target: v.target, headOffset: v.headOffset, time: 2.2 })
      await page.locator('canvas').screenshot({ path: path.join(outDir, `${label}-h${hero}-${v.key}.png`) })
    }
    // Expression checks (zero settle so forced uniforms stay exact for the rendered frame).
    const exprTests = [
      { key: 'blink', expr: { close: 1, gazeX: 0, gazeY: 0, moodX: 0 } },
      { key: 'halfblink', expr: { close: 0.5, gazeX: 0, gazeY: 0 } },
      { key: 'gaze', expr: { close: 0, gazeX: 3.0, gazeY: 1.2, moodX: 0 } },
      { key: 'smileopen', expr: { close: 0.2, gazeX: 0, gazeY: 0, moodX: 0.75, jyMouth: 0.55 } }
    ]
    for (const t of exprTests) {
      await page.evaluate(({ expr, v }) => {
        window.lab.setExpr(expr)
        window.lab.shot({ ...v, settle: 0 })
      }, { expr: t.expr, v: { yaw: 0.12, pitch: 0.03, dist: 0.56, fov: 25, headOffset: [0, -0.075, 0.03] } })
      await page.locator('canvas').screenshot({ path: path.join(outDir, `${label}-h${hero}-${t.key}.png`) })
    }
  }
  console.log('Captured moe label=' + label + ' heroes=' + heroes.join(','))
  console.log('Errors:', JSON.stringify(errors.slice(0,6)))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
