// Coordinates are attached to bind vertices. The derivative filter follows the
// projected footprint, including motion of the fringe and portrait zoom.
const eye=`
 float face39=eyeOn37*(1.-smoothstep(.115,.29,a));
 float rim39=dcAA(r-.93,a)*smoothstep(.74,.93,r);
 float pupil39=.43+.049*dcPulse.y;
 float rr39=length(q*vec2(1.13,.934));
 float iris39=dcAA(r-.875,a)*smoothstep(pupil39-.03,pupil39+.06,rr39);
 float ridge39=.51*sin(27.*theta37+3.*sin(9.*theta37)-r*11.)+.31*cos(57.*theta37-8.*r+sin(13.*theta37));
 float low39=smoothstep(-.43,.9,-q.y);
 float ring39=exp(-pow(abs(rr39-pupil39-.074)*16.,2.));
 vec3 tint39=vec3(.63,.75,.96)*(.08+.2*max(0.,q.y));
 vec3 echo39=mix(tint39,dcIris+vec3(.123,.067,.02),low39);
 lens*=1.-face39*(.68*rim39+.22*smoothstep(.29,.84,q.y));
 float near39=exp(-pow(abs(rr39-.51)/.19,2.));
 vec3 skyRing39=vec3(.053,.087,.149)*smoothstep(.08,.46,q.y);
 lens+=face39*iris39*near39*(skyRing39+dcIris*.172*low39);
 lens=mix(lens,vec3(.026,.01,.023),face39*(1.-smoothstep(.27,.39,rr39))*.65);
 lens+=face39*iris39*(.22+.78*shadow)*echo39*(.095+.49*ring39+.44*detail37*ridge39);
 vec2 halo39=outer37-center37;
 float sun39=exp(-dot(halo39,halo39)*15.);
 float window39=dcAA(length((halo39-vec2(.008,.004))*vec2(.86,1.26))-.134,a*.76);
 float caustic39=dcAA(abs(r-.759)-.036,a)*smoothstep(.22,.75,-q.y);
 glint=mix(glint,clamp(.55*glint+.66*window39+.11*sun39,0.,1.),face39);
 float ducts39=exp(-pow(abs(u-.044)*10.,2.));
 lens*=1.-face39*(1.-smoothstep(.94,1.09,r))*.12;
 lens=mix(lens,lens*vec3(1.04,.812,.847),ducts39*face39);
 shine+=hole*face39*mask*socket*fade*(.11*sun39*vec3(.6,.72,1.)+
        caustic39*(dcIris+.16)*.63+vec3(.26,.156,.106)*tear37*(1.-smoothstep(.16,.66,v)));
`
const lid=`
 float density39=actor37*(1.-smoothstep(.48,1.13,aa));
 float lash39=0.;
 for(int j=0;j<4;j++){
   float id39=float(j),root39=.64+.087*id39;
   float d39=(v-root39)*10.;
   float w39=clamp(d39,0.,1.);
   float hook39=y-sweep-(1.03+2.3*w39+1.28*w39*w39)*(1.-.14*id39);
   lash39=max(lash39,dcAA(abs(hook39)-.39*(1.-w39),aa+.06)*smoothstep(-.23,.18,d39)*(1.-smoothstep(.68,1.,d39)));
 }
 lash=max(lash,lash39*(1.-close)*density39);
 color*=1.-vec3(.145,.236,.199)*density39*bow*exp(-pow(abs(y-upper-1.63)/1.69,2.));
`
const fiber=`
 // Use a cylindrical base on the dome, then the local bundle solution.
 float arc39=atan(lockP.x,lockP.z+.01);
 float root39=86.*arc39+7.*sin(arc39*3.8+.017*lockP.y)+.036*(lockP.y-1530.);
 float phase39=.63*comb39.x+.58*root39;
 float hair39=max(0.,comb39.y);
 float stride39=fwidth(phase39);
 float curl39=phase39*3.81+.48*sin(phase39*2.3+.031*lockP.y);
 float fine39=cos(phase39*10.4+sin(5.2*phase39)*1.13+.033*lockP.y);
 float band39=cos(phase39*1.57+.55*sin(phase39*2.71+.018*lockP.y));
 float weave39=.47*band39*(1.-smoothstep(.36,1.86,stride39))+
    .41*cos(curl39)*(1.-smoothstep(.18,.88,stride39))+
    .36*fine39*(1.-smoothstep(.075,.325,stride39));
 float locks39=smoothstep(.075,.79,hair39)*actor37*(1.-smoothstep(2.1,6.8,length(vViewPosition)));
 float skin39=max(0.,-comb39.y)*actor37*(1.-smoothstep(2.4,6.2,length(vViewPosition)));
 diffuseColor.rgb*=1.+locks39*(.13*weave39-.064);
 roughnessFactor=mix(roughnessFactor,clamp(.48-.058*weave39,.4,.6),locks39);
`
const final=`
 if(locks39>.003){
    vec3 N39=normalize(mix(nn37,normal,.12));
    vec3 U39=t37.xyz-N39*dot(t37.xyz,N39);
    U39*=inversesqrt(dot(U39,U39)+.00001);
    vec3 L39=normalize(mat3(viewMatrix)*vec3(-.47,.74,-.6));
    vec3 H39=normalize(L39+wo37);
    float variance39=variation37+min(.042,stride39*.032);
    float offset39=weave39*.026+band39*.007+.018*sin(.065*lockP.y);
    float rough39=.065+variance39;
    float moon39=strand37(U39,N39,H39,-.081+offset39,rough39);
    float fill39=strand37(U39,N39,normalize(wo37+fill37),.063+offset39,rough39*1.27);
    float deep39=strand37(U39,N39,H39,.167+offset39,rough39+.1);
    float haze39=smoothstep(.03,.85,1.-facing37)*max(0.,-dot(N39,key37));
    float occlusion39=smoothstep(.025,.963,x37.a);
    vec3 base39=sqrt(max(pigment,vec3(.002)));
    vec3 cold39=mix(vec3(.122,.142,.236),base39,.135);
    vec3 keyTint39=shade38()*vec3(.31,.182,.082);
    vec3 shine39=(moon39*cold39+fill39*power37*keyTint39+deep39*.17*base39);
    shine39*=.082/rough39*(.84+.32*weave39)*(.13+.87*occlusion39);
    vec3 threads39=outgoingLight*(.60+.336*occlusion39)*(.98+.109*weave39);
    threads39+=shine39+(.014+.139*haze39)*base39*(.61+.39*weave39);
    outgoingLight=mix(outgoingLight,threads39,locks39);
 }
 if(skin39>.002){
    vec2 c39=vec2(abs(lockP.x)-35.,lockP.y-dcArchR.w+21.)/vec2(19.,13.);
    float apple39=exp(-dot(c39,c39));
    float mouth39=lockP.y-dcFace.z;
    float under39=exp(-pow(abs(mouth39+7.9)/3.55,2.)-pow(abs(lockP.x)/12.5,2.));
    float lip39=exp(-pow(abs(mouth39+2.4)/1.13,2.)-pow(abs(lockP.x-1.)/7.1,2.));
    float tip39=exp(-pow(abs(mouth39-22.)/4.,2.)-pow(abs(lockP.x)/4.8,2.));
    float brow39=smoothstep(-13.,6.,lockP.y-dcArchR.w)*smoothstep(5.,33.,abs(lockP.x));
    float contour39=1.-smoothstep(.03,.66,facing37);
    float fringe39=(1.-smoothstep(.47,.99,x37.a))*brow39;
    float keyDot39=clamp(.5+.5*dot(nn37,fill37),0.,1.);
    float pearl39=pow(max(0.,dot(nn37,normalize(wo37+fill37))),23.);
    vec3 complexion39=outgoingLight*mix(vec3(.84,.853,.95),vec3(1.134,1.082,1.015),keyDot39);
    complexion39*=1.-vec3(.10,.21,.18)*under39-vec3(.16,.24,.26)*fringe39;
    complexion39*=1.-vec3(.12,.189,.205)*contour39-vec3(.006,.085,.054)*apple39;
    complexion39+=vec3(.068,.043,.029)*tip39+vec3(.067,.036,.019)*lip39;
    complexion39+=shade38()*vec3(.084,.049,.026)*power37*pearl39*(.32+.66*apple39+lip39);
    complexion39+=vec3(.034,.024,.023)*x37.a+vec3(.035,.009,.012)*apple39;
    outgoingLight=mix(outgoingLight,complexion39,skin39*(1.-ocular37));
 }
`
export function lit39(s){
 const decl='varying vec2 comb39;\n'
 s.vertexShader='attribute vec2 strand39;\n'+decl+s.vertexShader.replace('vBase=dfRest;','vBase=dfRest;comb39=strand39*vec2(102.396875,1.00784);')
 const sub=(f,anchor,code)=>{if(!f.includes(anchor))throw Error('Missing actor stage '+anchor);return f.replace(anchor,code)}
 let f=decl+s.fragmentShader
 f=sub(f,'lens=mix(lens,vec3(.982',eye+'\n  lens=mix(lens,vec3(.982')
 f=sub(f,'color=mix(color,ink,lash);',lid+'\n color=mix(color,ink,lash);')
 f=sub(f,'float gold=coat',fiber+'\n float gold=coat')
 f=sub(f,'#include <opaque_fragment>',final+'\n#include <opaque_fragment>')
 s.fragmentShader=f
}
