// Run from the public build directory with node tests/reflections.mjs.
// Inspect the five shipped GLBs directly; no DOM, texture decode or GPU needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../l-BkoRo2O1y41P.js'
import {mirrorPlane,soleContact,reflectionGeometry,prepareReflections} from '../silver/reflections.js'

const v=new T.v(),plane=(x,y,z)=>v.dot(new T.v(x,y,z,1))
mirrorPlane(v,-13,24)
assert.equal(plane(-13,0,24),0)
mirrorPlane(v,0,0,()=>-.2)
assert.equal(plane(0,.034,0),0)
const slope=(x,z)=>.5+.24*x-.103*z
mirrorPlane(v,3,1,slope)
for(const [x,z] of [[3,1],[0,0],[1,4]])assert.ok(Math.abs(plane(x,slope(x,z),z))<1e-6)

const mesh={getVertexPosition:(i,p)=>p.set(i*.1,i*.2,0),matrixWorld:new T.f().makeTranslation(2,0,4)}
const sole=[{mesh,i:0},{mesh,i:1}]
soleContact(v,sole)
assert.ok(v.x>2&&v.x<2.02&&v.y===4&&v.z===1)
mesh.matrixWorld.makeTranslation(2,.09,4)
soleContact(v,sole)
assert.ok(v.z>0&&v.z<1&&v.w>.16)
mesh.matrixWorld.makeTranslation(2,.28,4)
assert.equal(soleContact(v,sole).z,0)
assert.equal(soleContact(v,[]).z,0)

function loadGirl(id){
  const bytes=readFileSync(new URL('../assets/silver-girls/girl'+id+'.glb',import.meta.url))
  const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+size))
  const m=doc.meshes[0].primitives[0],g=new T.B()
  function read(i){
    const a=doc.accessors[i],view=doc.bufferViews[a.bufferView]
    const Typed=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
    const tuple=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type]
    const offset=bytes.byteOffset+28+size+(view.byteOffset||0)+(a.byteOffset||0)
    return new T.b(new Typed(bytes.buffer,offset,a.count*tuple),tuple)
  }
  for(const [attr,semantic] of Object.entries({position:'POSITION',uv:'TEXCOORD_0',skinIndex:'JOINTS_0',skinWeight:'WEIGHTS_0'}))
    g.setAttribute(attr,read(m.attributes[semantic]))
  g.setIndex(read(m.indices))
  return g
}
const faces=[]
for(let id=1;id<=5;id++){
  const source=loadGirl(id),g=reflectionGeometry(source)
  const n=g.attributes.position.count
  assert.ok(g.index.count>900&&g.index.count<source.index.count*.15)
  for(const a of Object.values(g.attributes))assert.equal(a.count,n)
  for(const i of g.index.array)assert.ok(i<n)
  for(let i=0;i<n;i++){
    const a=g.attributes.skinWeight
    assert.ok(Math.abs(1-a.getX(i)-a.getY(i)-a.getZ(i)-a.getW(i))<.01)
  }
  faces.push(g.index.count/3)
}

// The light preset has no offscreen work. High draws the local actor and one
// lord only. The main renderer's previous target, clear colour and alpha survive.
for(const high of [false,true]){
  const root=new T.G(),floor=new T.c(new T.t(),new T.M())
  floor.name='pilgrimage-floor';root.add(floor)
  floor.material.onBeforeCompile=s=>{s.uniforms.atlas={value:true}}
  const group=new T.G()
  group.add(new T.c(new T.t(),new T.M()))
  const skin=new T.N(loadGirl(4),new T.M())
  skin.material.map={}
  skin.skeleton={}
  const actor={outer:new T.G(),motion:{soles:[sole,[]]},res:{skinnedMeshes:[skin]},weaponInfo:{group}}
  const enemies=[2,3,24].map(x=>({kind:'boss',hp:4,x,z:0,model:{group,shadow:{visible:true}}}))
  const game={hero:{actor,yaw:.5},world:{root},enemies}
  let target='main',alpha=.5,color=new T.C(0xfefefe),calls=0,disposed=false
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>target=t,
    getClearAlpha:()=>alpha,getClearColor:c=>c.copy(color),setClearColor:(c,a)=>{color.set(c);alpha=a},
    render(stage){
      calls++
      assert.ok(target.width<=680&&target.height<=430&&target!== 'main')
      target.addEventListener('dispose',()=>{disposed=true})
      assert.equal(stage.children.length,3)
      const proxy=stage.children.find(m=>m.isSkinnedMesh)
      assert.equal(proxy.skeleton,skin.skeleton)
      assert.equal(proxy.matrixWorld,skin.matrixWorld)
      assert.notEqual(proxy.geometry,skin.geometry)
      assert.equal(stage.matrixWorldAutoUpdate,false)
    }
  }
  const draw=prepareReflections(renderer,game,high)
  draw(new T.am(-1,1,1,-1,.1,40),3840,2160)
  assert.equal(calls,high?1:0)
  assert.equal(alpha,.5);assert.equal(target,'main');assert.equal(color.getHex(),0xfefefe)
  assert.deepEqual(enemies.map(e=>e.model.shadow.visible),[false,true,true])
  const shader={uniforms:{},fragmentShader:'#include <opaque_fragment>'}
  floor.material.onBeforeCompile(shader)
  assert.ok(shader.uniforms.atlas.value&&shader.fragmentShader.includes('grounded46(wp45.xz)'))
  assert.equal(!!shader.uniforms.echo46,high)
  assert.equal(shader.fragmentShader.includes('mirror46(outgoingLight'),high)
  floor.material.dispose()
  assert.equal(disposed,high)
}
console.log('Surface planes, support soles, fallback and three reflection draws passed. Proxy triangles:',faces)
