// Hand-layered canopy and pine cards generated once, then cross-instanced in
// world space. The drawing RNG is isolated from game and encounter seeds.
import * as T from '../l-BkoRo2O1y41P.js'

export function foliage(id,clock){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=512
  const c=sheet.getContext('2d')
  let seed=43
  const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const line=(x,y,X,Y,w,col)=>{
    c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  const dab=(x,y,rx,ry,a,col)=>{
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,a,0,Math.PI*2);c.fill()
  }
  if(id===0){
    line(253,39,261,512,9,'#232432')
    for(let i=0;i<98;i++){
      const t=1-i/99,y=14+399*t,side=i%2?1:-1
      const x=255+side*(.58+.42*r())*(18+t*202)
      const h=y+12+t*(16+r()*38)
      line(255,y,x,h,6*t+1,'#352838')
      for(let k=0;k<30;k++){
        const f=(k+r())/30,u=255+f*(x-255),v=y+(h-y)*f+11*t*Math.sin(f*Math.PI)
        const n=(1.4-f)*(.21+t*.92), w=3+n*9
        line(u,v,u+side*w,v+15*n,w,'#172938')
        dab(u,v+8*n,w,9+10*n,-side*.46,'#1e3a4d')
        dab(u,v+2*n,w*.91,5+5*n,-side*.51,r()>.5?'#42566a':'#31495b')
        if(r()>.19)dab(u,v-2*n,1+w,1+w*.66,side*.46,
          i%4===0?'#f9f1df':side>0?'#e2f2fe':r()>.45?'#9fbacc':'#6e899f')
      }
    }
  }else{
    // Blossom islands. The shaded underside stays dense, with a broken edge
    // of illuminated five-petal clusters over the crown.
    for(let i=0;i<45;i++){
      const a=i*.91, t=Math.sqrt(r()),x=256+Math.cos(a)*t*184,y=232+Math.sin(a)*t*147
      line(245,369,x,y,3,'#572435')
      for(let j=0;j<24;j++){
        const b=r()*6.28,d=56*r(),u=x+Math.sin(b)*d,v=y+Math.cos(b)*d
        dab(u,v,12+r()*15,11+r()*10,r(),v>256?'#451126':'#85203e')
      }
    }
    const colors=['#74122b','#b02448','#e14859','#f26772','#fc8c83','#ffd4ad']
    for(let i=0;i<1700;i++){
      const a=r()*Math.PI*2,t=Math.sqrt(r()),x=256+Math.cos(a)*t*226,y=248+Math.sin(a)*t*207
      const f=(512-y)/512+Math.sin(x*.043+y*.017)*.13+Math.sin(y*.075)*.15+.33*(r()-.5)
      const index=Math.max(0,Math.min(5,Math.floor(f*5))),size=2+r()*8
      for(let j=0;j<5;j++){
        const b=j*Math.PI*.4+a
        dab(x+Math.cos(b)*size,y+Math.sin(b)*size,size*1.21,size*.68,b,colors[index])
      }
      if(index>2)dab(x,y,1+size*.31,1+size*.27,a,'#ffe6ac')
    }
  }
  const map=new T.a7(sheet);map.colorSpace=T.S
  const m=new T.g({map,alphaTest:.38,side:2})
  m.onBeforeCompile=s=>{
    s.uniforms.breeze45=clock
    s.vertexShader='uniform float breeze45;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 base45=instanceMatrix[3].xyz;
      transformed.x+=sin(base45.z*.47+base45.x*.33+breeze45*.79)*uv.y*uv.y*${id===1?.031:.008};
    `)
  }
  m.customProgramCacheKey=()=>'grove-'+id
  return m
}
