// Enter through the actual main menu. Use the production WebGL renderer,
// including the roster, the live knight model and a pose sampled after input.
import { instrument } from './instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const port=Number(process.env.WATCH_PORT||8115),base='http://127.0.0.1:'+port
const server=spawn(process.execPath,['server.cjs','--port',String(port)])
let browser
try{
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.on('error',fail);server.on('exit',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:120000})
  const page=await browser.newPage({viewport:{width:960,height:540},reducedMotion:'reduce'})
  await instrument(page)
  page.setDefaultTimeout(150000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.stack)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-480))}})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.addInitScript(()=>{
    // Explicitly step frames on slow software renderers. Only the renderer
    // is throttled; simulation, collision and inputs still run every tick.
    if(location.search.startsWith('?night=')){
      const raf=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame=f=>f.name==='bound _loop'?1:raf(f)
    }
  })
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('[data-action="pilgrimage"]').click()
  await page.waitForSelector('[data-act="start"]')
  const pick=async (t,i)=>page.locator('[data-act="'+t+'"][data-index="'+i+'"]').first().click()
  const zone=Number(process.env.ZONE||1)
  await pick('zone',zone);await pick('mode',1);await pick('hero',2)
  await page.locator('[data-act="start"]').click()
  await page.waitForFunction(()=>window.__silverReady===true)
  console.log('Loaded real game from camp.')
  const report=await page.evaluate(()=>{
    const g=window.__silverGame
    const draw=g.drawScene
    try{
      g.drawScene=()=>{}
      for(let i=0;i<141;i++)g._loop(g._lastT+1000/60)
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ'}))
      for(let i=0;i<10;i++)g._loop(g._lastT+1000/60)
    }finally{g.drawScene=draw}
    g._loop(g._lastT+1000/60)
    const clip=g.hero.actor.player.current.name
    const gl=g.renderer.getContext()
    const pixels=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight)
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    let visible=0
    for(let i=0;i<pixels.length;i+=400)if(pixels[i]+pixels[i+1]+pixels[i+2]>60)visible++
    return {zone:g.run.zone,boss:g.enemies[0]?.name,clip,models:g.actors.filter(Boolean).length,visible,err:gl.getError(),fpsIndependentTime:g.runTime}
  })
  console.log(report)
  assert.ok(report.boss&&report.visible>150&&report.zone===zone)
  assert.equal(report.models,1);assert.equal(report.err,0)
  assert.equal(report.clip,'cb_slash1')
  mkdirSync('tests/.motion',{recursive:true})
  await page.screenshot({path:'tests/.motion/watch-'+zone+'.jpg',quality:94,timeout:140000})
  await page.keyboard.press('Escape')
  await page.locator('#returnCamp').click()
  await page.waitForSelector('[data-act="resume"]')
  assert.deepEqual(errors,[])
  console.log('Title, camp, arena, input, render, pause, checkpoint return passed.')
}finally{await browser?.close();server.kill()}
