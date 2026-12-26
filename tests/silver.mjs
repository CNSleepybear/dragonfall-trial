// Offline regression checks for the Silver Five integration (roster, GLB clips, rig fingers, menu & SRI).
import fs from 'node:fs'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'

const manifest = JSON.parse(fs.readFileSync('assets/silver-girls/manifest.json', 'utf8'))
const rosterMod = await import('../silver/roster.js')
const { SILVER_ROSTER, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, CLIP_LABEL, CLIP_NOTES, GAIT_SPEC, ARENA_INFO } = rosterMod

assert.equal(manifest.characters.length, 5, 'manifest should list 5 silver girls')
assert.equal(SILVER_ROSTER.length, 5, 'roster should list 5 profiles')

// Import browser modules in Node to catch syntax/top-level reference errors
await import('../silver/actor.js')
await import('../silver/world.js')
await import('../silver/vfx.js')
await import('../silver/sound.js')
await import('../silver/game.js')
await import('../silver/knight.js')
await import('../silver/codex.js')

// Flatten clip keys and check uniqueness & labels/notes coverage
const keys = []
for (const [g, en, items] of ALL_CLIP_GROUPS) {
  assert.ok(g && en && Array.isArray(items) && items.length > 0)
  for (const [k, label] of items) { keys.push(k); assert.ok(CLIP_LABEL[k] === label && label.length > 0) }
}
assert.equal(keys.length, 41, 'expected 12 original + 29 Stride = 41 clips')
assert.equal(new Set(keys).size, 41, 'clip keys must be unique')
const battleKeys = BATTLE_CLIP_GROUP[2].map(([k]) => k)
assert.equal(battleKeys.length, 9, 'expected 9 baked battle clips')
for (const [k, label] of BATTLE_CLIP_GROUP[2]) {
  assert.ok(CLIP_LABEL[k] === label && CLIP_NOTES[k]?.length >= 8, `battle label/note ${k}`)
}
const ajianKeys = AJIAN_CLIP_GROUP[2].map(([k]) => k)
assert.equal(ajianKeys.length, 10, 'expected 10 Ajian full-body clips')
for (const [k, label] of AJIAN_CLIP_GROUP[2]) assert.ok(CLIP_LABEL[k] === label && CLIP_NOTES[k]?.length >= 8, `ajian label/note ${k}`)
const allBakedKeys = [...keys, ...battleKeys, ...ajianKeys]
for (const k of keys) assert.ok(CLIP_NOTES[k] && CLIP_NOTES[k].length >= 8, `missing note for ${k}`)
for (const k of ['walk', 'run', 'sprint', 'cwalk']) {
  assert.ok(GAIT_SPEC[k].stride > 0.8 && GAIT_SPEC[k].speed > 0.5, `gait spec ${k}`)
}

// Check all required finger bones (3 per finger x 5 fingers x 2 hands = 30)
const fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
const reqBones = ['Root', 'Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Hand_L', 'Hand_R', 'UpperArm_L', 'UpperArm_R', 'Foot_L', 'Foot_R']
for (const side of ['L', 'R']) for (const f of fingers) for (let i = 0; i < 3; i++) reqBones.push(`${f}${i}_${side}`)

