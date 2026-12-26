import assert from 'node:assert/strict'
import {
  normalizeForge, awardForge, forgeAction, statsFor, describeStats, linesFor,
  nodeState, refund, getSet, rollItem, wearers, FAMILIES, PROPERTIES, BAG_LIMIT
} from '../pilgrimage/forge.js'
const initial=normalizeForge()
assert.equal(initial.dust,4)
assert.equal(initial.bag.length,3)
assert.deepEqual(initial,normalizeForge(initial))
assert(Object.values(statsFor({},0)).every(v=>v===0))
for(const hero of [0,1,2,3,4]){
  const d={forge:normalizeForge()}
  const act=(action,id)=>forgeAction(d,hero,action,id).ok
  assert(!act('learn',1)) // Requires the root
  assert(act('learn',0))
  assert(!act('learn',0))
  assert(!act('learn',1)) // Needs two more
  assert.equal(d.forge.dust,2)
  d.forge.dust=100
  for(const n of [1,3,5,2])assert(act('learn',n))
  assert.equal(statsFor(d,hero).awaken,1)
  assert.equal(statsFor(d,(hero+1)%5).awaken,0)
  assert.match(nodeState(d.forge,hero,6),/另一奥义/)
  assert(!act('learn',4))
  assert.equal(refund(d.forge,hero),26)
  assert.deepEqual(normalizeForge(d.forge),d.forge)
  assert(act('reset'))
  assert.equal(d.forge.dust,102)
  assert(!act('reset'))
  for(const n of [0,2,4,6])assert(act('learn',n))
  assert.equal(statsFor(d,hero).awaken,0)
  assert.match(describeStats(statsFor(d,hero)),/−/)
}
assert.equal(rollItem('clue',0,0,0),null)
const counts=[0,0,0]
for(let seed=0;seed<5000;seed++){
  const cache=rollItem('cache',0,0,seed)
  counts[cache.tier]++
  const elite=rollItem('elite',seed%3,0,seed)
  const boss=rollItem('boss',seed%3,0,seed)
  assert.equal(elite.family,seed%3)
  assert(elite.tier>=1)
  assert.equal(boss.tier,2)
  for(const item of [cache,elite,boss]){
    assert.equal(Object.keys(item.bonus).length,item.tier+1)
    assert.deepEqual(normalizeForge({bag:[item]}).bag[0],item)
  }
}
assert(counts[0]>2200&&counts[0]<3050&&counts[1]>1650&&counts[1]<2350&&counts[2]>250&&counts[2]<560)
const d={forge:normalizeForge(),ash:91}
const a=(h,action,id)=>forgeAction(d,h,action,id).ok
assert.equal(awardForge(d,'clue',0,1,42),'锻砂 +3')
assert.equal(d.forge.dust,7)
assert.equal(d.forge.bag.length,3)
assert(a(0,'equip',1)&&a(3,'equip',1))
assert.deepEqual(wearers(d.forge,1),[0,3])
assert(a(0,'equip',1))
assert(!a(3,'salvage',1))
assert(a(3,'equip',1)&&a(3,'salvage',1))
assert.equal(d.forge.dust,9)
assert(!a(0,'salvage',1))
for(let i=0;i<60;i++)awardForge(d,'elite',i%3,0,i)
assert.equal(d.forge.bag.length,BAG_LIMIT)
const prior=JSON.stringify(d.forge.bag),dust=d.forge.dust
assert.match(awardForge(d,'boss',0,0,9),/行囊已满.*熔解/)
assert.equal(d.forge.dust,dust+12+8)
assert.equal(JSON.stringify(d.forge.bag),prior)
assert.equal(d.ash,91)
for(let family=0;family<3;family++){
  const items=[0,1,2].map(s=>d.forge.bag.find(i=>i.slot===s&&i.family===family))
  assert(items.every(Boolean))
  const f={forge:normalizeForge(d.forge)}
  for(const item of items){
    assert(forgeAction(f,0,'equip',item.id).ok)
    assert.equal(getSet(f.forge,0),item.slot===0?-1:family)
  }
  const stats=statsFor(f,0)
  for(const [key,,max] of PROPERTIES){
    const combined=items.reduce((sum,i)=>sum+(i.bonus[key]||0),FAMILIES[family].bonus[key]||0)
    assert.equal(stats[key],Math.min(max,Number(combined.toFixed(3))))
  }
  assert(linesFor(stats).length>0)
}
const malformed=normalizeForge({dust:-4,bag:[...initial.bag,...initial.bag,{slot:1,id:7,family:0,tier:0,bonus:{abc:99}},null],
  builds:[{slots:[3,2,1],nodes:[0,1,5,5,6,2,99,-4,'3']}]})
assert.deepEqual(malformed.builds[0],{slots:[0,2,0],nodes:[0,1,2]})
assert.equal(malformed.dust,0)
assert.deepEqual(malformed.bag,initial.bag)
const high={forge:normalizeForge({bag:[{...initial.bag[0],id:1e9}]})}
awardForge(high,'elite',0,0,8)
assert.equal(normalizeForge(high.forge).bag.length,2)
console.log('Forge progression, all builds, weighted rolls, set bonuses, inventory and recovery passed.',counts)
