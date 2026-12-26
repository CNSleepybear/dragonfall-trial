// End-to-end CPU run of Watch from camp save to final receipt. The DOM,
// GPU, player rig and audio are stand-ins. Use real combat clocks, lord rigs,
// movement, hazards, lamp interactions, save validation and death checks.
import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import { Watch } from '../pilgrimage/watch.js'
import { present } from '../pilgrimage/watch-ui.js'
import { Omens, gap, inside } from '../pilgrimage/omens.js'
import { book, startRun, startChain, modes, zones, clock } from '../pilgrimage/chronicle.js'
import { SILVER_ROSTER, ARENA_INFO } from '../silver/roster.js'
import { nextThreat } from '../silver/duel.js'

const noop=()=>{}, silent=new Proxy({},{get:()=>noop})
const paint = new Proxy({},{get:()=>()=>silent})
const element = ()=>({classList:silent, style:{},dataset:{},focus:noop, getContext:()=>paint,addEventListener:noop})
const dom=new Map()
globalThis.document={
  createElement:element,
  getElementById(id){if(!dom.has(id))dom.set(id,element());return dom.get(id)}
}
globalThis.window={innerWidth:1280,innerHeight:720}
globalThis.requestAnimationFrame=noop
function launch(save) {
  const run=save.read().run
  const lost=save.read().lost
  const drop=lost?.zone===run.zone?lost:null
  const g=Object.create(Watch.prototype)
  const scene=new T.a4()
  const actor={
    outer:new T.G(),ring:{material:{}},activeRing:{},
    player:{has:()=>true,play:noop,clips:new Proxy({},{get:()=>({})})},
    playClip:noop,setLocomotion:noop,poseSegment:noop,triggerUpper:noop,setWeaponVisible:noop,
    emitTrail:noop,setNPR:noop,update:noop,gaitClipAndSpeed:()=>({clip:'st_run',speed:1})
  }
  const world={
    lamps:ARENA_INFO.lamps.map((l,idx)=>({...l,idx,lit:false,healCooldown:0})),
    columns:[],update:noop,setAct:noop,resetLamps:noop,
    setLampLit(i,value){this.lamps[i].lit=value}
  }
  const units=SILVER_ROSTER.map((profile,idx)=>({idx,profile,actor:idx===run.hero?actor:null}))
  Object.assign(g,{scene,world,save,run,soloIndex:run.hero,actors:[actor],units,sfx:silent,vfx:silent,npr:{},
    omen:new Omens(scene,run,drop),drop,enemies:[],pickups:[],keys:new Set(),_floatPool:[],renderer:silent,drawScene:noop,
    _updateHUD(){present(this)},_pollGamepad:noop,_lastT:0,time:0,shakeMag:0,camPos:new T.V(),camTarget:new T.V(),
    camera:new T.y(51,16/9,.08,260),toast:noop,addFloat:noop})
  g.start({charIdx:run.hero,allyCount:0})
  assert.ok(g.hero.onField && (g.hero.hp===g.hero.maxHp || run.route.length>0 || run.leg>0))
  assert.equal(g.units.filter(u=>u.onField).length,1)
  return g
}
const center={x:0,z:0}
function steer(g,to,sprint=false) {
  const d=gap(g.hero,to)
  if(d>.05)g.stick={x:(to.x-g.hero.x)/d,z:(to.z-g.hero.z)/d,len:1}
  if(sprint)g.keys.add('ShiftLeft')
}
function play(g,plan){
  const u=g.hero
  g.stick={x:0,z:0,len:0}
  g.keys.clear()
  if(g.waiting){
    const lamp=g.world.lamps[plan[g.waves]]
    if(gap(u,lamp)>2.3)steer(g,lamp,true)
    else g.interact()
    return
  }
  const enemy=g._nearestEnemy(u.x,u.z)
  if(!enemy){
    if(gap(u,center)>1)steer(g,center,true)
    return
  }
  const d=gap(u,enemy), hazard=g.omen.h, danger=nextThreat(g.enemies,u)
  if(d>3.5)steer(g,enemy,d>6)
  if(danger?.remaining<=.2&&u.parryCd<=0){
    g.tryParry(u)
  }else if(hazard&&g.omen.delay<.2&&inside(hazard,u)&&u.parryT<=0&&u.inv<g.omen.delay){
    g.tryDodge(u)
  }else if(u.parryT<=0&&u.lockMove<=0&&!u.atk&&u.dodgeT<=0){
    if(u.hp<u.maxHp*.53 && u.flasks>0)g.tryPotion(u)
    else if(d<4.25&&u.skillCd<=0&&(!danger||danger.remaining>1.05))g.trySkill(u)
    else if(d<4)g.tryHeavy(u)
  }
}
function route(zone,mode,{plan=[1,2],blood=false,leave=false,reload=false,hero=2,now=Date.UTC(2026,11,26,5),save=book()}={}){
  const data=save.read()
  startRun(data,{hero,zone,mode,depth:1},now)
  assert.equal(save.write(data),true)
  let g=launch(save)
  const offers=[],seen=new Set()
  let lordPhase=false
  for(let tick=0;tick<60*180&&!g.receipt;tick++){
    assert.equal(g.mode,'playing')
    play(g,plan)
    if(g.mode==='offering'){
      offers.push(g.offer)
      g.choose(leave?'leave':blood&&g.waves===0?'blood':'rest')
      if(leave)break
      const checkpoint=save.read().run
      assert.deepEqual(checkpoint.route,offers)
      assert.equal(checkpoint.hp,g.hero.hp)
      if(reload){
        const resumed=launch(save)
        assert.equal(resumed.hero.hp,g.hero.hp)
        assert.equal(resumed.waves,offers.length)
        assert.ok(offers.every(i=>resumed.world.lamps[i].lit))
        g=resumed
      }
    }
    g._loop(g._lastT+1000/60)
    for(const e of g.enemies)if(e.lordId!=null){
      if(e.awake)lordPhase=true
      if(e.move)seen.add(e.move.name)
    }
    assert.ok(Number.isFinite(g.hero.hp+g.hero.x+g.hero.z+g.camYaw))
  }
  const name=zones[zone].name+' '+modes[mode].name
  console.log(name, g.receipt?.outcome, +g.runTime.toFixed(2)+'s', g.stats.kills+' kills',
    g.stats.parries+' parries', 'hp '+Math.ceil(g.hero.hp), mode===2?'flame '+Math.ceil(g.flame):[...seen].join(' / '))
  assert.equal(g.receipt?.outcome,leave?'leave':'win',name+' '+g.failure)
  for(let n=0;n<90&&g.mode==='playing';n++)g._loop(g._lastT+1000/60)
  assert.equal(g.mode,leave?'lost':'won')
  assert.ok(document.getElementById('receipt').innerHTML.includes('+'+g.receipt.banked+' 余烬'))
  assert.ok(g.hero.hp>0)
  const end=save.read()
  assert.equal(end.run,null)
  assert.equal(end.ash-data.ash,g.receipt.banked)
  if(mode===0)assert.deepEqual(offers,leave?plan.slice(0,1):plan)
  if(!leave){
    assert.equal(end.zones[zone].times[mode*5]>0,true)
    assert.equal(end.wins[hero],data.wins[hero]+1)
    assert.ok(end.zones[zone].lore.includes(mode))
    if(mode===2)assert.ok(g.siege>=75 && g.flame>0 && g.stats.kills>0)
    else assert.ok(lordPhase&&seen.size>0)
    if(blood)assert.ok(g.run.risk)
  }
  return g.receipt
}
// Defeat is also a route. Take the first shade down with J J K, then go
// hands-off. The next playthrough must be able to walk back to that position.
function recovery(){
  const save=book()
  const open=()=>{
    const d=save.read()
    startRun(d,{hero:2,zone:0,mode:0,depth:1},Date.UTC(2026,11,26,5))
    assert.ok(save.write(d))
    return launch(save)
  }
  const g=open(),u=g.hero
  let pinned=false
  for(let n=0;n<60*65&&!g.receipt;n++){
    g.stick={x:0,z:0,len:0}
    const foe=g._nearestEnemy(u.x,u.z)
    if(foe&&!g.stats.kills){
      if(gap(foe,u)>2.85)steer(g,foe)
      else if(!u.atk)g.tryLight(u)
      else if(u.atk.stage===0)g.tryLight(u)
      else if(u.atk.stage===1&&g.link?.ready)g.tryHeavy(u)
    }
    g._loop(g._lastT+1000/60)
    if(u.atk?.pinned)pinned=true
  }
  assert.ok(pinned,'first two contacts unlock the aimed K follow-up')
  assert.equal(g.receipt?.outcome,'death')
  const before=save.read(),amount=before.lost?.amount
  assert.ok(amount>0 && amount===g.receipt.dropped)
  const back=open()
  for(let n=0;n<60*15 && !back.receipt;n++){
    if(back.nearby()?.type==='recover')break
    steer(back,back.drop,true)
    back._loop(back._lastT+1000/60)
  }
  assert.equal(back.nearby()?.type,'recover')
  back.interact()
  assert.equal(save.read().ash,before.ash+amount)
  assert.equal(save.read().lost,null)
  assert.equal(back.drop,null)
  back.interact()
  assert.equal(save.read().ash,before.ash+amount)
  console.log('Fold combo, death, return to the spot and single retrieval passed.')
}
function chain(){
  const save=book(),d=save.read()
  startChain(d,2,Date.UTC(2026,11,26,5))
  save.write(d)
  const order=[]
  let last=null
  for(let i=0;i<3;i++){
    const game=launch(save),r=game.run
    assert.equal(r.leg,i)
    order.push(r.zone)
    if(i>0){
      assert.equal(game.mode,'campfire')
      assert.equal(game.hero.hp,last.hp)
      assert.equal(game.hero.flasks,last.flasks)
      assert.equal(r.ash,last.ash)
      game.makeGift('blade')
      assert.equal(game.run.favor,i)
      assert.equal(game.run.ash,last.ash-8)
    }
    for(let j=0;j<60*180&&!game.receipt;j++){
      play(game,[])
      game._loop(game._lastT+1000/60)
    }
    const q=game.receipt
    assert.equal(q?.outcome,'win','leg '+i+' '+JSON.stringify(q))
    for(let n=0;n<90&&game.mode==='playing';n++)game._loop(game._lastT+1000/60)
    assert.equal(game.mode,'won')
    const record=save.read()
    last=game.run
    if(i<2){
      assert.equal(q.next,record.run.id)
      assert.equal(record.ash,0)
      assert.ok(record.run.waitingGift)
    }else{
      assert.equal(record.run,null)
      assert.equal(q.weekly,90)
      assert.equal(record.chainCount,1)
      assert.equal(q.banked,record.ash)
      assert.equal(record.ash,65+90+36-16)
      assert.equal(record.chainBest,game.run.time)
    }
  }
  assert.equal(new Set(order).size,3)
  console.log('Weekly hunt passed, levels 2–4, single life + preserved resources and two upgrades:',order)
}
// Force neither death nor contact. Use the actual attack marker to measure
// when one staggered target, rather than every enemy in the arc, takes the hit.
function finisher(){
  const save=book(),d=save.read()
  startRun(d,{zone:0,mode:1,hero:2,depth:1});save.write(d)
  const g=launch(save),u=g.hero
  g.waveActive=true
  const e=g.spawn('boss',0,u.z+1.98),other=g.spawn('knight',.2,u.z+2.22)
  const untouched=other.hp
  assert.equal(g.nearby(),null)
  g._damageEnemy(e,14,e.poise,u)
  assert.equal(g.nearby().type,'finish')
  const hp=e.hp
  g.interact()
  const marker=u.atk.hits[0]
  g._stepPlayer(u,marker-.001)
  assert.equal(e.hp,hp)
  g._stepPlayer(u,.002)
  assert.ok(e.hp<hp-180)
  assert.equal(other.hp,untouched)
  g._stepPlayer(u,u.atk.dur)
  assert.equal(g.nearby(),null)
  g._stepEnemy(e,2)
  assert.ok(!e.executed)
  console.log('Close-range finisher commits once at blade contact; neighbours unaffected.')
}
finisher()
const random=Math.random
try{
  let seed=701
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const save=book()
  for(let zone=0;zone<3;zone++){
    const r=route(zone,1,{save})
    assert.equal(r.weekly,zone===2?75:0)
  }
  for(let zone=0;zone<3;zone++){
    route(zone,0,{plan:[[1,2],[0,1],[2,0]][zone],reload:zone===1,blood:zone===2})
    route(zone,2)
  }
  route(0,0,{leave:true})
  recovery()
  chain()
  if(process.argv.includes('--extended')){
    // One nine-day cycle exercises every mode/zone pair and all seven modifiers.
    for(let i=0;i<9;i++){
      const now=Date.UTC(2026,11,26+i,5),c=clock(now)
      assert.equal(route(c.zone,c.mode,{now,hero:i%5}).daily,35)
    }
    for(let hero=0;hero<5;hero++)for(let zone=0;zone<3;zone++)route(zone,1,{hero})
  }
  console.log('All three realms and modes, offering choices, weekly rewards, checkpoint reload, blood oath and early return verified.')
}finally{Math.random=random}
