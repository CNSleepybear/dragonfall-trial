// The hall reuses the existing half-resolution atmosphere, log luminance in the
// unused bloom alpha channel and the existing temporal resolve. No depth copies.
const airHead = /* glsl */`
uniform float hallPrint36,fieldOn36;
uniform sampler2D field36;
vec4 airSlice36(vec2 f,float k){
   vec2 tile=vec2(mod(k,8.),floor(k*.125));
   return textureLod(field36,(tile*vec2(96.,168.)+f)/vec2(768.,1176.),0.);
}
vec3 airLight36(vec3 p){
    vec2 f=(p.xz+vec2(10.,12.))*4.8;
    float row=clamp((p.y-3.253)*4.8,0.,54.999);
    vec2 a=clamp(f,vec2(.5),vec2(95.5,167.5));
    vec4 e=mix(airSlice36(a,floor(row)),airSlice36(a,floor(row)+1.),fract(row));
    float w=(1.-smoothstep(.4,3.5,length(a-f)*.20833))*fieldOn36;
    return mix(vec3(.62,.48,.0),vec3(e.g,e.r,9.*e.a*e.a),w);
}
`
const air = /* glsl */`
  if(hallPrint36>.5){
     // Integrate forward, stopping at scene depth. The old volume belongs to the shoreline.
     vec3 O=eye-vec3(150.,0.,-4.),D=normalize(ray);
     float span=min(length(ray)*z,35.);
     float dt=span/16.;
     float xi=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
     float facing=pow(max(0.,dot(D,normalize(vec3(-.07,.185,-1.)))),8.);
     float keyPhase=pow(max(0.,dot(D,normalize(vec3(-22.,32.,-44.)))),5.);
     float trans=1.,cold=0.,warm=0.;
     for(int i=0;i<16;i++){
        float t=(float(i)+.23+.54*xi)*dt;
        vec3 a=O+D*t;
        vec3 probe=airLight36(a);
        vec3 uv=(fromSun*vec4(a+vec3(150.,0.,-4.),1.)).xyz;
        float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        float open=texture(sunZ,vec3(clamp(uv.xy,.002,.998),uv.z-.00026));
        float visibility=mix(probe.x,min(open+.05,probe.x),smoothstep(0.,.07,border));
        vec2 advection=a.xz*vec2(.061,.049)+vec2(-.022,.005)*clock;
        float eddy=textureLod(field,advection+vec2(.053,-.083)*a.y,2.17).a;
        float mist=exp(-1.74*max(.0,a.y-3.23));
        float lowMist=textureLod(field,advection*1.77-a.yy*.032+vec2(clock*-.009,.031*clock),2.62).b;
        float swirls=smoothstep(.303,.562,lowMist);
        float normalDensity=.009+.056*mist*(.16+1.27*swirls);
        float rho=normalDensity*dt*smoothstep(.18,3.65,t)*(.61+.81*eddy);
        // Project toward the actual 4.45 m opening. Its plane sits at local z -10.24.
        float portalZ=a.z+10.24;
        float aperture=1.-smoothstep(3.72,4.68,length(a.xy-vec2(0.,7.79)+vec2(-.048,.205)*portalZ));
        aperture*=smoothstep(-2.,.0,portalZ)*(1.-smoothstep(5.,19.,portalZ));
        float light=.136+visibility*(.29+.83*keyPhase)+aperture*(.81+3.38*facing);
        light+=mist*swirls*(.28+.84*visibility)*smoothstep(3.,9.,t);
        float tau=min(.31,rho)*probe.y;
        cold+=trans*light*tau;
        warm+=trans*tau*(probe.z/(1.+.24*probe.z));
        trans*=1.-tau;
     }
     gl_FragColor=vec4(cold,warm,min(1.,z/32.),keyVisibility(vec3((v*2.-1.)*focal,-1.)*z,xi));
     return;
  }
`
const process = /* glsl */`
 uniform float hallPrint36,portrait36,manual38;
 const vec3 rec36=vec3(.2126,.7152,.0722);
 float y36(vec3 c){return dot(c,rec36);}
 // Luminance-guided base layer. Compress the base, keep fine contrast.
 float exposure36(float fine){
    vec2 stepUV=px*15.;
    float base=texture2D(wide,v).a*16.-12.;
    float s=base*2.,w=2.;
    for(int i=0;i<8;i++){
       vec2 d=vec2(float(i%3)-1.,float(i/3)-1.);
       if(i>=4){int j=i+1;d=vec2(float(j%3)-1.,float(j/3)-1.);}
       float tap=texture2D(wide,clamp(v+stepUV*d,.001,.999)).a*16.-12.;
       float k=1./(1.+.26*dot(d,d)+.38*(base-tap)*(base-tap));
       s+=tap*k;w+=k;
    }
    float metered=mix(s/w,fine,.17);
    float ev=clamp((metered+3.44)*-.135,-.475,.155);
    return exp2(ev+.033*clamp(fine-metered,-1.65,1.65));
 }
 // Scene linear into a wider working gamut, filmic toe, shoulder and highlight desaturation.
 vec3 print36(vec3 c){
    float Y=y36(c);
    vec3 wide36=mix(vec3(Y),c,.85);
    vec3 x=max(vec3(.0),wide36*.807);
    x*=mix(vec3(.77,.845,.908),vec3(1.04,1.035,1.015),smoothstep(-4.73,-.71,log2(max(.00005,Y))));
    vec3 film=x*(2.32*x+.128)/(x*(2.28*x+1.03)+.286);
    float lum=y36(film);
    float hot=smoothstep(.39,.97,lum);
    film=mix(vec3(lum),film,1.12-.29*hot);
    float ember=smoothstep(.014,.12,c.r-c.b);
    float shadow=1.-smoothstep(.018,.274,lum);
    film*=mix(vec3(1.),vec3(.727,.944,1.045),shadow*(1.-ember));
    film+=vec3(.0015,.0025,.0042)*shadow;
    // Smoothly fit out-of-gamut colours instead of clipping a red or blue channel.
    
    vec3 soft=max(film-vec3(.839),vec3(0.));
    film=min(film,vec3(.839))+soft/(1.+5.93*soft);
    return max(film,vec3(.0005));
 }
 vec3 resolve36(vec3 c,vec3 p,float z,vec3 raw){
    vec3 a=integrated(z);
    float peak=max(c.r,max(c.b,c.g));
    float lum=y36(raw);
    float shadow=clamp(1.-a.b,0.,1.)*(1.-smoothstep(.44,1.27,peak));
    c*=1.-shadow*vec3(.377,.338,.286);
    if(manual38<.5)c*=exposure36(log2(max(.00024,lum)));
    // A restrained silver veil and a separately integrated amber term.
    vec3 D=mat3(eyeWorld)*normalize(p);

    float sky=smoothstep(31.,43.,z);

    float haze=(1.-exp(-z*.014))*(1.-.82*sky);
    c*=1.-haze;
    c+=vec3(.094,.189,.33)*(haze*.043+a.x*(.497-.22*sky));
    c+=vec3(1.,.379,.096)*a.y*.032;
    vec3 tight=texture2D(glow,v).rgb,broad=texture2D(wide,v).rgb;
    c+=tight*.144+broad*.106;
    // Wide halation around the bright sources, independent of display resolution.
    vec2 delta=vec2(.0115)*vec2(px.x/px.y,1.);
    vec3 ring=vec3(0.);
    for(int i=0;i<6;i++){
      float r=float(i)*1.04719755;
      ring+=texture2D(wide,v+delta*vec2(cos(r),sin(r))).rgb;
    }
    c+=min(ring/6.,vec3(1.2))*vec3(.083,.062,.041);
    float ground=1.-smoothstep(-.27,-.008,D.y);
    c*=1.-.23*ground*smoothstep(.26,1.39,lum);
    vec2 radial=(v-.5)*vec2(1.,.92);
    float edge=dot(radial,radial);
    c*=1.046-.75*edge-.75*edge*edge;
    c+=hit*vec3(.154,.082,.032)*edge*2.;
    if(any(isnan(c))||any(isinf(c)))c=raw;
    return print36(c);
 }
`
function sub(source,key,value){
   if(!source.includes(key))throw Error('V36 pass hook missing '+key)
   return source.replace(key,value)
}
export function installFinish(scene,camera,airMaterial,grade,halo){
 const manual={value:0},enabled={value:0},field={value:null},baked={value:0},portrait={value:0}
 Object.assign(airMaterial.uniforms,{hallPrint36:enabled,field36:field,fieldOn36:baked})
 Object.assign(grade.uniforms,{manual38:manual,hallPrint36:enabled,portrait36:portrait})
 airMaterial.fragmentShader=airHead+sub(airMaterial.fragmentShader,'float travel=min(25.',air+'float travel=min(25.')
 let main=grade.fragmentShader
 main=sub(main,'void main(){',process+'\nvoid main(){')
 main=sub(main,'// Large breaks in the cloud',`if(hallPrint36>.5){
    c=resolve36(c,p,z,raw);
  }else{
  // Large breaks in the cloud`)
 main=sub(main,'c=printLight(c);','c=printLight(c);\n }')
 grade.fragmentShader=main
 let h=halo.fragmentShader
 h=sub(h,'vec3 fetchSafe','vec4 fetchSafe')
 h=sub(h,'vec3 rgb=texture2D(src,uv).rgb;',`vec4 sample36=texture2D(src,uv);
    vec3 rgb=sample36.rgb;`)
 h=sub(h,'return vec3(0.);','return vec4(0.);')
 h=sub(h,'if(stage>0)return rgb;', 'if(stage>0)return vec4(rgb,sample36.a);')
 h=sub(h,'return rgb*smoothstep(.56,1.53,intensity);',`float m=clamp((12.+log2(max(.000244,l)))/16.,0.,1.);
    return vec4(rgb*smoothstep(.56,1.53,intensity),m);`)
 h=sub(h,'vec3 sum;','vec4 sum;')
 h=sub(h,'texture2D(nearField,v).rgb','texture2D(nearField,v)')
 halo.fragmentShader=sub(h,'vec4(sum,1.)','sum')
 return function prepare(){
    const a=scene.silkFinish
    manual.value=a?.manual.value||0
    enabled.value=a?.on.value||0
    field.value=a?.light.value||null
    baked.value=a?.baked.value||0
    portrait.value=enabled.value>0?(a?.focus||0):0
 }
}
