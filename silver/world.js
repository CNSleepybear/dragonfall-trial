import { createKnightModel } from './knight.js'
import { getSoftDotTexture } from './vfx.js'
// Silver Sanctum arena world + procedural Shadow Puppet / Silver Warden enemy models.
import * as T from '../l-BkoRo2O1y41P.js'
import { ARENA_INFO } from './roster.js'

// Batch repeated static architecture. Never capture a moving lamp, a light or a prop animation.
function batchMasonry(root) {
  const groups = new Map()
  root.updateMatrixWorld(true)
  root.traverse(o => {
    if (!o.isMesh || !o.visible || o.material.transparent || !o.geometry.parameters) return
    const key = JSON.stringify([o.geometry.type, o.geometry.parameters, o.material.uuid, o.castShadow, o.receiveShadow])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(o)
  })
  for (const group of groups.values()) {
    if (group.length < 3) continue
    const first = group[0]
    const batch = new T.h(first.geometry, first.material, group.length)
    batch.castShadow = first.castShadow
    batch.receiveShadow = first.receiveShadow
    group.forEach((o,i) => {
      batch.setMatrixAt(i, o.matrixWorld)
      o.removeFromParent()
      if (o.geometry !== first.geometry) o.geometry.dispose()
    })
    batch.computeBoundingSphere()
    root.add(batch)
  }
}

