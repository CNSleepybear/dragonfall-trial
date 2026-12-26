// Compare raw pages with a separately instrumented browser. Skip drawing
// frames here so this test also runs alongside software rendering regressions.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright-core'
import {instrument, labs} from './instrument.mjs'

const port = Number(process.env.SURFACE_PORT || 8191)
const base = 'http://127.0.0.1:' + port
const server = spawn(process.execPath,['server.cjs','--port',String(port)])
let browser
try {
  await new Promise((ok,fail) => { server.stdout.once('data',ok); server.once('error',fail); server.once('exit',fail) })
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true})
  const errors = []
  for (const name of ['model-lab.html','expression-lab.html','court.html','silver-girls.html','silk/tour.js']) {
    const result = await fetch(base + '/' + name)
    assert.equal(result.status,404,name)
  }
  for (const qa of [false,true]) {
    const page = await browser.newPage({viewport:{width:960,height:540}})
    page.setDefaultTimeout(180000)
    page.on('pageerror', err => { console.error(err.stack); errors.push(err.message) })
    page.on('console', m => { if (m.type()==='error') { console.error(m.text()); errors.push(m.text()) } })
    if (qa) {
      await instrument(page)
      await labs(page)
    }
    await page.addInitScript(() => {
      const raf=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = fn => fn.name === 'bound _loop' || String(fn).includes('this._loop(') ? 1 : raf(fn)
    })
    if (!qa) {
      for (const suffix of ['?vale=spire','?vale=lights','?vista=afterlight','?still=cinder']) {
        await page.goto(base + '/' + suffix, {waitUntil:'domcontentloaded'})
        await page.waitForSelector('[data-action="solo"]')
        assert.equal(await page.locator('[data-action="enter"]').count(), 0)
      }
    }
    await page.goto(base + '/silver-play.html?char=3&autostart=1&ally=4&debug=1',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('#select-screen:not([hidden])')
    assert.equal(await page.locator('#action-drawer,[data-hud="npr"],[data-hud="drawer"],#btn-pause-npr,#btn-pause-allsame').count(),0)
    assert.equal(await page.locator('[data-pick="2"].picked').count(),1)
    assert.equal(await page.locator('[data-ally="2"].active').count(),1)
    if (!qa) {
      const {mkdirSync}=await import("node:fs")
      mkdirSync("tests/.motion",{recursive:true})
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll("#select-screen img")].map(i=>i.decode()))})
      await page.screenshot({path:"tests/.motion/v45-star.jpg",quality:95})
    }
    const status = await page.evaluate(async () => {
      const {SilverGame} = await import('./silver/game.js')
      await import('./actors/silver-hero-actor.js')
      const {look37} = await import('./actors/optics37.js')
      const before=look37()
      for (const code of ['F7','F8','F9','F10']) window.dispatchEvent(new KeyboardEvent('keydown',{code}))
      return [before===look37(),!!window.__silverMainPool, !!window.__silverGame, !!window.__silverReady,
        !!SilverGame.prototype.getDebugState,!!SilverGame.prototype.debugTeleportNearEnemy]
    })
    assert.deepEqual(status,[true,qa,qa,qa,qa,qa])
    await page.locator('#btn-start-trial').evaluate(el => el.click())
    await page.keyboard.press('b')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#pause-screen:not([hidden])')
    assert.equal(await page.locator('#action-drawer,#btn-pause-npr,#btn-pause-allsame').count(),0)
    console.log(qa?'QA trial OK':'Public trial OK')
    await page.goto(base + '/silver-codex.html?char=4&tab=npr&clip=__proto__',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.getElementById('stage-loading').hidden && document.getElementById('r-name').textContent==='青栀')
    assert.equal(await page.locator('[data-tab=npr],[data-npr],#btn-wireframe,a[download$="glb"],#btn-reset-save,#btn-step').count(),0)
    assert.equal(await page.locator('[data-tab=lore].active').count(),1)
    assert.deepEqual(await page.evaluate(()=>[!!window.__codex,!!window.__codexReady,!!window.__codexApp]),[qa,qa,qa])
    await page.locator('[data-tab=actions]').evaluate(el => el.click())
    assert.equal(await page.locator('[data-clip]').count(),60)
    if (qa) {
      assert.equal(await page.evaluate(()=>window.__codex.state().charIdx),3)
      const responses = await page.evaluate(async()=>Promise.all(['court.html','expression-lab.html','model-lab.html','silver-girls.html','silk/tour.js'].map(async url=>(await fetch(url)).status)))
      assert.ok(responses.every(s=>s===200))
    }
    console.log(qa?'QA codex/labs OK':'Public codex OK')
    await page.close()
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  server.kill()
}
