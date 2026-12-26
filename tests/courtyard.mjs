import assert from 'node:assert/strict'
import {buildCourtyard, followThrough} from '../dusk/courtyard.js'
import {G as Group,V as Vector} from '../l-BkoRo2O1y41P.js'
for(const quality of [true,false]){
  const sc=new Group(),surface=buildCourtyard(sc,quality,()=>0)
  const p={id:0,x:0,z:21,groundSpeed:7.7,yaw:Math.PI,state:'sprint',moveForward:1}
  const g={players:[p],realm:{active:false}}
  const camera=followThrough()
  assert.equal(sc.children.length,1)
  const mesh=sc.children[0]
  for(let i=0;i<240;i++){
    p.z-=.1;p.state=i<160?'sprint':'heavy';p.age=(i%80)/80
    if(i>=160){p.attack={hits:[.45]};p.groundSpeed=0}
    surface.frame(g,[],p,i/60)
    assert.ok(mesh.visible && mesh.geometry.drawRange.count>0)
    assert.ok(mesh.geometry.drawRange.count<=mesh.geometry.attributes.position.count)
    const aim=new Vector()
    const fov=camera.frame(p,1/60,aim,true)
    assert.ok(Math.abs(fov)<2 && aim.length()<.7)
    if(i===120)assert.ok(aim.z<-.5)
    const parked=new Vector()
    if(i===239)assert.equal(camera.frame(p,.02,parked,false),0)
    assert.equal(parked.length(),0)
  }
  for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
  surface.reset()
  assert.ok(!mesh.visible)
  g.realm.active=true
  surface.frame(g,[],p,0)
  assert.ok(!mesh.visible)
}
console.log('Courtyard draw bounds, visibility, camera framing and reset passed.')
