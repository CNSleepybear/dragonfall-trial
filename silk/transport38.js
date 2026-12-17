// Cutoff fades to zero at the seventh candidate. An exact tie can never pop
// a nonzero sixth contribution in or out. No temporal state survives a replay seek.
const sat=x=>Math.max(0,Math.min(1,x))
const ramp=(lo,hi,x)=>{const y=sat((x-lo)/(hi-lo));return y*y*(3-2*y)}
export function chooseLamps(lamps,X,Z,H){
 const best=new Float64Array(7),ids=new Int16Array(7),weight=new Float64Array(6)
 const result={best,ids,weight}
 return function(cast){
  ids.fill(-1);best.fill(0)
  for(let i=0;i<lamps.length;i++){
    const l=lamps[i],r2=l[5]*l[5]
    let s=0
    for(let k=0;k<cast.length;k++){
       const {a,node}=cast[k]
       if(!node.root.visible||a.hp<=0||(a.type&&!a.halo))continue
       const d=(a.x-X-l[0])**2+(a.z-Z-l[2])**2+(H+(a.type?1.98:1.27)-l[1])**2
       if(d<r2)s+=l[3]/(.65+d)*(1-ramp(.68,1,d/r2))
    }
    if(s<=best[6])continue
    let k=6
    while(k&&best[k-1]<s){ids[k]=ids[k-1];best[k]=best[k-1];k--}
    ids[k]=i;best[k]=s
  }
  const cut=(best[2]+best[3])*.5,lo=Math.max(.47*cut,best[6]),hi=Math.max(1.53*cut,lo+.0001)
  let sum=0
  for(let k=0;k<6;k++){
     weight[k]=ramp(lo,hi,best[k])*ramp(.001,.033,best[k])
     sum+=weight[k]
  }
  const scale=3/Math.max(3,sum)
  for(let k=0;k<6;k++)weight[k]*=scale
  return result
 }
}
// All material responses receive the same linear chromaticity. Paper and
// eye highlights scatter different amounts of white around this common source.
export function flameColor(level){
 return level<29?[1,.057,.013]:[1,.389,.088]
}
export const fieldGL=/*glsl*/`
uniform sampler2D hallField38;
uniform float fieldReady38,indirect38;
vec3 layer38(vec2 uv,float y){
 vec2 tile=vec2(mod(y,8.),floor(y/8.));
 vec3 q=texture2D(hallField38,(tile*vec2(64.,112.)+uv)/vec2(512.,560.)).rgb;
 return 1.2*q*q;
}
vec3 return38(vec3 pos,vec3 N){
 if(indirect38*fieldReady38*hallOn<.5)return vec3(0.);
 vec3 p=pos+N*.183;
 vec2 q=(p.xz+vec2(10.,12.))*3.2;
 vec2 uv=clamp(q,vec2(.5),vec2(63.5,111.5));
 float y=clamp((p.y-3.28)*3.2,0.,38.9999);
 float edge=1.-smoothstep(.7,6.3,length(q-uv));
 vec3 f=mix(layer38(uv,floor(y)),layer38(uv,floor(y)+1.),fract(y));
 return edge*f/(1.+f*.54);
}
// One diffuse virtual patch on the basalt directly under the swinging lantern.
// Both cosine terms vanish on the wrong side of the receiver or emitter.
vec3 lampPatch38(vec3 p,vec3 n){
 if(indirect38*hallDynamic<.5)return vec3(0.);
 vec3 L=hallKeyLamp[0].xyz;
 float energy=hallKeyLamp[0].w;
 vec3 d=vec3(L.x,3.196,L.z)-p;
 float d2=dot(d,d);
 vec3 l=d*inversesqrt(.04+d2);
 float vis=max(0.,-l.y)*max(0.,dot(n,l)+.13);
 float edge=1.-smoothstep(3.68,4.04,abs(L.x))*smoothstep(5.94,6.17,L.z);
 return hallHue[0]*vec3(.94,.96,1.)*energy*edge*vis*1.19/((.48+d2)*(.48+pow(max(.1,L.y-3.18),2.)));
}
`
