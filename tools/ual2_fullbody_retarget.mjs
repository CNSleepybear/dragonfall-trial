// Full-body offline retargeter: Quaternius UAL2 (CC0) -> Silver Girls skeletons (Node ESM, no WebGL).
// - World-space delta quats for pelvis/spine/chest/neck/head (true torso coil & weight)
// - Joint-position direction two-vector mapping for arms & legs (immune to T-pose vs A-pose bind mismatch)
// - Foot-lock 2-bone IK pass over source ground-contact windows (zero foot sliding / penetration)
// - Source-sampled LINEARLY in time (preserves authored mocap/keyframe speed curves & easing)

import fs from 'node:fs'
import { a1 as Q, V as V, f as M4 } from '../l-BkoRo2O1y41P.js'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }

export function loadGlbJsonAndBin(path) {
  const buf = fs.readFileSync(path)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen))
  const binOff = 20 + jsonLen
  const binLen = buf.readUInt32LE(binOff)
  return { json, bin: buf.subarray(binOff + 8, binOff + 8 + binLen) }
}

function accRead(json, bin, idx) {
  const a = json.accessors[idx]
  const bv = json.bufferViews[a.bufferView]
  const o = (bv.byteOffset || 0) + (a.byteOffset || 0)
  const comp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
  return new Float32Array(bin.buffer, bin.byteOffset + o, a.count * comp)
}

export class SkeletonData {
  constructor(path) {
    const { json, bin } = loadGlbJsonAndBin(path)
    this.json = json; this.bin = bin
    this.nodes = json.nodes
    this.n = this.nodes.length
    this.names = this.nodes.map((x, i) => x.name || ('n' + i))
    this.byName = new Map(this.names.map((nm, i) => [nm, i]))
    this.parent = new Array(this.n).fill(-1)
    this.children = Array.from({ length: this.n }, () => [])
    for (let i = 0; i < this.n; i++) for (const c of (this.nodes[i].children || [])) { this.parent[c] = i; this.children[i].push(c) }
    this.order = []
    const seen = new Set()
    const visit = i => {
      if (seen.has(i)) return
      if (this.parent[i] >= 0) visit(this.parent[i])
      seen.add(i); this.order.push(i)
    }
    for (let i = 0; i < this.n; i++) visit(i)
    this.restT = this.nodes.map(x => new V(...(x.translation || [0, 0, 0])))
    this.restQ = this.nodes.map(x => new Q(...(x.rotation || [0, 0, 0, 1])).normalize())
    this.clips = {}
    for (const a of (json.animations || [])) {
      const tracks = []
      let dur = 0
      for (const ch of a.channels) {
        const s = a.samplers[ch.sampler]
        const times = accRead(json, bin, s.input).slice()
        const values = accRead(json, bin, s.output).slice()
        if (times.length && times[times.length - 1] > dur) dur = times[times.length - 1]
        if (ch.target.path === 'rotation' || ch.target.path === 'translation') {
          tracks.push({ node: ch.target.node, path: ch.target.path, times, values, size: ch.target.path === 'rotation' ? 4 : 3 })
        }
      }
      this.clips[a.name] = { name: a.name, duration: dur, tracks }
    }
    // Precompute bind root-space rest quats & positions
    const wq = Array.from({ length: this.n }, () => new Q()), wp = Array.from({ length: this.n }, () => new V())
    this.fk(this.restQ, this.restT, wq, wp)
    this.restWQ = wq.map(q => q.clone())
    this.restWP = wp.map(p => p.clone())
  }

  sampleClip(clip, t, outQ, outT) {
    for (let i = 0; i < this.n; i++) { outQ[i].copy(this.restQ[i]); outT[i].copy(this.restT[i]) }
    if (!clip) return
    for (const tr of clip.tracks) {
      const times = tr.times, n = times.length
      if (!n) continue
      const tt = clamp(t, times[0], times[n - 1])
      let lo = 0, hi = n - 1
      if (tt <= times[0]) { lo = 0; hi = Math.min(1, n - 1) }
      else if (tt >= times[n - 1]) { lo = Math.max(0, n - 2); hi = n - 1 }
      else {
        let a = 0, b = n - 1
        while (b - a > 1) { const m = (a + b) >> 1; if (times[m] <= tt) a = m; else b = m }
        lo = a; hi = b
      }
      const span = times[hi] - times[lo]
      const u = span > 1e-8 ? clamp((tt - times[lo]) / span, 0, 1) : 0
      if (tr.path === 'rotation') {
        const o0 = lo * 4, o1 = hi * 4
        const qa = _qa.set(tr.values[o0], tr.values[o0 + 1], tr.values[o0 + 2], tr.values[o0 + 3]).normalize()
        const qb = _qb.set(tr.values[o1], tr.values[o1 + 1], tr.values[o1 + 2], tr.values[o1 + 3]).normalize()
        if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w)
        outQ[tr.node].copy(qa).slerp(qb, u).normalize()
      } else {
        const o0 = lo * 3, o1 = hi * 3
        outT[tr.node].set(
          tr.values[o0] + (tr.values[o1] - tr.values[o0]) * u,
          tr.values[o0 + 1] + (tr.values[o1 + 1] - tr.values[o0 + 1]) * u,
          tr.values[o0 + 2] + (tr.values[o1 + 2] - tr.values[o0 + 2]) * u
        )
      }
    }
  }

  fk(lq, lt, wq, wp) {
    for (const i of this.order) {
      const p = this.parent[i]
      if (p < 0) { wq[i].copy(lq[i]); wp[i].copy(lt[i]) }
      else { wq[i].copy(wq[p]).multiply(lq[i]).normalize(); wp[i].copy(lt[i]).applyQuaternion(wq[p]).add(wp[p]) }
    }
  }
}
const _qa = new Q(), _qb = new Q()

