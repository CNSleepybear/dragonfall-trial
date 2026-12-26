import {v as Vector4,B as Geometry,o as Float,c as Mesh,j as Shader,A as Add,D as Both} from '../l-BkoRo2O1y41P.js'
import {elevation,smooth} from './land.js'

// Project onto the actual ground, paving and brass dial. An inclined road
// cannot swallow this marking like it could a horizontal decal. The attack
// axis comes from the simulation, not the smoothed model orientation.
export function windField(){
  return {
    origin:{value:new Vector4(0,0,0,1)}, // x,z, forward x,z
    hit:{value:new Vector4(0,0,0,0)}, // radius, arc limit, phase, flash
    state:{value:new Vector4(0,0,0,0)} // phase two, four lobes, follow-through, bells
  }
}

export function projectWind(s,wind){
  Object.assign(s.uniforms,{windOrigin:wind.origin,windHit:wind.hit,windState:wind.state})
  s.fragmentShader='uniform vec4 windOrigin,windHit,windState;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 courtPoint=cameraPosition-vec3(vec4(vViewPosition,0.)*viewMatrix);
    vec2 flagstone=courtPoint.xz+vec2(157.,169.);
    float courtRadius=length(flagstone);
    if(courtRadius<10.){
      float a=atan(flagstone.y,flagstone.x);
      float v=cos(12.*a);
      float inlay=abs(courtRadius-(4.9+2.57*v));
      float rays=pow(max(0.,cos(24.*a)),18.);
      float rosette=exp(-inlay*8.)*.33+.072*exp(-inlay*.91)+rays*.038;
      rosette+=.25*exp(-abs(courtRadius-8.3)*26.)+.13*exp(-abs(courtRadius-4.55)*28.);
      float focus=smoothstep(1.3,3.6,courtRadius)*(1.-smoothstep(7.6,9.8,courtRadius));
      vec3 dye=mix(vec3(1.,.49,.117),vec3(.094,.73,1.),.5+.49*cos(6.*a));
      dye=mix(dye,vec3(1.,.24,.04),windState.x*.75);
      outgoingLight+=dye*focus*rosette*(.35+windState.w*.37)*(windHit.x>0.?.38:1.);
    }
    if(windHit.x>0.){
      vec2 d=courtPoint.xz-windOrigin.xy;
      float r=length(d),along=dot(d,windOrigin.zw);
      float side=dot(d,vec2(windOrigin.w,-windOrigin.z));
      float reach=windHit.x-r;
      float axis=windState.y>.5?max(abs(along),abs(side)):along;
      float inside=axis-windHit.y*r;
      if(windState.y<.5&&r<.65)inside=.65-r;
      if(windHit.y<-.999)inside=1.;
      // When Fourfold Wind stops tracking (23% of wind-up), reveal a
      // double silver feather on each clear diagonal. Never mark these
      // while the attack is turning, during the hit, or outside its radius.
      if(windState.y>.5&&windState.z==0.&&inside<0.&&reach>.0&&windHit.z>=.23){
        float gap=abs(abs(along)-abs(side))*.70710678;
        float lane=1.-smoothstep(.02,.38,gap);
        float signal=smoothstep(.23,.32,windHit.z);
        float lengthMask=smoothstep(.81,1.52,r)*smoothstep(.0,.62,reach);
        float spacing=abs(fract((r+.82*gap-.38*windHit.z)*.71)-.5);
        float glyph=1.-smoothstep(.023,.06,spacing);
        vec3 glimmer=vec3(.057,.48,.55)*lane*signal*lengthMask;
        outgoingLight+=glimmer*(.12+.89*glyph)*smoothstep(.08,.31,-inside);
      }
      if(min(inside,reach)>=0.){
        float u=r/windHit.x,life=windHit.z;
        float rim=exp(-reach*29.)+exp(-inside*68.);
        float sweep=exp(-abs(u-life)*67.);
        float glint=windState.z>0.?1.:windHit.w;
        float bar=pow(max(0.,axis/max(.01,r)),82.);
        // Short crossbars in danger, chevrons only in the open lanes.
        float ticks=smoothstep(.86,.99,cos(8.7*r))*bar;
        vec3 tint=mix(vec3(1.,.048,.016),vec3(1.,.43,.063),glint);
        float edge=.62*rim+.63*sweep+.37*ticks+.11*bar;
        float fill=.16+.21*life+.069*cos(15.*u-12.*life);
        // A second rim lands at the start of the parry window, keeping
        // the change legible even when red and gold are hard to separate.
        if(glint>.5&&windState.z==0.){
          edge+=.58*exp(-abs(reach-.145)*53.);
          fill+=.095*bar;
        }
        if(windState.z>0.){
          edge+=1.63*exp(-abs(u-windState.z)*19.);
          fill+=bar;
        }
        outgoingLight=mix(outgoingLight,outgoingLight*.36+tint*(fill+edge*1.65)+vec3(.34,.2,.05)*glint*rim,1.-smoothstep(.35,1.,windState.z));
      }
    }
    #include <opaque_fragment>`)
}

