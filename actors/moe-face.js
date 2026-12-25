// Moe face & hair finish for Dragonfall companions.
// A clean porcelain skin base (moe-base-*.webp, pre-cleaned offline) is used as a
// canvas in millimetre space on which complete anime eye art (sclera, large oval
// iris, catchlights, lash ribbon, crease, waterline, aegyo-sal), soft brows, blush
// and glossy lips are painted at exact target lockP coordinates.
// At open eye with zero gaze, lookup is exact identity (lockP.x, lockP.y): 1:1
// canvas sampling with zero UV-island seams and zero resampling blur. Blink sweeps
// a painted closed-lid layer (stored in a dedicated skin-textured band above the
// head on the same canvas) down over the eye and cross-fades cleanly. Gaze shifts
// only the interior of the eye through a monotone smooth window that vanishes on
// every lash line and canthus.
import {
  a7 as CanvasTexture, S as srgb,
  s as LinearMipmapLinearFilter, L as LinearFilter
} from '../l-BkoRo2O1y41P.js'

const { PI, abs, max, min, sin, cos, pow, exp, floor, round, hypot } = Math
export const MOE_BOUNDS = { x0: -90, x1: 90, y0: 1385, y1: 1605, ppm: 6 }
const Y_TEX_TOP = 1668  // extra texture band above head for closed-eye layer (mm)
const Y_SHUT_REF = 1638 // reference horizontal lash line inside closed band (mm)

// 5-point Catmull-Rom control values sampled at t = 0, 0.25, 0.5, 0.75, 1.
export function curve5JS(t, v) {
  t = max(0, min(1, t))
  const x = t * 4, i = min(3, floor(x)), f = x - i
  const p0 = v[max(0, i - 1)], p1 = v[i], p2 = v[i + 1], p3 = v[min(4, i + 2)]
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f)
}

export const MOE_CONFIG = [
  {
    uIn: 17.4, uOut: 55.6,
    top5: [1517.4, 1524.4, 1526.8, 1526.0, 1520.8],
    bot5: [1517.4, 1511.0, 1510.6, 1511.6, 1520.8],
    shut5: [1517.4, 1518.6, 1519.6, 1520.4, 1520.8],
    iris: {
      pal: { dark: '#2c1b48', deep: '#5d3c96', main: '#9f73da', glow: '#e6bcff' },
      rxScale: 0.30, ryFrac: 0.55, cyFrac: 0.53
    },
    lashColor: '#261b2a',
    creaseAlpha: 0.36,
    brow: { p0: [22, 1534.4], m: [34, 1537.2], p2: [46, 1535.6], half: 1.16, color: '#6a607c', alpha: 0.90, blur: 1.4 },
    lip: { x: 0, y: 1471.0, w: 7.0 },
    blush: { u: 33, y: 1490, rx: 15.5, ry: 9.5, color: [244, 112, 154], alpha: 0.33 },
    noseTip: { y: 1490.5, r: 2.5, blush: 0.11 },
    skinExposure: 1.0, eyeExposure: 1.0,
    hairTint: [1.04, 1.0, 1.07], hairSat: 1.0, bandY: 1580, hairExposure: 1.02
  },
  {
    uIn: 18.4, uOut: 55.8,
    top5: [1509.8, 1520.0, 1522.2, 1522.0, 1516.6],
    bot5: [1509.8, 1505.4, 1505.0, 1505.8, 1516.6],
    shut5: [1509.8, 1511.8, 1512.8, 1514.4, 1516.6],
    iris: {
      pal: { dark: '#1c2b56', deep: '#3558ad', main: '#6d9cf0', glow: '#c8e8ff' },
      rxScale: 0.30, ryFrac: 0.55, cyFrac: 0.53
    },
    lashColor: '#211c2e',
    creaseAlpha: 0.34,
    brow: { p0: [22, 1531.4], m: [35, 1534.4], p2: [48, 1532.6], half: 1.15, color: '#5d6fa3', alpha: 0.90, blur: 1.4 },
    lip: { x: 0, y: 1464.0, w: 6.7 },
    blush: { u: 33, y: 1485, rx: 15.0, ry: 9.0, color: [240, 112, 156], alpha: 0.33 },
    noseTip: { y: 1484.5, r: 2.4, blush: 0.10 },
    skinExposure: 1.0, eyeExposure: 1.0,
    hairTint: [0.95, 1.04, 1.12], hairSat: 1.05, bandY: 1570, hairExposure: 1.04
  },
  {
    uIn: 17.2, uOut: 54.0,
    top5: [1521.8, 1530.0, 1533.8, 1533.2, 1525.4],
    bot5: [1521.8, 1518.8, 1518.4, 1519.0, 1525.4],
    shut5: [1521.8, 1523.2, 1524.0, 1524.6, 1525.4],
    iris: {
      pal: { dark: '#3d0b19', deep: '#8e1830', main: '#dc3450', glow: '#ffa38e' },
      rxScale: 0.30, ryFrac: 0.55, cyFrac: 0.53
    },
    lashColor: '#2c111c',
    creaseAlpha: 0.36,
    brow: { p0: [21, 1538.6], m: [33.5, 1541.8], p2: [46, 1540.0], half: 1.22, color: '#943344', alpha: 0.92, blur: 1.4 },
    lip: { x: 0, y: 1470.2, w: 7.2 },
    blush: { u: 32, y: 1496, rx: 15.0, ry: 9.5, color: [246, 108, 138], alpha: 0.34 },
    noseTip: { y: 1486.8, r: 2.5, blush: 0.10 },
    skinExposure: 1.0, eyeExposure: 1.0,
    hairTint: [1.0, 0.92, 1.0], hairSat: 1.0, bandY: 1585, hairExposure: 0.97
  },
  {
    uIn: 12.6, uOut: 52.0,
    top5: [1530.2, 1538.4, 1540.2, 1538.8, 1533.4],
    bot5: [1530.2, 1526.4, 1525.8, 1526.8, 1533.4],
    shut5: [1530.2, 1532.2, 1533.2, 1533.4, 1533.4],
    iris: {
      pal: { dark: '#0e3227', deep: '#1d7054', main: '#42bd8e', glow: '#bdf7cd' },
      rxScale: 0.295, ryFrac: 0.55, cyFrac: 0.53
    },
    lashColor: '#211b21',
    creaseAlpha: 0.34,
    brow: { p0: [15, 1543.2], m: [26, 1545.4], p2: [38, 1544.0], half: 1.14, color: '#3a3038', alpha: 0.92, blur: 1.2 },
    lip: { x: 0, y: 1481.0, w: 6.9 },
    blush: { u: 30, y: 1502, rx: 14.5, ry: 9.0, color: [242, 110, 150], alpha: 0.34 },
    noseTip: { y: 1494.5, r: 2.4, blush: 0.06 },
    freshNose: { y: 1494.2 },
    skinExposure: 1.02, eyeExposure: 1.0,
    hairTint: [0.92, 1.07, 1.05], hairSat: 1.04, bandY: 1585, hairExposure: 1.06
  }
]
// --- Preload baked & cleaned base textures ---
const baseReady = new Map(), basePromise = new Map()
export function loadMoeBase(id) {
  if (basePromise.has(id)) return basePromise.get(id)
  const p = (async () => {
    const url = new URL('./optics/moe-base-' + id + '.webp', import.meta.url)
    const img = new Image()
    img.src = url.href
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth || img.width
    c.height = img.naturalHeight || img.height
    c.getContext('2d').drawImage(img, 0, 0)
    baseReady.set(id, c)
    return c
  })()
  basePromise.set(id, p)
  return p
}

