import {beats} from './beat.js'
import {H,X,Z} from './trial.js'
import {V as Vector} from '../l-BkoRo2O1y41P.js'
const {sin,cos,atan2,min,max,exp,abs,hypot,PI}=Math
function sample(a,x){
 const i=max(0,min(199,x|0))
 return a[i]+(a[i+1]-a[i])*max(0,min(1,x-i))
}
function smooth(t){t=min(1,max(0,t));return t*t*(3-2*t)}
const table=new WeakMap()
function rig(node){
 if(table.has(node))return table.get(node)
 const bones={}
 node.root.traverse(b=>{if(b.isBone)bones[b.name]=b})
 table.set(node,bones);return bones
}
// Runs after the underlying armature has recomputed its locomotion and leg IK.
// Keep planted feet fixed by driving the load from the spine upwards.
export function pose33(node,a,dt,time,game){
 const k=rig(node)
 if(!k.Chest||!k.Head||!k['UpperArm.L'])return
 const boss=a.halo===true,st=a.state,u=a.phase||0,wind=st==='windup'
 const hit=st==='heavy'||st==='skill'||st==='light'
 let open=st==='unfurl'?sample(beats.open.wings,u*200):a.stage===2?1:0
 const arch=st==='unfurl'?sample(beats.open.chest,u*200):0
 const bend=st==='stun'?sin(PI*u):0
 const c=k.Chest,r=k.Head,delay=a.attack?.kind==='thrust',sun=a.attack?.kind==='ring'
 const clip=delay?beats.delay:sun?beats.sun:beats.sweep
 const beat=wind?100*u:hit?100+u*100:200
 const sign=a.form===4?-1:1
 const power=boss?1:a.type==='knight'?.59:.36
 let load=sample(clip.load,beat)*power
 const w=sample(clip.weight,beat)*power
 const follow=sample(clip.load,beat-4)*power
 const recoil=st==='dead'||st==='unfurl'?0:max(0,a.hitForce||0)*sin(22*(a.reactionAge??2))*exp(-7*(a.reactionAge??2))
 // A short torsion pulse leads the neck and the free edge of the wings.
 const elapsed=a.reactionAge??2,factor=min(1.24,max(0,a.hitForce||0))
 const drive=(delay,rate)=>{
   const t=max(0,elapsed-delay)
   return elapsed<.48&&st!=='unfurl'&&st!=='dead'?factor*sin(t*rate)*exp(-11.7*t):0
 }
 const side39=a.hitSide||sign
 const snap=drive(0,33),after=drive(.027,26),follow39=drive(.064,23)
 c.rotation.y+=side39*(.294*snap-.114*after)
 c.rotation.x-=.255*snap-.029*after
 c.rotation.z+=side39*.115*after
 r.rotation.x+=.171*snap-.239*after
 r.rotation.y-=side39*(.198*snap-.115*follow39)
 const coil=load*sign*(delay?.36:sun?.13:.41)
 c.rotation.y+=coil-.17*recoil
 c.rotation.x+=load*(sun?.32:.11)-w*.226+.31*arch-.123*bend+.245*recoil
 c.rotation.z+=.082*load*sign+.126*recoil
 r.rotation.x+=.15*w-arch*.26-.101*load+.116*bend
 r.rotation.y-=coil*.68
 r.rotation.z-=.074*follow*sign
 for(const side of ['R','L']){
   const s=side==='R'?-1:1,arm=k['UpperArm.'+side],fore=k['Forearm.'+side]
   arm.rotation.z+=s*(.16*follow+.31*arch+.12*recoil+(sun?.34*load:0))
   arm.rotation.x+=follow*(s>0?.29:-.19)+.21*arch-.186*w
   fore.rotation.x+=.34*load+.23*arch
   const wing=k['Wing.'+side]
   if(wing&&boss){
     const wingbeat=sin(time*(2.4+open*1.37)+s*.29)
     wing.rotation.z+=s*(-.626+.806*open+.24*load-.104*bend+.059*wingbeat)
     wing.rotation.y+=s*(.37*(1-open)+.22*follow+.05*recoil)
     wing.rotation.x+=.18*load+.12*arch+.174*follow39+s*side39*.1*after
   }
 }
 if(boss){
    a.arc33=open
    node.root.scale.setScalar(.91)
    if(st==='unfurl')node.root.position.y+=.22*max(0,arch)
    floorLimit(k,node.root,sun)
    clothFloor(node.root)
 }
}
const target=new Vector(),dest=new Vector(),sight=new Vector()
// Find the closest column between each focus point and the camera. Keep the
// camera on the near side of a pillar. Very close props have a shader cutaway.
function pillarLimit(p,cam){
 const x=p.x-X,z=p.z-Z,dx=cam.x-p.x,dz=cam.z-p.z,dd=dx*dx+dz*dz
 if(dd<.001)return 1
 let limit=1
 function block(i,j,r){
   const ox=i-x,oz=j-z,along=(ox*dx+oz*dz)/dd
   if(along<.25||along>1.22)return
   const gap=r*r-(ox-dx*along)**2-(oz-dz*along)**2
   if(gap>0)limit=min(limit,max(.54,along-Math.sqrt(gap/dd)))
 }
 for(const s of [-1,1]){
    for(const v of [-9.92,-4,2,5.97])block(s*8.51,v,.71)
    for(const v of [6.56,11.52,16.44,21.44])block(s*4.18,v,.65)
    for(const v of [-10.59])block(s*4.94,v,.71)
 }
 return limit
}
export function frame33(g,cam,dt,reset,shake){
 const d=g.silk,p=g.players[0],b=d.boss
 let L=d.lens
 if(!L||reset||d.serial!==L.serial)L=d.lens={serial:d.serial,weight:0,boom:1,side:1,yaw:0}
 const locked=p.lock===b&&b.hp>0&&d.active
 const delta=min(.08,max(0,dt)),e=1-exp(-delta*12.7)
 L.weight+=((locked?1:0)-L.weight)*(reset?1:e)
 const f=L.weight
 const dx=b.x-p.x,dz=b.z-p.z,range=hypot(dx,dz)
 const dir=atan2(dx,dz)
 L.yaw=reset||!L.last?dir:L.yaw+atan2(sin(dir-L.yaw),cos(dir-L.yaw))*(1-exp(-delta*18))
 L.last=locked||f>.05
 const a=L.yaw,ux=sin(a),uz=cos(a)
 const shot=shake?smooth(min(d.cut/.32,(.84-d.cut)/.225)):0
 const kick=shake?smooth(d.impact/.27):0
 const rise=d.stage===2&&b.state==='unfurl'?sin(PI*b.phase):0
 const portrait=max(0,1.57-cam.aspect),arm=5.45+.138*min(range,9)+portrait*1.88-.33*shot+.42*rise
 const offset=2.21+1.36*shot+.18*max(0,3.4-range)
 if(f>.003){
   dest.set(p.x-ux*arm+uz*offset,H+2.15+min(1.25,range*.145)+.47*rise-.65*shot+.09*kick,p.z-uz*arm-ux*offset)
   target.set(p.x+dx*.49+uz*.138,H+1.66+rise*.39+.11*shot,p.z+dz*.49-ux*.138)
   cam.position.lerp(dest,f)
   cam.getWorldDirection(sight);sight.multiplyScalar(arm+range*.48).add(cam.position)
   cam.lookAt(sight.lerp(target,f))
   cam.fov+=(50.4+portrait*23+rise*3.7-3.38*shot-1.46*kick-cam.fov)*f
   if(shake)cam.rotateZ((.016*shot-.009*kick)*f)
 }
 const k=pillarLimit(p,cam.position)
 L.boom=min(k,L.boom+delta*2.65)
 if(L.boom<.999){
    target.set(p.x,H+1.6,p.z)
    cam.position.lerp(target,1-L.boom)
    cam.position.y+=.7*(1-L.boom)
    cam.fov+=15*(1-L.boom)
 }
 L.right=target.set(1,0,0).applyQuaternion(cam.quaternion).x
}

