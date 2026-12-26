import {
  G as Group,h as Instances,O as Transform,C as Color,t as Box,M as Surface,g as Basic,
  v as Vector4,B as Geometry,o as Float,c as Mesh,D as Both,aa as Torus,k as Cylinder,V as Vector
} from '../l-BkoRo2O1y41P.js'
import {relic} from '../l-Cl8zLxguv3_p.js'
import {edge,elevation,gates,aqueduct,rng,smooth,trailDistance,trees,sites,towers,lake} from './land.js'
import {windField,windBlades} from './wind.js'
import {meadow} from './terrain.js'
import {pack} from './distance.js'
import {oratory,homecoming} from './oratory.js'
import {causeway} from './causeway.js'
import {sanctuary} from './dial.js'
import {rose} from './rose.js'
import {abbey,braziers,fires} from './sanctum.js'
import {lighting} from './atmosphere.js'
import {weather,path} from './stone.js'
import {grove,sightline,drift} from './grove.js'
import {kites} from './kites.js'
import {guides} from './guidance.js'
import {chimes} from './chimes.js'

const {sin,cos,hypot,PI,abs,max,min}=Math
const gold=0xffcc72,stone=0xbab3a1
const TAU=PI*2

// Batch identical props together. Keep nearby shadow casters in view
// and select a lower-detail mesh for distant stonework and trees.
function batches(scene,rich,clock,dusk){
  const items=new Map(),object=new Transform()
  const box=new Box(),post=new Cylinder(.84,1,1,8)
  const depth={value:5}
  const rock=weather(new Surface({roughness:.78,side:Both}),dusk)
  const paint=weather(new Surface({roughness:.79,side:Both}),dusk,true)
  const carved=weather(new Surface({vertexColors:true,roughness:.9,side:Both}),dusk)
  const bark=sightline(new Surface({vertexColors:true,roughness:1,side:Both}),depth)
  const fire=new Basic({color:new Color(0xffcd70).multiplyScalar(3.2)})
  function place(key,x,y,z,sx,sy=sx,sz=sx,color=0xffffff,yaw=0,roll=0,reach=145){
    if(!items.has(key))items.set(key,[])
    object.position.set(x,y,z)
    object.rotation.set(0,yaw,roll,'YXZ')
    object.scale.set(sx,sy,sz)
    object.updateMatrix()
    items.get(key).push({x,z,reach,matrix:object.matrix.clone(),color:new Color(color)})
  }
  const boxAt=(...args)=>place('box',...args)
  function finish(){
    const chunks=[],leaves=items.has('oak')?grove(clock,depth):null
    for(const [key,records] of items){
      const basic=key==='box'||key==='lamp'||key==='post'
      const crown=key==='oak'||key==='yew'
      const trunk=key==='Autumn oak'||key==='Old yew'
      const support=key==='ashlar'||key==='link'
      const geo=support?(key==='link'?new Torus(1,.219,4,10):box):crown?leaves[key]:basic?key==='post'?post:box:relic(key)
      const mesh=new Instances(geo,support?rock:crown?leaves.material:trunk?bark:key==='lamp'?fire:basic?paint:carved,records.length)
      mesh.name='风鸣原 · '+key
      mesh.frustumCulled=false
      mesh.castShadow=rich&&!['lamp','Sedge','Yarrow','Schist','Moraine','Rook'].includes(key)
      mesh.receiveShadow=true
      scene.add(mesh)
      chunks.push(pack(scene,key,mesh,records,rich))
    }
    let lastX=Infinity,lastZ=Infinity,previousCone=0
    const look=new Vector(),prior=new Vector()
    return ({x,z},camera)=>{
      camera.getWorldDirection(look)
      depth.value=hypot(camera.position.x-x,camera.position.z-z,camera.position.y-elevation(x,z)-1)
      const cone=1/camera.projectionMatrix.elements[0]+.17
      if(hypot(lastX-x,lastZ-z)<1.6&&prior.dot(look)>.998&&abs(previousCone-cone)<.04)return
      prior.copy(look)
      lastX=x;lastZ=z;previousCone=cone
      for(const draw of chunks)draw(x,z,camera.matrixWorldInverse,cone)
    }
  }
  return {place,boxAt,finish}
}