function makeOrientUtil() {
  const mA = new M4(), mB = new M4(), x = new V(), y = new V(), z = new V(), a = new V(), b = new V(), swing = new Q()
  function frame(main, hint, out) {
    y.copy(main).normalize()
    x.copy(hint).addScaledVector(y, -hint.dot(y))
    if (x.lengthSq() < 1e-10) { x.set(0, 0, 1).addScaledVector(y, -y.z); if (x.lengthSq() < 1e-10) x.set(1, 0, 0) }
    x.normalize(); z.crossVectors(x, y).normalize()
    return out.makeBasis(x, y, z)
  }
  return function orient(restMain, restHint, restRootQ, main, plane, outQ) {
    swing.setFromUnitVectors(restMain, main)
    a.copy(restHint).applyQuaternion(swing); a.addScaledVector(main, -a.dot(main))
    b.copy(plane).addScaledVector(main, -plane.dot(main))
    if (a.lengthSq() > 1e-10 && b.lengthSq() > 1e-10) { a.normalize(); b.normalize() }
    frame(restMain, restHint, mA).invert()
    frame(main, b.lengthSq() > 1e-10 ? b : main, mB)
    mB.multiply(mA)
    return outQ.setFromRotationMatrix(mB).multiply(restRootQ).normalize()
  }
}
const orientBone = makeOrientUtil()

function buildSeg(targetData, rootIdx, childIdx, grandIdx) {
  const wq = targetData.restWQ, wp = targetData.restWP
  const pRoot = wp[rootIdx].clone(), pChild = wp[childIdx].clone(), pGrand = wp[grandIdx].clone()
  const uDir = pChild.clone().sub(pRoot).normalize()
  const lDir = pGrand.clone().sub(pChild).normalize()
  const hint = lDir.clone().addScaledVector(uDir, -lDir.dot(uDir)).normalize()
  return {
    uIdx: rootIdx, lIdx: childIdx, gIdx: grandIdx, // for arms gIdx=Hand; for legs gIdx=Foot
    uDir, lDir, hint, restQ_u: wq[rootIdx], restQ_l: wq[childIdx], restQ_g: wq[grandIdx],
    L1: pChild.distanceTo(pRoot), L2: pGrand.distanceTo(pChild)
  }
}

function solveLegDirs(hipP, ankleTarget, L1, L2, poleDir) {
  const toT = ankleTarget.clone().sub(hipP)
  const d = clamp(toT.length(), Math.abs(L1 - L2) + 0.005, (L1 + L2) * 0.992)
  const dir = toT.lengthSq() > 1e-10 ? toT.clone().normalize() : new V(0, -1, 0)
  const bend = poleDir.clone().addScaledVector(dir, -poleDir.dot(dir))
  if (bend.lengthSq() < 1e-8) bend.set(0, 0, 1).addScaledVector(dir, -dir.z)
  bend.normalize()
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA))
  const uDir = dir.clone().multiplyScalar(cosA).addScaledVector(bend, sinA).normalize()
  const kneeP = hipP.clone().addScaledVector(uDir, L1)
  const endP = hipP.clone().addScaledVector(dir, d)
  const lDir = endP.sub(kneeP).normalize()
  return { uDir, lDir }
}

function deltaW(qCur, qRef) { return qCur.clone().multiply(qRef.clone().invert()).normalize() }

// 9 GLB cb_* specs from real UAL2 full-body clips (linear source time)
export const UAL2_CB_SPECS = [
  { name: 'cb_idle', label: '持剑戒备（循环）', main: 'Idle_Shield_Loop', t0: 0, t1: 2.5, outDur: 2.5, loop: true },
  { name: 'cb_slash1', label: '星刃横斩', main: 'Sword_Regular_A', t0: 0, t1: 0.433, rec: 'Sword_Regular_A_Rec', recT0: 0, recDur: 0.32, outDur: 0.753, loop: false },
  { name: 'cb_slash2', label: '回身反斩', main: 'Sword_Regular_B', t0: 0, t1: 0.533, rec: 'Sword_Regular_B_Rec', recT0: 0, recDur: 0.32, outDur: 0.853, loop: false },
  { name: 'cb_slash3', label: '星辉终结斩', main: 'Sword_Regular_C', t0: 0.4, t1: 1.12, outDur: 0.72, loop: false },
  { name: 'cb_heavy', label: '蓄力碎星重劈', main: 'Sword_Heavy_Combo', t0: 2.2, t1: 3.06, outDur: 0.86, loop: false },
  { name: 'cb_thrust', label: '银誓突进刺', main: 'Sword_Dash', t0: 0.08, t1: 0.56, outDur: 0.72, loop: false, handRefClip: 'Sword_Dash', handRefT: 0.32, desiredRefTip: [-0.04, 0.16, 0.986] },
  { name: 'cb_guard', label: '星盾格挡', main: 'Sword_Block', t0: 0.14, t1: 0.72, outDur: 0.58, loop: false, handRefClip: 'Sword_Block', handRefT: 0.3, desiredRefTip: [-0.35, 0.6, 0.72] },
  { name: 'cb_hit', label: '受击后仰', main: 'Idle_Shield_Break', t0: 0, t1: 0.5, outDur: 0.5, loop: false, handRefClip: 'Idle_Shield_Break', handRefT: 0 },
  { name: 'cb_down', label: '力竭倒地', main: 'Hit_Knockback', t0: 0.05, t1: 0.58, outDur: 0.85, holdFrom: 0.62, loop: false, skipFootLock: true, isDown: true, handRefClip: 'Hit_Knockback', handRefT: 0.05 }
]

