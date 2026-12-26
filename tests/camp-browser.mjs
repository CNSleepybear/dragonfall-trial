// Actual camp + persistence. Intercept only the handoff to WebGL; combat has separate tests.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { KEY, clock } from '../pilgrimage/chronicle.js'
const port=Number(process.env.CAMP_PORT||8320),base='http://127.0.0.1:'+port
const server=spawn(process.execPath,['server.cjs','--host','127.0.0.1','--port',String(port)])
let browser
try {
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.on('error',fail);server.on('exit',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-dev-shm-usage'],timeout:90000})
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.route('**/silver-play.html?night=*',r=>r.fulfill({status:200,contentType:'text/html',body:'<title>Night entry</title>'}))
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)
  const camp=()=>page.goto(base+'/pilgrimage.html')
  const click=selector=>page.locator(selector).first().evaluate(el=>el.click())
  const button=(key,i)=>'[data-act="'+key+'"]'+(i==null?'':'[data-index="'+i+'"]')
  const choose=(key,i)=>click(button(key,i))
  await page.addInitScript(()=>{
    window.demoPad={connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.demoPad]})
  })
  await camp()
  await page.waitForSelector('[data-act="start"]')
  assert.equal(await page.locator('#routes button').count(),3)
  assert.equal(await page.locator('.faces button').count(),5)
  await page.waitForTimeout(140)
  const pad=async i=>{
    await page.evaluate(key=>{window.demoPad.buttons[key].pressed=true},i)
    await page.waitForTimeout(140)
    await page.evaluate(key=>{window.demoPad.buttons[key].pressed=false},i)
    await page.waitForTimeout(110)
  }
  await pad(13)
  await page.waitForSelector('button.pad-focus[data-act=zone]')
  await pad(0)
  assert.equal((await read()).pick.zone,clock().zone)
  await page.locator(button('hero',3)).focus()
  await page.keyboard.press('ArrowRight')
  assert.equal((await read()).pick.hero,4)
  await choose('mode',2)
  assert.match(await page.locator('.target').textContent(),/75/)
  await choose('zone',1)
  assert.equal((await read()).pick.zone,1)
  await choose('orders')
  assert.equal(await page.locator('#ledger time').count(),1)
  await click('#ledger [data-act="daily"]')
  const {zone,mode}=clock()
  assert.deepEqual((await read()).pick,{zone,mode,hero:4,depth:1})
  await choose('gear')
  assert.equal(await page.locator(button('relic',2)).isDisabled(),true)
  await choose('relic',0)
  assert.deepEqual((await read()).equipped,[1,0])
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#ledger').isVisible(),false)
  await page.evaluate(k=>{
    const d=JSON.parse(localStorage.getItem(k))
    Object.assign(d,{ash:100,lost:{zone:1,amount:24,x:0,z:0}})
    d.zones[1].lore=[1]
    d.zones[1].depth=2
    localStorage.setItem(k,JSON.stringify(d))
  },KEY)
  await page.reload()
  await choose('recovery')
  await click('#ledger [data-act="zone"]')
  assert.equal((await read()).pick.zone,1)
  await choose('depth',2)
  assert.equal((await read()).pick.depth,2)
  await choose('gear')
  await choose('relic',0)
  await choose('relic',2)
  const equipped=await read()
  assert.deepEqual(equipped.equipped,[1,2])
  assert.equal(equipped.ash,62)
  await choose('close')
  await choose('lore')
  assert.equal(await page.locator('#ledger .muted').count(),8)
  await choose('close')
  for(const [width,height] of [[390,844],[844,390],[1280,720]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=window.innerWidth+1&&
      [...document.querySelectorAll('#routes button, .faces button, .tabs button,[data-act="start"]')].every(el=>{
        const r=el.getBoundingClientRect()
        return r.left>=0&&r.right<=innerWidth+1&&r.width>30&&r.height>25
      })),width+'px overflow')
  }
  await Promise.all([page.waitForURL('**/silver-play.html?night=*'),choose('start')])
  const id=(await read()).run.id
  assert.equal(new URL(page.url()).searchParams.get('night'),id)
  await camp()
  page.once('dialog',d=>d.dismiss())
  await choose('start')
  assert.equal((await read()).run.id,id)
  await Promise.all([page.waitForURL('**/silver-play.html?night=*'),choose('resume')])
  assert.equal(new URL(page.url()).searchParams.get('night'),id)
  await camp()
  await choose('hunt')
  await page.waitForSelector('[data-act="chain"]')
  page.once('dialog',d=>d.accept())
  await Promise.all([page.waitForURL('**/silver-play.html?night=*'),choose('chain')])
  assert.equal((await read()).run.leg,0)
  assert.equal((await read()).run.depth,2)
  assert.deepEqual(errors,[])
  console.log('Camp passed: controller and keyboard selection, daily, relics, lore, soul, depth, responsive layout, confirmed restart cancellation and checkpoint handoff.')
} finally {await browser?.close();server.kill()}
