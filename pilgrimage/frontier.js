// Persistent expedition data. The route and any unfinished nightwatch own
// separate death marks. Never roll an item before the claim has been validated.
import { awardForge } from './forge.js'
const uint=(n,max=1e7)=>Number.isSafeInteger(n)&&n>0?Math.min(n,max):0
const trios=a=>[...new Set(Array.isArray(a)?a.filter(n=>[0,1,2].includes(n)):[])]
export const seals=['枫','潮','雷']
const orders=[[1,0,2],[2,1,0],[0,2,1],[1,2,0],[0,1,2],[2,0,1]]
export const order=w=>orders[(w.cycle-1)%orders.length]
export const eligible=w=>w.clues.length===3&&w.slain.length===3
export const inscription=(w,i)=>['初刻','次刻','终刻'][order(w).indexOf(i)]+' · '+seals[i]
export function normalizeWild(raw){
  const w=raw||{},camps=trios([0,...trios(w.camps)]),b=w.drop
  const drop=b&&uint(b.amount)&&Number.isFinite(b.x)&&Math.abs(b.x)<=104&&Number.isFinite(b.z)&&Math.abs(b.z)<=106?
    {amount:uint(b.amount),x:b.x,z:b.z}:null
  const state={cycle:uint(w.cycle)||1,seed:uint(w.seed,0xffffffff),camps,rest:camps.includes(w.rest)?w.rest:0,
    clues:trios(w.clues),slain:trios(w.slain),caches:trios(w.caches),seen:trios(w.seen),
    carried:uint(w.carried),drop,deaths:uint(w.deaths),best:uint(w.best),time:uint(w.time),lastEcho:/^\d{4}-\d{2}-\d{2}$/.test(w.lastEcho)?w.lastEcho:'',echoes:uint(w.echoes),
    hunts:[0,1,2].map(i=>/^\d{4}-\d{2}-\d{2}$/.test(w.hunts?.[i])?w.hunts[i]:''),
    record:uint(w.record),mark:uint(w.mark,Number.MAX_SAFE_INTEGER)}
  state.gate=!!w.gate&&eligible(state)
  state.won=!!w.won&&state.gate
  return state
}
export function unlock(w,sequence){
  if(w.gate||!eligible(w)||!Array.isArray(sequence)||sequence.length!==3||!order(w).every((n,i)=>n===sequence[i]))return false
  return w.gate=true
}
export function claim(d,kind,id,hero){
  const w=d.wild
  if(kind==='boss'){
    if(id!==3||!w.gate||w.won)return ''
    w.won=true
    if(!w.best||w.time<w.best)w.best=Math.max(1,w.time)
  }else{
    const group=kind==='elite'?w.slain:kind==='cache'?w.caches:kind==='clue'?w.clues:null
    if(!group||![0,1,2].includes(id)||group.includes(id))return ''
    group.push(id)
  }
  return awardForge(d,kind,id,hero,(w.seed^Math.imul(0x7654331,w.cycle))>>>0)
}
export function rest(d,i){
  const w=d.wild
  if(![0,1,2].includes(i))return false
  if(!w.camps.includes(i))w.camps.push(i)
  w.rest=i;d.ash+=w.carried;w.carried=0
  return true
}
export function fall(w,u){
  w.drop=w.carried?{amount:w.carried,x:u.x,z:u.z}:null
  w.carried=0;w.deaths++
}
export function recover(w,u){
  if(!w.drop||Math.hypot(w.drop.x-u.x,w.drop.z-u.z)>3)return false
  w.carried+=w.drop.amount;w.drop=null;return true
}
export function nextCycle(d){
  const w=d.wild
  if(!w.won)return false
  rest(d,w.rest)
  d.wild=normalizeWild({cycle:w.cycle+1,seed:w.seed,best:w.best,hunts:w.hunts,mark:w.mark,lastEcho:w.lastEcho,echoes:w.echoes,record:w.record})
  return true
}

export function echoReward(d,day,hero,seconds){
  const w=d.wild
  if(!w.won||!Number.isFinite(seconds)||seconds<=0)return ''
  w.echoes++
  const ticks=Math.max(1,Math.round(seconds*100))
  if(!w.record||ticks<w.record)w.record=ticks
  if(w.lastEcho>=day)return '今日奖赏已领 · 最快 '+(w.record/100).toFixed(2)+' 秒'
  w.lastEcho=day
  return awardForge(d,'boss',3,hero,w.seed^w.echoes)
}

export function huntReward(d,day,hero,contract){
  const w=d.wild,id=contract?.id
  if(!w.slain.includes(id)||![0,1,2].includes(contract?.slot))return ''
  if(w.hunts[id]>=day)return '今日此地已领赏 · 明日可再指定部位'
  w.hunts[id]=day
  const seed=w.seed^Math.imul(Number(day.replaceAll('-','')),0x1f35ab)
  return awardForge(d,'elite',id,hero,seed,contract)
}
