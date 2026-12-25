const {abs,max,min,exp,sin,cos,PI}=Math
const sat=x=>max(0,min(1,x))
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const bell=(x,w)=>exp(-x*x/(w*w))
const beat=(t,start,peak,end)=>smooth(start,peak,t)*smooth(end,peak,t)
// Reference rhythm: 80 ms close, 35 ms hold, 175 ms open. Keep blinks
// independent from the slower expression filters so the lashes stay crisp.
const blinkShape=x=>x<0||x>=.29?0:x<.08?smooth(0,.08,x):x<.115?1:1-smooth(.115,.29,x)
const blinkStarts=[0,3.6,8.4,11.5,16.7,20.8]
export function blinkAt(t){
 const u=((t+2.2)%24.7+24.7)%24.7
 let value=blinkShape(u-blinkStarts[4]-.36)
 for(const start of blinkStarts)value=max(value,blinkShape(u-start))
 return sat(value)
}
// Fast saccade, a readable dwell, then a slower return; no fixed 5 s loop.
export function glanceAt(t){
 const u=((t%24.7)+24.7)%24.7
 const pulse=(start,hold,end)=>smooth(start,start+.075,u)*smooth(end,hold,u)
 return .36*pulse(4.2,4.9,5.8)-.44*pulse(12.,12.55,13.7)+.26*pulse(20.1,20.45,21.25)
}
import {installMoeFace} from './moe-face.js'
// One rest sculpt, in millimetres. Surface coordinates in dfRest stay stable under facial motion.
export function sculpt(x,y,z,X,Y,Z){
 const u=abs(x),h=y-1469,d=z-76+.0062*x*x
 const m=smooth(18,44,z)*smooth(71,50,u)*smooth(1417,1446,y)*smooth(1569,1543,y)*smooth(9,3,d)*.98
 if(m>.0001){
   const chin=bell(h+19,17)*bell(u,34)
   const jaw=bell(h+14,24)*bell(u-38,23)
   const pad=bell(h-26,17)*bell(u-38,18)
   const lip=bell(u,15),fold=bell(h+9,4)*lip
   const cheek=bell(h-7,22)*bell(u-47,19)
   const nostril=bell(h-21,3)*bell(u-4.4,2.8)
   const socket=bell(h-56,11)*bell(u-32,17)
   X+=m*x*(-.092*jaw-.040*cheek+.014*pad+.010*chin)
   Y+=m*(.65*jaw-.65*chin+.32*pad+.65*bell(u-15,6)*bell(h,8))
   Z+=m*(2.0*chin-1.30*jaw+.70*pad-1.0*socket-.50*cheek+nostril*.45)
   Z+=m*lip*(-.55*bell(h-5,4)+.25*bell(h+3,2.5)-.45*fold-.55*bell(h,1.65))
   Z-=.65*bell(u,6.4)*bell(h-25,5.3)*smooth(68,81,z)
   // A straight bridge, a small lifted tip and a quiet columella in profile.
   Z+=m*.45*bell(u,4.5)*bell(h-39,8)
   Z-=m*.45*bell(u,5.5)*bell(h-9,5)
   Y+=m*1.15*bell(u,5)*bell(h-21,4)
   Z+=m*.35*bell(h-32,12)*bell(u-30,20)
   // Keep a restrained medial brow instead of lifting the whole forehead.
   Y+=m*bell(h-71,9)*bell(u-22,12)*2.1
 }
 return [X,Y,Z]
}
const skinDeform=`
  vec3 jyP=dfRest*dcActor.x;
  float jyU=abs(jyP.x),jyH=jyP.y-1469.;
  if(jyH>-55. && jyH<108. && jyU<74. && jyP.z>16.){
    float jySurface=smoothstep(16.,48.,jyP.z)*(1.-smoothstep(3.8,9.,jyP.z-(76.-.0062*jyU*jyU)));
    float jyLower=smoothstep(-54.,-28.,jyH)*(1.-smoothstep(-9.,5.,jyH))*(1.-smoothstep(14.,59.,jyU));
    float jyFlare=exp(-pow(abs(jyH-22.)/8.,2.)-pow(abs(jyU-6.)/5.,2.));
    float jyCorner=exp(-pow(abs(jyH)/7.,2.)-pow(abs(jyU-14.5)/7.,2.));
    float jyBrow=exp(-pow(abs(jyH-72.)/9.5,2.)-pow(abs(jyU-22.)/16.,2.));
    float jyEye=exp(-pow(abs(jyH-46.)/8.,2.)-pow(abs(jyU-36.)/16.,2.));
    float jyTilt=jyBrow*(.0022*jyB.y*sign(jyP.x)-.0067*jyA.y+.0041*jyB.z);
    transformed.x+=jySurface*sign(jyP.x)*(.0027*jyCorner*jyA.x+.00125*jyFlare*jyB.x-.0019*jyBrow*jyA.y);
    transformed.y+=jySurface*(jyTilt*.62+.0018*jyEye*jyA.w+jyCorner*(.0022*jyA.z+.0013*max(0.,jyA.z-.10)+.0011*jyB.y*sign(jyP.x))-.0042*jyLower*jyA.x);
    transformed.z+=jySurface*(-.0018*jyLower*jyA.x+.0009*jyEye*jyA.w-.0012*jyCorner*jyA.y);
  }
  if(jyP.y>1435.&&jyP.y<1650.){
    float jyTip=smoothstep(1435.,1478.,jyP.y)*(1.-smoothstep(1482.,1637.,jyP.y));
    float jyOut=max(smoothstep(8.,17.,jyP.z-(76.-.0062*jyU*jyU)),1.-smoothstep(-90.,-61.,jyP.z));
    jyOut=max(jyOut,smoothstep(72.,96.,jyU));
    float jyFree=jyTip*jyOut;
    transformed.x+=.010*jyC.x*jyFree;
    transformed.z+=.009*jyC.y*jyFree*(1.-smoothstep(-16.,41.,jyP.z));
    transformed.y+=.004*jyC.z*jyFree;
  }
`
const lips=`
  if(x<24. && abs(y-1469.)<15. && p.z>50.){
    float part=jyA.x;
    float width=14.5+.72*part+.85*jyA.y;
    float u=x/width,curve=max(0.,1.-u*u);
    float peak=exp(-pow(abs(u-.31)*5.2,2.));
    float l=y-1469.+(-.15-1.24*jyA.z)*u*u-.32*p.x/width-.57*jyB.y*p.x/width;
    float factor=(1.-smoothstep(.77,1.18,u))*smoothstep(54.,67.,p.z);
    float natural=(1.-smoothstep(11.,24.,x))*(1.-smoothstep(4.,11.,abs(y-1469.)))*smoothstep(58.,70.,p.z);
    base=mix(base,dcSkin*vec3(.966,.925,.954),natural*.39);
    float high=(.52+.25*peak+.38*part)*curve;
    float low=(-.22-3.40*part)*curve;
    float lipMask=dcAA(max(l-high-2.24*curve,low-l-3.45*curve),aa+1.1);
    vec3 wine=mix(vec3(.60,.137,.143),vec3(.86,.293,.27),smoothstep(-.6,2.,high-l));
    base=mix(base,wine,lipMask*factor*.42);
    float shade=dcAA(max(l-high+.43*curve,low-l+.27*curve),aa+.16);
    float line=dcAA(abs(l-.22*curve)-.45*curve,aa+.28);
    float tooth=dcAA(abs(l-high+1.24)-(.24+1.16*jyA.y)*curve,aa+.2)*smoothstep(.2,.62,part)*(1.-smoothstep(.56,.88,u));
    vec3 inside=mix(vec3(.048,.004,.011),vec3(.29,.035,.048),pow(max(0.,smoothstep(.2,6.,-l)),2.));
    vec3 mouth=mix(inside,vec3(.93,.703,.599),tooth);
    base=mix(base,mouth,factor*max(line*.55,shade*.90));
    float sparkle=dcAA(abs(l-low+1.38)-.39,aa+.28)*smoothstep(.64,.96,curve)*(.8+.2*cos(1.8*p.x));
    shine+=fade*factor*sparkle*vec3(.089,.045,.037);
    return base;
  }
`
const tint=`
   float jyDistance=1.-smoothstep(2.,6.,length(vViewPosition));
   float jySkin=dfFace*jyDistance;
   float jyHigh=smoothstep(-.46,.95,dot(normalize(vNormal),normalize(vec3(-.32,.79,.72))));
   float jyApple=exp(-dot(cheeks*1.14,cheeks*1.14));
   float jyBridge=exp(-pow(abs(lockP.x)/5.8,2.)-pow(abs(lockP.y-1494.)/6.,2.));
   float jyNostril=exp(-pow(abs(abs(lockP.x)-4.)/2.2,2.)-pow(abs(lockP.y-1489.)/1.66,2.));
   float jyLipShade=exp(-pow(abs(lockP.x)/9.6,2.)-pow(abs(lockP.y-1459.)/2.94,2.));
   vec3 jyTone=outgoingLight*mix(vec3(.94,.90,.92),vec3(1.045,1.025,1.005),jyHigh);
   jyTone*=1.-vec3(.24,.34,.36)*jyNostril-vec3(.058,.112,.095)*jyLipShade;
   jyTone*=1.-vec3(.008,.060,.040)*jyApple*(1.+.6*jyB.x);
   jyTone+=jyBridge*vec3(.12,.072,.048)+jyApple*vec3(.020,.003,.005);
   float jyFringe=smoothstep(1511.,1567.,lockP.y+.18*abs(lockP.x));
   jyTone*=1.-vec3(.12,.20,.19)*jyFringe;
   outgoingLight=mix(outgoingLight,jyTone,jySkin);
   float jyArc=exp(-pow(abs(lockP.y-1580.+.003*lockP.x*lockP.x)/15.,2.));
   float jyRim=pow(graze,3.5);
   vec3 jyGarnet=outgoingLight*vec3(.72,.50,.56)+max(pigment,vec3(.0))*vec3(.072,.028,.026);
   jyGarnet+=vec3(.065,.017,.011)*jyArc*(.7+.3*broad)*(.25+.75*jyHigh);
   jyGarnet+=vec3(.168,.036,.007)*jyRim*(.16+.84*jyHigh);
   outgoingLight=mix(outgoingLight,jyGarnet,clamp(dfLocks*jyDistance,0.,1.));
`
function repl(s,a,b){
 if(!s.includes(a))throw Error('Jinyu shading anchor '+a)
 return s.replace(a,b)
}
export function expression(skin,contact){
 const A=new Float32Array(4),B=new Float32Array(4),C=new Float32Array(4)
 const mat=skin.material,orig=mat.onBeforeCompile
 mat.customProgramCacheKey=()=> 'jinyu-30-performance'
 const declaration='uniform vec4 jyA,jyB,jyC;\n'
 mat.onBeforeCompile=function(s,r){
    orig.call(this,s,r)
    // Restore the garnet iris from the character art instead of amber eye tint.
    s.uniforms.dcIris?.value.setHex(0xC85762)
    Object.assign(s.uniforms,{jyA:{value:A},jyB:{value:B},jyC:{value:C}})
    let vs=s.vertexShader,fs=s.fragmentShader
    const start=vs.indexOf('if(dcP.y>1410.'),end=vs.indexOf('#include <morphtarget_vertex>',start)
    if(start<0||end<0)throw Error('Jinyu vertex hook')
    vs=vs.slice(0,start)+skinDeform+vs.slice(end)
    const first=fs.indexOf('float part=dcMood.x;'),last=fs.indexOf('vec4 ends=p.x',first)
    if(first<0||last<0)throw Error('Jinyu fragment hook')
    fs=fs.slice(0,first)+lips+fs.slice(last)
    fs=repl(fs,'float scrunch=dcGaze.w;','float scrunch=clamp(.05+.2*dcGaze.w+.58*jyA.y*(1.-.72*jyB.w)+.19*jyA.w,0.,1.);')
    fs=repl(fs,'float close=clamp(dcGaze.z+.038+.026*dcPulse.w,0.,1.);','float close=clamp(max(dcGaze.z-.22*jyA.y,jyB.w)+.032+.043*jyB.x,0.,1.);')
    fs=repl(fs,'float top=line+arch.x*bow*eyeOpen,low=line-arch.y*bow*eyeOpen;','line+=.62*(1.-v)*(1.-.73*jyA.y);float top=line+(arch.x-.43+.68*jyB.z)*bow*eyeOpen,low=line-arch.y*bow*eyeOpen;')
    fs=repl(fs,'(.447+.108*dcPulse.y)','(.477+.049*dcPulse.y-.068*jyA.y)')
    fs=repl(fs,'dcIris*crescent*(.16+.68*dcMood.z)','dcIris*crescent*(.28+.63*jyA.y+.77*dcMood.z)')
    fs=repl(fs,'vec2 uv=vec2(p.x-sign(p.x)*arch.z,y-arch.w)-dcGaze.xy;', 'vec2 uv=vec2(p.x-sign(p.x)*arch.z,y-arch.w)-dcGaze.xy-vec2(jyC.w,.055+.20*jyA.y);')
    fs=repl(fs,'float shadow=smoothstep(.38,4.7,upper-y);','float shadow=smoothstep(.26,6.9,upper-y);')
    fs=repl(fs,'(.38+1.49*v+.66*bow)','(.38+1.49*v+.71*bow)')
    fs=repl(fs,'vec3 lens=mix(white','glint+=.56*dcAA(length(reflection-vec2(-.16,.34))-.065,a);vec3 lens=mix(white')
    fs=repl(fs,'outgoingLight+=vec3(1.,.46,.22)*sting',tint+'\n outgoingLight+=vec3(1.,.46,.22)*sting')
    s.vertexShader=declaration+vs;s.fragmentShader=declaration+fs
    installMoeFace(s,2,{A,B})
 }
 const state={A,B,C};skin.userData.performance=state
 let vx=0,vy=0,last=0,spent=0
 function update(dt,t,a,hit,go,speed,phase,spin){
   if(dt<=0)return
   const touch=contact||{},poke=touch.poke||0,pat=max(touch.pat||0,touch.afterglow||0),press=touch.press||0,hold=touch.hold||0
   const u=a.phase||0,key=a.state,atk=key==='light'||key==='heavy'||key==='skill'
   const exertion=atk?(key==='light'?.7:1):0
   const pose=exertion*beat(u,.01,hit*.82,hit+.17)
   const fire=exertion*beat(u,hit-.16,hit+.03,.90)
   const rest=exertion*beat(u,hit+.02,hit+.26,1)
   const hurt=key==='hurt'?beat(u,-.04,.21,.96):0,dead=key==='dead'?1:0
   const guard=key==='parry'?beat(u,0,.3,1):0
   const wind=go*sat(speed/6),sigh=.5+.5*sin(2.24*t+.32)
   spent=max(spent*exp(-dt*1.04),fire,wind*.88,hurt)
   const fatigue=max(spent,.7*(1-sat((a.sta??100)/(a.maxSta||100))))
   function damp(arr,i,target,rate,release=rate){arr[i]+=(target-arr[i])*(1-exp(-(target>arr[i]?rate:release)*dt))}
   damp(A,0,sat(.68*(.010+.030*sigh+.21*wind+.62*fire+.13*rest+.17*fatigue*sigh+.39*hurt+.38*poke)),34,16)
   const calm=(1-exertion)*(1-hurt)*(1-dead)*(1-wind)
   damp(A,1,sat(.70*(.025+.035*calm+.21*wind+.81*pose+.84*fire+.61*guard+.18*hurt+.62*pat+.18*hold)),30,14)
   damp(A,2,.100+.025*sin(t*1.8)+.035*calm+.68*pat+.16*hold-.16*poke-.30*pose-.46*fire-.19*rest-.43*hurt-.19*wind,24,17)
   damp(A,3,.48*fire+.30*hurt+.28*pose+.06*wind,26,18)
   damp(B,0,fatigue,8);damp(B,1,.13*sin(t*1.3)-.48*pose+.32*rest+.12*(touch.side||0)*pat,14,10)
   damp(B,2,.11+.35*hurt+.38*rest+.12*poke-.025*pat+.055*sin(t*1.37),18,13)
   damp(B,3,max(dead,.82*hurt,.54*beat(u,hit+.06,hit+.14,hit+.265)*exertion,.56*poke),40)
   const look=glanceAt(t),focused=a.lock?.hp>0||press>.05?1:0
   damp(C,3,(1-dead)*(1-hurt)*(.20*min(6,max(-6,spin))*(1-.65*focused)+.65*look*(1-wind)*(1-focused)-.36*pose+.16*(touch.side||0)*press),26,16)
   const swing=spin*.13+.32*pose-.71*fire+.05*sin(1.72*t)
   const n=max(1,Math.ceil(min(dt,.12)*100)),h=min(dt,.12)/n
   for(let i=0;i<n;i++){
      vx+=h*(204*(swing-C[0])-15*vx);C[0]+=vx*h
      vy+=h*(177*(.61*wind+.55*fire-C[1])-14*vy);C[1]+=vy*h
   }
   C[2]=.14*sin(t*2.53)+.56*wind*sin(phase*4*PI-.62)+.35*fire+.078*vy
 }
 return {update,state}
}
