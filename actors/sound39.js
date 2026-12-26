import {classify} from './impact39.js'
// Short deterministic contact layers. The existing effects bus controls gain and mute.
const cache=new WeakMap()
const shapes={
 cut:[.158,153,92,2210,.26,.15,.18],
 light:[.224,103,79,1573,.38,.14,.24],
 heavy:[.426,81,47,935,.53,.23,.52],
 return:[.62,72,41,1321,.65,.27,.63],
 break:[.61,88,44,863,.59,.3,.5],
 skill:[.395,124,68,1703,.42,.18,.43],
 hurt:[.325,78,42,483,.46,.12,.39],
 parry:[.78,162,84,1568,.26,.49,.35]
}
export function synth39(kind,hz=44100){
 const [end,hi,low,f0,body,edge,hiss]=shapes[kind]
 const pcm=new Float32Array(Math.ceil(hz*end))
 let state=51983,base=0,fast=0,last=0
 const {sin,exp,PI,min,max,tanh}=Math
 for(let i=0;i<pcm.length;i++){
   const t=i/hz
   state=(Math.imul(state,1664525)+1013904223)>>>0
   const sample=(state/2147483648-1)
   fast+=.63*(sample-fast);base+=.092*(sample-base)
   const tick=(fast-last)*exp(-t*186)+.5*(fast-base)*exp(-t*56)
   last=fast
   const q=2*PI*(t*low+(hi-low)*(1-exp(-t*32))/32)
   const strike=(sin(q)+.38*sin(q*2.06)+.13*sin(q*3.14))*exp(-t*17)
   let chime=0
   for(let j=0;j<4;j++){
     const dt=max(0,t-.0021*j),pitch=f0*[1,1.52,2.193,2.747][j]
     chime+=sin(2*PI*pitch*dt)*exp(-dt*(kind==='parry'?5.9+j*2.3:16+j*6))/(1+.76*j)
   }
   const v=max(0,t-.038)
   const echo=(sin(2*PI*(low+32)*v)+base*.46)*min(1,61*v)*exp(-12*v)
   const sum=body*strike+edge*chime+hiss*tick+body*.43*echo
   pcm[i]=.79*tanh(sum*1.36)*min(1,t*3300,(end-t)*76)
 }
 return pcm
}
export function accent39(ctx,bus,e,gain=.41){
 const kind=classify(e)
 if(!kind||!ctx?.createBufferSource||!bus)return
 let buffers=cache.get(ctx)
 if(!buffers)cache.set(ctx,buffers={})
 if(!buffers[kind]){
    const src=synth39(kind)
    buffers[kind]=ctx.createBuffer(1,src.length,44100)
    buffers[kind].getChannelData(0).set(src)
 }
 const voice=ctx.createBufferSource(),g=ctx.createGain()
 g.gain.value=gain*(kind==='light'?.78:kind==='hurt'?.92:1)
 voice.buffer=buffers[kind]
 voice.playbackRate.value=kind==='light'&&e.actor?.combo===1?1.064:1
 voice.connect(g);g.connect(bus)
 voice.onended=()=>{voice.disconnect();g.disconnect()}
 voice.start(ctx.currentTime)
}
