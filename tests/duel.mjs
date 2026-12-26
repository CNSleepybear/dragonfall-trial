import assert from 'node:assert/strict'
import {i as start} from '../l-B6C_lui8DnNv.js'
import {c as create} from '../l-jxrfwNPrmWvy-v39.js'
import {G as Group} from '../l-BkoRo2O1y41P.js'
import {atPass,passTrial} from './vale-presets.mjs'
import {inGust,windMoves,guardedPass} from '../vale/duel.js'
import {windField,windBlades} from '../vale/wind.js'
import {sites} from '../vale/land.js'

const keeper=g=>g.enemies.find(e=>e.keeper==='spire')
const view={emit(){}}
const step=1/60,pi=Math.PI
const point=(b,a,r)=>({x:b.x+r*Math.sin(a),z:b.z+r*Math.cos(a)})
function trial(party=[2]){
  const events=[]
  const g=create({save:passTrial(start(party)),emit:e=>events.push(e.type)})
  atPass(g,view)
  return {g,p:g.players[0],b:keeper(g),events}
}

// Use the two different windups from the actual attack table.
for(const [kind,range,arc] of windMoves){
  if(kind!=='gust')continue
  for(const yaw of [-2.17,-.07,0,1.5,pi])for(let i=0;i<4;i++){
    const b={x:13,z:-84,yaw,attack:{range,arc}}
    const a=yaw+i*pi/2
    for(const r of [.3,1,range-.001]){
      assert.ok(inGust(b,point(b,a,r)))
      for(const s of [-1,1]){
        assert.ok(inGust(b,point(b,a+s*(arc/2-.001),r)))
        assert.ok(!inGust(b,point(b,a+s*(arc/2+.001),r)))
        assert.ok(!inGust(b,point(b,a+s*pi/4,r)))
      }
    }
    assert.ok(!inGust(b,point(b,a,range+.001)))
  }
}

// Isolate each reaction against the same locked swing. Follow the renderer
// as well as the simulation, including an attack across the approach slope.
for(const action of ['stand','parry','dodge','walk','outside','gap','slope','pair','break']){
  const {g,b,p,events}=trial(action==='pair'?[2,1]:[2])
  const root=new Group(),field=windField(),render=windBlades(root,field)
  if(action==='slope')b.z=-161
  Object.assign(b,{stage:2,wait:0,aggro:true,windStart:g.time,seq:action==='slope'?4:0})
  Object.assign(p,{...point(b,0,3),inv:0})
  if(g.players[1])Object.assign(g.players[1],{...point(b,pi/4,4),inv:0})
  g.update(step,[])
  assert.equal(b.attack.kind,'gust')
  if(action==='slope')assert.equal(b.duration,1.32)
  if(action==='break')b.poise=1
  if(action==='walk')p.x+=.1
  for(let i=0;i<26;i++)g.update(step,[])
  assert.ok(b.phase>.23)
  const yaw=b.yaw
  if(action==='walk')assert.ok(yaw>0)
  if(action==='outside')Object.assign(p,point(b,yaw,7.34))
  if(action==='gap')Object.assign(p,point(b,yaw+pi/4,1.24))
  if(action==='break')Object.assign(p,point(b,yaw,1.62))
  let golden=0
  for(let i=0;i<100&&b.state==='windup';i++){
    render(g)
    assert.equal(b.yaw,yaw)
    const origin=field.origin.value,hit=field.hit.value
    assert.equal(origin.x,b.x)
    assert.equal(origin.y,b.z)
    assert.equal(origin.z,Math.sin(yaw))
    assert.equal(origin.w,Math.cos(yaw))
    assert.equal(hit.x,b.attack.range)
    assert.equal(hit.y,Math.cos(b.attack.arc/2))
    assert.equal(hit.w,Number(b.duration-b.age<=.25))
    golden+=hit.w
    const input={}
    if(action==='walk'&&i<36)input.x=1
    if(action==='break'&&!i)input.light=true
    if(['parry','dodge'].includes(action)&&b.duration-b.age<.15)input[action]=true
    g.update(step,[input])
  }
  render(g)
  const interrupted=action==='parry'||action==='break'
  assert.equal(b.state,interrupted?'stun':'skill',action)
  assert.equal(root.children[0].visible,!interrupted)
  if(action!=='break')assert.ok(golden>=14&&golden<=16)
  if(action==='parry')assert.ok(p.reprisal>0&&events.includes('parry'))
  if(action==='dodge')assert.ok(p.slipped&&events.includes('slip'))
  const hurt=['stand','pair','slope'].includes(action)
  assert.equal(p.maxHp-p.hp,hurt?37:0,action)
  if(g.players[1])assert.equal(g.players[1].hp,g.players[1].maxHp)
  for(let i=0;i<32;i++)g.update(step,[])
  render(g)
  assert.ok(!root.children[0].visible&&!field.hit.value.x)
  assert.equal(p.maxHp-p.hp,hurt?37:0)
  g.restart()
  assert.equal(b.hp,b.maxHp)
  assert.equal(b.stage,1)
  assert.equal(b.seq,0)
  render(g)
  assert.equal(field.state.value.x,0)
}