// Extra full-body clips shipped as compact runtime track data (do NOT change GLB 60-clip count)
export const UAL2_EXTRA_SPECS = [
  { name: 'ual_consume', label: '取药饮用', main: 'Consume', t0: 0, t1: 1.33, outDur: 1.33, loop: false, extra: true, weaponless: true },
  { name: 'ual_jump_start', label: '起跳', main: 'NinjaJump_Start', t0: 0.02, t1: 0.52, outDur: 0.5, loop: false, extra: true, isJump: true, weaponless: true, handRefClip: 'NinjaJump_Start' },
  { name: 'ual_jump_air', label: '空中滞空循环', main: 'NinjaJump_Idle_Loop', t0: 0, t1: 2.0, outDur: 2.0, loop: true, extra: true, isJump: true, weaponless: true, handRefClip: 'NinjaJump_Idle_Loop', pelvisDeltaScale: 0.62 },
  { name: 'ual_land', label: '落地缓冲', main: 'NinjaJump_Land', t0: 0.02, t1: 0.65, outDur: 0.63, loop: false, extra: true, isJump: true, weaponless: true, handRefClip: 'NinjaJump_Land' },
  { name: 'ual_getup', label: '倒地撑地起身', main: 'LayToIdle', t0: 0, t1: 1.53, outDur: 1.53, loop: false },
  { name: 'ual_stagger', label: '力竭硬直', main: 'Idle_Shield_Break', t0: 0, t1: 1.07, outDur: 1.07, loop: false, extra: true, handRefClip: 'Idle_Shield_Break' },
  { name: 'ual_hook', label: '近身肘锤反击', main: 'Melee_Hook', t0: 0, t1: 0.47, rec: 'Melee_Hook_Rec', recT0: 0, recDur: 0.22, outDur: 0.69, loop: false, extra: true, handRefClip: 'Melee_Hook' },
  { name: 'ual_slide', label: '低身弓步突进', main: 'Shield_Dash', t0: 0, t1: 0.38, outDur: 0.38, loop: false, extra: true, isJump: true, hipDropMin: -0.15, skipFootLock: true, handRefClip: 'Shield_Dash', handRefT: 0 }
]

for (const s of UAL2_EXTRA_SPECS) s.extra = true
UAL2_EXTRA_SPECS.find(s => s.name === 'ual_consume').weaponless = true
UAL2_EXTRA_SPECS.find(s => s.name === 'ual_getup').weaponless = true

export function createTargetRigInfo(targetData, weaponKind = 'rapier') {
  const idx = nm => targetData.byName.get(nm)
  const hand = idx('Hand_R'), lo = idx('LowerArm_R'), mid = idx('Middle1_R')
  const hp = targetData.restWP[hand], loP = targetData.restWP[lo]
  const midP = mid !== undefined ? targetData.restWP[mid] : hp.clone().add(new V(0, -0.1, 0))
  const forearm = hp.clone().sub(loP).normalize(), fDir = midP.clone().sub(hp).normalize()
  const yAxis = forearm.multiplyScalar(0.68).addScaledVector(fDir, 0.32).normalize()
  if (weaponKind === 'staff' || weaponKind === 'scepter') yAxis.negate()
  const vBladeHand = yAxis.applyQuaternion(targetData.restWQ[hand].clone().invert()).normalize()
  const legL = buildSeg(targetData, idx('UpperLeg_L'), idx('LowerLeg_L'), idx('Foot_L'))
  const legR = buildSeg(targetData, idx('UpperLeg_R'), idx('LowerLeg_R'), idx('Foot_R'))
  const toeL = idx('Toe_L'), toeR = idx('Toe_R')
  const floorY = Math.min(toeL !== undefined ? targetData.restWP[toeL].y : Infinity, toeR !== undefined ? targetData.restWP[toeR].y : Infinity, legL.gIdx !== undefined ? targetData.restWP[legL.gIdx].y - 0.06 : Infinity)
  return {
    hips: idx('Hips'), hipsRestY: targetData.restWP[idx('Hips')].y,
    legL, legR, floorY, vBladeHand,
    isStaff: weaponKind === 'staff' || weaponKind === 'scepter',
    armL: buildSeg(targetData, idx('UpperArm_L'), idx('LowerArm_L'), idx('Hand_L')),
    armR: buildSeg(targetData, idx('UpperArm_R'), idx('LowerArm_R'), idx('Hand_R'))
  }
}

// Capture right-hand grip quats from an existing source target pose (cb_slash1 frame ~34%) once per girl
export function captureGripQuats(targetData) {
  const lq = Array.from({ length: targetData.n }, () => new Q()), lt = targetData.restT.map(v => v.clone())
  const gripR = new Map(), gripL = new Map()
  const fingerNodes = targetData.names.map((nm, i) => ({ nm, i })).filter(o => /^(Thumb|Index|Middle|Ring|Pinky)\d+_R$/.test(o.nm))
  const fingerNodesL = targetData.names.map((nm, i) => ({ nm, i })).filter(o => /^(Thumb|Index|Middle|Ring|Pinky)\d+_L$/.test(o.nm))
  const c = targetData.clips['cb_slash1']
  if (c) {
    targetData.sampleClip(c, c.duration * 0.34, lq, lt)
    for (const { i } of fingerNodes) gripR.set(i, lq[i].clone())
  }
  const h = targetData.clips['cb_heavy']
  if (h) {
    targetData.sampleClip(h, h.duration * 0.4, lq, lt)
    for (const { i } of fingerNodesL) gripL.set(i, lq[i].clone())
  }
  return { gripR, gripL }
}

