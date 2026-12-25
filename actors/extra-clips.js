// Runtime installer for UAL2 full-body extra clips (Consume, Jump Start/Air/Land, LayToIdle, etc.)
// Attaches compact base64-packed tracks to any Silver ClipPlayer WITHOUT adding GLB animations
// (preserves exact 60 GLB clips per character). Shared Float32 arrays cached once; Hips translation
// scaled per rig rest hip height.

import { SILVER_EXTRA_CLIPS, EXTRA_REF_HIPS_LOCAL_Y } from './silver-extra-clips-data.js'

const decodedCache = new Map()
function decodeF32(b64) {
  let arr = decodedCache.get(b64)
  if (arr) return arr
  const bin = atob(b64)
  const u8 = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
  arr = new Float32Array(u8.buffer)
  decodedCache.set(b64, arr)
  return arr
}

export function installExtraClips(player) {
  if (!player || player.__silverExtrasInstalled) return false
  // Map name -> bone index in player.bones
  const idxByName = new Map()
  player.bones.forEach((b, i) => idxByName.set(b.name, i))
  const hipsBi = idxByName.get('Hips')
  const hipRatio = hipsBi !== undefined ? player.restP[hipsBi * 3 + 1] / (EXTRA_REF_HIPS_LOCAL_Y || 1) : 1

  for (const def of SILVER_EXTRA_CLIPS) {
    if (player.clips[def.name]) continue
    const times = decodeF32(def.times)
    const tracks = []
    const byBone = new Map()
    for (const t of def.tracks) {
      const bi = idxByName.get(t.n)
      if (bi === undefined) continue
      const path = t.p === 1 ? 'translation' : 'rotation'
      let values = decodeF32(t.d)
      if (path === 'translation') {
        const scaled = new Float32Array(values.length)
        for (let i = 0; i < values.length; i += 3) {
          scaled[i] = values[i] * hipRatio
          scaled[i + 1] = values[i + 1] * hipRatio
          scaled[i + 2] = values[i + 2] * hipRatio
        }
        values = scaled
      }
      const tr = { node: player.bones[bi], path, times, values, size: t.f }
      tracks.push(tr)
      let ent = byBone.get(bi)
      if (!ent) { ent = {}; byBone.set(bi, ent) }
      ent[path] = tr
    }
    const clip = { name: def.name, duration: def.duration, loop: !!def.loop, tracks, _byBone: byBone }
    player.clips[def.name] = clip
  }
  player.__silverExtrasInstalled = true
  return true
}
