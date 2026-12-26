// One-command reproducible rebake & GLB pack of the 9 cb_* combat clips for the 5 Silver Girls.
// Replaces ONLY cb_* animations; all other 51 animations keep their exact binary data & indices.
// Backs up originals once to assets/silver-girls/raw/pre_cb_ik_rebake/.
// After packing, reloads each GLB and measures physical blade/staff-tip velocity peak phases per girl
// to emit actors/silver-clip-markers.js for exact per-character hit-frame alignment.
import { labs } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const MANIFEST = JSON.parse(fs.readFileSync('assets/silver-girls/manifest.json', 'utf8'))
const BAK_DIR = 'assets/silver-girls/raw/pre_cb_ik_rebake'
fs.mkdirSync(BAK_DIR, { recursive: true })

function b64ToBuf(s) { return Buffer.from(s, 'base64') }

function packGlb(filePath, bakedSer) {
  const buf = fs.readFileSync(filePath)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen))
  const binChunkOff = 20 + jsonLen
  const binLen = buf.readUInt32LE(binChunkOff)
  const oldBin = buf.subarray(binChunkOff + 8, binChunkOff + 8 + binLen)
  const nodeIdxByName = new Map(json.nodes.map((n, i) => [n.name, i]))

  json.animations = json.animations.filter(a => !a.name.startsWith('cb_'))
  const parts = []
  let appendCursor = oldBin.length
  const pushBytes = b => { parts.push(b); appendCursor += b.length }
  const align4 = () => { while (appendCursor % 4 !== 0) pushBytes(Buffer.from([0])) }
  const addView = b => {
    align4()
    const byteOffset = appendCursor
    pushBytes(b)
    json.bufferViews.push({ buffer: 0, byteOffset, byteLength: b.length })
    return json.bufferViews.length - 1
  }
  const addAcc = (viewIdx, type, count, mn, mx) => {
    const a = { bufferView: viewIdx, componentType: 5126, count, type }
    if (mn) a.min = mn
    if (mx) a.max = mx
    json.accessors.push(a)
    return json.accessors.length - 1
  }

  const newAnims = []
  for (const c of bakedSer) {
    const timesBuf = b64ToBuf(c.timesB64)
    const nKeys = timesBuf.length / 4
    const tView = addView(timesBuf)
    const tAcc = addAcc(tView, 'SCALAR', nKeys, [0], [c.duration])
    const samplers = []
    const channels = []
    for (const t of c.tracks) {
      const ni = nodeIdxByName.get(t.nodeName)
      if (ni === undefined) throw new Error(`Node ${t.nodeName} missing in ${filePath}`)
      const dataBuf = b64ToBuf(t.valuesB64)
      const v = addView(dataBuf)
      const isRot = t.path === 'rotation'
      const count = dataBuf.length / (isRot ? 16 : 12)
      const acc = addAcc(v, isRot ? 'VEC4' : 'VEC3', count)
      const si = samplers.length
      samplers.push({ input: tAcc, output: acc, interpolation: 'LINEAR' })
      channels.push({ sampler: si, target: { node: ni, path: t.path } })
    }
    newAnims.push({
      name: c.name, samplers, channels,
      extras: { label: c.label, loop: !!c.loop, note: c.note, source: 'Quaternius UAL2 CC0 + Dragonfall ground-pinned IK combat rebake v3' }
    })
  }
  json.animations.push(...newAnims)
  if (json.animations.length !== 60 || newAnims.length !== 9) throw new Error(`Unexpected animation count in ${filePath}: ${json.animations.length}`)

  align4()
  const newBin = Buffer.concat([oldBin, Buffer.concat(parts)])
  json.buffers[0].byteLength = newBin.length

  let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8')
  const padJ = (4 - (jsonBuf.length % 4)) % 4
  if (padJ) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(padJ, 0x20)])
  const padB = (4 - (newBin.length % 4)) % 4
  const binData = padB ? Buffer.concat([newBin, Buffer.alloc(padB, 0)]) : newBin

  const totalLen = 20 + jsonBuf.length + 8 + binData.length
  const out = Buffer.alloc(totalLen)
  out.writeUInt32LE(0x46546c67, 0)
  out.writeUInt32LE(2, 4)
  out.writeUInt32LE(totalLen, 8)
  out.writeUInt32LE(jsonBuf.length, 12)
  out.writeUInt32LE(0x4e4f534a, 16) // JSON
  jsonBuf.copy(out, 20)
  out.writeUInt32LE(binData.length, 20 + jsonBuf.length)
  out.writeUInt32LE(0x004e4942, 24 + jsonBuf.length) // BIN\0
  binData.copy(out, 28 + jsonBuf.length)

  const tmp = filePath + '.tmp'
  fs.writeFileSync(tmp, out)
  fs.renameSync(tmp, filePath)
}

