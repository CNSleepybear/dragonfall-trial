import { getSoftDotTexture } from './vfx.js'
// Ornate gothic knight enemy models (brushed dark steel, gold filigree, stained visor slit,
// damask cape, winged greatsword and heater shield). Articulated hips/knees/waist/elbows/wrists.
import * as T from '../l-BkoRo2O1y41P.js'

function makeArmorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 512, 512)
  g.addColorStop(0, '#c8ccd8'); g.addColorStop(0.5, '#9aa2b6'); g.addColorStop(1, '#c2c7d6')
  x.fillStyle = g; x.fillRect(0, 0, 512, 512)
  // Fine brushed metal streaks
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 512, x0 = Math.random() * 512, l = 30 + Math.random() * 120
    x.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,45,60,0.08)'
    x.lineWidth = 1
    x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + l, y); x.stroke()
  }
  // Engraved filigree border scrollwork (subtle brighter channels)
  x.strokeStyle = 'rgba(255,250,235,0.35)'; x.lineWidth = 2
  for (const yy of [26, 486]) {
    x.beginPath(); x.moveTo(0, yy); x.lineTo(512, yy); x.stroke()
    for (let i = 0; i < 32; i++) {
      x.beginPath(); x.arc(i * 16 + 8, yy, 5, 0, Math.PI * 2); x.stroke()
    }
  }
  const tex = new T.a7(c); tex.colorSpace = T.S || tex.colorSpace
  tex.wrapS = tex.wrapT = 1000
  return tex
}

function makeCapeTexture(borderHex) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#c8c0d0'); g.addColorStop(1, '#7e758c')
  x.fillStyle = g; x.fillRect(0, 0, 256, 512)
  // Damask diamond lattice
  x.strokeStyle = 'rgba(40,30,50,0.28)'; x.lineWidth = 2
  for (let i = -512; i < 512; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 512, 512); x.stroke()
    x.beginPath(); x.moveTo(i + 512, 0); x.lineTo(i, 512); x.stroke()
  }
  // Gold hem bands
  x.fillStyle = borderHex
  x.fillRect(0, 472, 256, 10); x.fillRect(0, 492, 256, 5)
  for (let i = 0; i < 16; i++) {
    x.beginPath(); x.moveTo(i * 16 + 8, 452); x.lineTo(i * 16 + 14, 464); x.lineTo(i * 16 + 8, 470); x.lineTo(i * 16 + 2, 464); x.closePath(); x.fill()
  }
  const tex = new T.a7(c); tex.colorSpace = T.S || tex.colorSpace
  return tex
}

function makeShieldTexture(accentCss) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const x = c.getContext('2d')
  x.fillStyle = '#1a1e30'; x.fillRect(0, 0, 256, 256)
  // Radial rays
  x.strokeStyle = 'rgba(200,180,130,0.25)'; x.lineWidth = 3
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8
    x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 140, 128 + Math.sin(a) * 140); x.stroke()
  }
  x.strokeStyle = accentCss; x.lineWidth = 14
  x.beginPath(); x.arc(128, 128, 86, 0, Math.PI * 2); x.stroke()
  x.beginPath(); x.moveTo(128, 42); x.lineTo(128, 214); x.moveTo(42, 128); x.lineTo(214, 128); x.stroke()
  const tex = new T.a7(c); tex.colorSpace = T.S || tex.colorSpace
  return tex
}