function hexRgb(hex) {
  const v = parseInt(hex.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
function hexLin(hex) {
  const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
  return hexRgb(hex).map(f)
}
function rgba(arr, a) { return `rgba(${arr[0]},${arr[1]},${arr[2]},${a})` }

function eyeMetrics(cfg) {
  const uIn = cfg.uIn, uOut = cfg.uOut
  const uMid = (uIn + uOut) * 0.5
  const topAt = u => curve5JS((u - uIn) / (uOut - uIn), cfg.top5)
  const botAt = u => curve5JS((u - uIn) / (uOut - uIn), cfg.bot5)
  const shutAt = u => curve5JS((u - uIn) / (uOut - uIn), cfg.shut5)
  const uIrisC = uIn + 0.525 * (uOut - uIn)
  const yBotI = botAt(uIrisC), yTopI = topAt(uIrisC)
  const H = yTopI - yBotI
  const ryI = cfg.iris.ryFrac * H
  const yIrisC = yBotI + cfg.iris.cyFrac * H
  const rxI = cfg.iris.rxScale * (uOut - uIn)
  return { uIn, uOut, uMid, topAt, botAt, shutAt, uIrisC, yIrisC, rxI, ryI, yTopI, yBotI }
}

function drawEyeSide(ctx, id, sgn, tmp) {
  const cfg = MOE_CONFIG[id]
  const { x0, ppm } = MOE_BOUNDS
  const M = eyeMetrics(cfg)
  const pal = cfg.iris.pal
  const palRgb = { dark: hexRgb(pal.dark), deep: hexRgb(pal.deep), main: hexRgb(pal.main), glow: hexRgb(pal.glow) }
  const tc = tmp.getContext('2d')

  const uMid = M.uMid, yMid = (M.topAt(uMid) + M.botAt(uMid)) * 0.5
  const withEye = (c, fn) => {
    c.save()
    c.translate((sgn * uMid - x0) * ppm, (Y_TEX_TOP - yMid) * ppm)
    c.scale(sgn * ppm, -ppm)
    fn(c, uMid, yMid)
    c.restore()
  }

  // 1. Soft pink eyelid eyeshadow above open lash line.
  tc.clearRect(0, 0, tmp.width, tmp.height)
  withEye(tc, (c, um, ym) => {
    const yTopMax = max(...cfg.top5)
    const g = c.createLinearGradient(0, yTopMax - ym, 0, yTopMax + 7.5 - ym)
    g.addColorStop(0, 'rgba(232,138,164,0.34)')
    g.addColorStop(0.5, 'rgba(232,142,166,0.18)')
    g.addColorStop(1, 'rgba(232,142,166,0)')
    c.fillStyle = g
    c.beginPath()
    const N = 48
    for (let i = 0; i <= N; i++) {
      const u = (M.uIn - 2.5) + (i / N) * ((M.uOut + 2.5) - (M.uIn - 2.5))
      const yy = M.topAt(max(M.uIn, min(M.uOut, u))) - ym
      if (!i) c.moveTo(u - um, yy); else c.lineTo(u - um, yy)
    }
    for (let i = N; i >= 0; i--) {
      const u = (M.uIn - 2.5) + (i / N) * ((M.uOut + 2.5) - (M.uIn - 2.5))
      const yy = M.topAt(max(M.uIn, min(M.uOut, u))) + 7.5 - ym
      c.lineTo(u - um, yy)
    }
    c.closePath(); c.fill()
  })
  ctx.save(); ctx.filter = 'blur(7px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()

  // 2. Aegyo-sal puff highlight & gentle shadow below lower lid.
  tc.clearRect(0, 0, tmp.width, tmp.height)
  withEye(tc, (c, um, ym) => {
    c.strokeStyle = 'rgba(255,244,248,0.62)'
    c.lineCap = 'round'; c.lineWidth = 2.3
    c.beginPath()
    for (let i = 0; i <= 32; i++) {
      const u = M.uIn + (0.14 + (i / 32) * 0.72) * (M.uOut - M.uIn)
      const y = M.botAt(u) - 1.55
      if (!i) c.moveTo(u - um, y - ym); else c.lineTo(u - um, y - ym)
    }
    c.stroke()
  })
  ctx.save(); ctx.filter = 'blur(5px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()

  tc.clearRect(0, 0, tmp.width, tmp.height)
  withEye(tc, (c, um, ym) => {
    c.strokeStyle = 'rgba(214,124,144,0.22)'
    c.lineCap = 'round'; c.lineWidth = 1.5
    c.beginPath()
    for (let i = 0; i <= 32; i++) {
      const u = M.uIn + (0.18 + (i / 32) * 0.64) * (M.uOut - M.uIn)
      const y = M.botAt(u) - 3.15
      if (!i) c.moveTo(u - um, y - ym); else c.lineTo(u - um, y - ym)
    }
    c.stroke()
  })
  ctx.save(); ctx.filter = 'blur(6px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()

  // 3. Clipped eye interior: sclera gradient + tear duct + big moe iris.
  withEye(ctx, (c, um, ym) => {
    const N = 80
    c.beginPath()
    for (let i = 0; i <= N; i++) {
      const u = M.uIn + (i / N) * (M.uOut - M.uIn)
      const yy = M.topAt(u) - ym
      if (!i) c.moveTo(u - um, yy); else c.lineTo(u - um, yy)
    }
    for (let i = N; i >= 0; i--) {
      const u = M.uIn + (i / N) * (M.uOut - M.uIn)
      c.lineTo(u - um, M.botAt(u) - ym)
    }
    c.closePath()
    c.save(); c.clip()

    c.fillStyle = '#f8f3f8'
    c.fillRect(-40, -40, 80, 80)
    // Soft curved upper lid shadow band right under top curve (local per-column offset).
    // Per-column local vertical gradient strips follow curved lash/waterline without muddied outer corners.
    const strips = 72
    for (let k = 0; k < strips; k++) {
      const u0 = M.uIn + (k / strips) * (M.uOut - M.uIn)
      const u1 = M.uIn + ((k + 1) / strips) * (M.uOut - M.uIn)
      const yA = M.topAt(u0), yB = M.topAt(u1)
      const g = c.createLinearGradient(0, (yA + yB) * 0.5 - ym, 0, (yA + yB) * 0.5 - 3.6 - ym)
      g.addColorStop(0, 'rgba(156,110,136,0.40)')
      g.addColorStop(0.55, 'rgba(182,138,160,0.16)')
      g.addColorStop(1, 'rgba(200,160,180,0)')
      c.fillStyle = g
      c.beginPath()
      c.moveTo(u0 - um, yA - ym + 0.5)
      c.lineTo(u1 - um, yB - ym + 0.5)
      c.lineTo(u1 - um, yB - 3.6 - ym)
      c.lineTo(u0 - um, yA - 3.6 - ym)
      c.closePath(); c.fill()
    }
    // Soft rosy lower rim tint following bottom curve.
    for (let k = 0; k < strips; k++) {
      const u0 = M.uIn + (k / strips) * (M.uOut - M.uIn)
      const u1 = M.uIn + ((k + 1) / strips) * (M.uOut - M.uIn)
      const yA = M.botAt(u0), yB = M.botAt(u1)
      const g = c.createLinearGradient(0, (yA + yB) * 0.5 - ym, 0, (yA + yB) * 0.5 + 1.8 - ym)
      g.addColorStop(0, 'rgba(236,150,170,0.34)')
      g.addColorStop(1, 'rgba(236,150,170,0)')
      c.fillStyle = g
      c.beginPath()
      c.moveTo(u0 - um, yA - ym - 0.3)
      c.lineTo(u1 - um, yB - ym - 0.3)
      c.lineTo(u1 - um, yB + 1.8 - ym)
      c.lineTo(u0 - um, yA + 1.8 - ym)
      c.closePath(); c.fill()
    }

    const tdu = M.uIn + 2.0, tdy = (M.topAt(tdu) + M.botAt(tdu)) * 0.5 - ym
    const tdg = c.createRadialGradient(tdu - um, tdy, 0.2, tdu - um, tdy, 3.6)
    tdg.addColorStop(0, 'rgba(238,110,136,0.55)')
    tdg.addColorStop(1, 'rgba(238,110,136,0)')
    c.fillStyle = tdg
    c.beginPath(); c.arc(tdu - um, tdy, 3.6, 0, PI * 2); c.fill()

    // Iris in unit-circle coordinates (+y is UP on screen).
    c.save()
    c.translate(M.uIrisC - um, M.yIrisC - ym)
    c.scale(M.rxI, M.ryI)

    c.fillStyle = pal.dark
    c.beginPath(); c.arc(0, 0, 1.0, 0, PI * 2); c.fill()

    const ig = c.createRadialGradient(0, -0.14, 0.06, 0, 0, 0.93)
    ig.addColorStop(0.0, pal.deep)
    ig.addColorStop(0.36, pal.main)
    ig.addColorStop(0.78, pal.main)
    ig.addColorStop(1.0, pal.deep)
    c.fillStyle = ig
    c.beginPath(); c.arc(0, 0, 0.91, 0, PI * 2); c.fill()

    c.save()
    c.beginPath(); c.arc(0, 0, 0.90, 0, PI * 2); c.clip()
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * PI * 2 + 0.11 * sin(k * 2.3)
      const r0 = 0.34 + 0.04 * sin(k * 5.1), r1 = 0.87 - 0.03 * abs(sin(k * 3.7))
      c.strokeStyle = k % 2 === 0 ? rgba(palRgb.glow, 0.13) : rgba(palRgb.dark, 0.13)
      c.lineWidth = 0.018
      c.beginPath()
      c.moveTo(cos(a) * r0, sin(a) * r0)
      c.lineTo(cos(a) * r1, sin(a) * r1)
      c.stroke()
    }

    // Luminous lower crescent pool (negative local y = down on screen).
    c.save(); c.translate(0, -0.34); c.scale(1.0, 0.62)
    const lg = c.createRadialGradient(0, 0, 0.02, 0, 0, 0.68)
    lg.addColorStop(0, rgba(palRgb.glow, 0.85))
    lg.addColorStop(0.55, rgba(palRgb.glow, 0.40))
    lg.addColorStop(1, rgba(palRgb.glow, 0))
    c.fillStyle = lg
    c.beginPath(); c.arc(0, 0, 0.68, 0, PI * 2); c.fill()
    c.restore()

    // Upper lid cast shadow on iris.
    const usg = c.createLinearGradient(0, 1.0, 0, -0.08)
    usg.addColorStop(0, 'rgba(20,10,28,0.54)')
    usg.addColorStop(0.48, 'rgba(20,10,28,0.26)')
    usg.addColorStop(1, 'rgba(20,10,28,0)')
    c.fillStyle = usg
    c.fillRect(-1, -1, 2, 2)

    // Pupil with soft dark outer halo.
    c.save(); c.translate(0, 0.04); c.scale(1.0, 1.14)
    const pg = c.createRadialGradient(0, 0, 0.27, 0, 0, 0.45)
    pg.addColorStop(0, 'rgba(20,10,26,0.95)')
    pg.addColorStop(0.72, 'rgba(22,10,28,0.92)')
    pg.addColorStop(1, 'rgba(22,10,28,0)')
    c.fillStyle = pg
    c.beginPath(); c.arc(0, 0, 0.45, 0, PI * 2); c.fill()
    c.restore()
    c.fillStyle = '#170c1d'
    c.beginPath(); c.ellipse(0, 0.04, 0.29, 0.34, 0, 0, PI * 2); c.fill()

    // Delicate lower glass rim highlight (explicit points along bottom ellipse).
    c.strokeStyle = 'rgba(255,255,255,0.30)'
    c.lineWidth = 0.03
    c.beginPath()
    for (let i = 0; i <= 24; i++) {
      const x = -0.56 + (i / 24) * 1.12
      const y = -0.78 + 0.55 * x * x
      if (!i) c.moveTo(x, y); else c.lineTo(x, y)
    }
    c.stroke()

    // Crisp kirakira catchlights.
    c.fillStyle = 'rgba(255,253,255,0.97)'
    c.save(); c.translate(-0.39, 0.38); c.rotate(0.32)
    c.beginPath(); c.ellipse(0, 0, 0.20, 0.14, 0, 0, PI * 2); c.fill()
    c.restore()
    c.fillStyle = 'rgba(255,253,255,0.92)'
    c.beginPath(); c.ellipse(0.35, -0.40, 0.11, 0.085, 0.3, 0, PI * 2); c.fill()
    c.fillStyle = 'rgba(255,253,255,0.86)'
    c.beginPath(); c.arc(-0.10, 0.54, 0.052, 0, PI * 2); c.fill()
    c.fillStyle = rgba(palRgb.glow, 0.75)
    c.beginPath(); c.arc(0.46, -0.24, 0.045, 0, PI * 2); c.fill()

    c.restore() // circle clip
    c.restore() // iris unit space
    c.restore() // eye opening clip
  })

  // 4. Double-eyelid crease.
  tc.clearRect(0, 0, tmp.width, tmp.height)
  withEye(tc, (c, um, ym) => {
    c.fillStyle = `rgba(142,88,104,${cfg.creaseAlpha})`
    c.beginPath()
    const N = 60
    const u0 = M.uIn + 1.8, u1 = M.uOut - 0.6
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = u0 + t * (u1 - u0)
      const w = 0.34 * sin(PI * min(1, max(0, t))) + 0.03
      const yy = M.topAt(min(M.uOut, max(M.uIn, u))) + 4.65 - ym
      if (!i) c.moveTo(u - um, yy + w); else c.lineTo(u - um, yy + w)
    }
    for (let i = N; i >= 0; i--) {
      const t = i / N, u = u0 + t * (u1 - u0)
      const w = 0.34 * sin(PI * min(1, max(0, t))) + 0.03
      const yy = M.topAt(min(M.uOut, max(M.uIn, u))) + 4.65 - ym
      c.lineTo(u - um, yy - w)
    }
    c.closePath(); c.fill()
  })
  ctx.save(); ctx.filter = 'blur(1.5px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()

  // 5. Crisp upper lash ribbon with tiny outer flick.
  const drawLashPath = c => {
    const N = 84
    c.beginPath()
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const u = M.uIn + t * (M.uOut - M.uIn)
      const thick = 0.24 + 1.88 * pow(sin(PI * pow(t, 0.86)), 1.0)
      const yy = M.topAt(u) + thick - yMid
      if (!i) c.moveTo(u - uMid, yy); else c.lineTo(u - uMid, yy)
    }
    // Gentle rounded outer corner (no needle hook).
    c.quadraticCurveTo(M.uOut + 0.45 - uMid, M.topAt(M.uOut) + 0.15 - yMid, M.uOut - 0.15 - uMid, M.topAt(M.uOut) - 0.32 - yMid)
    for (let i = N; i >= 0; i--) {
      const t = i / N
      const u = M.uIn + t * (M.uOut - M.uIn)
      const innerThick = 0.20 * sin(PI * min(1, t / 0.12))
      c.lineTo(u - uMid, M.topAt(u) - 0.32 - innerThick - yMid)
    }
    c.closePath()
  }
  tc.clearRect(0, 0, tmp.width, tmp.height)
  withEye(tc, c => { c.fillStyle = cfg.lashColor; drawLashPath(c); c.fill() })
  ctx.save(); ctx.globalAlpha = 0.45; ctx.filter = 'blur(1.2px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()
  withEye(ctx, c => { c.fillStyle = cfg.lashColor; drawLashPath(c); c.fill() })

  // 6. Soft rosy lower waterline + gentle outer-corner lash tint (clean, no detached ticks).
  withEye(ctx, (c, um, ym) => {
    c.fillStyle = 'rgba(216,108,130,0.42)'
    c.beginPath()
    const N = 64
    for (let i = 0; i <= N; i++) {
      const u = M.uIn + (i / N) * (M.uOut - M.uIn)
      c.lineTo(u - um, M.botAt(u) - 0.30 - ym)
    }
    for (let i = N; i >= 0; i--) {
      const u = M.uIn + (i / N) * (M.uOut - M.uIn)
      c.lineTo(u - um, M.botAt(u) + 0.12 - ym)
    }
    c.closePath(); c.fill()

    c.fillStyle = cfg.lashColor
    c.globalAlpha = 0.42
    c.beginPath()
    const uA = M.uIn + 0.55 * (M.uOut - M.uIn), uB = M.uOut - 0.3
    for (let i = 0; i <= 30; i++) {
      const t = i / 30, u = uA + t * (uB - uA)
      const w = 0.22 * sin(PI * pow(t, 0.75)) + 0.02
      const yy = M.botAt(u) - 0.24 - ym
      if (!i) c.moveTo(u - um, yy + w); else c.lineTo(u - um, yy + w)
    }
    for (let i = 30; i >= 0; i--) {
      const t = i / 30, u = uA + t * (uB - uA)
      const w = 0.22 * sin(PI * pow(t, 0.75)) + 0.02
      const yy = M.botAt(u) - 0.24 - ym
      c.lineTo(u - um, yy - w)
    }
    c.closePath(); c.fill()
    c.globalAlpha = 1.0
  })
}