const PORT = Number(process.env.REBAKE_PORT || 8193)
const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('rebake server timeout')), 10000)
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

  // Pass 1: compute & pack all 5 girls
  for (const meta of MANIFEST.characters) {
    const rel = meta.glb.replace(/^\.\//, '')
    const bakPath = path.join(BAK_DIR, path.basename(rel))
    if (!fs.existsSync(bakPath)) fs.copyFileSync(rel, bakPath)

    const bakedSer = await page.evaluate(async (meta) => {
      const { loadStaticGlb } = await import('/actors/glb-static.js')
      const { SilverActor } = await import('/silver/actor.js')
      const { SILVER_ROSTER } = await import('/silver/roster.js')
      const { bakeSilverCombatClips, serializeBakedClips } = await import('/tools/cb_baker_core.mjs')
      const res = await loadStaticGlb(meta.glb, { metalness: 0.05, roughness: 0.88, npr: false })
      const prof = SILVER_ROSTER.find(r => r.id === meta.id)
      const sa = new SilverActor(meta, prof, res, { ring: false })
      return serializeBakedClips(bakeSilverCombatClips(sa))
    }, meta)
    packGlb(rel, bakedSer)
    console.log(`Packed ${rel}: ${(fs.statSync(rel).size / 1048576).toFixed(2)} MB (backup at ${bakPath})`)
  }

  // Pass 2: reload packed GLBs from disk and measure physical tip velocity peaks per girl
  const markers = await page.evaluate(async (manifest) => {
    const { loadStaticGlb } = await import('/actors/glb-static.js')
    const { SilverActor } = await import('/silver/actor.js')
    const { SILVER_ROSTER } = await import('/silver/roster.js')
    const out = {}
    const clipsToMeasure = ['cb_slash1', 'cb_slash2', 'cb_slash3', 'cb_heavy', 'cb_thrust']
    const rev = Date.now()
    for (const meta of manifest.characters) {
      const res = await loadStaticGlb(`${meta.glb}?rev=${rev}`, { metalness: 0.05, roughness: 0.88, npr: false })
      if (res.clips.length !== 60) throw new Error(`Reloaded ${meta.id} clips=${res.clips.length}, expected 60`)
      const sa = new SilverActor(meta, SILVER_ROSTER.find(r => r.id === meta.id), res, { ring: false })
      sa.player.paused = true
      const wg = sa.weaponInfo.group
      out[meta.id] = {}
      for (const cn of clipsToMeasure) {
        const clip = sa.player.clips[cn]
        sa.player.play(cn, 0); sa.player.paused = true
        const N = 240, pts = []
        for (let k = 0; k <= N; k++) {
          sa.player.time = (k / N) * clip.duration * 0.9995
          sa.player._apply()
          sa.outer.updateMatrixWorld(true)
          pts.push(wg.localToWorld(wg.position.clone().set(0, 0.85, 0)))
        }
        let bestK = 2, bestV = -1
        for (let k = 3; k < N * 0.88; k++) {
          const ph = (k - 0.5) / N
          if (ph < 0.1 || ph > 0.72) continue
          const v = pts[k].distanceTo(pts[k - 1])
          if (v > bestV) { bestV = v; bestK = k }
        }
        out[meta.id][cn] = +(bestK / N).toFixed(4)
      }
    }
    return out
  }, MANIFEST)

  const jsOut = `// AUTO-GENERATED by tools/rebake_cb_clips.mjs — measured physical weapon-tip velocity peak phases per girl.
// Regenerate via: node tools/rebake_cb_clips.mjs
export const GIRL_ATTACK_MARKERS = ${JSON.stringify(markers, null, 2)}\n`
  fs.writeFileSync('actors/silver-clip-markers.js', jsOut)
  console.log('Wrote actors/silver-clip-markers.js:', JSON.stringify(markers))
} finally {
  await browser.close()
  server.kill()
}