function streamers(scene,clock){
  const xyz=[],colors=[],uv=[],tri=[]
  function hang(x,y,z,w,h,blue=false){
    const n=xyz.length/3
    for(let j=0;j<=20;j++)for(let i=0;i<=4;i++){
      const u=i/4,v=j/20
      xyz.push(x+w*(u-.5),y-h*v-(j===20?.56*abs(u-.5):0),z+.058*cos(12*u))
      const color=new Color(blue?0x095862:0x86170f)
      colors.push(color.r,color.g,color.b)
      uv.push(u,v)
      const a=n+j*5+i
      if(i&&j)tri.push(a-6,a-5,a,a-6,a,a-1)
    }
  }
  for(const [x,z,r] of gates)for(const sign of [-1,1]){
    const top=elevation(x,z)+r*1.4
    hang(x+sign*(r+1.22),top+.83,z+1.51,.89,r*1.17,x>-115)
  }
  for(const [x,z] of aqueduct)hang(x,32,z+1.66,2.12,12)
  const geo=new Geometry()
  geo.setAttribute('position',new Float(xyz,3));geo.setAttribute('color',new Float(colors,3))
  geo.setAttribute('uv',new Float(uv,2));geo.setIndex(tri);geo.computeVertexNormals()
  const mat=new Surface({vertexColors:true,side:Both,roughness:.85})
  mat.onBeforeCompile=s=>{
    s.uniforms.valeTime=clock
    s.fragmentShader='varying vec2 cloth;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=vec2(abs(cloth.x-.5),cloth.y);
      float border=min(.5-q.x,abs(cloth.y-.84)*4.);
      float edge=1.-smoothstep(.023,.031,abs(border-.065));
      edge+=1.-smoothstep(.007,.012,abs(border-.123));
      float sigil=abs(q.x+abs(q.y-.34)*2.3-.32);
      edge+=1.-smoothstep(.019,.028,sigil);
      edge+=1.-smoothstep(.022,.039,abs(sigil-.089));
      edge+=1.-smoothstep(.016,.029,abs(length(vec2(q.x,5.*(q.y-.34)))-.105));
      edge+=step(q.x,.037)*step(.45,q.y)*step(q.y,.74);
      edge+=step(.93,q.y)*step(.37,fract(26.*q.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,.52,.135),clamp(edge,0.,1.));
      diffuseColor.rgb*=.87+.11*sin(q.x*26.+2.*q.y)+.06*sin(q.x*322.);
      `)
    s.vertexShader='varying vec2 cloth;uniform float valeTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      cloth=uv;
      float t=valeTime*3.6+position.x*.86-uv.y*8.;
      transformed.z+=uv.y*(.85+.37*sin(t)+.16*cos(2.*t+uv.x*7.));
      transformed.x+=uv.y*uv.y*(1.1+.7*sin(t*.52));
      transformed.y+=uv.y*uv.y*(.43+.31*cos(t*.57));`)
  }
  scene.add(new Mesh(geo,mat))
}

