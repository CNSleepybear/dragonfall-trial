// Local, offline by design. All times advance at Shanghai 04:00. Never modify the campaign save.
import { SILVER_ROSTER } from '../silver/roster.js'
import { normalizeForge, statsFor, PROPERTIES } from './forge.js'
import { normalizeWild } from './frontier.js'
export const KEY = 'dragonfall.nightwatch.v1'
const DAY = 86400000, OFFSET = 4 * 3600000
export const zones = [
  {name:'霜钟渡', desc:'冰河已封。远岸的钟还在替失踪的渡客点名。', boss:'渡守 · 寒舟',tip:'霜钟连震三次，退到圆外或用弹反截断余音。',contract:'冰裂',condition:'冰纹沿脚下展开。横移，或按 X 跳过震波。',
   lore:['渡票只印着去程。最下方有一行小字，写着「若听见三响，请替我应声」。','寒舟身上有一百零七枚铜钱。每逢风雪，他就把它们一枚枚摆上空船座位。','你守到第三声钟响。水下浮出第一百零八枚铜钱，背面刻着你的名字。']},
  {name:'焚樱社',desc:'火没有烧毁这座神社。它只在有人说谎时开花。',boss:'灰巫 · 绯枝',tip:'合扇三击，向侧面躲，再回正中，最后再移向侧面。',contract:'落火',condition:'红莲在你脚下延迟引爆。把追兵引进花心。',
   lore:['每块祈愿牌上都写着同一句话。「请不要让她想起来。」','绯枝醒来时，树下只有一把沾了灰的梳子。她的手指认得每一颗缺齿。','最后一片樱花落在灯沿。花瓣背面，是那天她亲手签下的遗忘契。']},
  {name:'沉星宫',desc:'当所有星辰坠海，司夜者将天空藏在一座倒悬的宫殿。',boss:'蚀星君 · 曜沉',tip:'五星旋转两次，每轮落下后移到上一轮光痕中。',contract:'逆潮',condition:'潮汐只击中环带。向内贴近星核，或退至外缘。',
   lore:['宫里的星图缺了三颗星。你用指尖连起缺口，河渡、神社和宫殿亮了起来。','曜沉从未吞下太阳。他把最后一点光借给了三个苦等天明的人。','灯火穿透海面。三处不同的夜，在你的影子里合成了同一轮黎明。']}
]
export const modes = [
  {name:'巡礼',desc:'三场连战。清场后选择遗灯，带着赐福继续，或收好余烬撤离。'},
  {name:'问剑',desc:'直面当地首领。独行一命，识破二阶段变招，争取更快击破。'},
  {name:'守灯',desc:'守住中央灯火 75 秒。击杀侵入金圈的敌人，弹反可修复灯芯。'}
]
export const blessings=['闪避减冷却','弹反得盾','破韧回血']
export const relics = [
  ['琉璃心','药瓶多一口，生命上限减少 8。',0],
  ['纸鹤','完美闪避恢复 15 耐力，战技冷却减少 2 秒。',0],
  ['鸣铁','弹反积蓄剑气，下一次重击伤害提高 55%。',38],
  ['返魂结','每局首次致命伤改为保留 1 点生命，获得 2 秒无敌。',60],
  ['逆鳞','生命低于一半时，造成的伤害提高 32%。',48],
  ['熄灯芯','开局少一瓶药，重击破韧提高 55%。',42],
  ['薄月','轻击第三段命中恢复 12 生命，每次挥剑仅生效一次。',50],
  ['断流','生命上限减少 15，战技冷却流速提高 45%。',56],
  ['渡钱','击杀获得更多余烬，承受伤害增加 12%。',35]
].map(([name,desc,cost])=>({name,desc,cost}))
export const modifiers=[
  ['长明','药瓶少一口，每次成功弹反回复 12 生命。'],
  ['碎甲','敌我伤害同时提高 18%。'],
  ['回雪','完美闪避后立刻重置战技冷却。'],
  ['月蚀','场地危险更频繁，开始时获得 35 点护盾。'],
  ['沉锋','敌人韧性提高 20%，轻击破韧提高 65%。'],
  ['逐火','击杀回复 12 生命，首领战改为每次破韧回复。'],
  ['孤星','战技冷却更长，反击突刺伤害提高 60%。']
]
export function clock(now = Date.now()) {
  const t = now + OFFSET, serial = Math.floor(t / DAY)
  const day = new Date(serial*DAY).toISOString().slice(0,10)
  const week = Math.floor((serial+3)/7)
  const zone=serial%3,mode=(serial+Math.floor(serial/3))%3,mod=serial%modifiers.length
  return {day,week,serial,zone,mode,mod,countdown:Math.ceil(((serial+1)*DAY-t)/1000)}
}
export const timeText = s => Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const num = (n,top=1e8,low=0) => Number.isFinite(n)?Math.max(low,Math.min(top,n)):low
const int = (n,top,low) => Math.floor(num(n,top,low))
const ids = (a,max) => [...new Set((Array.isArray(a)?a:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<=max))]
const validDate = key => /^\d{4}-\d{2}-\d{2}$/.test(key)
function selection(p={}) {
  return {hero:int(p.hero,4),zone:int(p.zone,2),mode:int(p.mode,2),depth:int(p.depth,5,1)}
}
function restore(r) {
  if(!r||typeof r.id!=='string'||!/^[a-z0-9-]{5,60}$/.test(r.id)||!validDate(r.day))return null
  const route=r.mode===0?ids(r.route,2).slice(0,2):[]
  return {...selection(r),leg:int(r.leg,2,-1),favor:int(r.favor,2),waitingGift:!!r.waitingGift,id:r.id,day:r.day,week:int(r.week),mod:int(r.mod,6,-1),
    kit:{...Object.fromEntries(PROPERTIES.map(([key,,cap])=>[key,Number.isFinite(r.kit?.[key])?num(r.kit[key],cap,['hp','sta'].includes(key)?-10:0):0])),awaken:int(r.kit?.awaken,1)},
    equipped:ids(r.equipped,8).slice(0,2),route, veteran:!!r.veteran,
    ash:int(r.ash),time:num(r.time),hp:num(r.hp,300),shield:num(r.shield,200),flasks:int(r.flasks,4),
    kills:int(r.kills),parries:int(r.parries),dodges:int(r.dodges),revived:!!r.revived, risk:!!r.risk}
}
function lost(l){
  return l&&int(l.amount)?{zone:int(l.zone,2),amount:int(l.amount),x:num(l.x,21,-21),z:num(l.z,21,-21)}:null
}
export function normalize(raw){
  const d=raw||{}, owned=ids([0,1,...ids(d.owned,8)],8)
  return {version:1,forge:normalizeForge(d.forge),wild:normalizeWild(d.wild),chainWeek:int(d.chainWeek),chainBest:num(d.chainBest),chainCount:int(d.chainCount),revision:int(d.revision),ash:int(d.ash),owned,
    equipped:ids(d.equipped??[1],8).filter(i=>owned.includes(i)).slice(0,2),pick:selection(d.pick||{...clock(),hero:2}),
    wins:SILVER_ROSTER.map((_,i)=>int(d.wins?.[i])),
    zones:zones.map((_,i)=>{const z=d.zones?.[i]
      return {clears:int(z?.clears),depth:int(z?.depth,5,1),lore:ids(z?.lore,2),
        times:Array.from({length:15},(_,n)=>num(z?.times?.[n]))}
    }),
    lastDaily:validDate(d.lastDaily)?d.lastDaily:'',week:int(d.week),weekZones:ids(d.weekZones,2),
    lost:lost(d.lost),run:restore(d.run)}
}
function storage(){
  for(const name of ['localStorage','sessionStorage']){
    try {
      const s=window[name];s.setItem(KEY+'.test','1');s.removeItem(KEY+'.test')
      return {s,volatile:name!=='localStorage'}
    }catch{}
  }
  return {s:null,volatile:true}
}
export function book() {
  const store=storage()
  let mem, failed=false
  function read() {
    if(!store.s||failed)return normalize(mem)
    try{return normalize(JSON.parse(store.s.getItem(KEY)))}catch{return normalize(null)}
  }
  function write(d) {
    if (read().revision!==d.revision) return false
    d.revision++
    mem=normalize(d)
    try {store.s?.setItem(KEY,JSON.stringify(mem))} catch {failed=true}
    return true
  }
  return {read,write,get volatile(){return store.volatile||failed},get localOnly(){return !store.s||failed}}
}
export function model(d,pick=d.pick,now=Date.now()){
  const c=clock(now),wk=d.week===c.week?d.weekZones:[],r=d.run
  const p=selection(pick),maxDepth=d.zones[p.zone].depth
  p.depth=Math.min(p.depth,maxDepth)
  return {...p,maxDepth,chain:{zones:[0,1,2].map(i=>chainZone(c.week,i)),done:d.chainWeek>=c.week,best:d.chainBest?timeText(d.chainBest):'—',wins:d.chainCount},day:c.day,countdown:c.countdown,ash:d.ash,lost:d.lost,
    daily:{zone:c.zone,mode:c.mode,done:d.lastDaily>=c.day,modifier:modifiers[c.mod][0],tip:modifiers[c.mod][1],reward:35},
    weekly:{wins:wk.length,zones:wk,reward:75},modes,
    heroes:SILVER_ROSTER.map((h,i)=>({name:h.name,role:h.role,skill:h.skillName,wins:d.wins[i]})),
    zones:zones.map((z,i)=>{
      const a=d.zones[i],t=a.times[p.mode*5+p.depth-1]
      return {...z,clears:a.clears,best:t?timeText(t):'—',lore:z.lore.map((s,j)=>a.lore.includes(j)?s:null)}
    }),
    relics:relics.map((v,i)=>({...v,owned:d.owned.includes(i),equipped:d.equipped.includes(i)})),
    resume:r?{label:zones[r.zone].name+' · '+(r.leg>=0?'连狩 '+(r.leg+1)+'/3':modes[r.mode].name),desc:SILVER_ROSTER[r.hero].name+' · 难度 '+r.depth+' · '+(r.mode===0?'第 '+(r.route.length+1)+' 战':'开战前')+' · 携带 '+r.ash+' 余烬'}:null}
}
export function equip(d,i) {
  const a=relics[i]
  if(!a)return ''
  if(!d.owned.includes(i)){
    if(d.ash<a.cost)return '还差 '+(a.cost-d.ash)+' 余烬'
    d.ash-=a.cost;d.owned.push(i)
    if(d.equipped.length===2)return '已获得「'+a.name+'」，请先卸下一件遗物'
  }else if(d.equipped.includes(i)){
    d.equipped=d.equipped.filter(k=>k!==i)
    return '已卸下「'+a.name+'」'
  }
  if(d.equipped.length>=2)return '最多携带两件，请先卸下其中一件'
  d.equipped.push(i)
  return '已佩戴「'+a.name+'」 · 下次出发时生效'
}
export function startRun(d,pick=d.pick,now=Date.now()) {
  const c=clock(now),p=selection(pick)
  p.depth=Math.min(d.zones[p.zone].depth,p.depth)
  d.pick=p
  const mod=p.zone===c.zone&&p.mode===c.mode?c.mod:-1
  const id=now.toString(36)+'-'+Math.random().toString(36).slice(2,12)
  d.run=restore({...p,kit:statsFor(d,p.hero),id,mod,week:c.week,day:c.day,route:[],veteran:d.wins[p.hero]>=3,
    equipped:d.equipped,flasks:3+Number(d.equipped.includes(0))-Number(d.equipped.includes(5))-Number(mod===0),shield:mod===3?35:0})
  return d.run
}
// The weekly hunt uses its own records; only the last gate pays out.
// One-life gear and offers persist between separate WebGL scenes.
export const chainZone=(week,leg)=>(week+(week%2?1:2)*leg)%3
export function startChain(d,hero,now=Date.now()){
  const original=d.pick
  const r=startRun(d,{zone:chainZone(clock(now).week,0),mode:1,hero,depth:1},now)
  d.pick=original
  if(r.mod===0)r.flasks++
  Object.assign(r,{leg:0,mod:-1,depth:2,shield:0})
  return r
}
export function blessing(d,id,choice) {
  const r=d.run
  if(!r||r.id!==id||!r.waitingGift||r.leg<=0||!['brew','blade','carry'].includes(choice))return false
  if(choice==='brew'){
    if(r.ash<10||r.flasks>=4)return false
    r.flasks++;r.ash-=10
  }else if(choice==='blade'){
    if(r.ash<8)return false
    r.favor++;r.ash-=8
  }
  r.waitingGift=false
  return true
}
export function checkpoint(d,run){
  if(!d.run||d.run.id!==run.id||run.route.length<=d.run.route.length)return false
  d.run=restore(run)
  return true
}
export function reclaim(d,id,position) {
  const l=d.lost
  if(!l||d.run?.id!==id||d.run.zone!==l.zone||Math.hypot(l.x-position.x,l.z-position.z)>3)return 0
  d.ash+=l.amount;d.lost=null
  return l.amount
}
// Credits belong to the opening day's contract. A saved run can finish after 04:00,
// without consuming the new rotation. Compare run IDs to reject stale tabs and replays.
export function settle(d,r,outcome,pos={x:0,z:0}){
  if(!r||d.run?.id!==r.id||d.run.route.length!==r.route.length||!['win','leave','death'].includes(outcome))return null
  if(r.leg>=0&&(d.run.leg!==r.leg||d.run.waitingGift||outcome==='leave'))return null
  d.run=null
  const won=outcome==='win',area=d.zones[r.zone],a=int(r.ash)
  const receipt={outcome,banked:0,clear:0,daily:0,weekly:0,story:'',record:false,veteran:false,depth:0}
  if(outcome==='death'){
    d.lost=lost({zone:r.zone,amount:a,x:pos.x,z:pos.z})
    return {...receipt,dropped:a}
  }
  if(won&&r.leg>=0){
    if(r.leg<2){
      const leg=r.leg+1
      const id=Date.now().toString(36)+'-'+leg+'-'+Math.random().toString(36).slice(2,9)
      d.run=restore({...r,id,leg,zone:chainZone(r.week,leg),depth:leg+2,waitingGift:true})
      return {...receipt,next:id,zone:d.run.zone}
    }
    if(!d.chainBest||d.chainBest>r.time){d.chainBest=r.time;receipt.record=true}
    d.chainCount++
    d.wins[r.hero]++;receipt.veteran=d.wins[r.hero]===3
    receipt.clear=65
    if(r.week>d.chainWeek){receipt.weekly=90;d.chainWeek=r.week}
    receipt.story='三枚灯芯在掌心连成一线。你第一次听见，这三位守夜人曾经用同一个名字呼唤你。'
  }else if(won){
    const idx=r.mode*5+r.depth-1
    if(!area.times[idx]||r.time<area.times[idx]){
      area.times[idx]=r.time;receipt.record=true
    }
    area.clears++
    d.wins[r.hero]++;receipt.veteran=d.wins[r.hero]===3
    if(!area.lore.includes(r.mode)){
      area.lore.push(r.mode);receipt.story=zones[r.zone].lore[r.mode]
    }
    if(r.depth===area.depth&&area.depth<5){area.depth++;receipt.depth=area.depth}
    receipt.clear=[24,18,30][r.mode]+(r.depth-1)*9+(r.risk?18:0)
    if(r.mod>=0&&r.day>d.lastDaily){d.lastDaily=r.day;receipt.daily=35}
    if(r.week>d.week){d.week=r.week;d.weekZones=[]}
    if(r.week===d.week&&!d.weekZones.includes(r.zone)){
      d.weekZones.push(r.zone)
      if(d.weekZones.length===3)receipt.weekly=75
    }
  }
  receipt.banked=a+receipt.clear+receipt.daily+receipt.weekly
  d.ash+=receipt.banked
  return receipt
}
