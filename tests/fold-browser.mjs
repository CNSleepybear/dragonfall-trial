// Real game simulation -> production hero -> real WebGL 2 draw. A fixed clock
// avoids stretches in the 2nd cut on slower test machines. No altered stats.
import { instrument } from './instrument.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
const port=Number(process.env.FOLD_PORT||8154)
const server=spawn(process.execPath,['server.cjs','--port',String(port)])
let browser
try{
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.on('error',fail)})
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:90000})
  const page=await browser.newPage({viewport:{width:960,height:540}})
  await instrument(page)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto('http://127.0.0.1:'+port+'/credits.html',{waitUntil:'domcontentloaded',timeout:90000})
  const shot=await page.evaluate(async quality=>{
    document.body.innerHTML='<canvas id="real"></canvas>'
    document.body.dataset.mode='play'
    const c=document.getElementById('real')
    const gl=c.getContext('webgl2',{antialias:quality==='low',preserveDrawingBuffer:true})
    const {makeView,contactPoint}=await import('../l-MxOZSDh5AYPn-v39.js')
    const {c:create}=await import('../l-jxrfwNPrmWvy-v39.js')
    const {synth39}=await import('../actors/sound39.js')
    const view=makeView(c,{quality,shake:true,taa:true,film:true,traceWater:true,msaa:true,stats:false},()=>{},0,[2])
    await view.ready
    const events=[]
    const game=create({heroes:[2],constrain:view.constrain,emit:e=>{events.push(e.type); view.emit(e)}})
    view.bind(game)
    const p=game.players[0], foe=game.enemies[0]
    const actor=window.__silverMainPool.find(a=>a?.inUse)
    const clips=new Set()
    for(let i=0;i<240&&!events.includes('fold');i++){
      const input={},r=Math.hypot(foe.x-p.x,foe.z-p.z)
      if(p.state==='light'&&p.attack?.landed){
        if(p.combo===0)input.light=true
        else input.heavy=true
      }else if(['idle','sprint','run'].includes(p.state)){
        if(r>2.3){input.x=(foe.x-p.x)/r;input.z=(foe.z-p.z)/r;input.sprint=true}
        else input.light=true
      }
      game.update(1/60,[input])
      actor.root.position.set(p.x,0,p.z)
      actor.root.rotation.y=p.yaw
      actor.animate(1/60,game.time,p)
      clips.add(actor.getActionState().clip)
    }
    const contact=contactPoint({kind:'light',actor:{hero:0,combo:1,x:p.x,z:p.z},target:foe,x:foe.x,z:foe.z},actor)
    view.render(1/60,game)
    const frame=c.toDataURL('image/jpeg',.95)
    const result={frame,events,clips:[...clips],valid:contact.toArray().every(Number.isFinite)&&synth39('cut').every(Number.isFinite),error:gl.getError(),loaded:window.__silverMainPool.filter(Boolean).length}
    view.dispose()
    return result
  },process.env.QUALITY==='high'?'high':'low')
  const {frame,...report}=shot
  console.log(report)
  assert.deepEqual(errors,[])
  assert.equal(shot.error,0);assert.equal(shot.loaded,1);assert.ok(shot.valid)
  assert.ok(frame.length>5000)
  assert.equal(shot.events.filter(e=>e==='fold').length,1)
  for(const k of ['cb_slash1','cb_slash2','cb_thrust'])assert.ok(shot.clips.includes(k))
  mkdirSync('tests/.motion',{recursive:true})
  writeFileSync('tests/.motion/fold.jpg',Buffer.from(frame.split(',')[1],'base64'))
} finally {await browser?.close();server.kill()}