function drawSoftBrow(ctx, id, sgn, tmp) {
  const B = MOE_CONFIG[id].brow
  if (!B) return
  const { x0, ppm } = MOE_BOUNDS
  const tc = tmp.getContext('2d')
  tc.clearRect(0, 0, tmp.width, tmp.height)
  const cx = 2 * B.m[0] - 0.5 * (B.p0[0] + B.p2[0])
  const cy = 2 * B.m[1] - 0.5 * (B.p0[1] + B.p2[1])
  const pt = t => {
    const it = 1 - t
    return [it * it * B.p0[0] + 2 * it * t * cx + t * t * B.p2[0], it * it * B.p0[1] + 2 * it * t * cy + t * t * B.p2[1]]
  }
  const N = 72, upper = [], lower = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const [x, y] = pt(t)
    const [x2, y2] = pt(min(1, t + 0.01)), [x1, y1p] = pt(max(0, t - 0.01))
    let dx = x2 - x1, dy = y2 - y1p
    const dl = hypot(dx, dy) || 1; dx /= dl; dy /= dl
    const nx = -dy, ny = dx
    const prof = t < 0.22 ? (0.72 + 0.28 * (t / 0.22)) : (0.16 + 0.84 * pow(max(0, (1 - t) / 0.78), 0.85))
    const w = max(0.04, B.half * prof)
    upper.push([(sgn * (x + nx * w) - x0) * ppm, (Y_TEX_TOP - (y + ny * w)) * ppm])
    lower.push([(sgn * (x - nx * w) - x0) * ppm, (Y_TEX_TOP - (y - ny * w)) * ppm])
  }
  tc.fillStyle = B.color
  tc.beginPath()
  tc.moveTo(upper[0][0], upper[0][1])
  for (const [px, py] of upper) tc.lineTo(px, py)
  for (let i = lower.length - 1; i >= 0; i--) tc.lineTo(lower[i][0], lower[i][1])
  tc.closePath(); tc.fill()

  ctx.save()
  ctx.filter = `blur(${B.blur}px)`; ctx.globalAlpha = B.alpha * 0.72; ctx.drawImage(tmp, 0, 0)
  ctx.filter = `blur(0.8px)`; ctx.globalAlpha = B.alpha * 0.82; ctx.drawImage(tmp, 0, 0)
  ctx.filter = 'none'; ctx.globalAlpha = B.alpha * 0.26; ctx.drawImage(tmp, 0, 0)
  ctx.restore()
}

