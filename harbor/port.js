// The elevated causeway, canal, ships and bell use the production renderer.
// Static ornament is collected into shared vertex-colour batches.
import {G as Group,M as Pbr,t as Box,k as Cylinder,aa as Torus,ab as Sphere,n as Plane,q as Disc,B as Geo,o as Attr,D as Both,C as Color,P as Points,i as PointMat} from '../l-BkoRo2O1y41P.js'
import {add,layer,flat,annulus,glow,paint,soft,sea,stoneMaterial} from '../tide/court.js'
import {X,Z,deck,deckY as H,bed,west,gutter,gates,bell,quay} from './dock.js'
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
export function makeHarbor(scene,high){
 const root=join(scene,'沉钟船坞 · 南棂港',X,0,Z)
 const map=soft(),{mat,scan}=stoneMaterial()
 const standard=mat.onBeforeCompile
 mat.customProgramCacheKey=()=> 'harbor32-wet-timber'
 mat.onBeforeCompile=s=>{
    standard(s)
    s.fragmentShader=s.fragmentShader.replace('vec2 st=stoneP.xz*.68+stoneP.y*vec2(.29,.43);', `
       float board=step(vColor.g*1.32,vColor.r);
       vec2 st=stoneP.xz*mix(vec2(.68),vec2(.21,2.72),board)+stoneP.y*vec2(.29,.43);
    `).replace('3.32*(rock.b-.427)','4.28*(rock.b-.427)').replace('vec2 bump31=(rock.rg-.466)*.88;',`
       vec2 bump31=(rock.rg-.466)*mix(vec2(.88),vec2(.31,1.24),board);
    `).replace('clamp(.46+(rock.a-.515)*2.77,.28,.85)','clamp(.53+(rock.a-.515)*3.2,.32,.86)')
 }
 const seaTime=sea(root,scan)
 // Break the reflected moon into ripples. Keep the waterline legible against dark timber.
 const water=seaTime.surface.material
 water.fragmentShader=water.fragmentShader
   .replace('float dy=(ripple.y+r2.y*.78);',`
     vec2 chop=texture2D(surface,field*vec2(.216,1.67)+clock*vec2(-.034,.079)).rg-.475;
     float dy=ripple.y+r2.y*.78+chop.x*.82;
   `)
   .replace('dir+.28*ripple+.12*r2','dir+.71*ripple+.36*r2+.84*chop')
   .replace('(.18*warm+.76*shine)*(.13+crest)','(.168*warm+.63*shine)*(.073+crest)')
   .replace('gl_FragColor=vec4(col,',`
     float band=abs(field.x-.2);
     float canal=(1.-smoothstep(5.15,5.64,abs(field.y)))*(1.-smoothstep(2.23,2.51,band));
     float banks=pow(clamp((band+4.*dy)/2.31,0.,1.),3.);
     float lantern=pow(.5+.5*cos(5.027*(field.y+dy*2.87)),6.);
     col+=canal*vec3(.025,.43,.42)*(.047+1.18*lantern*banks);
     gl_FragColor=vec4(col,`)
 const bronze=new Pbr({vertexColors:true,roughness:.39,metalness:.67,side:Both})
 const timber=new Pbr({vertexColors:true,metalness:.17,roughness:.65,side:Both})
 const lamp=flat(0xffffff,{vertexColors:true,side:Both})
 const rock=layer(root,mat,'Basalt / quay')
 const M=layer(root,bronze,'Pier / cast bronze')
 const W=layer(root,timber,'Lacquer + tile')
 const L=layer(root,lamp,'Candlelight',false)
 function lampPost(x,z,y=H,c=0xffb95e,scale=1){
    const k=scale
    W.pillar(x,z,y,.165*k,.115*k,.53*k,iron,8)
    M.pillar(x,z,y+.51*k,.181*k,.16*k,.07*k,gild,8)
    L.pillar(x,z,y+.58*k,.129*k,.121*k,.278*k,c,8)
    M.pillar(x,z,y+.858*k,.24*k,.077*k,.14*k,iron,6)
    M.pillar(x,z,y+.98*k,.056*k,.009*k,.13*k,gild,6)
 }
 function drop(x,y,z,k=1,coral=false){
    const c=coral?0xf14c25:0xffad47
    L.shape(new Sphere(.27*k,12,9).scale(1,1.32,1),c,x,y,z)
    for(const v of [-1,1])M.pillar(x,z,y+.28*v*k-.06*k,.165*k,.165*k,.092*k,brass,10)
    for(let i=0;i<6;i++){
       const a=i*PI/3
       M.shape(new Torus(.269*k,.0075*k,3,15).scale(1,1.32,1),brass,x,y,z,0,a)
    }
    W.pillar(x,z,y-.83*k,.043*k,.016*k,.52*k,red,5)
    glow(root,map,c,x,y,z,k*2.7,.41)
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
 // Stone landing strips and individually modelled deck boards.
 for(const s of [-1,1]){
    rock.beam(-2,s*8.2,.73,14.22,5.4,1.38,0x293945)
    for(let i=0;i<22;i++){
       const z=s*(5.5+(i+.5)*.244)
       for(let j=0;j<5;j++){
          const x=-9.1+(j+.5)*2.84
          rock.beam(x,z,H-.117,2.831,.236,.229,[0x715649,0x533c33,0x725647,0x574744,0x685043][(j*17+i*13)%5])
       }
    }
    for(let x=-9;x<5.3;x+=1.42){
       W.pillar(x,s*5.59,-.7,.21,.18,H+.76,cedar,9)
       M.pillar(x,s*5.59,H-.39,.232,.232,.12,gild,9)
       M.pillar(x,s*5.59,.64,.22,.22,.15,iron,9)
    }
    for(const x of [-8.87,-4.08,-2.33,2.77,4.9]){
       M.beam(x,s*8.17,H,.046,5.32,.022,gild)
       for(let i=0;i<7;i++)M.pillar(x,s*(5.95+.677*i),H,.041,.03,.028,rim,8)
    }
    W.beam(-2,s*5.57,H-.252,14.4,.27,.32,cedar)
    M.beam(-2,s*5.55,H-.064,14.4,.25,.055,gild)
    for(let i=0;i<7;i++){
       const x=-8.7+i*2.24
       if(s===1&&abs(x-quay.x)<2.1)continue
       lampPost(x,s*10.65,H,0xffc883,.95)
       if(i<6&&!(s===1&&abs(x+1.12-quay.x)<2.05))line(M,[x,H+.43,s*10.65],[x+2.24,H+.43,s*10.65],.23,.026)
    }
    for(const x of [-8.7,-3.95])lampPost(x,s*5.83,H,0xffbd62,1.43)
    for(const x of [-2.39,2.77])lampPost(x,s*5.51,H,0x65f7e8,1.08)
 }
 // Lower lane slopes share their heights with the physics surface.
 for(let j=0;j<44;j++){
    const a=-5.5+j*.25,b=a+.25,z=(a+b)*.5,A=deck(X,Z+a),B=deck(X,Z+b)
    rock.shape(new Box(4.74,.15,hypot(.25,B-A)-.004),[0x304857,0x495957,0x465153][j%3],gutter,(A+B)*.5-.078,z,-atan2(B-A,.25))
    for(const side of [-1,1]){
       const x=gutter+side*2.48
       rock.beam(x,z,1.035,.215,.249,2.143,slate)
       if(j%5===2){lampPost(x,z,H,0x71ffe9,.74);L.beam(x-side*.164,z,bed+.188,.055,.221,.21,0x80fff0)}
    }
 }
 for(const s of [-1,1]){
    M.beam(gutter+s*2.45,0,H,.309,11,.047,0x64716b)
    for(let j=0;j<6;j++)M.beam(gutter+s*2.286,0,.6+j*.22,.048,10.95,.048,gild)
 }
 const bridge=join(root,'折潮桥',west,H,5.5)
 const plank=layer(bridge,mat,'Bridge planks'),edging=layer(bridge,bronze,'Bridge binding'),guide=layer(bridge,lamp,'Bridge gold',false)
 for(let i=0;i<40;i++){
    const z=-.1375-i*.275
    plank.beam(0,z,-.117,4.43,.264,.23,i%4===0?0x70554a:0x573b2e)
    for(const s of [-1,1]){
       edging.pillar(s*1.85,z,0,.043,.036,.032,gild,6)
       if(i%8===1){
          edging.pillar(s*2.13,z,0,.104,.081,.716,iron,8)
          guide.pillar(s*2.13,z,.72,.084,.07,.131,0xffbc64,8)
          if(i<32)line(edging,[s*2.13,.62,z],[s*2.13,.62,z-2.2],.23,.022)
       }
    }
 }
 for(const s of [-1,1]){
    edging.beam(s*1.986,-5.5,-.18,.206,11,.412,brass)
    guide.beam(s*1.873,-5.5,.012,.013,10.97,.008,0xfaba62)
    for(let i=0;i<5;i++)edging.beam(s*.175,-1.4-i*2.08,.009,.04,.488,.019,rim,-s*.86)
 }
 plank.flush();edging.flush();guide.flush()
 // Bell and its tower, beyond the north landing.
 const cx=bell.x,cz=bell.z
 const bellBody=join(root,'沉钟 · 潮生',cx,H+4.94,cz)
 const vessel=layer(bellBody,bronze,'Patina / bell')
 for(const [b,t,y,h,c] of [[1.33,1.31,-3.68,.14,gild],[1.31,1.02,-3.54,.52,0x526c62],[1.02,.85,-3.02,1.75,0x506457],[.85,.67,-1.27,.29,0x455850],[.67,.21,-.98,.227,gild],[.12,.12,-.77,.81,iron]])vessel.pillar(0,0,y,b,t,h,c,48)
 for(const [r,y]of [[1.31,-3.52],[1.13,-3.23],[1.04,-3.03],[.969,-2.49],[.916,-1.86],[.864,-1.37],[.81,-1.19]])vessel.shape(new Torus(r,.052,7,54),gild,0,y,0,PI/2)
 for(let i=0;i<28;i++){
    const t=i*turn/28
    for(const y of [-1.57,-2.77])vessel.shape(new Sphere(.055,7,5),rim,(y<-2?1.02:.898)*sin(t),y,(y<-2?1.02:.898)*cos(t))
    if(!(i%2))rod(vessel,1.14*sin(t),-3.27,1.14*cos(t),.69*sin(t),-.96,.69*cos(t),.022,gild)
 }
 vessel.flush()
 const tongue=add(bellBody,new Cylinder(.088,.142,1.33,14),new Pbr({color:rim,metalness:.56,roughness:.32}),0,-3.61,0)
 const bellLight=glow(bellBody,map,0xff9638,0,-3.91,.318,3.2,.75)
 for(const s of [-1,1]){
    for(const z of [-11.14,-9.95]){
       const x=cx+s*3.24
       W.pillar(x,z,0,.285,.229,H+5.54,red,16)
       for(const y of [H-.4,H+.14,H+.57,H+4.24,H+4.48,H+4.72])M.pillar(x,z,y,.333,.318,.124,gild,16)
    }
    drop(cx+s*2.61,H+3.66,cz+1.15,1.13,true)
 }
    for(let i=0;i<3;i++)M.beam(cx,cz,H+4.99+i*.16,7.69,.52,.116,i===1?red:brass)
    for(let i=0;i<4;i++)W.pillar(cx+(i-1.5)*1.31,cz,H+5.9,.122,.124,2.08,red,10)
 roof(cx,H+5.45,cz,4.82,2.36,1.06);roof(cx,H+7.8,cz,3.38,1.91,.78)
 M.pillar(cx,cz,H+9.2,.227,.028,1.58,rim,8)
 glyph(root,'归潮',cx,H+4.78,cz+.48,'#ffe1a3',.92,.99)
 // Each capstan can operate the common floodgate from either bank.
 const wheels=[]
 for(const g of gates){
    const x=g.x,z=g.z
    W.pillar(x,z,H,.54,.445,.56,iron)
    M.pillar(x,z,H+.5,.423,.333,.34,gild)
    const ring=join(root,'绞盘',x,H+1.23,z),br=layer(ring,bronze,'Wheel spokes')
    br.shape(new Torus(.586,.07,7,40),gild,0,0,0)
    for(let i=0;i<4;i++)br.beam(0,0,0,.072,.16,1.5,brass,0,i*PI/4)
    br.flush();wheels.push(ring)
    add(ring,new Torus(.48,.029,6,40),flat(0x84ffeb))
    glow(root,map,0x55f3ff,x,H+1.18,z,2.31,.59)
 }
 const channel=annulus(root,1.4,.037,H+.025,flat(0x61eddc),gates[0].x,gates[0].z)
 const port=annulus(root,1.59,.041,H+.023,flat(0xffcd64),quay.x,quay.z)
 const grab=annulus(root,1.94,.041,H+.024,flat(0xffdf94),bell.x,bell.z)
 // Fleets, rope catenaries and skyline.
 function junk(x,z,k,direction,scarlet){
    // Curved planked hull with upward swept prow and stern, convex ribbed sails.
    const point=(v,l,s)=>[x+s*(.56+.96*l)*k*(.38+.62*sin(v*PI)),.11+k*(1.66*l+1.16*abs(2*v-1)**4),z+k*direction*(v-.5)*(9+1.2*l)]
    for(const s of [-1,1]){
       quilt(W,(i,j)=>point(i,j,s),4,20,0x402a23)
       for(let i=0;i<16;i++)for(let h of [.62,.95,1])rod(M,...point(i/16,h,s),...point((i+1)/16,h,s),.056*k,h<1?brass:gild)
    }
    W.beam(x,z,1.63*k,2.42*k,7.89*k,.34*k,cedar)
    const height=11.72*k
    W.pillar(x,z,.96*k,.142*k,.076*k,height,cedar)
    for(const side of [-1,1]){
       const p=(v,u)=>[x+(.48*sin(PI*v)+.37*sin(PI*u))*k, (2.88+8.19*u+v*(.55-u*.41))*k,z+side*(.08+(2.86-.79*u-.54*u*u)*v)*k]
       for(let i=0;i<7;i++){
          quilt(W,(v,u)=>p(v,(i+u)/7),3,6,scarlet?(i%2?0x933525:0x7c291c):(i%2?0xc3a277:0x947b5c))
          for(let j=0;j<5;j++)rod(W,...p(j/5,i/7),...p((j+1)/5,i/7),.04*k,cedar)
       }
       line(W,[x,height,z],[x,2.96*k,z+side*4.74*k],k*.51,k*.024,iron)
       for(const v of [.25,.62,.92])line(W,[x+.04,height,z],p(1,v),.32*k,.015*k,iron)
       drop(x+.15,2.58*k,z+side*4.4*k,k*.83,true)
    }
 }
 junk(8.65,-3,1.05,1,true)
 junk(-13.56,-2,1.04,-1,false)
 junk(15.2,-18,1.17,-1,false)
 junk(-21.4,-17.7,.91,1,true)
 junk(9.7,12.67,.86,-1,true)
 junk(-12.5,14.3,.78,1,true)
 // Moored ferry at the return platform stays below the gameplay camera.
 for(const s of [-1,1]){
   W.beam(quay.x+s*1.18,13.95,1.566,.22,5.92,.91,cedar)
   M.beam(quay.x+s*1.18,13.95,2.04,.235,5.98,.074,gild)
   lampPost(quay.x+s*1.22,15.7,2.05,0xffbc76,1.35)
 }
 W.beam(quay.x,13.69,1.46,2.33,5.91,.28,0x493c33)
 for(let i=0;i<24;i++){
    const a=turn*i/24,r=26.4+5.75*sin(i*1.57)+(i===9||i===15||i===21||i===3||i===19?7:0),x=sin(a)*r,z=cos(a)*r,y=4+2.71*sin(2.78*i)+2.34*(i%4)
    rock.pillar(x,z,-.6,2.55,1.93,y,[0x405560,0x354958,0x344a4e][i%3],8)
    const floors=max(1,Math.floor(y/2.7))
    for(let j=0;j<floors;j++){
       const lo=-.6+j*y/floors,dh=y/floors,r=2.55-j*.62/floors
       W.pillar(x,z,lo,r+.19,r+.15,.19,navy,8)
       M.pillar(x,z,lo+.18,r+.1,r+.14,.069,brass,8)
       if((i+j)%3===0){
          W.pillar(x,z,lo+.22,r+.66,r+.23,.32,cedar,8)
          M.pillar(x,z,lo+.188,r+.68,r+.67,.062,gild,8)
       }
       for(let k=-2;k<=2;k++){
          const phi=a+PI+k*PI/4,u=sin(phi),v=cos(phi)
          W.beam(x+u*(r*.92),z+v*(r*.92),lo+dh*.5,.22,.23,dh,cedar,phi)
          if((k+j+i)%3===0)continue
          const side=phi+PI/8,o=sin(side),b=cos(side),R=r-.082
          W.beam(x+o*R,z+b*R,lo+.58*dh,.76,.128,.94,night,side)
          W.beam(x+o*R,z+b*R,lo+.58*dh+.55,1.01,.54,.127,cedar,side)
          for(let w=-1;w<=1;w++)L.beam(x+o*(R+.083)+w*b*.185,z+b*(R+.083)-w*o*.185,lo+.58*dh,.11,.049,.67,(k+i)%2?0xce7843:0xffbf68,side)
       }
    }
    const tiers=[2,3,4,3,2][i%5]
    for(let n=0;n<tiers;n++){
       M.pillar(x,z,y-.86+1.25*n,2.47-n*.34,1.53-n*.27,.58,0x21343e,8)
       W.pillar(x,z,y-.28+1.25*n,1.54-n*.27,1.54-n*.27,.71,night,8)
       for(let j=0;j<8;j++)if((i+n+j)%4){
           const d=j*PI/4
           L.beam(x+sin(d)*(1.5-n*.25),z+cos(d)*(1.5-n*.25),y+.082+1.25*n,.17,.11,.39,0xd99451,d)
       }
    }
    M.pillar(x,z,y+2.76+1.25*(tiers-3),1.61-(tiers-3)*.28,.09,1.41,navy,8)
    M.pillar(x,z,y+4.11+1.25*(tiers-3),.099,.026,1.12,brass,6)
 }
 for(const s of [-1,1]){
    const x=s<0?-9.41:5.55
    for(const z of [-6.21,6.21]){
       W.pillar(x,z,-.48,.239,.189,8.35,cedar,12)
       W.beam(x,z,7.39,2.07,.2,.18,red);drop(x-s*.91,6.81,z,.91,true)
       for(const h of [1.12,2.11,2.27,5.87,7.06,7.69])M.pillar(x,z,h,.248,.24,.125,gild,10)
       if(z<0)line(W,[x,7.53,z],[cx+3.21*s,7.38,cz],.68,.026,navy)
    }
    line(W,[x,7.52,-6.21],[x,7.52,6.21],1.14,.028,cedar)
    for(let j=1;j<7;j++){let t=j/7;drop(x,7.21-4*t*(1-t)*1.14,-6.21+12.42*t,.69,j%2===0)}
    for(let i=0;i<7;i++)lampPost(x*.975,7.44+i*.52,H,0xff9234,.77)
 }
 // Semaphore and moon disc behind the west skyline.
 const disc=add(root,new Disc(6.15,112),flat(0xffd696),10.2,15.12,-42)
 glow(root,map,0xff9b43,10.2,15.1,-41.6,33,.74)
 for(let i=0;i<61;i++){
   const t=i*2.39996,r=12.5+(i*11%14),x=r*cos(t),z=r*sin(t)
   L.pillar(x,z,2.65+(i*17%34)*.39,.119,.142,.339,0xffad53,6)
 }
 rock.flush();M.flush();W.flush();L.flush()
 const shadows=Array.from({length:5},()=>add(root,new Plane(1.82,1.32),flat(0x06080d,{map,transparent:true,depthWrite:false,opacity:.88})))
 for(const o of shadows)o.rotation.x=-PI/2
 const sparks=new Geo(),buf=[]
 for(let i=0;i<(high?376:146);i++)buf.push(sin(i*2.4)*(3+i%17),2+(i%53)*.11,cos(i*2.4)*(5+i%17))
 sparks.setAttribute('position',new Attr(buf,3))
 const motes=new Points(sparks,new PointMat({size:.121,map,color:0xffbb74,opacity:.78,transparent:true,depthWrite:false,blending:2}));root.add(motes)
 const posts=[...gates,bell,quay]
 const markers=posts.map((e,i)=>{
    let o=glyph(root,['闸','闸','钟','舟'][i],e.x,i===2?H+2.7:i===3?H+1.74:H+2.51,e.z,i<2?'#9ef6eb':'#ffe3a2',.49,.571)
    if(i===2)o.position.z+=1.44
    return o
 })
 return {tick(game,t,cam,actors){
    const d=game.dock,p=game.players[0]
    seaTime.value=t;seaTime.surface.position.y=d.water
    bridge.rotation.x=1.28*d.lift*d.lift*(3-2*d.lift)
    for(const q of wheels)q.rotation.z=d.lift*PI*2.65
    port.visible=d.carry||d.expired
    channel.visible=!d.open&&!d.expired
    grab.visible=!d.carry&&!d.expired
    tongue.visible=bellLight.visible=!d.carry
    bellBody.rotation.z=d.ring*.105*sin(d.ring*8)
    motes.position.y=.259*sin(t*.65);motes.rotation.y=t*.035
    for(let i=0;i<markers.length;i++){
       const m=markers[i],obj=posts[i]
       m.quaternion.copy(cam.quaternion)
       m.visible=hypot(cam.position.x-X-m.position.x,cam.position.y-m.position.y,cam.position.z-Z-m.position.z)>2.46&&(i===3?port.visible:i===2?grab.visible:!d.expired)&&hypot(p.x-X-obj.x,p.z-Z-obj.z)>1.78
    }
    actors.slice(0,5).forEach(({a},i)=>{
       const o=shadows[i];o.visible=a.hp>0;o.position.set(a.x-X,deck(a.x,a.z)+.022,a.z-Z)
       o.rotation.x=-PI/2
       if(d.inCut&&i===0&&abs(a.z-Z)>2.45&&abs(a.z-Z)<5.5)o.rotation.x-=Math.sign(a.z-Z)*atan2(H-bed,3.05)
    })
 },dispose(){map.dispose();scan.dispose()}}
}
