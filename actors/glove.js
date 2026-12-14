import {B as Geometry,o as Attribute,V as V} from '../l-BkoRo2O1y41P.js'
const {sin,cos,PI,abs,max,min,pow,exp}=Math
const clamp=x=>min(1,max(0,x))
function fade(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// The clasped glove is constructed in its local grip frame. Anatomical cross
// sections taper at the interphalangeal joints and flatten towards the pads.
export function embossedGlove(merge,oval,thread,palette){
 const [ink,wine,leather,edge,red,iron,brass,light]=palette
 function loft(path,col,thumb=false){
    const N=20,pts=[],ix=[],rails=[]
    let v=new V(),n=new V(),b=new V(),right=new V(0,0,1)
    for(let i=0;i<path.length;i++){
      const [x,y,z,h,w]=path[i],a=path[max(0,i-1)],c=path[min(path.length-1,i+1)]
      v.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize()
      n.crossVectors(v,right).normalize()
      b.crossVectors(n,v).normalize()
      right.copy(b)
      const axes=[n.x,n.y,n.z,b.x,b.y,b.z]
      // Sew trim in the moving section frame so it follows the shorter little finger too.
      const surface=(q,lift=0)=>{
        const [nx,ny,nz,bx,by,bz]=axes,r=sin(q),s=cos(q)
        const u=(h+lift)*Math.sign(s)*pow(abs(s),.83),p=(w+lift)*Math.sign(r)*pow(abs(r),.92)
        return [x+u*nx+p*bx,y+u*ny+p*by,z+u*nz+p*bz]
      }
      rails.push(surface)
      for(let j=0;j<N;j++){
        pts.push(...surface(2*PI*j/N))
        let k=i*N+j,l=i*N+(j+1)%N
        if(i)ix.push(k-N,l-N,k,k,l-N,l)
      }
    }
    const geo=new Geometry()
    geo.setIndex(ix);geo.setAttribute('position',new Attribute(pts,3));merge(geo,col)
    const band=(k,m,w,length,lift=0)=>{
      const line=Array.from({length:17},(_,j)=>rails[k]((j-8)*length/8,lift))
      thread(m,line,w,6,20)
    }
    for(const k of (thumb?[5,8]:[6,10,16])){
      band(k,ink,.89,1.39,-.18)
      if(k===(thumb?5:10))band(k,brass,.397,1.22,.535)
    }
    for(const sign of [-1,1]){
      const stripe=thumb?[3,4,5,6,7,8]:[4,5,6,7,8,9,10,11,12,13,14,15,16,17]
      thread(ink,stripe.map(k=>rails[k](sign*1.06,-.14)),.62,5,20)
      thread(thumb?brass:leather,stripe.map(k=>rails[k](sign*.995,.055)),.33,5,20)
    }
    if(thumb){
      const diamond=(size,color,lift)=>{
         const pts=[[4,0],[5,.48],[6,.615],[7,0],[6,-.615],[5,-.48],[4,0]]
         thread(color,pts.map(([k,q])=>rails[k](q,lift)),size,6,24)
      }
      diamond(.96,ink,-.07)
      diamond(.47,brass,.57)
      const jewel=rails[6](0,.34)
      oval(brass,...jewel,1.57,3.35,2.12,-.2,true)
    }
 }
 for(let i=0;i<4;i++){
    const z=[30.2,9.9,-10.1,-29.2][i],short=[1.0,0,1.65,4.4][i],w=[9.5,9.81,9.4,8.47][i]
    const path=[[-29,14,1,13.5,1.02],[-32,4,1,13,1.04],[-33,-7,1,12,1.03],[-31,-17,1,11.4,1.02],[-26,-24,.91,11,1],[-21.5,-27.4,.75,10.7,.97],[-18,-29.4,.55,9.8,.946],[-16,-30.2,.45,10.3,.97],[-11,-32,.15,10.8,1],[-4,-33,-.15,10.47,.997],[4,-32.7,-.31,10,.95],[10,-31.6,-.49,9.32,.87],[13,-30.45,-.59,9.67,.92],[20,-27,-.85,10,.95],[26,-21,-1.02,9.24,.88],[28.1,-17,-1.16,8.65,.855],[29.5,-14,-1.24,8.84,.88],[31.6,-9,-1.4,9,.881],[32.3,-2,-1.55,8.59,.84],[32,4,-1.6,7.3,.799],[31,7.9,-1.62,4.9,.57],[30.6,9.6,-1.65,.3,.02]]
     .map(([x,y,d,h,r],k)=>[x,y+short*(1-1.89*fade(9,19,k)),z+d+.7*sin(k*.24+i),h*(1-.071*(i===3)),w*r])
    loft(path,i===3?wine:0x3c3040)
    const y=-9+short
    // Layered scales follow the back of the glove, with a thin bevel on each joint.
    oval(iron,-34.3,y,z,12.8,15,w*1.045,-.24)
    oval(brass,-34.95,y,z,12.7,13.4,w*.967,-.23)
    oval(ink,-36.35,y,z,12.1,12.7,w*.886,-.23)
    oval(0x652534,-37.62,y-1.6,z,10.56,11.6,w*.749,-.24)
    thread(light,[[-48.21,y+3,z-w*.59],[-48.9,y-4.7,z],[-48.22,y+3,z+w*.59]],.67,6,8)
    oval(light,-49,y+2,z,1.42,3.95,2.15,-.22,true)

 }
 loft([[1,50,17,12,13],[11,43,25,14,13],[24,33,31,14,12.6],[33,25,31,12.9,11.2],[40,17,27,11.7,10.4],[44,9,22,10.4,9.4],[45,1,18,11.5,10.3],[45,-7,13,10.4,9.45],[43,-13,10,9.5,8.6],[41,-17,8,7.5,7],[39,-19,7,4.5,4.25],[38,-20,6,.32,.31]],0x3c3040,true)

}
// The left hand on the export was a single rigid joint. Create fifteen true
// skinning joints and bind them in the original hand frame before the first draw.
const digits=[
 ['Index',[[180,749,27],[177,716,30],[168,693,30]]],
 ['Middle',[[181,750,8],[177,714,9],[165,689,9]]],
 ['Ring',[[180,748,-10],[174,716,-9],[163,693,-9]]],
 ['Little',[[177,743,-26],[171,719,-25],[161,701,-24]]],
 ['Thumb',[[170,777,34],[157,752,47],[152,734,53]]]
]
export function freeHand(body,skin,arms){
 const sk=skin.skeleton,g=skin.geometry,hand=arms[1].hand
 const base=sk.bones.indexOf(hand),start=sk.bones.length
 const rest=sk.boneInverses[base].clone().invert(),chains=[]
 const offset=new V()
 for(let i=0;i<digits.length;i++){
   const [name,chain]=digits[i],joints=[]
   let parent=hand
   const mat=rest.clone()
   for(let j=0;j<3;j++){
     const b=new hand.constructor(),q=chain[j]
     b.name='JY.'+name+'.L.'+(j+1)
     b.position.set(...q).multiplyScalar(.001*body.scale.x).applyMatrix4(sk.boneInverses[base])
     if(j)b.position.sub(offset)
     if(j)offset.add(b.position);else offset.copy(b.position)
     b.updateMatrix();mat.multiply(b.matrix)
     parent.add(b);parent=b;sk.bones.push(b);sk.boneInverses.push(mat.clone().invert())
     joints.push(b)
   }
   chains.push(joints)
 }
 sk.boneMatrices=new Float32Array(sk.bones.length*16)
 if(sk.boneTexture){sk.boneTexture.dispose();sk.computeBoneTexture()}
 if(!g.userData.jinyuHand){
   const {skinWeight,skinIndex,dfRest}=g.attributes,W=skinWeight.array,I=skinIndex.array,pos=dfRest.array
   const scale=1000/body.scale.x
   let total=0
   for(let i=0;i<I.length;i+=4){
     const k=i*3/4,y=pos[k+1]*scale
     if(y>784||y<656||pos[k]<.13||pos[k]>.225)continue
     let value=0
     for(let l=0;l<4;l++)if(I[i+l]===base)value+=W[i+l]
     if(value<127)continue
     const x=pos[k]*scale,z=pos[k+2]*scale
     const finger=(z>42||(z>33&&x<165&&y>739))?4:z>18.8?0:z>-.7?1:z>-18?2:3
     const q=digits[finger][1],from=start+finger*3
     const a=fade(q[0][1]+12,q[0][1]-13,y),b=fade(q[1][1]+9,q[1][1]-9,y),c=fade(q[2][1]+6,q[2][1]-7,y)
     if(a<=0)continue
     const ws=[1-a,a-b,b-c,c]
     const ids=[base,from,from+1,from+2]
     const sorted=[0,1,2,3].sort((j,l)=>ws[l]-ws[j])
     let sum=0
     for(let l=0;l<4;l++){I[i+l]=ids[sorted[l]];sum+=W[i+l]=Math.round(ws[sorted[l]]*255)}
     W[i]+=255-sum
     // A contribution can vanish when the weights are packed to 8 bits.
     for(let l=0;l<4;l++)if(I[i+l]>=start&&W[i+l]){total++;break}
   }
   skinWeight.needsUpdate=skinIndex.needsUpdate=true
   g.userData.jinyuHand=total
 }
 let curl=.09,spread=0
 const grip=arms[0].hand.getObjectByName('Grip.R')
 const pulse={value:0}
 for(const part of grip.children){
    const mat=part.material
    mat.customProgramCacheKey=()=> 'jy-glove-leather-relief'
    mat.onBeforeCompile=s=>{
     s.uniforms.jyGrip=pulse
     s.vertexShader='uniform float jyGrip; varying vec3 jyRest;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     jyRest=position;
     float slack=smoothstep(.016,.034,position.x)*(1.-smoothstep(.005,.027,position.y));
     transformed.xy+=vec2(.0031,-.0044)*(1.-jyGrip)*slack;
     `)
     s.fragmentShader='varying vec3 jyRest;\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       float jyEdge=1.-smoothstep(.28,1.8,length(vViewPosition));
       vec2 jyWeave=vec2(jyRest.x+jyRest.y*.61,jyRest.z-jyRest.y*.77)*2150.;
       float jyTwine=sin(jyWeave.x)*sin(jyWeave.y)*(1.-smoothstep(.21,2.85,length(fwidth(jyWeave))));
       diffuseColor.rgb*=1.+.21*jyTwine*jyEdge;
       totalEmissiveRadiance+=.11*diffuseColor.rgb;
     `)
    }
 }
 function pose(dt,t,a,drive,go){
    const key=a.state,inj=key==='hurt'?.54:0
    const amount=drive[1],open=key==='skill'?sin(PI*a.phase):0
    let goal=.103+.038*sin(2.04*t)+.62*go+amount*.54+inj-.41*open
    if(key==='heal'||key==='parry')goal=.72
    curl+=(goal-curl)*(1-exp(-17*dt));spread+=(open+.32*amount-spread)*(1-exp(-23*dt))
    pulse.value+=(clamp(.27+.94*amount+.41*go)-pulse.value)*(1-exp(-26*dt))
    for(let i=0;i<5;i++){
      let [a,b,c]=chains[i]
      const v=curl*(.73+.068*i)+.023*i+.017*sin(t*1.9+i)
      if(i<4){
        a.rotation.set((i-1.45)*(.016+.059*spread),-.024*(i-1.5),-.468*v)
        b.rotation.z=-.57*v;c.rotation.z=-.27*v
      }else{
        a.rotation.set(.21*v,.072*v,-.089*v)
        b.rotation.x=.215*v;c.rotation.x=.19*v
      }
    }
 }
 return pose
}