function drawFaceMakeup(ctx, id, tmp) {
  const cfg = MOE_CONFIG[id]
  const { x0, ppm } = MOE_BOUNDS
  const tc = tmp.getContext('2d')
  const px = (x, y) => [(x - x0) * ppm, (Y_TEX_TOP - y) * ppm]

  // Blush.
  tc.clearRect(0, 0, tmp.width, tmp.height)
  {
    const b = cfg.blush
    for (const sgn of [-1, 1]) {
      const [cx, cy] = px(sgn * b.u, b.y)
      tc.save(); tc.translate(cx, cy); tc.scale(b.rx * ppm, b.ry * ppm)
      const g = tc.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, rgba(b.color, b.alpha))
      g.addColorStop(0.55, rgba(b.color, b.alpha * 0.6))
      g.addColorStop(1, rgba(b.color, 0))
      tc.fillStyle = g
      tc.beginPath(); tc.arc(0, 0, 1, 0, PI * 2); tc.fill()
      tc.restore()

      tc.strokeStyle = rgba(b.color, b.alpha * 0.5)
      tc.lineCap = 'round'; tc.lineWidth = 0.5 * ppm
      for (let k = -1; k <= 1; k++) {
        const ox = k * 4.2, oy = k * 1.1
        const [sx, sy] = px(sgn * b.u + ox - 1.1, b.y + oy - 1.7)
        const [ex, ey] = px(sgn * b.u + ox + 1.1, b.y + oy + 1.7)
        tc.beginPath(); tc.moveTo(sx, sy); tc.lineTo(ex, ey); tc.stroke()
      }
    }
    if (cfg.noseTip) {
      const nb = cfg.noseTip
      const [cx, cy] = px(0, nb.y), r = nb.r * ppm
      const g = tc.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, rgba(b.color, nb.blush)); g.addColorStop(1, rgba(b.color, 0))
      tc.fillStyle = g; tc.beginPath(); tc.arc(cx, cy, r, 0, PI * 2); tc.fill()
    }
  }
  ctx.save(); ctx.filter = 'blur(3px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()

  // h3 fresh tiny cute nose shadow.
  if (cfg.freshNose) {
    const ny = cfg.freshNose.y
    tc.clearRect(0, 0, tmp.width, tmp.height)
    const [cx, cy] = px(0, ny)
    tc.save(); tc.translate(cx, cy); tc.scale(1.25, 0.68)
    const g = tc.createRadialGradient(0, 0, 0, 0, 0, 3.4 * ppm)
    g.addColorStop(0, 'rgba(176,106,96,0.32)'); g.addColorStop(1, 'rgba(176,106,96,0)')
    tc.fillStyle = g; tc.beginPath(); tc.arc(0, 0, 3.4 * ppm, 0, PI * 2); tc.fill()
    tc.restore()
    for (const sgn of [-1, 1]) {
      const [nx, ny2] = px(sgn * 2.9, ny - 0.4)
      const ng = tc.createRadialGradient(nx, ny2, 0, nx, ny2, 1.15 * ppm)
      ng.addColorStop(0, 'rgba(150,82,74,0.34)'); ng.addColorStop(1, 'rgba(150,82,74,0)')
      tc.fillStyle = ng; tc.beginPath(); tc.arc(nx, ny2, 1.15 * ppm, 0, PI * 2); tc.fill()
    }
    ctx.save(); ctx.filter = 'blur(1.6px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()
  }
  // Soft painted anime nose shading (replaces geometric nose highlight stripe with gentle moe nose form).
  {
    tc.clearRect(0, 0, tmp.width, tmp.height)
    const ny = (cfg.freshNose ? cfg.freshNose.y : (cfg.noseTip ? cfg.noseTip.y : 1490))
    // Shadow on right side of nose bridge/tip (key light from left), soft & warm.
    const [sx, sy] = px(4.6, ny + 5.5)
    tc.save(); tc.translate(sx, sy); tc.scale(0.9, 2.6)
    const g = tc.createRadialGradient(0, 0, 0, 0, 0, 3.4 * ppm)
    g.addColorStop(0, 'rgba(186,110,106,0.20)'); g.addColorStop(1, 'rgba(186,110,106,0)')
    tc.fillStyle = g; tc.beginPath(); tc.arc(0, 0, 3.4 * ppm, 0, PI * 2); tc.fill()
    tc.restore()
    // Soft crescent shadow under nose tip.
    const [ux, uy] = px(0, ny - 1.3)
    tc.save(); tc.translate(ux, uy); tc.scale(1.6, 0.62)
    const ug = tc.createRadialGradient(0, 0, 0, 0, 0, 3.4 * ppm)
    ug.addColorStop(0, 'rgba(178,98,94,0.26)'); ug.addColorStop(1, 'rgba(178,98,94,0)')
    tc.fillStyle = ug; tc.beginPath(); tc.arc(0, 0, 3.4 * ppm, 0, PI * 2); tc.fill()
    tc.restore()
    ctx.save(); ctx.filter = 'blur(4.5px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()
  }

  // Glossy moe lips on all four.
  {
    const L = cfg.lip
    const [cx, cy] = px(L.x, L.y)
    const wPx = L.w * ppm, upH = 1.32 * ppm, lowH = 2.15 * ppm
    const lipCanvas = document.createElement('canvas')
    lipCanvas.width = ctx.canvas.width; lipCanvas.height = ctx.canvas.height
    const lc = lipCanvas.getContext('2d')
    lc.save(); lc.translate(cx, cy)
    const N = 64, up = [], lo = []
    for (let i = 0; i <= N; i++) {
      const t = i / N * 2 - 1, arch = max(0, 1 - t * t)
      const smile = 0.82 * ppm * t * t
      const cupid = 0.28 * ppm * exp(-pow(abs(t) - 0.33, 2) / 0.018)
      up.push([t * wPx, -(upH * pow(arch, 0.64) + cupid) - smile])
      lo.push([t * wPx, lowH * pow(arch, 0.78) - smile])
    }
    const pts = up.concat(lo.reverse())
    lc.beginPath(); lc.moveTo(pts[0][0], pts[0][1])
    for (const [x, y] of pts) lc.lineTo(x, y)
    lc.closePath()
    const grad = lc.createLinearGradient(0, -upH - 0.8 * ppm, 0, lowH)
    grad.addColorStop(0, '#c94f6e')
    grad.addColorStop(0.48, '#e87490')
    grad.addColorStop(1, '#f79eb0')
    lc.fillStyle = grad; lc.fill()
    lc.restore()

    const seamCanvas = document.createElement('canvas')
    seamCanvas.width = ctx.canvas.width; seamCanvas.height = ctx.canvas.height
    const sc = seamCanvas.getContext('2d')
    sc.save(); sc.translate(cx, cy); sc.beginPath()
    for (let i = 0; i <= N; i++) {
      const t = i / N * 2 - 1, arch = max(0, 1 - t * t)
      const x = t * wPx, y = -(0.30 * ppm) * arch - 0.82 * ppm * t * t
      if (!i) sc.moveTo(x, y); else sc.lineTo(x, y)
    }
    sc.strokeStyle = 'rgba(158,52,76,0.85)'; sc.lineWidth = 0.52 * ppm; sc.lineCap = 'round'; sc.stroke()
    sc.restore()

    ctx.save()
    ctx.filter = 'blur(1.8px)'; ctx.globalAlpha = 0.92; ctx.drawImage(lipCanvas, 0, 0)
    ctx.filter = 'blur(0.5px)'; ctx.globalAlpha = 0.62; ctx.drawImage(lipCanvas, 0, 0)
    ctx.filter = 'blur(1.5px)'; ctx.globalAlpha = 0.55; ctx.drawImage(seamCanvas, 0, 0)
    ctx.restore()

    const [gx, gy] = px(L.x - 1.7, L.y - 1.25)
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(-0.12); ctx.scale(1.9, 0.52)
    const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.35 * ppm)
    gg.addColorStop(0, 'rgba(255,244,247,0.62)'); gg.addColorStop(1, 'rgba(255,244,247,0)')
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, 1.35 * ppm, 0, PI * 2); ctx.fill()
    ctx.restore()
    const [ux, uy] = px(L.x + 1.4, L.y - 1.2)
    ctx.save()
    ctx.fillStyle = 'rgba(255,236,240,0.36)'
    ctx.beginPath(); ctx.arc(ux, uy, 0.55 * ppm, 0, PI * 2); ctx.fill()
    ctx.restore()
  }

  for (const sgn of [-1, 1]) drawSoftBrow(ctx, id, sgn, tmp)
}

