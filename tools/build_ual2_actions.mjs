// Full-body UAL2 (CC0) -> Silver Girls combat & extra clip build pipeline.
// - Replaces the 9 cb_* clips inside each girl GLB with full-body retargeted UAL2 moves (total stays 60)
// - Emits actors/silver-extra-clips-data.js (7 extra full-body clips: Consume, Jump Start/Air/Land,
//   LayToIdle getup, Shield Break stagger, Melee Hook bash) WITHOUT changing GLB animation counts
// - Reloads packed GLBs to measure per-girl physical weapon-tip velocity peaks -> silver-clip-markers.js
// - Preserves all non-cb GLB animation bytes; backs up originals once to raw/pre_ual2_fullbody/
import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {
  SkeletonData, UAL2_CB_SPECS, UAL2_EXTRA_SPECS,
  createTargetRigInfo, captureGripQuats, retargetSpecToTracks
} from './ual2_fullbody_retarget.mjs'

const SRC_GLB = 'third_party/ual2/UAL2_Standard.glb'
const BAK_DIR = 'assets/silver-girls/raw/pre_ual2_fullbody'
fs.mkdirSync(BAK_DIR, { recursive: true })
const MANIFEST = JSON.parse(fs.readFileSync('assets/silver-girls/manifest.json', 'utf8'))

// Patch extra spec slice windows per native mannequin verification
const EXTRA_SPECS = UAL2_EXTRA_SPECS.map(s => {
  if (s.name === 'ual_jump_start') return { ...s, t0: 0, t1: 0.32, outDur: 0.32, isJump: true, handRefClip: 'NinjaJump_Start' }
  if (s.name === 'ual_land') return { ...s, t0: 0.08, t1: 0.62, outDur: 0.54, isJump: true, handRefClip: 'NinjaJump_Land' }
  if (s.name === 'ual_consume') return { ...s, t0: 0.08, t1: 1.2, outDur: 1.12 }
  return s
})

const srcData = new SkeletonData(SRC_GLB)

// GLB packer replacing cb_* by animation name (existing non-cb animations untouched)
function packGlbReplaceCb(filePath, clips) {
  const buf = fs.readFileSync(filePath)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen))
  const binOff = 20 + jsonLen
  const binLen = buf.readUInt32LE(binOff)
  const oldBin = buf.subarray(binOff + 8, binOff + 8 + binLen)
  const nodeIdxByName = new Map(json.nodes.map((n, i) => [n.name, i]))

  const builtByName = new Map()
  const parts = []
  let cursor = oldBin.length
  const push = b => { parts.push(b); cursor += b.length }
  const align = () => { while (cursor % 4 !== 0) push(Buffer.from([0])) }
  const addView = b => {
    align()
    const byteOffset = cursor
    push(b)
    json.bufferViews.push({ buffer: 0, byteOffset, byteLength: b.length })
    return json.bufferViews.length - 1
  }
  const addAcc = (v, type, count, mn, mx) => {
    const a = { bufferView: v, componentType: 5126, count, type }
    if (mn) a.min = mn
    if (mx) a.max = mx
    json.accessors.push(a)
    return json.accessors.length - 1
  }

  for (const c of clips) {
    const timesBuf = Buffer.from(c.times.buffer, c.times.byteOffset, c.times.byteLength)
    const tView = addView(timesBuf)
    const tAcc = addAcc(tView, 'SCALAR', c.times.length, [0], [c.duration])
    const samplers = [], channels = []
    for (const tr of c.tracks) {
      const ni = nodeIdxByName.get(tr.nodeName)
      if (ni === undefined) throw new Error(`Missing node ${tr.nodeName} in ${filePath}`)
      const vb = Buffer.from(tr.values.buffer, tr.values.byteOffset, tr.values.byteLength)
      const view = addView(vb)
      const isR = tr.path === 'rotation'
      const acc = addAcc(view, isR ? 'VEC4' : 'VEC3', vb.length / (isR ? 16 : 12))
      const si = samplers.length
      samplers.push({ input: tAcc, output: acc, interpolation: 'LINEAR' })
      channels.push({ sampler: si, target: { node: ni, path: tr.path } })
    }
    builtByName.set(c.name, {
      name: c.name, samplers, channels,
      extras: { label: c.label, loop: !!c.loop, note: 'Quaternius UAL2 CC0 full-body directional retarget with gentle floor guard and calibrated grip', source: 'Quaternius UAL2 CC0 full-body retarget' }
    })
  }
  json.animations = json.animations.map(a => builtByName.get(a.name) || a)
  if (json.animations.length !== 60) throw new Error(`Animation count ${json.animations.length} != 60 in ${filePath}`)

  align()
  const fullBin = Buffer.concat([oldBin, ...parts])
  const newBin = compactGlbBinary(json, fullBin)
  json.buffers[0].byteLength = newBin.length
  let jBuf = Buffer.from(JSON.stringify(json), 'utf8')
  const pj = (4 - (jBuf.length % 4)) % 4
  if (pj) jBuf = Buffer.concat([jBuf, Buffer.alloc(pj, 0x20)])
  const pb = (4 - (newBin.length % 4)) % 4
  const bData = pb ? Buffer.concat([newBin, Buffer.alloc(pb, 0)]) : newBin
  const total = 28 + jBuf.length + bData.length
  const out = Buffer.alloc(total)
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8)
  out.writeUInt32LE(jBuf.length, 12); out.writeUInt32LE(0x4e4f534a, 16)
  jBuf.copy(out, 20)
  out.writeUInt32LE(bData.length, 20 + jBuf.length); out.writeUInt32LE(0x004e4942, 24 + jBuf.length)
  bData.copy(out, 28 + jBuf.length)
  fs.writeFileSync(filePath + '.tmp', out)
  fs.renameSync(filePath + '.tmp', filePath)
}