function landmarks(scene,place,box,clock){
  const hoops=[]
  for(const [x,z,r] of gates){
    const y=elevation(x,z)+r*1.4
    for(const s of [-1,1]){
      const a=x+s*r
      box(a+s*1.18,y+.79,z+1.32,1.53,.087,.088,gold)
    }
    place('VaultRib',x,y,z,r,r*.64,4.6,stone)
    place('Crocket',x,y+r*1.16,z,1.07,.95,1.07,gold)
    place('Requiem',x,y+r*.55,z,r*.233,r*.233,r*.233,0xffd48d)
    place('post',x,y+r*.84,z,.073,r*.48,.073,gold)
  }
  for(const [i,[x,z]] of aqueduct.entries()){
    const base=min(12,elevation(x,z)-2)
    place('Shaft',x,base,z,1.04,(32-base)/8.24,1.04,stone)
    place('Capital',x,32,z,1.08,.96,1.08,stone)
    if(i<8&&i!==3&&i!==5){
      place('VaultRib',x+7,31.5,z,7,4.25,7.5,stone)
      place(i%3===0?'Ruined vault':'Crossing',x+7,31.42,z,1.18,.964,.51,stone)
      place('Choir screen',x+7,40.44,z+1.26,2.35,1.12,1,stone)
      place('ashlar',x+7,40,z,14,1.5,3.2,0x615953)
      box(x+7,40.9,z,14,.18,3.6,0x997347)
      if(i%3===1){
        place('Ruined vault',x+7,44,z,1.18,1.31,.44,stone)
        for(const q of [x,x+14])place('Shaft',q,40,z,.81,.61,.81,stone)
      }
    }
    place('Crocket',x,40,z,1.25,i%4===1?3.6:1.4,1.25)
    for(const dx of [-1.05,1.05]){
      place('Shaft',x+dx,base,z+.82,.46,(32-base)/8.24,.44,stone)
      place('Capital',x+dx,32,z+.82,.57,.64,.53,stone)
    }
    box(x,40,z,3,2,3.5,0x615953)
    box(x,32,z,3.85,.26,3.6,0x997347)
  }
  for(const [x,z,s] of towers){
    place('Archive tower',x,-2,z,s,s*.97,s,stone,.36,0,205)
    place('Crocket',x,s*16-2,z,s,s,s,gold,.36,0,205)
  }
  for(const [i,site] of sites.entries()){
    const {x,z}=site,y=elevation(x,z)
    if(i===3){
      place('Epitaph',x,y-.08,z-1.13,1,1.27,1,stone)
      continue
    }
    if(i===2)continue
    const radius=3.25,cy=y+radius+3.55,cz=z-3.7
    const hoop=new Group()
    hoop.position.set(x,cy,cz)
    const rim=new Mesh(new Torus(radius,radius*.037,8,96),new Surface({color:0x826039,metalness:.65,roughness:.35}))
    const trace=new Mesh(new Torus(radius*.93,radius*.012,6,96),new Basic({color:new Color(site.color).multiplyScalar(2.5)}))
    hoop.add(rim,trace);scene.add(hoop)
    hoops.push({site,hoop,trace})
    place('Radiance',x,cy,cz,radius*.198,radius*.198,.84,0xffd89a,0,0,205)
    for(let k=0;k<32;k++){
      const a=k*TAU/32,d=radius*1.055
      box(x+d*sin(a),cy+d*cos(a),cz,radius*.022,radius*(k%4?.098:.4),radius*.045,gold,0,-a,200)
    }
  }
  streamers(scene,clock)
  return realm=>{
    for(const {site,hoop,trace} of hoops){
      hoop.rotation.z=clock.value*(realm[site.id]?.18:.024)
      trace.material.color.set(site.color).multiplyScalar(realm[site.id]?5:1.65)
    }
  }
}

