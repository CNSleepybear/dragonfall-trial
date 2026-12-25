// node tests/lanterns.mjs
import assert from 'node:assert/strict'
import {i as team} from '../l-B6C_lui8DnNv.js'
import {c as game} from '../l-jxrfwNPrmWvy-v39.js'
import {votive,departure,sites,destination} from '../vale/land.js'
import {homecoming} from '../vale/oratory.js'

for(const party of [[1],[2,0]]){
  // Existing slots may only have ten booleans and no tracking state.
  const old=departure(team(party))
  old.lit.push(true,true)
  old.checkpoint=9
  let g=game({save:old})
  const reload=()=>g=game({save:JSON.parse(JSON.stringify(g.save()))})
  const first=()=>g.players[0]
  const actor=()=>g.players[g.players.length-1]
  const visit=({x,z})=>{
    // Keep the second traveller in tether range, outside the prompt.
    if(first()!==actor())Object.assign(first(),{x:x+3.3,z:z+1.6})
    Object.assign(actor(),{x,z:z+1.6})
  }
  const interact=()=>g.update(1/60,g.players.map(()=>({interact:true})))
  assert.equal(g.lamps[g.checkpoint].name,'白芒渡')
  assert.equal(g.lamps[votive.id].lit,false)
  assert.ok(!g.travel(votive.id))
  // Either party member can ask about the unlit shrine.
  visit(votive)
  g.update(1/60,[])
  assert.match(g.prompt,/纸鸢/)
  interact()
  assert.ok(!g.lamps[votive.id].lit)
  assert.ok(g.realm.followKite)
  g.followKite()
  assert.ok(!g.realm.followKite)
  g.followKite()
  reload()
  assert.equal(destination(first(),g.realm),sites[3])
  visit(sites[3])
  interact()
  assert.equal(g.dust,120)
  assert.equal(destination(actor(),g.realm),votive)
  reload()
  assert.equal(destination(first(),g.realm),votive)
  // The offering and camera animation fire once. Unlocking it must not
  // touch either bell flag, or award the kite pickup a second time.
  visit(votive)
  interact()
  assert.ok(g.lamps[votive.id].lit)
  assert.equal(g.checkpoint,votive.id)
  assert.ok(!g.realm.followKite&&!g.realm.maple&&!g.realm.reed)
  assert.equal(g.dust,120)
  const shot=homecoming()
  for(let i=0;i<121;i++)g.update(1/60,[])
  assert.equal(shot.frame(g,first(),false)?.mix,1)
  shot.cancel()
  for(let i=0;i<33;i++)g.update(1/60,[])
  assert.equal(shot.frame(g,first(),false),null)
  reload()
  assert.equal(g.checkpoint,votive.id)
  assert.ok(!g.homecoming)
  assert.ok(g.travel(7))
  assert.ok(g.travel(votive.id))
  assert.ok(g.rest())
  assert.equal(g.dust,120)
  g.followKite()
  assert.ok(!g.realm.followKite)
}
console.log('Kite tracking, old slots, co-op, camera interruption and return travel passed.')
