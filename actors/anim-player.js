// Lightweight keyframe clip player for Three bones (no AnimationMixer dependency needed).
// Supports slerp rotation interpolation, looping, cross-fade from snapshot pose, speed & pause.

function qSlerp(ax, ay, az, aw, bx, by, bz, bw, t, out) {
  let dot = ax * bx + ay * by + az * bz + aw * bw
  let b_x, b_y, b_z, b_w
  if (dot < 0) { b_x = -bx; b_y = -by; b_z = -bz; b_w = -bw; dot = -dot } else { b_x = bx; b_y = by; b_z = bz; b_w = bw }
  if (dot > 0.9995) {
    let x = ax + t * (b_x - ax), y = ay + t * (b_y - ay), z = az + t * (b_z - az), w = aw + t * (b_w - aw)
    const n = Math.hypot(x, y, z, w) || 1
    out[0] = x / n; out[1] = y / n; out[2] = z / n; out[3] = w / n
    return
  }
  const th0 = Math.acos(Math.min(1, Math.max(-1, dot)))
  const th = th0 * t
  const sinTh0 = Math.sin(th0)
  const s0 = Math.cos(th) - dot * Math.sin(th) / sinTh0
  const s1 = Math.sin(th) / sinTh0
  out[0] = ax * s0 + b_x * s1
  out[1] = ay * s0 + b_y * s1
  out[2] = az * s0 + b_z * s1
  out[3] = aw * s0 + b_w * s1
}

function sampleTrack(track, timeSec, out, offset) {
  const times = track.times, values = track.values, size = track.size
  const n = times.length
  if (n === 0) return false
  if (n === 1) {
    for (let k = 0; k < size; k++) out[offset + k] = values[k]
    return true
  }
  let lo = 0, hi = n - 1
  if (timeSec <= times[0]) { lo = 0; hi = 1 }
  else if (timeSec >= times[n - 1]) { lo = n - 2; hi = n - 1 }
  else {
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (times[mid] <= timeSec) lo = mid; else hi = mid
    }
  }
  const t0 = times[lo], t1 = times[hi]
  let u = t1 > t0 ? (timeSec - t0) / (t1 - t0) : 0
  if (u < 0) u = 0; else if (u > 1) u = 1
  const i0 = lo * size, i1 = hi * size
  if (size === 4) {
    const tmp = [0, 0, 0, 0]
    qSlerp(values[i0], values[i0 + 1], values[i0 + 2], values[i0 + 3],
           values[i1], values[i1 + 1], values[i1 + 2], values[i1 + 3], u, tmp)
    out[offset] = tmp[0]; out[offset + 1] = tmp[1]; out[offset + 2] = tmp[2]; out[offset + 3] = tmp[3]
  } else if (size === 3) {
    out[offset] = values[i0] + u * (values[i1] - values[i0])
    out[offset + 1] = values[i0 + 1] + u * (values[i1 + 1] - values[i0 + 1])
    out[offset + 2] = values[i0 + 2] + u * (values[i1 + 2] - values[i0 + 2])
  }
  return true
}

export class ClipPlayer {
  constructor(bones, clips) {
    this.bones = bones || []
    this.nb = this.bones.length
    this.clipList = clips || []
    this.clips = {}
    this.boneIndex = new Map()
    this.bones.forEach((b, i) => this.boneIndex.set(b, i))

    this.restQ = new Float32Array(this.nb * 4)
    this.restP = new Float32Array(this.nb * 3)
    for (let i = 0; i < this.nb; i++) {
      const b = this.bones[i]
      this.restQ[i * 4] = b.quaternion.x; this.restQ[i * 4 + 1] = b.quaternion.y
      this.restQ[i * 4 + 2] = b.quaternion.z; this.restQ[i * 4 + 3] = b.quaternion.w
      this.restP[i * 3] = b.position.x; this.restP[i * 3 + 1] = b.position.y; this.restP[i * 3 + 2] = b.position.z
    }

    for (const c of this.clipList) {
      const byBone = new Map()
      for (const tr of c.tracks) {
        const bi = this.boneIndex.get(tr.node)
        if (bi === undefined) continue
        let ent = byBone.get(bi)
        if (!ent) { ent = {}; byBone.set(bi, ent) }
        ent[tr.path] = tr
      }
      c._byBone = byBone
      this.clips[c.name] = c
    }

    this.current = null
    this.time = 0
    this.speed = 1
    this.paused = false
    this.fadeDur = 0
    this.fadeT = 0
    this.fromQ = new Float32Array(this.restQ)
    this.fromP = new Float32Array(this.restP)
    this.targetQ = new Float32Array(this.restQ)
    this.targetP = new Float32Array(this.restP)
    this._tmpQ = [0, 0, 0, 1]
    this.onFinish = null
    this._finishNotified = false
  }

  has(name) { return !!this.clips[name] }

