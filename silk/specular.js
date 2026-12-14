// Split-sum environment BRDF. The atlas has 4 positions, 6 roughness bands and padded seams.
// All coordinates use the same local frame as the probes and off-line bake.
export const gallerySpec=/* glsl */`
uniform sampler2D hallEnv;
uniform float ready36;
vec3 sample36(vec2 uv, float room36,float band){
   vec2 st=(vec2(band,room36)*vec2(194.,98.)+uv*vec2(192.,96.)+1.)/vec2(1164.,392.);
   vec3 code=textureLod(hallEnv,st,0.).rgb;
   return code*code*16.;
}
vec3 gloss36(vec3 x,vec3 dir,float rough){
    float band=clamp((rough-.13)/.155,0.,4.9999);
    float s=x.z<1.25?clamp((x.z+5.9)/7.15,0.,1.):x.z<8.75?1.+(x.z-1.25)/7.5:2.+clamp((x.z-8.75)/7.75,0.,.9999);
    float r=floor(s),k=floor(band);
    // Box projection on either side of the arch. Avoid numerical problems on axial rays.
    vec3 extent=vec3(mix(8.54,4.24,smoothstep(5.8,8.3,x.z)),5.41,17.05);
    vec3 centre=vec3(0.,8.47,5.76);
    vec3 rate=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir));
    vec3 bound=(extent-rate*(x-centre))/max(abs(dir),vec3(.0001));
    float distanceToBox=max(.72,min(bound.x,min(bound.y,bound.z)));
    vec3 refl=normalize(dir*distanceToBox+vec3(x.x,x.y-4.83,0.)*.62);
    vec2 uv=vec2(.5+atan(refl.x,-refl.z)*.15915494,.5+asin(clamp(refl.y,-1.,1.))*.31830989);
    vec3 c0=mix(sample36(uv,r,k),sample36(uv,r,k+1.),fract(band));
    vec3 c1=mix(sample36(uv,r+1.,k),sample36(uv,r+1.,k+1.),fract(band));
    return mix(c0,c1,smoothstep(0.,1.,fract(s)));
}
vec3 indirect36(vec3 n,vec3 vDir,float rough,float ferrous,vec3 tint){
   float ndv=clamp(dot(n,vDir),0.,1.);
   vec3 dir=normalize(reflect(-vDir,n)*mat3(viewMatrix));
   // Analytic approximation of the integrated GGX specular response.
   vec4 k=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
   float a=min(k.x*k.x,exp2(-9.28*ndv))*k.x+k.y;
   vec2 ab=vec2(-1.04,1.04)*a+k.zw;
   vec3 f=mix(vec3(.036),clamp(tint,vec3(.06),vec3(.89)),ferrous);
   vec3 spec=gloss36(hallP,dir,rough)*max(vec3(0.),f*ab.x+ab.y);
   return spec*smoothstep(.0,.1,ndv);
}
`
export function finishSurface(shader,material,type){
   if(type==='basalt'||type==='wood')return ''
   const isBoss=material.isMeshPhongMaterial&&shader.fragmentShader.includes('vRune')
   if(!isBoss&&!material.isMeshStandardMaterial)return ''
   const silk=type==='drape',metal=type==='metal',actor=type==='cast'
   const lead=actor&&shader.fragmentShader.includes('vWeave')
   if(actor&&material.isMeshStandardMaterial){
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 slopeU36=dFdx(normal),slopeV36=dFdy(normal);
        float variance36=min(.22,.27*(dot(slopeU36,slopeU36)+dot(slopeV36,slopeV36)));
        roughnessFactor=mix(roughnessFactor,sqrt(min(1.,roughnessFactor*roughnessFactor+variance36)),hallFinish);
      `)
   }
   if(lead){
      // Replace a fixed sky estimate in the original rig only where the actual capture is available.
      shader.fragmentShader=shader.fragmentShader.replace('(.04+.46*metal+.044*leather+.028*silk)*sky','(1.-.85*hallFinish*ready36)*(.04+.46*metal+.044*leather+.028*silk)*sky')
   }
   if(isBoss){
      shader.fragmentShader=shader.fragmentShader.replace('metal*(.19+.38*grain+.79*rim)*(sky+', '(1.-.77*hallFinish*ready36)*metal*(.19+.38*grain+.79*rim)*(sky+')
   }
   return `
   if(hallFinish>.5&&ready36>.5){
      vec3 wo36=normalize(vViewPosition);
      float nv36=max(.0,dot(normal,wo36));
      float edge36=pow(1.-nv36,3.);
      float rough36=${isBoss?'clamp(.325+.19*grain-.083*metal,.218,.62)':metal?'clamp(roughnessFactor-.1,.19,.57)':'clamp(roughnessFactor,.174,.86)'};
      float metallic36=${isBoss?'metal*.83':'metalnessFactor'};
      vec3 tint36=pow(max(vec3(.0),diffuseColor.rgb),vec3(.67));
      vec3 env36=indirect36(normal,wo36,rough36,metallic36,tint36);
      vec3 n36=inverseTransformDirection(normal,viewMatrix);
      float moon36=clamp(dot(n36,normalize(vec3(-.48,.54,-1.))),0.,1.);
      ${metal?`
      float brass36=smoothstep(.041,.34,diffuseColor.r-diffuseColor.b);
      vec3 mixed36=mix(vec3(.83,.89,.99),vec3(.96,.73,.4),brass36);
      float polish36=.81+.39*smoothstep(.38,.56,archGrain.b);
      outgoingLight*=mix(.86,.64,brass36)*polish36;
      outgoingLight+=env36*(1.29+.53*brass36)*mix(.33,1.,probed.r);
      outgoingLight+=mixed36*edge36*.18*(.31+moon36)*probed.g;
      ` :silk?`
      vec3 weave36=mix(vec3(.65,.175,.14),vec3(1.,.76,.43),thread);
      outgoingLight*=mix(vec3(.64,.53,.61),vec3(.89,.88,.84),thread);
      outgoingLight+=weave36*edge36*(.021+.22*moon36)*(.82+.18*probed.g);
      outgoingLight+=env36*(.63+.94*thread);
      `:`
      outgoingLight+=env36*(.52+1.14*metallic36)*(.55+.45*room.r);
      outgoingLight+=vec3(.144,.257,.479)*edge36*moon36*(.38+.82*metallic36);
      `}
      ${lead?`
      float fringe36=(1.-max(metal,skin))*smoothstep(1.40,1.54,vRest.y)*smoothstep(.04,.27,diffuseColor.r-diffuseColor.g);
      float fiberEdge=1.-smoothstep(.01,.29,nv36);
      outgoingLight*=1.-.56*fringe36*fiberEdge;
      outgoingLight+=fringe36*diffuseColor.rgb*vec3(.16,.132,.107)*moon36;
      float back36=clamp(.56-.67*dot(n36,normalize(vec3(-.55,.19,-.78))),0.,1.);
      outgoingLight+=skin*vec3(.127,.057,.042)*(.29+.71*edge36)*back36;
      outgoingLight+=silk*edge36*vec3(.069,.101,.167);
      `:''}
   }
   `
}
