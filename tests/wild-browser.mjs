// Enter through the actual main menu. Use the production WebGL renderer,
// with real player input, followed by isolated fixtures for late-game modals.
import { instrument } from './instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const port=Number(process.env.FIELD_PORT||8184),base='http://127.0.0.1:'+port
const server=spawn(process.execPath,['server.cjs','--port',String(port)])
let browser
try{
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.on('error',fail);server.on('exit',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:120000})
  const page=await browser.newPage({viewport:{width:1152,height:648},reducedMotion:'reduce'})
  await instrument(page)
  page.setDefaultTimeout(240000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.stack)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-480))}})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.addInitScript(()=>{
    // Explicitly step frames on slow software renderers. Only the renderer
    // is throttled; simulation, collision and inputs still run every tick.
    if(location.search.startsWith('?wild=')){
      const raf=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame=f=>f.name==='bound _loop'?1:raf(f)
    }
  })
  await page.goto(base,{waitUntil:'domcontentloaded'})
  const shots='tests/.motion/'
  mkdirSync(shots,{recursive:true})
  const shot=async id=>page.screenshot({path:shots+'field-'+id+'.jpg',quality:94,timeout:180000})
  await page.waitForSelector('[data-action=wild]')
  await page.locator('[data-action=wild]').click()
  await page.waitForFunction(()=>window.__silverReady===true)
  console.log('Entered the field through title.')
  const frame=async (n,render=false)=>page.evaluate(({n,render})=>{
    const g=window.__silverGame,draw=g.drawScene
    try{
      g.drawScene=()=>{}
      for(let i=1;i<n;i++)g._loop(g._lastT+1000/60)
      if(render)g.drawScene=draw
      g._loop(g._lastT+1000/60)
      const u=g.hero,info={mode:g.mode,x:u.x,z:u.z,ground:g.world.ground(u.x,u.z),height:u.actor.outer.position.y,hero:u.profile.name,clip:u.actor.player.current.name,seen:g.wild.clues,kit:g.kit}
      if(render){
        const gl=g.renderer.getContext()
        const pixels=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight)
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let visible=0
        for(let i=0;i<pixels.length;i+=400)if(pixels[i]+pixels[i+1]+pixels[i+2]>60)visible++
        return {...info,visible,err:gl.getError()}
      }
      return info
    }finally{g.drawScene=draw}
  },{n,render})
  const first=await frame(35,true)
  console.log(first)
  assert.equal(first.err,0);assert.ok(first.visible>2500);assert.equal(first.height,first.ground)
  await shot('spawn')
  await page.keyboard.press('m')
  await page.waitForSelector('#field-book[open]')
  await page.locator('[data-field=clue0]').click()
  await shot('atlas')
  for(const [width,height] of [[390,844],[844,390],[1152,648]]){
    await page.setViewportSize({width,height})
    const fit=await page.locator('#field-book').evaluate(d=>d.scrollWidth<=d.clientWidth+1)
    assert.ok(fit,'Map overflow at '+width)
  }
  await page.locator('[data-field=track]').click()
  await page.keyboard.press('b')
  await page.locator('[data-fg=learn]').click()
  await page.keyboard.press('Escape')
  await page.waitForSelector('#df-forge',{state:'detached'})
  const kit=await frame(2)
  assert.ok(Object.values(kit.kit).some(Boolean));assert.equal(kit.mode,'playing')
  await page.keyboard.press('t')
  await page.keyboard.down('w')
  await page.keyboard.down('Shift')
  let step
  for(let i=0;i<30;i++){
    step=await frame(24)
    if(Math.hypot(step.x+33,step.z+45)<2.8)break
  }
  console.log('Reached the first clue',step)
  await page.keyboard.up('w');await page.keyboard.up('Shift')
  await page.keyboard.press('e')
  assert.equal(await page.locator('#field-book h2').textContent(),'枫铃残碑')
  await page.locator('[data-field=close]').click()
  assert.deepEqual((await frame(5)).seen,[0])
  await page.keyboard.press('m')
  await page.locator('[data-field=camp0]').click()
  await page.locator('[data-field=warp]').click()
  assert.equal((await frame(3)).z,-63)
  await page.keyboard.press('j')
  assert.equal((await frame(10)).clip,'cb_slash1')
  // Inject a cleared territory in this temporary profile, so that the
  // post-victory menu can be driven independently of the CPU route test.
  await frame(75)
  await page.evaluate(()=>{
    const g=window.__silverGame
    g.change(d=>{d.wild.slain.push(0);return true})
    Object.assign(g.hero,{x:-58,z:-24,yaw:0})
    g.camYaw=Math.PI;g.camPitch=.2
    g.camTarget.set(-58,3.42,-24)
  })
  await frame(5)
  await page.keyboard.press('e')
  await page.locator('[data-field=slot2]').click({timeout:12000})
  await page.locator('[data-field=oath]').click()
  await frame(74)
  assert.deepEqual(await page.evaluate(()=>window.__silverGame.hunt),{id:0,slot:2,oath:true})
  const combat=await frame(48,true)
  assert.equal(combat.err,0)
  console.log('Post-victory contract opened and rendered')
  await shot('oath')
  const target=()=>page.evaluate(()=>{const g=window.__silverGame;return g.enemies.indexOf(g.lock)})
  const firstTarget=await target()
  assert.ok(firstTarget>=0)
  await page.keyboard.press('BracketRight')
  const nextTarget=await target()
  assert.ok(nextTarget>=0&&nextTarget!==firstTarget)
  await page.keyboard.press('BracketLeft')
  assert.equal(await target(),firstTarget)
  await page.mouse.move(463,330)
  await page.mouse.down()
  await page.mouse.move(625,330,{steps:6})
  await page.mouse.up()
  assert.equal(await target(),nextTarget,'one target change per drag')
  await page.keyboard.press('Tab')
  assert.equal(await target(),-1)
  await page.keyboard.press('Tab')
  assert.ok(await target()>=0)
  console.log('Keyboard, drag and free-look target selection passed.')
  await page.keyboard.press('Escape')
  await page.locator('#returnCamp').click()
  await page.waitForSelector('[data-act=wild]')
  assert.deepEqual(errors,[])
  console.log('Passed WebGL, field height, real input, tracking, weapon learning, inscription, rest and return.')
}finally{await browser?.close();server.kill()}
