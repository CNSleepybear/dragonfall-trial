// Walk the actual terrain and use the same stick, sprint, combat and
// interaction commands as the player. Only rendering, notices and audio are
// stand-ins. No warp, invulnerability, simulated kills or inventory grants.
import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import { Wild } from '../pilgrimage/wild.js'
import { camps, ground, constrain } from '../pilgrimage/land44-ground.js'
import { findPin, known } from '../pilgrimage/waymarks.js'
import { gap } from '../pilgrimage/omens.js'
import { book, clock } from '../pilgrimage/chronicle.js'
import { eligible, inscription } from '../pilgrimage/frontier.js'
import { forgeAction, statsFor } from '../pilgrimage/forge.js'
import { SILVER_ROSTER } from '../silver/roster.js'
import { nextThreat } from '../silver/duel.js'

const noop=()=>{}, silent=new Proxy({},{get:()=>noop})
const paint=new Proxy({},{get:()=>()=>silent})
const element=()=>({classList:silent,style:{},dataset:{},focus:noop,getContext:()=>paint,addEventListener:noop})
const dom=new Map()
globalThis.document={
  createElement:element,
  getElementById(id){if(!dom.has(id))dom.set(id,element());return dom.get(id)}
}
globalThis.window={innerWidth:1280,innerHeight:720}
globalThis.requestAnimationFrame=noop

function launch(save){
  const hero=save.read().pick.hero
  const g=Object.create(Wild.prototype)
  const actor={
    outer:new T.G(),ring:{material:{}},activeRing:{},
    player:{has:()=>true,play:noop,clips:new Proxy({},{get:()=>({})})},
    playClip:noop,setLocomotion:noop,poseSegment:noop,triggerUpper:noop,setWeaponVisible:noop,
    emitTrail:noop,setNPR:noop,update:noop,gaitClipAndSpeed:()=>({clip:'st_run',speed:1})
  }
  const world={
    ground,constrain,lamps:camps.map(c=>({...c,lit:false,healCooldown:0})),
    columns:[],update:noop,setAct:noop,
    resetLamps(){this.lamps.forEach(l=>{l.lit=false})},
    setLampLit(i,value){this.lamps[i].lit=value}
  }
  const units=SILVER_ROSTER.map((profile,idx)=>({idx,profile,actor:idx===hero?actor:null}))
  Object.assign(g,{scene:new T.a4(),world,save,soloIndex:hero,actors:[actor],units,sfx:silent,vfx:silent,npr:{},
    fires:noop,enemies:[],pickups:[],keys:new Set(),_floatPool:[],renderer:silent,drawScene:noop,
    _updateHUD:noop,_pollGamepad:noop,_lastT:0,time:0,shakeMag:0,camPos:new T.V(),camTarget:new T.V(),
    camera:new T.y(55,16/9,.08,440),toast:noop,addFloat:noop,
    notices(kind,p,reward){this.dialog={kind,p,reward}}})
  g.start({charIdx:hero,allyCount:0})
  assert.ok(g.hero.onField && g.hero.hp===g.hero.maxHp)
  return g
}

function steer(g,to,sprint){
  const d=gap(g.hero,to)
  if(d>.05)g.stick={x:(to.x-g.hero.x)/d,z:(to.z-g.hero.z)/d,len:1}
  if(sprint)g.keys.add('ShiftLeft')
}
function fight(g){
  const u=g.hero, enemy=g.lock?.hp?g.lock:g._nearestEnemy(u.x,u.z)
  if(!enemy)return
  const d=gap(u,enemy), danger=nextThreat(g.enemies,u)
  if(d>2.45)steer(g,enemy,d>6)
  if(danger?.remaining<=.19){
    if(u.parryCd<=0)g.tryParry(u)
    else if(!u.parryT&&u.inv<danger.remaining)g.tryDodge(u)
  }else if(!u.parryT&&u.lockMove<=0&&!u.atk&&!u.dodgeT){
    if(g.nearby()?.type==='finish')g.interact()
    else if(u.hp<u.maxHp*.5 && u.flasks>0)g.tryPotion(u)
    else if(d<4.25&&u.skillCd<=0&&(!danger||danger.remaining>1.05))g.trySkill(u)
    else if(d<3.9)g.tryHeavy(u)
  }
}

