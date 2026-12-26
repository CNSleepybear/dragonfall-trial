// A pilgrimage lord retains the Silver rig, collision radius and combat clock.
// Every red sector below is also its hit test. A successful parry interrupts
// the remaining beats, whether there was one lane or five in the current beat.
import * as T from '../l-BkoRo2O1y41P.js'
import { GOLD_WINDOW, smooth, untilHit } from '../silver/duel.js'

const PI = Math.PI, TAU = PI * 2, BEAT = .92
export const LORDS = [
  {
    name: '渡守「寒舟」', title: '霜钟三叩', color: 0x79e6fc,
    tip: '霜钟连震三次。退到圆外，或等金光弹反，截断余音。',
    shield: '渡口舟卫', shade: '溺影', trim: 0xc2ab7d, robe: 0x174355, steel: 0x8cb8c6
  },
  {
    name: '灰巫「绯枝」', title: '合扇葬花', color: 0xff7179,
    tip: '避开正面，第一扇落下就回到中线。第三扇再往两侧躲。',
    shield: '烬誓神官', shade: '烛奴', trim: 0xffca82, robe: 0xb11e3b, steel: 0xac6671
  },
  {
    name: '蚀星君「曜沉」', title: '五星易轨', color: 0xb79bff,
    tip: '五星旋转两次。每轮落下后，移到上一轮的光痕里。',
    shield: '沉宫司星', shade: '失轨者', trim: 0xf9cf91, robe: 0x362479, steel: 0x7060aa
  }
]

function move(name, windup, dmg, recover, radius, trigger, beats, flags = {}) {
  const lanes = beats.flatMap((beat, index) =>
    beat.map(([off, arc]) => ({ off, arc, time: index * BEAT, radius })))
  return { name, windup, dmg, recover, radius, range: radius, trigger,
    lanes, duration: lanes.at(-1).time + .3, echo: beats.length > 1, ...flags }
}
const disc = [[0, TAU]]
const rays = (n, width, turn = 0) => Array.from({length:n}, (_,i) => [(i + turn)*TAU/n, width])
const OPEN = [[0,1.5]], SIDES = [[-1.55, 1.67], [1.55, 1.67]]
const signatures = [
  move(LORDS[0].title, 1.62, 28, 1.85, 5.65, 5.2, [disc, disc, disc], {circle:true}),
  move(LORDS[1].title, 1.25, 32, 1.53, 7.5, 6.8, [OPEN, SIDES, OPEN]),
  move(LORDS[2].title, 1.52, 30, 1.75, 8.2, 7.6, [rays(5,.61), rays(5,.61,.5), rays(5,.61)])
]
// A short range option forces a chase instead of an endless chain of ranged
// attacks. The second half revisits its signature only after two other moves.
const patterns = [
  [
    move('横桨截渡', 1.38, 39, 1.46, 5.3, 4.85, [[[0,3.12]]]),
    move('破冰直击', 1.26, 34, 1.12, 8.4, 7.6, [[[0,.61]]], {line:true}),
    move('落水钟', 1.49, 43, 1.58, 4.5, 4.15, [disc], {circle:true})
  ],
  [
    move('绯扇开屏', 1.18, 29, 1.24, 6.6, 6, [OPEN, SIDES]),
    move('落樱拔刀', 1.07, 34, 1.05, 4.45, 4.15, [[[0,2.54]]]),
    move('双枝穿心', 1.34, 35, 1.22, 8.4, 7.2, [[[0,.64], [-1,.48], [1,.48]]])
  ],
  [
    move('三星垂落', 1.31, 38, 1.27, 7.8, 7, [rays(3,.82)]),
    move('垂月回刃', 1.42, 33, 1.53, 5.6, 5.1, [[[0,2.76]], [[PI,2.76]]]),
    move('星陨坠地', 1.47, 43, 1.36, 4.8, 4.22, [disc], {circle:true})
  ]
]
export function lordMove(e, id, distance) {
  if (e.hp <= e.maxHp * .5) {
    if (e.lastRefrain == null || e.moveCycle - e.lastRefrain >= 3) return signatures[id]
    // The first attack after the refrain forces the boss to close or gives
    // the party time for a flask. The second punishes perpetual backpedalling.
    if (e.moveCycle - e.lastRefrain === 1) return patterns[id][[2,1,1][id]]
    return patterns[id][distance > 5 ? [1,2,0][id] : 0]
  }
  return patterns[id][e.moveCycle % 3]
}

