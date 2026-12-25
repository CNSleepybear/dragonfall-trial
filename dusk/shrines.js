// The playable shrines share one set of metalwork, one label atlas and
// one small ribbon mesh per active lamp. The parent controls visibility and LOD.
import {B as Geometry,o as Floats,c as Mesh,M as Standard,g as Basic,V as V,
  G as Group,a7 as CanvasTexture,S as SRGB,D as DoubleSide} from '../l-BkoRo2O1y41P.js'
const TAU=Math.PI*2,{sin,cos}=Math
const gold=[.83,.425,.121],edge=[1,.72,.338],bronze=[.28,.116,.041],blue=[.024,.085,.108],
  black=[.032,.027,.024],jade=[.068,.402,.468]
const mk=(a,y,r)=>[r*sin(a),y,r*cos(a)]
function metalwork(){
  const pos=[],col=[],idx=[]
  function vertex(p,c){pos.push(...p);col.push(...c);return pos.length/3-1}
  function band(row,prev,closed=false){
    for(let j=0;j<row.length-(closed?0:1);j++){
      const n=(j+1)%row.length
      idx.push(prev[j],prev[n],row[j],row[j],prev[n],row[n])
    }
  }
  function lathe(stack,N=48,x=0,z=0,phase=0){
    let prev
    for(const [r,y,c,ripple=0] of stack){
      const row=Array.from({length:N},(_,i)=>{
        const a=i*TAU/N+phase,b=r+cos(12*a)*ripple
        return vertex([x+b*sin(a),y,z+b*cos(a)],c)
      })
      if(prev)band(row,prev,true);prev=row
    }
  }
  // A continuous frame around each cord avoids rolling at vertical tangents.
  function wire(points,radius,tint,sides=6){
    let prev
    const t=new V(),u=new V(),v=new V(),pt=new V()
    for(let i=0;i<points.length;i++){
      t.fromArray(points[Math.min(i+1,points.length-1)])
        .sub(pt.fromArray(points[Math.max(i-1,0)])).normalize()
      if(i===0)u.set(0,0,1)
      if(Math.abs(u.dot(t))>.98)u.set(1,0,0)
      v.crossVectors(t,u).normalize();u.crossVectors(v,t).normalize()
      const r=typeof radius==='function'?radius(i/(points.length-1)):radius
      const ring=Array.from({length:sides},(_,j)=>{
        const a=j*TAU/sides
        return vertex(pt.fromArray(points[i]).addScaledVector(u,r*cos(a))
          .addScaledVector(v,r*sin(a)).toArray(),tint)
      })
      if(prev)band(ring,prev,true);prev=ring
    }
  }
  function gem(x,y,z,r,h,c){
    lathe([[.0001,y-h,bronze],[r,y-.15*h,c],[.82*r,y+.25*h,c],[.0001,y+h,edge]],6,x,z)
  }
  lathe([[.026,-.034,black],[.251,-.026,black],[.249,.046,bronze],[.25,.057,edge],[.238,.067,gold],
    [.237,.085,black],[.216,.096,blue],[.222,.103,gold],[.207,.116,bronze],
    [.171,.161,blue,.005],[.18,.173,edge],[.167,.188,bronze],[.139,.225,black]])
  lathe([[.254,-.026,black],[.264,.018,bronze],[.255,.032,gold],[.254,.04,edge],[.234,.05,bronze]])
  lathe([[.178,.17,bronze],[.159,.192,gold],[.149,.213,blue],[.143,.225,edge]])
  lathe([[.135,.227,gold],[.124,.243,edge],[.118,.249,bronze],[.115,.273,blue,.002],
    [.104,.742,blue,.003],[.115,.76,bronze],[.127,.772,edge],[.125,.782,gold]])
  lathe([[.125,.773,black],[.14,.794,gold],[.143,.805,edge],[.123,.832,bronze],
     [.113,.849,black],[.124,.967,blue,.004],[.153,1.034,bronze],[.17,1.044,edge],[.173,1.058,gold]])
  lathe([[.342,1.181,bronze],[.326,1.2,gold],[.295,1.186,blue],[.23,1.144,black],
     [.13,1.166,bronze],[.089,1.206,gold],[.068,1.226,edge],[.001,1.231,jade]])
  for(const y of [.26,.743,.835,.998]){
    const r=y>.8?.139:.122
    lathe([[r-.018,y-.009,black],[r,y-.005,bronze],[r+.001,y,gold],[r,y+.004,edge],[r-.02,y+.007,bronze]])
  }
  lathe([[.166,1.053,bronze],[.233,1.086,blue],[.286,1.121,bronze],
    [.313,1.144,gold],[.318,1.156,edge],[.317,1.166,bronze],[.341,1.179,gold],[.344,1.189,edge],[.332,1.197,bronze]])
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    const chain=Array.from({length:15},(_,j)=>{
      const l=j/14
      return mk(a+TAU*l/12,1.138-.065*(Math.cosh(.8)-Math.cosh((l-.5)*1.6))/.3374,.324-.012*sin(Math.PI*l))
    })
    wire(chain,.0034,gold)
    gem(...mk(a,1.153,.325),.011,.02,edge)
    gem(...mk(a,.134,.204),.014,.028,i%2?jade:gold)
    wire([mk(a,.842,.123),mk(a,.946,.13),mk(a,.99,.137)],.003,bronze)
    gem(...mk(a,.922,.13),.006,.029,gold)
    const az=a+TAU/24,px=.315*sin(az),pz=.315*cos(az)
    wire([[px,1.075,pz],[px,1.025,pz]],.0028,bronze)
    gem(px,1.025,pz,.01,.023,i%3===0?jade:gold)
    wire([mk(a,.272,.119),mk(a,.49,.113),mk(a,.74,.109)],.0028,bronze)
    // Scalloped gilt lotus leaves on the mouth of the bowl.
    let last
    for(let j=0;j<=10;j++){
      const t=j/10,half=.224*Math.pow(Math.max(.0001,sin(t*Math.PI)),.76)
      const row=[-1,-.1,.1,1].map(u=>vertex(mk(a+u*half,1.183+.069*t-.014*Math.abs(u),
              .309+.048*sin(t*Math.PI*.72)+.008*(1-Math.abs(u))),Math.abs(u)===1?gold:t>.7?edge:bronze))
      if(last)band(row,last);last=row
    }
  }
  // Two nested open arcs form a moon frame around the existing save flame.
  for(const [r,z] of [[.254,-.09],[.225,-.09]]){
    const arc=Array.from({length:69},(_,j)=>{
      const a=.64+(TAU-1.28)*j/68
      return [r*sin(a),1.391+r*cos(a),z]
    })
    wire(arc,t=>(r>.23?.014:.006)*(.18+.96*Math.pow(Math.max(0,sin(t*Math.PI)),.58)),r>.23?gold:edge,8)
    for(const i of [0,68])gem(...arc[i],.007,.015,edge)
  }
  for(let j=0;j<=8;j++){
    const a=.79+j*(TAU-1.58)/8
    if(cos(a)<-.61)continue
    const x=sin(a)*.239,y=1.391+cos(a)*.239
    wire([[.219*sin(a),1.391+.219*cos(a),-.09],[.269*sin(a),1.391+.269*cos(a),-.09]],.0033,edge)
    gem(x,y,-.09,.012,.022,j%2?gold:jade)
  }
  for(const sign of [-1,1]){
    const x=.24*sign
    lathe([[.02,.903,edge],[.027,.922,bronze],[.016,.951,gold],[.006,.963,bronze]],12,x,.154)
    wire([[x,.962,.154],[x,1.124,.154]],.003,gold)
    gem(x,1.003,.154,.013,.025,jade)
  }
  const geom=new Geometry()
  geom.setAttribute('position',new Floats(pos,3));geom.setAttribute('color',new Floats(col,3))
  geom.setIndex(idx);geom.computeVertexNormals();return geom
}
function names(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2304
  const ctx=canvas.getContext('2d'),map=new CanvasTexture(canvas)
  map.colorSpace=SRGB;map.anisotropy=4
  const labels=['落星庭','双生苑','烬花西庭','寒露东庭','望月津','九钟街','王庭上阶','听风驿','雁回坡','白芒渡','归灯祠']
  const paint=()=>{
    for(let i=0;i<labels.length;i++){
      ctx.save();ctx.translate(i%4*256,Math.floor(i/4)*768)
      const g=ctx.createLinearGradient(0,0,256,10)
      for(const [stop,c] of [[0,'#0e1417'],[.21,'#134454'],[.57,'#122736'],[1,'#151710']])g.addColorStop(stop,c)
      ctx.fillStyle=g;ctx.fillRect(0,0,256,768)
      ctx.fillStyle='#e4b269';ctx.strokeStyle='#eabf73';ctx.lineWidth=5
      ctx.strokeRect(10,10,236,748);ctx.lineWidth=2;ctx.strokeRect(20,20,216,728)
      for(const y of [66,702]){
        ctx.save();ctx.translate(128,y)
        ctx.beginPath();ctx.moveTo(-74,0);ctx.lineTo(74,0);ctx.stroke()
        ctx.scale(1,.75);ctx.rotate(Math.PI/4);ctx.strokeRect(-21,-21,42,42);ctx.fillRect(-12,-12,24,24);ctx.restore()
      }
      ctx.fillStyle='#ffe6a7';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='600 '+(labels[i].length===3?151:124)+'px "FerrySong", "Noto Serif CJK SC",serif'
      Array.from(labels[i]).forEach((c,j)=>ctx.fillText(c,128,112+(j+.5)*536/labels[i].length))
      ctx.restore()
    }
    map.needsUpdate=true
  }
  paint()
  const font=new FontFace('FerrySong','url('+new URL('../art/song.woff',import.meta.url).href+')')
  const ready=font.load().then(f=>{document.fonts.add(f);paint()}).catch(()=>{})
  return {map,ready,dispose(){document.fonts.delete(font);map.dispose()}}
}
function plate(id){
  const pos=[],uv=[],idx=[]
  for(const dir of [0,Math.PI]){
    for(let j=0;j<13;j++){
      const t=j/12,a=dir+(t-.5)*1.31
      for(const side of [0,1]){
        pos.push(...mk(a,.289+side*.442,.126))
        uv.push((id%4+.009+.982*t)/4,1-(Math.floor(id/4)+.992-.984*side)/3)
      }
      if(j){
        const k=pos.length/3-4
        idx.push(k,k+2,k+1,k+1,k+2,k+3)
      }
    }
  }
  const geo=new Geometry();geo.setAttribute('position',new Floats(pos,3));geo.setAttribute('uv',new Floats(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals();return geo
}
// Verlet strands, pinned at the two bronze pendants. The warm-up is one time only.
// Integrate in short fixed steps, keeping slack while colliding with the plinth.
function streamers(){
  const strands=[],N=16,idx=[],cols=[],step=1/100,delta=new V(),old=new V()
  for(const sign of [-1,1]){
    const p=[],prev=[]
    for(let j=0;j<=N;j++){
      const point=new V(sign*.24,.907-.019*j,.154+.022*sin(j*.19))
      p.push(point);prev.push(point.clone())
      const ix=cols.length/3
      for(let k=0;k<4;k++){
        cols.push(...(j===14||j===1?gold:(k===0||k===3?[.41,.092,.02]:[.28,.014,.012])))
        if(j&&k<3)idx.push(ix+k-4,ix+k,ix+k+1,ix+k-4,ix+k+1,ix+k-3)
      }
    }
    strands.push({p,prev,sign})
  }
  const geo=new Geometry(),pos=new Floats(new Float32Array(cols.length),3)
  geo.setAttribute('position',pos);geo.setAttribute('color',new Floats(cols,3));geo.setIndex(idx)
  const mesh=new Mesh(geo,new Standard({vertexColors:true,side:DoubleSide,roughness:.81}))
  mesh.name='Pilgrim · silk';mesh.frustumCulled=false
  let carry=0
  function solve(sec){
    for(const {p,prev,sign} of strands){
      const wind=sin(sec*1.76+sign*.84)*1.33+1.14
      for(let i=1;i<=N;i++){
        old.copy(p[i]);delta.subVectors(p[i],prev[i]);p[i].addScaledVector(delta,.943)
        prev[i].copy(old)
        const gust=sin(3.3*sec-.26*i+sign)
        p[i].x+=step*step*(wind+gust);p[i].z+=step*step*(.68+gust*.49)
        p[i].y-=step*step*6.53
      }
      for(let k=0;k<4;k++)for(let i=1;i<=N;i++){
        delta.subVectors(p[i],p[i-1])
        const rest=.0174+.0010*sign
        delta.multiplyScalar((1-rest/Math.max(.00001,delta.length()))*(i===1?1:.5))
        p[i].sub(delta);if(i!==1)p[i-1].add(delta)
        const d=Math.hypot(p[i].x,p[i].z)
        if(d<.17){p[i].x*=.17/d;p[i].z*=.17/d}
      }
    }
  }
  for(let i=0;i<100;i++)solve(i*step-1)
  function update(dt,sec){
    carry+=Math.min(.05,Math.max(dt,0))
    while(carry>=step){carry-=step;solve(sec-carry)}
    let v=0
    for(const {p,sign} of strands)for(let j=0;j<=N;j++){
      const a=sin(sec*2.4+sign-j*.27)*.48+sign*.21
      for(const r of [-1,-.76,.76,1]){
        const w=.018*r*(.68+.32*sin(Math.PI*j/19))
        pos.setXYZ(v++,p[j].x+w*cos(a),p[j].y-(j===N?sign*r*.007:0),p[j].z+w*sin(a))
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
  update(0,0)
  return {mesh,update}
}
function shapeFlame(mesh,clock){
  const mat=mesh.material
  mat.customProgramCacheKey=()=> 'shrine-flame-27'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.dfClock=clock
    shader.vertexShader='uniform float dfClock; varying float dfHeat;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      dfHeat=clamp(position.y/.142+.5,0.,1.);
      transformed.x+=.026*sin(6.1*dfHeat)*dfHeat+.027*dfHeat*dfHeat*sin(dfClock*5.1+dfHeat*5.1);
      transformed.z+=.018*dfHeat*dfHeat*sin(dfClock*6.4-dfHeat*3.7);
      transformed.y+=.009*dfHeat*sin(dfClock*7.93+dfHeat*2.);`)
    shader.fragmentShader='varying float dfHeat;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float flow=1.-smoothstep(.12,1.,dfHeat);
      outgoingLight*=mix(vec3(.09,.225,.39),vec3(1.05,1.13,1.24),flow);
      outgoingLight+=vec3(.49,.36,.11)*pow(1.-dfHeat,3.);
      #include <opaque_fragment>`)
  }
}
export function createShrines(enabled,time){
  if(!enabled)return {add(){},ready:Promise.resolve(),dispose(){}}
  const atlas=names(),geo=metalwork()
  const metal=new Standard({vertexColors:true,metalness:.61,roughness:.39,side:DoubleSide,emissive:0x241708,emissiveIntensity:.53})
  metal.name='Gilt bronze'
  const plaque=new Basic({map:atlas.map,side:DoubleSide,color:0xffecc7})
  return {
    ready:atlas.ready,
    add(group,id,flame){
      const details=new Group(),frame=new Mesh(geo,metal),tag=new Mesh(plate(id),plaque)
      const tails=streamers()
      frame.name='Pilgrim · metal';tag.name='Pilgrim · inscription'
      const body=group.children.find(o=>o.geometry?.name==='Votive stand')
      frame.castShadow=frame.receiveShadow=true;details.add(frame,tag,tails.mesh)
      group.add(details);shapeFlame(flame,time)
      group.userData.decor=(camera,dt,seconds)=>{
        const d=camera.position.distanceToSquared(group.position)
        details.visible=d<625;if(body)body.visible=!details.visible
        if(!details.visible)return
        tails.mesh.visible=d<100
        if(tails.mesh.visible)tails.update(dt,seconds+id*.81)
        tag.visible=d<144
      }
    },
    dispose(){atlas.dispose()}
  }
}