function makeFloorTexture(glass) {
  const S = 2048
  const c = document.createElement('canvas'); c.width = c.height = S
  const x = c.getContext('2d')
  x.fillStyle = '#1d253d'; x.fillRect(0, 0, S, S)

  // Diagonal black/slate & ivory-slate marble tiles clipped to circular medallion
  x.save()
  x.translate(S / 2, S / 2); x.rotate(Math.PI / 4)
  let seed = 72
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const tile = 96
  for (let gx = -tile*11; gx < tile*11; gx += tile) {
    for (let gy = -tile*11; gy < tile*11; gy += tile) {
      const even = (((gx / tile) | 0) + ((gy / tile) | 0)) % 2 === 0
      x.fillStyle = even ? '#344664' : '#263553'
      x.fillRect(gx, gy, tile - 3, tile - 3)
      x.fillStyle = 'rgba(6,12,30,' + (0.02 + rand()*0.14) + ')'
      x.fillRect(gx, gy, tile - 3, tile - 3)
      x.strokeStyle = 'rgba(174,203,233,0.14)'
      x.lineWidth = 1
      x.strokeRect(gx + 2, gy + 2, tile - 7, tile - 7)
      x.save()
      x.beginPath(); x.rect(gx, gy, tile - 3, tile - 3); x.clip()
      // Marble veins
      x.strokeStyle = even ? 'rgba(235,240,255,0.075)' : 'rgba(120,145,205,0.08)'
      x.lineWidth = 2
      for (let v = 0; v < 3; v++) {
        x.beginPath()
        const vx = gx + rand() * tile, vy = gy + rand() * tile
        x.moveTo(vx, vy)
        x.bezierCurveTo(vx + 30, vy - 25, vx + 50, vy + 35, vx + 90, vy + 10)
        x.stroke()
      }
      x.restore()
    }
  }
  x.restore()

  // Outer dark stone border ring overlay
  x.save(); x.translate(S / 2, S / 2)
  x.fillStyle = '#1b233a'
  x.beginPath(); x.arc(0, 0, S * 0.5, 0, Math.PI * 2); x.arc(0, 0, S * 0.455, 0, Math.PI * 2, true); x.fill()
  x.restore()

  // Baked stained-glass spill, edge occlusion, and thin bronze joints. The center stays quiet
  // for enemy tells. Floor UVs span [-25.6,25.6] on both axes, +Z points down the canvas.
  x.save(); x.translate(S/2,S/2)
  const shade = x.createRadialGradient(0,0,260,0,0,S/2)
  shade.addColorStop(0, 'rgba(0,4,18,0)')
  shade.addColorStop(0.7, 'rgba(3,7,22,0.12)')
  shade.addColorStop(1, 'rgba(0,3,14,0.75)')
  x.fillStyle = shade; x.fillRect(-S/2,-S/2,S,S)
  for (let i=0; i<12; i++) {
    x.save(); x.rotate(-Math.PI/6 * (i+0.5))
    x.globalCompositeOperation = 'screen'
    x.translate(0, 558)
    x.scale(0.64, 1)
    const spill = x.createRadialGradient(0,0,6,0,0,365)
    spill.addColorStop(0,'rgba(111,150,255,0.30)')
    spill.addColorStop(1,'rgba(38,66,136,0)')
    x.fillStyle = spill; x.fillRect(-365,-365,730,730)
    x.globalAlpha = 0.29
    x.filter = 'blur(5px)'
    x.drawImage(glass[i % glass.length].image,-194,-318,388,682)
    x.restore()
  }
  for (const L of ARENA_INFO.lamps) {
    const lx = L.x * S/51.2, lz = L.z * S/51.2
    const ao = x.createRadialGradient(lx,lz,38,lx,lz,116)
    ao.addColorStop(0,'rgba(2,5,15,0.9)'); ao.addColorStop(1,'rgba(2,5,15,0)')
    x.fillStyle = ao; x.fillRect(lx-116,lz-116,232,232)
  }
  x.restore()

  // Gold & silver inlay compass rings and filigree
  x.save(); x.translate(S / 2, S / 2)
  for (const [r, col, w] of [
    [0.982, '#e2c27e', 9], [0.955, 'rgba(226,194,126,0.6)', 3], [0.46, '#ba9963', 4], [0.445, 'rgba(226,194,126,0.5)', 3],
    [0.30, 'rgba(240,210,140,0.7)', 4], [0.11, 'rgba(240,210,140,0.55)', 3]
  ]) {
    x.strokeStyle = col; x.lineWidth = w
    x.beginPath(); x.arc(0, 0, S * 0.5 * r, 0, Math.PI * 2); x.stroke()
  }
  // Zodiac-like radial ticks and gold nodes
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    x.strokeStyle = i % 4 === 0 ? 'rgba(240,210,140,0.85)' : 'rgba(226,194,126,0.4)'
    x.lineWidth = i % 4 === 0 ? 5 : 2
    x.beginPath()
    x.moveTo(Math.cos(a) * S * 0.225, Math.sin(a) * S * 0.225)
    x.lineTo(Math.cos(a) * S * 0.228 + Math.cos(a) * 40, Math.sin(a) * S * 0.228 + Math.sin(a) * 40)
    x.stroke()
    x.beginPath()
    x.moveTo(Math.cos(a) * S * 0.46, Math.sin(a) * S * 0.46)
    x.lineTo(Math.cos(a) * S * 0.475, Math.sin(a) * S * 0.475)
    x.stroke()
    if (i % 2 === 0) {
      x.fillStyle = 'rgba(245,220,155,0.85)'
      x.beginPath(); x.arc(Math.cos(a) * S * 0.43, Math.sin(a) * S * 0.43, 6, 0, Math.PI * 2); x.fill()
    }
  }
  // 12-point star medallion
  x.fillStyle = 'rgba(226,194,126,0.11)'; x.strokeStyle = 'rgba(245,218,152,0.75)'; x.lineWidth = 2
  x.beginPath()
  for (let i = 0; i < 24; i++) {
    const r = (i % 2 === 0 ? 0.105 : 0.048) * S
    const a = i * Math.PI / 12
    if (i === 0) x.moveTo(Math.cos(a) * r, Math.sin(a) * r); else x.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  x.closePath(); x.fill(); x.stroke()
  x.restore()

  const tex = new T.a7(c)
  tex.colorSpace = T.S || tex.colorSpace
  tex.anisotropy = 8
  return tex
}

