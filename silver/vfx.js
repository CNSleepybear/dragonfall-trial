// Lightweight pooled battle VFX: rings, slash arcs, spark bursts, pillars, ground decals.
import * as T from '../l-BkoRo2O1y41P.js'

let _softDotTex = null
export function getSoftDotTexture() {
  if (_softDotTex) return _softDotTex
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 31)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.7, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  _softDotTex = new T.a7(c)
  return _softDotTex
}

export class VFXManager {
  constructor(scene) {
    this.scene = scene
    this.items = []
    this.orbitals = []
    this.decals = []
  }

  _add(obj, life, tick) {
    this.scene.add(obj)
    const it = { obj, t: 0, life, tick }
    this.items.push(it)
    return it
  }

  ring(x, z, radius, color, dur = 0.45, y = 0.06, innerRatio = 0.86) {
    const m = new T.g({ color, transparent: true, opacity: 0.9, depthWrite: false, side: 2 })
    const mesh = new T.c(new T.a9(innerRatio, 1, 64), m)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, (this.ground?.(x,z)||0)+y, z)
    return this._add(mesh, dur, (o, u) => {
      const s = radius * (0.18 + 0.82 * (1 - Math.pow(1 - u, 3)))
      o.scale.setScalar(s)
      o.material.opacity = 0.92 * (1 - u)
    })
  }

  pillar(x, z, radius, color, dur = 0.8) {
    const m = new T.g({ color, transparent: true, opacity: 0.45, depthWrite: false, side: 2 })
    const mesh = new T.c(new T.k(radius * 0.7, radius, 32, 1, true), m)
    const base=this.ground?.(x,z)||0
    mesh.position.set(x, base, z)
    return this._add(mesh, dur, (o, u) => {
      o.position.y = base + 4.5 * u
      o.scale.set(1 + u * 0.4, 1, 1 + u * 0.4)
      o.material.opacity = 0.5 * (1 - u)
    })
  }

  // Curved sword slash ribbon oriented by yaw (facing dir = sin(yaw), cos(yaw))
  slash(x, z, yaw, radius, color, combo = 0, dur = 0.24, arc = Math.PI * 0.95) {
    const shapeGeo = new T.a9(radius * 0.92, radius, 36, 1, -Math.PI / 2 - arc / 2, arc)
    const mesh = new T.c(shapeGeo, new T.g({ color, transparent: true, opacity: 0.52, depthWrite: false, side: 2, blending: 2 }))
    mesh.rotation.x = -Math.PI / 2
    const wrap = new T.G()
    wrap.add(mesh)
    wrap.position.set(x, 1.02+(this.ground?.(x,z)||0), z)
    wrap.rotation.y = yaw
    mesh.rotation.z = 0
    wrap.rotation.z = combo === 1 ? -0.28 : 0.22
    return this._add(wrap, dur, (o, u) => {
      o.children[0].material.opacity = 0.55 * (1 - u) * (1 - u)
      const s = 0.75 + 0.4 * u
      o.children[0].scale.set(s, s, 1)
      o.rotation.z = (combo === 1 ? -0.35 : 0.28) * (1 - u * 1.6)
    })
  }

  sparks(x, y, z, color, count = 18, power = 4.5, dur = 0.55) {
    const pos = new Float32Array(count * 3)
    const vel = []
    for (let i = 0; i < count; i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z
      const a = Math.random() * Math.PI * 2, up = 1.5 + Math.random() * power
      const sp = (0.4 + Math.random() * 0.8) * power * 0.7
      vel.push([Math.cos(a) * sp, up, Math.sin(a) * sp])
    }
    const geo = new T.B()
    geo.setAttribute('position', new T.b(pos, 3))
    const mat = new T.i({ color, size: 0.16, map: getSoftDotTexture(), transparent: true, opacity: 0.95, depthWrite: false, blending: 2 })
    const pts = new T.P(geo, mat)
    pts.position.y=this.ground?.(x,z)||0
    return this._add(pts, dur, (o, u, dt) => {
      const arr = o.geometry.attributes.position.array
      for (let i = 0; i < count; i++) {
        vel[i][1] -= 11 * dt
        arr[i * 3] += vel[i][0] * dt
        arr[i * 3 + 1] = Math.max(0.03, arr[i * 3 + 1] + vel[i][1] * dt)
        arr[i * 3 + 2] += vel[i][2] * dt
      }
      o.geometry.attributes.position.needsUpdate = true
      o.material.opacity = 0.95 * (1 - u)
    })
  }

  // Magic ground circle decal from procedural canvas texture (persists for dur seconds)
  magicCircle(x, z, radius, colorCss, dur = 4, style = 'clock') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512
    const ctx = c.getContext('2d')
    ctx.translate(256, 256)
    ctx.strokeStyle = colorCss; ctx.fillStyle = colorCss
    ctx.lineWidth = 5
    ctx.globalAlpha = 0.92
    ctx.beginPath(); ctx.arc(0, 0, 240, 0, Math.PI * 2); ctx.stroke()
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.arc(0, 0, 222, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.stroke()
    if (style === 'clock') {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6
        ctx.lineWidth = i % 3 === 0 ? 6 : 3
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 205, Math.sin(a) * 205)
        ctx.lineTo(Math.cos(a) * 232, Math.sin(a) * 232)
        ctx.stroke()
      }
      ctx.lineWidth = 7
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -175); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, -40); ctx.stroke()
    } else {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40)
        ctx.lineTo(Math.cos(a + 2.1) * 150, Math.sin(a + 2.1) * 150)
        ctx.stroke()
      }
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        ctx.beginPath(); ctx.arc(Math.cos(a) * 185, Math.sin(a) * 185, 14, 0, Math.PI * 2); ctx.stroke()
      }
    }
    const tex = new T.a7(c); tex.colorSpace = T.S || tex.colorSpace
    const mesh = new T.c(new T.q(1, 64), new T.g({ map: tex, transparent: true, opacity: 0.85, depthWrite: false }))
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.04+(this.ground?.(x,z)||0), z)
    mesh.scale.setScalar(radius)
    return this._add(mesh, dur, (o, u, dt) => {
      o.rotation.z += dt * (style === 'clock' ? 0.55 : -0.4)
      o.material.opacity = 0.88 * Math.min(1, u * 8) * (u > 0.8 ? (1 - u) / 0.2 : 1)
    })
  }

  // Orbiting gears around a moving owner for dur seconds (calls onContact each hit interval)
  orbitGears(getPos, radius, color, dur = 5.5, count = 6, onTick = null) {
    const g = new T.G()
    const mats = []
    for (let i = 0; i < count; i++) {
      const wg = new T.G()
      const m = new T.M({ color: 0xd7b06a, emissive: color, emissiveIntensity: 0.65, metalness: 0.8, roughness: 0.3 })
      mats.push(m)
      const ring = new T.c(new T.aa(0.24, 0.05, 8, 20), m)
      wg.add(ring)
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        const tooth = new T.c(new T.t(0.07, 0.08, 0.05), m)
        tooth.position.set(Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0)
        tooth.rotation.z = a; wg.add(tooth)
      }
      wg.rotation.x = Math.PI / 2.6
      g.add(wg)
    }
    const item = this._add(g, dur, (o, u, dt) => {
      const p = getPos()
      o.position.set(p.x, this.ground?.(p.x,p.z)||0, p.z)
      for (let i = 0; i < count; i++) {
        const a = item.t * 3.2 + i * Math.PI * 2 / count
        const child = o.children[i]
        child.position.set(Math.cos(a) * radius, 0.85 + Math.sin(item.t * 5 + i) * 0.2, Math.sin(a) * radius)
        child.rotation.y = -item.t * 10
      }
      if (onTick) onTick(item.t, dt, p, radius)
    })
    item.mats = mats
    return item
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]
      it.t += dt
      const u = Math.min(1, it.t / it.life)
      if (it.tick) it.tick(it.obj, u, dt, it)
      if (it.t >= it.life) {
        this._disposeEffect(it.obj)
        this.items.splice(i, 1)
      }
    }
  }

  _disposeEffect(root) {
    this.scene.remove(root)
    const materials = new Set()
    root.traverse(o => {
      o.geometry?.dispose()
      if (o.material) materials.add(o.material)
    })
    for (const m of materials) {
      // Spark and world dust share the same atlas for the lifetime of the scene.
      if (m.map && m.map !== _softDotTex) m.map.dispose()
      m.dispose()
    }
  }

  clear() {
    for (const it of this.items) this._disposeEffect(it.obj)
    this.items.length = 0
  }
}