// Bake the ornament parts into a single coloured buffer per moving subassembly.
// No model shares materials with another enemy; createKnightModel.dispose owns
// everything under the group, including the new geometries.
function joint(parent,x=0,y=0,z=0) {
  const o = new T.G()
  o.position.set(x,y,z); parent.add(o)
  return o
}
function inlay(parent, material, design) {
  const positions = [], normals = [], colors = [], indices = []
  function put(geometry, hex, x=0, y=0, z=0, rz=0, rx=0, sx=1, sy=1, sz=1) {
    const base = positions.length / 3
    geometry.scale(sx,sy,sz).rotateX(rx).rotateZ(rz).translate(x,y,z)
    positions.push(...geometry.attributes.position.array)
    normals.push(...geometry.attributes.normal.array)
    const rgb = new T.C(hex)
    for (let i=0; i<geometry.attributes.position.count; i++) {
      colors.push(rgb.r, rgb.g, rgb.b)
      if (!geometry.index) indices.push(base + i)
    }
    if (geometry.index) for (const i of geometry.index.array) indices.push(base + i)
    geometry.dispose()
  }
  design(put)
  const geo = new T.B()
  for (const [name, data] of [['position',positions], ['normal',normals], ['color',colors]]) geo.setAttribute(name, new T.b(new Float32Array(data),3))
  geo.setIndex(indices)
  const o = new T.c(geo,material)
  o.castShadow = material.isMeshStandardMaterial && !material.emissiveIntensity
  parent.add(o)
  return o
}

const band = (r,t=.008) => new T.aa(r,t,5,40)
const gem = () => new T.a8(1,0)
const sides = [-1,1]
function frost(kit, m, p) {
  // Black lacquered travelling hat. Brass chimes swing on either side of it.
  inlay(m.head, kit.metal, put => {
    put(new T.k(.048,.46,.155,24),0x123542,0,.292,0)
    put(new T.k(.15,.46,.022,24),p.trim,0,.22,0)
    put(new T.k(.03,.09,.108,12),p.trim,0,.363,0)
    for (let i=1;i<12;i++) {
      const a=i*PI/6
      put(new T.k(.015,.029,.10,5),p.trim,Math.sin(a)*.422,.162,Math.cos(a)*.422)
    }
  })
  // Stitched straw mantle with two banks of layered, ice-covered feathers.
  inlay(m.torso, kit.metal, put => {
    for (const s of sides) for (let i=0;i<8;i++) {
      put(gem(), i%2 ? 0x718693 : 0xa6c1c8, s*(.40-i*.031), .456+.019*i,-.085-i*.028,
        s*(.92-i*.068), .36+i*.06,.105,.33+.03*i,.069)
    }
  })
  // Full-length oar blade in the weapon hand, bronze ferrule on the shoulder.
  inlay(m.sword, kit.metal, put => {
    put(gem(),0x508395,0,-1.02,0,0,0,.184,.552,.044)
    put(gem(),p.trim,0,-1.02,.03,0,0,.07,.49,.026)
    put(new T.k(.022,.022,1.03,8),0xb1906c,0,.034,0)
  })
  inlay(m.sword, kit.light, put => put(gem(),0xffffff,0,-1.02,.047,0,0,.033,.421,.017))
  const bell = kit.relic = joint(m.elbowL,.14,-.25,.095)
  inlay(bell, kit.metal, put => {
    put(band(.09,.021),p.trim,0,0,0)
    put(new T.k(.113,.222,.418,16),0x657263,0,-.246,0)
    put(new T.k(.212,.266,.082,16),p.trim,0,-.448,0)
    for(const y of [-.13,-.31]) put(band(y===-.13?.145:.19,.015),p.trim,0,y,0,0,PI/2)
  })
  inlay(bell,kit.light,put=>{
    put(band(.22,.012),0xffffff,0,-.412,0,0,PI/2)
    put(gem(),0xffffff,0,-.512,0,0,0,.069,.093,.069)
  })
}

