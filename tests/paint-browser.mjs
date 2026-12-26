// Exercise the actual menu, save settings, 5th hero and 2D graphics fallback.
// Slot 4 is also the legacy boss atlas. It must never replace a player avatar.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright-core'
const port=Number(process.env.PAINT_PORT||8196),base='http://127.0.0.1:'+port
const server=spawn(process.execPath,['server.cjs','--port',String(port)])
let browser
try{
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.on('error',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-dev-shm-usage']})
  const errors=[]
  const page=await browser.newPage({viewport:{width:920,height:560},reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.addInitScript(()=>{
    localStorage.setItem('dragonfall.lastSelectedHero.v1','4')
    localStorage.setItem('dragonfall-trial-settings',JSON.stringify({quality:'flat',muted:true}))
  })
  page.setDefaultTimeout(90000)
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('[data-action="solo"]').evaluate(e=>e.click())
  await page.waitForSelector('.cf-card.cf-center[data-cf-idx="4"]')
  assert.equal(await page.evaluate(()=>typeof window.__silverCoverflow),'undefined')
  const who=await page.locator('.cf-card.cf-center .cf-name').textContent()
  assert.equal(who,'青栀')
  await page.locator('[data-action="enter"]').evaluate(e=>e.click())
  await page.waitForFunction(()=>document.body.dataset.mode==='play'&&document.querySelector('#scene canvas')?.width>0)
  assert.match(await page.locator('#hud').innerText(),/青栀/)
  const sample=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>{
    const c=document.querySelector('#scene canvas'),ctx=c.getContext('2d')
    const data=ctx.getImageData(0,0,c.width,c.height).data
    let v=0
    for(let i=0;i<data.length;i+=360)v=(v*33+data[i])>>>0
    r(v)
  })))
  const before=await sample()
  await page.keyboard.down('w')
  await sample();await sample()
  await page.keyboard.up('w')
  await page.keyboard.press('j')
  const after=await sample()
  assert.ok(before&&after&&before!==after)
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-action="home"]')
  await page.locator('[data-action="home"]').evaluate(e=>e.click())
  await page.waitForSelector('[data-action="solo"]')
  assert.deepEqual(errors,[])
  console.log('Painted mode verified: fifth hero, two changing game frames, input, pause, return to title. No browser or HTTP errors.')
}finally{await browser?.close();server.kill()}
