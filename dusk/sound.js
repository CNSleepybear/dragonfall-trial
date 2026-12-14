// Sources use metres in the world coordinate system. Gain, mute, and the existing
// stereo hall impulse response live downstream on the original effects bus.
export const emitters=[
  // clip, x, y, z, audible radius, gain at reference distance
  ['embers',-1.8,1.2,21,7,.22],['yew',4.8,3.7,15.7,15,.112],
  ['eaves',-3.4,2.1,2.8,11,.15],['silk',4,2,-3,12,.096],
  ['embers',-21,1,0,10,.194],['iron',21,2,-1,12,.116],
  ['roost',-7,5,-21,22,.084],['yew',5,4,-32,17,.125],
  ['tide',5.3,.13,-52.4,17,.24],['quay',-7.7,1.1,-59.7,19,.17],
  ['embers',-1.85,1.24,-55,6.7,.19],['iron',5.48,3.4,-65.85,16,.129],
  ['eaves',-4.25,2.6,-70.2,13.6,.172],['silk',-13.5,4,-80,17,.151],
  ['roost',-24,7,-86,17,.084],['clock',.6,8.7,-104,23,.147],
  ['embers',-2,4.23,-97,7.1,.185],['silk',20,6,-98,19,.157],
  ['tide',-34,2.38,-102,17,.24],['starwell',33.7,3.48,-110,16,.233],
  ['eaves',29,7,-112.6,12.8,.114],['quay',53,4.2,-126,22,.183],
  ['iron',.53,6,-122,12,.09],['belfry',-34,13.9,-139,24,.192],
  ['belfry',32,14,-139,24,.181],['embers',-1.9,9.16,-137,8,.157],
  ['yew',6,10.9,-151,18,.157],['belfry',0,15,-170,23,.265]
]
export function makeAmbience(context,bus){
  const ctx=context
  if(!ctx?.createPanner||!ctx.listener?.positionX)return null
  const cache=new Map(),voices=new Map(),listener=ctx.listener
  const master=ctx.createGain()
  master.gain.value=0;master.connect(bus)
  // A filtered early return from stone surfaces before the game's long tail.
  const tap=ctx.createDelay(.15),low=ctx.createBiquadFilter(),send=ctx.createGain()
  tap.delayTime.value=.046;low.frequency.value=3650;send.gain.value=0
  master.connect(tap).connect(low).connect(send).connect(bus)
  let previous=-1,on=false
  function buffer(id){
    if(!cache.has(id)){
      const data=fetch(new URL('audio/'+id+'.mp3',import.meta.url)).then(res=>{
        if(!res.ok)throw Error('Audio '+res.status)
        return res.arrayBuffer()
      }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>null)
      cache.set(id,data)
    }
    return cache.get(id)
  }
  function retire(id,voice){
    voices.delete(id)
    if(!voice.src)return
    const src=voice.src,t=ctx.currentTime
    voice.trim.gain.setTargetAtTime(0,t,.048)
    src.onended=()=>{src.disconnect();voice.pan.disconnect();voice.trim.disconnect()}
    src.stop(t+.265)
  }
  function park(){
    if(!on&&!voices.size)return
    on=false;previous=-1;master.gain.setTargetAtTime(0,ctx.currentTime,.044)
    for(const [id,v] of voices)retire(id,v)
  }
  function start(id,light){
    const [clip,x,y,z]=emitters[id],voice={level:0};voices.set(id,voice)
    buffer(clip).then(audio=>{
      if(!audio||voices.get(id)!==voice)return
      const src=ctx.createBufferSource(),pan=ctx.createPanner(),trim=ctx.createGain()
      pan.panningModel=light?'equalpower':'HRTF';pan.distanceModel='inverse'
      pan.refDistance=3;pan.rolloffFactor=.51;pan.maxDistance=38
      pan.positionX.value=x;pan.positionY.value=y;pan.positionZ.value=z
      src.buffer=audio;src.loop=true
      src.playbackRate.value=.982+.006*(id%7)
      trim.gain.value=0;trim.gain.setTargetAtTime(voice.level,ctx.currentTime,.2)
      src.connect(pan).connect(trim).connect(master)
      Object.assign(voice,{src,pan,trim})
      src.start(0,(ctx.currentTime+id*1.783)%audio.duration)
    }).catch(()=>{})
    return voice
  }
  function locate(players,yaw,mode,settings){
    if(!settings.spatial||settings.muted||settings.fx<=0||ctx.state!=='running'||
       document.hidden||!['field','battle','boss'].includes(mode)){park();return}
    const t=ctx.currentTime
    if(t-previous<.05&&previous>=0)return
    const active=players.filter(p=>p.hp>0)
    if(!active.length){park();return}
    let x=0,z=0
    for(const p of active){x+=p.x;z+=p.z}
    x/=active.length;z/=active.length
    const y=1.42+3*Math.max(0,Math.min(1,(-z-65)/14))+5*Math.max(0,Math.min(1,(-z-115)/13))
    for(const [name,n] of [['positionX',x],['positionY',y],['positionZ',z],
         ['forwardX',Math.sin(yaw)],['forwardZ',-Math.cos(yaw)]]){
      if(!on)listener[name].value=n
      else listener[name].setTargetAtTime(n,t,.035)
    }
    const quiet=mode==='battle'?.35:mode==='boss'?.19:1
    master.gain.setTargetAtTime(.85*quiet,t,.12)
    const enclosure=Math.exp(-Math.abs(z+68.6)*.28)+.71*Math.exp(-Math.abs(z+99)*.1)
    send.gain.setTargetAtTime(.037+.19*enclosure,t,.19)
    previous=t;on=true
    const nearest=[]
    for(let id=0;id<emitters.length;id++){
      const [,ex,ey,ez,range,level]=emitters[id]
      const f=Math.hypot(ex-x,ey-y,ez-z)/range
      if(f>=1)continue
      const weight=1-f*f*(3-2*f)
      nearest.push({id,level:weight*level,rank:weight+(voices.has(id)?.06:0)})
    }
    const light=settings.quality!=='high'
    const chosen=nearest.sort((a,b)=>b.rank-a.rank).slice(0,light?3:5)
    for(const [id,v] of voices)if(!chosen.some(s=>s.id===id))retire(id,v)
    for(const {id,level} of chosen){
      const v=voices.get(id)||start(id,light)
      v.level=level
      if(v.trim)v.trim.gain.setTargetAtTime(level,t,.095)
    }
  }
  const hidden=()=>{if(document.hidden)park()}
  document.addEventListener('visibilitychange',hidden)
  return {locate,park,dispose(){
    park();document.removeEventListener('visibilitychange',hidden)
    master.disconnect();tap.disconnect();send.disconnect();low.disconnect();cache.clear()
  }}
}
