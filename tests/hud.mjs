// Exercise the real markup and touch controls without loading the 3D models.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const port=Number(process.env.HUD_PORT||8608),server=spawn(process.execPath,['server.cjs','--port',String(port)])
let b
try{
  await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',reject)})
  b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,timeout:120000})
  const page=await b.newPage({hasTouch:true,viewport:{width:844,height:390}})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/silver-play.html',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace(/<script type="module">[\s\S]*?<\/script>/,'')})
  })
  await page.goto('http://127.0.0.1:'+port+'/silver-play.html')
  await page.evaluate(async()=>{
    const {setup}=await import('./pilgrimage/watch-ui.js'),{setupField}=await import('./pilgrimage/atlas.js'),{mountRegalia}=await import('./silver/regalia.js')
    setup({zone:0,mode:1,mod:-1,depth:1,equipped:[]},{})
    setupField()
    const e=id=>document.getElementById(id)
    e('loading-screen').hidden=true;e('hud').hidden=false;e('boss-box').hidden=false
    e('hud-name').textContent='赤璃';e('hud-hp-text').textContent='76 / 126';e('hud-skill-name').textContent='蔷薇夜宴';e('hud-skill-time').textContent='11.5'
    e('boss-name').textContent='回猎 · 朱枫鹿将「赤麓」'
    e('score-box').innerHTML='<b>510</b><span>随身余烬</span><span>1:05</span>'
    e('questNight').innerHTML='<b>拓印 0/3 · 守印 1/3 · 秘匣 1/3</b><strong>断药誓 · 禁止饮药</strong><small>Tab 锁定 · [ ] 换敌</small>'
    const update=mountRegalia({camYaw:0,sfx:{},waveActive:true,autoLock:true},{})
    const hero={profile:{id:3},hp:126,maxHp:126,sta:88}
    update(hero,null,.016)
    hero.hp=76
    for(let n=0;n<70;n++)update(hero,null,.016,{e:{x:1,z:-1}},true)
    e('lock').textContent='自动锁定'
    e('duel-hint').hidden=false;e('duel-hint').firstChild.textContent='角突　·　正在追踪'
    e('gl').style.background='#646067'
  })
  await page.waitForLoadState('networkidle')
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.locator('#touchBar button').count(),8)
  assert.equal(await page.locator('#lock').getAttribute('aria-label'),'自动锁定')
  assert.ok(await page.locator('#life46').evaluate(el=>Math.abs(parseFloat(el.style.transform.slice(7))-76/126)<.001))
  for(const [width,height] of [[844,390],[390,844],[320,568],[720,540],[1024,768]]){
    await page.setViewportSize({width,height})
    const fits=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect()
      const apart=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top
      const pairs=[['#hud-hp-text','#score-box'],['#hud-flask','#hud-btns'],['#boss-box','#hero-status'],['#boss-box','#hud-btns'],['#touchBar','#pad']]
      return pairs.every(([a,b])=>apart(rect(a),rect(b)))&&[...document.querySelectorAll('#hud button:not([hidden])')].every(b=>{
        const r=b.getBoundingClientRect()
        return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
      })
    })
    assert.ok(fits,'touch HUD overlapped at '+width+' x '+height)
  }
  assert.deepEqual(errors,[])
  console.log('Five touch layouts, action buttons, lock label and HP trail passed.')
}finally{await b?.close();server.kill()}
