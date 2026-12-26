import * as T from '../l-BkoRo2O1y41P.js'
import { getSoftDotTexture } from '../silver/vfx.js'
import { SilverGame } from '../silver/game.js'
import { GIRL_ATTACK_MARKERS } from '../actors/silver-clip-markers.js'
import { approachAngle } from '../silver/roster.js'
import { zones, modes, relics, modifiers, book, reclaim, checkpoint, startRun, settle, blessing, blessings } from './chronicle.js'
import { buildRealm } from './realms.js'
import { dressLord, lordMove, stepLord, LORDS } from './lords.js'
import { Omens, gap } from './omens.js'
import { setup, present, prompts, mapExtras, bindWatch, showEnd, banner, touchStep } from './watch-ui.js'

const $=id=>document.getElementById(id)
const origin={x:0,z:0}
const heal=(u,n)=>{if(!u.down)u.hp=Math.min(u.maxHp,u.hp+n)}
const dayLabel=r=>r.leg>=0?'残月连狩 · 第 '+(r.leg+1)+' 境':r.mod<0?'自由挑战':'今日 · '+modifiers[r.mod][0]
export async function enter(canvas,id){
  const save=book(),d=save.read()
  const guest=/^#guest=([012])-([012])-([0-4])$/.exec(location.hash)
  if(save.localOnly&&guest){
    startRun(d,{zone:+guest[1],mode:+guest[2],hero:+guest[3],depth:1})
    d.run.id=id;save.write(d)
  }
  if(!d.run||d.run.id!==id){location.replace('./pilgrimage.html');return}
  const r=d.run
  document.title=zones[r.zone].name+' · 长夜巡礼 | 龙城逆月'
  setup(r,save)
  const game=new Watch(canvas,{soloIndex:r.hero,buildWorld:scene=>buildRealm(scene,r.zone)})
  game.save=save
  game.run=r
  game.npr.rim=1.5
  game.drop=d.lost?.zone===r.zone?d.lost:null
  game.omen=new Omens(game.scene,r,game.drop)
  game.renderer.setPixelRatio(Math.min(devicePixelRatio,1.25))
  game.camera.fov=51;game.camera.updateProjectionMatrix()
  game.nprShared.uSceneLight.value=[.96,.77,.68][r.zone]
  window.__silverGame=game
  await game.loadAll()
  game.start({charIdx:r.hero,allyCount:0})
  window.__silverReady=true
}

