// Five curved tongues, one draw per shrine. The axial curve lags at the tip.
import {B as Geo,o as Attr,D as Both,j as Shader} from '../l-BkoRo2O1y41P.js'
import {add} from '../tide/court.js'
export function votive(root,x,y,z,red){
 const idx=[],v=[],band=[],rings=16,sides=10
 for(let n=0;n<5;n++)for(let j=0;j<=rings;j++){
   for(let i=0;i<sides;i++){
     const a=i*2*Math.PI/sides,h=j/rings,k=v.length/3,b=i===sides-1?k+1-sides:k+1
     v.push(Math.cos(a),h,Math.sin(a));band.push(n)
     if(j<rings)idx.push(k,b,k+sides,k+sides,b,b+sides)
   }
 }
 const g=new Geo()
 g.setAttribute('position',new Attr(v,3));g.setAttribute('tongue',new Attr(band,1));g.setIndex(idx)
 const mat=new Shader({side:Both,uniforms:{clock:{value:0},cinnabar:{value:red?1:0},wind:{value:0}},
 vertexShader:`uniform float clock,wind;
 attribute float tongue;
 varying float core,v;
 void main(){
   float h=position.y,t=clock*7.8+3.71*tongue;
   float a=tongue*1.570796+.33*sin(.56*t);
   float petal=step(.5,tongue);
   core=1.-petal;v=h;
   float f=t-4.43*h;
   float w=(.262-.15*petal)*pow(1.-h,.75)*(.78+.43*sin(4.61*h)+.16*sin(f*2.));
   vec2 p=(.252-.067*h)*petal*vec2(sin(a),cos(a))+position.xz*w;
   p+=h*h*vec2(.098*sin(f)+.07*cos(1.74*f)+.224*wind,.079*cos(f)+.07*sin(.579*f));
   float height=h*(1.014+.122*sin(t)+.074*sin(1.84*t)-.334*petal);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,height,p.y,1.);
 }`,
 fragmentShader:`uniform float cinnabar;
 varying float core,v;
 void main(){
    float fire=clamp(1.-v+.23*core,0.,1.);
    vec3 outer=mix(vec3(1.58,.367,.016),vec3(1.46,.054,.009),cinnabar);
    vec3 heart=mix(vec3(4.7,2.74,.57),vec3(4.8,1.44,.182),cinnabar);
    gl_FragColor=vec4(mix(outer,heart,fire*fire),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }`})
 const core=add(root,g,mat,x,y,z)
 core.frustumCulled=false
 return core
}
