// node tests/vale.mjs
import assert from 'node:assert/strict'
import {i as start,k as constrain,n as sight,r as ground} from '../l-B6C_lui8DnNv.js'
import {c as create} from '../l-jxrfwNPrmWvy-v39.js'
import {departure,sites,routes,lamps} from '../vale/land.js'
import {G as Group} from '../l-BkoRo2O1y41P.js'
import {swordMotion} from '../actors/sword.js'

const tick=(g,input={})=>g.update(1/60,[input])
const use=g=>tick(g,{interact:true})
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const city=start([2])
const old=create({save:city})
assert.deepEqual(old.lamps.slice(4,7).map(l=>l.name),['望月津','九钟街','王庭上阶'])
assert.equal(old.enemies.find(e=>e.keeper==='ended').id,30)
const [traveller]=old.players
Object.assign(traveller,{x:0,z:-53.5})
for(const direction of [-1,1]){
  for(let i=0;i<694;i++)tick(old,{x:direction,sprint:true})
  assert.ok(Math.abs(traveller.x-(direction<0?-107:0))<3,traveller.x)
}
assert.ok(traveller.sta>60)
const journey=create({save:{...city,won:true,realm:{}}})
assert.ok(journey.openNorth())
assert.equal(journey.lamps.length,11)
assert.equal(journey.enemies.length,old.enemies.length)

// Sample the centre lines of both approaches, including the diagonal ford.
for(const road of routes)for(let i=1;i<road.length;i++){
  let last
  for(let j=0;j<=100;j++){
    const t=j/100
    const [x,z]=road[i-1].map((n,k)=>n+(road[i][k]-n)*t)
    const p={x,z}
    constrain(p,.34)
    assert.ok(dist(p,{x,z})<.02,'Path obstructed at '+x+','+z)
    const y=ground(x,z)
    if(last)assert.ok(Math.abs(y-last.y)<.76*dist(p,last)+.002,'Slope at '+x+','+z)
    if(last)assert.ok(sight(p,last,old.realm))
    last={x,z,y}
  }
}

for(const team of [[0],[1],[2],[3],[0,3]]){
  const entry=departure(start(team))
  let game=create({save:entry})
  const at=({x,z})=>game.players.forEach((p,i)=>Object.assign(p,{x:x+.92*i,z:z+1}))
  assert.ok(game.players.every(p=>dist(p,game.lamps[7])<3.1))
  assert.ok(game.travel(4))
  assert.ok(game.travel(7))
  for(const [i,[name,x,z]] of lamps.slice(0,3).entries()){
    at({x,z});use(game)
    assert.ok(game.lamps[7+i].lit,name)
    game=create({save:game.save()})
    assert.equal(game.checkpoint,7+i)
    assert.ok(game.players.every(p=>dist(p,{x,z})<3.1))
  }
  for(const site of [sites[2],sites[team[0]%2],sites[1-team[0]%2],sites[2],sites[3]]){
    at(site)
    const enemy=game.enemies.find(e=>e.keeper===site.id)
    if(enemy&&enemy.hp){
      use(game)
      assert.equal(game.realm[site.id],false)
      assert.ok(game.prompt.includes('击败'))
      enemy.hp=0 // Separately exercise actual hits below.
    }
    use(game)
    if(site.id==='spire'&&!game.realm.reed){
      assert.equal(game.realm.spire,false)
      assert.match(game.prompt,/需先/)
    }else assert.ok(game.realm[site.id])
    const dust=game.dust
    use(game)
    assert.equal(game.dust,dust)
  }
  assert.equal(game.dust,660)
  const saved=game.save()
  assert.ok(saved.vale)
  game=create({save:saved})
  assert.ok(sites.every(site=>game.realm[site.id]))
  assert.ok(game.rest())
  assert.ok(game.enemies.every(e=>!['maple','reed','spire'].includes(e.keeper)||!e.hp))
  assert.ok(game.travel(4))
  assert.ok(!game.realm.ended&&!game.realm.east&&!game.realm.west)
}

for(let hero=0;hero<4;hero++){
  for(const kind of ['light','heavy']){
    const save=departure(start([hero]))
    let hits=0
    const g=create({save,emit:e=>{if(e.type==='hit'&&e.actor.hero===hero)hits++}})
    const keeper=g.enemies.find(e=>e.keeper==='reed')
    Object.assign(g.players[0],{x:keeper.x,z:keeper.z+2,yaw:Math.PI})
    tick(g,{[kind]:true,lock:true})
    for(let i=0;i<60;i++)tick(g)
    assert.equal(hits,1)
    assert.ok(keeper.hp<keeper.maxHp)
  }
  const joints=Array.from({length:7},()=>new Group())
  const [hip,chest,head,upper,lower,off,elbow]=joints
  const apply=swordMotion(hero,hip,chest,head,[{upper,lower},{upper:off,lower:elbow}])
  for(const [state,combo=0,reverse=false] of [['light'],['light',1],['light',2],['heavy'],['heavy',0,true],['parry'],['hurt']]){
    let last
    for(let i=0;i<=120;i++){
      joints.forEach(j=>j.rotation.set(0,0,0))
      apply({state,combo,attack:{reverse},phase:i/120},.38)
      for(const [k,j] of joints.entries()){
        assert.ok(Math.abs(j.quaternion.length()-1)<1e-5)
        if(!i||i===120)assert.ok(j.quaternion.w>.9999)
        if(last)assert.ok(j.quaternion.angleTo(last[k])<.55,state+' joint '+k+' frame '+i)
      }
      last=joints.map(j=>j.quaternion.clone())
    }
  }
}
console.log('Vale routes, campaign, saves, co-op, combat and joint continuity passed.')