function blossom(kit,m,p) {
  // Fox mask with long gilded ears and floating shrine paper.
  inlay(m.head,kit.metal,put=>{
    for(const s of sides){
      put(new T.u(.083,.30,5),0xffedcb,s*.117,.228,.102,-s*.34,0,1,1,.61)
      put(new T.u(.048,.19,5),p.robe,s*.133,.227,.14,-s*.34,0,1,1,.45)
      put(gem(),0xffebd3,s*.081,.085,.152,-s*.54,0,.076,.118,.056)
      put(gem(),p.trim,s*.116,.012,.167,-s*.54,0,.024,.14,.028)
    }
    put(gem(),0xe0ac94,0,.099,.208,0,0,.033,.097,.024)
  })
  inlay(m.head,kit.light,put=>{
    for(const s of sides) put(gem(),0xffffff,s*.081,.117,.207,s*.31,0,.068,.016,.016)
  })
  m.sword.scale.set(.82,.72,.74)
  kit.wings = sides.map(s=>{
    const root = joint(m.torso, s*.2,.49,-.26)
    inlay(root,kit.metal,put=>{
      for(let i=0; i<8;i++){
        const theta = .14 + i*.232, cs = Math.cos(theta), sn = Math.sin(theta)
        const length = 1 + .22*Math.sin(theta*2)
        const x = s*sn*length, y=cs*length, turn=-s*theta
        put(gem(),i%2?0x94233c:0xd44952,x*.528,y*.528,-.012*i,turn,0,.15,length*.526,.027)
        put(gem(),p.trim,x*.56,y*.56,.025-.012*i,turn,0,.015,length*.53,.014)
        put(gem(),0xffded4,x*.886,y*.886,.044-.012*i,turn,0,.049,length*.091,.012)
      }
    })
    inlay(root,kit.light,put=>{
      for(let i=0;i<8;i++){
        const theta = .14+i*.232, length = 1 + .22*Math.sin(theta*2)
        put(gem(),0xffffff,s*Math.sin(theta)*length,Math.cos(theta)*length,.036-i*.012,-s*theta,0,.026,.098,.013)
      }
    })
    return root
  })
  // Left-hand ritual mirror with a flower seal on the reverse.
  inlay(m.elbowL, kit.metal, put=>{
    put(new T.k(.214,.226,.051,10),0x5e2e42,0,-.18,.12,0,PI/2)
    put(band(.22,.018),p.trim,0,-.18,.14)
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      put(gem(),0xffd3bd,Math.sin(a)*.097,-.18+Math.cos(a)*.097,.156,-a,0,.051,.087,.021)
    }
  })
}

function astral(kit,m,p){
  // Filigree crown, two independent brass astrolabes and their orbiting stars.
  inlay(m.head, kit.metal, put=>{
    for(let i=-2;i<=2;i++){
      const a=i*.37
      put(gem(),p.trim,.24*Math.sin(a),.061+.249*Math.cos(a),.1,-a,0,.041,.27-.05*Math.abs(i),.033)
    }
  })
  const halo = kit.relic = joint(m.body,0,1.48,-.49)
  inlay(halo,kit.metal,put=>{
    for(const d of [.79,.82,.968]) put(band(d,.012),p.trim)
    for(let i=0;i<40;i++){
      const a = i*TAU/40
      put(gem(),p.trim,Math.sin(a)*.901,Math.cos(a)*.901,0,-a,0,.018,i%4?.046:.13,.014)
    }
  })
  inlay(halo,kit.light,put=>{
    for(let i=0;i<5;i++){
      const a = i*TAU/5
      put(gem(),0xffffff,Math.sin(a)*.95,Math.cos(a)*.95,.033,-a,0,.066,.264,.04)
    }
    put(band(.84,.009),0xf3faff)
  })
  const disk = kit.orbit = joint(m.body,0,1.5,-.41)
  inlay(disk,kit.metal,put=>{
    put(band(.683,.017),p.trim)
    for (let i=0;i<5;i++) {
      const a=i*TAU/5
      put(new T.ab(.057,10,6),p.steel,.682*Math.sin(a),.682*Math.cos(a),0)
    }
  })
  inlay(m.elbowL,kit.metal,put=>{
    put(new T.ab(.148,16,12),0x1d113a,.07,-.24,.16)
    put(band(.167,.013),p.trim,.07,-.24,.16)
  })
  inlay(m.elbowL,kit.light,put=>put(band(.175,.011),0xf1ebff,.07,-.24,.16,0,.74))
  inlay(m.sword,kit.metal,put=>{
    for(const s of sides)for(let n=0;n<3;n++)put(gem(),p.trim,s*(.12-n*.034),-.24-n*.20,0,-s*.32,0,.038,.207,.043)
  })
}