// Closed-eye layer painted into the top texture band on a real clean skin patch.
// Band coordinates: horizontal line y = Y_SHUT_REF maps onto screen curve yShutD(u).
function drawClosedBand(ctx, id, base) {
  const cfg = MOE_CONFIG[id]
  const { x0, y1: baseY1, ppm } = MOE_BOUNDS
  const M = eyeMetrics(cfg)
  const uA = M.uIn - 16, uB = M.uOut + 16, widthMm = uB - uA
  const bandHalfH = 22 // band spans yShutRef +/- 22mm

  for (const sgn of [-1, 1]) {
    const xMinMm = sgn > 0 ? uA : -uB
    const dx = (xMinMm - x0) * ppm
    const dw = widthMm * ppm, dh = (bandHalfH * 2) * ppm
    // Copy real clean skin from forehead strip y in [1542, 1586] on the matching side.
    const srcX = (xMinMm - x0) * ppm
    const srcY = (baseY1 - 1586) * ppm
    const dy = (Y_TEX_TOP - (Y_SHUT_REF + bandHalfH)) * ppm
    ctx.drawImage(base, srcX, srcY, dw, dh, dx, dy, dw, dh)

    // Local band transform centred at (sgn * uMid, Y_SHUT_REF): +X outward, +Y up.
    const withBand = (c, fn) => {
      c.save()
      c.translate((sgn * M.uMid - x0) * ppm, (Y_TEX_TOP - Y_SHUT_REF) * ppm)
      c.scale(sgn * ppm, -ppm)
      fn(c)
      c.restore()
    }
    const tmp = document.createElement('canvas')
    tmp.width = ctx.canvas.width; tmp.height = ctx.canvas.height
    const tc = tmp.getContext('2d')

    // Soft eyelid fold warmth above closed lash.
    tc.clearRect(0, 0, tmp.width, tmp.height)
    withBand(tc, c => {
      c.strokeStyle = 'rgba(205,128,148,0.22)'
      c.lineWidth = 3.0; c.lineCap = 'round'
      c.beginPath()
      for (let i = 0; i <= 40; i++) {
        const u = M.uIn + (i / 40) * (M.uOut - M.uIn)
        if (!i) c.moveTo(u - M.uMid, 2.6); else c.lineTo(u - M.uMid, 2.6)
      }
      c.stroke()
    })
    ctx.save(); ctx.filter = 'blur(7px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()

    // Closed lash ribbon (crisp) with gentle thickness arch & tiny outer flick.
    const lashPath = c => {
      const N = 72
      c.beginPath()
      for (let i = 0; i <= N; i++) {
        const t = i / N, u = M.uIn + t * (M.uOut - M.uIn)
        const th = 0.34 + 1.05 * pow(sin(PI * pow(t, 0.85)), 0.9)
        const yy = th
        if (!i) c.moveTo(u - M.uMid, yy); else c.lineTo(u - M.uMid, yy)
      }
      c.quadraticCurveTo(M.uOut - M.uMid + 0.55, 0.55, M.uOut - M.uMid + 0.7, 0.35)
      c.quadraticCurveTo(M.uOut - M.uMid + 0.3, -0.35, M.uOut - M.uMid, -0.85)
      for (let i = N; i >= 0; i--) {
        const u = M.uIn + (i / N) * (M.uOut - M.uIn)
        c.lineTo(u - M.uMid, -0.85)
      }
      c.closePath()
    }
    tc.clearRect(0, 0, tmp.width, tmp.height)
    withBand(tc, c => { c.fillStyle = cfg.lashColor; lashPath(c); c.fill() })
    ctx.save(); ctx.globalAlpha = 0.45; ctx.filter = 'blur(1.2px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()
    withBand(ctx, c => { c.fillStyle = cfg.lashColor; lashPath(c); c.fill() })

    // Soft closed crease line above lash.
    tc.clearRect(0, 0, tmp.width, tmp.height)
    withBand(tc, c => {
      c.strokeStyle = 'rgba(142,88,104,0.28)'; c.lineWidth = 0.55; c.lineCap = 'round'
      c.beginPath()
      for (let i = 0; i <= 32; i++) {
        const u = M.uIn + 2.0 + (i / 32) * (M.uOut - M.uIn - 3.0)
        if (!i) c.moveTo(u - M.uMid, 4.4); else c.lineTo(u - M.uMid, 4.4)
      }
      c.stroke()
    })
    ctx.save(); ctx.filter = 'blur(1.6px)'; ctx.drawImage(tmp, 0, 0); ctx.restore()
  }
}

