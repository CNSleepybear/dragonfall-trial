// Deterministic calendar, progression, checkpoint and write-conflict tests.
// This file does not load an existing browser profile or touch campaign storage.
import assert from 'node:assert/strict'
import {KEY,zones,modes,relics,modifiers,clock,timeText,normalize,book,model,
  equip,startRun,checkpoint,reclaim,settle} from '../pilgrimage/chronicle.js'

const monday=Date.parse('2026-12-28T04:00:00.000+08:00'),DAY=86400000
const next=clock(monday),prior=clock(monday-1)
assert.equal(prior.day,'2026-12-27')
assert.equal(prior.countdown,1)
assert.equal(next.day,'2026-12-28')
assert.equal(next.countdown,86400)
assert.equal(prior.week+1,next.week)
assert.equal(clock(monday+7*DAY-1).week,next.week)
assert.equal(clock(monday+7*DAY).week,next.week+1)
assert.equal(clock(monday+4*DAY).day,'2027-01-01')
assert.equal(timeText(91.9),'1:31')
assert.equal(timeText(180.99),'3:00')
const cycle=Array.from({length:63},(_,i)=>clock(monday+i*DAY))
assert.equal(new Set(cycle.map(c=>[c.zone,c.mode,c.mod].join('/'))).size,63)
for(let i=0;i<63;i+=9) assert.equal(new Set(cycle.slice(i,i+9).map(c=>c.zone+'-'+c.mode)).size,9)
for(let i=0;i<63;i+=7) assert.equal(new Set(cycle.slice(i,i+7).map(c=>c.mod)).size,7)
assert.equal(modifiers.length,7)