function orientChainOnPose(targetData, lq, lt, wq, wp, srcWQ, srcWP, sRefWQ, sRefWP, rig, sIdx, setFn, spec = {}) {
  const pelv = sIdx('pelvis')
  let pelvDq = deltaW(srcWQ[pelv], sRefWQ[pelv])
  if (spec.pelvisDeltaScale !== undefined) pelvDq = new Q().slerp(pelvDq, spec.pelvisDeltaScale).normalize()
  setFn(rig.hips, pelvDq.multiply(targetData.restWQ[rig.hips]).normalize())
  const chain = [
    [sIdx('spine_01'), targetData.byName.get('Spine'), 'spine_02'],
    [sIdx('spine_03'), targetData.byName.get('Chest'), null]
  ]
  for (const [si1, ti, sn2] of chain) {
    if (ti === undefined || si1 === undefined) continue
    let dw = deltaW(srcWQ[si1], sRefWQ[si1])
    if (sn2) dw = dw.slerp(deltaW(srcWQ[sIdx(sn2)], sRefWQ[sIdx(sn2)]), 0.45)
    setFn(ti, dw.multiply(targetData.restWQ[ti]).normalize())
  }
  for (const [sn, gn, w] of [['neck_01', 'Neck', 0.6], ['Head', 'Head', 0.85]]) {
    const ti = targetData.byName.get(gn), si = sIdx(sn)
    if (ti === undefined || si === undefined) continue
    setFn(ti, new Q().slerp(deltaW(srcWQ[si], sRefWQ[si]), w).multiply(targetData.restWQ[ti]).normalize())
  }
  for (const [g, st, sc, sf] of [[rig.legL, 'thigh_l', 'calf_l', 'foot_l'], [rig.legR, 'thigh_r', 'calf_r', 'foot_r']]) {
    const uDir = srcWP[sIdx(sc)].clone().sub(srcWP[sIdx(st)]).normalize()
    const lDir = srcWP[sIdx(sf)].clone().sub(srcWP[sIdx(sc)]).normalize()
    setFn(g.uIdx, orientBone(g.uDir, g.hint, g.restQ_u, uDir, lDir, new Q()))
    setFn(g.lIdx, orientBone(g.lDir, g.uDir, g.restQ_l, lDir, uDir, new Q()))
    setFn(g.gIdx, deltaW(srcWQ[sIdx(sf)], sRefWQ[sIdx(sf)]).multiply(g.restQ_g).normalize())
  }
  // Arms directions from source joint positions; natural wrist from source delta relative to A_TPose here (caller overrides wrist)
  for (const [g, su, sl, sh] of [[rig.armL, 'upperarm_l', 'lowerarm_l', 'hand_l'], [rig.armR, 'upperarm_r', 'lowerarm_r', 'hand_r']]) {
    const uDir = srcWP[sIdx(sl)].clone().sub(srcWP[sIdx(su)]).normalize()
    const lDir = srcWP[sIdx(sh)].clone().sub(srcWP[sIdx(sl)]).normalize()
    setFn(g.uIdx, orientBone(g.uDir, g.hint, g.restQ_u, uDir, lDir, new Q()))
    setFn(g.lIdx, orientBone(g.lDir, g.uDir, g.restQ_l, lDir, uDir, new Q()))
    setFn(g.gIdx, deltaW(srcWQ[sIdx(sh)], sRefWQ[sIdx(sh)]).multiply(g.restQ_g).normalize())
  }
}