const texCache = new Map()
export function buildMoeFaceTexture(id) {
  if (texCache.has(id)) return texCache.get(id)
  const base = baseReady.get(id)
  if (!base) throw new Error('Moe face base texture not preloaded for hero ' + id)

  const canvas = document.createElement('canvas')
  canvas.width = base.width
  canvas.height = (Y_TEX_TOP - MOE_BOUNDS.y0) * MOE_BOUNDS.ppm
  const ctx = canvas.getContext('2d')
  ctx.drawImage(base, 0, (Y_TEX_TOP - MOE_BOUNDS.y1) * MOE_BOUNDS.ppm)

  drawClosedBand(ctx, id, base)

  const tmp = document.createElement('canvas')
  tmp.width = canvas.width; tmp.height = canvas.height

  drawFaceMakeup(ctx, id, tmp)
  for (const sgn of [-1, 1]) drawEyeSide(ctx, id, sgn, tmp)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = srgb
  tex.flipY = true
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  texCache.set(id, tex)
  return tex
}

const MF_COMMON = /* glsl */`
uniform sampler2D moeFaceTex;
uniform vec4 moeEyeU, moeIris, moeLip, moeOver, moeJyA, moeJyB;
uniform vec4 moeTopA, moeBotA, moeShutA;
uniform vec3 moeTopB, moeBotB, moeShutB;
uniform vec3 moeHairTint;
uniform float moeEyeExp, moeSkinExp, moeHairExp, moeHairSat, moeBandY, moeIsJy;

float mfSat(float x) { return clamp(x, 0.0, 1.0); }
float mfSm(float a, float b, float x) { float t = mfSat((x - a) / (b - a)); return t * t * (3.0 - 2.0 * t); }

// Catmull-Rom through 5 control values (a = c0..c3, b.x = c4).
float mfCurve5(float t, vec4 a, vec3 b) {
  float x = clamp(t, 0.0, 1.0) * 4.0;
  float s = min(floor(x), 3.0);
  float f = clamp(x - s, 0.0, 1.0);
  float p0, p1, p2, p3;
  if (s < 0.5) { p0 = a.x; p1 = a.x; p2 = a.y; p3 = a.z; }
  else if (s < 1.5) { p0 = a.x; p1 = a.y; p2 = a.z; p3 = a.w; }
  else if (s < 2.5) { p0 = a.y; p1 = a.z; p2 = a.w; p3 = b.x; }
  else { p0 = a.z; p1 = a.w; p2 = b.x; p3 = b.x; }
  return 0.5 * ((2.0 * p1) + (-p0 + p2) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f * f + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * f * f * f);
}
`

