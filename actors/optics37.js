import {b as Attribute} from '../l-BkoRo2O1y41P.js'
// Load in parallel with the actor, never block the campaign on a missing detail map.
export async function loadField(id){
 const stop=new AbortController(),sid=setTimeout(()=>stop.abort(),8500)
 try{
   const file=await fetch(new URL('./optics/head'+id+'.bin',import.meta.url),{signal:stop.signal})
   return file.ok?new Uint8Array(await file.arrayBuffer()):null
 }catch(_){return null}finally{clearTimeout(sid)}
}
export function attachField(g,raw){
 const rest=g.attributes.dfRest.array, n=g.attributes.position.count
 const a=new Uint8Array(n*4)
 let j=0
 if(raw)for(let i=0;i<n;i++){
    if(rest[3*i+1]<=1.225||Math.abs(rest[3*i])>=.206)continue
    a[4*i]=raw[j++];a[4*i+1]=raw[j++];a[4*i+2]=raw[j++];a[4*i+3]=raw[j++]
 }
 if(raw&&raw.length!==j){a.fill(0);j=0}
 g.userData.bio37=j/4
 g.setAttribute('field37',new Attribute(a,4,true))
}
export const switch37={value:1}
export function look37(){return !!switch37.value}
export function toggle37(){switch37.value=1-switch37.value}
if(typeof window!=='undefined')window.addEventListener('keydown',e=>{
 if(e.code==='F7'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    e.preventDefault();toggle37()
 }
})
const shared=`
varying vec4 t37;
varying vec4 x37;
varying vec3 y37;
uniform float actor37;
`
const vert=`
  mat3 joint37=mat3(normalMatrix);
  #ifdef USE_SKINNING
    joint37=joint37*mat3(skinMatrix);
  #endif
  vec2 oct37=field37.xy*2.-1.;
  vec3 tangent37=vec3(oct37,1.-abs(oct37.x)-abs(oct37.y));
  tangent37.xy-=clamp(-tangent37.z,0.,1.)*sign(tangent37.xy);
  if(field37.w<.02)tangent37=vec3(0.,-1.,-.26);
  t37=vec4(normalize(joint37*tangent37),field37.z);
  x37=vec4(normalize(joint37[0]),field37.w);
  y37=normalize(joint37[1]);
`
const lib=`
// First moment of a half-wave rectified cosine convolved with the local
// Gaussian tangent distribution. Use a narrow lobe plus a longer dermal tail.
vec3 shade38(){
 #ifdef DF_COURT37
   if(hallDynamic>.5)return vec3(1.,min(1.,hallHue[0].g/.389),min(1.,hallHue[0].b/.088));
 #endif
 return vec3(1.);
}
vec3 gauss37(float c,vec3 width){
 vec3 x=vec3(c)/width;
 vec3 d=exp(-.5*x*x);
 vec3 p=1./(1.+.2316419*abs(x));
 vec3 v=.39894228*d*p*(.31938153+p*(-.35656378+p*(1.78147794+p*(-1.82125598+1.33027443*p))));
 return max(vec3(0.),c*(c<0.?v:1.-v)+width*.39894228*d);
}
vec3 diffuse37(float c,float radius){
 vec3 sd=radius*vec3(.37,.201,.129);
 return .68*gauss37(c,sd)+.32*gauss37(c,sd*1.96);
}
float strand37(vec3 T,vec3 N,vec3 H,float tilt,float sigma){
 vec3 S=normalize(T+tilt*N);
 float u=dot(S,H);
 return exp(-.5*u*u/(sigma*sigma))*smoothstep(-.09,.54,dot(N,H));
}
`
const setup=`
  vec3 key37=normalize(mat3(viewMatrix)*vec3(-.43,.68,-.94));
  #if NUM_DIR_LIGHTS > 0
    key37=directionalLights[0].direction;
  #endif
  vec3 fill37=normalize(mat3(viewMatrix)*vec3(.6,.27,.69));
  float power37=.27;
  #ifdef DF_COURT37
    vec3 ray37=hallKeyLamp[0].xyz-hallP;
    if(dot(ray37,ray37)>.00001&&hallDynamic>.5&&hallKeyLamp[0].w>.0){
       fill37=normalize(mat3(viewMatrix)*ray37);
       power37=clamp(.52*hallKeyLamp[0].w/(dot(ray37,ray37)+.38),.16,1.12);
    }
  #endif
  float ocular37=0.;
`
// Convex cornea follows animated head basis, gaze and eyelid aperture. The
// specular image stays on the outer interface, behind the moving lash mask.
const refraction=`
  vec3 ax37=normalize(x37.xyz),ay37=normalize(y37);
  vec3 az37=normalize(cross(ax37,ay37));
  vec3 gaze37=normalize(az37+ax37*(.144*sign(p.x)+.28*dcGaze.x/radius)+ay37*.19*dcGaze.y/radius);
  vec2 side37=vec2(dot(ax37,V37),dot(ay37,V37));
  float eyeOn37=actor37*smoothstep(.03,.63,dot(V37,gaze37))*(1.-smoothstep(.22,.58,a));
  vec2 outer37=q+.245*dcGaze.xy/radius;
  // Apparent iris plane sits behind the surface.
  q+=eyeOn37*(.102*side37-.049*q*(1.-smoothstep(.0,1.27,r)));
  r=length(q);
  ocular37=hole*mask*socket;
`
const wet=`
  vec3 cn37=normalize(gaze37+ax37*(outer37.x*.671)+ay37*(outer37.y*.694));
  vec3 ref37=reflect(-V37,cn37);
  float fres37=.022+.978*pow(1.-clamp(dot(V37,cn37),0.,1.),5.);
  vec3 hv37=normalize(V37+key37);
  vec3 hw37=normalize(V37+fill37);
  float s37=.046+.29*min(.24,a);
  float moon37=exp(-max(0.,1.-dot(cn37,hv37))/(s37*s37));
  float lamp37=exp(-max(0.,1.-dot(cn37,hw37))/(s37*s37*.66));
  vec3 sky37=normalize(vec3(-.48,.31,.9));
  // Project the broad fill reflection onto the stylized corneal cap. Pure
  // sphere reflection can vanish behind the exaggerated upper eyelid.
  vec2 proj37=vec2(dot(sky37,ax37),dot(sky37,ay37));
  vec2 center37=vec2(-.245,.026)+.21*proj37+.214*side37;
  center37=clamp(center37,vec2(-.54,-.17),vec2(.18,.153));
  vec2 lensUV37=outer37-center37;
  float window37=dcAA(length(lensUV37*vec2(.94,1.11))-.141,a*.88)+
       .20*exp(-dot(lensUV37,lensUV37)/.056);
  float speck37=dcAA(length(outer37+center37*.68+vec2(-.06,.32))-.073,a);
  window37+=speck37*.62;
  float veil37=smoothstep(.11,.87,dot(ref37,ay37))*.16;
  // Refracted caustic remains on the iris plane. Attenuate the radial bands at distance.
  float detail37=1.-smoothstep(.014,.078,a);
  float arc37=(1.-smoothstep(.03,.139,abs(r-.653)))*smoothstep(-.7,.69,-q.y);
  float rim37=smoothstep(.363,.52,r)*(1.-smoothstep(.775,.869,r));
  vec2 dir37=q/max(.012,r);
  float theta37=atan(dir37.y,dir37.x+.00001);
  float twill37=cos(theta37*39.-r*9.+sin(theta37*12.))*.46+sin(theta37*63.+r*4.+sin(theta37*20.)*2.)*.32;
  lens+=eyeOn37*dcIris*rim37*shadow*(.24*arc37+detail37*(.075+.23*twill37));
  float arcF37=pow(clamp(dot(ref37,normalize(-.42*ax37+.61*ay37+.68*az37)),0.,1.),16.);
  vec3 irisArc37=dcActor.z>1.5&&dcActor.z<2.5?vec3(.14,.045,.055):vec3(.069,.10,.142);
  lens+=eyeOn37*irisArc37*arcF37;
  
  float visible37=(1.-smoothstep(1.16,1.87,r))*(.78+.22*shadow);
  glint=mix(glint,visible37*clamp(.95*moon37+.96*window37+.83*lamp37*power37,.0,1.),eyeOn37);
  vec3 irisVeil37=dcActor.z>1.5&&dcActor.z<2.5?vec3(.56,.20,.25):vec3(.38,.57,.82);
  lens=mix(lens,lens*vec3(.87,.88,.91)+irisVeil37*(veil37+.44*fres37),eyeOn37);
  float tear37=dcAA(abs(y-lower-.87)-.24,aa+.05)*bow*hole;
  shine+=eyeOn37*fade*socket*mask*hole*(
     vec3(.49,.76,1.)*visible37*(moon37+.58*window37)
    +shade38()*vec3(1.,.56,.212)*lamp37*power37*1.36
    +vec3(.26,.34,.46)*tear37*(.23+.77*smoothstep(-1.,.81,dot(cn37,hw37))));
`
const response=`
 // Bind-space field converted by the actual bone rotation above. Smoothly remove the
 // fine lobes outside the portrait range. No extra light or shadow pass.
 float head37=smoothstep(1240.,1423.,lockP.y)*(1.-smoothstep(107.,164.,abs(lockP.x)));
 float fidelity37=actor37*head37*(1.-smoothstep(3.6,10.5,length(vViewPosition)));
 vec3 nn37=normalize(vNormal);
 vec3 wo37=normalize(vViewPosition);
 float facing37=clamp(dot(wo37,nn37),0.,1.);
 float curve37=clamp((length(dFdx(nn37))+length(dFdy(nn37)))/max(.00007,length(dFdx(vViewPosition))+length(dFdy(vViewPosition)))*.0105,.1,1.26);
 float variation37=min(.114,.25*length(fwidth(t37.xyz)));
 if(fidelity37>.001){
    float ready37=step(.021,x37.a);
    float ao37=mix(.84,clamp((x37.a-.04)/.96,0.,1.),ready37);
    float thick37=mix(22.,44.*t37.w*t37.w,ready37);
    float exposed37=clamp(flesh*(1.-ocular37),0.,1.);
    if(exposed37>.001){
       float width37=.43+.65*curve37;
       float c37=dot(nn37,key37),f37=dot(nn37,fill37);
       vec3 pigment37=sqrt(max(vec3(.018),pigment));
       vec3 d37=diffuse37(c37,width37)-max(0.,c37);
       d37+=power37*shade38()*vec3(1.,.64,.37)*(diffuse37(f37,width37)-max(0.,f37));
       vec3 forward37=exp(-thick37/vec3(8.4,3.55,2.26));
       float back37=.78*max(0.,-c37)*pow(max(0.,-dot(wo37,key37)),2.)
            +power37*max(0.,-f37)*pow(max(0.,-dot(wo37,fill37)),2.);
       vec3 dermis37=outgoingLight*mix(vec3(.57,.39,.34),vec3(1.012,1.,.998),ao37);
       dermis37+=pigment37*(1.54*d37+forward37*vec3(1.04,.29,.148)*back37)*(.24+.76*ao37);
       // Replace a portion of the flat portrait fill by a wide transmitted lobe.
       float lambert37=.66*smoothstep(-.48,.94,c37)+.34*smoothstep(-.55,.98,f37);
       float ear37=pow(1.-facing37,1.6)*(.17+.83*max(0.,-c37));
       #ifdef DF_COURT37
          dermis37*=mix(vec3(.636,.592,.663),vec3(1.048,1.064,1.09),lambert37);
          float lampSide=smoothstep(-.36,.9,f37);
          float belowBrow=smoothstep(.0,.83,ao37);
          vec3 wrap=mix(vec3(.76,.818,.98),vec3(1.09,.985,.888)*mix(vec3(1.),shade38(),.33),lampSide);
          dermis37*=mix(vec3(1.),wrap,.94*hallDynamic);
          dermis37+=pigment37*vec3(.18,.067,.019)*shade38()*lampSide*belowBrow*power37*hallDynamic;
       #else
          dermis37*=mix(vec3(.789,.732,.76),vec3(1.06,1.068,1.087),lambert37);
       #endif
       dermis37+=pigment37*(vec3(.154,.035,.016)*ear37+
            vec3(.133,.058,.049)*forward37*(1.-lambert37))*(.38+.62*ao37);
       float hl37=pow(clamp(dot(nn37,normalize(fill37+wo37)),0.,1.),46.);
       float keySpec37=pow(clamp(dot(nn37,normalize(key37+wo37)),0.,1.),64.);
       dermis37+=shade38()*vec3(1.,.79,.56)*power37*hl37*.182*ao37+vec3(.122,.147,.165)*keySpec37*ao37;
       dermis37+=pigment37*vec3(.021,.015,.016)*smoothstep(.02,.44,ao37);
       outgoingLight=mix(outgoingLight,dermis37,exposed37*fidelity37);
    }
    float locks37=clamp(max(dfLocks,hair)*(1.-ocular37)*(1.-skinMask),0.,1.);
    if(locks37>.001){
       vec3 nn=normalize(mix(nn37,normal,.19));
       vec3 strip=t37.xyz-dot(t37.xyz,nn)*nn;
       vec3 T37=strip*inversesqrt(dot(strip,strip)+.00001);
       vec3 keyH=normalize(wo37+key37),lampH=normalize(wo37+fill37);
       vec3 upperH=normalize(wo37+normalize(mat3(viewMatrix)*vec3(-.36,.69,.48)));
       float sd=.079+variation37;
       float specK=strand37(T37,nn,keyH,.095,sd);
       float specL=strand37(T37,nn,lampH,.071,sd*1.14);
       float specU=strand37(T37,nn,upperH,.082,sd*1.13);
       float split37=strand37(T37,nn,keyH,-.185,sd+.105)+.54*strand37(T37,nn,upperH,-.20,sd+.093);
       float fiber37=clamp(.69+.26*broad+.24*fine,.041,1.34)*(.08+.92*ao37);
       vec3 tint37=sqrt(clamp(pigment,0.,1.));
       vec3 sheen37=(vec3(.145,.167,.234)*specK+vec3(.118,.071,.063)*specU+
              shade38()*vec3(.283,.153,.068)*specL*power37+tint37*split37*.208)*fiber37;
       float silhouette37=smoothstep(.0,.26,facing37);
       float sheenScale37=dcActor.z<.5?.060:dcActor.z<1.5?.058:dcActor.z<2.5?.045:.062;
       vec3 lock37=outgoingLight*(.47+.266*ao37)*mix(.65,1.,silhouette37)
                +sheen37*(.37+.63*silhouette37)*(sheenScale37/sd);
       outgoingLight=mix(outgoingLight,lock37,fidelity37*locks37);
    }
 }
`
function inject(s,a,b){
 if(!s.includes(a))throw Error('Missing skin shader hook '+a)
 return s.replace(a,b)
}
export function optics(s){
 s.uniforms.actor37=switch37
 const token='vFabric=fiber;vBase=dfRest;'
 s.vertexShader='attribute vec4 field37;\n'+shared+inject(s.vertexShader,token,token+vert)
 let f=shared+lib+s.fragmentShader
 f=inject(f,'inout vec3 shine,float fade){','inout vec3 shine,float fade,vec3 V37,vec3 key37,vec3 fill37,float power37,inout float ocular37){')
 f=inject(f,'float r=length(q),a=aa/radius;','float r=length(q),a=aa/radius;'+refraction)
 f=inject(f,'lens=mix(lens,',wet+'\n  lens=mix(lens,')
 f=inject(f,'float dcPixel=',setup+'\n    float dcPixel=')
 f=inject(f,'totalEmissiveRadiance,dcFade);','totalEmissiveRadiance,dcFade,normalize(vViewPosition),key37,fill37,power37,ocular37);')
 f=inject(f,'#include <opaque_fragment>',response+'\n#include <opaque_fragment>')
 s.fragmentShader=f
}
