// Keep the HDR scene linear until the existing display transform. Bloom is paid for
// only in high mode. The same quarter resolution target is reused after pass 3.
import {p as Vector2} from '../l-BkoRo2O1y41P.js'
export function supportedSamples(renderer,hdr){
  const gl=renderer.getContext()
  try{
    return [hdr?gl.RGBA16F:gl.RGBA8,gl.DEPTH_COMPONENT24].every(fmt=>
      Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)).includes(4))
  }catch{return false}
}
export function countSamples(available,settings,w,h){
  return available && settings.msaa!==false && w*h<=2500000 ? 4 : 2
}
export function dualKawase(program){
  return program({src:{value:null},nearField:{value:null},texel:{value:new Vector2()},stage:{value:0}},
  /* glsl */`
  uniform sampler2D src,nearField;
  uniform vec2 texel;
  uniform int stage;
  vec3 fetchSafe(vec2 uv){
    vec3 rgb=texture2D(src,uv).rgb;
    if(any(isnan(rgb))||any(isinf(rgb)))return vec3(0.);
    rgb=clamp(rgb,0.,4.25);
    if(stage>0)return rgb;
    float l=dot(rgb,vec3(.32,.55,.13));
    float intensity=.54*l+.46*max(rgb.r,max(rgb.b,rgb.g));
    return rgb*smoothstep(.56,1.53,intensity);
  }
  void main(){
    vec2 d=texel*(stage<3?.82:.68);
    vec3 sum;
    if(stage<3){
      sum=fetchSafe(v)*4.;
      sum+=fetchSafe(v+d)+fetchSafe(v-d)+fetchSafe(v+vec2(d.x,-d.y))+fetchSafe(v+vec2(-d.x,d.y));
      sum*=.125;
    }else{
      sum=fetchSafe(v+vec2(2.*d.x,0.))+fetchSafe(v-vec2(2.*d.x,0.))
         +fetchSafe(v+vec2(0.,2.*d.y))+fetchSafe(v-vec2(0.,2.*d.y));
      sum+=2.*(fetchSafe(v+d)+fetchSafe(v-d)+fetchSafe(v+vec2(d.x,-d.y))+fetchSafe(v+vec2(-d.x,d.y)));
      sum/=12.;
      if(stage==4)sum=mix(sum,texture2D(nearField,v).rgb,.29);
    }
    gl_FragColor=vec4(sum,1.);
  }`)
}
export function drawHalo(draw,shader,original,half,quarter,eighth,out){
  const u=shader.uniforms
  let from=original
  const pass=(to,i)=>{
    u.stage.value=i; u.src.value=from.texture
    u.nearField.value=i===4?half.texture:original.texture
    u.texel.value.set(1/from.width,1/from.height)
    draw(to,shader);from=to
  }
  pass(half,0);pass(quarter,1);pass(eighth,2);pass(quarter,3);pass(out,4)
}
// Display-referred, monochromatic 35 mm-inspired grain. Run after temporal resolve:
// if accumulated into the history buffer the grain would flicker on moving outlines.
export const emulsion=/* glsl */`
uniform float dfStock;
float dfRandom(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);
}
vec3 dfPrint(vec3 c){
 if(dfStock<0.)return c;
 vec2 p=gl_FragCoord.xy+floor(dfStock*24.)*vec2(13.,47.);
 float l=clamp(dot(c,vec3(.213,.715,.072)),0.,1.);
 float g=dfRandom(p)+dfRandom(p.yx+38.34)-1.;
 float wide=dfRandom(floor(.57*p))-.5;
 return max(vec3(.0),c+(.011*g+.0032*wide)*(.18+3.28*l*(1.-l)));
}
`;
