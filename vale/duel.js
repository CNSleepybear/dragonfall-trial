import {departure,sites} from './land.js'

// Same units as the keeper tables. Range, included angle, windup,
// recovery, damage and follow-through distance.
export const windMoves=[
  ['gust',7.1,.84,1.54,1.08,37,0],
  ['thrust',6.1,1.24,.82,.46,27,2.9],
  ['slash',3.85,3.65,.68,.57,23,.63],
  ['slash',3.71,3.79,.79,.84,25,.78],
  ['gust',7.1,.84,1.32,1.12,37,0],
  ['thrust',5.82,1.18,.93,.81,29,2.75]
]

// Change the next move, but keep the current stagger and the player's
// earned counter window. No damage gate or invisible invulnerable phase.
export function secondWind(enemy,emit,toast,time){
  enemy.windStart=time
  enemy.stage=2
  enemy.seq=0
  emit('phase',enemy)
  toast('断鸢侯 · 断线　　避开四道赤纹，或在金闪时弹反')
}

// Four cones around the direction locked early in the tell.
// Measure against the nearest axis; even the centre has walkable gaps.
export function inGust(enemy,target){
  const {attack,yaw}=enemy,x=target.x-enemy.x,z=target.z-enemy.z
  const d=Math.hypot(x,z)
  if(d>attack.range)return false
  const dx=Math.sin(yaw),dz=Math.cos(yaw)
  return Math.max(Math.abs(dx*x+dz*z),Math.abs(dz*x-dx*z))>=d*Math.cos(attack.arc*.5)
}

// Share the occlusion rule between the floating label and the 3D seal.
export function guardedPass(game){
  return game.enemies.some(e=>e.keeper==='spire'&&e.hp>0)
}

export function passTrial(base){
  const save=departure(base)
  save.realm.reed=save.realm.maple=true
  save.lit[8]=save.lit[9]=true
  save.checkpoint=8
  return save
}
export function atPass(game,view){
  const {x,z}=sites[2]
  game.players.forEach((player,i)=>{
    const offset=(i-(game.players.length-1)/2)*1.6
    Object.assign(player,{x:x+offset,z:z+11.4,yaw:Math.PI})
  })
  view.center?.()
  view.emit({type:'rest',actor:game.players[0],x,z:z+11.4})
  game.update(1/120,[])
}
