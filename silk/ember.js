// High profile, confined to the two oath braziers. Integrate through a bounded
// volume from the box entry to the exit in the same coordinate space as the mirror.
import {t as Box,j as Shader} from '../l-BkoRo2O1y41P.js'
import {add} from '../tide/court.js'
export function ember(root,x,y,z,red,field){
 const box=new Box(1.88,1.66,1.88)
 box.translate(0,.83,0)
 const m=new Shader({
   transparent:true,depthWrite:false,uniforms:{field:{value:field},wind:{value:0},clock:{value:0},red:{value:+!!red}},
   vertexShader:`varying vec3 local,ray;
    void main(){
      local=position;
      ray=position+modelMatrix[3].xyz-cameraPosition;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`uniform sampler2D field;uniform float wind,clock,red;
   varying vec3 local,ray;
   float plume(vec3 p){
       float k=clock*1.37;
       float h=max(0.,p.y);
       // Sheared layers of the same packed scan as the stone. Use explicit LOD
       // because neighboring rays may leave the flame at different distances.
       vec2 uv=p.xz*.31+vec2(h*.095-.047*k,h*-.146+.13*k);
       vec4 w=textureLod(field,uv,4.42);
       vec2 flow=clamp((w.rg-vec2(.464))*23.8,-1.,1.);
       vec2 rapid=vec2(.336*p.x+.14*p.z+p.y*.061,h*.128-.127*k)+.014*flow;
       vec2 fil=textureLod(field,rapid,3.35).rg;
       float detail=clamp(dot((fil-.465),vec2(11.5,14.8)),-1.,1.);
       p.xz+=vec2(.085*sin(4.7*k-5.9*h)-.16*wind,.081*cos(3.81*k-4.6*h))*h;
       p.xz+=.174*flow*min(1.,h*1.4)+vec2(detail*.052,.045*detail);
       float crown=1.04+.067*sin(6.4*k)+.084*sin(2.94*k);
       float v=h/crown;
       float stem=.252*(1.-pow(v,1.14))+.029*sin(10.*h-4.*k);
       float density=stem-length(p.xz);
       // Split tongues wrap around the core and shear off at varying heights.
       for(int j=0;j<3;j++){
          float a=2.0944*float(j)+1.21*k-.8*v+.35*sin(8.*v-4.6*k);
          vec2 c=vec2(cos(a),sin(a))*(.21+.06*sin(4.2*h-2.2*k+a)-.044*v);
          float outer=.146-.164*v+.044*sin(a+4.*v-3.*k);
          density=max(density,outer-length(p.xz-c));
       }
       float breakup=.064*detail+flow.y*.048;
       return smoothstep(-.064,.104,density+breakup)*(1.-smoothstep(.79,1.29,v))*smoothstep(.05,.141,h);
   }
   void main(){
      vec3 d=normalize(ray);
      vec3 limit=(mix(vec3(-.94,0.,-.94),vec3(.94,1.66,.94),step(vec3(0.),d))-local)*sign(d)/max(abs(d),vec3(.00001));
      float distanceToExit=max(.0,min(limit.x,min(limit.y,limit.z)));
      vec2 flatD=d.xz;
      float mid=clamp(-dot(local.xz,flatD)/max(.00001,dot(flatD,flatD)),0.,distanceToExit);
      if(length(local.xz+flatD*mid)>.91)discard;
      float dt=distanceToExit/24.;
      float xi=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float T=1.;
      vec3 value=vec3(0.);
      for(int i=0;i<24;i++){
         vec3 p=local+d*((float(i)+.34+.32*xi)*dt);
         float fuel=plume(p);
         float heat=clamp((fuel*.613+.607-p.y*.74)*(.95+.05*sin(clock*13.)),0.,1.);
         vec3 outer=mix(vec3(2.85,.167,.003),vec3(2.96,.047,.009),red);
         vec3 inner=mix(vec3(5.17,1.29,.054),vec3(5.21,.681,.032),red);
         vec3 color=mix(outer,inner,smoothstep(.19,.81,heat));
         color=mix(color,vec3(7.25,4.59,1.13),smoothstep(.77,1.,heat)*(.78-.48*red));
         float a=1.-exp(-dt*fuel*4.93);
         value+=T*a*color;
         T*=1.-a;
      }
      float alpha=1.-T;
      if(alpha<.007)discard;
      gl_FragColor=vec4(value/max(.04,alpha),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
   }`
 })
 const mesh=add(root,box,m,x,y,z)
 mesh.name='誓灯焰'
 mesh.visible=false
 return mesh
}
