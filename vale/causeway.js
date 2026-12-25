import {deck,rng} from './land.js'

const {atan,PI}=Math
const basalt=0x57545a,stone=0xafaaa1,bronze=0xb18448
export function causeway(place,box){
  const rand=rng(9796)
  const block=(...args)=>place('ashlar',...args)
  for(let i=0;i<93;i++){
    const x=-7.5-i,z=-53.5,y=deck(x)
    const slope=atan(deck(x+.5)-deck(x-.5))
    box(x,y-.35,z,1.04,.52,6.13,0x3d302c,0,slope)
    for(let j=0;j<3;j++){
      const a=x+(j-1)/3
      const top=deck(a)-.076-rand()*.008
      box(a,top,z,.321,.15,5.86,[0x543529,0x644534,0x6e513d,0x715447][Math.floor(4*rand())],0,slope,63)
      for(const s of [-1,1])place('post',a,top+.075,z+s*2.45,.034,.011,.034,0x836942,0,slope,18)
    }
    for(const s of [-1,1]){
      const b=z+s*2.98
      block(x,y+.054,b,.997,.27,.43,basalt,0,slope)
      block(x,y+.198,b,.998,.074,.45,stone,0,slope)
      box(x,y+.94,b,1.031,.105,.119,0x523625,0,slope)
      block(x,y+.985,b,1.031,.035,.146,bronze,0,slope)
      if(i%3===0){
        place('Shaft',x,y+.12,b,.144,.128,.144,stone,0,0,45)
        place('Capital',x,y+1.17,b,.124,.142,.124,bronze,0,0,45)
        if(i<90)place('Choir screen',x-1.5,deck(x-1.5)+.23,b,.51,.362,.42,0x938878,0,slope,47)
      }
      if(i%12===0){
        place('Shaft',x,-8,b,.83,(y+7.65)/8.24,.83,stone)
        place('Shaft',x,y+1.12,b,.146,.133,.146,stone)
        place('Capital',x,y+2.21,b,.22,.18,.22,bronze)
        place('lamp',x,y+2.63,b,.405,.68,.405,0xff9549)
        for(const sx of [-.21,.21])for(const sz of [-.21,.21]){
          box(x+sx,y+2.6,b+sz,.055,.79,.055,0x312219)
        }
        for(const dy of [2.24,2.42,2.82])box(x,y+dy,b,.51,.04,.51,0x372015)
        block(x,y+3.01,b,.73,.1,.73,0x493126)
        place('Crocket',x,y+3.04,b,.29,.157,.29,bronze)
      }
      if(i%12===6&&i<88){
        const a=b+s*1.53
        const main=i===30||i===66
        const height=main?7.84:3.17+(i%4)*.31
        const base=y-13
        place('Shaft',x,base,a,1.04,(height+13)/8.24,1.04,stone)
        place('Capital',x,y+height,a,1.01,.63,1.01,stone)
        place('Crocket',x,y+height,a,.94,main?1.62:.74,.94,stone)
        place('Ivy',x,y+height,a-s*1.21,1.4,1.45,1.2,0x8f9676,s<0?0:PI,0,48)
        if(main){
          for(const f of [-1,1]){
            place('Reliquary niche',x+1.22*f,y+1.28,a,1.41,1.6,1.12,stone,f*PI/2)
            place('VaultRib',x+f*.71,y+height,z,4.46,2.6,3.48,stone,PI/2)
          }
          place('Flying arch',x,y-.6,a+s*7,.93,1.16,1.41,stone,s*PI/2)
          place('Shaft',x,base,a+s*7,.92,1.62,.92,stone)
        }
      }
    }
    if(i===30||i===66){
      place('Crossing',x,y+7.5,z,.77,.71,.43,stone,PI/2)
      place('Radiance',x,y+11.65,z,.28,.28,.54,bronze,PI/2)
      place('Requiem',x,y+9.36,z,.62,.69,.62,bronze,PI/2)
    }
    if(i>20&&i<88&&i%4===0){
      const s=i%8?-1:1
      for(let j=0;j<8;j++){
        const xx=x+rand()*3,zz=z+s*(1.7+rand()*.97)
        place('Spent leaf',xx,deck(xx)+.006,zz,1.28,1,1.4,0xcf8248,rand()*6.28,0,22)
      }
    }
  }
}