const MF_FRAG_RUN = /* glsl */`
{
  float mfU = abs(lockP.x);
  float mfY = lockP.y;
  float mfSgn = lockP.x < 0.0 ? -1.0 : 1.0;
  float mfAA = max(0.28, dcPixel * 0.85);

  float mfCloseRaw = moeIsJy > 0.5 ? max(dcGaze.z, moeJyB.w) : dcGaze.z;

  float mfTU = mfSat((mfU - moeEyeU.x) / max(1.0, moeEyeU.y - moeEyeU.x));
  float yTopD = mfCurve5(mfTU, moeTopA, moeTopB);
  float yBotD = mfCurve5(mfTU, moeBotA, moeBotB);
  float yShutD = mfCurve5(mfTU, moeShutA, moeShutB);

  // Open lookup: identity plus interior-only gaze offset (window vanishes on all lash lines).
  float wGX = mfSm(moeEyeU.x + 1.5, moeEyeU.x + 5.5, mfU) * (1.0 - mfSm(moeEyeU.y - 5.5, moeEyeU.y - 1.5, mfU));
  float wGY = mfSm(yBotD - 0.5, yBotD + 2.8, mfY) * (1.0 - mfSm(yTopD - 3.2, yTopD - 0.5, mfY));
  float wG = wGX * wGY;
  vec2 gDir = clamp(dcGaze.xy, vec2(-3.0), vec2(3.0));
  float xOpenSrc = lockP.x - (gDir.x * 0.62) * wG;
  float yOpenSrc = mfY - (gDir.y * 0.45) * wG;
  vec3 mfOpenCol = texture2D(moeFaceTex, (vec2(xOpenSrc, yOpenSrc) - moeOver.xy) / moeOver.zw).rgb;

  // Closed lookup: closed band line sweeps from just above upper lash down to yShutD.
  float sweepT = mfSm(0.0, 0.90, mfCloseRaw);
  float ySweepLine = mix(yTopD + 2.0, yShutD, sweepT);
  float yBandSample = moeEyeU.z + (mfY - ySweepLine);
  vec3 mfClosedCol = texture2D(moeFaceTex, (vec2(lockP.x, yBandSample) - moeOver.xy) / moeOver.zw).rgb;

  // Localise closed-lid blend strictly to eye/lid window. Spatial wipe boundary sits inside the dark
  // closed lash ribbon, so below the sweep line the open eye stays fully opaque (zero ghosting).
  float mfBlinkU = mfSm(moeEyeU.x - 6.0, moeEyeU.x - 1.0, mfU) * (1.0 - mfSm(moeEyeU.y + 1.0, moeEyeU.y + 6.0, mfU));
  float mfBlinkY = mfSm(min(yBotD, yShutD) - 6.5, min(yBotD, yShutD) - 1.5, mfY) * (1.0 - mfSm(yTopD + 2.5, yTopD + 7.5, mfY));
  float mfWipe = mfSm(ySweepLine - 0.62, ySweepLine + 0.62, mfY) * mfSm(0.0, 0.06, mfCloseRaw);
  float mfEndFade = mfSm(0.86, 0.99, mfCloseRaw);
  float mfCloseBlend = max(mfWipe, mfEndFade);
  float mfCloseMask = mfCloseBlend * mfBlinkU * mfBlinkY;
  vec3 mfCol = mix(mfOpenCol, mfClosedCol, mfCloseMask);

  // Open eye interior mask for jewel lighting (fades out as closed lid covers).
  float mfEyeSide = mfSm(moeEyeU.x - 0.8, moeEyeU.x + 0.5, mfU) * (1.0 - mfSm(moeEyeU.y - 0.5, moeEyeU.y + 0.8, mfU));
  float mfOpenY = mfSm(yBotD - mfAA, yBotD + mfAA, mfY) * (1.0 - mfSm(yTopD - mfAA, yTopD + mfAA, mfY));
  float mfEyeMask = mfOpenY * mfEyeSide * (1.0 - mfCloseMask);

  // Face weight on true skin surface (foreground hair meshes occlude via depth buffer).
  float mfOnSkinZ = 1.0 - mfSm(3.0, 7.5, lockP.z - bridge);
  float mfFaceZone = mfSm(1404.0, 1418.0, mfY) * (1.0 - mfSm(1568.0, 1582.0, mfY)) * (1.0 - mfSm(56.0, 64.0, mfU));
  float mfEyeRegion = mfSm(moeEyeU.x - 7.0, moeEyeU.x - 0.5, mfU) * (1.0 - mfSm(moeEyeU.y + 0.5, moeEyeU.y + 7.0, mfU))
                    * mfSm(min(yBotD, yShutD) - 5.5, min(yBotD, yShutD) - 1.0, mfY)
                    * (1.0 - mfSm(yTopD + 4.5, yTopD + 8.5, mfY)) * mfOnSkinZ;
  float mfNoseZone = (1.0 - mfSm(8.5, 13.0, mfU)) * mfSm(1474.0, 1481.0, mfY) * (1.0 - mfSm(1516.0, 1524.0, mfY));
  float moeFaceW = mfFaceZone * clamp(max(mfSm(0.06, 0.48, faceArea), max(mfEyeRegion, mfNoseZone)), 0.0, 1.0);

  // Cute small mouth opening on lips when expression opens mouth.
  float mfPartRaw = moeIsJy > 0.5 ? max(dcMood.x, moeJyA.x * 1.15) : dcMood.x;
  float mfPart = mfSm(0.20, 0.78, mfPartRaw);
  if (mfPart > 0.002) {
    vec2 mfMp = vec2((lockP.x - moeLip.x) / (moeLip.z * 0.58), (lockP.y - moeLip.y) / (0.50 + 2.85 * mfPart));
    float mfMouthR = length(mfMp);
    float mfMouthMask = (1.0 - mfSm(0.88 - mfAA * 0.2, 1.0, mfMouthR)) * mfPart * moeFaceW;
    vec3 mfInside = mix(vec3(0.14, 0.03, 0.05), vec3(0.44, 0.10, 0.14), mfSm(0.4, -0.7, mfMp.y));
    float mfTeeth = (1.0 - mfSm(0.26, 0.46, abs(mfMp.y + 0.68))) * (1.0 - mfSm(0.5, 0.85, abs(mfMp.x))) * mfSm(0.32, 0.6, mfPart);
    vec3 mfMouthCol = mix(mfInside, vec3(0.78, 0.70, 0.68), mfTeeth * 0.8);
    mfCol = mix(mfCol, mfMouthCol, clamp(mfMouthMask * 0.92, 0.0, 1.0));
  }

  // Unified gentle porcelain wrap lighting (no skin/eye seam at lash line).
  float mfEyeGlow = mfSm(moeEyeU.x - 2.0, moeEyeU.x + 4.0, mfU) * (1.0 - mfSm(moeEyeU.y - 4.0, moeEyeU.y + 2.0, mfU))
                 * mfSm(yBotD - 2.5, yBotD + 2.5, mfY) * (1.0 - mfSm(yTopD - 2.5, yTopD + 2.5, mfY)) * (1.0 - mfCloseMask);
  vec3 mfFaceCol = mfCol * (1.0 + 0.06 * mfEyeGlow * moeEyeExp);

  vec3 mfN = normalize(mix(normalize(vNormal), normal, 0.28));
  float mfDirE = 0.0;
  #if NUM_DIR_LIGHTS > 0
    mfDirE += dot(directionalLights[0].color, vec3(0.2126, 0.7152, 0.0722));
  #endif
  #if NUM_DIR_LIGHTS > 1
    mfDirE += dot(directionalLights[1].color, vec3(0.2126, 0.7152, 0.0722)) * 0.4;
  #endif
  float mfRel = clamp(mfDirE / 3.6, 0.38, 1.45);
  vec3 mfFrontDir = normalize(vec3(-0.30, 0.40, 0.86));
  vec3 mfKeyDir = normalize(mix(normalize(key37), mfFrontDir, 0.62));
  vec3 mfFillDir = normalize(mix(normalize(fill37), mfFrontDir, 0.45));
  float mfWrapK = mfSm(-0.55, 0.95, dot(mfN, mfKeyDir));
  float mfWrapF = mfSm(-0.6, 0.95, dot(mfN, mfFillDir));
  float mfTerm = clamp(0.90 + 0.07 * mfWrapK + 0.04 * mfWrapF, 0.87, 1.02);
  vec3 mfTint = mix(vec3(0.98, 0.95, 0.99), vec3(1.02, 1.0, 1.0), mfSm(0.88, 1.0, mfTerm));
  float mfLightScale = mfTerm * clamp(0.80 + 0.20 * mfRel, 0.85, 1.12) * 1.02 * moeSkinExp;
  vec3 mfFaceLit = mfFaceCol * mfTint * mfLightScale;
  float mfUnderJaw = (1.0 - mfSm(1428.0, 1452.0, mfY)) * (1.0 - mfSm(36.0, 58.0, mfU));
  mfFaceLit *= 1.0 - 0.10 * mfUnderJaw;
  vec3 mfV = normalize(vViewPosition);
  float mfSpec = pow(max(0.0, dot(mfN, normalize(mfV + normalize(fill37)))), 38.0);
  mfFaceLit += mfFaceCol * mfSpec * 0.006;

  // Hair colour & anisotropic band.
  float mfHairMask = portrait * mfSm(1404.0, 1424.0, lockP.y) * (1.0 - mfSm(104.0, 124.0, mfU)) * (1.0 - mfSm(0.14, 0.40, skinChroma));
  mfHairMask *= (1.0 - moeFaceW);
  vec3 mfHp = max(pigment, vec3(0.0)) * moeHairTint;
  float mfHL = max(mfHp.r, max(mfHp.g, mfHp.b));
  mfHp = mix(vec3(mfHL), mfHp, moeHairSat);
  float mfHWrap = mfSm(-0.65, 0.95, dot(mfN, normalize(key37)));
  vec3 mfHairLit = mfHp * mix(vec3(0.78, 0.76, 0.92), vec3(1.16, 1.12, 1.08), mfHWrap);
  mfHairLit *= (0.72 + 0.32 * mfRel) * moeHairExp;
  float mfBand = exp(-pow((lockP.y - moeBandY + 0.0018 * lockP.x * lockP.x) / 7.0, 2.0)) * mfHairMask;
  mfHairLit += (0.12 + sqrt(max(mfHp, vec3(0.0)))) * mfBand * vec3(0.08, 0.08, 0.10) * mfRel;
  mfHairLit += mfHp * vec3(0.45, 0.50, 0.72) * pow(graze, 3.0) * 0.42;

  outgoingLight = mix(outgoingLight, mfHairLit, clamp(mfHairMask, 0.0, 1.0));
  outgoingLight = mix(outgoingLight, mfFaceLit, clamp(moeFaceW, 0.0, 1.0));

  ocular37 = clamp(mfEyeGlow, 0.0, 1.0);
}
`