// Tie the ornaments to the knight's joint hierarchy. A divided skirt follows
// the individual thighs when running rather than clipping both knees.
function regalia(kit,m,p,id) {
  inlay(m.torso,kit.metal,put=>{
    const trim=p.trim, steel=p.steel
    for(let n=0;n<3;n++){
      const w=.25-n*.014
      put(new T.k(w-.014,w,.092,10), n%2 ? p.robe : steel,0,.273-n*.072,0,0,0,1,1,.84)
      put(band(w,.007),trim,0,.235-n*.072,0,0,PI/2,1,.84,1)
    }
    put(gem(),trim,0,.083,.19,0,0,.063,.067,.022)
    put(gem(),p.robe,0,.083,.203,0,0,.046,.054,.023)
    for(const s of sides){
      // Nested enamelled pauldrons with fanned points and a diagonal baldric.
      for(let n=0;n<3;n++){
        const angle=-s*(.44+n*.34)
        put(gem(),n===1?trim:steel,s*(.346+n*.038),.638-n*.04,0,angle,0,.083,.176+.022*id,.082)
        put(gem(),trim,s*(.138+n*.008),.494-n*.066,.178,-s*.79,0,.022,.117-n*.009,.017)
        put(gem(),p.robe,s*.292,.488-n*.036,.125,angle,0,.054,.118,.028)
      }
      put(gem(),trim,s*.306,.488,.148,s*.27,0,.037,.081,.021)
      put(gem(),trim,s*.043,.316,.212,s*.48,0,.01,.09,.014)
    }
  })
  for(const s of sides) {
    const thigh = s<0 ? m.legR : m.legL
    const length = [.36,.59,.46][id]
    inlay(thigh,kit.metal,put=>{
      for(let i=0;i<3;i++){
        const turn = s*(.14+i*.23)
        const l = length*(1-i*.084), base=.086-i*.04
        const x=s*(.046+i*.038),y=-l*.5+base,z=.146-i*.065
        put(gem(),i===1?p.steel:p.robe,x,y,z,turn,0,.133,l*.71,.034)
        put(gem(),p.trim,x+s*.023,y-.011,z+.031,turn,0,.018,l*.66,.012)
        put(gem(),p.trim,x+s*.07,y-l*.38,z+.026,turn,0,.038,.067,.009)
      }
    })
  }
}