export function retargetSpecToTracks(srcData, targetData, rig, spec, gripData = null, options = {}) {
  const fps = options.fps || 30
  const isLoop = !!spec.loop
  const rawDur = spec.outDur || ((spec.t1 - spec.t0) + (spec.recDur || 0))
  const nInt = Math.max(6, Math.round(rawDur * fps))
  const nKeys = nInt + 1
  const times = new Float32Array(nKeys)
  const mainLen = spec.t1 - spec.t0
  const nb = targetData.n

  const refClip = srcData.clips[spec.refClip || 'A_TPose']
  const sLq = Array.from({ length: srcData.n }, () => new Q()), sLt = srcData.restT.map(v => v.clone())
  const sRefWQ = Array.from({ length: srcData.n }, () => new Q()), sRefWP = Array.from({ length: srcData.n }, () => new V())
  srcData.sampleClip(refClip, 0, sLq, sLt)
  srcData.fk(sLq, sLt, sRefWQ, sRefWP)

  // Hand reference pose: sword guard frame for sword moves; own start frame for non-sword moves
  const handRefClip = srcData.clips[spec.handRefClip || (spec.extra ? spec.main : 'Sword_Regular_A')]
  const handRefT = spec.handRefT || 0
  const hLq = Array.from({ length: srcData.n }, () => new Q()), hLt = srcData.restT.map(v => v.clone())
  const hRefWQ = Array.from({ length: srcData.n }, () => new Q()), hRefWP = Array.from({ length: srcData.n }, () => new V())
  srcData.sampleClip(handRefClip, handRefT, hLq, hLt)
  srcData.fk(hLq, hLt, hRefWQ, hRefWP)

  const sWQ = Array.from({ length: srcData.n }, () => new Q()), sWP = Array.from({ length: srcData.n }, () => new V())
  const sIdx = nm => srcData.byName.get(nm)
  const sampleSrc = t => {
    if (t <= mainLen || !spec.rec) srcData.sampleClip(srcData.clips[spec.main], spec.t0 + t, sLq, sLt)
    else srcData.sampleClip(srcData.clips[spec.rec], (spec.recT0 || 0) + (t - mainLen), sLq, sLt)
    srcData.fk(sLq, sLt, sWQ, sWP)
  }

  const hipScale = rig.hipsRestY / Math.max(0.05, sRefWP[sIdx('pelvis')].y)

  // Calibrate fixed target right-hand orientation at handRef pose so weapon tip points in clean guard direction
  const desiredRefTip = spec.desiredRefTip
    ? new V(...spec.desiredRefTip).normalize()
    : (rig.isStaff ? new V(0.14, 0.88, 0.45) : new V(-0.28, 0.78, 0.56)).normalize()
  const calLq = targetData.restQ.map(q => q.clone()), calLt = targetData.restT.map(v => v.clone())
  const calWQ = Array.from({ length: nb }, () => new Q()), calWP = Array.from({ length: nb }, () => new V())
  targetData.fk(calLq, calLt, calWQ, calWP)
  const calSet = (idx, rootQ) => {
    const p = targetData.parent[idx]
    calLq[idx].copy(p < 0 ? rootQ : calWQ[p].clone().invert().multiply(rootQ).normalize())
    targetData.fk(calLq, calLt, calWQ, calWP)
  }
  orientChainOnPose(targetData, calLq, calLt, calWQ, calWP, hRefWQ, hRefWP, sRefWQ, sRefWP, rig, sIdx, calSet)
  const hNatCal = calWQ[rig.armR.lIdx].clone().multiply(targetData.restQ[rig.armR.gIdx]).normalize()
  const dCurCal = rig.vBladeHand.clone().applyQuaternion(hNatCal).normalize()
  const qFixCal = new Q().setFromUnitVectors(dCurCal, desiredRefTip)
  // For pure non-weapon hit/down keep natural hand articulation; for weapon holds calibrate tip direction strongly
  const calW = spec.weaponless ? 0.25 : 0.94
  const calibratedHandRootR = new Q().slerp(qFixCal, calW).multiply(hNatCal).normalize()

  const lq = Array.from({ length: nb }, () => new Q()), lt = Array.from({ length: nb }, () => new V())
  const wq = Array.from({ length: nb }, () => new Q()), wp = Array.from({ length: nb }, () => new V())
  const qFrames = new Float32Array(nKeys * nb * 4)
  const hFrames = new Float32Array(nKeys * 3)
  const restHipLocalP = targetData.restT[rig.hips].clone()
  const skirtHairState = createSkirtHairState(targetData, rig)
  const srcFootBaseY = (sRefWP[sIdx('foot_l')].y + sRefWP[sIdx('foot_r')].y) * 0.5

  const setLocalForRoot = (idx, rootQ) => {
    const p = targetData.parent[idx]
    lq[idx].copy(p < 0 ? rootQ : wq[p].clone().invert().multiply(rootQ).normalize())
    targetData.fk(lq, lt, wq, wp)
  }

  for (let k = 0; k < nKeys; k++) {
    const u = isLoop ? (k === nInt ? 0 : k / nInt) : k / nInt
    times[k] = (k / nInt) * rawDur
    let tSrc = u * rawDur
    if (spec.holdFrom !== undefined && u > spec.holdFrom) tSrc = spec.holdFrom * rawDur
    sampleSrc(tSrc)

    for (let i = 0; i < nb; i++) { lq[i].copy(targetData.restQ[i]); lt[i].copy(targetData.restT[i]) }
    targetData.fk(lq, lt, wq, wp)

    // Hips rotation & clamped athletic height (no sitting on floor from extreme source crouch)
    const pelv = sIdx('pelvis')
    setLocalForRoot(rig.hips, deltaW(sWQ[pelv], sRefWQ[pelv]).multiply(targetData.restWQ[rig.hips]).normalize())
    const rawOffY = (sWP[pelv].y - sRefWP[pelv].y) * hipScale
    const offY = spec.isJump ? clamp(rawOffY * 0.9, spec.hipDropMin ?? -0.3, 0.4) : (spec.isDown ? clamp(rawOffY * 0.95, -0.48, 0.06) : clamp(rawOffY * 0.9, -0.15, 0.08))
    const offX = clamp((sWP[pelv].x - sRefWP[pelv].x) * hipScale * 0.5, -0.05, 0.05)
    const offZ = spec.isDown ? (sWP[pelv].z - sRefWP[pelv].z) * hipScale * 0.4 : clamp((sWP[pelv].z - sRefWP[pelv].z) * hipScale * 0.25, -0.06, 0.06)
    // Convert root-space delta into Hips parent local translation via parent world quaternion & scale ratio (Root scale=1)
    const parentQInv = wq[targetData.parent[rig.hips]].clone().invert()
    const localDelta = new V(offX, offY, offZ).applyQuaternion(parentQInv)
    lt[rig.hips].copy(restHipLocalP).add(localDelta)
    targetData.fk(lq, lt, wq, wp)

    orientChainOnPose(targetData, lq, lt, wq, wp, sWQ, sWP, sRefWQ, sRefWP, rig, sIdx, setLocalForRoot, spec)
    // Override right wrist with calibrated sword-ref delta for clean weapon orientation
    const hR = rig.armR.gIdx, shR = sIdx('hand_r')
    const rhRootQ = deltaW(sWQ[shR], hRefWQ[shR]).multiply(calibratedHandRootR).normalize()
    setLocalForRoot(hR, rhRootQ)

    // Finger grip on weapon hand
    if (gripData) {
      for (const [fi, q] of gripData.gripR) lq[fi].copy(q)
      const gripLw = spec.weaponless ? 0 : (spec.gripL ?? 0.2)
      if (gripLw > 0) for (const [fi, q] of gripData.gripL) lq[fi].slerp(q, gripLw)
      targetData.fk(lq, lt, wq, wp)
    }

    applySkirtAndHairDynamics(targetData, rig, lq, lt, wq, wp, 1 / fps, skirtHairState)
    if (k === 0) { for (let pre = 0; pre < 14; pre++) applySkirtAndHairDynamics(targetData, rig, lq, lt, wq, wp, 1 / fps, skirtHairState) }


    lq.forEach((q, i) => q.toArray(qFrames, k * nb * 4 + i * 4))
    lt[rig.hips].toArray(hFrames, k * 3)
  }

  // Retired legacy 2-bone ground foot-pin IK: target rig has L1=0.31m thigh vs L2=0.16m shin (source 0.40/0.43),
  // so forcing source foot targets folded knees to 170 deg and collided ankles. Pure directional leg retarget
  // already matches source leg directions to ~1-2 deg; we only add a smooth vertical floor guard on Hips Y.
  applyGentleFloorGuard(targetData, rig, qFrames, hFrames, nb, nKeys, { isDown: !!spec.isDown })

  // Hemisphere align sequentially
  for (let i = 0; i < nb; i++) {
    for (let k = 1; k < nKeys; k++) {
      const o = k * nb * 4 + i * 4, op = o - nb * 4
      if (qFrames[o] * qFrames[op] + qFrames[o + 1] * qFrames[op + 1] + qFrames[o + 2] * qFrames[op + 2] + qFrames[o + 3] * qFrames[op + 3] < 0) {
        qFrames[o] *= -1; qFrames[o + 1] *= -1; qFrames[o + 2] *= -1; qFrames[o + 3] *= -1
      }
    }
  }

  const tracks = []
  for (let i = 0; i < nb; i++) {
    const vals = new Float32Array(nKeys * 4)
    for (let k = 0; k < nKeys; k++) for (let j = 0; j < 4; j++) vals[k * 4 + j] = qFrames[k * nb * 4 + i * 4 + j]
    tracks.push({ node: i, nodeName: targetData.names[i], path: 'rotation', values: vals })
  }
  tracks.push({ node: rig.hips, nodeName: targetData.names[rig.hips], path: 'translation', values: hFrames })
  return { name: spec.name, label: spec.label || spec.name, note: spec.note || 'UAL2 full-body retarget v4', duration: rawDur, loop: isLoop, times, tracks }
}