export function createKnightModel(kind) {
  const isBoss = kind === 'boss'
  const isKnight = kind === 'knight' || isBoss
  const scale = isBoss ? 1.28 : isKnight ? 1.05 : 0.92

  const tint = isBoss ? 0xb4a0e6 : isKnight ? 0xb8c4e4 : 0x9aa8cc
  const glowHex = isBoss ? 0xd47aff : isKnight ? 0xff5d7a : 0xff6b52
  const capeBase = isBoss ? 0x4b1848 : isKnight ? 0x3b1d2e : 0x23283c
  const borderCss = isBoss ? '#d7a7ff' : '#d9b36c'

  const armorTex = makeArmorTexture()
  const armor = new T.M({ map: armorTex, color: tint, roughness: 0.36, metalness: 0.78 })
  const darkArmor = new T.M({ map: armorTex, color: 0x67739a, roughness: 0.48, metalness: 0.65 })
  const gold = new T.M({ color: isBoss ? 0xb392e8 : 0xc8a25c, roughness: 0.32, metalness: 0.86 })
  const capeTex = makeCapeTexture(borderCss)
  const capeMat = new T.M({ map: capeTex, color: capeBase, roughness: 0.86, metalness: 0.08, side: 2 })
  const glow = new T.M({ color: glowHex, emissive: glowHex, emissiveIntensity: 2.6, roughness: 0.25 })
  const bladeMat = new T.M({ color: 0xe3eaf8, roughness: 0.22, metalness: 0.92 })
  const leather = new T.M({ color: 0x261c26, roughness: 0.78, metalness: 0.15 })

  const root = new T.G()
  const body = new T.G(); root.add(body)
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => {
    const o = new T.c(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o
  }

  // Legs with hip -> knee articulation
  const mkLeg = (sx) => {
    const hip = new T.G(); hip.position.set(sx * 0.15, 0.92, 0); body.add(hip)
    add(hip, new T.k(0.085, 0.105, 0.42, 10), armor, 0, -0.21, 0)
    // Tasset armor plate overlapping top of thigh
    add(hip, new T.k(0.115, 0.125, 0.16, 8, 1, true), darkArmor, 0, -0.1, 0.01)
    const knee = new T.G(); knee.position.set(0, -0.43, 0); hip.add(knee)
    add(knee, new T.ab(0.088, 10, 8), darkArmor, 0, 0, 0.015)
    const shin = add(knee, new T.k(0.056, 0.078, 0.40, 10), armor, 0, -0.22, 0)
    // Gold shin ridge line
    add(knee, new T.t(0.012, 0.3, 0.012), gold, 0, -0.22, 0.068)
    // Sabaton foot with pointed toe
    const foot = add(knee, new T.t(0.13, 0.09, 0.24), darkArmor, 0, -0.43, 0.05)
    const toe = add(knee, new T.u(0.065, 0.1, 4), armor, 0, -0.445, 0.19)
    toe.rotation.x = Math.PI / 2
    return { hip, knee }
  }
  const L = mkLeg(1), R = mkLeg(-1)

  // Pelvis skirt / fauld & torso pivot at waist
  const torso = new T.G(); torso.position.set(0, 0.92, 0); body.add(torso)
  const fauld = add(torso, new T.k(0.27, 0.20, 0.26, 12, 1, true), darkArmor, 0, -0.02, 0)
  fauld.scale.z = 0.82
  const belt = add(torso, new T.k(0.215, 0.215, 0.05, 12), gold, 0, 0.1, 0)
  belt.scale.z = 0.78
  // Breastplate tapered cuirass + gorget
  const cuirass = add(torso, new T.k(0.29, 0.20, 0.50, 12), armor, 0, 0.34, 0)
  cuirass.scale.z = 0.74
  add(torso, new T.k(0.19, 0.15, 0.12, 10), darkArmor, 0, 0.61, 0) // neck gorget
  // Gold breastplate center filigree V & small recessed core gem in ornate bezel
  const emblemRing = add(torso, new T.aa(0.075, 0.011, 8, 24), gold, 0, 0.42, 0.205)
  emblemRing.scale.y = 1.25
  add(torso, new T.a8(0.028, 0), glow, 0, 0.42, 0.215)
  // Collar trim
  const collar = add(torso, new T.aa(0.19, 0.014, 8, 20), gold, 0, 0.58, 0)
  collar.rotation.x = Math.PI / 2; collar.scale.set(1, 0.78, 1)

  // Back cape (curved open cone section hanging behind) + side drapery
  const capePivot = new T.G(); capePivot.position.set(0, 0.58, -0.15); torso.add(capePivot)
  const capeGeo = new T.k(0.24, 0.52, 1.18, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9)
  const capeMesh = add(capePivot, capeGeo, capeMat, 0, -0.58, -0.04)
  capeMesh.rotation.y = Math.PI * 0.5 // align open cone seam to back (-Z)
  capeMesh.scale.z = 0.7
  // Two front tabard strips with gold hem
  for (const sx of [-0.08, 0.08]) {
    const tab = add(torso, new T.t(0.11, 0.5, 0.016), capeMat, sx, -0.22, 0.165)
    tab.rotation.x = 0.08
  }

  // Pauldrons: layered curved lames + gold trim + finial spike
  const mkPauldron = (sx) => {
    const g = new T.G(); g.position.set(sx * 0.31, 0.54, 0); torso.add(g)
    for (let i = 0; i < 3; i++) {
      const s = add(g, new T.ab(0.14 - i * 0.012, 12, 8), i === 0 ? armor : darkArmor, sx * (i * 0.035), -i * 0.055, 0)
      s.scale.set(1.15, 0.72, 1.12)
    }
    const rim = add(g, new T.aa(0.13, 0.01, 6, 18), gold, 0, -0.02, 0)
    rim.rotation.x = Math.PI / 2
    if (isKnight) {
      const spk = add(g, new T.u(0.028, 0.15, 6), gold, sx * 0.09, 0.11, 0)
      spk.rotation.z = -sx * 0.35
    }
    return g
  }
  mkPauldron(1); mkPauldron(-1)

  // Helmet (sallet with bevor snout, narrow glowing visor slit, crest & neck lames)
  const head = new T.G(); head.position.set(0, 0.68, 0); torso.add(head)
  const skull = add(head, new T.ab(0.155, 14, 10), armor, 0, 0.1, 0)
  skull.scale.set(0.95, 1.12, 1.06)
  const snout = add(head, new T.u(0.125, 0.18, 6), darkArmor, 0, 0.07, 0.12)
  snout.rotation.x = Math.PI / 2
  // Narrow glowing eye slit (thin menacing line, NOT a blocky rectangle)
  add(head, new T.t(0.21, 0.018, 0.02), glow, 0, 0.135, 0.148)
  const brow = add(head, new T.t(0.23, 0.018, 0.03), gold, 0, 0.155, 0.145)
  brow.rotation.x = -0.2
  // Neck lames (stacked plates behind neck)
  for (let i = 0; i < 3; i++) {
    const lame = add(head, new T.k(0.15 - i * 0.01, 0.155 - i * 0.01, 0.035, 10, 1, true, 0, Math.PI), darkArmor, 0, 0.01 - i * 0.03, -0.01)
    lame.rotation.y = Math.PI
  }
  // Central crest fin or boss crown horns
  const crest = add(head, new T.t(0.022, 0.14, 0.26), gold, 0, 0.26, -0.01)
  crest.rotation.x = -0.2
  if (isBoss || isKnight) {
    for (const sx of [-1, 1]) {
      const horn = add(head, new T.u(0.028, isBoss ? 0.42 : 0.28, 6), gold, sx * 0.15, 0.22, -0.02)
      horn.rotation.z = -sx * (isBoss ? 0.55 : 0.45)
      horn.rotation.x = -0.2
    }
  }

  // Arms with shoulder -> elbow -> wrist articulation
  const mkArm = (sx) => {
    const sh = new T.G(); sh.position.set(sx * 0.34, 0.50, 0); torso.add(sh)
    add(sh, new T.k(0.07, 0.085, 0.26, 10), armor, 0, -0.13, 0)
    const el = new T.G(); el.position.set(0, -0.27, 0); sh.add(el)
    add(el, new T.ab(0.068, 10, 8), darkArmor, 0, 0, 0)
    add(el, new T.k(0.052, 0.072, 0.23, 10), armor, 0, -0.12, 0)
    add(el, new T.k(0.07, 0.056, 0.06, 10), gold, 0, -0.23, 0) // gauntlet cuff
    const wrist = new T.G(); wrist.position.set(0, -0.27, 0); el.add(wrist)
    return { sh, el, wrist }
  }
  const armL = mkArm(1), armR = mkArm(-1)

  // Greatsword in right wrist (blade extends along -Y from guard, angled forward via sword.rotation)
  const sword = new T.G(); sword.position.set(0, 0, 0.02); armR.wrist.add(sword)
  const swLen = isBoss ? 1.42 : isKnight ? 1.18 : 0.96
  // Blade with fuller: flat tapered diamond cross-section approximated by 4-sided cylinder
  const bladeGeo = new T.k(0.075, 0.008, swLen, 4)
  const blade = add(sword, bladeGeo, bladeMat, 0, -swLen / 2 - 0.07, 0)
  blade.rotation.y = Math.PI / 4
  blade.scale.set(1.4, 1, 0.45)
  // Glowing rune line along fuller (thin strip)
  const rune = add(sword, new T.t(0.012, swLen * 0.72, 0.006), glow, 0, -swLen * 0.42, 0.026)
  // Winged crossguard
  for (const sx of [-1, 1]) {
    const wing = add(sword, new T.t(0.16, 0.03, 0.035), gold, sx * 0.1, -0.06, 0)
    wing.rotation.z = sx * 0.28
  }
  add(sword, new T.k(0.024, 0.026, 0.2, 8), leather, 0, 0.04, 0)
  add(sword, new T.a8(0.04, 0), gold, 0, 0.15, 0)
  add(sword, new T.a8(0.022, 0), glow, 0, 0.15, 0.02)
  sword.rotation.x = -0.55 // natural forward-down carry when arm hangs relaxed

  // Heater shield on left forearm for knights/boss; spiked gauntlet for shades
  let shield = null
  if (isKnight) {
    shield = new T.G(); shield.position.set(0.06, -0.12, 0.08); armL.el.add(shield)
    const tex = makeShieldTexture(borderCss)
    const faceMat = new T.M({ map: tex, roughness: 0.4, metalness: 0.6 })
    const bodySh = add(shield, new T.k(0.24, 0.19, 0.025, 6), faceMat, 0, -0.05, 0)
    bodySh.scale.set(1, 1, 1.25); bodySh.rotation.x = Math.PI / 2
    const rimSh = add(shield, new T.k(0.255, 0.255, 0.018, 6), gold, 0, -0.05, -0.008)
    rimSh.scale.set(1, 1, 1.25); rimSh.rotation.x = Math.PI / 2
    shield.rotation.y = -0.15
  } else {
    add(armL.wrist, new T.u(0.04, 0.12, 5), gold, 0, -0.05, 0.03).rotation.x = 1.4
  }

  // Soft ground contact shadow disc
  const shadow = new T.c(new T.n(1.75, 1.27), new T.g({
    color: 0x05070f, map: getSoftDotTexture(), transparent: true, opacity: 0.7, depthWrite: false
  }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012
  root.add(shadow)

  root.scale.setScalar(scale)
  return {
    group: root, body, torso, head, capePivot,
    legL: L.hip, legR: R.hip, kneeL: L.knee, kneeR: R.knee,
    armL: armL.sh, armR: armR.sh, elbowL: armL.el, elbowR: armR.el,
    sword, shadow, glowMat: glow,
    height: 2.2 * scale, radius: isBoss ? 0.85 : isKnight ? 0.68 : 0.54,
    dispose() {
      const materials = new Set()
      root.traverse(o => {
        o.geometry?.dispose()
        if (o.material) materials.add(o.material)
      })
      const maps = new Set()
      for (const m of materials) {
        if (m.map && m !== shadow.material) maps.add(m.map)
        m.dispose()
      }
      for (const texture of maps) texture.dispose()
    }
  }
}
