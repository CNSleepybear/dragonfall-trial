import {b as Attribute} from '../l-BkoRo2O1y41P.js'
const {abs,sqrt,hypot,max,min,exp,round}=Math
const sat=x=>min(1,max(0,x))
const bell=(x,width)=>exp(-((x/width)**2))
export async function weave(id){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500)
 try{
   const fetchPart=async key=>{
      try{
        const response=await fetch(new URL('./optics/'+key+id+'.bin',import.meta.url),{signal:controller.signal})
        if(response.ok)return await response.arrayBuffer()
      }catch{}
    }
    const [flow,curves]=await Promise.all(['weave','glint'].map(fetchPart))
    if(flow)return {raw:new Uint8Array(flow),curves:curves?.byteLength===15810?new Int16Array(curves):null}
 }catch{}finally{clearTimeout(timer)}
 return null
}
// Keep the source UVs and bone weights. The cross-strand phase is in millimetres.
export function field(g,fieldData,id,scale){
 const bytes=fieldData?.raw
 const {position,dfRest}=g.attributes,n=position.count,p=dfRest.array
 const data=new Int16Array(n*2)
 let j=0
 if(bytes&&bytes.length%3===0){
   for(let i=0;i<n;i++)if(p[3*i+1]>1.225&&abs(p[3*i])<.206){
      data[i*2]=bytes[j]|bytes[j+1]<<8
      data[i*2+1]=(bytes[j+2]-128)*256
      j+=3
   }
   if(j!==bytes.length){data.fill(0);j=0}
 }
 g.setAttribute('strand39',new Attribute(data,2,true))
 g.userData.surface39={id,scale,samples:j/3,guides:j?fieldData.curves:null}
}
// A local curved split of facial triangles. Every face touching a split edge
// receives the same midpoint. Rebuild discrete joint lists by joint id.
export function refine(g){
 const meta=g.userData.surface39
 if(!meta?.samples||meta.complete)return
 const {scale,id}=meta
 const {position,normal,dfRest,strand39}=g.attributes,n=position.count
 const p=position.array,r=dfRest.array,m=normal.array,cls=strand39.array
 const lip=[1468,1459,1469,1477][id],chin=[1443,1429,1439,1445][id]
 const coeff=1000/scale,idx=g.index.array
 const strength=new Float32Array(n),lookup=new Int32Array(n).fill(-1),map=new Map(),points=[]
 for(let i=0;i<n;i++){
   const a=i*3,x=r[a]*coeff,y=r[a+1]*coeff,z=r[a+2]*coeff
   if(abs(x)>78||y<1400||y>1584||z<13)continue
   const key=round(x*21)*1e8+round(y*21)*1e4+round(z*21)
   let j=map.get(key)
   if(j===undefined){
     j=points.length;map.set(key,j)
     points.push({i,ids:[],edges:new Set(),w:0})
   }
   lookup[i]=j
   const v=points[j]
   v.ids.push(i);v.w=max(v.w,sat(-cls[i*2+1]/28500))
 }
 for(let j=0;j<idx.length;j+=3){
   for(let e=0;e<3;e++){
     const a=lookup[idx[j+e]],b=lookup[idx[j+(e+1)%3]]
     if(a<0||b<0||a===b)continue
     points[a].edges.add(b);points[b].edges.add(a)
   }
 }
 for(const v of points){
   const a=3*v.i,x=r[a]*coeff,y=r[a+1]*coeff,z=r[a+2]*coeff,k=abs(x)
   const w=v.w*sat((z-22)/20)*sat((69-k)/14)*sat((y-chin+11)/13)
   v.w=w
   if(w<=0)continue
   const roundness=bell(y-chin-7,14)*bell(x,28)
   const cheek=bell(y-lip-21,15)*bell(k-38,22)
   const under=bell(y-lip+13,14)*bell(k-32,22)
   const lower=bell(x,10)*bell(y-lip+2.9,1.96)
   const orbital=bell(k-33,15)*bell(y-lip-54,10)
   const dx=w*x*(.045*roundness+.014*under-.009*cheek)
   const dy=w*(1.48*roundness+.67*cheek+.42*under)
   const dz=w*(.81*roundness+1.03*cheek-.69*orbital+.64*lower-.37*bell(x,12)*bell(y-lip+6,2))
   for(const i of v.ids){
     strength[i]=w
     p[3*i]+=dx/coeff;p[3*i+1]+=dy/coeff;p[3*i+2]+=dz/coeff
   }
 }
 // Edge-aware smoothing preserves the nose ridge and mouth seam.
 for(let pass=0;pass<4;pass++){
   for(const v of points){
     if(v.w<.05)continue
     const a=v.i*3,h=r[a+1]*coeff-lip,x=r[a]*coeff
     let dx=0,dy=0,dz=0,nx=0,ny=0,nz=0,s=0
     for(const j of v.edges){
       const b=points[j].i*3
       let t=(m[a]*m[b]+m[a+1]*m[b+1]+m[a+2]*m[b+2])/16129
       const d=hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])
       if(d>.014||t<.48)continue
       t=t*t/(.00046+d)
       dx+=(p[b]-p[a])*t;dy+=(p[b+1]-p[a+1])*t;dz+=(p[b+2]-p[a+2])*t
       nx+=t*m[b];ny+=t*m[b+1];nz+=t*m[b+2];s+=t
     }
     if(s<.01)continue
     const keep=1-.85*bell(x,11)*max(bell(h-23,12),bell(h,6))
     const f=v.w*keep/s,u=pass%2===0?.48:-.34
     v.offset=[dx*u*f,dy*u*f,dz*u*f]
     v.norm=[m[a]+(nx-s*m[a])*f*.56,m[a+1]+(ny-s*m[a+1])*f*.56,m[a+2]+(nz-s*m[a+2])*f*.56]
   }
   for(const v of points)if(v.offset){
      const d=127/max(1,hypot(...v.norm))
      for(const i of v.ids)for(let k=0;k<3;k++){p[3*i+k]+=v.offset[k];m[3*i+k]=round(v.norm[k]*d)}
   }
 }
 const splits=new Map(),pairs=[],tri=[]
 function edge(i,j){
   if(min(strength[i],strength[j])<.34)return -1
   const a=i*3,b=j*3
   if((p[a]-p[b])**2+(p[a+1]-p[b+1])**2+(p[a+2]-p[b+2])**2<.0000031)return -1
   const k=min(i,j)*n+max(i,j)
   if(!splits.has(k)){splits.set(k,n+pairs.length);pairs.push([i,j])}
   return splits.get(k)
 }
 for(let k=0;k<idx.length;k+=3){
   const a=idx[k],b=idx[k+1],c=idx[k+2]
   if(!(strength[a]||strength[b]||strength[c])){tri.push(a,b,c);continue}
   const ab=edge(a,b),bc=edge(b,c),ca=edge(c,a)
   if(ab>=0&&bc>=0&&ca>=0){tri.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);continue}
   if(ab<0&&bc<0&&ca<0){tri.push(a,b,c);continue}
   const cut=(a,b,c,u,v)=>{tri.push(a,u,c);if(v<0)tri.push(u,b,c);else tri.push(u,b,v,u,v,c)}
   if(ab>=0&&ca<0)cut(a,b,c,ab,bc)
   else if(bc>=0&&ab<0)cut(b,c,a,bc,ca)
   else cut(c,a,b,ca,ab)
 }
 for(const [name,attr] of Object.entries(g.attributes)){
   const a=attr.array,w=attr.itemSize,b=new a.constructor((n+pairs.length)*w)
   b.set(a)
   for(let i=0;i<pairs.length;i++){
     const [l,r]=pairs[i]
     for(let k=0;k<w;k++){
        let v=.5*(a[l*w+k]+a[r*w+k])
        b[(n+i)*w+k]=a instanceof Float32Array?v:round(v)
     }
   }
   g.setAttribute(name,new Attribute(b,w,attr.normalized))
 }
 const ids=g.attributes.skinIndex.array,wt=g.attributes.skinWeight.array,pos=g.attributes.position.array
 for(let i=0;i<pairs.length;i++){
    const [l,r]=pairs[i],o=n+i,a=l*3,b=r*3
    let da=0,db=0
    for(let j=0;j<3;j++){const d=(p[b+j]-p[a+j])/127;da+=m[a+j]*d;db+=m[b+j]*d}
    if(abs(da)+abs(db)<.005)for(let j=0;j<3;j++)pos[o*3+j]+=(db*m[b+j]-da*m[a+j])/(8*127)
    const weights=new Map()
    for(const u of [l,r])for(let j=4*u;j<4*u+4;j++)if(wt[j])weights.set(ids[j],(weights.get(ids[j])||0)+wt[j])
    const rank=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),total=rank.reduce((a,p)=>a+p[1],0)
    let sum=0
    for(let j=0;j<4;j++){
       ids[4*o+j]=rank[j]?.[0]||0
       wt[4*o+j]=rank[j]?round(255*rank[j][1]/total):0
       sum+=wt[4*o+j]
    }
    wt[4*o]+=255-sum
 }
 g.setIndex(new Attribute(new Uint32Array(tri),1));g.computeBoundingSphere()
 Object.assign(meta,{added:pairs.length,faces:(tri.length-idx.length)/3,complete:true})
}