// Grounded foot-pinned 2-bone IK: planted feet sit at exact standing ankle height with locked XZ anchors;
// Hips yields downward only as much as needed for both legs to reach without stretching.
function applyGroundedFootIK(targetData, rig, samplesL, samplesR, qFrames, hFrames, nb, nKeys, hipScale, srcFootBaseY, refFootL, refFootR) {
  const lq = Array.from({ length: nb }, () => new Q()), lt = Array.from({ length: nb }, () => new V())
  const wq = Array.from({ length: nb }, () => new Q()), wp = Array.from({ length: nb }, () => new V())

  const buildTargets = (samples, g, refFoot) => {
    const standingY = targetData.restWP[g.gIdx].y
    const baseX = targetData.restWP[g.gIdx].x, baseZ = targetData.restWP[g.gIdx].z
    const raw = samples.map(s => new V(
      baseX + (s.fx - refFoot.x) * hipScale * 0.85,
      standingY + Math.max(0, s.h) * hipScale,
      baseZ + (s.fz - refFoot.z) * hipScale * 0.85
    ))
    const ws = samples.map(s => 1 - smooth((s.h - 0.025) / 0.055))
    const out = raw.map(v => v.clone())
    let a = 0
    while (a < nKeys) {
      if (ws[a] < 0.45) { a++; continue }
      let b = a
      while (b + 1 < nKeys && ws[b + 1] >= 0.35) b++
      let ax = 0, az = 0, cnt = 0
      for (let i = a; i <= b; i++) { ax += raw[i].x; az += raw[i].z; cnt++ }
      ax /= cnt; az /= cnt
      for (let i = a; i <= b; i++) {
        const ramp = Math.min(1, Math.min(i - a + 1, b - i + 1) / 4) * ws[i]
        out[i].set(raw[i].x + (ax - raw[i].x) * ramp, standingY, raw[i].z + (az - raw[i].z) * ramp)
      }
      a = b + 1
    }
    return { targets: out, ws, standingY }
  }

  const tL = buildTargets(samplesL, rig.legL, refFootL)
  const tR = buildTargets(samplesR, rig.legR, refFootR)

  const poleFor = (hipsRootQ, isLeft) => {
    const fwd = new V(0, 0, 1).applyQuaternion(hipsRootQ)
    fwd.y = 0
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1)
    fwd.normalize()
    const side = new V(isLeft ? 1 : -1, 0, 0).applyQuaternion(hipsRootQ); side.y = 0; side.normalize()
    return fwd.addScaledVector(side, 0.12).normalize()
  }

  const solveLegLocal = (g, ankleT, hipsRootQ, contactW) => {
    targetData.fk(lq, lt, wq, wp)
    const hipP = wp[g.uIdx].clone()
    const { uDir, lDir } = solveLegDirs(hipP, ankleT, g.L1, g.L2, poleFor(hipsRootQ, g === rig.legL))
    const setL = (idx, rQ) => { lq[idx].copy(wq[targetData.parent[idx]]).invert().multiply(rQ).normalize(); targetData.fk(lq, lt, wq, wp) }
    setL(g.uIdx, orientBone(g.uDir, g.hint, g.restQ_u, uDir, lDir, new Q()))
    setL(g.lIdx, orientBone(g.lDir, g.uDir, g.restQ_l, lDir, uDir, new Q()))
    if (contactW > 0.01) setL(g.gIdx, wq[g.gIdx].clone().slerp(g.restQ_g, 0.6 * contactW))
  }

  for (let k = 0; k < nKeys; k++) {
    for (let i = 0; i < nb; i++) lq[i].fromArray(qFrames, k * nb * 4 + i * 4)
    lt[rig.hips].fromArray(hFrames, k * 3)
    targetData.fk(lq, lt, wq, wp)
    const hipsRootQ = wq[rig.hips].clone()

    const wL = tL.ws[k], wR = tR.ws[k]
    // Compute combined ankle targets blended between current and ground-locked targets
    const ankleTargetL = wp[rig.legL.gIdx].clone().lerp(tL.targets[k], Math.max(wL, 0.4))
    const ankleTargetR = wp[rig.legR.gIdx].clone().lerp(tR.targets[k], Math.max(wR, 0.4))
    ankleTargetL.y = targetData.restWP[rig.legL.gIdx].y + (ankleTargetL.y - targetData.restWP[rig.legL.gIdx].y) * (1 - wL)
    ankleTargetR.y = targetData.restWP[rig.legR.gIdx].y + (ankleTargetR.y - targetData.restWP[rig.legR.gIdx].y) * (1 - wR)

    // Pelvis yields downward until both legs can reach their targets (up to 2 relaxation iterations)
    for (let iter = 0; iter < 3; iter++) {
      targetData.fk(lq, lt, wq, wp)
      let extra = 0
      const hipL = wp[rig.legL.uIdx].clone(), hipR = wp[rig.legR.uIdx].clone()
      const dL = ankleTargetL.distanceTo(hipL), maxL = (rig.legL.L1 + rig.legL.L2) * 0.95
      const dR = ankleTargetR.distanceTo(hipR), maxR = (rig.legR.L1 + rig.legR.L2) * 0.95
      if (wL > 0.1 && dL > maxL) extra = Math.max(extra, (dL - maxL) / Math.max(0.4, wL))
      if (wR > 0.1 && dR > maxR) extra = Math.max(extra, (dR - maxR) / Math.max(0.4, wR))
      if (extra < 1e-4) break
      const parentInv = wq[targetData.parent[rig.hips]].clone().invert()
      lt[rig.hips].add(new V(0, -Math.min(extra, 0.12), 0).applyQuaternion(parentInv))
    }
    targetData.fk(lq, lt, wq, wp)

    const finalL = wp[rig.legL.gIdx].clone().lerp(tL.targets[k], wL)
    const finalR = wp[rig.legR.gIdx].clone().lerp(tR.targets[k], wR)
    solveLegLocal(rig.legL, finalL, hipsRootQ, wL)
    solveLegLocal(rig.legR, finalR, hipsRootQ, wR)

    lq.forEach((q, i) => q.toArray(qFrames, k * nb * 4 + i * 4))
    lt[rig.hips].toArray(hFrames, k * 3)
  }
}