// Drop orphaned accessors/bufferViews from previous cb_* replacements so repeated bakes never grow the GLB.
// Non-cb animation samples, meshes, skins and textures keep byte-identical data, tightly repacked 4-byte aligned.
function compactGlbBinary(json, fullBin) {
  const accs = json.accessors || [], bvs = json.bufferViews || []
  for (const a of accs) if (a.sparse) return fullBin // safety fallback: never touch sparse accessor layouts
  const usedAcc = new Set()
  for (const an of (json.animations || [])) for (const s of an.samplers) { usedAcc.add(s.input); usedAcc.add(s.output) }
  for (const m of (json.meshes || [])) for (const p of m.primitives) {
    if (p.indices !== undefined) usedAcc.add(p.indices)
    for (const v of Object.values(p.attributes || {})) usedAcc.add(v)
    for (const t of (p.targets || [])) for (const v of Object.values(t)) usedAcc.add(v)
  }
  for (const s of (json.skins || [])) if (s.inverseBindMatrices !== undefined) usedAcc.add(s.inverseBindMatrices)

  const keptAcc = [...usedAcc].filter(i => Number.isInteger(i)).sort((a, b) => a - b)
  const accMap = new Map(keptAcc.map((old, idx) => [old, idx]))
  json.accessors = keptAcc.map(i => accs[i])
  for (const an of (json.animations || [])) for (const s of an.samplers) { s.input = accMap.get(s.input); s.output = accMap.get(s.output) }
  for (const m of (json.meshes || [])) for (const p of m.primitives) {
    if (p.indices !== undefined) p.indices = accMap.get(p.indices)
    for (const k of Object.keys(p.attributes || {})) p.attributes[k] = accMap.get(p.attributes[k])
    for (const t of (p.targets || [])) for (const k of Object.keys(t)) t[k] = accMap.get(t[k])
  }
  for (const s of (json.skins || [])) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = accMap.get(s.inverseBindMatrices)

  const usedBV = new Set()
  for (const a of json.accessors) if (a.bufferView !== undefined) usedBV.add(a.bufferView)
  for (const im of (json.images || [])) if (im.bufferView !== undefined) usedBV.add(im.bufferView)
  const keptBV = [...usedBV].filter(i => Number.isInteger(i)).sort((a, b) => a - b)
  const bvMap = new Map(keptBV.map((old, idx) => [old, idx]))

  const chunks = []
  let off = 0
  json.bufferViews = keptBV.map(i => {
    const bv = { ...bvs[i] }
    const byteOffset = bv.byteOffset || 0
    const slice = fullBin.subarray(byteOffset, byteOffset + bv.byteLength)
    while (off % 4) { chunks.push(Buffer.from([0])); off++ }
    chunks.push(slice)
    bv.byteOffset = off
    off += slice.length
    return bv
  })
  for (const a of json.accessors) if (a.bufferView !== undefined) a.bufferView = bvMap.get(a.bufferView)
  for (const im of (json.images || [])) if (im.bufferView !== undefined) im.bufferView = bvMap.get(im.bufferView)
  return Buffer.concat(chunks)
}

