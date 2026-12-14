// Additive animation clips for Jinyu. The keys are measured against V28's
// authored action. Position offsets in millimetres, rotations in degrees.
// time | pelvis Y X yaw | chest pitch roll yaw | gaze pitch yaw roll |
// upper R pitch roll | elbow R | upper L pitch yaw roll | elbow L | wrist L | clavicle
const heavy=[
 [0, -20,-24, 8,   1, 2,-8,  -4,0,-1,   2, 1,-7,  14,-6, 1,-24,  4,0],
 [.09,-56,-31, 5,  11,-5, 3, -10,9,3,   14,-6,-17, 31,-8,-6,-22, 10,-3],
 [.23,-38,-32,-4,   6,-5, 8,  -7,10,5,  9, 4,-19, 40,-14,-4,-16,19,8],
 [.345,-12,-23,2,    4,-6, 8,  -4,9,4,  -3, 9,-13, 19,-9,-1,1,16,14],
 [.405,-7,-3, 9,     2,-4, 1,  -5,8,3,  -7,12,-12, 11,-5, 3, 2,11,14],
 [.46,-12,19, 8,     4, 1, 2,  -6,2,0, -10, 5,-8, 12,2, 5, 6, 9,9],
 [.5,-28,24, 3,      4, 6, 1,  -6,0,-5,  2, 0, 3, 13,4, 4, 6,14,1],
 [.553,-48,34,2,     5, 6,-3,  -5,-7,-5, 6,-3, 6, 25,0, 9, 7,21,-6],
 [.615,-46,28,0,     3, 3,-2,  -9,-7,-4, 9,-3, 7, 27,-6,9, 9,26,-9],
 [.68,-32,15,1,     -3, 2,-2, -11,-3,-4, 4,-6, 6, 24,-6,6,-1,21,-7],
 [.765,-18,8,-2,    -4, 0,-1, -10,0,-1,  2,-7,-5, 16,1,1,-12,14,-4],
 [.87,-18,-7,-3,    -2,-3, 4,  -9,3,1,  -4,-7,-17,8,6,-4,-29,1,4],
 [.94,-21,-20,3,    -1,-2, 0,  -4,4,2,  -1,-3,-13,12,0,-4,-28,3,2],
 [1,-25,-29,9,       1,1,-9,   -4,3,1,   3,0,-10, 14,-9,0,-25,4,0]
]
const light=[
 [0,-14,-19, 5,    0,2,-5, -3,2,-2,  1, 0,-5, 13,-7,0,-19,4,0],
 [.15,-34,-24,-1,  8,-4,-3,-7,8, 3,  8,-5,-21,-11,8,-12,-17,13,-3],
 [.3,-23,-14, 2,   6,-6, 2,-4,9, 3, 14,-5,-21,-18,10,-15,-10,22,7],
 [.41,-17,3,8,     1,-4,-4,-4,8, 2,  5,-3,-9,-13,8,-12,-4,19,9],
 [.5,-28,16,4,     4, 1, 1,-4,-1,-2,-4,2, 6, -8,-4,-12,3,9,4],
 [.615,-37,26,2,   2, 4, 5,-6,-8,-6,-1, 4,7,  9,-12,-9,7,8,-3],
 [.72,-29,19,0,   -2, 5, 1,-7,-7,-4, 3,-1,2, 19,-11,-8,6,14,-7],
 [.835,-13,8,-1,   -3,2,-2,-6,-1,1, -2,-8,-7,24,-8,-3,-7,17,-2],
 [.935,-12,-17,1,  -2,0,-2,-4,4,2,  -4,-4,-10,17,-6,-2,-21,7,2],
 [1,-20,-27,8,      1,2,-9,-4,2,0,   3,0,-9, 14,-8,1,-25,4,0]
]
const {max,min,cos,sin,PI,abs}=Math
const rad=PI/180
function slope(a,b){return a*b<=0?0:2*a*b/(a+b)}
function clip(keys){
 let grads=keys.map((row,i)=>row.map((v,j)=>{
   if(i===0||i===keys.length-1||!j)return 0
   const a=keys[i-1],b=keys[i+1]
   return slope((v-a[j])/(row[0]-a[0]),(b[j]-v)/(b[0]-row[0]))
 }))
 return (x,values)=>{
   let k=0;while(k<keys.length-2&&x>keys[k+1][0])k++
   const a=keys[k],b=keys[k+1],h=b[0]-a[0],t=(x-a[0])/h,f=t*t*(3-2*t)
   for(let j=1;j<a.length;j++)values[j]=a[j]+(b[j]-a[j])*f+h*t*(1-t)*((1-t)*grads[k][j]-t*grads[k+1][j])
 }
}
const load=clip(heavy),snap=clip(light)
export function animation(hip,chest,head,arms){
 const [r,l]=arms,values=new Float32Array(19)
 const rightClavicle=r.upper.position.clone(),leftClavicle=l.upper.position.clone()
 function pose(t,a,hit,go,speed,phase,spin,brake,stop){
   const key=a.state,u=max(0,min(1,a.phase||0))
   r.upper.position.copy(rightClavicle);l.upper.position.copy(leftClavicle)
   const rest=key==='idle'||key==='sprint'||key==='run'
   const large=key==='heavy'||key==='skill'
   l.hand.rotation.y=0;l.hand.rotation.x=0;r.hand.rotation.y=0;r.hand.rotation.x=0
   if(rest){
     const v=go*min(1,speed/4.86),f=2*PI*phase,b=sin(t*2.24+.24)
     const quiet=1-go,neck=sin(t*1.13+.53),scan=quiet*(.5+.5*cos(1.12*t))**4
     const brakeIn=brake*sin(PI*min(1,stop/.33))**2
     const breath=brake*sin(PI*min(1,max(0,(stop-.19)/.46)))**2
     hip.rotation.y+=.035*quiet*neck
     chest.rotation.x+=quiet*(.033-.029*b)+.063*brakeIn-.032*breath
     chest.rotation.y+=.041*quiet*neck+.063*v*cos(f-.55)
     chest.rotation.z+=.025*quiet*sin(1.51*t)+.024*v*sin(f)
     head.rotation.y+=quiet*(-.061*neck+.123*scan)-.041*v*cos(f-.27)
     head.rotation.x+=quiet*(.018+.022*sin(t*2.24-.63))-.048*brakeIn+.031*breath
     head.rotation.z-=.033*quiet*cos(t*1.02)-.025*scan
     const rise=.005*quiet*b
     r.upper.position.y+=rise+.008*v*sin(f-.52)-.005*brakeIn
     l.upper.position.y+=rise-.007*v*sin(f-.5)+.007*brakeIn
     l.upper.rotation.x-=.07*quiet+.134*v*cos(f-.61)
     l.upper.rotation.z+=.074*quiet+.074*brakeIn
     l.lower.rotation.x-=.146*quiet-.102*v*cos(f-.83)
     l.lower.rotation.y+=.242*quiet+.124*v
     l.hand.rotation.y=.13+.124*quiet+.079*v*cos(f-.35)
     l.hand.rotation.x=.057*quiet+.033*v*sin(f)
     r.lower.rotation.x-=.045*quiet+.049*v*sin(f-.45)
     r.upper.rotation.z+=.039*quiet
     return
   }
   if(!large&&key!=='light')return
   // Time warp the anticipation and the return independently. Gameplay markers stay fixed.
   const m=max(.08,min(.92,hit||.47)),w=u<=m?.5*u/m:.5+.5*(u-m)/(1-m)
   const s=key==='light'&&a.combo===1?-1:1
   const amp=key==='skill'?.62:!large&&a.combo===2?1.04:1
   ;(large?load:snap)(w,values)
   const val=j=>values[j]*amp*rad
   hip.position.y+=values[1]*amp*.001
   hip.position.x+=values[2]*amp*s*.001
   hip.rotation.y+=s*val(3)
   chest.rotation.x+=val(4);chest.rotation.z+=s*val(5);chest.rotation.y+=s*val(6)
   head.rotation.x+=val(7);head.rotation.y+=s*val(8);head.rotation.z+=s*val(9)
   r.upper.rotation.x+=val(10);r.upper.rotation.z+=val(11)
   r.lower.rotation.x+=val(12)
   l.upper.rotation.x+=val(13);l.upper.rotation.y+=val(14);l.upper.rotation.z+=val(15)
   l.lower.rotation.x+=val(16);l.hand.rotation.y=val(17)
   r.upper.position.y+=values[18]*amp*.001;l.upper.position.y-=values[18]*amp*.00053
   l.hand.rotation.x=.14*sin(PI*w);l.hand.rotation.z-=.094*sin(PI*w)
 }
 return pose
}