// Stained-glass lancet window texture with transparent outside arch and stone tracery border
function makeStainedGlassTexture(seed = 0) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512
  const x = c.getContext('2d')
  x.clearRect(0, 0, 256, 512)
  const archPath = () => {
    x.beginPath()
    x.moveTo(22, 492)
    x.lineTo(22, 170)
    x.quadraticCurveTo(24, 66, 128, 22)
    x.quadraticCurveTo(232, 66, 234, 170)
    x.lineTo(234, 492)
    x.closePath()
  }
  // Stone frame outer
  archPath(); x.fillStyle = '#4b5678'; x.fill()
  x.save(); archPath(); x.clip()
  // Inner arch border gold/stone
  x.beginPath(); x.moveTo(34, 488); x.lineTo(34, 172); x.quadraticCurveTo(36, 76, 128, 36)
  x.quadraticCurveTo(220, 76, 222, 172); x.lineTo(222, 488); x.closePath()
  x.fillStyle = '#c6a367'; x.fill()
  // Glass interior
  x.beginPath(); x.moveTo(40, 486); x.lineTo(40, 174); x.quadraticCurveTo(42, 82, 128, 46)
  x.quadraticCurveTo(214, 82, 216, 174); x.lineTo(216, 486); x.closePath()
  const palette = [
    ['#1b2950','#496cab','#293c77','#be9365','#5d85bb','#aec9ed'],
    ['#302854','#604e87','#283a6a','#c89565','#8e6892','#ffe2bc'],
    ['#1c2950','#375374','#355b8e','#a98753','#4d74a3','#afcfe5']
  ][seed % 3]
  x.save(); x.clip()
  x.fillStyle = '#14213e'; x.fillRect(0, 0, 256, 512)
  // Jewel-tone diamond glass panes with lead lines
  for (let gy = -40; gy < 540; gy += 21) {
    for (let gx = -40 + (gy % 2 === 0 ? 0 : 21); gx < 300; gx += 42) {
      const idx = Math.abs(Math.round(271 * Math.sin(gx*7 + gy*13 + seed*31))) % (gy < 215 ? 6 : 5)
      x.fillStyle = palette[idx]
      x.beginPath(); x.moveTo(gx + 21, gy); x.lineTo(gx + 42, gy + 21); x.lineTo(gx + 21, gy + 42); x.lineTo(gx, gy + 21); x.closePath()
      x.fill()
      x.strokeStyle = 'rgba(18,16,34,0.85)'; x.lineWidth = 3; x.stroke()
      x.fillStyle = 'rgba(255,255,255,0.12)'
      x.beginPath(); x.moveTo(gx + 21, gy + 4); x.lineTo(gx + 30, gy + 15); x.lineTo(gx + 14, gy + 15); x.closePath(); x.fill()
    }
  }
  for (let i = -1; i<=1; i++) {
    x.beginPath()
    x.moveTo(104+i*56,490)
    x.lineTo(104+i*56,288)
    x.quadraticCurveTo(104+i*56,252,128+i*56,225)
    x.quadraticCurveTo(152+i*56,252,152+i*56,288)
    x.lineTo(152+i*56,490)
    x.strokeStyle = '#171e35'; x.lineWidth=11; x.stroke()
    x.strokeStyle = '#ac8758'; x.lineWidth=3; x.stroke()
    x.fillStyle = '#f6db98'
    x.beginPath()
    x.moveTo(128+i*56,272); x.lineTo(134+i*56,348)
    x.lineTo(128+i*56,412); x.lineTo(122+i*56,348)
    x.closePath(); x.fill()
  }
  // Rose medallion near top of window
  x.fillStyle = '#1b1730'; x.beginPath(); x.arc(128, 150, 58, 0, Math.PI * 2); x.fill()
  for (let p = 0; p < 10; p++) {
    const a = p * Math.PI / 5
    x.fillStyle = palette[(p + seed) % palette.length]
    x.beginPath(); x.ellipse(128 + Math.cos(a) * 30, 150 + Math.sin(a) * 30, 14, 22, a, 0, Math.PI * 2); x.fill()
    x.strokeStyle = '#19152c'; x.lineWidth = 3; x.stroke()
  }
  x.fillStyle = '#ffd76b'; x.beginPath(); x.arc(128, 150, 16, 0, Math.PI * 2); x.fill()
  // Vertical mullion stone bar below rose
  const dusk = x.createLinearGradient(0,110,0,492)
  dusk.addColorStop(0,'rgba(24,36,78,0)'); dusk.addColorStop(1,'rgba(9,14,35,0.56)')
  x.fillStyle = dusk; x.fillRect(0,0,256,512)
  x.restore()
  x.restore()
  const tex = new T.a7(c); tex.colorSpace = T.S || tex.colorSpace
  tex.anisotropy = 8
  return tex
}

function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const x = c.getContext('2d')
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 62)
  g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.25, 'rgba(255,210,130,0.45)')
  g.addColorStop(0.6, 'rgba(255,170,80,0.12)'); g.addColorStop(1, 'rgba(255,150,60,0)')
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  return new T.a7(c)
}

