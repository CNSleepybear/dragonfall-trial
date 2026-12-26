// QA owns this Playwright page. These inspection methods are installed on the
// intercepted response only. No runtime import, query parameter or storage flag.
import { readFile } from 'node:fs/promises'

const trial = {
  getDebugState() {
    const u = this.units[this.activeIdx]
    return {
      mode: this.mode,
      activeIdx: this.activeIdx,
      activeName: u?.profile.name,
      allyCount: this.allyCount,
      deployed: [...this.deployed],
      onFieldCount: this.units.filter(x => x.onField).length,
      x: u?.x, z: u?.z, yaw: u?.yaw, hp: u?.hp, maxHp: u?.maxHp, sta: u?.sta,
      shield: u?.shield, skillCd: u?.skillCd, flasks: u?.flasks, clip: u?.actor.player.current?.name,
      jumpY: +(u?.jumpHeight || 0).toFixed(3), jumpT: +(u?.jumpT || 0).toFixed(3), waveIdx: this.waveIdx, waveActive: this.waveActive,
      enemiesAlive: this.enemies.filter(e => e.hp > 0).length,
      enemiesHp: this.enemies.filter(e => e.hp > 0).map(e => ({ kind: e.kind, hp: e.hp, x: e.x, z: e.z, state: e.state })),
      lampsLit: this.world.lamps.filter(l => l.lit).length,
      stats: { ...this.stats },
      score: this.score
    }
  },

  // Test helper: teleport controlled character near a living enemy (for automated verification)
  debugTeleportNearEnemy(dist = 2.0) {
    const e = this.enemies.find(x => x.hp > 0)
    if (!e) return false
    const u = this.units[this.activeIdx]
    u.x = e.x; u.z = e.z + dist
    u.yaw = Math.atan2(e.x - u.x, e.z - u.z)
    this.camYaw = Math.PI
    return true
  }
}
const codex = {
  getState() {
    const a = this.actors[this.charIdx]
    return {
      charIdx: this.charIdx,
      name: this.profile(this.charIdx).name,
      currentClip: this.currentClip,
      clip: a?.player.current?.name,
      paused: !!a?.player.paused,
      time: a?.player.time || 0,
      duration: a?.player.current?.duration || 0,
      loop: a?.player.current?.loop !== false,
      tab: this.tab,
      lineup: this.lineup,
      camPreset: this.camPreset,
      seenChars: [...this.seenChars],
      seenClips: [...this.seenClips],
      loadedActors: this.actors.filter(Boolean).length,
      outlineCount: a?.outlineMeshes?.length || 0
    }
  }
}
const patches = {
  '/actors/silver-hero-actor.js': src => src + '\nwindow.__silverMainPool = pool\n',
  '/actors/silver-npcs.js': src => src.replace('const npcs = []', 'const npcs = window.__silverNPCs = []'),
  '/silver/game.js': src => src + `
    const load = SilverGame.prototype.loadAll
    Object.assign(SilverGame.prototype, {
      ${trial.getDebugState},
      ${trial.debugTeleportNearEnemy},
      async loadAll(...args) {
        const ok = await load.apply(this, args)
        window.__silverGame = this
        window.__silverReady = true
        return ok
      }
    })`,
  '/silver/codex.js': src => src.replace('await app.init()', `
    await app.init()
    window.__codexApp = app
    window.__codex = {app, ${codex.getState}}
    window.__codex.state = window.__codex.getState.bind(app)
    window.__codexReady = true`)
}

export async function instrument(page) {
  for (const [path, patch] of Object.entries(patches)) {
    await page.route(url => url.pathname.endsWith(path), async route => {
      const response = await route.fetch()
      const src = await response.text()
      const body = patch(src)
      if (!response.ok() || body === src) throw Error('Unmatched QA fixture ' + path)
      await route.fulfill({ response, body })
    })
  }
}

// Developer showcases are text fixtures, never executable HTML on Pages.
export async function labs(page) {
  for (const file of ['court.html','expression-lab.html','model-lab.html','silver-girls.html','silk/tour.js']) {
    await page.route(url => url.pathname.endsWith('/' + file), async route => {
      await route.fulfill({
        body: await readFile(new URL('../tools/fixtures/' + file.split('/').pop() + '.txt', import.meta.url)),
        contentType: file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8'
      })
    })
  }
}

// Only used in an isolated Playwright context. Start the normal Vale route
// and replace its initial checkpoint with the same preset as the duel test.
export async function spireCapture(page, base) {
  const simulation = 'l-jxrfwNPrmWvy-v39.js'
  await page.route(url => url.pathname.endsWith('/' + simulation) && !url.search, route => route.fulfill({
    contentType: 'text/javascript; charset=utf-8',
    body: `
      import { c as create } from './${simulation}?simulation'
      import { i as start } from './l-B6C_lui8DnNv.js'
      import { atPass, passTrial } from './tests/vale-presets.mjs'
      export { H } from './${simulation}?simulation'
      export function c(opts) {
        const game = create({ ...opts, save: passTrial(start([2])) })
        atPass(game, {emit(){}})
        return game
      }
    `
  }))
  await page.addInitScript(() => localStorage.setItem('dragonfall.lastSelectedHero.v1', '2'))
  await page.goto(base + '/?vale=1', {waitUntil:'domcontentloaded'})
  await page.waitForSelector('.cf-card.cf-center[data-cf-idx="2"]')
  await page.click('[data-action="enter"]')
  await page.waitForFunction(() => document.body.dataset.mode === 'play', null, {timeout:120000})
}
