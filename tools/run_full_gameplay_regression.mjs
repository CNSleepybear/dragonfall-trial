// Full gameplay regression runner (`npm run test:all`).
// Runs every offline unit/gameplay simulation and every browser E2E suite sequentially
// (avoids port collisions and GPU contention), plus the 8077-based verification tools.
// Restores only test-generated screenshot/fixture files that were clean BEFORE this run.
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'

const LOG_DIR = 'tests/.regression_logs'
fs.rmSync(LOG_DIR, { recursive: true, force: true })
fs.mkdirSync(LOG_DIR, { recursive: true })

function porcelainPaths() {
  const out = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trimEnd()
  return new Set(out ? out.split('\n').map(l => l.slice(3).trim()) : [])
}
const dirtyBefore = porcelainPaths()

const offline = [
  ['tests/chronicle.mjs', []],
  ['tests/forge.mjs', []],
  ['tests/frontier.mjs', []],
  ['tests/wildland.mjs', []],
  ['tests/predators.mjs', []],
  ['tests/wild-route.mjs', ['--extended']],
  ['tests/realms.mjs', []],
  ['tests/lords.mjs', []],
  ['tests/watch-rules.mjs', []],
  ['tests/watch-route.mjs', ['--extended']],
  ['tests/combat-flow.mjs', []],
  ['tests/courtyard.mjs', []],
  ['tests/silver-body.mjs', []],
  ['tests/silver-duel.mjs', []],
  ['tests/vale-effects.mjs', []],
  ['tests/rig.mjs', []],
  ['tests/face.mjs', []],
  ['tests/vitality.mjs', []],
  ['tests/sword.mjs', []],
  ['tests/ik.mjs', []],
  ['tests/vale.mjs', []],
  ['tests/duel.mjs', []],
  ['tests/silver.mjs', []],
  ['tests/silver-actions.mjs', []],
  ['tests/lanterns.mjs', []],
  ['tests/vale-render.mjs', []],
  ['tests/crossing.mjs', []],
  ['tests/crossing.mjs', ['--lanterns']]
]

const browserSelfServer = [
  ['tests/camp-browser.mjs', []],
  ['tests/forge-browser.mjs', []],
  ['tests/wild-browser.mjs', []],
  ['tests/watch-browser.mjs', []],
  ['tests/paint-browser.mjs', []],
  ['tests/fold-browser.mjs', []],
  ['tests/silver-browser.mjs', []],
  ['tests/coverflow-browser.mjs', []],
  ['tests/main-silver-browser.mjs', []],
  ['tests/silver-extra-modes.mjs', []],
  ['tests/silver-actions-browser.mjs', []]
]

const extTools = [
  ['tools/ik-check.mjs', []],
  ['tools/contact-check.mjs', ['--hero=0']],
  ['tools/contact-check.mjs', ['--hero=1']],
  ['tools/contact-check.mjs', ['--hero=2']],
  ['tools/contact-check.mjs', ['--hero=3']],
  ['tools/main-motion.mjs', []]
]

function runNode(file, args, extraEnv = {}, timeoutMs = 300000) {
  return new Promise(resolve => {
    const t0 = Date.now()
    const child = spawn(process.execPath, [file, ...args], {
      cwd: process.cwd(),
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    child.stdout.on('data', d => { out += d.toString(); if (out.length > 2_000_000) out = out.slice(-1_000_000) })
    child.stderr.on('data', d => { out += d.toString(); if (out.length > 2_000_000) out = out.slice(-1_000_000) })
    const timer = setTimeout(() => { try { child.kill('SIGKILL') } catch {} }, timeoutMs)
    child.on('close', code => {
      clearTimeout(timer)
      resolve({ code: code === null ? -1 : code, ms: Date.now() - t0, out })
    })
  })
}

const results = []
let externalServer = null

async function execCase(label, file, args, env = {}, timeoutMs = 300000) {
  process.stdout.write(`\n>>> START ${label}\n`)
  const r = await runNode(file, args, env, timeoutMs)
  const slug = label.replace(/[^a-zA-Z0-9_-]+/g, '_')
  fs.writeFileSync(`${LOG_DIR}/${slug}.log`, r.out)
  const ok = r.code === 0
  results.push({ label, ok, code: r.code, seconds: +(r.ms / 1000).toFixed(1) })
  process.stdout.write(`<<< ${ok ? 'PASS' : 'FAIL'} ${label} (${(r.ms / 1000).toFixed(1)}s, code=${r.code})\n`)
  if (!ok) process.stdout.write('--- failure tail ---\n' + r.out.slice(-2500) + '\n--------------------\n')
}

async function startExternalServer() {
  externalServer = spawn(process.execPath, ['server.cjs', '--port', '8077', '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('8077 server timeout')), 15000)
    externalServer.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(t); resolve() } })
    externalServer.on('exit', () => { clearTimeout(t); reject(new Error('8077 server exited early')) })
  })
  console.log('External verification server listening on http://127.0.0.1:8077')
}

function restoreTestArtifacts() {
  try {
    for (const p of porcelainPaths()) {
      // Only revert tracked modified files that were clean before the run and are known test screenshot/fixture outputs
      if (!dirtyBefore.has(p) && ((p.startsWith('stills/') && /\.jpg$/i.test(p)) || p.startsWith('tests/.contact/'))) {
        spawnSync('git', ['checkout', '--', p])
      }
    }
  } catch (e) {
    console.warn('Artifact restore warning:', e.message)
  }
}

async function main() {
  const totalT0 = Date.now()
  try {
    for (const [f, a] of offline) await execCase('offline:' + f + (a[0] || ''), f, a)
    for (const [f, a] of browserSelfServer) await execCase('browser:' + f, f, a)
    try {
      await startExternalServer()
      for (const [f, a] of extTools) await execCase('verify:' + f + (a[0] || ''), f, a, { MOTION_URL: 'http://127.0.0.1:8077' })
    } finally {
      if (externalServer) { externalServer.kill(); externalServer = null }
    }
  } finally {
    if (externalServer) externalServer.kill()
    restoreTestArtifacts()
  }

  const passed = results.filter(r => r.ok).length
  console.log('\n================ FULL GAMEPLAY REGRESSION SUMMARY ================')
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.seconds.toString().padStart(6)}s  ${r.label}`)
  console.log(`TOTAL: ${passed}/${results.length} passed in ${((Date.now() - totalT0) / 1000).toFixed(1)}s`)
  console.log('====================================================================')
  if (passed === results.length) {
    fs.rmSync(LOG_DIR, { recursive: true, force: true })
    process.exit(0)
  }
  console.log('Failure logs kept in', LOG_DIR)
  process.exit(1)
}

main().catch(e => {
  console.error('Runner fatal:', e)
  if (externalServer) externalServer.kill()
  restoreTestArtifacts()
  process.exit(2)
})
