// No public runtime hooks. Exercise the shipping selector, camera and pad sampler.
import assert from 'node:assert/strict'
import {chooseFoe,lockView,frameLens,shortArc} from '../silver/framing.js'
import {SilverGame} from '../silver/game.js'
import {Watch} from '../pilgrimage/watch.js'
import * as T from '../l-BkoRo2O1y41P.js'
const u={x:0,z:0,speed:0}
const foe=(x,z)=>({x,z,hp:1,model:{height:2.2}})
const front=foe(0,-2.6),left=foe(-2,-4),right=foe(3,-6)
const g=Object.assign(Object.create(Watch.prototype),{
 units:[u],activeIdx:0,mode:'playing',autoLock:true,waveActive:true,camYaw:0,camPitch:.2,
 camDist:5,camPos:new T.V(),camTarget:new T.V(0,1.12,0),camera:new T.y(51,16/9,.08,260),
 enemies:[front,left,right,{...foe(.01,-1),eco:{engaged:false}},{...foe(.2,-1),hp:0}],
 world:{ground:()=>0,lamps:[],columns:[]}
})
assert.equal(chooseFoe(g),front)
g.lock=front
g.cycleTarget(1);assert.equal(g.lock,right)
g.cycleTarget(1);assert.equal(g.lock,left)
g.cycleTarget(-1);assert.equal(g.lock,right)
const stack={hero:u,lock:front,waveActive:true,enemies:[front,foe(0,-5),foe(0,-7)]}
for(const i of [1,2,0]){stack.lock=chooseFoe(stack,1);assert.equal(stack.lock,stack.enemies[i])}
right.hp=0;lockView(g,1/60);assert.equal(g.lock,front)
function project(e){return new T.V(e.x,1.12,e.z).project(g.camera)}
for(let n=0;n<120;n++)g._updateCamera(1/60)
const x=project(u).x,y=project(front).x
assert.ok(x<y-.08 && Math.abs(x)<.38 && Math.abs(y)<.38,JSON.stringify({x,y}))
g.lock=left;g.autoLock=false
for(let n=0;n<120;n++)g._updateCamera(1/60)
assert.ok(Math.abs(project(u).x)<.001)
assert.ok(Math.abs(shortArc(Math.PI*2-.1)+.1)<.001)
g.lock=foe(-.01,2)
g.autoLock=true;g.camYaw=-Math.PI+.03
for(let n=0;n<30;n++){
 const prev=g.camYaw
 g._updateCamera(1/60)
 assert.ok(Math.abs(prev-g.camYaw)<.007,'seam should take shortest arc')
}
assert.ok(Math.abs(shortArc(g.camYaw-Math.atan2(.01,-2)))<.001)
g._impact(.05,.12,left)
const effects=frameLens(g,u,.016)
assert.ok(effects.kick>0&&Math.abs(effects.roll)<.02)
frameLens(g,u,.4);assert.equal(g.hit46,null)
g.calmView=true;g._impact(.04,.1,left)
assert.equal(g.hit46,null)
const calls=[]
const pad={connected:true,buttons:Array.from({length:16},()=>({pressed:false,value:0})),axes:[0,0,0,0]}
const navigator=globalThis.navigator??(globalThis.navigator={})
const saved=navigator.getGamepads
navigator.getGamepads=()=>[pad]
const sample=()=>SilverGame.prototype._pollGamepad.call(g,1/60)
g._prevPad=[]
g.tryLight=()=>calls.push('J')
g.cycleTarget=d=>calls.push(d)
pad.buttons[2].pressed=true
sample();sample();pad.buttons[2].pressed=false;sample();pad.buttons[2].pressed=true;sample()
pad.axes[2]=1;sample();sample();pad.axes[2]=.2;sample();pad.axes[2]=-1;sample()
pad.buttons[14].pressed=true;sample();sample()
assert.deepEqual(calls,['J','J',1,-1,-1])
navigator.getGamepads=saved
console.log('Selection, inactive groups, adjacent targets, view separation, arc seam, recoil and gamepad edges passed.',{x,y})
