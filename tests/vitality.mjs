import assert from 'node:assert/strict'
import {breathAt,contactFor,beginContact,moveContact,endContact,advanceContact,contactBusy} from '../actors/vitality.js'
const curves=[]
for(let id=0;id<4;id++){
  const curve=[]
  for(let t=0;t<12;t+=1/120){
    const value=breathAt(t,id)
    assert.ok(Number.isFinite(value)&&value>=-1&&value<=1,`Hero ${id} bounded breath at ${t}`)
    curve.push(value)
  }
  assert.ok(Math.max(...curve)>.99&&Math.min(...curve)<-.99,`Hero ${id} completes a full breath`)
  curves.push(curve)
}
assert.notDeepEqual(curves[0].slice(0,120),curves[2].slice(0,120),'Companions do not share one breathing phase')
const root={userData:{}},contact=contactFor(root)
assert.equal(contactFor(root),contact,'One persistent interaction state per model')
const hit=(x=0,y=0)=>({region:'head',side:x/50,vertical:-y/50,x,y})
beginContact(contact,hit(),7)
const frozen={...contact}
advanceContact(contact,0)
assert.deepEqual(contact,frozen,'A paused frame does not consume interaction time')
advanceContact(contact,1/60)
assert.ok(contactBusy(contact)&&contact.press>0,'Touch begins a visible press response')
endContact(contact)
advanceContact(contact,1/60)
assert.ok(contact.poke>.9&&contact.taps===1,'A short tap produces a poke after release')
for(let i=0;i<600;i++)advanceContact(contact,1/60)
assert.equal(contactBusy(contact),false,'Tap response eventually settles completely')
beginContact(contact,hit(),8)
advanceContact(contact,.7)
assert.ok(contact.hold>.3,'A stationary hold builds a slower response')
endContact(contact)
assert.ok(contact.afterglow>=.5&&contact.poke<.9&&contact.holds===1,'A long hold leaves a soft afterglow instead of a sharp poke')
for(let i=0;i<600;i++)advanceContact(contact,1/60)
beginContact(contact,hit(),9)
for(let i=1;i<=8;i++){moveContact(contact,hit(i*6,Math.sin(i)*3),i*6,Math.sin(i)*3);advanceContact(contact,1/60)}
assert.ok(contact.pat>.5&&contact.travel>40,'A real drag across the head becomes a pat')
endContact(contact)
assert.ok(contact.afterglow===1&&contact.pats===1,'Patting leaves a readable expression afterglow')
for(let i=0;i<600;i++)advanceContact(contact,1/60)
beginContact(contact,hit(),10);endContact(contact,true)
assert.ok(contact.poke<.9,'Cancelled touch never becomes a tap')
advanceContact(contact,20)
assert.ok(Object.values(contact).every(value=>typeof value!=='number'||Number.isFinite(value)),'Large dt keeps every reaction finite')
console.log('All breathing, tap, hold, pat, cancel and settling checks passed.')
