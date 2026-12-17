import {detail38} from './veranda38.js'
import {ember} from './ember.js'
import {makeLantern} from './lantern.js'
import {votive} from './flame.js'
import {slab,relief} from './craft.js'
import {illumination} from './light.js'
import {afterDark} from './night.js'
// Suspended Lantern Court. Reuses the game's CC0 surface scan and batched geometry.
import {X,Z,H,shrines} from './trial.js'
import {G as Group,M as Pbr,t as Box,k as Cylinder,aa as Torus,ab as Sphere,n as Plane,q as Disc,B as Geo,o as Attr,D as Both,C as Color,P as Points,i as PointMat} from '../l-BkoRo2O1y41P.js'
import {add,layer,flat,annulus,glow,paint,soft,sea,stoneMaterial} from '../tide/court.js'
const {PI,sin,cos,abs,max,min,hypot,atan2}=Math,turn=2*PI
const gild=0xb5884b,rim=0xe8b465,red=0x762b20,iron=0x29373e,brass=0x8b5a34,cedar=0x542e24,navy=0x20323b,night=0x162330,slate=0x4a5d64
function join(parent,name,x=0,y=0,z=0){let o=new Group();o.name=name;o.position.set(x,y,z);parent.add(o);return o}
function rod(L,x1,y1,z1,x2,y2,z2,r,c,n=7){
 const x=x2-x1,y=y2-y1,z=z2-z1,len=hypot(x,y,z)
 if(len<.0001)return
 L.shape(new Cylinder(r,r,len,n),c,(x1+x2)*.5,(y1+y2)*.5,(z1+z2)*.5,atan2(hypot(x,z),y),atan2(x,z))
}
function line(L,a,b,sag,r=.021,c=brass,parts=18){
 let p=a
 for(let i=1;i<=parts;i++){
   const t=i/parts,q=a.map((n,j)=>n+(b[j]-n)*t)
   q[1]-=4*t*(1-t)*sag
   rod(L,...p,...q,r,c,5);p=q
 }
}
function quilt(L,pt,rows,cols,col){
 const g=new Geo(),v=[],idx=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    v.push(...pt(i/cols,j/rows))
    if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;idx.push(a,b,a+1,b,b+1,a+1)}
 }
 g.setAttribute('position',new Attr(v,3));g.setAttribute('uv',new Attr(new Float32Array(v.length*2/3),2))
 g.setIndex(idx);g.computeVertexNormals();L.shape(g,col,0,0,0)
}
function glyph(root,s,x,y,z,clr,w,h,background='#212832'){
 const map=paint(256,(c,n)=>{
    c.fillStyle=background;c.fillRect(0,0,n,n)
    c.strokeStyle=clr;c.lineWidth=4;c.strokeRect(8,7,240,242)
    c.lineWidth=1.5;c.strokeRect(14,13,228,230)
    c.fillStyle=clr;c.textAlign='center';c.textBaseline='middle'
    c.font='bold '+Math.floor(197/s.length)+'px "Noto Serif CJK SC",SimSun,serif'
    for(let i=0;i<s.length;i++)c.fillText(s[i],128,(.5+i)*215/s.length+18,209)
 })
 return add(root,new Plane(w,h),flat(0xffffff,{map,side:Both}),x,y,z)
}
const silk=0x8d2020,ruby=0xc1351c,patina=0x395453,leaf=0xe5b576
function cutout(mat,id){
 const compile=mat.onBeforeCompile.bind(mat)
 mat.customProgramCacheKey=()=>id
 mat.onBeforeCompile=s=>{
   compile(s)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // Cull each column as a single obstruction, including its collar.
      vec3 here=cameraPosition-vec3(150.,0.,-4.);
      vec2 fp=hallP.xz;
      float narrow=step(abs(fp.x),6.44);
      float station=mix(fp.y< -7.?-9.92:fp.y< -1.?-4.:fp.y<3.985?2.:5.97,
           fp.y<9.04?6.56:fp.y<13.98?11.52:fp.y<18.94?16.44:21.44,narrow);
      vec2 pivot=vec2(sign(fp.x)*mix(8.51,4.18,narrow),station);
      if(distance(fp,pivot)<.682 && distance(here.xz,pivot)<1.55 && hallP.y<8.78)discard;
      if(hallP.y>3.32 && length(vViewPosition)<.76)discard;
      #include <opaque_fragment>`)
 }
}
export function makeHall(scene,high,reset=()=>{}){
 const root=join(scene,'悬火绸廊',X,0,Z)
 const lamps=root.userData.emitters=[]
 root.userData.exportOnly=!!scene.userData.exportOnly
 const map=soft(),{mat,scan}=stoneMaterial()
 const seaTime=sea(root,scan)
 seaTime.surface.position.y=-2.65
 const bronze=new Pbr({vertexColors:true,roughness:.386,metalness:.63,side:Both})
 const timber=new Pbr({vertexColors:true,metalness:.22,roughness:.61,side:Both})
 cutout(bronze,'silk-ormolu');cutout(timber,'silk-ink')
 const lamp=flat(0xffffff,{vertexColors:true,side:Both})
 const rock=layer(root,mat,'Basalt')
 const M=layer(root,bronze,'Gold trim')
 const W=layer(root,timber,'Black lacquer')
 const L=layer(root,lamp,'Oil lamps',false)
 function lampPost(x,z,y=H,c=0xffb95e,scale=1){
    const k=scale
    lamps.push([x,y+.724*k,z,1.63*k*k,.198*k,4.15,1,.355,.071])
    for(const a of [-1,1]){
       M.pillar(x,z,y+(.726+a*.139)*k,.154*k,.154*k,.026*k,brass,8)
       M.pillar(x,z,y+(.73+a*.082)*k,.132*k,.133*k,.008*k,iron,8)
    }
    for(let j=0;j<4;j++){
       let a=(j+.5)*PI*.5
       M.pillar(x+.122*k*sin(a),z+.122*k*cos(a),y+.56*k,.012*k,.012*k,.319*k,brass,5)
    }
    W.pillar(x,z,y,.217*k,.197*k,.152*k,navy,8)
    M.pillar(x,z,y+.176*k,.178*k,.17*k,.032*k,gild,8)
    W.pillar(x,z,y,.165*k,.115*k,.53*k,iron,8)
    M.pillar(x,z,y+.51*k,.181*k,.16*k,.07*k,gild,8)
    L.pillar(x,z,y+.58*k,.129*k,.121*k,.278*k,c,8)
    M.pillar(x,z,y+.858*k,.24*k,.077*k,.14*k,iron,6)
    M.pillar(x,z,y+.98*k,.056*k,.009*k,.13*k,gild,6)
 }
 function drop(x,y,z,k=1,coral=false){
    const c=coral?0xff5823:0xffad47
    lamps.push([x,y,z,7.94*k*k,.36*k,7.36,1,.212,.046])
    for(const s of [-1,1]){
      for(let i=0;i<3;i++)M.shape(new Torus((.206-.026*i)*k,.009*k,4,16),i===1?rim:brass,x,y+s*(.219+i*.028)*k,z,PI/2)
      M.pillar(x,z,y+s*.333*k-.029*k,.145*k,.135*k,.048*k,brass,10)
      W.pillar(x,z,y+s*.367*k-.018*k,.11*k,.114*k,.038*k,iron,10)
    }
    for(let j=-1;j<=1;j++){
       let m=.05*j
       rod(W,x,y-.387*k,z,x+m,y-(.98-.11*abs(j))*k,z+.02*j,.013*k,0xb62915,5)
    }
    M.shape(new Sphere(.039*k,7,5),rim,x,y-.541*k,z)
    M.pillar(x,z,y-.708*k,.053*k,.048*k,.032*k,gild,6)
    L.shape(new Sphere(.27*k,12,9).scale(1,1.32,1),c,x,y,z)
    for(const v of [-1,1])M.pillar(x,z,y+.28*v*k-.06*k,.165*k,.165*k,.092*k,brass,10)
    for(let i=0;i<6;i++){
       const a=i*PI/3
       M.shape(new Torus(.269*k,.0075*k,3,15).scale(1,1.32,1),brass,x,y,z,0,a)
    }
    W.pillar(x,z,y-.83*k,.043*k,.016*k,.52*k,red,5)
    glow(root,map,c,x,y,z,k*2.1,.27)
 }
 function roof(x,y,z,r,d,k=1){
   for(const s of [-1,1]){
     const xyz=(u,v)=>[x+(u*2-1)*r*(.73+.27*v),y+k*(1.76*(1-v)**2+.54*abs(2*u-1)**5*v),z+s*d*v]
     quilt(W,xyz,7,24,0x21323c)
     for(let i=0;i<=(high?39:26);i++){
        const u=i/(high?39:26)
        for(let j=0;j<5;j++)rod(M,...xyz(u,j/5),...xyz(u,(j+1)/5),.043*k,0x40545a,5)
     }
     for(let i=0;i<24;i++){
        const a=xyz(i/24,1),b=xyz((i+1)/24,1)
        rod(W,...a,...b,.128*k,cedar);a[1]+=.099*k;b[1]+=.099*k
        rod(M,...a,...b,.04*k,gild,6)
     }
     for(const u of [0,1]){
        for(let j=0;j<7;j++)rod(M,...xyz(u,j/7),...xyz(u,(j+1)/7),.091*k,gild)
        const a=xyz(u,1)
        rod(M,...a,a[0]+(u*2-1)*.298*k,a[1]+.48*k,a[2]+s*.16*k,.075*k,rim)
     }
   }
   W.beam(x,z,y-.18*k,1.63*r,.93*d,.43*k,red)
   M.beam(x,z,y+1.84*k,1.69*r,.29*k,.24*k,iron)
   for(const s of [-1,1]){
      M.pillar(x+r*.8*s,z,y+1.87*k,.143*k,0,.51*k,rim)
      for(let j=0;j<3;j++)W.beam(x+r*.672*s,z,y-(.36+.113*j)*k,(1.85-.3*j)*k,(1.4-.12*j)*d,.13*k,j===1?brass:cedar)
   }
 }
 // Narrow basalt slabs break the specular reflection into staggered rows.
 for(const [x,z,w,D,n,m] of [[0,-2,16.8,16,12,14],[0,13.9,7.68,15.8,8,18]]){
    rock.beam(x,z,H-.61,w,D,1.08,0x212533)
    M.beam(x,z,H-.208,w+.1,D+.1,.114,brass)
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
       const x1=x-w*.5+(i+.5)*w/n,z1=z-D*.5+(j+.5)*D/m
       slab(rock,x1,z1,w/n-.012,D/m-.012,[0x53505a,0x414452,0x47414b,0x3b404c,0x4a4651][(i*7+j*31+i*j)%5])
    }
    for(const s of [-1,1]){
       for(const off of [.074,.154,.49,.54])M.beam(x+s*(w*.5-off),z,H+.008,.023,D,.012,rim)
       for(let i=0;i<36;i++)M.beam(x+s*(w*.5-.33),z-D*.5+(i+.5)*D/36,H+.012,.135,.135,.012,gild,.785)
    }
 }
 for(const r of [1.32,1.447,2.61,2.69,4.12,4.22,6.19,6.23,6.66,6.75])
   M.shape(new Torus(r,r===6.66?.031:.014,5,112),r<2?rim:gild,0,H+.015,-2,PI/2)
 for(let i=0;i<96;i++){
    let a=turn*i/96
    M.beam(6.45*sin(a),-2+6.45*cos(a),H+.022,i%4?.024:.085,i%4?.172:.337,.024,rim,a)
    if(i%4!==0)continue
    for(const b of [-1,1]){
       const way=(r,s)=>[r*sin(a+s*b),H+.026,-2+r*cos(a+s*b)]
       rod(M,...way(1.47,0),...way(3.59,.122),.019,gild)
       rod(M,...way(3.59,.122),...way(2.77,0),.021,rim)
       rod(M,...way(4.33,0),...way(5.89,.12),.016,brass)
    }
 }
 function pillar(x,z,y,h,k){
    W.pillar(x,z,-3,.46*k,.245*k,y+h+3,red,16)
    for(const [v,r,d,c]of [[-.19,.52,.29,navy],[.1,.41,.34,iron],[.44,.365,.072,rim],[.52,.324,.31,brass],[.85,.323,.066,rim],[h-1.18,.294,.083,gild],[h-.95,.32,.081,gild],[h-.71,.36,.29,brass],[h-.45,.392,.072,rim]])M.pillar(x,z,y+v,k*r,k*r,d,c,16)
    for(let q=0;q<8;q++){
        const a=q*PI/4
        M.beam(x+.278*k*sin(a),z+.278*k*cos(a),y+1.21,.054,.05,.87,gild,a)
    }
    for(let i=0;i<3;i++)for(let a=0;a<2;a++)W.beam(x,z,y+h-.415+i*.17,(.94+.45*i)*k,.35*k,.14,[cedar,gild,red][i],PI/2*a)
 }
 for(const s of [-1,1]){
    for(const z of [6.56,11.52,16.44,21.44]){
       const x=s*4.18
       pillar(x,z,H,6.16,1.08)
       drop(x-.78*s,H+4.23,z,.99,true)
       line(M,[x-.78*s,H+4.56,z],[x-.78*s,H+5.95,z],.03,.019,gild)
       W.beam(x,z,H+5.45,2.05,.2,.13,cedar)
       if(s===1){
         W.beam(0,z,H+6.11,9.64,.49,.35,red)
         M.beam(0,z,H+5.88,9.61,.45,.049,gild)
         if(z===6.56||z===21.44)roof(0,H+6.56,z,6.02,1.85,.91)
         for(let i=0;i<9;i++)W.beam((i-4)*1.05,z,H+6.46,.125,.4,.59,red)
       }
    }
    for(const z of [-9.92,-4,2,5.97]){
       pillar(8.51*s,z,H,6.96,1.13)
       drop(7.66*s,H+4.63,z,1.19,true)
       rod(M,7.66*s,H+4.63,z,7.66*s,H+6.8,z,.02,gild)
    }
    for(const [x,z,end,h] of [[8.48,-9.94,6.02,6.92],[4.22,6.11,21.92,6.14]]){
       const center=(z+end)/2
       W.beam(x*s,center,H+h,.69,end-z,.37,cedar)
       W.beam(x*s,center,H+h+.305,2.5,end-z,.31,navy)
       M.beam((x-1.26)*s,center,H+h+.238,.107,end-z,.11,gild)
       for(let j=0;j<51;j++)rod(W,(x-1.36)*s,H+h+.38,z+(end-z)*j/50,(x+1.5)*s,H+h+.91,z+(end-z)*j/50,.085,0x27353a)
       for(let j=0;j<=12;j++){
          const at=z+(end-z)*j/12
          M.pillar(s*(x-.084),at,H,.105,.094,.94,brass,8)
          M.pillar(s*(x-.084),at,H+.94,.13,.043,.184,rim,8)
          if(j%2===1)lampPost((x-.35)*s,at,H,0xffbf62,.72)
       }
       for(let j=0;j<2;j++)W.beam((x-.084)*s,center,H+.42+.41*j,.085,end-z,.076,red)
    }
    for(let j=0;j<6;j++){
       lampPost(s*(4.22+.764*j),5.75,H,0xff9e50,1.05)
       lampPost(s*(.79+1.27*j),-9.73,H,0xff9e50,1.1)
    }
    pillar(4.94*s,-10.59,H,9.7,1.35)
    for(let i=1;i<=5;i++){
       const q=i/6

       const x=s*(5.12+.487*i)
       drop(x,H+6.54-.51*i,-10.37,1.34-i*.083,true)
       rod(M,x,H+6.54-.51*i,-10.37,x,H+8.83,-10.37,.015,brass)
    }
 }
 roof(0,H+10,-10.61,9.93,2.14,1.25)
 roof(0,H+12.67,-11.56,7.58,1.79,.95)
 // Stacked, perforated gilt sun frame. The distant disc shows through the aperture.
 for(const r of [4.22,4.3,4.45,4.73,4.8])
   M.shape(new Torus(r,r===4.45?.175:.042,7,120),r===4.45?red:r>4.6?gild:rim,0,H+4.61,-10.24)
 for(let i=0;i<72;i++){
    const a=turn*i/72
    M.beam(sin(a)*4.63,-10.24,H+4.61+cos(a)*4.63,.125,.122,.338,rim,0,-a)
    if(i%6===0)L.shape(new Sphere(.096,8,6),0xffbc62,4.41*sin(a),H+4.61+4.41*cos(a),-10)
 }
 // A distant moon and receding watchtowers separate the walkable floor from the horizon.
 for(let i=0;i<30;i++){
    const a=.14+turn*i/30,r=24+8*cos(i*2.13)
    const x=r*sin(a),z=r*cos(a)+4
    if(abs(x)<9.6||abs(x)<13&&z>0&&z<28)continue
    const y=1.1+cos(1.36*i)*6.7+3.4*(i%3)
    W.pillar(x,z,-6,2.41,1.91,y+6,0x313742,8)
    const n=2+i%4
    for(let j=0;j<n;j++){
       const k=1-j*.099
       W.pillar(x,z,y+j*1.45,2.74*k,1.62*k,.55,navy,8)
       M.pillar(x,z,y+j*1.45-.08,2.79*k,2.77*k,.086,brass,8)
       W.pillar(x,z,y+j*1.45+.55,1.64*k,1.54*k,.942,red,8)
       for(let l=0;l<8;l++){
          const a=l*PI/4
          if((i+j+l)%6!==0)L.beam(x+1.5*k*sin(a),z+1.5*k*cos(a),y+1+j*1.45,.19,.125,.52,0xe6a561,a)
       }
    }
    M.pillar(x,z,y+n*1.45,2.18,.15,1.35,iron,8)
    M.pillar(x,z,y+n*1.45+1.29,.155,.02,.846,gild,7)
 }
 for(let i=0;i<(high?245:130);i++){
    const a=i*2.39996,r=12+(i*7.82%25),x=r*sin(a),z=r*cos(a)+2,y=1.72+17.3*(.5+.5*sin(45.4*i)),k=.66+.47*sin(i*4.53)
    if(z<0&&abs(x)<5)continue
    L.pillar(x,z,y,.126*k,.195*k,.39*k,i%4?0xffac4a:0xff6332,6)
    W.pillar(x,z,y-.052*k,.12*k,.14*k,.071*k,iron,6)
 }
 const pots=shrines.map((s,i)=>{
    const {x,z}=s,c=i?0xff6945:0xffd47f
    for(const [r,y,h,a] of [[.66,0,.138,iron],[.58,.138,.15,gild],[.46,.268,.71,navy],[.485,.93,.18,brass],[.52,1.11,.18,gild]])
       M.pillar(x,z,H+y,r,r*.9,h,a,8)
    for(let j=0;j<8;j++){
       let a=j*PI/4
       rod(M,x+.27*sin(a),H+.67,z+.27*cos(a),x+.63*sin(a),H+1.62,z+.63*cos(a),.039,rim)
    }
    lamps.push([x,H+1.65,z,8.77,.473,7.52,1,i?.132:.497,i?.028:.116])
    const core=votive(root,x,H+1.244,z,i)
    core.name='誓灯焰'
    const volume=high?ember(root,x,H+1.244,z,i,scan):null
    const sky=glow(root,map,c,x,H+1.59,z,2.69,.99)
    const tag=glyph(root,s.word,x,H+2.63,z,i?'#ffb893':'#ffe0a7',.62,.74)
    const ring=annulus(root,1.72,.035,H+.066,flat(c),x,z)
    return {core,sky,tag,ring,volume}
 })
 relief(M,W,L,rod)
 detail38(M,W,L,rod,lamps,high)
 const tassels=cloth(root,high)
 const bakes=[rock.flush(),M.flush(),W.flush(),L.flush()]
 const night=afterDark(scene,root,scan,map,high)
 const sun=illumination(scene,root,bakes,scan,high,reset)
 const carry=join(root,'命灯')
 const guide=makeLantern(carry,rod,map)
 const points=new Geo(),dots=[]
 for(let j=0;j<(high?413:156);j++)dots.push(sin(j*2.16)*11,(j*11.77%10)+H-.72,j*1.8%34-11)
 points.setAttribute('position',new Attr(dots,3))
 const snow=new Points(points,new PointMat({size:.117,opacity:.84,map,transparent:true,depthWrite:false,blending:2,color:0xffbb6a}));root.add(snow)
 const sanct=join(root,'避风')
 const lane=new Plane(1,1);lane.rotateX(-PI/2)
 const gold=flat(0xffc161,{transparent:true,opacity:.11,depthWrite:false,blending:2})
 const shelter=add(sanct,lane,gold)
 const lineMat=flat(0xffcc78,{transparent:true,opacity:.74,depthWrite:false})
 const stripe=add(sanct,lane,lineMat)
 const disk=crown(root,map)
 let drift=0,ornament=null,model=null
 return {light:sun,tick(game,t,cam,cast){
   night.tick(t,cam)
   const d=game.silk,p=game.players[0],b=d.boss,at=p.z-Z
   const soon=d.gustIn<2.38
   drift+=((d.gust>0?d.wind*1.7:-d.side*.44)-drift)*.14
   seaTime.value=t;tassels(t,d.gust>0?d.gust*d.wind:0)
   points.attributes.position.array.forEach((v,i,arr)=>{if(i%3===0)arr[i]=((dots[i]+t*.54+sin(t*.79+i)*.52+drift*1.22+1100)%22)-11})
   points.attributes.position.needsUpdate=true;snow.position.y=.41*sin(t*.83)
   guide(p,t,d,drift)
   sun.tick(game,t,cam,cast)
   for(const [i,o]of pots.entries()){
      o.core.material.uniforms.clock.value=t+7*i;o.core.material.uniforms.wind.value=drift
      const r=hypot(cam.position.x-X-shrines[i].x,cam.position.z-Z-shrines[i].z)
      const show=d.active?max(0,min(1,(r-2.45)/2.4)):1
      o.sky.material.opacity=(.81+.17*cos(t*4.3))*show
      const volumetric=o.volume&&scene.silkFinish.on.value
      o.core.visible=show>.14&&!volumetric
      if(o.volume){
         o.volume.visible=!!volumetric&&show>.14
         o.volume.material.uniforms.clock.value=t+7*i
         o.volume.material.uniforms.wind.value=drift
      }
      o.tag.quaternion.copy(cam.quaternion)
      o.tag.visible=!d.active&&d.near!==i
      o.ring.visible=!d.active||d.refill<=0&&d.light<100
   }
   sanct.visible=soon&&d.started
   const wide=at<5.8||d.active
   const x=wide?8.23:3.68,z=wide?-2:13.86
   shelter.position.set(d.side*(x+.72)*.5,H+.08,z);shelter.scale.set(x-.72,1,15.78)
   gold.opacity=.067+.038*(1+sin(t*8))
   stripe.position.set(d.side*.72,H+.088,z);stripe.scale.set(.036,1,15.79)
   disk(d,t,b)
   if(d.active){
      const subject=cast.find(e=>e.a===b)?.node
      if(subject&&subject!==model){
          if(ornament)ornament.release()
          model=subject;ornament=diadem(model)
      }
      ornament?.update(t,b)
   }
 },dispose(){sun.dispose();night.dispose();ornament?.release();map.dispose();scan.dispose()}}
}
// Batched double-sided cloth. The top row is pinned to the crossbeam.
// Bottom hem responds more strongly to the signed gust than the shoulders.
function cloth(root,high){
 const pos=[],uv=[],col=[],id=[],axis=[],rows=high?27:16,cols=high?16:10
 const panels=[]
 function hang(x,y,z,w,l,yaw,style){
    const off=pos.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const f=off+j*(cols+1)+i
      pos.push(0,0,0)
      axis.push(x,z,y-l,Math.abs(yaw)>1?w*.5:0)
      uv.push(i/cols,1-j/rows)
      const c=new Color([0xb1372b,0xb84e32,0x85241c][style])
      col.push(c.r,c.g,c.b)
      if(j<rows&&i<cols)id.push(f,f+1,f+1+cols,f+1,f+2+cols,f+1+cols)
    }
    panels.push({x,y,z,w,l,yaw,off,style})
 }
 for(const s of [-1,1]){
   for(let i=0;i<3;i++){
     hang(s*3.89,H+6.18,8.77+i*4.92,3.56,4.39+.47*sin(i),s*1.57,i%2)
     hang(s*8.31,H+6.93,-7+i*5.72,3.73,5.1+.73*sin(i*4),s*1.57,i%2)
   }
   for(let i=0;i<5;i++)hang(s*(4.12+.785*i),H+9.5,-10.45,.91,7.8-i*.71,.17*s,i%3)
   for(const z of [6.56,11.5,16.4,21.38])hang(s*1.93,H+6.28,z,3.95,1.12+.38*sin(z),0,2)
 }
 const g=new Geo()
 g.setAttribute('silkAxis',new Attr(axis,4))
 g.setIndex(id);g.setAttribute('position',new Attr(pos,3));g.setAttribute('color',new Attr(col,3));g.setAttribute('uv',new Attr(uv,2))
 const pattern=paint(1024,(c,n)=>{
    c.scale(2,2);n=512
    c.fillStyle='#da7871';c.fillRect(0,0,n,n)
    c.lineWidth=5;c.strokeStyle='#ffe99c'
    for(const gap of [8,21,32])c.strokeRect(gap,gap,512-gap*2,512-gap*2)
    c.translate(256,256)
    c.strokeStyle='#ffda92';c.lineWidth=4
    for(const r of [44,50,129,146]){
      c.beginPath();c.arc(0,0,r,0,turn);c.stroke()
    }
    for(let j=0;j<12;j++){
      c.rotate(PI/6)
      c.beginPath();c.moveTo(0,51);c.quadraticCurveTo(39,79,0,121);c.quadraticCurveTo(-39,79,0,51);c.stroke()
      c.beginPath();c.moveTo(0,132);c.lineTo(6,140);c.lineTo(0,147);c.lineTo(-6,140);c.closePath();c.fillStyle='#ffdf91';c.fill()
    }
    for(let j=0;j<4;j++){
       c.rotate(PI/2);c.beginPath();c.moveTo(-216,-85);c.lineTo(-216,-215);c.lineTo(-88,-215)
       c.bezierCurveTo(-180,-207,-84,-119,-164,-146);c.bezierCurveTo(-184,-145,-164,-199,-145,-172);c.stroke()
    }
 })
 // Reflect gold separately in the embroidery. Use the inherited weave in the folds.
 const m=new Pbr({map:pattern,vertexColors:true,side:Both,roughness:.65,metalness:.108})
 m.customProgramCacheKey=()=>'silk35-drape'
 const apply=m.onBeforeCompile
 m.onBeforeCompile=shader=>{
   apply(shader)
   // Reject a whole side panel when the play camera brushes it. Keep its baked shadows.
   shader.vertexShader='attribute vec4 silkAxis;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec3 localEye=cameraPosition-vec3(150.,0.,-4.);
      vec2 gap=abs(localEye.xz-silkAxis.xy);
      if(silkAxis.w>.01 && gap.x<1.21 && gap.y<silkAxis.w+.61 && localEye.y>silkAxis.z-.79)
        gl_Position=vec4(2.,2.,2.,1.);`)
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
       float thread=smoothstep(.37,.73,texture2D(map,vMapUv).g);
       vec2 yarn=vMapUv*vec2(382.,506.);
       vec2 visibility=1.-smoothstep(vec2(.09),vec2(.46),fwidth(yarn));
       float grain=dot(cos(6.28318*yarn)*visibility,vec2(.054,.039));
       float selvedge=1.-smoothstep(.009,.023,min(vMapUv.x,1.-vMapUv.x));
       float motif=sin(vMapUv.y*294.)*sin(vMapUv.x*238.);
       diffuseColor.rgb*=.91+grain+motif*.026+.29*selvedge;
       #include <color_fragment>
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.869,.416,.107),thread*.54);
    `)
 }
 const mesh=add(root,g,m);mesh.name='Silk canopy';mesh.frustumCulled=false;mesh.receiveShadow=true
 let then=-100
 return (t,wind)=>{
    if(t>=then&&t-then<.029)return
    then=t
    const p=g.attributes.position
    for(const {x,y,z,w,l,yaw,off,style}of panels){
       for(let j=0;j<=rows;j++){
          const v=j/rows,phi=2.57*t+v*-3.57+x*.67+z*.83
          for(let i=0;i<=cols;i++){
             const u=i/cols,lo=(u-.5)*w
             const bend=.139*cos(u*24.55+v*.71)+.032*sin(u*51.3+v*1.2)+v*(.29*sin(phi+u*1.58)+.18*sin(phi*1.47-u*3.6))
             const sag=style===2?v*(.54-1.47*(u-.41)**2):v*(.095*sin(u*8.47)+.085*cos(13.6*u)+.39*sin(1.8*PI*u+phi)*v*v)
             const sway=.14*sin(phi+u*.62)+wind*1.42
             p.setXYZ(off+j*(cols+1)+i,x+cos(yaw)*lo+sin(yaw)*bend+v*v*sway,
                 y-v*l+sag+.25*v*v*sway*sway,z+cos(yaw)*bend-sin(yaw)*lo+.28*sin(phi)*v*v)
          }
       }
    }
    p.needsUpdate=true;g.computeVertexNormals()
 }
}
function crown(root,map){
 const orbit=join(root,'照夜侯 · 背光'),wheel=join(orbit,'十六翎')
 const brassMat=new Pbr({color:0xb6762c,metalness:.62,roughness:.365,vertexColors:true})
 const filigree=layer(wheel,brassMat,'太阳纹')
 const fireMat=flat(0xffb63e,{vertexColors:true})
 const tracery=layer(wheel,fireMat,'羽芒',false)
 for(const r of [1.04,1.11,1.189,1.35]) (r===1.11?tracery:filigree).shape(new Torus(r,r===1.11?.029:.022,6,80),0xffdb9a,0,0,0)
 for(let i=0;i<32;i++){
    const a=turn*i/32,k=i%4===0?.54:i%2?.09:.31
    const q=(r,v=0)=>[r*sin(a+v),r*cos(a+v),0]
    for(const s of [-1,1])rod(filigree,...q(1.245,.081*s),...q(1.39+k),.022,0xffd494,5)
    tracery.shape(new Sphere(.036,6,5),0xffe6b7,...q(1.317))
    if(i%2===0)rod(tracery,...q(1.13),...q(1.4+k),.014,0xffdeb5,5)
 }
 filigree.flush();tracery.flush()
 const aura=glow(orbit,map,0xff8c1b,0,.06,-.032,3.22,.62)
 return (d,t,b)=>{
    const waiting=!d.active,alive=waiting||b.hp>0
    orbit.visible=alive&&!waiting
    if(!alive)return
    const x=b.x-X,z=b.z-Z
    orbit.position.set(x-.65*sin(b.yaw),H+2.45+.095*sin(1.92*t),z-.65*cos(b.yaw));orbit.rotation.y=b.yaw
    wheel.rotation.z=.103*t+.35*b.arc33
    orbit.scale.setScalar(waiting?.72:.77+.25*b.arc33+.079*sin(1.55*t))
    fireMat.color.setHex(d.stage===2?0xff4821:0xffc35c)
    aura.material.opacity=waiting?.89:.37+.23*b.arc33
 }
}
// The crown and pendant strands follow the original head bone. The extra
// objects are separate drawables, so the base character can still be reused.
function diadem(node){
 const head=node.root.getObjectByName('Head')
 if(!head)return null
 const group=join(head,'日轮 · 金旒')
 const mat=new Pbr({metalness:.46,roughness:.294,vertexColors:true,side:Both})
 const bright=flat(0xffc56a,{vertexColors:true,side:Both})
 const frame=layer(group,mat,'冕板'),eyes=layer(group,bright,'火纹',false)
 const onyx=0x361b20
 for(const s of [-1,1]){
    rod(frame,0,.113,-.151,s*.166,.161,-.088,.018,gild,9)
    rod(frame,s*.166,.16,-.088,s*.248,.31,.054,.015,brass,9)
    for(let j=0;j<4;j++){
       const l=.18+.031*j
       rod(frame,s*(.075+j*.028),.125,-.114,s*l,.25+.042*j,.08,.028,0x912316,7)
       rod(frame,s*l,.25+.042*j,.08,s*(l+.025),.29+.042*j,.115,.008,rim,6)
    }
    frame.beam(s*.152,-.062,.033,.042,.086,.235,0x8e1b0c,0,s*.18)
    for(let j=0;j<12;j++){
      const r=.146+.02*sin(j*.22)
      frame.shape(new Sphere(.009,7,5),j%3?rim:onyx,r*s,.032-.023*j,-.081)
    }
    frame.pillar(.162*s,-.084,-.335,.029,.014,.118,red,7)
    eyes.pillar(.162*s,-.084,-.224,.02,.022,.018,0xff9a3c,7)
 }
 frame.shape(new Torus(.039,.008,6,23),gild,0,.147,-.172)
 eyes.shape(new Sphere(.023,10,7),0xff6531,0,.147,-.173)
 const a=frame.flush(),b=eyes.flush()
 return {update(t,e){group.visible=e.state!=='dead';group.rotation.z=.021*sin(2.6*t);bright.color.setHex(e.stage===2?0xff6625:0xffd585)},release(){a.geometry.dispose();b.geometry.dispose();mat.dispose();bright.dispose();head.remove(group)}}
}