// Gentle vertical floor guard: never alters any leg bone rotation. Only lifts Hips (smoothed over time)
// when lowest toe/ankle would dip below floor clearance in target rest units (Toe rest Y=0.022, Ankle rest Y=0.065).
function applyGentleFloorGuard(targetData, rig, qFrames, hFrames, nb, nKeys, opts = {}) {
  const lq = Array.from({ length: nb }, () => new Q()), lt = Array.from({ length: nb }, () => new V())
  const wq = Array.from({ length: nb }, () => new Q()), wp = Array.from({ length: nb }, () => new V())
  const toeIdxs = ['Toe_L', 'Toe_R'].map(n => targetData.byName.get(n)).filter(i => i !== undefined)
  const footIdxs = ['Foot_L', 'Foot_R'].map(n => targetData.byName.get(n)).filter(i => i !== undefined)
  if (!footIdxs.length) return
  const toeFloor = opts.isDown ? 0.012 : 0.008
  const ankleFloor = opts.isDown ? 0.068 : 0.034
  const rawLift = new Float32Array(nKeys)
  for (let k = 0; k < nKeys; k++) {
    for (let i = 0; i < nb; i++) lq[i].fromArray(qFrames, k * nb * 4 + i * 4)
    lt[rig.hips].fromArray(hFrames, k * 3)
    targetData.fk(lq, lt, wq, wp)
    let tMin = Infinity, aMin = Infinity
    for (const ti of toeIdxs) tMin = Math.min(tMin, wp[ti].y)
    for (const fi of footIdxs) aMin = Math.min(aMin, wp[fi].y)
    const needToe = Number.isFinite(tMin) ? (toeFloor - tMin) : 0
    const needAnk = ankleFloor - aMin
    rawLift[k] = clamp(Math.max(needToe, needAnk, 0), 0, 0.14)
  }
  // Symmetric triangular smoothing kernel (radius 3 frames ~0.1s) so hip lift never pops
  const smoothed = new Float32Array(nKeys)
  const wts = [1, 2, 3, 4, 3, 2, 1]
  for (let k = 0; k < nKeys; k++) {
    let acc = 0, wsum = 0
    for (let o = -3; o <= 3; o++) {
      const j = k + o
      if (j < 0 || j >= nKeys) continue
      const w = wts[o + 3]
      acc += rawLift[j] * w; wsum += w
    }
    smoothed[k] = acc / wsum
  }
  for (let k = 0; k < nKeys; k++) {
    if (smoothed[k] < 1e-5) continue
    for (let i = 0; i < nb; i++) lq[i].fromArray(qFrames, k * nb * 4 + i * 4)
    lt[rig.hips].fromArray(hFrames, k * 3)
    targetData.fk(lq, lt, wq, wp)
    const parent = targetData.parent[rig.hips]
    const pInv = parent >= 0 ? wq[parent].clone().invert() : new Q()
    lt[rig.hips].add(new V(0, smoothed[k], 0).applyQuaternion(pInv))
    lt[rig.hips].toArray(hFrames, k * 3)
  }
}

// Secondary cloth & hair solver baked offline into tracks:
// - Skirt_F/B/L/R: picks the smallest outward swing angle that clears both legs' thigh/shin capsules
//   (soft penalty cost keeps it continuous), then temporally smoothed for cloth follow lag.
// - Hair_Back/Side chains: damped pendulum spring driven by head angular velocity so hair trails motion.
function createSkirtHairState(targetData, rig) {
  const byName = n => targetData.byName.get(n)
  const panels = [
    { name: 'Skirt_F', out: new V(0, 0, 1) },
    { name: 'Skirt_B', out: new V(0, 0, -1) },
    { name: 'Skirt_L', out: new V(1, 0, 0) },
    { name: 'Skirt_R', out: new V(-1, 0, 0) }
  ].filter(p => byName(p.name) !== undefined).map(p => {
    const down = new V(0, -1, 0)
    const axis = new V().crossVectors(down, p.out).normalize()
    const hangBase = down.clone().applyAxisAngle(axis, 0.16).normalize()
    return { ...p, idx: byName(p.name), axis, hangBase, origin: targetData.restT[byName(p.name)].clone() }
  })
  const hairChains = [
    { root: 'Hair_Back_0', tip: 'Hair_Back_1' },
    { root: 'Hair_Side_L_0', tip: 'Hair_Side_L_1' },
    { root: 'Hair_Side_R_0', tip: 'Hair_Side_R_1' }
  ].filter(h => byName(h.root) !== undefined).map(h => ({
    rIdx: byName(h.root), tIdx: byName(h.tip), ox: 0, oz: 0, vx: 0, vz: 0
  }))
  // Adaptive clearance radius per rig: 88% of minimum resting distance from skirt sample points to leg segments,
  // so a relaxed standing pose never lifts the skirt (angle ~0), only real thigh/leg intrusion triggers lift.
  let segR = 0.06
  if (panels.length && rig.legL && rig.legR) {
    const hipsP = targetData.restWP[rig.hips], hipsQI = targetData.restWQ[rig.hips].clone().invert()
    const loc = v => v.clone().sub(hipsP).applyQuaternion(hipsQI)
    const legSegs = [
      [loc(targetData.restWP[rig.legL.uIdx]), loc(targetData.restWP[rig.legL.lIdx])],
      [loc(targetData.restWP[rig.legL.lIdx]), loc(targetData.restWP[rig.legL.gIdx])],
      [loc(targetData.restWP[rig.legR.uIdx]), loc(targetData.restWP[rig.legR.lIdx])],
      [loc(targetData.restWP[rig.legR.lIdx]), loc(targetData.restWP[rig.legR.gIdx])]
    ]
    let minD = Infinity
    for (const p of panels) {
      for (const s of [0.20, 0.34]) {
        const pt = p.hangBase.clone().multiplyScalar(s).add(p.origin)
        for (const [a, b] of legSegs) minD = Math.min(minD, Math.sqrt(_closestDistToSegSq(pt, a, b)))
      }
    }
    if (Number.isFinite(minD)) segR = clamp(minD * 0.92, 0.035, 0.085)
  }
  return { enabled: panels.length > 0 || hairChains.length > 0, panels, hairChains, headIdx: byName('Head'), prevHeadWQ: null, segR2: segR * segR }
}