function makeSkyDome() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#070b1a')
  g.addColorStop(0.38, '#131c38')
  g.addColorStop(0.52, '#2d325c')
  g.addColorStop(0.62, '#4b426e')
  g.addColorStop(1, '#191c33')
  x.fillStyle = g; x.fillRect(0, 0, 64, 512)
  // stars
  for (let i = 0; i < 160; i++) {
    const sx = Math.random() * 64, sy = Math.random() * 235
    x.fillStyle = `rgba(230,238,255,${0.25 + Math.random() * 0.6})`
    x.fillRect(sx, sy, 1, 1)
  }
  const tex = new T.a7(c); tex.colorSpace = T.S || tex.colorSpace
  const sky = new T.c(new T.ab(170, 32, 24), new T.g({ map: tex, side: 1, depthWrite: false, fog: false }))
  sky.position.y = 10
  return sky
}

export function buildSanctum(scene) {
  const root = new T.G()
  root.name = 'silver-sanctum'
  scene.add(root)
  scene.background = new T.C(0x11182e)
  scene.fog = new T.a5(0x1d2646, 0.0115)

  root.add(makeSkyDome())

  // Lights
  const hemi = new T.ah(0xcfe0ff, 0x352a4e, 1.1)
  scene.add(hemi)
  const key = new T.ac(0xfff0dd, 2.3)
  key.position.set(-14, 26, 16)
  key.castShadow = true
  key.shadow.mapSize.width = 2048; key.shadow.mapSize.height = 2048
  key.shadow.camera.near = 2; key.shadow.camera.far = 75
  key.shadow.camera.left = -20; key.shadow.camera.right = 20
  key.shadow.camera.top = 20; key.shadow.camera.bottom = -20
  key.shadow.bias = -0.0006
  scene.add(key)
  scene.add(key.target)
  const fill = new T.ac(0xb9cfff, 0.95)
  fill.position.set(18, 14, -12)
  scene.add(fill)
  const rim = new T.ac(0xe6d4ff, 1.15)
  rim.position.set(0, 18, -26)
  scene.add(rim)

  // Arena floor & outer plaza
  const glass = [0,1,2].map(makeStainedGlassTexture)
  const floorMat = new T.M({ map: makeFloorTexture(glass), roughness: 0.43, metalness: 0.19 })
  const floor = new T.c(new T.q(25.6, 128), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0
  floor.receiveShadow = true
  root.add(floor)

  const outerMat = new T.M({ color: 0x182036, roughness: 0.88, metalness: 0.08 })
  const plaza = new T.c(new T.q(150, 96), outerMat)
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = -0.04
  plaza.receiveShadow = true
  root.add(plaza)

  // Rim brass curb ring
  const curb = new T.c(new T.t(2, 0.35, 0.55), new T.M({ color: 0x9c8352, roughness: 0.45, metalness: 0.65 }))
  curb.visible = false
  const curbRing = new T.c(new T.aa(25.5, 0.14, 10, 128), new T.M({ color: 0xc9ab72, roughness: 0.4, metalness: 0.7 }))
  curbRing.rotation.x = Math.PI / 2
  curbRing.position.y = 0.06
  root.add(curbRing)

  // 12 gothic columns with arches & finials
  const stoneMat = new T.M({ color: 0x39486a, roughness: 0.78, metalness: 0.12 })
  const stoneDark = new T.M({ color: 0x202a48, roughness: 0.82, metalness: 0.1 })
  const goldMat = new T.M({ color: 0xc8a86a, roughness: 0.38, metalness: 0.72 })
  const lanternGlow = new T.g({ color: 0xffe2b8 })
  const roseMatA = new T.M({ color: 0xf5eef8, roughness: 0.7 })
  const roseMatB = new T.M({ color: 0xb82a4a, roughness: 0.7 })
  const leafMat = new T.M({ color: 0x2d5c47, roughness: 0.85 })
  const R = 24.6
  const colN = 12
  const columns = []
  for (let i = 0; i < colN; i++) {
    const a = i * Math.PI * 2 / colN
    const g = new T.G()
    const colX = Math.sin(a) * R, colZ = Math.cos(a) * R
    columns.push({ x: colX, z: colZ, r: 1.25 })
    g.position.set(colX, 0, colZ)
    g.rotation.y = a
    const addBox = (w, h, d, y, m = stoneMat) => {
      const o = new T.c(new T.t(w, h, d), m); o.position.y = y; o.castShadow = true; o.receiveShadow = true; g.add(o); return o
    }
    addBox(1.7, 0.5, 1.7, 0.25, stoneDark)
    addBox(1.35, 0.35, 1.35, 0.65, stoneMat)
    const shaft = new T.c(new T.k(0.52, 0.64, 8.2, 12), stoneMat)
    shaft.position.y = 4.8; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft)
    // Gilded collar rings
    for (const cy of [1.15, 8.7]) {
      const col = new T.c(new T.aa(0.62, 0.05, 8, 20), goldMat)
      col.rotation.x = Math.PI / 2; col.position.y = cy; g.add(col)
    }
    addBox(1.55, 0.45, 1.55, 9.1, stoneDark)
    // Spire roof
    const spire = new T.c(new T.u(0.95, 3.4, 8), stoneDark)
    spire.position.y = 11.0; spire.castShadow = true; g.add(spire)
    const tip = new T.c(new T.a8(0.22, 0), goldMat)
    tip.position.y = 12.9; g.add(tip)

    // Hanging lantern facing arena center
    const chain = new T.c(new T.k(0.025, 0.025, 1.8, 6), goldMat)
    chain.position.set(0, 8.0, -1.4); g.add(chain)
    const lampBody = new T.c(new T.a8(0.34, 0), lanternGlow)
    lampBody.position.set(0, 6.9, -1.4); lampBody.scale.y = 1.35; g.add(lampBody)
    root.add(g)

    // Arch between column i and i+1
    const midA = (i + 0.5) * Math.PI * 2 / colN
    const archR = R / Math.cos(Math.PI / colN)
    const arch = new T.c(new T.aa(3.1, 0.22, 8, 24, Math.PI), stoneDark)
    // Place arch tangent between columns at height ~8.4
    const chord = 2 * R * Math.sin(Math.PI / colN)
    const archGroup = new T.G()
    archGroup.position.set(Math.sin(midA) * (archR * Math.cos(Math.PI / colN)), 8.4, Math.cos(midA) * (archR * Math.cos(Math.PI / colN)))
    archGroup.rotation.y = midA
    const archTorus = new T.c(new T.aa(chord * 0.48, 0.24, 8, 24, Math.PI), stoneDark)
    archTorus.castShadow = true
    archGroup.add(archTorus)
    arch.visible = false
    root.add(archGroup)
  }

  // Gothic stained-glass lancet window bays between columns (glowing jewel-toned glass)
  const glassMats = []
  for (let v = 0; v < glass.length; v++) {
    glassMats.push(new T.M({
      map: glass[v], emissiveMap: glass[v],
      emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.45, metalness: 0.05,
      alphaTest: 0.5, side: 2
    }))
  }
  const glassGroup = new T.G(); root.add(glassGroup)
  const winR = 26.6
  for (let i = 0; i < colN; i++) {
    const midA = (i + 0.5) * Math.PI * 2 / colN
    const wx = Math.sin(midA) * winR, wz = Math.cos(midA) * winR
    const wgroup = new T.G()
    wgroup.position.set(wx, 0, wz)
    wgroup.rotation.y = midA
    // Tall pointed window plane facing arena center
    const wp = new T.c(new T.n(4.6, 9.6), glassMats[i % glassMats.length])
    wp.position.set(0, 6.4, 0.35)
    wgroup.add(wp)
    // Stone backing wall slab behind window (dark basalt so arch cutout reads cleanly)
    const wallSlab = new T.c(new T.t(6.2, 13.5, 0.35), stoneDark)
    wallSlab.position.set(0, 6.4, 0.85)
    wallSlab.castShadow = false; wallSlab.receiveShadow = true
    wgroup.add(wallSlab)
    // Clustered side colonnettes framing each window bay
    for (const sx of [-2.95, 2.95]) {
      const pcol = new T.c(new T.k(0.2, 0.24, 11.5, 8), stoneMat)
      pcol.position.set(sx, 5.75, -0.2); wgroup.add(pcol)
    }
    // Recessed lower plinth and narrow gilded moulding break up the basalt slab.
    for (const [h, y, mat] of [[0.52,0.26,stoneMat],[0.12,0.59,goldMat],[0.26,1.66,stoneMat],[0.075,1.83,goldMat]]) {
      const moulding = new T.c(new T.t(6.5, h, 0.75),mat)
      moulding.position.set(0, y, 0.26)
      wgroup.add(moulding)
    }
    root.add(wgroup)

    // Small 4-side colonnettes around each main column base
    const aCol = i * Math.PI * 2 / colN
    for (let k = 0; k < 4; k++) {
      const ang = aCol + k * Math.PI / 2 + Math.PI / 4
      const off = 0.68
      const mini = new T.c(new T.k(0.12, 0.14, 7.4, 8), stoneDark)
      mini.position.set(Math.sin(aCol) * R + Math.sin(ang) * off, 4.4, Math.cos(aCol) * R + Math.cos(ang) * off)
      root.add(mini)
    }
    // Urn with ivory/crimson roses at column bases (inside curb at r=23.6)
    const urnG = new T.G()
    urnG.position.set(Math.sin(aCol) * 23.4, 0, Math.cos(aCol) * 23.4)
    const pot = new T.c(new T.k(0.32, 0.22, 0.55, 8), stoneMat); pot.position.y = 0.28; urnG.add(pot)
    const rimPot = new T.c(new T.k(0.37, 0.33, 0.08, 8), goldMat); rimPot.position.y = 0.56; urnG.add(rimPot)
    for (let r = 0; r < 9; r++) {
      const ra = r * 2.4, rr = 0.12 + (r % 3) * 0.08
      const bloom = new T.c(new T.a8(0.11, 1), r % 3 === 0 ? roseMatB : roseMatA)
      bloom.position.set(Math.cos(ra) * rr, 0.72 + (r % 2) * 0.08, Math.sin(ra) * rr)
      urnG.add(bloom)
      const lf = new T.c(new T.ab(0.13, 6, 4), leafMat)
      lf.scale.y = 0.5; lf.position.set(Math.cos(ra) * (rr + 0.05), 0.62, Math.sin(ra) * (rr + 0.05)); urnG.add(lf)
    }
    root.add(urnG)

  }

  batchMasonry(root)
  const glow = makeGlowTexture()
  const beamTexture = document.createElement('canvas')
  beamTexture.width = 256; beamTexture.height = 512
  const bx = beamTexture.getContext('2d')
  const fade = bx.createLinearGradient(0,0,0,512)
  fade.addColorStop(0,'rgba(220,234,255,0)'); fade.addColorStop(0.16,'rgba(220,234,255,.9)')
  fade.addColorStop(0.7,'rgba(180,195,255,.38)'); fade.addColorStop(1,'rgba(170,195,255,0)')
  bx.fillStyle = fade; bx.fillRect(0,0,256,512)
  bx.globalCompositeOperation = 'destination-in'
  const edge = bx.createLinearGradient(0,0,256,0)
  for (let x=0; x<=32; x++) {
    const opacity = Math.sin(Math.PI*x/32)**2 * (0.8 + 0.2*Math.sin(x*4))
    edge.addColorStop(x/32, 'rgba(255,255,255,' + opacity + ')')
  }
  bx.fillStyle = edge; bx.fillRect(0,0,256,512)
  const beamMat = new T.g({ map: new T.a7(beamTexture), color: 0x9fbfff, transparent: true, opacity: 0.17,
    depthWrite: false, side: 2, blending: 2 })
  for (let i=0; i<12; i++) {
    const a = i*Math.PI/6
    const halo = new T.l(new T.m({ map: glow, transparent: true, opacity: 0.68, depthWrite: false, blending: 2 }))
    halo.position.set(Math.sin(a)*23.1,6.9,Math.cos(a)*23.1)
    halo.scale.setScalar(4.5); root.add(halo)
    const tilt = new T.G()
    tilt.position.set(Math.sin(a+Math.PI/12)*19,4.5,Math.cos(a+Math.PI/12)*19)
    tilt.rotation.y = a + Math.PI/12
    const beam = new T.c(new T.n(5.7, 18),beamMat)
    beam.rotation.x = Math.PI/3
    tilt.add(beam)
    root.add(tilt)
  }

  // Three grand hanging chandeliers with candles & warm point lights
  const chandeliers = []
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 6
    const ch = new T.G()
    ch.position.set(Math.sin(a) * 11.5, 6.8, Math.cos(a) * 11.5)
    const hoop = new T.c(new T.aa(1.45, 0.06, 8, 40), goldMat); hoop.rotation.x = Math.PI / 2; ch.add(hoop)
    const hoop2 = new T.c(new T.aa(0.85, 0.04, 8, 32), goldMat); hoop2.rotation.x = Math.PI / 2; hoop2.position.y = 0.45; ch.add(hoop2)
    // Hanging chains up to ceiling
    for (let k = 0; k < 3; k++) {
      const ca = k * Math.PI * 2 / 3
      const chain = new T.c(new T.k(0.018, 0.018, 7.5, 5), goldMat)
      chain.position.set(Math.cos(ca) * 0.5, 3.8, Math.sin(ca) * 0.5)
      chain.rotation.z = Math.cos(ca) * 0.09; chain.rotation.x = -Math.sin(ca) * 0.09
      ch.add(chain)
    }
    const candleMat = new T.M({ color: 0xf6efe0, roughness: 0.6 })
    const flameMat = new T.g({ color: 0xffd27a })
    for (let k = 0; k < 12; k++) {
      const ca = k * Math.PI / 6
      const cd = new T.c(new T.k(0.035, 0.04, 0.24, 6), candleMat)
      cd.position.set(Math.cos(ca) * 1.45, 0.15, Math.sin(ca) * 1.45); ch.add(cd)
      const fl = new T.c(new T.a8(0.055, 0), flameMat)
      fl.scale.y = 1.8; fl.position.set(Math.cos(ca) * 1.45, 0.34, Math.sin(ca) * 1.45); ch.add(fl)
    }
    const light = new T.a6(0xffc47a, 14, 18, 2)
    light.position.y = 0.4; ch.add(light)
    root.add(ch)
    chandeliers.push(ch)
  }

  // Distant moon & castle spire silhouettes
  const moon = new T.c(new T.ab(9, 32, 24), new T.g({ color: 0xf3ecff, fog: false }))
  moon.position.set(-42, 58, -95)
  root.add(moon)
  const moonHalo = new T.c(new T.a9(10.5, 14, 48), new T.g({ color: 0xbfc4ff, transparent: true, opacity: 0.16, depthWrite: false, side: 2, fog: false }))
  moonHalo.position.copy(moon.position)
  moonHalo.lookAt(0, 10, 0)
  root.add(moonHalo)

  const silMat = new T.M({ color: 0x1b2240, roughness: 0.95, metalness: 0 })
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI * 2 / 28 + 0.07
    const dist = 68 + (i % 3) * 12
    const h = 22 + (i % 5) * 7
    const tower = new T.G()
    tower.position.set(Math.sin(a) * dist, 0, Math.cos(a) * dist)
    const body = new T.c(new T.k(3.5 + (i % 3), 4.5 + (i % 3), h, 8), silMat)
    body.position.y = h / 2; tower.add(body)
    const roof = new T.c(new T.u(4.8 + (i % 3), h * 0.55, 8), silMat)
    roof.position.y = h * 1.27; tower.add(roof)
    root.add(tower)
  }

  // Three Star Lanterns (shrines)
  const lamps = ARENA_INFO.lamps.map((L, idx) => {
    const g = new T.G()
    g.position.set(L.x, 0, L.z)
    const base = new T.c(new T.k(1.05, 1.3, 0.32, 8), stoneDark); base.position.y = 0.16; base.receiveShadow = true; base.castShadow = true; g.add(base)
    const ped = new T.c(new T.k(0.55, 0.82, 0.95, 8), stoneMat); ped.position.y = 0.78; ped.castShadow = true; g.add(ped)
    const cap = new T.c(new T.k(0.85, 0.6, 0.2, 8), goldMat); cap.position.y = 1.32; g.add(cap)
    const coreMat = new T.g({ color: 0x5c6785 })
    const core = new T.c(new T.a8(0.32, 0), coreMat)
    core.position.y = 1.95; core.scale.y = 1.45; g.add(core)
    const r1 = new T.c(new T.aa(0.58, 0.025, 8, 36), goldMat); r1.position.y = 1.95; r1.rotation.x = 1.2; g.add(r1)
    const r2 = new T.c(new T.aa(0.72, 0.02, 8, 36), goldMat); r2.position.y = 1.95; r2.rotation.y = 0.6; r2.rotation.x = 0.4; g.add(r2)
    const light = new T.a6(L.color, 0, 13, 2)
    light.position.y = 2.2; g.add(light)
    const groundRing = new T.c(new T.a9(1.7, 1.82, 64), new T.g({ color: L.color, transparent: true, opacity: 0.28, depthWrite: false }))
    groundRing.rotation.x = -Math.PI / 2; groundRing.position.y = 0.03; g.add(groundRing)
    root.add(g)
    return {
      ...L, idx, group: g, core, coreMat, r1, r2, light, groundRing, lit: false, healCooldown: 0
    }
  })

  // Floating star dust particles
  const N = 520
  const pArr = new Float32Array(N * 3)
  const seeds = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 38
    pArr[i * 3] = Math.cos(a) * r
    pArr[i * 3 + 1] = 0.3 + Math.random() * 15
    pArr[i * 3 + 2] = Math.sin(a) * r
    seeds[i] = Math.random() * 10
  }
  const dustGeo = new T.B(); dustGeo.setAttribute('position', new T.b(pArr, 3))
  const dust = new T.P(dustGeo, new T.i({ color: 0xe6ecff, size: 0.12, map: getSoftDotTexture(), transparent: true, opacity: 0.75, depthWrite: false, blending: 2 }))
  root.add(dust)

  // Act lighting is continuous. Moonlight from the windows cools down as the fight escalates,
  // while lit shrines retain a bright warm footprint the player can relocate under pressure.
  const dusk = new T.C(0x25375b), eclipse = new T.C(0x472040)
  const windowCool = new T.C(0xa9cbff), windowRose = new T.C(0xff9dae)
  let time = 0, act = 0, mix = 0
  return {
    root, lamps, columns, keyLight: key, hemi, fill, rim,
    setAct(idx) { act = Math.max(0, Math.min(idx / 3, 1)) },
    setLampLit(idx, lit) {
      const L = lamps[idx]
      if (!L) return
      L.lit = lit
      L.coreMat.color.set(lit ? L.color : 0x5c6785)
      L.light.intensity = lit ? 18 : 0
      L.groundRing.material.opacity = lit ? 0.85 : 0.24
    },
    resetLamps() { lamps.forEach((L, i) => { L.healCooldown = 0; this.setLampLit(i, false) }); act = mix = 0 },
    update(dt, focus) {
      time += dt
      mix += (act - mix) * (1 - Math.exp(-1.15 * dt))
      scene.fog.color.copy(dusk).lerp(eclipse,mix)
      scene.fog.density = 0.014 + mix * 0.004
      rim.color.copy(windowCool).lerp(windowRose,mix)
      for (const m of glassMats) {
        m.emissive.copy(windowCool).lerp(windowRose,mix)
        m.emissiveIntensity = 0.9 + 0.13 * Math.sin(time*0.75)
      }
      beamMat.color.copy(rim.color)
      beamMat.opacity = 0.16 + Math.sin(time * 0.8) * 0.03
      lamps.forEach((L, i) => {
        L.core.rotation.y += dt * (L.lit ? 1.6 : 0.5)
        L.core.position.y = 1.95 + Math.sin(time * 2 + i) * 0.07
        L.r1.rotation.z += dt * (L.lit ? 1.4 : 0.4)
        L.r2.rotation.z -= dt * (L.lit ? 1.1 : 0.3)
        if (L.lit) L.light.intensity = 16 + Math.sin(time * 5 + i * 2) * 3
      })
      // Drift dust upward slowly
      const arr = dust.geometry.attributes.position.array
      for (let i = 0; i < N; i++) {
        arr[i * 3 + 1] += dt * 0.22
        if (arr[i * 3 + 1] > 16) arr[i * 3 + 1] = 0.2
      }
      dust.geometry.attributes.position.needsUpdate = true
      chandeliers.forEach((ch, i) => { ch.rotation.y += dt * (i % 2 ? -0.06 : 0.06) })
      if (focus) {
        key.position.set(focus.x - 14, 26, focus.z + 16)
        key.target.position.set(focus.x, 0, focus.z)
      }
    }
  }
}

export function createEnemyModel(kind) {
  return createKnightModel(kind)
}
