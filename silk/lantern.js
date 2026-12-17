import {flameColor} from './transport38.js'
// The light meter carried in the scene. Pivot in the centre of the paper shade.
import {G as Group,M as Pbr,k as Cylinder,aa as Torus,ab as Sphere,D as Both,C as Color,o as Attr} from '../l-BkoRo2O1y41P.js'
import {add,layer,flat,glow} from '../tide/court.js'
import {X,Z,H} from './trial.js'
const {abs,PI,sin,cos,hypot,ceil,min,max}=Math
const brass=0xca8231,lacquer=0x641a12,gold=0xfbd086,iron=0x302528
export function makeLantern(carry,rod,map){
 const metal=new Pbr({vertexColors:true,metalness:.51,roughness:.34,emissive:0x331103})
 const L=layer(carry,metal,'命灯 · 鎏金八角',false)
 function band(y,base,top,h,color){L.pillar(0,0,y,base,top,h,color,8)}
 band(.106,.119,.115,.013,lacquer)
 band(.119,.13,.13,.006,gold)
 band(.125,.142,.085,.018,iron)
 band(.143,.085,.048,.031,lacquer)
 band(.174,.055,.034,.008,gold)
 band(.182,.038,.012,.023,brass)
 L.shape(new Torus(.033,.0046,5,20),gold,0,.232,0)
 band(-.118,.119,.115,.012,gold)
 band(-.14,.089,.121,.022,iron)
 band(-.15,.085,.097,.01,brass)
 band(-.174,.028,.069,.024,lacquer)
 band(-.181,.026,.03,.007,gold)
 // The eight ribs meet at the finial. Gold diamonds float on the red paper.
 for(let i=0;i<8;i++){
    const a=PI*i/4,corner=a+PI/8
    const p=(r,h)=>[r*sin(corner),h,r*cos(corner)]
    rod(L,...p(.114,-.111),...p(.114,.115),.0057,brass,5)
    rod(L,...p(.139,.127),...p(.164,.145),.005,gold,5)
    rod(L,...p(.139,.127),...p(.079,.149),.005,gold,5)
    rod(L,...p(.079,.149),...p(.026,.192),.004,brass,5)
    L.shape(new Sphere(.0082,6,4),gold,...p(.163,.146))
    const q=(u,h,r=.102)=>[r*sin(a)+u*cos(a),h,r*cos(a)-u*sin(a)]
    for(const k of [1,-1]){
       rod(L,...q(0,.047),...q(k*.022,0),.0025,lacquer,4)
       rod(L,...q(0,-.047),...q(k*.022,0),.0025,lacquer,4)
       for(const end of [1,-1])rod(L,...q(0,.077*end),...q(k*.042,.105*end),.0028,brass,4)
    }
    L.shape(new Sphere(.007,6,4),lacquer,...q(0,0))
 }
 L.flush()
 const paper=new Cylinder(.109,.109,.224,8,16,true)
 paper.rotateY(PI/8)
 const c=new Color(),colors=[],v=paper.attributes.position
 for(let i=0;i<v.count;i++){
    const t=abs(v.getY(i)/.112)
    c.setRGB(2.98-2.14*t*t,1.14-1.09*t,.364*(1-t)**3+.009)
    colors.push(c.r,c.g,c.b)
 }
 paper.setAttribute('color',new Attr(colors,3))
 const flame=add(carry,paper,flat(0xffffff,{vertexColors:true,side:Both}))
 // Fibre opacity and a cut-paper quatrefoil share the octagonal shade's UVs.
 const leaf=flame.material
 leaf.customProgramCacheKey=()=>'jinyu-lantern-38'
 leaf.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 paper38;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n paper38=uv;')
    s.fragmentShader='varying vec2 paper38;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 st=paper38*vec2(8.,1.);
      vec2 motif=vec2(fract(st.x)-.5,st.y-.5);
      vec2 p=vec2(motif.x*1.43,motif.y*2.78);
      float a=atan(p.y,p.x),d=length(p);
      float t=d-.31-.074*cos(4.*a);
      float blur=clamp(fwidth(p.y),.004,.13);
      float petals=1.-smoothstep(.012,.015+blur,abs(t));
      float lines=1.-smoothstep(.002,.004+blur,abs(abs(motif.y)-.383));
      float fine=1.-smoothstep(.07,.39,fwidth(st.y)*45.);
      float fibres=sin(st.y*282.74+sin(st.x*13.4)*.33)*.058+sin(st.x*133.)*.024;
      outgoingLight*=1.-.42*petals-.48*lines+fine*fibres;
      #include <opaque_fragment>`)
 }
 const cord=new Group();cord.position.y=-.175;carry.add(cord)
 const S=layer(cord,new Pbr({vertexColors:true,roughness:.63,emissive:0x230400}),'命灯 · 垂穗',false)
 S.pillar(0,0,-.091,.004,.004,.094,brass,5)
 S.shape(new Torus(.028,.0048,5,12),gold,0,-.049,0)
 S.shape(new Sphere(.014,8,5),0xa82113,0,-.048,0)
 S.pillar(0,0,-.113,.017,.021,.02,0xa32412,9)
 S.pillar(0,0,-.117,.016,.017,.007,gold,8)
 for(let i=0;i<11;i++){
   const a=i*PI*2/11
   rod(S,.011*cos(a),-.118,.011*sin(a),.019*cos(a+.23),-.242-.017*cos(i*7.3),.018*sin(a+.23),.0056,i%3?0xb52f19:0x821216,4)
 }
 S.flush()
 const light=glow(carry,map,0xff7616,0,0,0,.98,.81)
 // Substep a damped suspension. Drop velocity on teleport, replay seek or tab resume.
 let prev=-1,x=0,z=0,vx=0,vz=0,rx=0,rz=0,dx=0,dz=0
 return function update(p,t,d,wind){
    // Drift behind the free shoulder during combat, leaving the line of contact clear.
    const entrance=d.active&&d.started?min(1,d.elapsed/.58):0
    const tuck=entrance*entrance*(3-2*entrance)
    const lateral=.516-1.20*tuck,rear=-.56*sin(PI*tuck)-.32*tuck
    const tx=p.x-X+lateral*cos(p.yaw)+rear*sin(p.yaw),tz=p.z-Z-lateral*sin(p.yaw)+rear*cos(p.yaw)
    const dt=t-prev
    if(prev<0||dt<0||dt>.22||hypot(x-tx,z-tz)>.94||(dt===0&&hypot(x-tx,z-tz)>.37)){
       x=tx;z=tz;dx=dz=rx=rz=vx=vz=0
    }else if(dt>0){
       const steps=ceil(dt*120),h=dt/steps
       for(let i=0;i<steps;i++){
          vx+=((tx-x)*432-vx*33+wind*4)*h;vz+=((tz-z)*432-vz*33)*h
          x+=vx*h;z+=vz*h
          dx+=(-.11*vz+sin(t*4.7)*.07-rx-dx*.129)*92*h
          dz+=(.11*vx+sin(t*3.7)*.11+wind*.24-rz-dz*.129)*92*h
          rx+=dx*h;rz+=dz*h
       }
    }
    prev=t
    const len=hypot(x-tx,z-tz),k=len>.19?.19/len:1
    carry.position.set(tx+(x-tx)*k,H+1.394+.034*sin(3.76*t)+.024*min(1,len*5),tz+(z-tz)*k)
    carry.rotation.set(.056*cos(t*3.2)+.17*(tz-z),.59*sin(t*1.6),.096*sin(t*3.76)+wind*.048+.25*(x-tx))
    cord.rotation.set(max(-.88,min(.88,rx)),0,max(-.88,min(.88,rz)))
    const [r,g,b]=flameColor(d.light),heat=.54+.0046*d.light
    flame.material.color.setRGB(r,1.98*g,5.34*b).multiplyScalar(heat+.045*sin(17*t))
    light.material.color.setRGB(r,.54*g,.13*b)
    light.material.opacity=.385+.0035*d.light+sin(t*17)*.036
 }
}
