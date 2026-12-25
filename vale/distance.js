import {B as Geometry,o as Float,h as Instances,V as Vector} from '../l-BkoRo2O1y41P.js'

// Quantise the far mesh in object space once, keeping one averaged sample
// and dropping faces that collapse. No modification of the original relic.
const cell={
  'Autumn oak':.128,'Old yew':.128,Shaft:.15,Capital:.12,Crocket:.126,
  Vigil:.062,Lament:.062,Requiem:.064,Radiance:.111,'Reliquary niche':.089,
  'Choir screen':.115, VaultRib:.015, Lancet:.11, 'Flying arch':.11,
  Crossing:.085,'Ruined vault':.085
}
function distantGeometry(src,key){
  const a=src.attributes,index=src.index.array
  const cells=new Map(),verts=[],rgb=[],indices=[],weight=[]
  const remap=new Int32Array(a.position.count).fill(-1)
  const unit=cell[key],trunk=key==='Old yew'||key==='Autumn oak'
  for(let j=0;j<index.length;j+=3){
    // The moving crowns already cover the outermost autumn leaf sprays.
    if(trunk&&a.kind.getX(index[j])===5)continue
    for(let k=j;k<j+3;k++){
      const v=index[k]
      if(remap[v]!==-1)continue
      const x=a.position.getX(v),y=a.position.getY(v),z=a.position.getZ(v)
      const hash=Math.round(x/unit)+1024*(Math.round(y/unit)+1024*Math.round(z/unit))
      let id=cells.get(hash)
      if(id===undefined){
        id=weight.length
        cells.set(hash,id)
        verts.push(0,0,0);rgb.push(0,0,0);weight.push(0)
      }
      remap[v]=id
      const i=3*id
      weight[id]++
      verts[i]+=x;verts[i+1]+=y;verts[i+2]+=z
      rgb[i]+=a.color.getX(v);rgb[i+1]+=a.color.getY(v);rgb[i+2]+=a.color.getZ(v)
    }
    const u=remap[index[j]],v=remap[index[j+1]],w=remap[index[j+2]]
    if(u!==v&&v!==w&&u!==w)indices.push(u,v,w)
  }
  for(let i=0;i<verts.length;i++){
    verts[i]/=weight[Math.floor(i/3)]
    rgb[i]/=weight[Math.floor(i/3)]
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Float(verts,3))
  geo.setAttribute('color',new Float(rgb,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function publish(mesh,n){
  mesh.count=n
  mesh.visible=n>0
  if(n){
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor.needsUpdate=true
  }
}
export function pack(scene,key,mesh,records,rich){
  const source=mesh.geometry
  if(!source.boundingSphere)source.computeBoundingSphere()
  const sphere=source.boundingSphere
  const far=cell[key]?new Instances(distantGeometry(source,key),mesh.material,records.length):null
  if(far){
    far.name=mesh.name+' · 远'
    far.frustumCulled=false
    far.receiveShadow=false
    scene.add(far)
  }
  for(const item of records){
    item.center=sphere.center.clone().applyMatrix4(item.matrix)
    item.radius=sphere.radius*item.matrix.getMaxScaleOnAxis()
  }
  // Keep the gate's silhouette in the mobile preset with its lighter mesh.
  const near=rich?24:(key==='Vigil'||key==='Lament'?0:14)
  const point=new Vector()
  return (x,z,view,cone)=>{
    let close=0,distant=0
    for(const r of records){
      const distSq=(x-r.x)**2+(z-r.z)**2
      if(distSq>r.reach*r.reach)continue
      const detail=distSq<near*near
      if(!detail){
        // Test the horizontal planes only. The water pass flips the
        // vertical axis. Keep its trees even if their crowns are offscreen.
        point.copy(r.center).applyMatrix4(view)
        if(Math.abs(point.x)+point.z*cone>(r.radius+3)*Math.sqrt(1+cone*cone))continue
      }
      const target=far&&!detail?far:mesh
      const i=target===mesh?close++:distant++
      target.setMatrixAt(i,r.matrix)
      target.setColorAt(i,r.color)
    }
    publish(mesh,close)
    if(far)publish(far,distant)
  }
}
