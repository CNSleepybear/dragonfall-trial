// Verify the actual batch transforms, terrain triangles, route connectivity,
// and controller interactions without requiring WebGL or an external server.
import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import {buildWildland,ground,constrain,stream,camps,routes} from '../pilgrimage/wildland.js'
import {solids,arenas,sites,bridges,rng} from '../pilgrimage/land44-ground.js'

const random=rng(8817)
const close=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' != '+b)
const free=(x,z)=>{
  const p={x,z}
  assert.equal(constrain(p),p)
  close(p.x,x)
  close(p.z,z)
}
for(const [cx,cz,r,h] of arenas){
  for(let j=0;j<96;j++){
    const a=j*Math.PI/48,x=cx+r*Math.cos(a),z=cz+r*Math.sin(a)
    free(x,z)
    close(ground(x,z),h,.06)
  }
}
for(const [cx,cz] of sites){
  free(cx,cz)
  for(let j=0;j<32;j++)free(cx+3*Math.cos(j),cz+3*Math.sin(j))
}
for(const c of camps)free(c.x,c.z+(c.idx===0?5:3.4))
for(const x of bridges){
  const z=stream(x)
  assert.ok(ground(x,z)>.66)
  assert.ok(ground(x+7,stream(x+7))<.04)
}
for(const path of routes)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[a,b]=path[i],dist=Math.hypot(a-x,b-z)
  const count=Math.ceil(dist*4)
  let y=ground(x,z)
  for(let j=0;j<=count;j++){
    const u=x+(a-x)*j/count,v=z+(b-z)*j/count,h=ground(u,v)
    assert.ok(Math.abs(y-h)<.24,'abrupt step on '+[u,v])
    if(!camps.some(c=>Math.hypot(u-c.x,v-c.z)<1.5))free(u,v)
    y=h
  }
}
// Exact obstacle centres and map boundaries are especially easy to mishandle.
for(const c of solids){
  const p=constrain({x:c.x,z:c.z})
  assert.ok(Number.isFinite(p.x+p.z))
  assert.ok(Math.abs(p.x)<=102&&Math.abs(p.z)<=104)
}
for(let j=0;j<2400;j++){
  const p=constrain({x:224*random()-112,z:224*random()-112})
  assert.ok(Math.abs(p.x)<=102&&Math.abs(p.z)<=104)
  for(const c of solids)assert.ok((p.x-c.x)**2+(p.z-c.z)**2>=(c.r+.37)**2-.001)
}
const ctx=new Proxy({},{get:()=>()=>{}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new T.a4(),w=buildWildland(scene)
assert.equal(w.root.parent,scene)
assert.equal(w.ground,ground)
assert.equal(w.constrain,constrain)
const floors=w.root.children.filter(o=>o.name==='烬潮原 • 古道')
assert.equal(floors.length,9)
// The mineral scan is optional on memory-constrained clients. Without an
// image loader we should still have usable fallback maps and shared shadows.
await w.ready
function uniforms(material){
  const shader={uniforms:{},vertexShader:'',fragmentShader:''}
  material.onBeforeCompile(shader)
  return shader.uniforms
}
const roadSurface=uniforms(floors[0].material)
assert.ok(floors.every(o=>o.material===floors[0].material&&o.receiveShadow))
assert.ok(floors[0].material.isMeshStandardMaterial)
assert.ok(roadSurface.wildMineral.value.isDataTexture)
assert.equal(roadSurface.wildMineral.value.image.data.length,4)
assert.ok(roadSurface.wildShade.value.image.width>=768)
assert.equal(roadSurface.wildShade.value.flipY,false)
const reeds=w.root.children.filter(o=>o.name==='浮芒')
assert.equal(reeds.length,16)
const grass=uniforms(reeds[0].material)
assert.equal(grass.wildShade,roadSurface.wildShade)
assert.ok(reeds.every(o=>o.geometry.attributes.uv.count===o.geometry.attributes.position.count))
for(let i=0;i<1200;i++){
  const floor=floors[i%floors.length].geometry
  const t=Math.floor(random()*floor.index.count/3)*3
  const a=random(),b=(1-a)*random(),weights=[a,b,1-a-b]
  const point=new T.V()
  weights.forEach((weight,j)=>point.addScaledVector(
    new T.V().fromBufferAttribute(floor.attributes.position,floor.index.getX(t+j)),weight))
  close(point.y,ground(point.x,point.z),.001)
}
assert.equal(w.lamps.length,3)
for(const [i,l] of w.lamps.entries()){
  const {x,z}=camps[i]
  assert.deepEqual(l.group.position.toArray(),[x,ground(x,z),z])
  w.setLampLit(i,true)
  assert.ok(l.lit&&l.light.intensity>0)
  l.healCooldown=3
}
// Far geometry must stay outside of the playable square. The canopy and
// needles use alpha cutouts, so a missing atlas silently restores flat cards.
const range=w.root.getObjectByName('叠嶂')
const pines=w.root.getObjectByName('暮岚 • 松界')
const sphere=w.root.getObjectByName('天衡 • 蚀日仪')
const ridge=range.geometry.attributes.position
for(let j=0;j<ridge.count;j++){
  assert.ok(Math.max(Math.abs(ridge.getX(j)),Math.abs(ridge.getZ(j)))>=109.99)
}
assert.equal(range.material.uniforms.ore,roadSurface.wildMineral)
assert.ok(pines.material.alphaTest>0&&pines.material.map?.isCanvasTexture)
assert.equal(pines.geometry.attributes.uv.count,pines.geometry.attributes.position.count)
const sprays=w.root.children.filter(o=>o.isInstancedMesh&&o.material.alphaTest>0)
assert.ok(sprays.length>0&&sprays.every(o=>o.material.map?.isCanvasTexture))
const angle=sphere.rotation.z
const before=scene.fog.color.clone()
w.setAct(3)
w.update(1,{x:2,z:79})
assert.ok(!scene.fog.color.equals(before))
assert.notEqual(angle,sphere.rotation.z)
assert.ok(range.material.uniforms.dusk.value>0)
assert.deepEqual(grass.stepAt.value.toArray(),[2,ground(2,79),79])
assert.deepEqual(w.keyLight.target.position.toArray(),[2,ground(2,79),79])
w.resetLamps()
assert.ok(w.lamps.every(l=>!l.lit&&!l.light.intensity&&!l.healCooldown))
w.root.updateMatrixWorld(true)
let instances=0,draws=0,triangles=0
w.root.traverse(o=>{
  assert.ok(o.matrixWorld.elements.every(Number.isFinite))
  if(!o.isMesh&&!o.isPoints)return
  draws++
  if(o.isInstancedMesh){
    instances+=o.count
    assert.ok(o.instanceMatrix.array.every(Number.isFinite))
  }
  if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.count||1)
  assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
})
console.log(w.root.name,{draws,instances,triangles,solids:solids.length})
assert.ok(draws<80&&instances>5000&&triangles<380000)