// 1. Bake & pack 9 cb_* per girl
for (const meta of MANIFEST.characters) {
  const rel = meta.glb.replace(/^\.\//, '')
  const bak = path.join(BAK_DIR, path.basename(rel))
  if (!fs.existsSync(bak)) fs.copyFileSync(rel, bak)
  const tData = new SkeletonData(rel)
  const rig = createTargetRigInfo(tData, meta.weapon || (meta.id === 2 ? 'staff' : meta.id === 5 ? 'scepter' : meta.id === 4 ? 'gearsaw' : 'rapier'))
  const grip = captureGripQuats(tData)
  const baked = UAL2_CB_SPECS.map(s => retargetSpecToTracks(srcData, tData, rig, s, grip, { fps: 30 }))
  packGlbReplaceCb(rel, baked)
  console.log(`Packed full-body cb_* into ${rel} (${(fs.statSync(rel).size / 1048576).toFixed(2)} MB)`)
}

// 2. Bake extra clips on reference girl1 skeleton -> compact base64 data module
{
  const refMeta = MANIFEST.characters.find(c => c.id === 1)
  const tData = new SkeletonData(refMeta.glb.replace(/^\.\//, ''))
  const rig = createTargetRigInfo(tData, 'rapier')
  const grip = captureGripQuats(tData)
  const extras = EXTRA_SPECS.map(s => retargetSpecToTracks(srcData, tData, rig, s, grip, { fps: 24 }))
  const hipsIdx = rig.hips
  const b64 = f32 => {
    const u8 = Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength)
    return u8.toString('base64')
  }
  const compact = extras.map(c => {
    // Keep rotation tracks for bones whose rotation deviates from rest (max angle > 0.008 rad)
    const tracks = []
    for (const t of c.tracks) {
      if (t.path === 'translation') {
        // Store hips local Y ratio-normalized so installer scales per rig rest height
        const normVals = new Float32Array(t.values.length)
        for (let i = 0; i < t.values.length; i += 3) {
          normVals[i] = t.values[i]; normVals[i + 1] = t.values[i + 1]; normVals[i + 2] = t.values[i + 2]
        }
        tracks.push({ n: t.nodeName, p: 1, d: b64(t.values), f: 3 })
      } else {
        // Skip finger bones to keep data lean (runtime applies clean grip separately if needed)
        if (/^(Thumb|Index|Middle|Ring|Pinky)\d+_/.test(t.n || t.nodeName)) continue
        const trName = t.nodeName
        if (/^(Thumb|Index|Middle|Ring|Pinky)\d+_/.test(trName)) continue
        tracks.push({ n: trName, p: 0, d: b64(t.values), f: 4 })
      }
    }
    return { name: c.name, duration: c.duration, loop: c.loop, times: b64(c.times), tracks }
  })
  const js = [
    '// AUTO-GENERATED by tools/build_ual2_actions.mjs from Quaternius UAL2 (CC0) full-body retarget.',
    'export const SILVER_EXTRA_CLIPS = ' + JSON.stringify(compact),
    'export const EXTRA_REF_HIPS_LOCAL_Y = ' + JSON.stringify(tData.restT[hipsIdx].y)
  ].join('\n') + '\n'
  fs.writeFileSync('actors/silver-extra-clips-data.js', js)
  console.log(`Wrote actors/silver-extra-clips-data.js (${(js.length / 1024).toFixed(0)} KB, ${compact.length} extra clips)`)
}

// 3. Reload packed GLBs in browser to measure per-girl physical weapon-tip velocity peaks
const PORT = Number(process.env.BUILD_UAL2_PORT || 8202)
const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('server timeout')), 10000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(t); resolve() } })
  server.on('error', reject)
})
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist']
})
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
  await labs(page)
  page.setDefaultTimeout(0)
  await page.goto(`http://127.0.0.1:${PORT}/expression-lab.html`, { waitUntil: 'domcontentloaded' })
  const markers = await page.evaluate(async (manifest) => {
    const { loadStaticGlb } = await import('/actors/glb-static.js')
    const { SilverActor } = await import('/silver/actor.js')
    const { SILVER_ROSTER } = await import('/silver/roster.js')
    const out = {}
    const names = ['cb_slash1', 'cb_slash2', 'cb_slash3', 'cb_heavy', 'cb_thrust']
    const rev = Date.now()
    for (const meta of manifest.characters) {
      const res = await loadStaticGlb(`${meta.glb}?rev=${rev}`, { metalness: 0.05, roughness: 0.88, npr: false })
      if (res.clips.length !== 60) throw new Error(`girl${meta.id} clips=${res.clips.length} != 60`)
      const sa = new SilverActor(meta, SILVER_ROSTER.find(r => r.id === meta.id), res, { ring: false })
      sa.player.paused = true
      const wg = sa.weaponInfo.group
      out[meta.id] = {}
      for (const cn of names) {
        const clip = sa.player.clips[cn]
        sa.player.play(cn, 0); sa.player.paused = true
        const N = 300, pts = []
        for (let k = 0; k <= N; k++) {
          sa.player.time = (k / N) * clip.duration * 0.9995
          sa.player._apply()
          sa.outer.updateMatrixWorld(true)
          pts.push(wg.localToWorld(wg.position.clone().set(0, 0.85, 0)))
        }
        let bestK = 2, bestV = -1
        for (let k = 4; k < N * 0.85; k++) {
          const ph = (k - 0.5) / N
          if (ph < 0.08 || ph > 0.75) continue
          const v = pts[k].distanceTo(pts[k - 1])
          if (v > bestV) { bestV = v; bestK = k }
        }
        out[meta.id][cn] = +(bestK / N).toFixed(4)
      }
    }
    return out
  }, MANIFEST)
  fs.writeFileSync('actors/silver-clip-markers.js', `// AUTO-GENERATED by tools/build_ual2_actions.mjs — measured weapon-tip velocity peak phases per girl.\nexport const GIRL_ATTACK_MARKERS = ${JSON.stringify(markers, null, 2)}\n`)
  console.log('Updated silver-clip-markers.js:', JSON.stringify(markers))
} finally {
  await browser.close()
  server.kill()
}
