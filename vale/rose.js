import {B as Geometry,o as Float,c as Mesh,j as Shader,M as Surface,D as Both,aa as Torus} from '../l-BkoRo2O1y41P.js'
import {sites} from './land.js'

const {x,z}=sites[2],gold=0xd3a260
const {cos,sin,PI}=Math

// Twelve petals mirror the brass hours in the paving. Keep the glazing
// behind the carved tracery, but forward of the gate's existing arch.
function windowGlass(root,place,{wind,clock}){
  const y=33.08,d=z-14.02,r=7.68
  place('Radiance',x,y,d,r*.198,r*.198,.84,0xffce89,0,0,205)
  const rim=new Mesh(new Torus(r,.26,10,128),new Surface({color:0xaf7846,metalness:.67,roughness:.36}))
  rim.position.set(x,y,d)
  root.add(rim)
  for(let i=0;i<48;i++){
    const a=i*PI/24,q=r+(i%4?.12:.43)
    place('box',x+q*sin(a),y+q*cos(a),d,.104,i%4?.66:1.95,.28,gold,0,-a,205)
    if(i%4===0)place('lamp',x+r*sin(a),y+r*cos(a),d+.32,.25,.25,.15,0xffb14d,0,-a+PI*.25,205)
  }
  const g=new Geometry()
  g.setAttribute('position',new Float([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  const mat=new Shader({
    uniforms:{time:clock,wind:wind.state},side:Both,
    vertexShader:`varying vec2 pane;
      void main(){pane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 pane;
    uniform vec4 wind;
    uniform float time;
    float bead(float d,float w){
      float b=max(.001,fwidth(d));
      return 1.-smoothstep(w-b,w+b,abs(d));
    }
    float noise(vec2 q){return fract(sin(dot(q,vec2(27.172,51.778)))*37165.51);}
    void main(){
      float r=length(pane);
      if(r>1.)discard;
      float a=atan(pane.y,pane.x);
      float p=cos(12.*a),flute=cos(24.*a);
      float blade=r-(.56+.237*p),outer=r-(.72+.111*flute);
      float spoke=abs(sin(12.*a))*r;
      float lead=max(bead(blade,.008),bead(outer,.006));
      lead=max(lead,bead(spoke,.006));
      lead=max(lead,bead(sin(31.4*r+1.24*p),.069));
      float scale=cos(12.*a+.12);
      float jewel=noise(floor(vec2(14.*r,22.*a)));
      vec3 cold=vec3(.033,.32,.43),amber=vec3(1.35,.425,.07),ivory=vec3(3.6,2.43,.97);
      cold=mix(cold,vec3(.77,.063,.011),wind.x*.86);
      vec3 c=mix(cold,amber,smoothstep(-.055,.02,blade)*.96);
      c=mix(c,ivory,smoothstep(.71,.99,p)*(1.-smoothstep(.34,.81,r)));
      if(outer>0.)c=mix(vec3(.057,.123,.175),cold,smoothstep(.01,.7,flute));
      if(r>.88)c=mix(cold,amber,step(.5,cos(48.*a)))*.57;
      float gleam=sin(time*.7+13.*r+3.14*scale);
      c*=.69+.44*jewel+.12*gleam+.16*noise(floor(pane*167.));
      c=mix(c,vec3(.019,.016,.012),lead*.88);
      c+=ivory*(bead(r-.936,.004)+bead(r-.974,.006)+bead(r-.865,.002)+.58*bead(r-.32,.005));
      c+=ivory*(exp(-r*9.)*3.45+bead(r-.147,.009));
      c*=.15+.36*wind.w;
      gl_FragColor=vec4(c,1.);
    }`})
  const pane=new Mesh(g,mat)
  pane.name='悬月关 · 十二时琉璃'
  pane.position.set(x,y,d-.24)
  pane.scale.setScalar(r)
  root.add(pane)
}

// Hang the silk from fixed lintels. Each free edge has its own wave and
// scalloped hem. Embroidery uses cloth coordinates and moves with the fold.
function standards(root,place,{clock,wind}){
  const pos=[],st=[],idx=[],cols=28,rows=52
  for(const s of [-1,1]){
    const px=x+s*10.58,pz=z-10.87,h=35.1
    place('Shaft',px+s*1.99,17,pz,.66,(h-17)/8.24,.66,0xabacb1)
    place('Capital',px+s*1.99,h,pz,.87,.77,.82,gold)
    place('Crocket',px+s*1.99,h,pz,.91,1.23,.91,gold)
    place('box',px,h,pz,4.94,.13,.17,gold)
    for(const side of [-1,1]){
      const a=px+side*1.84
      for(let j=0;j<33;j++){
        const t=j/32
        place('link',a+s*.24*sin(t*PI),h-j*.325,pz,.103,.22,.097,gold,j%2?1.2:.2)
      }
      place('box',a,h-10.77,pz,.43,.43,.24,gold,0,PI*.25)
      place('lamp',a,h-10.77,pz+.14,.27,.27,.1,0xff6418,0,PI*.25)
      place('box',a,h-11.53,pz,.054,1.12,.055,gold)
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const n=pos.length/3,u=i/cols*2-1,v=j/rows
      const fray=.36*sin(135*u+s)+.065*sin(73*u)
      pos.push(px+1.56*u,h-v*(13.7-2.45*Math.abs(u))+v**7*fray,pz+.18*sin(8.9*u))
      st.push(u,v)
      if(i&&j)idx.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1)
    }
  }
  const g=new Geometry()
  g.setAttribute('position',new Float(pos,3))
  g.setAttribute('uv',new Float(st,2))
  g.setIndex(idx)
  const mat=new Shader({
    uniforms:{time:clock,wind:wind.state},side:Both,
    vertexShader:`uniform float time; uniform vec4 wind;
    varying vec2 cloth; varying float light;
    void main(){
      cloth=uv;
      vec3 q=position;
      float v=uv.y,t=2.1*time-10.*v+q.x*.63;
      float flute=uv.x*8.9+sin(t)*v;
      float w=sin(t+flute*.27);
      q.z+=v*(1.18+.81*w+.29*sin(flute)+wind.x*.64);
      q.x+=v*(.53*sin(t*.71)-.46);
      q.y+=.2*v*w;
      light=.69+.18*cos(flute)+.19*w+.16*sin(2.*flute);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`,
    fragmentShader:`varying vec2 cloth;varying float light;
    float line(float d,float w){return 1.-smoothstep(w,w+.018,abs(d));}
    void main(){
      float u=abs(cloth.x),v=cloth.y;
      float f=v*4.-1.57;
      float knot=abs(f)+u*1.22;
      float border=max(line(u-.91,.016),line(u-.829,.006));
      border=max(border,line(v-.9,.006));
      float ink=max(line(knot-.66,.036),line(knot-.48,.012));
      ink=max(ink,line(length(vec2(u,f*1.12))-.277,.026));
      if(abs(f)<1.61)ink=max(ink,line(u,.014));
      if(abs(f)<1.12&&u<.61)ink=max(ink,line(abs(f)+.61*u-1.12,.028));
      if(f>.84&&u<.66)ink=max(ink,line(abs(f-1.57)+u*1.41-.41,.025));
      float plume=abs(f)+u*.81;
      if(abs(f)<1.46&&u<.68){
        ink=max(ink,line(plume-.89,.011));
        ink=max(ink,line(plume-.98,.009));
        ink=max(ink,line(plume-1.29,.018));
      }
      border=max(border,line(u-.75-.04*cos(v*113.),.006));
      border=max(border,line(abs(v-.896)-.012*sin(u*39.),.005));
      vec3 red=vec3(.28,.009,.011)*(.91+.07*cos(v*134.)+.09*sin(u*43.));
      vec3 c=mix(red,vec3(1.16,.61,.13),max(ink,border));
      gl_FragColor=vec4(c*light+vec3(.034,.048,.06),1.);
    }`})
  const mesh=new Mesh(g,mat)
  mesh.name='悬月关 · 断鸢垂旌'
  root.add(mesh)
}

export function rose(root,place,dusk){
  windowGlass(root,place,dusk)
  standards(root,place,dusk)
}
