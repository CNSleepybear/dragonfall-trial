// World-space sun, cloud deck and a slow celestial tide. No skybox downloads.
import * as T from '../l-BkoRo2O1y41P.js'
import { lacquer } from './realm45-surface.js'

export function firmament(root, id, clock) {
  const sky = new T.c(new T.ab(205, 56, 24), new T.j({
    uniforms:{clock},
    side:1, depthWrite:false,
    defines:{LAND:id},
    vertexShader:`
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform float clock;
      float hash(vec2 x){
        vec3 p=fract(vec3(x.xyx)*vec3(.0981,.103,.0963));
        p+=dot(p,p.yzx+16.41); return fract((p.x+p.y)*p.z);
      }
      float n(vec2 x){
        vec2 v=floor(x), f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(hash(v),hash(v+vec2(1,0)),f.x),mix(hash(v+vec2(0,1)),hash(v+1.),f.x),f.y);
      }
      float clouds(vec2 x){
        return n(x)*.53+n(x*2.7)*.25+n(x*6.)*.15+n(x*16.1)*.07;
      }
      void main(){
        vec3 r=normalize(ray);
        float h=max(r.y,0.);
        vec2 p=r.xz/(h+.22)*vec2(1.5,3.6)+clock*.007;
        float f=clouds(p)+.055*(clouds(p*5.4)-.5);
        #if LAND == 0
          vec3 top=vec3(.018,.09,.215),low=vec3(.91,.63,.43);
          vec3 b=vec3(1.,.73,.35);
          vec3 sun=normalize(vec3(.276,.151,1.));
          float radius=.055;
        #elif LAND == 1
          vec3 top=vec3(.029,.007,.086),low=vec3(1.,.214,.063);
          vec3 b=vec3(1.,.36,.17);
          vec3 sun=normalize(vec3(-.12,.169,1.));
          float radius=.106;
        #else
          vec3 top=vec3(.005,.004,.046),low=vec3(.115,.062,.3);
          vec3 b=vec3(.34,.69,1.);
          vec3 sun=normalize(vec3(.0,.173,1.));
          float radius=.126;
        #endif
        float d=length(sun-r), w=exp(-5.2*h);
        vec3 color=mix(top,low,w);
        color=mix(color,top*.54,smoothstep(.39,.74,f)*.6);
        color+=b*(.15+smoothstep(.3,.53,f)*(1.-smoothstep(.54,.83,f)))*w*.38;
        color+=b*(.64*exp(-7.*d)+.48*exp(-max(0.,d-radius)*32.));
        #if LAND == 2
          float stars=hash(floor(r.xy*311.+r.zy*130.));
          color+=pow(stars,210.)*.76*(.65+.35*sin(clock*1.56+stars*1480.));
          float rays=clouds(vec2(26.*r.x-8.*r.y+clock*.11,r.z*11.));
          color+=b*pow(rays,4.)*.4;
          vec2 diskUV=(r.xy-sun.xy)/radius;
          float land=clouds(34.*r.xy+.14*f)+.16*clouds(r.xy*163.);
          float crescent=smoothstep(.81,.86,length(diskUV+vec2(.19,-.19)));
          vec3 disk=mix(vec3(.5,.88,1.),vec3(.041,.11,.245),smoothstep(.29,.73,land));
          disk=mix(disk*.31,disk,crescent);
          disk+=vec3(.32,.57,.68)*pow(clamp(d/radius,0.,1.),14.);
          color+=b*exp(-abs(radius-d)*224.)*.47;
          color=mix(color,disk,1.-smoothstep(radius-.001,radius+.001,d));
        #else
          color+=vec3(1.6,1.48,.9)*(1.-smoothstep(radius-.001,radius+.001,d));
          color*=1.-smoothstep(.45,.82,f)*.44;
          float fan=clouds(vec2(.8*clock*.013,14.*(r.x-sun.x)/max(sun.y-r.y,.03)));
          color+=b*fan*.19*max(0.,.15-r.y)*max(0.,.29-d);
        #endif
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-100
  sky.frustumCulled=false
  root.add(sky)
}

// Locally paint an atlas using the layout's units. Fine fissures, mineral veins,
// hammered brass and layers of silt read at both chase and low camera angles.
export function paving(root,id,r,lamps,clock) {
  const canvas=document.createElement('canvas')
  const W=canvas.width=canvas.height=2048, R=W/2
  const p=canvas.getContext('2d')
  const circle=(x,z,d,s=0,t=Math.PI*2)=>{
    p.beginPath(); p.arc(x,z,d,s,t); p.stroke()
  }
  const stroke=(coords,color,width)=>{
    p.strokeStyle=color; p.lineWidth=width; p.beginPath()
    for(let i=0;i<coords.length;i+=2) p.lineTo(coords[i],coords[i+1])
    p.stroke()
  }
  const stain=(x,y,w,h,color)=>{
    p.save(); p.translate(x,y); p.scale(w,h)
    const g=p.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color); g.addColorStop(1,'transparent')
    p.fillStyle=g; p.fillRect(-1,-1,2,2); p.restore()
  }
  p.translate(R,R)
  p.fillStyle=['#496985','#312633','#172d47'][id];p.fillRect(-R,-R,W,W)
  if(id) {
    p.save(); p.rotate(id===1?0:Math.PI/4)
    for(let y=-16;y<16;y++)for(let x=-8;x<=8;x++){
      const a=x*192+(y%2)*96,b=y*96
      p.fillStyle=id===1?['#554249','#534149','#4f3941','#49343a'][Math.floor(4*r())]:
        ['#354869','#2c415e','#38476a','#324059'][Math.floor(4*r())]
      p.fillRect(a,b,190,94)
      stroke([a,b+94,a,b,a+189,b],'#fcead023',2)
      for(let q=0;q<12;q++){
        const ox=r()*180+a, oy=r()*90+b
        stroke([ox,oy,ox+3+r()*12,oy-1],'#00000021',.3+r())
      }
    }
    p.restore()
  }
  for(let i=0;i<540;i++) {
    const x=(r()*2-1)*R,y=(r()*2-1)*R
    stain(x,y,24+210*r(),14+104*r(),r()<.48?'#11183422':'#fff7e011')
  }
  for(let i=0;i<(id?36:110);i++){
    let x=(r()*2-1)*R, y=(r()*2-1)*R, a=r()*6.28
    const thickness=r()*2+1, steps=4+24*r()
    for(let k=0;k<steps;k++){
      const nx=x+(9+34*r())*Math.cos(a),ny=y+(9+32*r())*Math.sin(a)
      const size=thickness*(1-k/steps)
      stroke([x,y,nx,ny],id?'#0b131e99':'#16334b89',size*1.6)
      stroke([x,y-size,nx,ny-size],id?'#b5c9d83f':'#eafaffc9',size)
      if(r()<.32)stroke([nx,ny,nx+(r()-.5)*45,ny+(r()-.5)*60],id?'#0814246f':'#e6feff77',1)
      x=nx;y=ny;a+=(r()-.5)*1.23
    }
  }
  const ink=['#eafaff','#d49b63','#8fd4eb'][id]
  p.save()
  p.strokeStyle=ink; p.globalAlpha=.4
  for(const d of [138,143, 330, 334, 705, 726, 745, 946, 956, 1003]){
    p.lineWidth=d===726?5:1.6;circle(0,0,d)
  }
  for(let i=0;i<96;i++){
    p.rotate(Math.PI/48)
    if(i%8===0){
      stroke([0,83,-18,144,0,242,18,144,0,83],ink,2.3)
      stroke([0,642,-21,725,0,798,21,725,0,642],ink,2)
      stroke([0,675,0,784],ink,4)
      stroke([0,254,0,310],ink,1.7)
      circle(0,144,6)
    }
    if(i%4===0)stroke([0,918,-9,944,0,966,9,944,0,918],ink,2.3)
    else stroke([0,934,0,950],ink,2)
    stroke([0,708,0,i%2===0?741:720],ink,2)
  }
  p.restore()
  p.save()
  p.strokeStyle=ink
  p.lineWidth=2.2
  p.globalAlpha=.38
  if(id===1){
    for(let k=0;k<5;k++){
      p.rotate(Math.PI*2/5)
      p.beginPath();p.moveTo(0,160)
      p.bezierCurveTo(272,306,265,552,46,618)
      p.lineTo(0,577);p.lineTo(-46,618)
      p.bezierCurveTo(-265,552,-272,306,0,160);p.stroke()
      circle(0,454,14)
    }
  }else if(id===0){
    for(let k=0;k<6;k++){
      p.rotate(Math.PI/3)
      stroke([0,161,0,703],ink,2.6)
      for(const y of [195,363,390,535]){
        const w=y>500?76:127
        stroke([-w,y+w,0,y,w,y+w],ink,2.6)
      }
    }
  }else{
    for(let i=0;i<3;i++){
      p.rotate(Math.PI/3)
      p.beginPath();p.ellipse(0,0,264,647,0,0,2*Math.PI);p.stroke()
      circle(0,647,20);circle(0,647,35)
      circle(0,-647,13)
    }
  }
  p.restore()
  // Directional reflections broken up by waves or the grain of the stone.
  p.save()
  p.globalCompositeOperation='lighter'
  const gleam=['#ffe7be','#ff723a','#72bcff'][id]
  if(id===1){
    for(let i=0;i<30;i++){
      p.rotate(Math.PI/15)
      stain(0,965,125,190,'#ff531862')
    }
  }
  for(let j=-2;j<=2;j++){
    const ax=[280,-180,0][id]+j*640
    stain(ax,R*.35,170,1260,gleam+'15')
    for(let k=0;k<1250;k++){
      const x=ax+(r()+r()+r()-1.5)*175,y=(r()*1.65-.65)*R
      p.fillStyle=gleam+(id===2?'17':'0b')
      p.fillRect(x,y,2+r()*36,r()**3*2.8+.5)
    }
  }
  p.restore()
  const v=p.createRadialGradient(0,0,300,0,0,R)
  v.addColorStop(0,'#08091800');v.addColorStop(.68,'#07071719');v.addColorStop(1,'#070615a6')
  p.fillStyle=v; p.fillRect(-R,-R,W,W)
  for(let i=0;i<14500;i++){
    const d=R*r()**.42, a=r()*6.28,x=d*Math.cos(a), y=d*Math.sin(a)
    if(!id && d>810 && r()<(d-810)/214)stain(x,y,4+r()*25,5+r()*12,'#f1ffff5c')
    if(id===1 && r()<.47){
      p.save();p.translate(x,y);p.rotate(a+r()*3)
      p.fillStyle=r()>.6?'#fb8876a0':'#edb1ba88'
      p.beginPath();p.ellipse(0,0,.8+2*r(),2+3*r(),0,0,Math.PI*2);p.fill();p.restore()
    }else {
      p.fillStyle=r()<.48?'#f6faff46':'#04081e52';p.fillRect(x,y,r()*5,r()*2)
    }
  }
  for(const L of lamps)stain(L.x*R/23,L.z*R/23,113,113,'#080a1ade')
  const tex=new T.a7(canvas)
  tex.colorSpace=T.S;tex.anisotropy=8
  const mat=new T.M({map:tex,roughness:[.47,.64,.43][id],metalness:[.08,.18,.23][id]})
  mat.onBeforeCompile=shader=>{
    // Compress glancing highlights so telegraphs remain readable on ice.
    shader.fragmentShader=shader.fragmentShader.replace('#include <transmission_fragment>',`
      float energy43 = max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b);
      totalSpecular *= .68/(1.+energy43*2.8);
      #include <transmission_fragment>
    `)
    if(id===2){
      shader.uniforms.tide=clock
      shader.fragmentShader='uniform float tide;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p43 = vMapUv * 80.;
        float t43=tide*.43;
        float wave43=sin(p43.x+cos(p43.y*.6+t43)+t43)+cos(p43.y+sin(p43.x-t43)-t43)+.42*cos(p43.y*2.1+p43.x+t43);
        diffuseColor.rgb+=vec3(.035,.14,.20)*pow(max(wave43/2.42,0.),5.);
      `)
    }
  }
  lacquer(mat,id,clock)
  const floor=new T.c(new T.q(23,128),mat)
  floor.name='pilgrimage-floor'; floor.rotation.x=-Math.PI/2
  floor.receiveShadow=true;root.add(floor)
  const sea=new T.c(new T.q(180,96),new T.M({color:[0x62829c,0x3a1622,0x142b54][id],roughness:.3}))
  sea.rotation.x=-Math.PI/2;sea.position.y=-.38;root.add(sea)
}
