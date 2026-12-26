import * as T from '../l-BkoRo2O1y41P.js'

export const hazardNames=['冰裂 · 横移或 X 跳跃','落火 · 将敌人引入红莲','逆潮 · 退至环外或贴近星核']
const color=[0x87eaff,0xff633c,0xdc92ff]
const TAU=Math.PI*2
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function mark(zone,u,turn) {
  const a=turn*2.399+u.yaw
  const x=u.x,z=u.z
  if(zone===0)return {zone,x,z,a,life:1.98}
  if(zone===1)return {zone,x,z,a,life:2.34}
  // The player begins in the dangerous band, even along the edge of the arena.
  const inward=Math.hypot(x,z)>10?Math.atan2(-x,-z):a
  return {zone,x:x+Math.sin(inward)*4.8,z:z+Math.cos(inward)*4.8,a:0,life:2.52}
}
export function inside(h,u) {
  if(h.zone===0)return (u.jumpHeight||0)<.16 && Math.abs((u.x-h.x)*Math.cos(h.a)-(u.z-h.z)*Math.sin(h.a))<=2
  const d=gap(h,u)
  return h.zone===1?d<=3.25:d>=2.8&&d<=6.8
}
function ring(parent,inner,outer,color,alpha=1,segments=80,y=.085){
  const geo=inner?new T.a9(inner,outer,segments):new T.q(outer,segments)
  const m=new T.c(geo,new T.g({color,transparent:true,opacity:alpha,depthWrite:false,side:2}))
  m.rotation.x=-Math.PI/2;m.position.y=y;parent.add(m)
  return m
}
function shard(parent,c,x,y,z){
  const m=new T.c(new T.a8(.32,0),new T.g({color:c,transparent:true,depthWrite:false}))
  m.position.set(x,y,z);parent.add(m)
  return m
}
export class Omens {
  constructor(scene,r,drop){
    this.root=new T.G();scene.add(this.root)
    this.zone=r.zone;this.h=null;this.turn=0;this.time=0
    this.delay=7.5;this.between=(r.mod===3?7.8:11.5)-.75*(r.depth-1)
    this.sigil=new T.G();this.root.add(this.sigil);this.sigil.visible=false
    const c=color[r.zone], f=this.sigil
    if(r.zone===0){
      // Three's plane is local XY before the -90° rotation; scale X is the hit width.
      const block=(w,x,alpha)=>{
        const p=ring(f,0,1,c,alpha,4)
        p.geometry.rotateZ(Math.PI/4)
        p.scale.set(w*Math.SQRT2/2,45*Math.SQRT2,1);p.position.x=x
        return p
      }
      this.fill=block(4,0,.25)
      block(.07,-2,.9);block(.07,2,.9)
      this.pulse=block(4,0,.4)
    }else{
      const b=r.zone===1,e=b?3.25:6.8
      this.fill=ring(f,b?0:2.8,e,c,.22)
      if(!b)ring(f,2.76,2.83,0xb7ffff)
      ring(f,e-.07,e,c)
      this.pulse=ring(f,e-.1,e,c,.8,80,.093)
      this.core=ring(f,.67,.73,b?0xffd290:0xb7ffff,.86,b?6:5)
      ring(f,.51,.55,b?0xffd290:0xb7ffff,.86,b?6:5).geometry.rotateZ(.52)
    }
    if(r.mode===2){
      this.altar=new T.G();this.root.add(this.altar)
      this.base=ring(this.altar,4.94,5,0xffcd76,.96)
      ring(this.altar,4.81,4.84,0xffda93,.66)
      ring(this.altar,1.06,1.12,0xffcc77,1,6)
      this.fire=shard(this.altar,0xffd083,0,1.4,0)
      for(let i=0;i<6;i++){
        const a=TAU*i/6
        shard(this.altar,0xffecbc,Math.sin(a)*.85,.37,Math.cos(a)*.85).scale.set(.19,.95,.19)
      }
    }
    if(drop&&r.zone===drop.zone){
      this.ghost=new T.G();this.root.add(this.ghost)
      this.ghost.position.set(drop.x,0,drop.z)
      this.spark=shard(this.ghost,0x6efde8,0,1,0);this.spark.scale.set(.6,1.32,.6)
      ring(this.ghost,.9,.95,0x8afbea,.88,6)
      ring(this.ghost,.68,.72,0x8afbea,.8,6).geometry.rotateZ(.55)
      this.ray=shard(this.ghost,0x42ffe2,0,2,0);this.ray.scale.set(.32,6,.32);this.ray.material.opacity=.5
    }
  }
  reset(){
    this.sigil.visible=false;this.h=null;this.delay=7.5
  }
  tick(g,u,dt,active) {
    this.time+=dt
    if(this.ghost){
      this.ghost.visible=!!g.drop
      this.ghost.rotation.y+=dt
      this.spark.position.y=1+Math.sin(this.time*3)*.17
    }
    if(this.altar){
      this.altar.rotation.y+=dt*.5
      this.fire.position.y=1.5+.12*Math.sin(this.time*5)
      this.fire.scale.set(.68,1.2+g.flame*.014,.68)
      this.base.material.color.setHex(g.intruders?0xff694b:0xffcf66)
    }
    if(!active){this.reset();return}
    this.delay-=dt
    if(!this.h&&this.delay<=1e-8){
      this.h=mark(this.zone,u,++this.turn)
      this.sigil.position.set(this.h.x,0,this.h.z)
      this.sigil.rotation.y=this.h.a
      this.sigil.visible=true
      this.delay=this.h.life
      g.sfx.ui()
    }
    if(!this.h)return
    const h=this.h,p=1-this.delay/h.life
    this.fill.material.opacity=.13+.2*p+.06*Math.sin(16*p)
    if(this.zone===0)this.pulse.scale.x=Math.max(.03,2.828*(1-p))
    else {
      this.pulse.scale.setScalar(this.zone===1?p:(2.8+4*p)/6.8)
      this.core.rotation.z=this.time
    }
    if(this.delay>1e-8)return
    this.h=null;this.delay=this.between;this.sigil.visible=false
    const c=color[h.zone]
    g.vfx.ring(h.x,h.z,[1.9,3.25,6.8][h.zone],c,.54)
    g.vfx.sparks(h.x,.36,h.z,c,32,5,.55)
    g.sfx.heavy()
    if(h.zone===1)for(const e of g.enemies){
      if(e.hp>0&&inside(h,e))g._damageEnemy(e,115,45,null,c)
    }
    if(inside(h,u))g.damageUnit(u,22,null)
  }
}
