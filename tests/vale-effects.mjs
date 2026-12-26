import assert from 'node:assert/strict'
import {G as Group} from '../l-BkoRo2O1y41P.js'
import {routes,sites,votive,lamps,destination} from '../vale/land.js'
import {guides,roadAhead} from '../vale/guidance.js'
import {chimes} from '../vale/chimes.js'
import {ford} from '../vale/ford.js'
import {lighting} from '../vale/atmosphere.js'

// Every junction leads to every selectable destination in a finite,
// monotonically decreasing number of steps, including the paper shrine.
for(const road of routes)for(const [x,z] of road)for(const target of [...sites,votive]){
  let head=roadAhead({x,z},target)
  let n=0
  assert.equal(head.off,0)
  while(head.next){
    assert.ok(head.next.d<=head.d+1e-7)
    assert.ok(++n<32)
    head=head.next
  }
  assert.deepEqual([head.x,head.z,head.d],[target.x,target.z,0])
}
const start={x:lamps[0][1],z:lamps[0][2]}
const fork={x:-121,z:-69}
const follow=target=>{
  let hop=roadAhead(fork,target)
  while(hop.next&&hop.x===fork.x&&hop.z===fork.z)hop=hop.next
  return hop
}
assert.ok(follow(sites[0]).x>fork.x)
assert.ok(follow(sites[1]).x<fork.x)
assert.equal(destination(start,{followKite:true,kite:true}),votive)
assert.equal(roadAhead(start,null),null)
const counts=[]
for(const rich of [false,true]){
  const scene=new Group(),clock={value:3},game={status:'playing',realm:{},enemies:[]}
  const ring=chimes(scene,clock,rich),view=guides(scene,clock,rich)
  const [ornament,guide]=scene.children
  ring(game.realm,start)
  assert.equal(ornament.visible,true)
  counts.push(ornament.geometry.index.count/3)
  assert.ok(counts.at(-1)<5000)
  assert.ok(Math.max(...ornament.geometry.index.array)<ornament.geometry.attributes.position.count)
  assert.ok(ornament.geometry.attributes.position.array.every(Number.isFinite))
  view(game,start)
  assert.ok(guide.visible&&guide.geometry.drawRange.count>0)
  const version=guide.geometry.attributes.position.version
  clock.value+=.01
  view(game,start)
  assert.equal(guide.geometry.attributes.position.version,version)
  game.enemies.push({...start,hp:1,aggro:true})
  clock.value+=.55
  view(game,start)
  assert.ok(!guide.visible,'suppress guidance in combat')
  game.enemies.length=0
  game.realm.maple=game.realm.reed=true
  ring(game.realm,start)
  assert.deepEqual(ornament.material.uniforms.bells.value,[1,1,1])
  clock.value+=1
  view(game,{x:-157,z:-159})
  assert.ok(!guide.visible,'never put a guide in the boss arena')
  game.realm.spire=true
  view(game,start)
  assert.ok(!guide.visible)
}
assert.ok(counts[1]>counts[0])
const scene=new Group()
scene.userData.vale={strength:{value:0},hill:{value:{}},district:{value:{set(...coords){this.coords=coords}}}}
const shift=lighting(scene)
for(const [i,p] of [sites[0],sites[1],votive,sites[2]].entries()){
  shift(1,p)
  assert.ok(scene.userData.vale.district.value.coords[i]>.95)
}
const clock={value:8},fx=ford(scene,clock,{})
const shader={uniforms:{},vertexShader:'',fragmentShader:''}
fx.water.material.onBeforeCompile(shader)
const a={x:-140,z:-110,hp:1,id:0},b={x:-150,z:-107,hp:1,id:1}
const tick=()=>fx.step({players:[a,b],time:clock.value})
tick()
clock.value+=.21
a.x+=1
b.z-=1
tick()
const tracks=shader.uniforms.tracks.value
assert.ok(tracks[2].z>.7&&tracks[6].z>.7)
assert.equal(tracks[2].x,1)
assert.equal(tracks[6].y,-1)
clock.value+=.21
a.z+=1
tick()
assert.equal(tracks[2].x,1,'the previous wake must not follow new turns')
clock.value=0
tick()
assert.ok(shader.uniforms.wakes.value.every(w=>w.z<=0))
console.log('Vale routes, quiet combat lanes, gate bells, district lighting and independent crossing wakes passed.',counts)
