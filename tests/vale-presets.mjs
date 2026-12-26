import {departure,sites} from '../vale/land.js'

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

export function offeringPreview(base){
  const save=departure(base)
  save.realm.kite=save.realm.followKite=true
  return save
}
export function landAtFord(hero,view,flat){
  const x=flat?votive.x:-140,z=-99
  const yaw=Math.atan2(votive.x-x,z-votive.z)
  Object.assign(hero,{x,z,yaw:Math.PI-yaw})
  view.center?.()
  if(!flat)view.orbit(yaw/.005,0)
}
