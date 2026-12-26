import * as T from '../l-BkoRo2O1y41P.js'
import {ground,roadside,rng,ease,stream,arenas,trees} from './land44-ground.js'
import {shadowGLSL} from './land45-surfaces.js'

// Two tufts in one atlas. Curve the silhouette, tapering to hairline tips.
// The neutral atlas tint is combined with local climate and canopy shadow.
function shoots(){
  const canvas=document.createElement('canvas'),rand=rng(356801)
  canvas.width=512;canvas.height=256
  const c=canvas.getContext('2d')
  for(let side=0;side<2;side++){
    for(let i=0;i<43;i++){
      const x=45+rand()*163+side*256
      const plume=side&&i%10===0,tip=plume?48+rand()*42:69+rand()*149
      const dx=rand()*78-32,w=1.2+rand()*3.21
      const light=.46+rand()*.48
      for(let k=0;k<10;k++){
        const t=k*.1
        const a=x+dx*t*t,b=x+dx*(t+.1)*(t+.1)
        const y=256+(tip-256)*t,z=256+(tip-256)*(t+.1)
        const fade=light*(.18+.81*t)
        c.fillStyle='rgb('+[Math.round(fade*305),Math.round(fade*272),Math.round(fade*221)].join(',')+')'
        c.beginPath()
        c.moveTo(a,y);c.lineTo(b,z-.44);c.lineTo(b+(.9-t)*w+.58,z-.44);c.lineTo(a+(1-t)*w+.58,y)
        c.fill()
      }
      if(plume){
        c.save()
        c.translate(x+dx,tip)
        c.rotate(.19+dx*.009)
        c.fillStyle='#fff6d0'
        for(let j=0;j<15;j++){
          const v=j/26
          c.beginPath()
          c.ellipse((rand()-.5)*5*(1.-v),-v*35,.86,5.91,.66-rand(),0,7)
          c.fill()
        }
        c.restore()
      }
    }
  }
  const map=new T.a7(canvas)
  map.anisotropy=2
  return map
}

export function meadow(root,ctx){
  const rand=rng(64439)
  const mat=new T.g({map:shoots(),side:T.D,vertexColors:true,alphaTest:.34})
  mat.onBeforeCompile=s=>{
    s.uniforms.weatherTime=ctx.clock;s.uniforms.stepAt=ctx.focus;s.uniforms.wildShade=ctx.shade.texture
    s.vertexShader='uniform float weatherTime;uniform vec3 stepAt;varying vec3 glade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float along=uv.y*uv.y;
      vec2 diff=position.xz-stepAt.xz;
      float push=1.-smoothstep(.11,.76,length(diff));
      float wave=sin(.52*position.x+.63*position.z-weatherTime*2.4);
      float wavelet=cos(position.x*2.1+weatherTime*3.);
      float gust=.45+.42*sin(position.x*.18+position.z*.22-weatherTime*1.9);
      transformed.xz+=along*(vec2(1.,.61)*(.051+wave*(.081+gust*.13)+.03*wavelet)+diff*.77*push);
      transformed.y-=along*.19*push;
      glade=vec3(position.xz,1.+.66*gust*along);
    `)
    s.fragmentShader=shadowGLSL+'\nvarying vec3 glade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float sun=wildSun(glade.xy);
      diffuseColor.rgb*=mix(vec3(.35,.43,.51),vec3(1.42,1.24,1.1),sun)*glade.z;
    `)
  }
  const c=new T.C()
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const pts=[],rgb=[],uv=[],idx=[]
    const count=ctx.rich?2030:1040
    for(let n=0;n<count;n++){
      let x=(i-2+rand())*51,z=(j-2+rand())*52
      if(n%2===0&&j===0&&(i===1||i===2)){
        x=(i===1?-1:1)*(1+rand()*11)
        z=-72+rand()*32
      }
      const h=ground(x,z),d=roadside(x,z)
      if(h<.015||d<1.55||z>68||arenas.some(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<r*r))continue
      const bank=Math.abs(z-stream(x))<7,red=x<-21&&z<22,wet=x>25&&z<34
      const plume=bank||rand()<.21
      const grass=bank?0x88a499:red?0x99553d:wet?0x789985:z>29?0x8b96b6:z<-32?0xc3a35d:0x8f9f62
      const color=plume?(wet?0xc4dfdb:red?0xe1a261:0xe8ce94):grass
      const mass=.89+.25*Math.sin(.77*x+.82*z)+.22*Math.cos(z*1.21-x*.6)
      const tall=(.38+.42*rand())*(bank?1.52:plume?1.41:1)*ease(1.29,2.97,d)*mass
      const w=.38+rand()*.39,a=rand()*3.14
      c.set(color).multiplyScalar(.62+.54*rand())
      const u=plume?.5:0
      for(let b=0;b<2;b++){
        const dx=Math.cos(a+1.54*b)*w,dz=Math.sin(a+1.54*b)*w
        const start=pts.length/3
        for(let side of [-1,1]){
          const xx=x+side*dx,zz=z+side*dz,y=ground(xx,zz)-.105
          pts.push(xx,y,zz,xx,y+tall,zz)
          uv.push(u+(side+1)*.25,0,u+(side+1)*.25,1)
          rgb.push(c.r*.3,c.g*.38,c.b*.48,c.r*1.21,c.g*1.12,c.b)
        }
        idx.push(start,start+1,start+2,start+2,start+1,start+3)
      }
    }
    const geo=new T.B()
    geo.setAttribute('position',new T.o(pts,3))
    geo.setAttribute('color',new T.o(rgb,3))
    geo.setAttribute('uv',new T.o(uv,2))
    geo.setIndex(idx)
    const m=new T.c(geo,mat)
    m.name='浮芒'
    root.add(m)
  }
  // Blow fallen leaves down the prevailing wind, following the terrain.
  const pts=[],rgb=[],geo=new T.B()
  for(const [x,z,s] of trees){
    for(let j=0;j<41;j++){
      const u=x+rand()*12*s-3*s,v=z+rand()*9*s-4*s
      const y=ground(u,v)+.019
      if(y<.07)continue
      const a=rand()*6.28,r=.035+rand()*.104
      const dx=Math.cos(a)*r,dz=Math.sin(a)*r
      c.set(x<0?0xb94828:0xd49a4b).multiplyScalar(.42+rand()*.85)
      for(const b of [-.44,.41]){
        pts.push(u-dx,y,v-dz,u+dx,y+.023,v+dz,u+dz*b,y+.011,v-dx*b)
        rgb.push(c.r,c.g,c.b,c.r*.55,c.g*.57,c.b*.64,c.r*.79,c.g*.81,c.b*.91)
      }
    }
  }
  geo.setAttribute('position',new T.o(pts,3))
  geo.setAttribute('color',new T.o(rgb,3))
  const litter=new T.c(geo,new T.z({vertexColors:true,side:T.D}))
  litter.name='风积枫屑';litter.receiveShadow=true;root.add(litter)
}
