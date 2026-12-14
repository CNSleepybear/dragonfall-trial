// Secondary camera draws reduced versions of the same bound meshes. The full resolution
// VAO, shadow draw range, animation state and bone hierarchy all stay with the source.
import {B as Geometry,b as Attr,g as Basic,D as Both} from '../l-BkoRo2O1y41P.js'
import {X,Z,H} from './trial.js'
export function reduce(g,pitch){
 const {position:p,skinIndex:b,skinWeight:wt}=g.attributes
 if(!g.index||p.count<6000)return g
 const ids=g.index.array,sz=Math.min(ids.length,g.drawRange.count)
 const grid=new Map(),alias=new Uint32Array(p.count),out=new Uint32Array(sz)
 let n=0
 for(let i=0;i<p.count;i++){
    let joint=0
    if(b){
       let m=0
       for(let j=1;j<4;j++)if(wt.getComponent(i,j)>wt.getComponent(i,m))m=j
       joint=b.getComponent(i,m)
    }
    const h=Math.round(p.getX(i)/pitch)+4096*(Math.round(p.getY(i)/pitch)+4096*(Math.round(p.getZ(i)/pitch)+4096*joint))
    let k=grid.get(h)
    if(k===undefined){grid.set(h,i);k=i}
    alias[i]=k
 }
 for(let i=0;i<sz;i+=3){
    let a=alias[ids[i]],b=alias[ids[i+1]],c=alias[ids[i+2]]
    if(a!==b&&b!==c&&a!==c){out[n++]=a;out[n++]=b;out[n++]=c}
 }
 if(n<6||n>sz*.93)return g
 const mesh=new Geometry()
 for(const k of ['position','normal','color','skinWeight','skinIndex','uv'])if(g.attributes[k])mesh.setAttribute(k,g.attributes[k])
 mesh.setIndex(new Attr(out.slice(0,n),1));return mesh
}
function material(o,glowing){
 const src=o.material
 const mat=new Basic({side:Both,color:src.color?.getHex?.()??0xffffff,vertexColors:!!src.vertexColors,map:src.map||null})
 mat.customProgramCacheKey=()=>glowing?'reflected-ember-35':'reflected-figure-35'
 mat.onBeforeCompile=s=>{
    const h='varying vec3 vSilverN; varying float reflectedH;\n'
    s.vertexShader=h+s.vertexShader.replace('#include <project_vertex>',`
       vec3 shadeNormal=normal;
       #ifdef USE_SKINNING
         mat4 bt=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;
         shadeNormal=(bindMatrixInverse*bt*bindMatrix*vec4(shadeNormal,0.)).xyz;
       #endif
       vSilverN=normalMatrix*shadeNormal;
       reflectedH=(modelMatrix*vec4(transformed,1.)).y-3.18;
       #include <project_vertex>`)
    s.fragmentShader=h+s.fragmentShader.replace('#include <opaque_fragment>',`
       if(reflectedH<-.017)discard;
       vec3 sn=normalize(vSilverN);
       vec3 wsn=inverseTransformDirection(sn,viewMatrix);
       float fr=pow(max(0.,1.-abs(sn.z)),2.5);
       float white=max(0.,dot(wsn,normalize(vec3(-.6,1.,-.97))));
       float amber=max(0.,dot(wsn,normalize(vec3(.72,.56,.45))));
       outgoingLight=outgoingLight*(vec3(.24,.34,.53)+white*vec3(.63,.93,1.48)+amber*vec3(1.48,.62,.17));
       outgoingLight+=fr*vec3(.108,.103,.17);
       ${glowing?'outgoingLight=diffuseColor.rgb*2.78;':''}
       #include <opaque_fragment>
       gl_FragColor.a=.04;`)
 }
 return mat
}
export function echoes(root,scene){
 const records=new Map(),lod=new Map(),shader=new Map()
 let total=0,faces=0
 function track(o,boss=false,flame=false){
    let r=records.get(o)
    if(!r||r.source!==o.geometry){
       if(r)scene.remove(r.mesh)
       let g=lod.get(o.geometry)
       if(!g){g=reduce(o.geometry,boss?.038:o.name==='Regalia'?.021:.012);lod.set(o.geometry,g)}
       let m=shader.get(o.material)
       if(!m){
          m=flame?o.material:material(o,o.material.isMeshBasicMaterial)
          shader.set(o.material,m)
       }
       const mesh=new o.constructor(g,m)
       mesh.frustumCulled=false;mesh.matrixAutoUpdate=false
       if(o.isSkinnedMesh){mesh.skeleton=o.skeleton;mesh.bindMatrix.copy(o.bindMatrix)}
       mesh.updateMatrixWorld=()=>{
          mesh.matrixWorld.copy(o.matrixWorld)
          mesh.matrixWorld.elements[12]-=X;mesh.matrixWorld.elements[14]-=Z
          if(o.isSkinnedMesh)mesh.bindMatrixInverse.copy(o.bindMatrixInverse)
       }
       r={source:o.geometry,mesh};records.set(o,r);scene.add(mesh)
    }
    if(o.material.isMeshBasicMaterial)r.mesh.material.color.copy(o.material.color)
    r.mesh.visible=true
    total++;faces+=Math.min(r.mesh.geometry.drawRange.count,r.mesh.geometry.index?.count??r.mesh.geometry.attributes.position.count)/3
 }
 let members=[]
 return {
   set(list){members=list},
   update(on){
      total=faces=0
      for(const r of records.values())r.mesh.visible=false
      if(!on)return
      for(const {node,a}of members){
         if(!node.root.visible||a.hp<=0||a.type&&!a.halo)continue
         node.root.updateMatrixWorld(true)
         node.root.traverseVisible(o=>{
           if(!o.isMesh||o.material.transparent||o.material.isShaderMaterial) return
           if(!o.isSkinnedMesh&&o.geometry.attributes.position.count>3000&&!o.name.includes('locks')&&!o.name.includes('comb'))return
           track(o,!!a.halo)
         })
      }
      const ring=root.getObjectByName('照夜侯 · 背光')
      if(ring?.visible){ring.updateWorldMatrix(true,true);ring.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)track(o)})}
      const lantern=root.getObjectByName('命灯')
      if(lantern){
         lantern.updateWorldMatrix(true,true)
         lantern.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)track(o)})
      }
      for(const o of root.children)if(o.name==='誓灯焰'&&o.visible){o.updateWorldMatrix(true,false);track(o,false,true)}
   },
   stats(){return {meshes:total,faces}},
   dispose(){
      for(const [base,g] of lod)if(base!==g)g.dispose()
      for(const [src,m] of shader)if(src!==m)m.dispose()
      for(const r of records.values())scene.remove(r.mesh)
      records.clear();shader.clear();lod.clear();members=[]
   }
 }
}
