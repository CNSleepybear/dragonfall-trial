// An input-only journey at 60 Hz, starting with the same party and save as
// the title menu. No teleport, invulnerability, enemy or progression edits.
import assert from 'node:assert/strict'
import {i as start} from '../l-B6C_lui8DnNv.js'
import {c as create} from '../l-jxrfwNPrmWvy-v39.js'
import {departure} from '../vale/land.js'

const offering=process.argv.includes('--lanterns')
const detour=[
  [-133,-84],[-158,-84],[-168,-67],[-175,-58,'kite'],
  [-168,-67],[-158,-84],[-133,-84],[-144,-102],[-148,-115,10],
  [-128,-110],[-110,-108,9],[-107,-131,'reed']
]
const route=[
  [-121,-69],...(offering?detour:[[-104,-94],[-110,-108,9],[-107,-131,'reed']]),
  [-111,-108],[-150,-112],[-180,-100],[-201,-97,'maple'],
  [-190,-125],[-177,-138,8],[-171,-149],[-157,-155],[-157,-168,'spire']
]
let parries=0
const game=create({save:departure(start([2])),emit:e=>{if(e.type==='parry')parries++}})
const p=game.players[0],distance=other=>Math.hypot(p.x-other.x,p.z-other.z)
let frames=0
for(const [x,z,id] of route){
  for(let i=0;i<=2400;i++){
    assert.equal(game.status,'playing')
    assert.ok(i<2400,'Blocked en route to '+[x,z]+' from '+[p.x,p.z])
    let target={x,z}
    const enemies=game.enemies.filter(e=>e.hp>0&&distance(e)<10).sort((a,b)=>distance(a)-distance(b))
    const enemy=enemies[0]
    const input={}
    if(enemy&&(enemy.aggro||distance(enemy)<7)){
      target=enemy
      const incoming=enemies.find(e=>e.state==='windup'&&e.duration-e.age<.18)
      if(incoming)input.parry=true
      else if(p.reprisal>0&&p.sta>=29&&distance(enemy)<3.9)input.heavy=true
      else if(p.cd<=0&&distance(enemy)<4)input.skill=true
      else if(distance(enemy)<2.45&&p.sta>38)input.light=true
    }else if(distance(target)<1.5){
      if(!id||game.realm[id]||game.lamps[id]?.lit)break
      input.interact=true
    }else if(p.hp<90&&p.flasks>0)input.heal=true
    else input.sprint=true
    if(distance(target)>(target===enemy?1.6:.25)){
      input.x=(target.x-p.x)/distance(target)
      input.z=(target.z-p.z)/distance(target)
    }
    game.update(1/60,[input])
    frames++
  }
}
if(offering)assert.ok(game.realm.kite&&game.lamps[10].lit)
assert.ok(game.realm.spire&&game.realm.reed&&game.realm.maple)
assert.ok(parries>0)
console.log('Wind bells and pass cleared in '+frames+' frames with '+parries+' parries, HP '+p.hp+'.')
