// No renderer required. Exercise real Three geometry, lights and game-facing
// shrine state with a no-op Canvas2D context for the generated floor texture.
import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import { ARENA_INFO } from '../silver/roster.js'
import { buildRealm } from '../pilgrimage/realms.js'
const noop=()=>{}
const ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const names=new Set()
for(let id=0;id<3;id++){
  const scene=new T.a4(),world=buildRealm(scene,id)
  const {root,lamps}=world
  assert.equal(root.parent,scene)
  names.add(root.name)
  const floor=root.getObjectByName('pilgrimage-floor')
  assert.equal(floor.position.y,0)
  assert.ok(floor.geometry.parameters.radius>ARENA_INFO.softRadius)
  assert.equal(floor.rotation.x,-Math.PI/2)
  assert.equal(lamps.length,3)
  for(const [i,l] of lamps.entries()){
    const {x,z}=ARENA_INFO.lamps[i]
    assert.deepEqual([l.idx,l.x,l.z],[i,x,z])
    assert.deepEqual(l.group.position.toArray(),[x,0,z])
    l.healCooldown=12
    assert.equal(l.lit,false)
    world.setLampLit(i,true)
    assert.ok(l.lit&&l.light.intensity>0&&l.coreMat.color.getHex()===l.color)
  }
  const before=scene.fog.color.clone()
  world.setAct(3);world.update(1,{x:5,z:-10})
  assert.ok(!scene.fog.color.equals(before))
  assert.deepEqual(world.keyLight.target.position.toArray(),[5,0,-10])
  const angle=lamps[1].r2.rotation.y
  world.update(0)
  assert.equal(angle,lamps[1].r2.rotation.y)
  world.resetLamps()
  world.update(1/60)
  assert.ok(lamps.every(l=>!l.lit&&l.healCooldown===0&&l.light.intensity===0))
  root.updateMatrixWorld(true)
  let instances=0,draws=0,triangles=0
  root.traverse(o=>{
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
  console.log(root.name,{draws,instances,triangles})
  assert.ok(draws<70&&instances>350&&triangles<215000)
}
assert.equal(names.size,3)
assert.throws(()=>buildRealm(new T.a4(),-1),RangeError)