  play(name, fade = 0.28) {
    const clip = this.clips[name]
    if (!clip) return false
    if (this.current === clip) {
      this.time = 0
      this.paused = false
      this.fadeDur = Math.max(0, fade)
      this.fadeT = this.fadeDur > 0 ? 0 : 1
      this._apply()
      return true
    }
    // Snapshot current bone transforms for cross-fade
    for (let i = 0; i < this.nb; i++) {
      const b = this.bones[i]
      this.fromQ[i * 4] = b.quaternion.x; this.fromQ[i * 4 + 1] = b.quaternion.y
      this.fromQ[i * 4 + 2] = b.quaternion.z; this.fromQ[i * 4 + 3] = b.quaternion.w
      this.fromP[i * 3] = b.position.x; this.fromP[i * 3 + 1] = b.position.y; this.fromP[i * 3 + 2] = b.position.z
    }
    this.current = clip
    this.time = 0
    this._finishNotified = false
    this.fadeDur = Math.max(0, fade)
    this.fadeT = this.fadeDur > 0 ? 0 : 1
    this.paused = false
    this._apply()
    return true
  }

  _sampleInto(clip, timeSec) {
    const dur = clip.duration || 1
    let lt = clip.loop === false ? Math.min(dur, Math.max(0, timeSec)) : (timeSec % dur)
    if (lt < 0) lt += dur
    this.targetQ.set(this.restQ)
    this.targetP.set(this.restP)
    const tq = this._tmpQ
    for (const [bi, ent] of clip._byBone) {
      if (ent.rotation) {
        if (sampleTrack(ent.rotation, lt, tq, 0)) {
          this.targetQ[bi * 4] = tq[0]; this.targetQ[bi * 4 + 1] = tq[1]
          this.targetQ[bi * 4 + 2] = tq[2]; this.targetQ[bi * 4 + 3] = tq[3]
        }
      }
      if (ent.translation) {
        sampleTrack(ent.translation, lt, this.targetP, bi * 3)
      }
    }
  }

  _apply() {
    if (!this.current) return
    this._sampleInto(this.current, this.time)
    const inFade = this.fadeDur > 0 && this.fadeT < this.fadeDur
    let k = 1
    if (inFade) {
      const raw = Math.min(1, Math.max(0, this.fadeT / this.fadeDur))
      k = raw * raw * (3 - 2 * raw)
    }
    const tmp = [0, 0, 0, 1]
    for (let i = 0; i < this.nb; i++) {
      const b = this.bones[i]
      const o = i * 4
      if (inFade) {
        qSlerp(this.fromQ[o], this.fromQ[o + 1], this.fromQ[o + 2], this.fromQ[o + 3],
               this.targetQ[o], this.targetQ[o + 1], this.targetQ[o + 2], this.targetQ[o + 3], k, tmp)
        b.quaternion.set(tmp[0], tmp[1], tmp[2], tmp[3])
        b.position.set(
          this.fromP[i * 3] + (this.targetP[i * 3] - this.fromP[i * 3]) * k,
          this.fromP[i * 3 + 1] + (this.targetP[i * 3 + 1] - this.fromP[i * 3 + 1]) * k,
          this.fromP[i * 3 + 2] + (this.targetP[i * 3 + 2] - this.fromP[i * 3 + 2]) * k
        )
      } else {
        b.quaternion.set(this.targetQ[o], this.targetQ[o + 1], this.targetQ[o + 2], this.targetQ[o + 3])
        b.position.set(this.targetP[i * 3], this.targetP[i * 3 + 1], this.targetP[i * 3 + 2])
      }
    }
  }

  update(dt) {
    if (!this.current) return
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1)
    if (this.fadeT < this.fadeDur) {
      this.fadeT = Math.min(this.fadeDur, this.fadeT + safeDt)
    }
    if (!this.paused) {
      const dur = this.current.duration || 1
      if (this.current.loop === false) {
        this.time = Math.min(dur, this.time + safeDt * this.speed)
        if (this.time >= dur - 1e-6 && !this._finishNotified) {
          this._finishNotified = true
          if (this.onFinish) this.onFinish(this)
        }
      } else this.time = (this.time + safeDt * this.speed) % dur
    }
    this._apply()
  }

  setPhase(p) {
    if (!this.current) return
    const dur = this.current.duration || 1
    this.time = (((p % 1) + 1) % 1) * dur
    this._finishNotified = false
    this.fadeT = this.fadeDur
    this._apply()
  }

  seekSeconds(sec) {
    if (!this.current) return
    const dur = this.current.duration || 1
    this.time = ((sec % dur) + dur) % dur
    this.fadeT = this.fadeDur
    this._apply()
  }

  setSpeed(s) { this.speed = Math.max(0.05, Math.min(4, Number(s) || 1)) }
  setPaused(p) { this.paused = !!p }

  getState() {
    return {
      clip: this.current ? this.current.name : null,
      time: this.time,
      duration: this.current ? this.current.duration : 0,
      paused: this.paused,
      speed: this.speed
    }
  }
}