// A parry that trips the phase threshold must still grant a riposte.
{
  const {g,p,b,events}=trial()
  Object.assign(p,{...point(b,0,2),inv:0})
  Object.assign(b,{hp:Math.floor(.54*b.maxHp)+1,wait:0,aggro:true})
  for(let i=0;i<100&&b.stage===1;i++){
    g.update(step,[{parry:b.state==='windup'&&b.duration-b.age<.17}])
  }
  assert.equal(b.stage,2)
  assert.ok(events.includes('phase')&&p.reprisal>0)
  assert.equal(b.state,'stun')
  assert.equal(b.seq,0)
  g.update(step,[{heavy:true}])
  for(let i=0;i<55;i++)g.update(step,[])
  assert.ok(events.includes('riposte'))
}

// From this point on use player inputs only. Beat both phases, ring the
// bell, and load the completed save. No changes to stats, positions or AI.
for(const party of [[0],[1],[2],[3],[0,2]]){
  const {g,b,events}=trial(party)
  assert.ok(guardedPass(g))
  assert.equal(b.maxHp,party.length===1?864:Math.round(864*1.6))
  assert.equal(b.maxPoise,party.length===1?142:Math.round(142*1.42))
  let frames=0,deflected=false
  for(;frames<2700&&!g.realm.spire;frames++){
    assert.equal(g.status,'playing')
    const target=b.hp>0?b:sites[2]
    const gust=b.attack?.kind==='gust'&&b.state==='windup'
    const inputs=g.players.map(p=>{
      const r=Math.hypot(target.x-p.x,target.z-p.z),input={}
      if(!b.hp)input.interact=true
      else if(b.state==='windup'&&b.duration-b.age<.17)input.parry=true
      else if(p.reprisal>0&&p.sta>=29&&r<3.7)input.heavy=true
      else if(b.state==='stun'&&b.duration-b.age>1.1&&p.sta>58&&r<2.45)input.light=true
      if(r>(b.hp>0?1.6:.5)){
        input.x=(target.x-p.x)/r
        input.z=(target.z-p.z)/r
      }
      return input
    })
    g.update(step,inputs)
    if(gust&&b.state==='stun'&&g.players.some(p=>p.reprisal>0))deflected=true
  }
  assert.equal(events.filter(type=>type==='phase').length,1)
  assert.ok(deflected&&g.realm.spire&&events.includes('chime'))
  const loaded=create({save:g.save()})
  assert.ok(loaded.realm.spire&&loaded.realm.maple&&loaded.realm.reed)
  assert.ok(!guardedPass(g)&&!guardedPass(loaded))
  assert.equal(keeper(loaded).hp,0)
  console.log('Party',party,'cleared in',frames,'frames. HP',g.players.map(p=>p.hp))
}
console.log('Windup, lock, slope, parry, dodge, stagger, phase, co-op and saves passed.')