export function dressLord(e,id) {
  if (e.livery) return e
  const m=e.model, p=LORDS[id], boss=e.kind==='boss'
  e.name=boss ? p.name : e.kind==='knight'? p.shield : p.shade
  e.livery=true
  m.glowMat.color.setHex(p.color)
  m.glowMat.emissive.setHex(p.color)
  // Base rig materials are local per enemy. Identify each by its embedded
  // texture/finish, not by child index; leave contact shadow and eyes intact.
  m.group.traverse(o=>{
    if(!o.isMesh || !o.material.isMeshStandardMaterial || o.material===m.glowMat)return
    const a=o.material
    if(a.map?.image?.height===512){
      if(a.map.image.width===256) a.color.setHex(p.robe)
      else a.color.setHex(a.roughness<.42?p.steel:0x566177)
    } else if(a.roughness===.32) a.color.setHex(p.trim)
  })
  if(!boss){
    if(e.kind==='knight'){
      const badge = new T.c(new T.a8(.061,0),m.glowMat)
      badge.position.set(0,.315,.07)
      badge.scale.set(.67,1.55,.72); m.head.add(badge)
    }
    return e
  }
  e.lordId=id
  const kit=e.regalia={
    metal:new T.M({vertexColors:true,side:2,roughness:.42,metalness:.46,emissiveIntensity:0}),
    light:new T.g({vertexColors:true,color:p.color,side:2}), clock:0, power:0
  }
  for(const x of m.head.children){
    if(x.geometry?.type==='ConeGeometry' && x.position.y>.18 || x.position.y>.24) x.visible=false
  }
  for(const x of m.elbowL.children)if(x.isGroup && x.children.length)x.visible=false
  m.capePivot.scale.set(1.21,1.13,1)
  regalia(kit,m,p,id)
  const decorate = [frost, blossom, astral][id]
  decorate(kit,m,p)
  return e
}

// A phase change never redirects a committed swing. The first NEW windup
// below half health carries the signature. Stagger, death and parry still win.
export function stepLord(e, id, dt) {
  const k=e.regalia, m=e.model
  if (!k || e.hp<=0 || e.state==='dead') return false
  const enter=!e.awake && e.hp<=e.maxHp*.5
  if(enter) {
    e.awake=true
    e.name=LORDS[id].name+' · '+LORDS[id].title
  }
  if(e.state==='windup' && e.move===signatures[id]) e.lastRefrain=e.moveCycle-1
  if (!(dt>0)) return enter
  k.clock += dt
  k.power += ((e.awake?1:0)-k.power)*(1-Math.exp(-dt*3.4))
  const winding=e.state==='windup', striking=e.state==='strike'
  const t=k.clock, charge=winding ? smooth(e.age/e.windupDur) : striking ? 1-smooth((e.age-e.move.duration+.3)/.3):0
  const lane=(winding || striking) && e.move.lanes[e.nextLane]
  const gold=lane && untilHit(e,lane)<=GOLD_WINDOW
  k.light.color.setHex(gold?0xffdf76:LORDS[id].color).multiplyScalar(gold?1.55:.87+charge*.51+k.power*.24)
  // knightPose uses a fixed 45° echo turn for the original four-way cross.
  // Bell and fan bodies stay centered. The second star beat turns by 36°.
  if (striking && e.move.echo) {
    const a=e.age
    m.body.rotation.y=id===2 ? PI/5*smooth((a-.08)/.42)*(1-smooth((a-BEAT-.08)/.42)) : 0
    if(e.move===patterns[2][1]) m.body.rotation.y=PI*smooth((a-.07)/.61)*(1-smooth((a-BEAT-.05)/.25))
  }
  if(id===0){
    // Compensate for shoulder and waist when swinging the suspended bronze bell.
    const ring = winding ? 0 : striking ? Math.sin(Math.min(1,e.age/.32)*PI) : 0
    m.armL.rotation.x -= charge*.54
    k.relic.rotation.x = -m.torso.rotation.x-m.armL.rotation.x-m.elbowL.rotation.x+.14*Math.sin(t*3.8)-ring*.51
    k.relic.rotation.z = -.19+.12*Math.sin(t*3.15)
  }else if(id===1){
    for(let i=0;i<2;i++){
      const s=sides[i], w=k.wings[i]
      w.rotation.z = s*(-.38 + .21*k.power + charge*.29 + .048*Math.sin(t*2.41+i*.43))
      w.rotation.y = s*(.46-.32*charge+.079*Math.sin(t*1.72))
      w.scale.setScalar(.84+.145*k.power+.08*charge)
    }
  }else{
    k.relic.rotation.z += dt*(.19+.29*k.power+.63*charge)
    k.relic.rotation.x = -.19+.12*Math.sin(t*1.49)
    k.orbit.rotation.z -= dt*(.27+.53*k.power+.37*charge)
    k.orbit.rotation.y = .42*Math.sin(t*1.65)
    k.relic.scale.setScalar(.94+k.power*.16+charge*.08)
  }
  return enter
}

export { joint, inlay }
