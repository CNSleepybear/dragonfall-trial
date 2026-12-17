import {lit39} from './light39.js'
import {optics} from './optics37.js'
import {sculpt} from './expression.js'
import {b as Attribute} from '../l-BkoRo2O1y41P.js'
const {min,max,abs,exp,hypot}=Math
const fade=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const bell=(v,r)=>exp(-(v*v)/(r*r))
// Dimensions are millimetres at the shared bind scale. The four sculpts have
// different centres of projection. Keep portrait shader landmarks in bind space.
const profiles=[
  {chin:1443,lip:1468,nose:1489,depth:87,raise:2.2,jaw:.048,tip:3.3,neck:5},
  {chin:1429,lip:1459,nose:1479,depth:70,raise:2.6,jaw:.071,tip:3.4,neck:12.8},
  {chin:1439,lip:1469,nose:1491,depth:74,raise:1.8,jaw:.052,tip:4.65,neck:5.5},
  {chin:1445,lip:1477,nose:1496,depth:98,raise:2.7,jaw:.059,tip:2.8,neck:3.8}
]
export function polish(g,id,scale,bones,ids){
  const {position,normal,fiber,skinWeight}=g.attributes, uv=position.array, orig=uv.slice(),norm=normal.array
  g.setAttribute('dfRest',new Attribute(orig,3))
  const mul=1000/scale, back=1/mul,P=profiles[id]
  const region=new Float32Array(position.count),points=[],n=position.count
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
        X+=x*(P.jaw*under+.019*cheek)
        Y+=P.raise*under*(.44+.56*bell(x,20))
        Z+=under*(id===2?2.75:-.86)+.96*line+1.04*cheek-P.tip*tip
        region[i]=mask*(.46+.47*bell(y-P.chin,19))*fade(P.depth+19,P.depth+7,z)
        if(region[i]>.025)points.push(i)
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
  dfShade*=1.-vec3(.072,.099,.067)*dfSide;
  dfShade*=1.-vec3(.087,.133,.114)*dfLid;
  dfShade*=1.-vec3(.184,.258,.21)*dfUnder;
  dfShade*=1.-vec3(.003,.048,.035)*dfCheek;
  vec3 dfFaceColor=outgoingLight*dfShade+pigment*vec3(.025,.015,.018);
  outgoingLight=mix(outgoingLight,dfFaceColor,dfFace);
  vec3 dfNape=vec3(abs(lockP.x)/49.,(lockP.y-1411.)/38.,(lockP.z-4.)/50.);
  float dfThroat=exp(-dot(dfNape,dfNape))*bare*dfClose;
  outgoingLight*=1.-vec3(.32,.43,.38)*dfThroat;
  float dfHairBand=1.-smoothstep(4.,30.,abs(lockP.y-1593.+.0028*lockP.x*lockP.x));
  float dfCrown=smoothstep(1480.,1650.,lockP.y);
  vec3 dfRoot=mix(vec3(.54,.51,.61),vec3(.91,.919,.994),dfCrown);
  if(dcActor.z>1.5&&dcActor.z<2.5)dfRoot*=vec3(1.04,.84,.85);
  vec3 dfComb=mix(outgoingLight,outgoingLight/(1.+.41*outgoingLight),.68)*dfRoot;
  dfComb+=sqrt(max(pigment,vec3(.0)))*vec3(.117,.116,.153)*dfHairBand*(.42+.53*dfSky+.125*broad);
  outgoingLight=mix(outgoingLight,dfComb,.88*dfLocks);
  float dfTrim=(1.-smoothstep(4.,9.,length(vViewPosition)))*(1.-portrait)*(1.-flesh);
  outgoingLight+=dfTrim*(.068+.036*dfSky)*pigment;
  outgoingLight+=dfTrim*vec3(.033,.047,.071)*pow(graze,2.8);
`
export function finish(shader){
  shader.vertexShader='attribute vec3 dfRest;\n'+shader.vertexShader.replace('vBase=position;','vBase=dfRest;')
  shader.fragmentShader=shader.fragmentShader
   .replace('outgoingLight+=vec3(1.,.46,.22)*sting',portraitLight+'\n outgoingLight+=vec3(1.,.46,.22)*sting')
   .replace('.232*strands-.137','.105*strands-.058')
   .replace('.483+.059*strands','.538+.034*strands')
   .replace('float radius=dcActor.y;', 'float radius=dcActor.y*(dcActor.z>2.5?1.042:1.086);')
   .replace('vec3(.886,.86,.873)','vec3(.774,.736,.75)')
   .replace('vec3(1.),glint','vec3(.982,.966,.937),glint')
   .replace('-.174,a)','-.149,a)')
   .replace('float close=dcGaze.z;', 'float close=clamp(dcGaze.z+.038+.026*dcPulse.w,0.,1.);')
   .replace('float thick=(.34+1.38*v+.58*bow)','float thick=(.38+1.49*v+.66*bow)')
   .replace('.88+.16*spokes','.83+.125*spokes')
  optics(shader)
  lit39(shader)
}