function pick(zone,mode=0,depth=1,hero=2){return {zone,mode,depth,hero}}
const fresh=()=>normalize({pick:pick(0)})
const contract=c=>pick(c.zone,c.mode)
function win(d,p,at=monday,fields={}){
  const run=startRun(d,p,at)
  return settle(d,{...run,time:80,...fields},'win')
}
{
  const d=fresh()
  const run=startRun(d,contract(prior),monday-1)
  assert.equal(run.mod,prior.mod)
  assert.equal(model(d,d.pick,monday).daily.done,false)
  // An old save can finish on Monday. It must neither complete Monday's
  // card nor count towards the new week, even when both zone IDs coincide.
  const loaded=normalize(JSON.parse(JSON.stringify(d)))
  const receipt=settle(loaded,{...loaded.run,time:48,ash:8},'win')
  assert.equal(receipt.daily,35)
  assert.equal(loaded.lastDaily,prior.day)
  assert.equal(model(loaded,d.pick,monday).daily.done,false)
  assert.equal(model(loaded,d.pick,monday).weekly.wins,0)
  const mondayWin=win(loaded,contract(next),monday)
  assert.equal(mondayWin.daily,35)
  assert.equal(loaded.lastDaily,next.day)
  assert.ok(model(loaded,d.pick,monday).daily.done)
  assert.equal(win(loaded,contract(next),monday+1000).daily,0)
  assert.equal(win(loaded,contract(prior),monday-1).daily,0,'clock rollback cannot reopen a past daily')
  assert.deepEqual(loaded.weekZones,[next.zone])
  assert.equal(win(loaded,pick((next.zone+1)%3)).weekly,0)
  assert.equal(win(loaded,pick((next.zone+2)%3)).weekly,75)
  assert.equal(win(loaded,pick((next.zone+2)%3)).weekly,0)
  assert.equal(model(loaded,d.pick,monday+7*DAY).weekly.wins,0)
  assert.equal(win(loaded,pick(0),monday+7*DAY).weekly,0)
  assert.deepEqual(loaded.weekZones,[0])
}
{
  const d=fresh()
  const unlocked=pick((next.zone+1)%3,0,5)
  const r=startRun(d,unlocked,monday)
  assert.equal(r.mod,-1)
  assert.equal(r.depth,1)
  const result=settle(d,{...r,time:32.3,ash:7,risk:true},'win')
  assert.equal(result.banked,24+18+7)
  assert.equal(result.clear,42)
  assert.equal(result.record,true)
  assert.equal(result.depth,2)
  assert.equal(result.story,zones[r.zone].lore[0])
  assert.equal(d.ash,result.banked)
  assert.equal(settle(d,r,'win'),null)
  assert.equal(d.ash,result.banked)
  const slow=win(d,pick(r.zone),monday,{time:53})
  assert.equal(slow.story,'')
  assert.equal(slow.depth,0)
  assert.equal(slow.record,false)
  assert.equal(model(d,d.pick,monday).zones[r.zone].best,'0:32')
  assert.equal(win(d,pick(r.zone),monday,{time:29.45}).veteran,true)
  assert.equal(model(d,d.pick,monday).zones[r.zone].best,'0:29')
  assert.equal(d.wins[2],3)
  assert.deepEqual(d.wins,[0,0,3,0,0])
  for(let depth=2;depth<=5;depth++){
    const receipt=win(d,pick(r.zone,1,depth))
    assert.equal(receipt.clear,18+9*(depth-1))
    assert.equal(receipt.depth,depth===5?0:depth+1)
    assert.equal(receipt.veteran,false)
  }
  assert.equal(d.zones[r.zone].depth,5)
  assert.equal(d.zones[(r.zone+1)%3].depth,1)
  assert.ok(startRun(d,pick(r.zone),monday).veteran)
  assert.ok(!startRun(d,pick(r.zone,0,1,1),monday).veteran)
  assert.equal(win(d,pick(r.zone,2)).clear,30)
  assert.deepEqual(model(d,d.pick,monday).zones[r.zone].lore,zones[r.zone].lore)
}
{
  const d=fresh()
  let run=startRun(d,pick(0),monday)
  const first={...run,route:[1],time:12.37,ash:19,revived:true,hp:12.5,shield:20,flasks:1,risk:true,
    parries:2,dodges:1,kills:4}
  assert.equal(checkpoint(d,{...first,id:'stale'}),false)
  assert.equal(checkpoint(d,first),true)
  assert.equal(checkpoint(d,first),false)
  assert.equal(settle(d,run,'leave'),null)
  const loaded=normalize(JSON.parse(JSON.stringify(d)))
  assert.deepEqual(loaded.run,first)
  assert.match(model(loaded).resume.desc,/第 2 战/)
  const second={...first,route:[1,0],ash:31}
  assert.equal(checkpoint(loaded,second),true)
  assert.equal(checkpoint(loaded,first),false)
  assert.equal(settle(loaded,second,'bad'),null)
  const left=settle(loaded,second,'leave')
  assert.equal(left.banked,31)
  assert.equal(left.daily+left.weekly+left.clear,0)
  assert.equal(loaded.zones[0].clears,0)
  assert.equal(model(loaded).resume,null)
  run=startRun(loaded,pick(1),monday)
  const drop=settle(loaded,{...run,ash:28},'death',{x:9,z:6})
  assert.equal(drop.dropped,28)
  assert.equal(loaded.ash,31)
  assert.equal(loaded.run,null)
  assert.deepEqual(loaded.lost,{zone:1,amount:28,x:9,z:6})
  const away=startRun(loaded,pick(2),monday)
  assert.equal(reclaim(loaded,away.id,{x:9,z:6}),0)
  const retry=startRun(loaded,pick(1),monday)
  assert.equal(reclaim(loaded,run.id,{x:9,z:6}),0)
  assert.equal(reclaim(loaded,retry.id,{x:9,z:9.1}),0)
  assert.equal(reclaim(loaded,retry.id,{x:9,z:9}),28)
  assert.equal(reclaim(loaded,retry.id,{x:9,z:6}),0)
  assert.equal(loaded.ash,59)
  assert.equal(loaded.lost,null)
}
{
  const d=fresh()
  assert.equal(relics.length,9)
  assert.deepEqual(d.equipped,[1])
  equip(d,2)
  assert.deepEqual(d.owned,[0,1])
  d.ash=120
  equip(d,2)
  assert.deepEqual(d.equipped,[1,2])
  equip(d,3)
  assert.ok(d.owned.includes(3))
  assert.equal(d.ash,120-relics[2].cost-relics[3].cost)
  assert.deepEqual(d.equipped,[1,2])
  const r=startRun(d,pick(0),monday)
  equip(d,1);equip(d,3)
  assert.deepEqual(r.equipped,[1,2],'equipment is locked on the current run')
  assert.deepEqual(d.equipped,[2,3])
  assert.equal(d.ash,120-relics[2].cost-relics[3].cost)
  for(const c of cycle.slice(0,7)){
    const data=normalize({owned:[0,5],equipped:[0,5]})
    const start=startRun(data,contract(c),monday+(c.serial-next.serial)*DAY)
    assert.equal(start.flasks,3-Number(c.mod===0))
    assert.equal(start.shield,c.mod===3?35:0)
  }
}
{
  const d=fresh()
  for(let z=0;z<zones.length;z++)for(let m=0;m<modes.length;m++)for(let n=1;n<=5;n++){
    const t=120+100*z+10*m+n
    win(d,pick(z,m,n),monday,{time:t})
    assert.equal(model(d,d.pick,monday).zones[z].best,timeText(t))
  }
  assert.equal(d.zones.reduce((sum,z)=>sum+z.clears,0),45)
  assert.deepEqual(model(d).zones.map(z=>z.lore),zones.map(z=>z.lore))
}
{
  const d=normalize({pick:{hero:77,zone:-1,depth:6,mode:'NaN'},ash:-1,
    owned:[-1,0,0,1,3,7,7,9],equipped:[6,3,7,0],wins:[-2,Infinity],run:{id:'',day:'bad'}})
  assert.deepEqual(d.pick,pick(0,0,5,4))
  assert.equal(d.ash,0)
  assert.deepEqual(d.owned,[0,1,3,7])
  assert.deepEqual(d.equipped,[3,7])
  assert.equal(d.run,null)
  assert.equal(model(d).depth,1)
  assert.ok(d.wins.every(v=>v===0))
}
function memory(){
  const map=new Map()
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}
}
{
  const localStorage=memory(),sessionStorage=memory()
  globalThis.window={localStorage,sessionStorage}
  localStorage.setItem('campaign','unchanged')
  localStorage.setItem(KEY,'{truncated')
  const a=book(),b=book()
  assert.equal(a.volatile,false)
  assert.equal(a.read().ash,0)
  const d=a.read(),stale=b.read()
  d.ash=35
  assert.ok(a.write(d))
  assert.ok(!b.write(stale))
  assert.equal(b.read().ash,35)
  assert.equal(localStorage.getItem('campaign'),'unchanged')
  localStorage.setItem=()=>{throw Error('disk full')}
  d.ash=41
  assert.ok(a.write(d))
  assert.ok(a.volatile&&a.localOnly)
  assert.equal(a.read().ash,41)
  const temp=book()
  assert.ok(temp.volatile&&!temp.localOnly)
  const guest=temp.read()
  guest.ash=13
  assert.ok(temp.write(guest))
  assert.equal(book().read().ash,13)
  globalThis.window={get localStorage(){throw Error('denied')},get sessionStorage(){throw Error('denied')}}
  const volatile=book()
  const run=volatile.read()
  run.ash=21
  assert.ok(volatile.write(run))
  assert.equal(volatile.read().ash,21)
  assert.ok(volatile.volatile&&volatile.localOnly)
  delete globalThis.window
}
console.log('Night watch: Shanghai 04:00, Monday, 63 contracts, 45 records, lore, relics, receipts, checkpoint retry, retrieval and persistence passed.')
