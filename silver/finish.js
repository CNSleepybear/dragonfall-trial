// Extend the city renderer's linear-light bloom and print response to the expedition
// maps. Retain a direct rendering path for the light preset and non-float GPUs.
import * as T from '../l-BkoRo2O1y41P.js'
import {dualKawase,drawHalo,emulsion,supportedSamples} from '../dusk/optics.js'
import {prepareReflections} from './reflections.js'

export function preferences() {
  try { return JSON.parse(localStorage.getItem('dragonfall-trial-settings')) || {} }
  catch { return {} }
}

export function sceneRatio(width,height,settings) {
  // A cap on total work, not on a particular map. Full resolution at 1080p.
  const low = ['low','flat'].includes(settings.quality)
  return Math.min(window.devicePixelRatio||1, low?1.15:2, Math.sqrt((low?1600000:3600000)/Math.max(1,width*height)))
}

const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const composite = /* glsl */`
varying vec2 v;
uniform sampler2D beauty, glow, zMap;
uniform vec2 pixel;
uniform float nearClip,farClip,projection;
${emulsion}
float depthAt(vec2 p) {
  float d=texture2D(zMap,p).r;
  return nearClip*farClip/mix(farClip,nearClip,d);
}
// Pair opposite horizon slopes to cancel the response of a flat, sloping floor.
// Reject depth discontinuities past a boot length to avoid outlines on distant cliffs.
float horizon(vec2 axis,float z,float radius){
  vec2 dq=pixel*axis*radius;
  vec2 dz=z-vec2(depthAt(v+dq),depthAt(v-dq));
  float d=radius*z/projection;
  vec2 h=dz*inversesqrt(dz*dz+d*d);
  h*=1.-smoothstep(vec2(.08),vec2(.48),abs(dz));
  return clamp(h.x+h.y-.09,0.,1.);
}
void main(){
  vec3 raw=max(vec3(0.),texture2D(beauty,v).rgb);
  // Resolve thin silhouette edges in perceptual space. Filter along the
  // shallower gradient; full-strength blur would erase grass and fine lace.
  vec2 ex=vec2(pixel.x,0.),ey=vec2(0.,pixel.y);
  vec3 a=sqrt(max(vec3(0.),texture2D(beauty,v-ex).rgb));
  vec3 b=sqrt(max(vec3(0.),texture2D(beauty,v+ex).rgb));
  vec3 e=sqrt(max(vec3(0.),texture2D(beauty,v-ey).rgb));
  vec3 f=sqrt(max(vec3(0.),texture2D(beauty,v+ey).rgb));
  vec3 mid=sqrt(raw);
  vec3 luma=vec3(.25,.63,.12);
  float dx=abs(dot(a-b,luma)),dy=abs(dot(e-f,luma));
  float delta=abs(dot(mid-(a+b+e+f)*.25,luma));
  float edge=smoothstep(.03,.19,delta);
  vec3 pair=mix(.5*(a+b),.5*(e+f),clamp(.5+.44*(dx-dy)/(.015+dx+dy),0.,1.));
  mid=mix(mid,pair,.39*edge);
  raw=mid*mid;
  vec3 veil=texture2D(glow,v).rgb;
  float z=depthAt(v);
  if(z<42.){
    float r=clamp(.078*projection/z,1.6,12.);
    float h=horizon(vec2(1.,0.),z,r)+horizon(vec2(0.,1.),z,r);
    h+=horizon(vec2(.48,.48),z,r)+horizon(vec2(-.48,.48),z,r);
    raw*=1.-.106*h*(1.-smoothstep(20.,42.,z));
  }
  vec3 c=raw+.147*veil;
  // A soft shoulder keeps snow and the bright door legible. Preserve low light
  // gradients and avoid clipping blue fire to white.
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.055);
  c=1.06*c*(1.+.13*c)/(1.+.46*c+.14*c*c);
  vec2 d=v-.5;
  c*=1.-.21*smoothstep(.09,.51,dot(d,d));
  c=mix(c*vec3(.947,.996,1.043),c*vec3(1.045,1.016,.967),smoothstep(.025,.63,dot(c,vec3(.25,.65,.1))));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb=dfPrint(gl_FragColor.rgb);
}`

export function sceneFinish(renderer,settings,game) {
  const gl=renderer.getContext()
  let wet
  const plain=(s,c)=>{
    wet??=prepareReflections(renderer,game,false)
    wet(c,gl.drawingBufferWidth,gl.drawingBufferHeight)
    renderer.render(s,c)
  }
  if(['low','flat'].includes(settings.quality)||!gl.getExtension('EXT_color_buffer_float'))return plain
  const target=()=>new T.W(1,1,{type:T.H,depthBuffer:false})
  const main=new T.W(1,1,{type:T.H,depthTexture:new T.ak(1,1)})
  const half=target(),quarter=target(),small=target(),veil=target()
  const msaa=settings.msaa!==false&&supportedSamples(renderer,true)
  const camera=new T.am(-1,1,1,-1,0,1),quad=new T.c(new T.n(2,2))
  quad.frustumCulled=false
  function draw(destination,program){
    quad.material=program
    renderer.setRenderTarget(destination)
    renderer.render(quad,camera)
  }
  function shader(uniforms,fragmentShader) {
    return new T.j({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false,toneMapped:false})
  }
  const halo=dualKawase((u,f)=>shader(u,'varying vec2 v;\n'+f))
  const u={beauty:{value:main.texture},glow:{value:veil.texture},zMap:{value:main.depthTexture},
    pixel:{value:new T.p()},nearClip:{value:0},farClip:{value:0},projection:{value:1},dfStock:{value:-1}}
  const finish=shader(u,composite)
  let direct=false
  return (scene,view)=>{
    if(direct)return plain(scene,view)
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    if(!w||!h)return
    if(w!==main.width||h!==main.height){
      main.samples=msaa&&w*h<=2500000?4:0
      main.setSize(w,h)
      for(const [buf,div] of [[half,2],[quarter,4],[small,8],[veil,2]])
        buf.setSize(Math.max(1,w/div|0),Math.max(1,h/div|0))
      u.pixel.value.set(1/w,1/h)
      renderer.setRenderTarget(main)
      direct=gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE
      renderer.setRenderTarget(null)
      if(direct)return plain(scene,view)
    }
    wet??=prepareReflections(renderer,game,
      settings.traceWater!==false&&!(typeof navigator!=='undefined'&&navigator.deviceMemory<4))
    wet(view,w,h)
    u.dfStock.value=settings.film===false?-1:performance.now()*.001
    u.nearClip.value=view.near;u.farClip.value=view.far
    u.projection.value=.5*h*view.projectionMatrix.elements[5]
    try{
      renderer.setRenderTarget(main)
      renderer.render(scene,view)
      drawHalo(draw,halo,main,half,quarter,small,veil)
      draw(null,finish)
    }finally{if(renderer.getRenderTarget())renderer.setRenderTarget(null)}
  }
}