// Real weapon-tip ribbon trail tracking a moving bone-attached weapon group.
// Additive vertex-colored strip that glows along the true swing arc.
const _crp = (p0, p1, p2, p3, u) => {
  const u2 = u * u, u3 = u2 * u
  return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
}

export class BladeTrail {
  constructor(scene, weaponGroup, baseY = 0.12, tipY = 0.85) {
    this.scene = scene
    this.wg = weaponGroup
    this.baseY = baseY
    this.tipY = tipY
    this.maxSeg = 24 // history point cap
    this.outMaxSeg = 48 // smoothed ribbon quad cap
    this.pts = [] // { b: Vector3, t: Vector3, age }
    this.maxAge = 0.20
    this.active = 0
    this.geo = new T.B()
    this.posArr = new Float32Array(this.outMaxSeg * 6 * 3)
    this.colArr = new Float32Array(this.outMaxSeg * 6 * 3)
    this.geo.setAttribute('position', new T.b(this.posArr, 3))
    this.geo.setAttribute('color', new T.b(this.colArr, 3))
    this.mat = new T.g({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, side: 2, blending: 2 })
    this.mesh = new T.c(this.geo, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = 5
    scene.add(this.mesh)
    this.color = new T.C(0xffe6a8)
    this._b = new T.V()
    this._t = new T.V()
    this._s0 = Array.from({ length: this.outMaxSeg + 1 }, () => ({ b: new T.V(), t: new T.V(), age: 0 }))
  }

  setColor(hex) { this.color.set(hex) }

  emit(duration = 0.3) { this.active = Math.max(this.active, duration) }

  // Drop historical ribbon points without stopping the current emission window (used on clip switches / jumps)
  breakChain() { this.pts.length = 0 }

  update(dt) {
    const safeDt = Math.max(1e-4, Number(dt) || 1 / 60)
    this.active = Math.max(0, this.active - safeDt)
    for (const p of this.pts) p.age += safeDt
    while (this.pts.length && this.pts[0].age > this.maxAge) this.pts.shift()

    if (this.active > 0 && this.wg) {
      const b = this.wg.localToWorld(this._b.set(0, this.baseY, 0)).clone()
      const t = this.wg.localToWorld(this._t.set(0, this.tipY, 0)).clone()
      const last = this.pts[this.pts.length - 1]
      // Discontinuity guard: crossfade/clip-switch tip jump must never draw a straight band across the body
      if (last && t.distanceTo(last.t) > Math.max(0.32, 28 * safeDt)) this.breakChain()
      const cur = this.pts[this.pts.length - 1]
      if (!cur || cur.b.distanceToSquared(b) > 0.0004 || cur.t.distanceToSquared(t) > 0.0004) {
        this.pts.push({ b, t, age: 0 })
        if (this.pts.length > this.maxSeg) this.pts.shift()
      }
    }

    const n = this.pts.length
    if (n < 2) { this.mesh.visible = false; return }
    this.mesh.visible = true

    // Subdivide raw points with uniform Catmull-Rom into a smooth ribbon curve (zero sharp polygon corners)
    const sub = Math.max(1, Math.min(6, Math.floor(this.outMaxSeg / (n - 1))))
    const outSegs = Math.min(this.outMaxSeg, (n - 1) * sub)
    let sCount = 0
    for (let seg = 0; seg <= outSegs; seg++) {
      const fPos = Math.min(n - 1.00001, (seg / outSegs) * (n - 1))
      const i = Math.floor(fPos), u = fPos - i
      const P0 = this.pts[Math.max(0, i - 1)], P1 = this.pts[i], P2 = this.pts[Math.min(n - 1, i + 1)], P3 = this.pts[Math.min(n - 1, i + 2)]
      const S = this._s0[sCount++]
      S.b.set(_crp(P0.b.x, P1.b.x, P2.b.x, P3.b.x, u), _crp(P0.b.y, P1.b.y, P2.b.y, P3.b.y, u), _crp(P0.b.z, P1.b.z, P2.b.z, P3.b.z, u))
      S.t.set(_crp(P0.t.x, P1.t.x, P2.t.x, P3.t.x, u), _crp(P0.t.y, P1.t.y, P2.t.y, P3.t.y, u), _crp(P0.t.z, P1.t.z, P2.t.z, P3.t.z, u))
      S.age = P1.age + (P2.age - P1.age) * u
    }

    let vi = 0
    const tipScale = [0.35, 1.0, 1.0, 0.35, 1.0, 0.35]
    for (let i = 0; i < outSegs; i++) {
      const s0 = this._s0[i], s1 = this._s0[i + 1]
      const f0 = Math.max(0, 1 - s0.age / this.maxAge), f1 = Math.max(0, 1 - s1.age / this.maxAge)
      const a0 = (i / outSegs) * f0, a1 = ((i + 1) / outSegs) * f1
      const verts = [s0.b, s0.t, s1.t, s0.b, s1.t, s1.b]
      const alphas = [a0, a0, a1, a0, a1, a1]
      for (let k = 0; k < 6; k++) {
        this.posArr[vi * 3] = verts[k].x; this.posArr[vi * 3 + 1] = verts[k].y; this.posArr[vi * 3 + 2] = verts[k].z
        const inten = alphas[k] * tipScale[k] * 1.15
        this.colArr[vi * 3] = this.color.r * inten
        this.colArr[vi * 3 + 1] = this.color.g * inten
        this.colArr[vi * 3 + 2] = this.color.b * inten
        vi++
      }
    }
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.color.needsUpdate = true
    this.geo.setDrawRange(0, outSegs * 6)
  }

  clear() {
    this.pts.length = 0
    this.active = 0
    this.mesh.visible = false
  }

  dispose() {
    this.scene.remove(this.mesh)
    this.geo.dispose(); this.mat.dispose()
  }
}