// Split silk-like arcs radiate out from four axes. Ribbons are sampled on
// the terrain and collapse in recovery. They do not spawn secondary hits.
export function windBlades(parent,field){
  const geometry=new Geometry(),steps=29,lanes=4*7,indices=[],uv=[]
  const vertices=new Float(new Float32Array(lanes*(steps+1)*6),3)
  for(let i=0;i<lanes;i++)for(let j=0;j<=steps;j++){
    const a=(i*(steps+1)+j)*2
    uv.push(j/steps,-1,j/steps,1)
    if(j)indices.push(a-2,a-1,a,a,a-1,a+1)
  }
  geometry.setAttribute('position',vertices)
  geometry.setAttribute('uv',new Float(uv,2))
  geometry.setIndex(indices)
  const material=new Shader({
    transparent:true,depthWrite:false,blending:Add,side:Both,forceSinglePass:true,
    uniforms:{life:{value:0}},
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float life;
    void main(){
      float core=exp(-6.8*abs(st.y)),fade=sin(st.x*3.14159)*(1.-life);
      vec3 c=vec3(1.,.046,.009)*(.82-abs(st.y)*.8)+vec3(5.,2.3,.6)*core;
      gl_FragColor=vec4(c*fade,1.);
    }`})
  const mesh=new Mesh(geometry,material)
  mesh.name='悬月关 · 四方断风'
  mesh.frustumCulled=false
  mesh.renderOrder=3
  parent.add(mesh)
  return game=>{
    const b=game.enemies.find(a=>a.keeper==='spire')
    const phase=field.state.value
    const hit=field.hit.value
    const bells=Number(!!game.realm.maple)+Number(!!game.realm.reed)
    const active=b?.hp>0&&b.attack
    const gust=active?.kind==='gust'
    const cut=gust&&b.state==='skill'&&b.age<.48
    mesh.visible=!!cut
    phase.set(b?.stage===2&&b.hp>0?smooth(0,.75,game.time-b.windStart):0,Number(gust),cut?Math.max(.001,b.age/.48):0,bells)
    if(!active||b.state!=='windup'&&!cut){hit.x=0;return}
    field.origin.value.set(b.x,b.z,Math.sin(b.yaw),Math.cos(b.yaw))
    hit.set(active.range,Math.cos(active.arc*.5),cut?1:b.phase,b.duration-b.age<=.25?1:0)
    if(!cut)return
    const t=phase.z
    material.uniforms.life.value=t
    let j=0
    for(let i=0;i<lanes;i++){
      const k=i%7,axis=b.yaw+Math.floor(i/7)*Math.PI/2
      for(let n=0;n<=steps;n++){
        const u=n/steps
        const r=.34+(active.range-.34)*(.31+.69*u)*(1-(1-t)**7)
        const a=axis+active.arc*((k-3)*.115+(u-.5)*.23)
        const x=b.x+r*Math.sin(a),z=b.z+r*Math.cos(a)
        const y=elevation(x,z)+.15+(.21+.14*k)*(1-u)+Math.sin(u*2.86)*(.22+.11*k)*t*2.1
        const w=Math.sin(Math.PI*u)*(k===3?.21:.079)*(1-t)
        vertices.setXYZ(j++,x,y-w,z)
        vertices.setXYZ(j++,x,y+w,z)
      }
    }
    vertices.needsUpdate=true
  }
}
