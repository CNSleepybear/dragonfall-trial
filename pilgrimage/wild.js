// 烬潮原 is a continuous world. It shares the duel controller with Nightwatch
// but owns its checkpoints, monsters and encounter triggers.
import * as T from '../l-BkoRo2O1y41P.js'
import {SilverGame} from '../silver/game.js'
import {Watch} from './watch.js'
import {book,clock} from './chronicle.js'
import {statsFor,describeStats} from './forge.js'
import {openForge} from './forge-ui.js'
import {gap} from './omens.js'
import {SPECIES,dressPredator,stepPredator,predatorMove,ecoStep,canEngage,keepHeroVisible} from './predators.js'
import {claim,eligible,fall,recover,rest,nextCycle,unlock,echoReward,huntReward} from './frontier.js'
import {buildWildland,ground,camps} from './wildland.js'
import {markers,landmarks,cleared,lostPin,findPin,destination} from './waymarks.js'
import {setup,bindWatch,banner} from './watch-ui.js'
import {setupField,bindField,fieldHUD,fieldLabels,mini,atlas,notice,closeBook} from './atlas.js'

export function fieldRun(d,hero=d.pick.hero){
  return {hero,kit:statsFor(d,hero),equipped:d.equipped.slice(),zone:0,mode:0,leg:-1,mod:-1,route:[],
    veteran:d.wins[hero]>=3,time:d.wild.time,ash:d.wild.carried,depth:Math.min(5,d.wild.cycle),
    flasks:3+Number(d.equipped.includes(0))-Number(d.equipped.includes(5)),shield:0,parries:0,kills:0,dodges:0}
}
export async function enterWild(canvas){
  const save=book(),d=save.read()
  const r=fieldRun(d)
  setup(r,save)
  setupField()
  const g=new Wild(canvas,{soloIndex:r.hero,buildWorld:buildWildland})
  g.save=save
  g.npr.rim=1.43;g.nprShared.uSceneLight.value=.94
  g.vfx.ground=ground
  g.renderer.setPixelRatio(Math.min(devicePixelRatio,1.25))
  g.camera.fov=g.baseFov=55;g.camera.far=440;g.camera.updateProjectionMatrix()
  g.fires=landmarks(g.scene)
  window.__silverGame=g
  await g.loadAll()
  g.start({charIdx:r.hero,allyCount:0})
  window.__silverReady=true
}
export class Wild extends Watch{
  _buildStaticUI(){bindWatch(this);bindField(this)}
  start(opts){
    const d=this.save.read()
    this.wild=d.wild
    this.run=fieldRun(d,opts.charIdx)
    this.hunt=null;this.nextMap=0;this.crowding=0;this.focus={value:new T.V()};this.rematch=false;this.echoStart=null;this.track='';this.oldBattle=-1;this.failure=''
    this.packs=new Set()
    if(!this.change(data=>{data.wild.seed||=Math.floor(Math.random()*0xffffffff)||1;return true},false))return
    super.start(opts)
    this.restoreCamp(this.wild.rest)
    this.fires(this.wild,this.time,1)
    this.toast(this.save.volatile?'临时存档 · 离开页面可能丢失进度':this.wild.drop?'青火标着上次倒下之处 · E 拾回':
      this.wild.won?'触碰刻盘可再战 · 驿灯开启下一周目':'M 展开舆图　·　B 铸器　·　拖动视角，按 E 调查',5)
  }
  // Commit against the last seen expedition revision. Camp and nightwatch
  // writes are merged, a stale exploration tab can never mint a second reward.
  stale(){
    document.getElementById('field-book')?.close?.()
    super.stale()
  }
  change(fn,sync=true){
    const d=this.save.read()
    if(d.wild.mark!==this.wild.mark){this.stale();return false}
    if(sync){
      d.wild.carried=this.run.ash
      if(!d.wild.won)d.wild.time=Math.floor(this.runTime)
    }
    const answer=fn(d)
    if(!answer)return false
    d.wild.mark++
    if(!this.save.write(d)){this.stale();return false}
    this.wild=d.wild
    this.run.ash=d.wild.carried
    return answer
  }
  restoreCamp(i){
    const u=this.hero,c=camps[i]
    for(const l of this.wild.camps)this.world.setLampLit(l,true)
    u.x=c.x;u.z=c.z+(i===0?5:3.4);u.yaw=0
    u.hp=u.maxHp;u.sta=u.maxSta;u.skillCd=0;u.flasks=this.run.flasks
    u.actor.trail?.clear()
    this.camTarget.set(u.x,ground(u.x,u.z)+1.12,u.z)
    this.camYaw=Math.PI;this.camPitch=.162;this.camDist=5.75
    this._syncActorLocomotion(u,0)
    this.world.setAct(this.wild.gate?3:this.wild.slain.length*.64)
    this.world.update(0,u)
    this._updateCamera(0)
    this.contact?.position.set(u.x,ground(u.x,u.z)+.024,u.z)
    this.refreshKit()
  }
  refreshKit(){
    const r=this.run,u=this.hero
    const k=this.kit=r.kit=statsFor(this.save.read(),r.hero)
    const full=u.hp===u.maxHp,ready=u.sta===u.maxSta
    u.maxHp=u.profile.hp+k.hp+(r.veteran?8:0)-(this.has(0)?8:0)-(this.has(7)?15:0)
    u.maxSta=u.profile.sta+k.sta
    u.hp=full?u.maxHp:Math.min(u.hp,u.maxHp)
    u.sta=ready?u.maxSta:Math.min(u.sta,u.maxSta)
    this.loadout=describeStats(k)
  }
  get safe(){return !this.hunt&&!this.waveActive&&!this.hero.down&&!this.hero.atk&&!this.hero.potionT&&!this.hero.dodgeT&&!this.pendingSkills.length&&!this.hero.jumpT}
  toggleActionDrawer(){
    if(this.mode!=='playing')return
    if(!this.safe)return this.toast('先脱离战斗，收招后再锻造')
    this.mode='forge';this.keys.clear();this.touchAxis=this.stick=null
    openForge({hero:this.run.hero,read:this.save.read,write:this.save.write,close:()=>{
      this.mode='playing';this.refreshKit();this.toast('兵装已同步 · '+this.hero.profile.weaponName)
    }})
  }
  spawnPack(i){
    const contract=this.hunt?.id===i
    const p=SPECIES[i],scale=(1+.15*(this.run.depth-1))*(contract?1.25:1)
    const spawn=(kind,x,z,role)=>{
      const e=this._spawnEnemy(kind,x,z,scale)
      dressPredator(e,i,role)
      keepHeroVisible(e,this.focus)
      if(role!=='minion'){
        e.hp=e.maxHp=Math.round([1040,1170,1110,this.rematch?4400:3700][i]*scale)
        e.poise=e.maxPoise=Math.round([164,185,161,295][i]*(1+.06*(this.run.depth-1)))
      }
      if(contract&&role==='elite'){e.name='回猎 · '+e.name;e.speed*=1.12}
      e.yaw=Math.atan2(this.hero.x-x,this.hero.z-z)
      e.attackCd=.74
      return e
    }
    this.packs.add(i)
    spawn('boss',p.x,p.z+(contract?5:0),i===3?'boss':'elite')
    for(const [kind,x,z] of p.pack)spawn(kind,p.x+x,p.z+z,'minion')
  }
  unload(i){
    this.packs.delete(i)
    this.enemies=this.enemies.filter(e=>{
      if(e.eco.id!==i)return true
      this._removeTelegraphs(e)
      this.scene.remove(e.model.group)
      e.model.dispose()
      if(this.lock===e)this.lock=null
      return false
    })
  }
  _stepEnemy(e,dt){
    if(this.hero.down)return
    if(!ecoStep(this,e,dt))super._stepEnemy(e,dt)
  }
  _lordMove(e,d){return predatorMove(e,d)}
  _animateEnemyModel(e,dt){
    SilverGame.prototype._animateEnemyModel.call(this,e,dt)
    const m=e.model.group
    m.position.y=ground(e.x,e.z)-(e.state==='spawn'?1.2*Math.max(0,1-e.age/.9):e.state==='dead'?Math.max(0,e.age-.7)*.85:0)
    stepPredator(e,dt)
  }
  _syncTelegraphs(e){
    super._syncTelegraphs(e)
    if(!e.teleGroup)return
    const c=Math.cos(e.yaw),s=Math.sin(e.yaw)
    for(const {field,rim,pulse} of e.teleItems){
      if(!field.visible)continue
      // A flat fan can disappear inside a slope. Subdivide radially and
      // bend only its local height, leaving the exact attack footprint intact.
      if(!field.userData.gridded){
        const {radius,thetaStart,thetaLength}=field.geometry.parameters
        field.geometry.dispose()
        field.geometry=new T.a9(0,radius,48,Math.ceil(radius),thetaStart,thetaLength)
        field.userData.gridded=true
      }
      for(const part of [field,rim,pulse]){
        const v=part.geometry.attributes.position,k=part.scale.x
        if(!part.visible)continue
        const h=part.userData
        if(h.x===e.x&&h.z===e.z&&h.yaw===e.yaw&&h.k===k)continue
        Object.assign(h,{x:e.x,z:e.z,yaw:e.yaw,k})
        for(let j=0;j<v.count;j++){
          const x=v.getX(j)*k,z=-v.getY(j)*k
          v.setZ(j,(ground(e.x+c*x+s*z,e.z+c*z-s*x)+.049)/k)
        }
        v.needsUpdate=true;part.frustumCulled=false
      }
    }
  }
  _project(x,y,z){return super._project(x,y+ground(x,z),z)}
  _damageEnemy(e,...args){
    if(!e.eco.engaged&&(!canEngage(this,e)||e.state==='spawn'))return
    const before=e.hp,carried=this.run.ash
    super._damageEnemy(e,...args)
    if(!before||e.hp>0)return
    const {id,role}=e.eco
    if(role==='minion'){
      // Minion ash is not a permanent reward and cannot be farmed by
      // walking in and out of the streaming radius.
      this.run.ash=carried
      return
    }
    if(this.hunt?.id===id){
      this.run.ash=carried
      const reward=this.change(d=>huntReward(d,clock().day,this.run.hero,this.hunt))
      this.hunt=null;this.track='';this.lock=null;this.link=null
      if(reward){this.sfx.lamp();banner('回猎告成',reward)}
      return
    }
    const echo=this.rematch&&id===3
    if(echo)this.run.ash=carried
    const duration=this.runTime-(this.echoStart??this.runTime)
    const result=this.change(d=>echo?echoReward(d,clock().day,this.run.hero,Math.max(.01,duration)):
      claim(d,role,id,this.run.hero))
    if(!result)return
    this.lock=null;this.link=null
    if(this.track==='elite'+id)this.track=''
    this.world.setAct(this.wild.gate?3:this.wild.slain.length*.64)
    this.sfx.lamp()
    if(id===3){
      this.rematch=false;this.track=''
      banner(echo?'残响平息　·　'+duration.toFixed(2)+' 秒':'蚀月已尽',result)
      this.toast('M 舆图传送回驿灯 · 可开启下一周目或在刻盘再战',6)
    }else{
      banner('取得守印　'+this.wild.slain.length+' / 3',result)
      this.toast(eligible(this.wild)?'三刻齐明 · 北坡刻盘已现':'击破 '+e.name+'　·　脱战后 B 查看掉落',3)
    }
  }
  _advanceEncounter(dt){
    const w=this.wild,u=this.hero
    if(u.down){
      if(this.mode==='playing'&&(this.defeat-=dt)<=0)notice(this,'death')
      return
    }
    if(this.mode!=='playing')return
    if(this.hunt&&gap(u,SPECIES[this.hunt.id])>23){
      this.unload(this.hunt.id);this.hunt=null;this.track=''
      this.toast('已离开猎场，誓约解除 · 可回到双剑前再战',3)
    }
    this.fires(w,this.time,dt,this.hunt?.id)
    for(let i=0;i<4;i++){
      const p=SPECIES[i],d=gap(u,p)
      if(this.packs.has(i)){
        if(d>53)this.unload(i)
      }else if(d<38&&(i===3?w.gate&&(!w.won||this.rematch):!w.slain.includes(i)))this.spawnPack(i)
    }
    for(const p of markers){
      if(p.type==='cache'&&!w.seen.includes(p.i)&&gap(p,u)<19){
        if(this.change(d=>!!d.wild.seen.push(p.i)))this.toast('隐约听见金属声 · '+p.name+' 已记入舆图')
      }
    }
    const enemy=this.enemies.find(e=>e.hp>0&&e.eco.engaged)
    this.waveActive=!!enemy
    if(!enemy||!this.lock?.eco.engaged)this.lock=null
    if(enemy&&enemy.eco.id!==this.oldBattle){
      if(this.rematch&&enemy.eco.id===3)this.echoStart??=this.runTime
      this.toast(SPECIES[enemy.eco.id].tip,4.7)
    }
    this.oldBattle=enemy?.eco.id??-1
    if(!w.won&&this.runTime-w.time>=20)this.change(()=>true)
  }
  _handlePlayerDown(){
    if(this.change(d=>{fall(d.wild,this.hero);return true})){
      this.defeat=1.35;this.lock=null;this.keys.clear();this.failure='力竭'
      this.toast('灯火将熄',1.15)
    }
  }
  _stepPlayer(u,dt){if(!u.down)super._stepPlayer(u,dt)}
  _updateCamera(dt){
    const u=this.hero
    if(!u||!this.focus)return super._updateCamera(dt)
    if(u.down){this.lock=null;this.waveActive=false}
    const nearby=this.waveActive&&this.autoLock?this.enemies.filter(e=>e.hp&&e.eco.engaged&&gap(u,e)<7).length:0
    const desired=nearby>1?Math.min(1,(nearby-1)*.66):0
    this.crowding+=(desired-this.crowding)*(1-Math.exp(-dt*(desired?5.5:2.5)))
    // Ease out for a flanking pair, preserving the player's wheel setting.
    const distance=this.camDist
    this.camDist+=this.crowding*1.45
    super._updateCamera(dt)
    this.camDist=distance
    this.camera.updateMatrixWorld()
    const view=this.focus.value.set(u.x,ground(u.x,u.z)+.96+u.jumpHeight,u.z).applyMatrix4(this.camera.matrixWorldInverse)
    if(this.world.sightDepth)this.world.sightDepth.value=Math.max(1,-view.z-.52)
  }
  nearby(){
    const action=super.nearby()
    if(action)return action
    const w=this.wild,u=this.hero
    if(w.drop&&gap(u,w.drop)<=3)return lostPin(w)
    if(!this.hunt){
      const hunt=markers.find(p=>p.type==='elite'&&cleared(w,p)&&gap(u,p)<3.3)
      if(hunt)return {...hunt,type:'hunt',name:'双剑 · 回猎'}
    }
    return markers.find(p=>!['elite','boss'].includes(p.type)&&gap(u,p)<3.3&&
      (p.type==='camp'||p.type==='gate'||!cleared(w,p)))
  }
  interact(){
    if(this.mode!=='playing'||this.hero.down)return
    const a=this.nearby()
    if(!a)return this.toast(this.waveActive?'破韧后靠近，按 E 断契':'M 选择追踪目标 · 靠近后按 E',1.45)
    if(a.type==='finish')return super.interact()
    if(a.type==='recover'){
      if(this.change(d=>recover(d.wild,this.hero))){this.sfx.lamp();this.toast('已拾回 '+this.run.ash+' 余烬 · 在驿灯存入')}
      return
    }
    if(!this.safe)return this.toast('先脱离战斗，收招后再调查')
    this.track=''
    if(a.type==='hunt'&&this.rematch)return this.toast('传送至驿灯可结束残响挑战')
    if(a.type==='hunt')return notice(this,'hunt',a)
    if(a.type==='camp')return this.travel(a.i,true)
    if(a.type==='gate')return notice(this,'gate')
    const reward=this.change(d=>claim(d,a.type,a.i,this.run.hero))
    if(!reward)return
    this.sfx.lamp();this.vfx.ring(a.x,a.z,3.1,a.color,.75)
    notice(this,a.type,a,reward)
  }
  travel(id,local=false){
    if(!this.safe||![0,1,2].includes(id)||(!this.wild.camps.includes(id)&&!(local&&gap(this.hero,camps[id])<3.3)))return false
    const ash=this.run.ash
    if(!this.change(d=>rest(d,id)))return false
    for(const i of [...this.packs])this.unload(i)
    this._clearPickups();this.zones=[];this.gearVolleys=[];this.vfx.clear()
    this.rematch=false;this.echoStart=null;this.track=''
    this.restoreCamp(id);this.sfx.lamp()
    this.vfx.ring(this.hero.x,this.hero.z,3.2,0xffcc76,.86)
    if(local)notice(this,'camp',findPin('camp'+id),ash)
    else this.toast(camps[id].name+' · 已寄存 '+ash+' 余烬，药瓶补满')
    return true
  }
  openGate(sequence){
    if(!this.safe||gap(this.hero,findPin('gate0'))>3.3||!this.change(d=>unlock(d.wild,sequence)))return false
    this.world.setAct(3);this.track='boss3';this.sfx.wave()
    this.vfx.pillar(-12,62,1.3,0xffbc56,1.2)
    banner('三刻复鸣','沿北坡前往蚀月台')
    return true
  }
  tryPotion(u){
    if(this.hunt?.oath){this.toast('断药誓 · 本次回猎无法饮药',1.4);return false}
    return super.tryPotion(u)
  }
  challenge(id,slot,oath){
    if(!this.safe||this.rematch||!this.wild.slain.includes(id)||![0,1,2].includes(slot)||gap(this.hero,SPECIES[id])>3.3)return false
    this.unload(id)
    this.hunt={id,slot,oath:!!oath}
    this.spawnPack(id)
    this.toast(oath?'断药誓已立 · 离开猎场可解除':'回猎开始 · 离开猎场可撤退',3.5)
    return true
  }
  duelAgain(){
    if(!this.safe||!this.wild.won||gap(this.hero,findPin('gate0'))>3.3||this.rematch)return false
    this.unload(3);this.rematch=true;this.echoStart=null;this.track='boss3'
    this.toast('残响挑战已开启 · 进入蚀月台开始计时',4)
    return true
  }
  renew(){
    if(!this.safe||gap(this.hero,camps[this.wild.rest])>5.5||!this.change(nextCycle))return false
    this.start({charIdx:this.run.hero,allyCount:0})
    banner('烬潮再起','第 '+this.wild.cycle+' 周目 · 三刻已变')
    return true
  }
  _pollGamepad(dt){
    if(this.mode==='forge')return
    if(this.mode==='fieldbook'){
      const buttons=navigator.getGamepads?.()?.[0]?.buttons.map(b=>b.pressed)
      if(!buttons)return
      const items=[...document.querySelectorAll('#field-book button:not(:disabled)')]
      for(let i of [12,13,14,15,0,1])if(buttons[i]&&!this._prevPad[i]){
        const n=items.indexOf(document.activeElement)
        if(i===1)closeBook(this)
        else if(i===0)items[n]?.click()
        else items[(n+([12,14].includes(i)?-1:1)+items.length)%items.length]?.focus()
      }
      this._prevPad=buttons
      return
    }
    const prior=this._prevPad[8]
    super._pollGamepad(dt)
    if(!prior&&this._prevPad[8]&&this.mode==='playing')atlas(this)
  }
  togglePause(force){
    if(this.hero?.down)return
    super.togglePause(force)
    if(this.mode==='paused')document.getElementById('field-kit').textContent=this.loadout
  }
  _updateHUD(dt){SilverGame.prototype._updateHUD.call(this,dt);fieldHUD(this)}
  _promptAndMarkers(u){fieldLabels(this,u)}
  _drawMinimap(u){mini(this,u,destination(this))}
}