for (const p of SILVER_ROSTER) {
  assert.ok(p.hp > 80 && p.sta > 80 && p.cd >= 5 && p.cd <= 15 && p.atk > 0.5, `combat stats ${p.name}`)
  assert.ok(p.skillName && p.skillDesc.length >= 20, `skill text ${p.name}`)
  assert.equal(new Set(SILVER_ROSTER.map(x => x.weapon)).size, 5, '5 distinct weapon archetypes')
  const meta = manifest.characters.find(c => c.id === p.id)
  assert.ok(meta && fs.existsSync(meta.glb.replace(/^\.\//, '')), `GLB file for ${p.name}`)
  assert.ok(fs.existsSync(meta.frontArt.replace(/^\.\//, '')), `front art for ${p.name}`)
  assert.ok(fs.existsSync(meta.backArt.replace(/^\.\//, '')), `back art for ${p.name}`)

  const buf = fs.readFileSync(meta.glb.replace(/^\.\//, ''))
  assert.equal(buf.readUInt32LE(0), 0x46546C67, 'GLB magic')
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const nodeNames = new Set(json.nodes.map(n => n.name))
  for (const b of reqBones) assert.ok(nodeNames.has(b), `girl${p.id} missing bone ${b}`)
  const skin = json.skins[0]
  assert.ok(skin.joints.length >= 50 && skin.joints.length <= 65, `skin joint count girl${p.id}`)

  const anims = json.animations || []
  const names = new Set(anims.map(a => a.name))
  for (const k of allBakedKeys) {
    assert.ok(names.has(k), `girl${p.id} missing clip ${k}`)
  }
  assert.equal(anims.length, 60, `girl${p.id} should have 60 clips (41 + 9 battle + 10 ajian)`)
  for (const a of anims) {
    assert.ok(a.channels.length >= 10, `clip ${a.name} has tracks`)
    if (a.name.startsWith('cb_')) assert.ok(a.extras?.source?.includes('Quaternius'), `battle source tag ${a.name}`)
    else if (a.name.startsWith('aj_')) { assert.ok(a.extras?.source?.includes('Ajian'), `ajian source tag ${a.name}`); assert.equal(!!a.extras?.loop, a.name === 'aj_run_wave', `ajian loop flag ${a.name}`) }
    else assert.ok(a.extras?.source?.includes('Stride') || keys.slice(0, 12).includes(a.name), `source tag on ${a.name}`)
  }
}

// Main game menu wiring & SRI integrity check
const mainJs = 'l-DPLZU-zM_u1o-v39.js'
const mjs = fs.readFileSync(mainJs, 'utf8')
const menu=fs.readFileSync('pilgrimage/entry.js','utf8')
assert.ok(menu.includes("['silver','星门试炼'") && mjs.includes('journeys()'), 'main menu includes silver trial item')
assert.ok(mjs.includes('case"silver":') && mjs.includes('./silver-play.html'), 'main menu action navigates to silver-play')
assert.ok(menu.includes('href="./silver-codex.html">白银图鉴</a>'), 'main menu folio links silver codex')
const sri = 'sha384-' + crypto.createHash('sha384').update(fs.readFileSync(mainJs)).digest('base64')
const idxHtml = fs.readFileSync('index.html', 'utf8')
assert.ok(idxHtml.includes(`integrity="${sri}" src="${mainJs}"`), 'index.html script integrity matches updated bundle')

const castHtml = fs.readFileSync('cast.html', 'utf8')
assert.ok(castHtml.includes('./silver-codex.html'), 'legacy cast page links to new Silver Codex')
for (const f of ['vendor/STRIDE-LICENSE.txt', 'vendor/MOTION-LAB-LICENSE.txt', 'vendor/STRIDE-NOTICES.md', 'vendor/AJIAN-LICENSE.txt', 'vendor/AJIAN-NOTICE.md']) {
  assert.ok(fs.existsSync(f), `license file exists: ${f}`)
}
assert.ok(ARENA_INFO.lamps.length === 3, 'three star lanterns defined')
assert.ok(fs.readFileSync('server.cjs', 'utf8').includes("'.glb'"), 'server.cjs serves .glb MIME')

console.log('Silver Five integration passed: 5 characters, 60 clips each (41+9+10), 30 finger bones per rig, menu/SRI links and licenses verified.')


// Main game simulation with the 5 new playable heroes (indices 0..4)
const simMod = await import('../l-jxrfwNPrmWvy-v39.js')
const b6Mod = await import('../l-B6C_lui8DnNv.js')
assert.equal(simMod.H.length, 5, 'main sim hero metadata array u has 5 entries')
assert.deepEqual(simMod.H.map(x => x.name), ['薇尔拉', '露克丝', '赤璃', '月眠', '青栀'])
const expectedHeroNames = ['薇尔拉', '露克丝', '赤璃', '月眠', '青栀']
for (let i = 0; i < 5; i++) {
  const g = simMod.c({ heroes: [i], save: b6Mod.i([i]), emit: () => {} })
  assert.equal(g.players.length, 1)
  assert.equal(g.players[0].name, expectedHeroNames[i])
  for (let f = 0; f < 240; f++) {
    const inp = f === 5 ? { skill: true } : f === 50 ? { light: true } : f === 80 ? { light: true } : f === 110 ? { heavy: true } : f === 150 ? { parry: true } : f === 190 ? { dodge: true } : f === 220 ? { heal: true } : {}
    g.update(1 / 60, [inp])
    assert.ok(Number.isFinite(g.players[0].x) && Number.isFinite(g.players[0].hp))
  }
}
// Two-player co-op with two non-adjacent silver girls
const coop = simMod.c({ heroes: [0, 4], save: b6Mod.i([0, 4]), emit: () => {} })
assert.equal(coop.players.length, 2)
assert.deepEqual(coop.players.map(p => p.hero), [0, 4])
for (let f = 0; f < 60; f++) coop.update(1 / 60, [{}, { skill: true }])
console.log('Main sim 5-hero solo skills & 2P co-op passed.')
