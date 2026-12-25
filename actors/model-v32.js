import {lit39} from './light39.js'
import {optics} from './optics37.js'
import {sculpt} from './expression.js'
import {installMoeFace} from './moe-face.js'
import {b as Attribute} from '../l-BkoRo2O1y41P.js'
const {min,max,abs,exp,hypot,sqrt}=Math
const fade=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const bell=(v,r)=>exp(-(v*v)/(r*r))
function shapeHair(id,x,y,z,X,Y,Z,fiber,b){
  const values=fiber.array||fiber
  const strand=max(0,min(1,(values[b+2]-24)/180))*max(0,min(1,(96-values[b+3])/64))
  if(strand<.0001)return [X,Y,Z]
  const k=abs(x),cap=strand*fade(1440,1510,y)*(1-fade(-15,45,z)),strength=[.035,.032,.055,.030][id]
  X*=1-strength*cap;Z=-15+(Z+15)*(1-strength*1.08*cap)
  const tip=strand*fade(1400,1445,y)*fade(1540,1480,y)
  X+=Math.sign(x)*k*[.020,.022,.024,.021][id]*tip
  Y-=[1.0,1.2,1.2,1.1][id]*tip;Z+=(z<0?-1:1)*tip
  const fringe=strand*fade(1420,1460,y)*fade(1570,1520,y)*fade(10,45,z)
  const low=fringe*fade(1510,1465,y)
  Y+=[3.2,3.4,3.0,2.6][id]*low+Math.sin(x*.31)*.65*fringe
  Z-=1.4*fringe;X+=Math.sin(x*.22)*.45*fringe
  const opening=strand*fade(1440,1480,y)*(1-fade(1540,1570,y))*fade(36,12,k)*fade(30,55,z)
  X+=Math.sign(x)*[3.2,1.8,1.2,1.6][id]*opening;Z-=[1.1,.7,.5,.6][id]*opening
  if(id===0){
    // Twin tails: slimmer ribbons rather than dense cylindrical ringlets.
    const twin=strand*fade(1180,1320,y)*fade(105,145,k)
    X=Math.sign(x)*k*(1-.10*twin);Z=-35+(Z+35)*(1-.14*twin);Y-=2.0*twin
  }else if(id===1){
    // The high ponytail stays long, with a narrower flowing cross-section.
    const pony=strand*fade(-35,-75,z)*fade(1320,1420,y)
    X*=1-.060*pony;Z=-40+(Z+40)*(1-.110*pony);Y-=2.0*pony
  }else if(id===3){
    // Separate the dark ponytail's outer ribbons without flattening its length.
    const pony=strand*fade(-35,-75,z)*fade(1320,1420,y)
    X*=1-.070*pony;Z=-40+(Z+40)*(1-.100*pony);Y-=2.5*pony
  }
  return [X,Y,Z]
}
// Dimensions are millimetres at the shared bind scale. The four sculpts have
// different centres of projection. Keep portrait shader landmarks in bind space.
const profiles=[
  {chin:1443,lip:1468,nose:1489,depth:87,raise:7.6,jaw:-.035,point:4.0,tip:2.4,neck:5},
  {chin:1429,lip:1459,nose:1479,depth:70,raise:8.2,jaw:-.038,point:4.0,tip:2.6,neck:12.8},
  {chin:1439,lip:1469,nose:1491,depth:74,raise:7.4,jaw:-.045,point:3.8,tip:2.8,neck:8},
  {chin:1445,lip:1477,nose:1496,depth:98,raise:5.4,jaw:-.026,point:2.6,tip:2.2,neck:3.8}
]
export function polish(g,id,scale,bones,ids){
  const {position,normal,fiber,skinWeight}=g.attributes, uv=position.array, orig=uv.slice(),norm=normal.array
  g.setAttribute('dfRest',new Attribute(orig,3))
  const mul=1000/scale, back=1/mul,P=profiles[id]
  const region=new Float32Array(position.count),normalRegion=new Float32Array(position.count),points=[],n=position.count
  for(let i=0;i<n;i++){
    const a=i*3,b=i*4,x=mul*orig[a],y=mul*orig[a+1],z=mul*orig[a+2],k=abs(x)
    let X=x,Y=y,Z=z
    if(y>1310){
      // Slightly shorter neck line, blended through the shoulder girdle.
      const high=fade(1340,1460,y)*fade(276,110,k)
      Y-=high*P.neck
      const mask=fade(19,49,z)*fade(69,49,k)*fade(P.chin-17,P.chin+4,y)*fade(P.nose+34,P.nose+15,y)
      if(mask>.0001){
        const under=bell(y-P.chin-6,20)*mask
        const cheek=bell(y-P.lip-11,22)*bell(k-37,24)*mask
        const tip=bell(y-P.nose,10)*bell(x,8.5)*fade(P.depth-4,P.depth+8,z)*mask
        const line=bell(y-P.lip+1,7.5)*bell(x,14)*mask
        const mentis=bell(y-(P.lip+P.chin)*.5,9.5)*bell(x,18)*mask
        const softCorner=bell(y-P.lip-13,10)*bell(k-22,11)*mask
        X+=x*(P.jaw*under-.004*cheek)
        // A rounded/pointed chin needs a lower centre and lifted outer corners.
        // Stay inside the established face region so normals are recomputed.
        Y+=under*(P.raise*fade(7,38,k)-P.point*bell(x,13))
        Z+=under*(id===2?3.4:[2.2,2.05,0,1.8][id])+.62*line+1.04*cheek-P.tip*tip
        Z+=[.55,.70,.55,.70][id]*mentis+.30*softCorner
        region[i]=mask*(.46+.47*bell(y-P.chin,19))*fade(P.depth+19,P.depth+7,z)
        normalRegion[i]=mask*.72
        // Region collection happens after all face-only deformations.
      }
      // Shape the nape where the neck meets the collar, retaining costume seams.
      const throat=fade(1349,1386,y)*fade(1456,1429,y)*fade(74,41,k)*fade(76,34,abs(z))
      X*=1-throat*(id===3?.024:.057)
      Z*=1-throat*.041
    }
    if(y>300&&y<1430){
      const bodice=fade(177,105,k)*bell(y-1038,108)
      const ankle=fade(180,117,k)*bell(y-377,107)
      X+=x*bodice*[.052,.039,.068,.043][id]+(x-Math.sign(x)*89)*ankle*.045
      Z+=z*(.052*bodice+.044*ankle)
      // Relax the squared outer shoulder without shrinking the decorated pauldron.
      const cap=fade(115,195,k)*fade(287,209,k)*fade(1260,1340,y)*fade(1430,1380,y)
      Y-=[4.8,12,5.2,7.8][id]*cap
    }
    if(id===2&&y>1395&&y<1600&&k<85&&z>12){
      const out=sculpt(x,y,z,X,Y,Z)
      X=out[0];Y=out[1];Z=out[2]
    }
    if(id!==2&&y>1395&&k<85&&z>12){
      const h=y-P.nose,u=abs(x),mask=fade(35,60,z)*bell(u,9)*bell(h,18)
      Y+=mask*[.45,-.35,0,.35][id]*bell(h,5)
      Z+=mask*([.30,.65,0,.45][id]*bell(h-13,8)-.30*bell(h+10,5))
    }
    if(y>1310&&y<P.nose+40){
      // Target a continuous V silhouette instead of repeatedly scaling the whole lower face.
      const values=fiber.array||fiber
      const strand=max(0,min(1,(values[b+2]-24)/180))*max(0,min(1,(96-values[b+3])/64))
      const vertical=fade(P.chin-42,P.chin-22,y)*(1-fade(P.nose+20,P.nose+40,y))
      const skin=(1-strand)*fade(18,36,z),weight=vertical*skin
      const widths=[[25,52],[27,54],[28,55],[33,58]][id],linear=fade(P.chin,P.nose+5,y),f=.32*linear+.68*sqrt(linear*(2-linear))
      const target=widths[0]+(widths[1]-widths[0])*f,raw=max(0,k-target),excess=30*(1-exp(-raw/30)),change=weight*min(1,excess/8)
      X-=Math.sign(x)*excess*.86*change;Y-=[.3,.4,1.1,.4][id]*change;Z+=.65*change
      region[i]=max(region[i],change*.60)
      normalRegion[i]=max(normalRegion[i],vertical*(1-strand)*fade(-16,28,z)*fade(84,66,k))
    }
    if(id===0&&y>1120&&y<1490){
      const values=fiber.array||fiber,strand=max(0,min(1,(values[b+2]-24)/180))*max(0,min(1,(96-values[b+3])/64))
      const neck=(1-strand)*fade(1120,1210,y)*fade(1490,1400,y)*fade(76,38,k)
      X+=Math.sign(x)*1.8*neck;Z+=1.1*neck
    }
    if(y>1400){
      const out=shapeHair(id,x,y,z,X,Y,Z,fiber,b)
      X=out[0];Y=out[1];Z=out[2]
    }
    // Gentle continuous 3D spatial fields (pure functions of x,y,z -> no surface folding).
    if(id===3){
      const wB=bell(x,46)*bell(y-1590,26)*bell(z-82,26)
      Y-=11*wB;Z+=5*wB
      const wC=bell(x,54)*bell(y-1640,20)*bell(z-20,38)
      Y-=9*wC
      // Bring side hair volume gently forward/down to frame outer cheeks as cute side locks.
      const wSide=Math.exp(-Math.pow((k-58)/12,2))*bell(y-1502,34)*bell(z-24,22)
      X-=Math.sign(x)*3*wSide;Y-=7*wSide;Z+=9*wSide
      const wN=bell(y-1372,22)*Math.exp(-Math.pow(x/42,2))*bell(z,38)
      X-=x*.06*wN
      // Feminine moe face proportion: shorter chin/lower face, smaller softer nose, fuller cheek apples, slimmer neck.
      const wChin=bell(k,25)*bell(y-1441,12)*bell(z-74,28)
      Y+=6.0*wChin
      const wNoseTip=bell(k,8.5)*bell(y-1497,12)*bell(z-92,20)
      Z-=5.5*wNoseTip
      const wBridge=bell(k,7)*bell(y-1512,15)*bell(z-86,20)
      Z-=2.0*wBridge
      const wCheek3=bell(k-32,15)*bell(y-1498,16)*bell(z-68,22)
      Z+=3.6*wCheek3;X+=Math.sign(x)*2.0*wCheek3
      const wNeck3=bell(y-1372,24)*bell(z,42)
      X-=x*.08*wNeck3
    }else{
      // Subtle smaller nose tip & youthful cheek apple volume on h0, h1, h2.
      const noseY=[0,1490,1482,1487][id],cheekY=[0,1492,1486,1496][id]
      const wNose0=bell(k,7.5)*bell(y-noseY,11)*bell(z-82,20)
      Z-=[0,2.2,2.4,2.0][id]*wNose0
      const wCheek0=bell(k-30,14)*bell(y-cheekY,14)*bell(z-72,22)
      Z+=[0,1.6,1.8,1.5][id]*wCheek0
    }
    if(id===2){
      const wB=bell(x,38)*bell(y-1588,24)*bell(z-76,24)
      Y-=5*wB;Z+=4*wB
      const wSide=Math.exp(-Math.pow((k-58)/11,2))*bell(y-1495,32)*bell(z-26,22)
      X-=Math.sign(x)*2*wSide;Y-=5*wSide;Z+=7*wSide
    }
    if(max(region[i],normalRegion[i])>.025)points.push(i)
    uv[a]=X*back;uv[a+1]=Y*back;uv[a+2]=Z*back
  }
  // Weld only for the normal and fairing calculation. Keep UV islands, bone
  // indices, clothing fields and the original draw order intact.
  const groups=new Map(),lookup=new Int32Array(n).fill(-1),list=[]
  for(const i of points){
    const a=i*3,key=Math.round(orig[a]*14000)*1e8+Math.round(orig[a+1]*14000)*1e4+Math.round(orig[a+2]*14000)
    let p=groups.get(key)
    if(!p){p={i:list.length,adj:new Set(),verts:[],x:uv[a],y:uv[a+1],z:uv[a+2],f:region[i],nx:0,ny:0,nz:0};groups.set(key,p);list.push(p)}
    p.verts.push(i);lookup[i]=p.i
  }
  const tris=g.index.array
  function pair(i,j){if(i>=0&&j>=0&&i!==j){list[i].adj.add(list[j]);list[j].adj.add(list[i])}}
  for(let j=0;j<tris.length;j+=3){
    const a=lookup[tris[j]],b=lookup[tris[j+1]],c=lookup[tris[j+2]]
    if(a+b+c===-3)continue
    pair(a,b);pair(b,c);pair(c,a)
  }
  for(let pass=0;pass<4;pass++){
    for(const p of list){
      let x=0,y=0,z=0,total=0
      for(const q of p.adj){
        const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z
        const w=1/max(.00074,hypot(dx,dy,dz))
        x+=dx*w;y+=dy*w;z+=dz*w;total+=w
      }
      const fac=p.adj.size>3?p.f*.476/total:0
      p.dx=x*fac;p.dy=y*fac;p.dz=z*fac
    }
    for(const p of list){p.x+=p.dx;p.y+=p.dy;p.z+=p.dz}
  }
  for(const p of list)for(const i of p.verts){const a=i*3;uv[a]=p.x;uv[a+1]=p.y;uv[a+2]=p.z}
  for(let j=0;j<tris.length;j+=3){
    const a=tris[j],b=tris[j+1],c=tris[j+2]
    if(lookup[a]+lookup[b]+lookup[c]===-3)continue
    const l=3*a,m=3*b,r=3*c,ux=uv[m]-uv[l],uy=uv[m+1]-uv[l+1],uz=uv[m+2]-uv[l+2]
    const vx=uv[r]-uv[l],vy=uv[r+1]-uv[l+1],vz=uv[r+2]-uv[l+2]
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    const s=(nx*norm[l]+ny*norm[l+1]+nz*norm[l+2]<0?-1:1)/max(1e-8,hypot(nx,ny,nz))
    for(const i of [a,b,c])if(lookup[i]>=0){const p=list[lookup[i]];p.nx+=nx*s;p.ny+=ny*s;p.nz+=nz*s}
  }
  for(const p of list){
    let x=p.nx,y=p.ny,z=p.nz
    for(const q of p.adj)if(p.nx*q.nx+p.ny*q.ny+p.nz*q.nz>0){
       x+=.38*q.nx;y+=.38*q.ny;z+=.38*q.nz
    }
    const d=hypot(x,y,z)
    if(d<.0001)continue
    for(const j of p.verts){
      const i=j*3, w=min(.94,1.23*p.f)
      const a=(1-w)*norm[i]+w*x*127/d,b=(1-w)*norm[i+1]+w*y*127/d,c=(1-w)*norm[i+2]+w*z*127/d
      const s=127/max(1,hypot(a,b,c));norm[i]=Math.round(a*s);norm[i+1]=Math.round(b*s);norm[i+2]=Math.round(c*s)
    }
  }
  position.needsUpdate=normal.needsUpdate=true
  g.userData.silhouette={samples:points.length,groups:list.length}
}
const portraitLight=/* glsl */`
  // Face follows the light, even in front of bright sky. Reduce tiny hot pixels
  // in the hair and reserve the strongest contrast for iris, lashes and trim.
  float dfClose=1.-smoothstep(2.5,7.,length(vViewPosition));
  float dfHead=portrait*smoothstep(1370.,1432.,lockP.y);
  float dfFace=faceArea*skinChroma*dfClose;
  float dfLocks=min(1.,max(hair,dfHead*(1.-faceArea)*(1.-skinMask)))*dfClose;
  float dfSky=smoothstep(-.42,.94,dot(normalize(vNormal),normalize(vec3(-.56,.64,.52))));
  float dfSide=smoothstep(.19,.81,abs(normalize(vNormal).x));
  float dfLid=smoothstep(dcArchR.w-7.,dcArchR.w+34.,lockP.y);
  float dfUnder=1.-smoothstep(dcFace.z-38.,dcFace.z-18.,lockP.y);
  float dfCheek=exp(-dot(cheeks*.84,cheeks*.84))*(1.-dfLid);
  vec3 dfShade=mix(vec3(.785,.697,.744),vec3(1.048,1.011,.982),dfSky);
  dfShade*=1.-vec3(.058,.081,.055)*dfSide;
  dfShade*=1.-vec3(.087,.133,.114)*dfLid;
  dfShade*=1.-vec3(.135,.192,.157)*dfUnder;
  dfShade*=1.-vec3(.003,.026,.020)*dfCheek;
  vec3 dfFaceColor=outgoingLight*dfShade+pigment*vec3(.025,.015,.018);
  outgoingLight=mix(outgoingLight,dfFaceColor,dfFace);
  vec3 dfNape=vec3(abs(lockP.x)/49.,(lockP.y-1411.)/38.,(lockP.z-4.)/50.);
  float dfThroat=exp(-dot(dfNape,dfNape))*bare*dfClose;
  outgoingLight*=1.-vec3(.32,.43,.38)*dfThroat;
  float dfHairBand=1.-smoothstep(4.,30.,abs(lockP.y-1593.+.0028*lockP.x*lockP.x));
  float dfCrown=smoothstep(1480.,1650.,lockP.y);
  vec3 dfRoot=mix(vec3(.54,.51,.61),vec3(.91,.919,.994),dfCrown);
  if(dcActor.z<.5)dfRoot=mix(vec3(.48,.53,.68),vec3(.93,.95,1.),dfCrown);
  else if(dcActor.z<1.5)dfRoot=mix(vec3(.32,.43,.68),vec3(.72,.84,1.),dfCrown);
  else if(dcActor.z>2.5)dfRoot=mix(vec3(.08,.12,.16),vec3(.25,.38,.40),dfCrown);
  else dfRoot*=vec3(1.04,.84,.85);
  vec3 dfComb=mix(outgoingLight,outgoingLight/(1.+.41*outgoingLight),.68)*dfRoot;
  dfComb+=sqrt(max(pigment,vec3(.0)))*vec3(.117,.116,.153)*dfHairBand*(.42+.53*dfSky+.125*broad);
  outgoingLight=mix(outgoingLight,dfComb,.88*dfLocks);
  float dfTrim=(1.-smoothstep(4.,9.,length(vViewPosition)))*(1.-portrait)*(1.-flesh);
  outgoingLight+=dfTrim*(.068+.036*dfSky)*pigment;
  outgoingLight+=dfTrim*vec3(.033,.047,.071)*pow(graze,2.8);
`
export function finish(shader){
  const actor=Math.round(shader.uniforms.dcActor?.value.z??2)
  if(actor===0)shader.uniforms.dcIris?.value.setHex(0x9185A6)
  for(const key of ['dcCornerR','dcCornerL']){
   const uniform=shader.uniforms[key];if(!uniform?.value)continue
   if(!uniform.dfOriginal)uniform.dfOriginal=uniform.value.toArray()
   uniform.value.fromArray(uniform.dfOriginal)
   if(actor===2){uniform.value.x-=.8;uniform.value.z-=.8}
   uniform.value.z+=[3.0,3.5,3.0,4.0][actor]
   uniform.value.w+=[-3.2,-4.0,1.2,.7][actor]
  }
  if(actor===2)for(const key of ['dcArchR','dcArchL']){
   const arch=shader.uniforms[key];if(!arch?.value)continue
   if(!arch.dfOriginal)arch.dfOriginal=arch.value.toArray()
   arch.value.fromArray(arch.dfOriginal);arch.value.z-=.8
  }
  const lip=shader.uniforms.dcFace
  if(lip?.value){
   if(!lip.dfOriginal)lip.dfOriginal=lip.value.toArray()
   lip.value.fromArray(lip.dfOriginal);lip.value.w=lip.dfOriginal[3]*[1.14,1.15,1,1.12][actor]
  }
  shader.vertexShader='attribute vec3 dfRest;\n'+shader.vertexShader.replace('vBase=position;','vBase=dfRest;')
  shader.fragmentShader=shader.fragmentShader
   .replace('outgoingLight+=vec3(1.,.46,.22)*sting',portraitLight+'\n outgoingLight+=vec3(1.,.46,.22)*sting')
   .replace('.232*strands-.137','.105*strands-.058')
   .replace('.483+.059*strands','.538+.034*strands')
   .replace('float eyeOpen=dcActor.z<.5?.66:dcActor.z<1.5?.62:dcActor.z<2.5?.60:dcActor.z<3.5?.60:.68;', 'float eyeOpen=dcActor.z<.5?.64:dcActor.z<1.5?.64:dcActor.z<2.5?.62:dcActor.z<3.5?.61:.58;')
   .replace('float radius=dcActor.y;', 'float radius=dcActor.y*(dcActor.z<.5?.86:dcActor.z<1.5?.84:dcActor.z<2.5?.82:.86);')
   .replace('vec3(.886,.86,.873)','vec3(.774,.736,.75)')
   .replace('vec3(1.),glint','vec3(.982,.966,.937),glint')
   .replace('-.174,a)','-.149,a)')
   .replace('float close=dcGaze.z;', 'float close=clamp(dcGaze.z+.038+.026*dcPulse.w,0.,1.);')
   .replace('float thick=(.34+1.38*v+.58*bow)','float thick=(.38+1.49*v+.66*bow)')
   .replace('.88+.16*spokes','.83+.125*spokes')
  optics(shader)
  lit39(shader)
  if(actor!==2)installMoeFace(shader,actor)
}
