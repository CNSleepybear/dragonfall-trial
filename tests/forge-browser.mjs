// Camp entry, persistence, keyboard focus, inventory comparison and compact layout.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { KEY } from '../pilgrimage/chronicle.js'
import { normalizeForge,awardForge } from '../pilgrimage/forge.js'
const port=Number(process.env.FORGE_PORT||8387)
const server=spawn(process.execPath,['server.cjs','--host','127.0.0.1','--port',String(port)])
let browser
try {
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.on('error',fail);server.on('exit',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)
  const activate=()=>page.locator('[data-act=forge]').click()
  const el=(key,n)=>page.locator('#df-forge [data-fg="'+key+'"]'+(n==null?'':'[data-v="'+n+'"]'))
  const click=(...args)=>el(...args).click()
  const shot=async name=>{
    if(process.env.FORGE_SHOTS){
      await page.waitForTimeout(100)
      await page.screenshot({path:process.env.FORGE_SHOTS+'/forge-'+name+'.jpg',quality:85})
    }
  }
  const fit=async()=>{
    const overflow=await page.locator('#df-forge').evaluate(d=>[d,...d.querySelectorAll('.fg-body,.fg-bar,.fg-detail,.fg-items,.fg-buttons,.fg-hero')].filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>x.className))
    assert.deepEqual(overflow,[])
  }
  await page.goto('http://127.0.0.1:'+port+'/pilgrimage.html')
  await activate()
  await click('hero',0)
  await fit();await shot('start')
  await click('learn')
  assert.equal((await read()).forge.dust,2)
  await page.keyboard.press('ArrowUp')
  assert.equal(await el('node',1).getAttribute('aria-pressed'),'true')
  assert.equal(await el('learn').isDisabled(),true)
  await click('reset')
  await page.keyboard.press('Escape')
  assert.equal((await read()).forge.dust,2)
  await click('reset');await click('confirm')
  assert.equal((await read()).forge.dust,4)
  await click('page',1);await click('item',2);await click('equip')
  assert.equal((await read()).forge.builds[0].slots[1],2)
  await click('hero',3)
  assert.equal(await el('salvage').isDisabled(),true)
  await click('item',1);await click('salvage');await click('confirm')
  assert.equal((await read()).forge.bag.length,2)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#df-forge',{state:'detached'})
  const data=await read()
  data.forge=normalizeForge(data.forge)
  for(let i=0;i<30;i++)awardForge(data,i%2?'boss':'elite',i%3,3,i*271)
  await page.evaluate(([k,d])=>localStorage.setItem(k,JSON.stringify(d)),[KEY,data])
  await page.reload()
  await activate();await click('hero',3)
  for(const i of [0,1,3,5]){
    await click('node',i);await click('learn')
  }
  assert.deepEqual((await read()).forge.builds[3].nodes,[0,1,3,5])
  await shot('learned')
  await click('page',1);await click('equip')
  await fit();await shot('pack')
  for(const [width,height] of [[843,390],[390,844],[320,568],[1280,720]]){
    await page.setViewportSize({width,height})
    await fit();await shot('pack'+width)
    await click('page',0);await click('node',6)
    await fit();await shot('school'+width)
    await click('page',1)
  }
  await click('close')
  await page.waitForSelector('#df-forge',{state:'detached'})
  // A held B must not bleed into camp or reopen the panel.
  await page.evaluate(()=>{
    window.testPad={connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.testPad]})
  })
  await activate()
  await page.waitForTimeout(170)
  const pad=async(index,down)=>{
    await page.evaluate(([i,v])=>{window.testPad.buttons[i].pressed=v},[index,down])
    await page.waitForTimeout(175)
  }
  await pad(5,true);await pad(5,false)
  assert.equal(await el('page',1).getAttribute('aria-pressed'),'true')
  await pad(1,true)
  assert.equal(await el('close').count(),1)
  await pad(1,false)
  await page.waitForSelector('#df-forge',{state:'detached'})
  assert.deepEqual(errors,[])
  console.log('Forge camp UI, mobile bounds, equip, salvage, keyboard, gamepad, respec and persistence passed.')
}finally{await browser?.close();server.kill()}