// Keep the end of the costume prop clear of the floor without breaking the grip.
// Work in hand space using the vertical row of the full matrix (the rig is nonuniform).
const tip=new Vector(),up=new Vector(),axis=new Vector()
const aim=new Vector(),forward=new Vector()
function floorLimit(b,root,sun){
 const hand=b['Hand.L'],prop=b['Prop.L']
 if(!prop||!hand||prop.parent!==hand)return
 hand.quaternion.identity();hand.updateWorldMatrix(true,false);prop.updateMatrix()
 const m=hand.matrixWorld.elements
 tip.set(0,1.66,0).applyMatrix4(prop.matrix)
 up.set(m[1],m[5],m[9])
 const length=tip.length()*up.length()
 const y=m[13]-root.matrixWorld.elements[13]
 if(length<.01||tip.dot(up)+y>.19)return
 // Ease in above the contact plane. The correction is absolute, never integrated.
 const h=tip.dot(up)+y
 const lift=.12+Math.sqrt((h-.12)**2+.0049)
 const fraction=min(.999,max(-.999,((h+lift)*.5-y)/length))
 up.normalize();tip.normalize()
 aim.copy(tip).addScaledVector(up,-tip.dot(up))
 if(sun){
    const a=root.rotation.y,s=sin(a),c=cos(a)
    forward.set(s*m[0]+c*m[2],s*m[4]+c*m[6],s*m[8]+c*m[10]).normalize()
    aim.addScaledVector(forward,1.06*smooth((.19-h)/.92))
 }
 if(aim.lengthSq()<1e-10)return
 aim.setLength(Math.sqrt(1-fraction*fraction)).addScaledVector(up,fraction)
 hand.quaternion.setFromUnitVectors(tip,aim.normalize())
}
// Only the trailing cloth tips are attached to the chest at ground level.
// Fold them onto the tiles after skinning. Never alter the shared bind mesh.
const skirts=new WeakMap()
function clothFloor(root){
 let height=skirts.get(root)
 if(!height){
    height={value:0};skirts.set(root,height)
    root.traverse(o=>{
       if(!o.isSkinnedMesh)return
       const mat=o.material,apply=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()
       mat.customProgramCacheKey=()=>key+'/silkHem'
       mat.onBeforeCompile=s=>{
          apply(s);s.uniforms.hemY=height
          s.vertexShader='uniform float hemY;\n'+s.vertexShader.replace('#include <skinning_vertex>',`
            #include <skinning_vertex>
            if(skinIndex.x == 1.0 && position.y < .8){
              float dy = (modelMatrix*vec4(transformed,1.)).y - hemY;
              float curl = max(.0, .034 - dy);
              transformed.y += curl / max(length(modelMatrix[1].xyz),.01);
              transformed.z += curl * .24;
            }`)
       }
       mat.needsUpdate=true
    })
 }
 height.value=root.position.y
}
