// V45 player-visible title and portrait interactions, with no QA injection.
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
const port=Number(process.env.CF_PORT||8156)
const server=spawn(process.execPath,['server.cjs','--port',String(port)])
let browser
try{
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('error',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
  const page=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  page.setDefaultTimeout(55000)
  await page.goto('http://127.0.0.1:'+port+'/')
  const act=k=>page.click('[data-action="'+k+'"]')
  const press=k=>page.keyboard.press(k)
  const center=()=>page.locator('.cf-center .cf-name').textContent()
  mkdirSync('tests/.motion',{recursive:true})
  const shot=async key=>{
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
    await page.screenshot({path:'tests/.motion/v45-'+key+'.jpg',quality:95})
  }
  await shot('home')
  assert.equal(await page.locator('.df-path').count(),5)
  await act('solo')
  assert.equal(await page.evaluate(()=>typeof window.__silverCoverflow),'undefined')
  assert.equal(await center(),'薇尔拉')
  await shot('solo')
  for(let i=0;i<5;i++){
    await page.click('[data-cf-idx="'+i+'"]')
    const name=await center()
    assert.equal(name,['薇尔拉','露克丝','赤璃','月眠','青栀'][i])
    assert.equal(await page.locator('.df-lore h2').textContent(),name)
    assert.equal(await page.locator('.df-paint img').getAttribute('alt'),name)
    assert.equal(await page.locator('.df-paint img').getAttribute('src'),'./art/companions/'+i+'.webp')
  }
  await press('Home');await press('ArrowRight');await press('ArrowRight')
  assert.equal(await center(),'赤璃')
  await page.click('.df-look')
  await page.waitForSelector('.df-full .df-spin')
  const sample=()=>page.locator('.df-spin').evaluate(c=>c.toDataURL().slice(-7000))
  const before=await sample()
  await page.mouse.move(1050,410);await page.mouse.down();await page.mouse.move(1240,422,{steps:6});await page.mouse.up()
  assert.notEqual(await sample(),before)
  if(process.env.CHECK_LIVE){
    await page.waitForSelector('.df-loaded .df-live',{timeout:180000})
    assert.equal(await page.locator('.df-live').count(),1)
  }
  await shot('spin')
  await press('Escape');assert.equal(await page.locator('.df-full,.df-live').count(),0)
  await press('Escape');await act('solo');assert.equal(await center(),'赤璃')
  await press('Escape');await act('coop')
  await press('e');await press('End')
  assert.deepEqual(await page.locator('.picked .cf-name').allTextContents(),['赤璃','青栀'])
  await press('q');await press('End')
  assert.equal(await page.locator('[data-cf-slot="0"]').textContent(),'1P　青栀')
  assert.equal(await page.locator('[data-cf-slot="1"]').textContent(),'2P　赤璃')
  await shot('coop')
  for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768],[1440,810]]){
    await page.setViewportSize({width,height})
    const fits=await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      return box('.df-act').bottom<=innerHeight && box('.df-strip').bottom<=box('.df-act').top+1 &&
        box('.df-skill').bottom<=box('.df-strip').top+1 && box('.df-act').right<=innerWidth
    })
    assert.ok(fits,'Hero layout at '+width)
  }
  await press('Escape')
  for(const trial of ['silk','dock','tide']){
    await act('journeys');assert.equal(await page.locator('.df-journeys nav button').count(),7)
    await act(trial)
    assert.equal(await page.locator('.members button img').count(),5)
    assert.match(await page.locator('[data-action="'+trial+'-4"]').textContent(),/青栀/)
    await shot(trial)
    await act('home')
  }
  await act('journeys');await act('vale');await act('party');assert.equal(await page.locator('[data-cf-slot]').count(),2)
  await act('party');assert.equal(await page.locator('[data-cf-slot]').count(),0)
  await press('Escape')
  await act('journeys');await act('movie')
  assert.equal(await page.locator('a[href*="vista="]').count(),0)
  assert.deepEqual(errors,[])
  console.log('Title, 5 identities, full rotation, slot swap, portrait layouts, side trials, journey and gallery passed.')
}finally{await browser?.close();server.kill()}