function _closestDistToSegSq(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z
  const apx = p.x - a.x, apy = p.y - a.y, apz = p.z - a.z
  const len2 = abx * abx + aby * aby + abz * abz
  let t = len2 > 1e-10 ? (apx * abx + apy * aby + apz * abz) / len2 : 0
  t = t < 0 ? 0 : (t > 1 ? 1 : t)
  const dx = apx - abx * t, dy = apy - aby * t, dz = apz - abz * t
  return dx * dx + dy * dy + dz * dz
}

function applySkirtAndHairDynamics(targetData, rig, lq, lt, wq, wp, dt, state) {
  if (!state.enabled) return
  targetData.fk(lq, lt, wq, wp)
  const hipsIdx = rig.hips
  const hipsP = wp[hipsIdx], hipsQInv = wq[hipsIdx].clone().invert()
  const toLocal = v => v.clone().sub(hipsP).applyQuaternion(hipsQInv)
  const segR2 = state.segR2

  if (state.panels.length && rig.legL && rig.legR) {
    const hL = toLocal(wp[rig.legL.uIdx]), kL = toLocal(wp[rig.legL.lIdx]), aL = toLocal(wp[rig.legL.gIdx])
    const hR = toLocal(wp[rig.legR.uIdx]), kR = toLocal(wp[rig.legR.lIdx]), aR = toLocal(wp[rig.legR.gIdx])
    const kAlpha = 1 - Math.exp(-dt * 18)
    for (const p of state.panels) {
      let bestAng = 0, bestCost = Infinity
      const dir = new V(), p1 = new V(), p2 = new V()
      for (let c = 0; c <= 18; c++) {
        const ang = c * 0.058 // up to ~1.04 rad (60 deg outward)
        dir.copy(p.hangBase).applyAxisAngle(p.axis, ang)
        p1.copy(dir).multiplyScalar(0.20).add(p.origin)
        p2.copy(dir).multiplyScalar(0.34).add(p.origin)
        let pen = 0
        const segR = Math.sqrt(segR2)
        for (const [hp, kn, an] of [[hL, kL, aL], [hR, kR, aR]]) {
          for (const pt of [p1, p2]) {
            const dTh = Math.sqrt(_closestDistToSegSq(pt, hp, kn))
            const dSh = Math.sqrt(_closestDistToSegSq(pt, kn, an))
            if (dTh < segR) pen += (segR - dTh) // meters of clearance deficit
            if (dSh < segR * 0.85) pen += (segR * 0.85 - dSh) * 0.5
          }
        }
        const cost = pen * 80 + ang * 0.02 // 1cm intrusion = 0.8 cost vs ~0.01 rad angle cost
        if (cost < bestCost) { bestCost = cost; bestAng = ang }
      }
      p.curAng = p.curAng === undefined ? bestAng : p.curAng + (bestAng - p.curAng) * kAlpha
      lq[p.idx].setFromAxisAngle(p.axis, p.curAng).normalize()
    }
  }

  // Hair pendulum from head angular velocity in Hips-local frame
  if (state.hairChains.length && state.headIdx !== undefined) {
    const hq = wq[state.headIdx]
    if (!state.prevHeadWQ) state.prevHeadWQ = hq.clone()
    const prev = state.prevHeadWQ.clone()
    const dq = hq.clone().multiply(prev.invert()).normalize()
    if (dq.w < 0) { dq.x *= -1; dq.y *= -1; dq.z *= -1; dq.w *= -1 }
    state.prevHeadWQ.copy(hq)
    const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w))
    const wLocal = new V()
    if (s > 1e-5) {
      const ang = 2 * Math.acos(Math.min(1, dq.w))
      wLocal.set(dq.x / s, dq.y / s, dq.z / s).multiplyScalar(Math.min(ang / Math.max(dt, 1e-4), 18)).applyQuaternion(hipsQInv)
    }
    // Lag target: hair trails rotation (opposite angular velocity tilt)
    const lagQ = new Q().setFromAxisAngle(wLocal.clone().negate().normalize(), Math.min(wLocal.length() * 0.042, 0.5))
    const targetDir = new V(0, -1, 0).applyQuaternion(lagQ)
    const tx = clamp(targetDir.x, -0.45, 0.45), tz = clamp(targetDir.z, -0.45, 0.45)
    const down = new V(0, -1, 0), qTmp = new Q(), qId = new Q(), dir = new V()
    const kA = 170, kD = 20
    for (const hc of state.hairChains) {
      hc.vx += ((tx - hc.ox) * kA - hc.vx * kD) * dt
      hc.vz += ((tz - hc.oz) * kA - hc.vz * kD) * dt
      hc.ox = clamp(hc.ox + hc.vx * dt, -0.5, 0.5)
      hc.oz = clamp(hc.oz + hc.vz * dt, -0.5, 0.5)
      dir.set(down.x + hc.ox, down.y, down.z + hc.oz).normalize()
      lq[hc.rIdx].setFromUnitVectors(down, dir).normalize()
      if (hc.tIdx !== undefined) {
        const axis = new V().crossVectors(down, dir)
        const ang = down.angleTo(dir)
        if (axis.lengthSq() > 1e-10 && ang > 1e-5) lq[hc.tIdx].setFromAxisAngle(axis.normalize(), ang * 0.42).normalize()
      }
    }
  }
}
