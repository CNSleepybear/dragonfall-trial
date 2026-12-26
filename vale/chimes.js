import {B as Geometry,o as Float,c as Mesh,j as Shader,D as Both} from '../l-BkoRo2O1y41P.js'
import {gates,elevation} from './land.js'

// One batch of bronze ribs, thin glowing enamel, articulated chimes and
// split paper tails. The two halves of the posthouse arch remember which
// bells have sounded. No extra lighting pass or texture is required.
export function chimes(root,clock,rich){
  const pos=[],st=[],arm=[],idx=[]
  const {sin,cos,PI}=Math
  for(const [x,z,r] of gates){
    const y=elevation(x,z)+r*1.4
    for(const side of [-1,1]){
      // Store the hinge height in each vertex. Each pendant swings as
      // one piece, and flex increases only beyond the metal mounting.
      const lane=x===-121?side:x===-157?0:x<-180?-1:1
      let phase=0,hinge=0
      function vertex(a,b,c,brightness,light=0,tail=0){
        const n=pos.length/3
        pos.push(x+side*a*r,y+b*r,z+c)
        st.push(brightness,light,lane)
        arm.push(hinge,phase,tail)
        return n
      }
      function join(n){idx.push(n-2,n-1,n,n,n-1,n+1)}
      function line(a,b,c,d,u,v,w,power,light=0){
        const n=vertex(a-w,b,c,power,light)
        vertex(a+w,b,c,power,light)
        vertex(d-w,u,v,power,light)
        vertex(d+w,u,v,power,light)
        join(n+2)
      }
      function jewel(a,b,c,w,h,light){
        const n=vertex(a,b,c+.039,1.69,light)
        vertex(a,b+h,c,.95,light)
        vertex(a+w,b,c,.33,light)
        vertex(a,b-h,c,1.41,light)
        vertex(a-w,b,c,.45,light)
        for(let j=0;j<4;j++)idx.push(n,n+1+j,n+1+(j+1)%4)
      }
      // The vault is a two-centre ogive, not a scaled semicircle.
      for(const [radius,width,heat] of [[.914,.025,.09],[.889,.005,.78],[1.025,.007,.29]]){
        for(let i=0;i<=34;i++){
          const t=i/34*Math.acos(1/(1+radius))
          const light=.69+.31*cos(28*t)
          for(const s of [-1,1]){
            const p=radius+width*s
            const n=vertex((1+p)*cos(t)-1,.624*(1+p)*sin(t),1.558,light*(s<0?.72:1.2),heat)
            if(i&&s<0)join(n)
          }
        }
      }
      for(let j=0;j<16;j++){
        const t=(j+.5)/16*Math.acos(1/1.966)
        jewel(1.966*cos(t)-1,.624*1.966*sin(t),1.58,.012,j%4===0?.04:.019,j%4===0?.82:.08)
      }
      for(const [j,a] of [.805,.715,.615,.5].entries()){
        if(!rich&&j%2)continue
        const top=.624*Math.sqrt(1.92**2-(1+a)**2)
        const b=top-[.49,.29,.23,.21][j]
        phase=side*(x+3.7*j)
        hinge=y+top*r
        line(a,top,1.572,a,b,1.572,.003,.58)
        jewel(a,b+.038,1.572,.019,.032,.94)
        // Flared bronze shell with a bright narrow rim and clapper.
        for(const [k,[width,offset,shine]] of [[.008,.021,1],[.028,.009,.62],[.037,-.037,.34],[.05,-.048,1.44],[.047,-.056,.28]].entries()){
          for(let i=0;i<=8;i++){
            const t=i*PI/4
            const n=vertex(a+width*cos(t),b+offset,1.572+r*width*sin(t),shine*(.6+.4*sin(t)),k===3?.74:0)
            if(i&&k)idx.push(n-10,n-9,n,n-10,n,n-1)
          }
        }
        jewel(a,b-.071,1.572,.011,.022,.81)
        if(rich||j===0){
          for(let k=0;k<8;k++){
            const f=k/7,h=b-.083-f*(j===0?.31:.21),w=.017-.005*f
            const n=vertex(a-w,h,1.568,.37,f>.83?.86:.57,f)
            vertex(a+w,h,1.584,.67,f>.83?.86:.57,f)
            if(k)join(n)
          }
        }
      }
    }
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Float(pos,3))
  geo.setAttribute('enamel',new Float(st,3))
  geo.setAttribute('arm',new Float(arm,3))
  geo.setIndex(idx)
  const bells={value:[0,0,0]}
  const mesh=new Mesh(geo,new Shader({
    uniforms:{time:clock,bells},side:Both,
    vertexShader:`
      attribute vec3 arm,enamel;
      uniform float time;
      uniform vec3 bells;
      varying vec3 pigment;
      void main(){
        vec3 p=position;
        float t=time*2.13+arm.y;
        float swing=.086*sin(t)+.044*sin(t*2.1)+.063;
        float d=max(0.,arm.x-position.y);
        p.x+=d*sin(swing)+.21*arm.z*arm.z*sin(t*2.51-5.*arm.z);
        p.y+=d*(1.-cos(swing));
        p.z+=.09*d*cos(t*.82)+arm.z*(.22+.17*cos(t*2.4-6.*arm.z));
        vec3 ink=enamel.z>0.?vec3(.17,.76,.82):enamel.z<0.?vec3(.96,.21,.04):vec3(.97,.67,.29);
        float lit=enamel.z>0.?bells.x:enamel.z<0.?bells.y: bells.z;
        float ripple=.86+.14*cos(2.7*time-3.6*p.y+arm.y);
        vec3 brass=vec3(.61,.31,.088);
        vec3 shine=mix(ink,vec3(1.,.64,.23),.27+.54*lit)*(1.9+1.3*lit)*ripple;
        float haze=smoothstep(14.,67.,distance(cameraPosition,p));
        pigment=mix(mix(brass,shine,enamel.y)*enamel.x,vec3(.14,.19,.23),haze);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 pigment;
      void main(){gl_FragColor=vec4(pigment,1.);}
    `
  }))
  mesh.name='风鸣原 · 东芦西枫'
  root.add(mesh)
  return (realm,p)=>{
    const v=bells.value
    v[0]=+!!realm.reed
    v[1]=+!!realm.maple
    v[2]=(v[0]+v[1])*.5
    mesh.visible=gates.some(([x,z])=>(x-p.x)**2+(z-p.z)**2<(rich?56:36)**2)
  }
}