function campaign(hero){
  const save=book()
  if(hero!=null){
    const pick=save.read()
    pick.pick.hero=hero
    assert.ok(save.write(pick))
  }
  const g=launch(save), start=save.read()
  if(hero!=null)assert.equal(g.run.hero,hero)
  const met=new Set(),phases=new Set(), notices=[]
  let walked=0
  function walk(goal){
    const p=Array.isArray(goal)?{x:goal[0],z:goal[1]}:findPin(goal)
    for(let f=0;f<60*100;f++){
      const u=g.hero
      g.stick={x:0,z:0,len:0};g.keys.clear()
      assert.equal(g.mode,'playing')
      assert.ok(!u.down,'defeat on the way to '+goal)
      if(g.waveActive)fight(g)
      else if(gap(u,p)>(p.key?2.6:1.78))steer(g,p,true)
      else if(g.safe)return
      const from={x:u.x,z:u.z}
      g._loop(g._lastT+1000/60)
      walked+=gap(from,u)
      assert.ok(Number.isFinite(u.hp+u.x+u.z+g.camYaw))
      for(const e of g.enemies){
        if(e.eco.engaged)met.add(e.eco.id)
        if(e.eco.role==='boss')phases.add(e.eco.phase)
      }
    }
    assert.fail('Route stalled before '+goal+' near '+g.hero.x+', '+g.hero.z+' with '+
      g.enemies.map(e=>[e.name,e.hp,e.state,e.eco.engaged].join('/')).join(', '))
  }
  function route(...points){for(const point of points)walk(point)}
  function visit(key){
    const p=findPin(key)
    walk(key)
    assert.equal(g.nearby()?.key,key)
    g.dialog=null
    g.interact()
    assert.equal(g.dialog?.kind,p.type,key)
    notices.push(key)
    if(['clue','cache'].includes(p.type)){
      assert.ok(g.dialog.reward)
      if(p.type==='cache')assert.ok(g.wild.seen.includes(p.i))
      const before=save.read()
      g.interact()
      assert.deepEqual(save.read(),before,'repeated interaction duplicated '+key)
    }else if(p.type==='camp'){
      assert.ok(g.wild.camps.includes(p.i)&&g.world.lamps[p.i].lit)
      assert.equal(g.run.ash,0)
      assert.equal(g.hero.hp,g.hero.maxHp)
    }
  }
  function hunt(id,...approach){
    const target=id===3?'boss3':'elite'+id
    const before=save.read().forge.bag.length
    route(...approach,target)
    console.log(target,'t='+g.runTime.toFixed(1),'hp='+Math.ceil(g.hero.hp),'parries='+g.stats.parries)
    assert.ok(id===3?g.wild.won:g.wild.slain.includes(id),target)
    assert.equal(save.read().forge.bag.length,before+1)
  }
  function forge(...nodes){
    assert.ok(g.safe)
    const data=save.read(),hero=g.run.hero
    for(const n of nodes)assert.ok(forgeAction(data,hero,'learn',n).ok)
    const gear=data.forge.bag.at(-1)
    assert.ok(forgeAction(data,hero,'equip',gear.id).ok)
    assert.ok(save.write(data))
    g.refreshKit()
    assert.deepEqual(g.kit,statsFor(save.read(),hero))
  }
  assert.equal(g.wild.cycle,1)
  assert.ok(!g.openGate([1,0,2])&&!g.duelAgain()&&!g.renew())
  assert.ok(!g.travel(1)&&!known(g.wild,findPin('cache0')))
  route([0,-46],[-16,-48])
  visit('clue0')
  walk([-46,-38])
  hunt(0)
  route([-55,-11],[-55,6])
  visit('camp2')
  walk([-68,16])
  visit('cache0')
  forge(0,1,3)
  route([-68,16],[-56,15],[-55,6],[-55,-11],[-58,-22],[-46,-38],[-33,-45],[-16,-48],[0,-46],[15,-50])
  visit('clue1')
  walk([46,-34])
  hunt(1)
  walk([54,-11])
  visit('camp1')
  walk([72,11])
  visit('cache1')
  assert.ok(g.world.lamps.every(l=>l.lit))
  forge(5)
  assert.ok(g.kit.awaken)
  route([72,11],[54,12],[35,23],[17,30],[22,43])
  visit('cache2')
  hunt(2,[22,43],[17,30])
  assert.ok(!eligible(g.wild))
  walk([-17,37])
  visit('clue2')
  forge(2)
  assert.ok(eligible(g.wild)&&g.wild.caches.length===3)
  assert.deepEqual(g.wild.slain,[0,1,2])
  assert.ok(!g.wild.gate&&!g.enemies.some(e=>e.eco.id===3))
  walk([-26,49])
  visit('gate0')
  const decipher=w=>['初刻','次刻','终刻'].map(m=>w.clues.find(i=>inscription(w,i).startsWith(m)))
  const answer=decipher(g.wild)
  assert.ok(!g.openGate([...answer].reverse()))
  assert.ok(!save.read().wild.gate)
  assert.ok(g.openGate(answer))
  assert.ok(save.read().wild.gate&&!g.openGate(answer))
  hunt(3,[-7,74])
  assert.deepEqual([...met],[0,1,2,3])
  assert.deepEqual([...phases],[0,1,2])
  const won=save.read()
  assert.equal(won.forge.bag.length,start.forge.bag.length+7)
  assert.ok(won.wild.best>0&&g.stats.parries>0&&g.stats.kills>=4)
  assert.ok(!g.renew(),'cannot start a new cycle from the boss platform')

  // Repeat the stronger encounter twice. Replaying it must still update the
  // timer but only the first victory per game day grants another item.
  for(let n=1;n<=2;n++){
    walk([-7,74])
    visit('gate0')
    const prior=save.read()
    assert.ok(g.duelAgain()&&!g.duelAgain())
    route([-7,74],'boss3')
    const after=save.read()
    assert.equal(after.wild.echoes,n)
    assert.ok(after.wild.record>0&&!g.rematch)
    assert.equal(after.wild.lastEcho,clock().day)
    assert.equal(after.wild.best,won.wild.best)
    if(prior.wild.lastEcho===after.wild.lastEcho){
      assert.deepEqual(after.forge,prior.forge)
      assert.ok(after.wild.record<=prior.wild.record)
    }else{
      assert.equal(after.forge.bag.length,prior.forge.bag.length+1)
      assert.equal(after.forge.bag.at(-1).tier,2)
    }
    assert.equal(after.wild.carried,won.wild.carried)
  }

  route([-7,74],[-12,62],[-26,49],[-28,33],[-41,21])
  visit('camp2')
  const before=save.read()
  g.nextMap=999
  assert.ok(g.renew())
  const renewed=save.read()
  assert.equal(renewed.wild.cycle,2)
  assert.equal(renewed.wild.best,won.wild.best)
  assert.equal(renewed.wild.echoes,2)
  assert.equal(renewed.wild.record,before.wild.record)
  assert.ok(!renewed.wild.gate&&!renewed.wild.won)
  for(const list of ['slain','clues','seen','caches'])assert.deepEqual(renewed.wild[list],[])
  assert.deepEqual(renewed.forge,before.forge)
  assert.ok(renewed.ash>0&&gap(g.hero,camps[0])<=5)
  assert.equal(g.enemies.length,0)
  assert.equal(g.nextMap,0)
  // On the next cycle take one seal, then run straight into the next pack
  // without guarding. Only the unbanked ash should be left on the ground.
  route([0,-46],[-16,-48])
  visit('clue0')
  assert.notEqual(inscription(g.wild,0),inscription(won.wild,0))
  hunt(0,[-46,-38])
  const carried=g.run.ash
  assert.ok(carried>0)
  route([-39,-16],[-14,-23],[-3,-26],[15,-21],[32,-25])
  for(let frame=0;frame<60*65 && g.dialog?.kind!=='death';frame++){
    g.stick={x:0,z:0,len:0};g.keys.clear()
    if(!g.hero.down&&gap(g.hero,findPin('elite1'))>3)steer(g,findPin('elite1'))
    g._loop(g._lastT+1000/60)
  }
  assert.equal(g.dialog?.kind,'death')
  const fallen=save.read(), drop=fallen.wild.drop
  assert.equal(drop.amount,carried)
  assert.equal(fallen.wild.carried,0)
  assert.equal(fallen.ash,renewed.ash)
  assert.deepEqual(fallen.wild.slain,[0])
  g.start({charIdx:g.run.hero,allyCount:0})
  assert.ok(g.hero.hp===g.hero.maxHp && gap(g.hero,camps[0])<=5)
  assert.deepEqual(g.wild.drop,drop)
  route([0,-46],[15,-50],[36,-43],[46,-34],[drop.x,drop.z])
  assert.equal(g.nearby()?.type,'recover')
  const back=g.run.ash
  g.interact()
  assert.equal(save.read().wild.drop,null)
  assert.equal(g.run.ash,back+carried)
  g.interact()
  assert.equal(g.run.ash,back+carried)
  console.log('Wild route passed:',g.hero.profile.name,Math.round(walked)+'m',notices.join(' / '),'cycle',g.wild.cycle,
    'two timed rematches and one recovery')
}
// Exercise the optional hunt via the actual interaction, oath and pack.
function contracts(){
  const save=book(),d=save.read()
  d.wild.slain=[0]
  save.write(d)
  const g=launch(save),u=g.hero
  function move(to){
    for(let i=0;i<3600;i++){
      g.stick={x:0,z:0,len:0};g.keys.clear()
      if(g.waveActive)fight(g)
      else if(gap(u,to)>2.6)steer(g,to,true)
      else if(g.safe)return
      g._loop(g._lastT+1000/60)
    }
    assert.fail('Failed to reach '+JSON.stringify(to))
  }
  for(const [x,z] of [[0,-46],[-16,-48],[-33,-45],[-46,-38]])move({x,z})
  for(let duel=0;duel<2;duel++){
    move(findPin('elite0'));g.interact()
    assert.equal(g.dialog.kind,'hunt')
    const old=save.read().forge,day=clock().day
    assert.ok(g.challenge(0,2,true))
    assert.ok(!g.travel(0))
    assert.equal(g.tryPotion(u),false)
    for(let i=0;i<3600&&(g.hunt||!g.safe);i++){
      g.stick={x:0,z:0,len:0};g.keys.clear()
      if(g.waveActive)fight(g)
      g._loop(g._lastT+1000/60)
    }
    assert.ok(!g.hunt&&!u.down)
    const data=save.read(),item=data.forge.bag.at(-1)
    assert.equal(data.wild.hunts[0],day)
    assert.deepEqual([item.tier,item.slot,item.family],[2,2,0])
    if(duel===0)assert.equal(data.forge.bag.length,old.bag.length+1)
    else assert.deepEqual(data.forge,old)
  }
  console.log('Two oath hunts passed, selected gold slot awarded once.')
}
const original=Math.random
try{
  let seed=701
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  campaign()
  contracts()
  if(process.argv.includes('--extended')){
    const selected=book().read().pick.hero
    for(let i=0;i<SILVER_ROSTER.length;i++)if(i!==selected)campaign(i)
  }
}finally{Math.random=original}