export function installMoeFace(shader, id, jyState = null) {
  const cfg = MOE_CONFIG[id]
  const faceTex = buildMoeFaceTexture(id)
  const { x0, y0, x1 } = MOE_BOUNDS
  const M = eyeMetrics(cfg)

  shader.uniforms.moeFaceTex = { value: faceTex }
  shader.uniforms.moeEyeU = { value: [M.uIn, M.uOut, Y_SHUT_REF, (Y_TEX_TOP - y0)] }
  shader.uniforms.moeIris = { value: [M.uIrisC, M.yIrisC, M.rxI, M.ryI] }
  shader.uniforms.moeLip = { value: [cfg.lip.x, cfg.lip.y, cfg.lip.w, 0] }
  // moeOver.zw is UV denominator in mm: width mm and total canvas height in mm.
  shader.uniforms.moeOver = { value: [x0, y0, x1 - x0, Y_TEX_TOP - y0] }
  shader.uniforms.moeTopA = { value: cfg.top5.slice(0, 4) }
  shader.uniforms.moeTopB = { value: [cfg.top5[4], 0, 0] }
  shader.uniforms.moeBotA = { value: cfg.bot5.slice(0, 4) }
  shader.uniforms.moeBotB = { value: [cfg.bot5[4], 0, 0] }
  shader.uniforms.moeShutA = { value: cfg.shut5.slice(0, 4) }
  shader.uniforms.moeShutB = { value: [cfg.shut5[4], 0, 0] }
  shader.uniforms.moeHairTint = { value: Array.from(cfg.hairTint) }
  shader.uniforms.moeEyeExp = { value: cfg.eyeExposure }
  shader.uniforms.moeSkinExp = { value: cfg.skinExposure }
  shader.uniforms.moeHairExp = { value: cfg.hairExposure }
  shader.uniforms.moeHairSat = { value: cfg.hairSat }
  shader.uniforms.moeBandY = { value: cfg.bandY }
  shader.uniforms.moeIsJy = { value: id === 2 ? 1 : 0 }
  shader.uniforms.moeJyA = { value: jyState ? jyState.A : new Float32Array(4) }
  shader.uniforms.moeJyB = { value: jyState ? jyState.B : new Float32Array(4) }

  // Short-circuit legacy procedural eye/lip painting so our painted canvas art stays clean.
  let fs = shader.fragmentShader
  const sig = 'inout vec3 shine,float fade,vec3 V37,vec3 key37,vec3 fill37,float power37,inout float ocular37){\n  float x=abs(p.x),y=p.y;'
  if (fs.includes(sig)) {
    fs = fs.replace(sig, sig.replace('float x=abs(p.x),y=p.y;', 'return base;\n  float x=abs(p.x),y=p.y;'))
  } else {
    const plain = 'inout vec3 shine,float fade){\n  float x=abs(p.x),y=p.y;'
    if (fs.includes(plain)) fs = fs.replace(plain, plain.replace('float x=abs(p.x),y=p.y;', 'return base;\n  float x=abs(p.x),y=p.y;'))
  }

  fs = MF_COMMON + '\n' + fs
  if (!fs.includes('#include <opaque_fragment>')) throw new Error('Moe face: missing opaque_fragment anchor')
  fs = fs.replace('#include <opaque_fragment>', `${MF_FRAG_RUN}\n#include <opaque_fragment>`)
  shader.fragmentShader = fs
  return shader
}
