// CPU-side tests for the transitions shared by the WebGL passes.
import assert from 'node:assert/strict'
import {C as Color,G as Group,h as Instances,M as Surface,t as Box} from '../l-BkoRo2O1y41P.js'
import {lighting} from '../vale/atmosphere.js'
import {pack} from '../vale/distance.js'

for(const rich of [false,true]){
  const scene=new Group()
  scene.environmentIntensity=1
  const key=Object.assign(new Group(),{isDirectionalLight:true,color:new Color(0xffffaa),intensity:3})
  const sky=Object.assign(new Group(),{isHemisphereLight:true,color:new Color(0xffffff),groundColor:new Color(0x222222),intensity:1})
  scene.add(key,sky)
  const rig=()=>[scene.environmentIntensity,key.color.getHex(),key.intensity,sky.color.getHex(),sky.groundColor.getHex(),sky.intensity]
  const before=rig()
  if(rich)scene.userData.vale={strength:{value:0},hill:{value:null}}
  const change=lighting(scene,rich)
  change(0)
  assert.equal(scene.userData.vale?.hill.value??null,null)
  change(.5)
  const mid=rig()
  change(1)
  assert.notDeepEqual(before,rig())
  assert.equal(mid[2],(before[2]+key.intensity)/2)
  if(rich){
    const {hill,strength}=scene.userData.vale
    const tex=hill.value
    assert.equal(strength.value,1)
    const damp=(x,z)=>tex.image.data[4*(Math.floor((z+208)/.875)*256+Math.floor((x+252)/.875))+2]
    assert.ok(damp(-150,-112)>damp(-180,-150))
    change(.3)
    assert.equal(hill.value,tex)
    tex.dispose()
  }
  change(0)
  assert.deepEqual(rig(),before)

  // The camera looks down -Z. Keep nearby casters behind us. Reject
  // distant objects behind the camera or outside the reach of the pass.
  const group=new Group(),geometry=new Box()
  geometry.setAttribute('color',geometry.attributes.position.clone())
  const main=new Instances(geometry,new Surface(),4)
  group.add(main)
  const view=new Group().matrix
  const records=[5,-30,31,-150].map(z=>({x:0,z,reach:80,matrix:view.clone().makeTranslation(0,0,z),color:new Color()}))
  const cull=pack(group,'Shaft',main,records,rich)
  const far=group.children[1]
  cull(0,0,view,1)
  assert.equal(main.count,1)
  assert.equal(far.count,1)
  cull(0,0,view.clone().makeRotationY(Math.PI),1)
  assert.equal(far.count,1)
  const matrix=view.clone()
  far.getMatrixAt(0,matrix)
  assert.equal(matrix.elements[14],31)
  cull(200,200,view,1)
  assert.ok(!main.visible&&!far.visible)
}
console.log('Vale lighting, mist field, return to city and instance culling passed.')
