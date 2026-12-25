import assert from 'node:assert/strict'
import {polish} from '../actors/model-v32.js'
import {sculpt,blinkAt,glanceAt} from '../actors/expression.js'

const scales=[.995,1.011,1.027,1.067]
for(let id=0;id<4;id++){
  const side=18,vertices=(side+1)*(side+1),positions=new Float32Array(vertices*3),normals=new Int8Array(vertices*3),fibers=new Uint8Array(vertices*4),indices=[]
  for(let y=0;y<=side;y++)for(let x=0;x<=side;x++){
    const i=y*(side+1)+x,px=(x/side-.5)*.24,py=1.28+y/side*.37,pz=.045+.024*Math.cos(px*19)*Math.sin(py*11)
    positions.set([px,py,pz],i*3);normals[i*3+2]=127
    if(id===2&&py>1.45){fibers[i*4+2]=220;fibers[i*4+3]=0}else fibers[i*4+3]=255
    if(x<side&&y<side){const a=i,b=i+1,c=i+side+1,d=c+1;indices.push(a,c,b,b,c,d)}
  }
  const geometry={
    attributes:{position:{array:positions,count:vertices},normal:{array:normals},fiber:{array:fibers},skinWeight:{}},
    index:{array:new Uint32Array(indices)},userData:{},setAttribute(name,value){this.attributes[name]=value}
  }
  const original=positions.slice()
  polish(geometry,id,scales[id],[],[])
  const invalid=positions.findIndex(value=>!Number.isFinite(value))
  if(invalid>=0)console.log('Invalid sculpt component',invalid,'before',original[invalid],'after',positions[invalid])
  assert.equal(invalid,-1,`Hero ${id} finite sculpt; invalid component ${invalid}`)
  let max=0
  for(let i=0;i<positions.length;i++)max=Math.max(max,Math.abs(positions[i]-original[i]))
  assert.ok(max<.035,`Hero ${id} bounded sculpt: ${max}`)
  assert.deepEqual(Array.from(geometry.attributes.dfRest.array),Array.from(original),'Stable bind coordinates')
  console.log(`Hero ${id}: facial sculpt finite, max vertex change ${(max*1000).toFixed(2)} mm`)
}
{
  const positions=new Float32Array([.17,1.5,-.05]),fibers=new Uint8Array([0,0,240,0])
  const geometry={attributes:{position:{array:positions,count:1},normal:{array:new Int8Array([0,0,127])},fiber:{array:fibers},skinWeight:{}},index:{array:new Uint32Array()},userData:{},setAttribute(name,value){this.attributes[name]=value}}
  polish(geometry,2,1.027,[],[])
  assert.ok(Math.hypot(positions[0]-.17,positions[1]-1.5,positions[2]+.05)>.001,'Hair silhouette is exercised')
}
for(const point of [[0,1469,76],[-38,1455,60],[32,1525,48],[4,1494,81]]){
  const [x,y,z]=point,out=sculpt(x,y,z,x,y,z)
  assert.ok(out.every(Number.isFinite))
  const distance=Math.hypot(...out.map((value,index)=>value-point[index]))
  assert.ok(distance<15,`Bounded Jinyu local deformation: ${distance}`)
}
const blinkStarts=[1.4,6.2,9.3,14.5,18.6,22.5]
for(const start of blinkStarts){
  assert.equal(blinkAt(start-.02),0,'Blink stays closed before its scheduled start')
  assert.ok(Math.abs(blinkAt(start+.04)-.5)<1e-9,'80 ms eased eyelid close')
  assert.equal(blinkAt(start+.09),1,'35 ms fully closed hold')
  assert.equal(blinkAt(start+.29),0,'175 ms eyelid opening finishes')
}
assert.equal(blinkAt(14.95),1,'Occasional paired blink remains readable')
assert.ok(new Set(blinkStarts.slice(1).map((value,index)=>Number((value-blinkStarts[index]).toFixed(2)))).size>1,'Blink intervals are not a fixed loop')
for(let t=0;t<60;t+=1/240){
  const blink=blinkAt(t),look=glanceAt(t)
  assert.ok(Number.isFinite(blink)&&blink>=0&&blink<=1,`Bounded blink at ${t}`)
  assert.ok(Number.isFinite(look)&&look>=-.45&&look<=.37,`Bounded glance at ${t}`)
}
assert.equal(glanceAt(4.4),glanceAt(4.8),'Glance holds long enough to read as focus')
assert.equal(glanceAt(6),0,'Glance returns to centre')
function facePoint(id,x,y,z){
  const scale=scales[id],positions=new Float32Array([x*scale/1000,y*scale/1000,z*scale/1000])
  const geometry={attributes:{position:{array:positions,count:1},normal:{array:new Int8Array([0,0,127])},fiber:{array:new Uint8Array([0,0,0,255])},skinWeight:{}},index:{array:new Uint32Array()},userData:{},setAttribute(name,value){this.attributes[name]=value}}
  polish(geometry,id,scale,[],[])
  return Array.from(positions,value=>value*1000/scale)
}
const jawProfiles=[
  {chin:1443,lip:1468,nose:1489,depth:87,widths:[25,52]},
  {chin:1429,lip:1459,nose:1479,depth:70,widths:[27,54]},
  {chin:1439,lip:1469,nose:1491,depth:74,widths:[28,55]},
  {chin:1445,lip:1477,nose:1496,depth:98,widths:[34,60]}
]
function targetWidth(P,y){
  const t=Math.max(0,Math.min(1,(y-P.chin)/(P.nose+5-P.chin))),linear=t*t*(3-2*t),f=.32*linear+.68*Math.sqrt(linear*(2-linear))
  return P.widths[0]+(P.widths[1]-P.widths[0])*f
}
for(let id=0;id<4;id++){
  const P=jawProfiles[id],centre=facePoint(id,0,P.chin+6,P.depth),corner=facePoint(id,36,P.chin+6,P.depth)
  for(const [x,y] of [[42,P.chin+6],[62,P.lip-8]]){
    const point=facePoint(id,x,y,P.depth),target=targetWidth(P,y),limit=x>target?x-.86*30*(1-Math.exp(-(x-target)/30))+1.5:x+1.5
    assert.ok(Math.abs(point[0])<=limit,`Hero ${id} obeys target V silhouette at ${y}: ${point[0]} > ${limit}`)
  }
  assert.ok(corner[1]-centre[1]>3.5,`Hero ${id} chin has a curved bottom rather than a flat cut`)
}
console.log('All facial sculpt, bind-space, chin contour, blink and gaze checks passed.')