export function range(scene,rich,uniforms,dusk){
  const main=new Group(),bridge=new Group(),clock={value:0},rand=rng(4519)
  scene.add(main,bridge)
  const lit={value:new Vector4(0,0,0,0)}
  dusk={...dusk,lit,wind:windField(),fire:{value:[new Vector(),new Vector()]},clock}
  const left=batches(bridge,rich,clock,dusk),land=batches(main,rich,clock,dusk)
  causeway(left.place,left.boxAt)
  const cullBridge=left.finish()
  const atmosphere=lighting(scene,rich),wind=windBlades(main,dusk.wind)
  const baseFog=scene.fog.density,cityHaze=scene.fog.color.clone(),valeHaze=new Color(rich?0x607d94:0x7792a8)
  let cull,rotate,flight,field,ritual,guide,ring
  function build(){
    const {place,boxAt}=land
    field=meadow(main,rich,rand,clock,trees,uniforms,dusk)
    abbey(place)
    ritual=oratory(main,place,rich,clock)
    sanctuary(main,place,dusk)
    rose(main,place,dusk)
    braziers(main,clock)
    path(main,dusk)
    drift(main,clock,rich)
    rotate=landmarks(main,place,boxAt,clock)
    flight=kites(main)
    guide=guides(main,clock,rich)
    ring=chimes(main,clock,rich)
    for(const {x,z,red,scale:s} of trees){
      const y=elevation(x,z)-.32,h=s*(.95+.27*rand()),angle=rand()*TAU
      const hue=red?(s<.83?0xa94221:0x8d1c1d):s>.89?0x897545:s<.68?0x42635f:0x966135
      const bark=rich?(red?0xffbc90:0xaad0b7):(red?0x986079:0x5d7d93)
      place(red?'Autumn oak':'Old yew',x,y,z,s,h,s,bark,angle,0,rich?69:50)
      place(red?'oak':'yew',x,y,z,s,h,s,rich?hue:(red?0x77333a:0x465760),angle,0,rich?69:50)
    }
    for(let i=0;i<195;i++){
      const t=TAU*rand(),r=80+rand()*35,x=-157+sin(t)*r,z=-111+cos(t)*r
      if(edge(x,z)<11||x>-97&&abs(z+53.5)<12||x>-73)continue
      const w=8+rand()*22,h=16+rand()**2*89
      place(i%3?'Moraine':'Outcrop',x,1,z,w,h,w,rand()<.6?0x837979:0xbab4ae,t,rand()*.35-.175,195)
    }
    for(let i=0;i<(rich?3000:1400);i++){
      const x=-230+rand()*148,z=-185+rand()*155,d=edge(x,z)
      if(hypot(x+157,z+169)<9.5||d>1||x>-102&&abs(z+53.5)<4||lake(x,z)<.97||trailDistance(x,z)<2.1)continue
      const y=elevation(x,z),s=.42+rand()*.73,k=i%5
      if(k===0)place('Schist',x,y,z,s,.67*s,s,stone,rand()*TAU,0,37)
      else place(k===1?'Yarrow':'Sedge',x,y-.13,z,s,s,s,k===1?0xffe9cc:0xabb688,rand()*TAU,0,rich?27:19)
    }
    for(let i=0;i<158;i++){
      const t=rand()*TAU,r=1.03+.15*rand(),x=-150+24*r*cos(t),z=-112+16*r*sin(t)
      if(trailDistance(x,z)<2.15||lake(x,z)<.98)continue
      const s=.3+rand()**3*1.5
      place('Schist',x,elevation(x,z)-.04,z,s,.89*s,s*.76,0xb9afa4,t,0,56)
    }
    for(let i=0;i<6400;i++){
      const x=-212+rand()*123,z=-173+rand()*123,d=trailDistance(x,z)
      if(edge(x,z)>0||x>-102&&abs(z+53.5)<4||d>4||lake(x,z)<1)continue
      const y=elevation(x,z),a=rand()*TAU
      const s=.043+rand()*.16
      if(i%2)place('Shale',x,y-.003,z,s,s*.33,s,stone,a,0,22)
      else place('Spent leaf',x,y+.074,z,1.5,1.3,1.5,i%6?0xffcb59:0xff6539,a,0,18)
    }
    cull=land.finish()
  }
  const update=(game,p,time,camera)=>{
    const visible=game.realm.active&&!game.tide
    bridge.visible=visible&&p.x>-202&&p.x<52&&p.z>-150
    main.visible=visible&&p.x<-28
    if(bridge.visible)cullBridge(p,camera)
    const fade=visible?smooth(-26,-86,p.x):0
    atmosphere(fade,p)
    scene.fog.density=baseFog*(1-(rich?.68:-.46)*fade)
    scene.fog.color.copy(cityHaze).lerp(valeHaze,fade)
    if(!main.visible)return
    if(!cull)build()
    clock.value=time
    for(let j=0;j<4;j++)lit.value.setComponent(j,game.lamps[j+7]?.lit?1:0)
    let closest=0,best=Infinity
    for(let i=0;i<fires.length;i+=2){
      const d=hypot(p.x-(fires[i][0]+fires[i+1][0])*.5,p.z-fires[i][2])
      if(d<best){best=d;closest=i}
    }
    for(let i=0;i<2;i++)dusk.fire.value[i].fromArray(fires[closest+i])
    wind(game)
    rotate(game.realm)
    ritual(game,p)
    flight(game,time)
    guide(game,p)
    ring(game.realm,p)
    field?.update(p,camera,game)
    cull(p,camera)
  }
  // The ford and the city share one reflection target. Keep the water out
  // of its own pass, including when wild updates the city's culling only.
  update.reflect=(wild,renderer,camera,player,skip)=>{
    const distant=player.x<-84&&hypot(player.x+150,player.z+112)>74
    if(field)field.water.visible=false
    try{return wild.renderReflection(renderer,camera,skip||distant)}
    finally{if(field)field.water.visible=!distant}
  }
  Object.assign(update,homecoming())
  return update
}