export class Watch extends SilverGame {
  _renderSelectCards(){}
  _buildPartyBar(){}
  _buildStaticUI(){bindWatch(this)}
  toggleActionDrawer(){}
  switchTo(){return false}
  cycleCharacter(){this.toggleLock()}
  get hero(){return this.units[this.activeIdx]}
  has(i){return this.run.equipped.includes(i)}
  start(opts){
    super.start(opts)
    this.prepare()
    this.camPitch=.17;this.camDist=4.95;this.footClock=0
    this.hero.actor.activeRing.visible=false
    this.hero.actor.ring.visible=false
    if(this.hero.actor.res&&!this.contact){
      const shade=new T.c(new T.n(2.24,1.77),new T.g({map:getSoftDotTexture(),color:0x100c19,transparent:true,depthWrite:false,opacity:.72}))
      shade.rotation.x=-Math.PI*.5;shade.position.y=.025
      this.scene.add(shade);this.contact=shade
    }
    this.camTarget.set(this.hero.x,1.12,this.hero.z)
    this._applyNPR()
    this.toast(dayLabel(this.run)+'　·　'+zones[this.run.zone].condition,4)
    this._syncActorLocomotion(this.hero,0)
    if(this.run.waitingGift){
      this.mode='campfire';this.keys.clear()
      $('fireTitle').textContent=zones[this.run.zone].name+' · 第 '+(this.run.leg+1)+' 境'
      $('fireNote').textContent='生命 '+Math.ceil(this.hero.hp)+' / '+this.hero.maxHp+'　药瓶 '+this.hero.flasks+'　余烬 '+this.run.ash
      $('brew').disabled=this.run.flasks>=4||this.run.ash<10
      $('blade').disabled=this.run.ash<8
      $('campfire').hidden=false
    }
  }
  makeGift(choice){
    if(this.mode!=='campfire')return
    const d=this.save.read()
    if(!blessing(d,this.run.id,choice)||!this.save.write(d))return this.stale()
    this.run=d.run;this.hero.flasks=d.run.flasks
    this.mode='playing';$('campfire').hidden=true
    this.toast(zones[this.run.zone].condition,3)
  }
  prepare(){
    const r=this.run,u=this.hero
    this.runTime=r.time
    this.stats.kills=r.kills;this.stats.parries=r.parries;this.stats.perfectDodges=r.dodges
    this.kit=r.kit||{}
    u.sta=u.maxSta=u.profile.sta+(this.kit.sta||0)
    u.maxHp=u.profile.hp+(this.kit.hp||0)+(r.veteran?8:0)-(this.has(0)?8:0)-(this.has(7)?15:0)
    u.hp=Math.min(u.maxHp,r.hp||u.maxHp)
    u.shield=r.shield;u.flasks=r.flasks
    this.waves=r.route.length
    this.flame=100;this.intruders=0;this.nextSiege=0;this.pack=0;this.siege=0
    this.lock=null;this.autoLock=true;this.link=null;this.infused=false
    this.waiting=false;this.scheduled=2.2;this.failure=''
    this.finishLeft=0;this.receipt=null;this.equippedText=r.equipped.map(i=>relics[i].name).join(' · ')
    for(const i of r.route)this.world.setLampLit(i,true)
    if(this.waves){
      const L=this.world.lamps[r.route.at(-1)]
      u.x=L.x*.84;u.z=L.z*.84;u.yaw=Math.atan2(-u.x,-u.z)
      this.camYaw=u.yaw+Math.PI
    }
    this.waveIdx=this.waves-1;this.waveActive=false
  }
  _lordMove(e,dist){return lordMove(e,this.run.zone,dist)}
  _animateEnemyModel(e,dt){
    super._animateEnemyModel(e,dt)
    if(e.lordId!=null&&stepLord(e,e.lordId,dt))this.toast(LORDS[e.lordId].tip,3.65)
  }
  spawn(kind,x,z,scale=1){
    const r=this.run
    const e=super._spawnEnemy(kind,x,z,scale*(1+.23*(r.depth-1)))
    dressLord(e,r.zone)
    e.poise=e.maxPoise=Math.round(e.maxPoise*(kind==="boss"?1.35:1)*(1+.08*(r.depth-1))*(r.mod===4?1.2:1))
    e.speed*=1+.038*(r.depth-1)
    e.attackCd=.75
    return e
  }
  beginBattle(){
    const r=this.run
    this.scheduled=0;this.waveActive=true;this.waveIdx=this.waves
    this.world.setAct(r.mode===1||this.waves===2?3:this.waves)
    this.sfx.wave()
    if(r.mode===2){
      this.siegePack()
      banner('守住灯心','敌人进入金圈会蚕食灯火　·　F 弹反修复')
      return
    }
    if(r.mode===1||this.waves===2){
      this.spawn('boss',0,8,r.mode===1?1.72:1.12)
      banner('',LORDS[r.zone].tip)
      if(r.risk)this.spawn('knight',-7,2,.8)
    }else {
      // The second fight responds to the first lamp. Only one of the two
      // rewards will remain available on the way to the final gate.
      const group=this.waves===0?[['shade',0,5],['shade',-6,11],['knight',7,11]]:
        [[['knight',-5,1],['knight',5,1],['shade',0,8]],
         [['shade',0,7],['shade',6,4],['shade',-6,4],['shade',0,-6],['knight',0,0]],
         [['knight',0,4],['shade',6,0],['knight',-5,-4],['shade',-9,3]]][r.route[0]]
      for(const [kind,x,z] of group)this.spawn(kind,x,z)
      banner(this.waves?'二 · 燃灯':'一 · 入境',this.waves?'已获「'+blessings[r.route[0]]+'」':'清场后前往任一遗灯选择路线')
    }
    if(this.autoLock)this.lock=this._nearestEnemy(this.hero.x,this.hero.z)
  }
  siegePack(){
    const i=this.pack++,n=i===0?3:i<4?2:3
    this.nextSiege=this.siege+(i<3?11:9)
    for(let k=0;k<n&&this.enemies.filter(e=>e.hp>0).length<8;k++){
      const a=(i*1.31+k*2*Math.PI/n)+this.run.zone*.53
      this.spawn(i>=2&&k===0?'knight':'shade',Math.sin(a)*16,Math.cos(a)*16,.88)
    }
  }
  _stepEnemy(e,dt){
    if(this.finishLeft>0)return
    // In lamp defence, unengaged raiders always seek the light. Hit or
    // intercept one to peel it off. Circling the outside cannot stall a wave.
    if(this.run.mode===2&&e.state==='chase'&&gap(e,origin)>3.3&&gap(e,this.hero)>4.4){
      e.yaw=approachAngle(e.yaw,Math.atan2(-e.x,-e.z),5*dt)
      const v=e.speed*dt*(e.slowT>0?.34:1)
      e.x+=Math.sin(e.yaw)*v;e.z+=Math.cos(e.yaw)*v
      e.walkAmt=1;e.attackCd=Math.max(0,e.attackCd-dt)
      e.slowT=Math.max(0,e.slowT-dt)
      if(e.burnT>0){
        e.burnT-=dt;e.burnTick-=dt
        if(e.burnTick<=0){this._damageEnemy(e,22,0,e.burnOwner,0xff6b7a);e.burnTick=.85}
      }
      return
    }
    super._stepEnemy(e,dt)
    if(e.state!=='stagger')e.executed=false
  }
  _advanceEncounter(dt){
    const u=this.hero,r=this.run
    if(this.finishLeft>0){
      this.finishLeft-=dt
      if(this.finishLeft<=0)showEnd(this)
      return
    }
    if(u.down){this.finish('death');return}
    if(this.waveActive){
      if(r.mode===2){
        this.siege+=dt
        this.intruders=this.enemies.filter(e=>e.hp>0&&e.state!=='stagger'&&gap(e,origin)<=5).length
        this.flame=Math.max(0,this.flame-dt*3.1*this.intruders)
        if(this.flame<=0){this.failure='灯芯熄灭';this.finish('death');return}
        if(this.siege>=75){this.finish('win');return}
        if(this.siege>=this.nextSiege&&this.siege<70)this.siegePack()
      }else if(!this.enemies.some(e=>e.hp>0)){
        if(r.mode===1||this.waves===2){this.finish('win');return}
        this.waveActive=false;this.waiting=true;this.lock=null
        this.toast('前往未点亮的遗灯按 E，或按 G 携烬归营',3.5)
      }
    }else if(!this.waiting){
      this.scheduled-=dt
      if(this.scheduled<=0)this.beginBattle()
    }
    this.omen.tick(this,u,dt,this.waveActive)
  }
  // Tab toggles a true facing and orbit lock. Lateral movement stays relative
  // to the camera. Only move the camera after the player's attack is sampled.
  toggleLock(){
    this.autoLock=!this.autoLock
    this.lock=this.autoLock?this._nearestEnemy(this.hero.x,this.hero.z):null
    this.toast(this.autoLock?'锁定开启':'自由视角',.85)
  }
  _updateCamera(dt){
    if(this.mode==='playing'&&this.autoLock&&this.waveActive){
      const u=this.hero
      if(!this.lock?.hp)this.lock=this._nearestEnemy(u.x,u.z)
      if(this.lock){
        const d=gap(u,this.lock)
        const a=Math.atan2(u.x-this.lock.x,u.z-this.lock.z)
        this.camYaw=approachAngle(this.camYaw,a,dt*(d<3?5:3))
        const pitch=.16+.24*Math.min(1,4/Math.max(1,d))+.22*(this.crowding||0)
        this.camPitch+=(pitch-this.camPitch)*(1-Math.exp(-dt*3))
      }
    }
    if(this.camera&&this.mode==='playing'&&dt>0){
      const a=this.hero.atk
      const dolly=a?.execute&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const target=(this.baseFov||51)-(dolly?8*Math.sin(Math.PI*a.t/a.dur):0)
      if(Math.abs(this.camera.fov-target)>.015){
        this.camera.fov+=(target-this.camera.fov)*(1-Math.exp(-dt*14))
        this.camera.updateProjectionMatrix()
      }
    }
    super._updateCamera(dt)
  }
  _softFaceTarget(u,range=5.6){
    if(this.lock?.hp&&gap(u,this.lock)<=range){
      u.yaw=Math.atan2(this.lock.x-u.x,this.lock.z-u.z)
      return this.lock
    }
    return super._softFaceTarget(u,range)
  }
  _stepPlayer(u,dt){
    const px=u.x,pz=u.z
    if(this.finishLeft>0)return
    if(this.stick)this._padMoveWorld=this.stick
    if(this.link){
      this.link.left-=dt
      if(!this.link.foe.hp||this.link.left<=0)this.link=null
    }
    const speed=1+(this.kit?.haste||0)+(this.has(7)?.45:0)-(this.run.mod===6?.26:0)
    if(u.skillCd>0)u.skillCd=Math.max(0,u.skillCd-dt*(speed-1))
    if(u.atk)u.sta=Math.max(0,u.sta-6*dt)
    const finisher=u.atk?.execute
    if(finisher)u.yaw=Math.atan2(finisher.x-u.x,finisher.z-u.z)
    super._stepPlayer(u,dt)
    if(this.contact){
      this.contact.position.set(u.x,.025+(this.world.ground?.(u.x,u.z)||0),u.z)
      this.contact.material.opacity=.72-.42*u.jumpHeight
      if(!u.down&&!u.atk&&!u.jumpT&&!u.dodgeT&&u.speed>.05){
        this.footClock+=Math.hypot(u.x-px,u.z-pz)
        if(this.footClock>Math.min(1.35,.57+u.speed*.135)){
          this.footClock=0
          const id=this.run.zone
          this.sfx._noise(.12,[3800,900,1750][id],1.25,.18)
          this.sfx._tone([195,132,240][id],53,.106,'sine',.22)
          if(id===2)this.vfx.ring(u.x,u.z,.56,0xa0c8ff,.47,.45)
          if(id===0)this.vfx.sparks(u.x,.035,u.z,0xcafffa,4,.47,.22)
        }
      }
    }
    if(this.lock?.hp&&!u.down&&!u.atk&&u.dodgeT<=0&&!u.lockMove&&!this.keys.has('ShiftLeft')&&!this._gpSprint){
      u.yaw=approachAngle(u.yaw,Math.atan2(this.lock.x-u.x,this.lock.z-u.z),dt*17)
    }
  }
  _syncActorLocomotion(u,dt){
    if(u.onField&&this.lock?.hp&&!u.down&&!u.atk&&u.speed>.2&&u.speed<6&&u.dodgeT<=0&&
       u.actor.lockTimer<=0&&!u.parryT&&!u.overrideTimer&&!u.potionT&&!u.jumpT){
      const v=this._moveInput(),side=v.x*Math.cos(u.yaw)-v.z*Math.sin(u.yaw)
      const forward=v.x*Math.sin(u.yaw)+v.z*Math.cos(u.yaw)
      if(Math.abs(side)>.64||forward<-.6){
        const a=u.actor
        const clip=Math.abs(side)>.64?(side>0?'st_sidestep_L':'st_sidestep_R'):(side>0?'st_backstep_L':'st_backstep_R')
        if(a.player.has(clip)){
          a.setLocomotion(clip,1.48,.15)
          a.outer.position.set(u.x,this.world.ground?.(u.x,u.z)||0,u.z);a.outer.rotation.y=u.yaw;a.update(dt)
          return
        }
      }
    }
    super._syncActorLocomotion(u,dt)
  }
  togglePause(force){
    if(this.finishLeft>0)return
    super.togglePause(force)
    if(this.mode==='paused')this.stick=this.touchAxis=null
  }
  _handlePlayerDown(){this.failure='力竭'}
  _lastStand(u){
    if(!this.has(3)||this.run.revived)return
    this.run.revived=true;u.hp=1;u.inv=2
    this.toast('返魂结断裂，保留一线生机',2)
  }
  tryDodge(u){
    const did=super.tryDodge(u)
    if(did)this.link=null
    return did
  }
  tryHeavy(u){
    if(!u.atk&&u.sta<24)return false
    const a=this.link,foe=a?.foe
    const canFold=foe?.hp&&a.ready&&a.left>0&&gap(u,foe)<=4.35&&(!this.lock||this.lock===foe)&&
      !u.atk&&u.buffParry<=0&&u.buffReprisal<=0&&u.sta>=29
    // Use the same authored thrust and its own contact marker as a counter.
    if(canFold)u.buffReprisal=.001
    const did=super.tryHeavy(u)
    if(canFold)u.buffReprisal=0
    if(!did)return false
    if(!canFold)u.sta-=6
    if(canFold){
      u.yaw=Math.atan2(foe.x-u.x,foe.z-u.z)
      u.atk.pinned=foe;u.atk.poise=74;u.atk.dmg=112*u.profile.atk;u.sta-=11
    }
    if(this.infused){u.atk.dmg*=1.55;this.infused=false}
    if(this.run.mod===6&&u.atk.sub==='cb_thrust'&&!canFold)u.atk.dmg*=1.6
    if(this.has(5))u.atk.poise*=1.55
    this.link=null
    return true
  }
  tryPotion(u){
    const used=super.tryPotion(u)
    if(used&&this.kit?.awaken&&this.run.hero===4)u.shield=Math.max(u.shield,26)
    return used
  }
  _castSkillBurst(u,mul){
    super._castSkillBurst(u,mul)
    if(this.kit?.awaken&&this.run.hero===3&&this.gearVolleys?.length)this.gearVolleys.at(-1).left+=4
  }
  damageUnit(u,dmg,attacker){
    if(this.finishLeft>0)return false
    const p=this.stats.parries,v=this.stats.perfectDodges,r=this.run
    const value=Math.round(dmg*(1-(this.kit?.guard||0))*(1+.14*(r.depth-1))*(r.risk?1.22:1)*(r.mod===1?1.18:1)*(this.has(8)?1.12:1))
    const hurt=super.damageUnit(u,value,attacker)
    if(hurt)this.link=null
    if(this.stats.parries>p){
      this.infused=this.has(2)
      if(this.kit?.parryHeal)heal(u,this.kit.parryHeal)
      if(this.kit?.awaken&&r.hero===1)u.shield=Math.max(u.shield,32)
      if(r.mod===0)heal(u,12)
      if(r.mode===2)this.flame=Math.min(100,this.flame+8)
    }
    if(this.stats.perfectDodges>v){
      if(this.kit?.dodgeCd)u.skillCd=Math.max(0,u.skillCd-this.kit.dodgeCd)
      if(this.kit?.awaken&&r.hero===0){
        for(const e of this.enemies)if(e.hp>0&&gap(u,e)<=7)e.slowT=Math.max(e.slowT,2)
        this.vfx.ring(u.x,u.z,7,0x89caff,.6)
      }
      if(this.has(1)){u.sta=Math.min(u.maxSta,u.sta+15);u.skillCd=Math.max(0,u.skillCd-2)}
      if(r.mod===2)u.skillCd=0
    }
    return hurt
  }
  _hitEnemies(opts){
    // Only weapon contacts, never skill ticks or burns, can link a combo.
    const victim=opts.owner?.atk?.execute
    if(victim){
      if(!victim.hp||victim.state!=='stagger'||gap(this.hero,victim)>opts.range+victim.radius)return 0
      this.swing=opts.owner.atk
      try{this._damageEnemy(victim,opts.dmg,0,this.hero,0xffdf93)}finally{this.swing=null}
      this.vfx.pillar(victim.x,victim.z,.75,0xffdf93,.35)
      this.addFloat(victim.x,2.6,victim.z,'断契','#ffe8ae',true)
      this._impact(.116,.125);this.sfx.heavy()
      this.hero.sta=Math.min(this.hero.maxSta,this.hero.sta+18)
      return 1
    }
    this.swing=opts.owner?.atk&&opts.owner.atk.dmg===opts.dmg?opts.owner.atk:null
    try{return super._hitEnemies(opts)}finally{this.swing=null}
  }
  _damageEnemy(e,dmg,poise,owner,...args){
    if(e.hp<=0||this.finishLeft>0||this.hero.down)return
    const u=this.hero,a=this.swing,r=this.run,was=e.state
    if(a?.kind==='light'){
      if(a.stage===0&&(!a.linked||this.lock===e)){
        a.linked=true;this.link={foe:e,left:1.55,ready:false}
      }else if(a.stage===1&&this.link?.foe===e){
        this.link.left=.76;this.link.ready=true
      }else if(a.stage===2&&!a.healed&&this.has(6)){
        heal(u,12);a.healed=true
      }
      if(r.mod===4)poise*=1.65
    }
    if(a?.pinned===e){
      u.sta=Math.min(u.maxSta,u.sta+10);u.skillCd=Math.max(0,u.skillCd-1.5)
      this.addFloat(e.x,2.35,e.z,'折月','#ffdf93',true)
    }
    if(owner===u){
      const k=this.kit
      if(k){
        dmg*=1+(k.atk||0)+(u.hp<u.maxHp*.5?k.low||0:0)+(was==='stagger'?k.stagger||0:0)+
          (a?.kind==='light'?k.light||0:a?.kind==='heavy'?k.heavy||0:0)+(a?.sub==='cb_thrust'?k.counter||0:0)
        poise*=1+(k.poise||0)
      }
      if(r.favor)dmg*=1+r.favor*.12
      if(r.mod===1)dmg*=1.18
      if(this.has(4)&&u.hp<u.maxHp*.5)dmg*=1.32
    }
    super._damageEnemy(e,dmg,poise,owner,...args)
    if(owner===u&&e.hp>0&&was!=='stagger'&&e.state==='stagger'){
      if(this.kit?.breakHeal)heal(u,this.kit.breakHeal)
      if(this.kit?.awaken&&r.hero===2){
        for(const foe of this.enemies)if(foe.hp>0&&gap(e,foe)<=5)
          Object.assign(foe,{burnT:3.4,burnOwner:u,burnTick:.25})
        this.vfx.ring(e.x,e.z,5,0xff6745,.48)
      }
    }
    if(e.hp<=0){
      r.ash+=(e.kind==='boss'?12:e.kind==='knight'?5:3)+(this.has(8)?2:0)
      if(r.mod===5)heal(u,12)
    }else if(was!=='stagger'&&e.state==='stagger'&&r.mod===5&&e.kind==='boss')heal(u,12)
  }
  nearby(){
    const u=this.hero
    if(this.drop&&gap(u,this.drop)<=3)return {type:'recover'}
    // One close finisher per stagger. A flash alone never deals damage.
    if(this.waveActive&&!u.down&&!u.jumpT&&!u.potionT&&!u.dodgeT&&!u.atk&&!u.lockMove&&!this.pendingSkills.length){
      let victim=null,best=2.72
      for(const e of this.enemies){
        if(e.hp<=0||e.state!=='stagger'||e.staggerDur-e.age<.46||e.executed)continue
        const d=gap(u,e)
        if(d<best){best=d;victim=e}
      }
      if(victim)return {type:'finish',foe:victim}
    }
    if(!this.waiting)return null
    const L=this.world.lamps.find(l=>!l.lit&&gap(l,u)<=3)
    return L?{type:'lamp',idx:L.idx}:null
  }
  interact(){
    if(this.mode!=='playing'||this.finishLeft||this.hero.down)return
    const a=this.nearby()
    if(!a)return this.toast(this.waiting?'走近一盏未点亮的灯':this.drop?'靠近青色魂火可拾回余烬':'敌人破韧后近身按 E 断契',1.4)
    if(a.type==='finish'){
      const u=this.hero,e=a.foe,name='cb_thrust'
      if(!u.actor.player.has(name))return
      const dur=1.02,marker=GIRL_ATTACK_MARKERS[u.profile.id]?.[name]??.36
      u.yaw=Math.atan2(e.x-u.x,e.z-u.z)
      u.inv=Math.max(u.inv,.42);u.lockMove=.2;u.parryT=0;u.comboGraceT=0
      u.emote=null;this.link=null;e.executed=true
      u.atk={kind:'heavy',execute:e,sub:name,clipName:name,t:0,dur,hits:[dur*marker],done:new Set(),stage:0,
        dmg:224*u.profile.atk,poise:0,step:Math.min(1.28,Math.max(0,gap(u,e)-1.28)),
        arc:1.08,range:3.05,trailColor:0xffe6a6}
      u.actor.playClip(name,.065,(u.actor.player.clips[name]?.duration||1)/dur,true)
      this.sfx.dodge()
      return
    }
    if(a.type==='recover'){
      const d=this.save.read(),n=reclaim(d,this.run.id,this.hero)
      if(!n||!this.save.write(d))return this.stale()
      this.drop=null;this.sfx.lamp();this.toast('拾回 '+n+' 余烬，已存入营地',2)
      return
    }
    this.offer=a.idx;this.keys.clear();this.mode='offering'
    $('offering').hidden=false
    $('gift').textContent='遗灯 · '+blessings[a.idx]
    $('terms').textContent=this.run.risk?'续行将恢复 32% 生命。血誓仍在生效。':'续行恢复 32% 生命。也可立血誓，放弃本次回复，后续承伤增加 22%，首领多一名护卫。'
    $('blood').hidden=this.run.risk
    $('rest').focus({preventScroll:true})
  }
  choose(gift){
    if(this.mode!=='offering')return
    $('offering').hidden=true
    this.mode='playing'
    if(gift==='back')return
    if(gift==='leave')return this.finish('leave')
    const r=this.run,u=this.hero,d=this.save.read()
    if(gift==='blood'&&!r.risk)r.risk=true
    else heal(u,u.maxHp*.32)
    r.route.push(this.offer);this.waves=r.route.length
    this.world.setLampLit(this.offer,true)
    this.stats.lamps++
    this.sync()
    if(!checkpoint(d,r)||!this.save.write(d))return this.stale()
    this.waiting=false;this.scheduled=2.15;this.sfx.lamp()
    u.sta=u.maxSta;u.skillCd=0;u.inv=1.5
    this.toast('已记录战前进度 · '+blessings[this.offer],1.7)
  }
  sync(){
    const u=this.hero
    Object.assign(this.run,{time:this.runTime,hp:u.hp,shield:u.shield,flasks:u.flasks,
      kills:this.stats.kills,parries:this.stats.parries,dodges:this.stats.perfectDodges})
  }
  stale(){
    this.mode='stale';this.keys.clear()
    $('stale').hidden=false
  }
  finish(outcome){
    if(this.resultShown)return
    this.resultShown=true
    this.sync()
    const d=this.save.read(),result=settle(d,this.run,outcome,this.hero)
    if(!result||!this.save.write(d))return this.stale()
    this.receipt=result;this.keys.clear();this.lock=null;this.autoLock=false
    this.waveActive=false;this.omen.reset()
    this.finishLeft=outcome==='death'?1.04:.66
    this.hero.inv=3
    for(const e of this.enemies)this._removeTelegraphs(e)
    if(outcome!=='death')this.sfx.lamp()
  }
  _pollGamepad(dt){
    if(this.finishLeft>0)return
    if(['offering','campfire','won','lost','paused'].includes(this.mode)){
      const pad=navigator.getGamepads?.()?.[0]
      if(!pad)return
      const buttons=pad.buttons.map(b=>b.pressed)
      const pressed=i=>buttons[i]&&!this._prevPad[i]
      const items=[...document.querySelectorAll('.overlay:not([hidden]) button:not([hidden]):not(:disabled)')]
      const n=items.indexOf(document.activeElement)
      if(pressed(12)||pressed(13)||n<0)items[n<0?0:(n+(pressed(12)?-1:1)+items.length)%items.length]?.focus()
      if(pressed(0)&&n>=0)items[n]?.click()
      if(pressed(9)||pressed(1)){
        if(this.mode==='paused')this.togglePause(false)
        else if(this.mode==='offering')this.choose('back')
      }
      this._prevPad=buttons
      return
    }
    const was=this._prevPad[11]
    super._pollGamepad(dt)
    if(!was&&this._prevPad[11])this.toggleLock()
    if(this.mode==='playing')touchStep(this)
  }
  _updateHUD(dt){super._updateHUD(dt);present(this)}
  _promptAndMarkers(u){prompts(this,u)}
  _drawMinimap(u){super._drawMinimap(u);mapExtras(this,u)}
}
