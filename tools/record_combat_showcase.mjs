// Records real in-game slow-motion WebM videos (true rAF-timestamp time scaling) and
// condition-triggered keyframe contact sheets for main game and Star Trial combat.
import { instrument } from '../tests/instrument.mjs'
import { chromium } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'

const FFMPEG = process.env.PLAYWRIGHT_FFMPEG || 'C:/Users/Administrator/AppData/Local/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe'
function trimVideoToAction(rawPath, startSec, outPath) {
  // Re-encode VP9 WebM from exact start timestamp (accurate seek) so loading/splash never appears
  execFileSync(FFMPEG, ['-y', '-ss', startSec.toFixed(3), '-i', rawPath, '-t', '60', '-an',
    '-c:v', 'libvpx-vp9', '-crf', '29', '-b:v', '0', '-cpu-used', '4', '-row-mt', '1', '-f', 'webm', outPath], { stdio: 'pipe' })
}

const PORT = Number(process.env.REC_PORT || 8210)
const BASE = `http://127.0.0.1:${PORT}`
const TMP_VIDEO_DIR = 'tools/.rec_video_tmp'
fs.rmSync(TMP_VIDEO_DIR, { recursive: true, force: true })
fs.mkdirSync(TMP_VIDEO_DIR, { recursive: true })

const server = spawn(process.execPath, ['server.cjs', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('server timeout')), 10000)
  server.stdout.on('data', d => { if (String(d).includes('Dragonfall preview')) { clearTimeout(t); resolve() } })
  server.on('error', reject)
})

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
})

// Scale rAF callback timestamps AND performance.now together: both main sim (rAF arg) and trial use rAF timestamps.
const INIT_CLOCK = `(() => {
  const origRaf = window.requestAnimationFrame.bind(window)
  const origNow = performance.now.bind(performance)
  let scale = 1, lastReal = null, virt = null
  window.__setTimeScale = s => { scale = s }
  window.__getTimeScale = () => scale
  const mapTs = realTs => {
    if (lastReal === null) { lastReal = realTs; virt = realTs }
    const d = Math.max(0, Math.min(100, realTs - lastReal))
    lastReal = realTs
    virt += d * scale
    return virt
  }
  window.requestAnimationFrame = cb => origRaf(realTs => cb(mapTs(realTs)))
  performance.now = () => origNow() * 1 // wall now only used for UI glow pulse
})()`

async function makeSheet(frames, outPath, title) {
  const page = await browser.newPage()
  const dataUrl = await page.evaluate(async ({ frames, title }) => {
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
    const cols = 4, cellW = 640, cellH = 360, labelH = 30
    const rows = Math.ceil(frames.length / cols)
    const cv = document.createElement('canvas')
    cv.width = cols * cellW; cv.height = rows * (cellH + labelH) + 48
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#0b101c'; ctx.fillRect(0, 0, cv.width, cv.height)
    ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#f3dca8'; ctx.fillText(title, 14, 30)
    for (let i = 0; i < frames.length; i++) {
      const im = await loadImg('data:image/jpeg;base64,' + frames[i].b64)
      const c = i % cols, r = Math.floor(i / cols)
      const x = c * cellW, y = 48 + r * (cellH + labelH)
      ctx.drawImage(im, x, y, cellW, cellH)
      ctx.fillStyle = '#152036'; ctx.fillRect(x, y + cellH, cellW, labelH)
      ctx.fillStyle = '#9ef0d0'; ctx.font = '13px monospace'
      ctx.fillText(frames[i].label.slice(0, 76), x + 6, y + cellH + 20)
    }
    return cv.toDataURL('image/jpeg', 0.9)
  }, { frames, title })
  fs.writeFileSync(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'))
  await page.close()
}

try {
  // Session A: Main game solo (赤璃) real slow-motion combat (J combo, K heavy, Q skill, Space low-lunge dash)
  if (process.env.REC_ONLY !== 'trial') {
    const t0Wall = Date.now()
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
      recordVideo: { dir: TMP_VIDEO_DIR, size: { width: 1280, height: 720 } }
    })
    const page = await ctx.newPage()
    await instrument(page)
    page.setDefaultTimeout(90000)
    page.on('pageerror', e => console.error('MAIN PAGEERROR:', e.message))
    await page.addInitScript(INIT_CLOCK)
    await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[data-action="solo"]', { timeout: 30000 })
    await page.click('[data-action="solo"]')
    await page.waitForSelector('.choose .cf-card.cf-center', { timeout: 20000 })
    await page.click('.cf-card[data-cf-idx="2"]') // 赤璃
    await page.waitForTimeout(700)
    await page.click('[data-action="enter"]')
    await page.waitForFunction(() => document.body.dataset.mode === 'play' && Array.isArray(window.__silverMainPool) && window.__silverMainPool.some(x => x && x.inUse), null, { timeout: 90000 })
    // Click story splash skip button if present to avoid long loading/splash filler in showcase
    for (let s = 0; s < 6; s++) {
      await page.waitForTimeout(450)
      const clicked = await page.evaluate(() => {
        const btns = [...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.textContent || '').includes('跳过'))
        if (btns.length) { btns[0].click(); return true }
        return false
      })
      if (!clicked) break
    }
    await page.waitForTimeout(800)
    console.log('Main active hero:', await page.evaluate(() => {
      const inst = window.__silverMainPool.find(x => x && x.inUse)
      return inst ? inst.heroIndex + ':' + inst.profile.name : 'none'
    }))

    // Close-up cinematic follow camera distance
    await page.mouse.move(640, 360)
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -280); await page.waitForTimeout(80) }

    await page.evaluate(() => window.__setTimeScale(0.38))
    const actionStartSec = (Date.now() - t0Wall) / 1000 - 0.5
    const frames = []
    const activeInfo = async () => page.evaluate(() => {
      const inst = window.__silverMainPool?.find(x => x && x.inUse)
      return inst && inst.getActionState ? inst.getActionState() : null
    })
    const snap = async label => {
      const buf = await page.screenshot({ type: 'jpeg', quality: 90 })
      const st = await activeInfo()
      frames.push({ b64: buf.toString('base64'), label: `${label} | clip=${st?.clip} 相位=${(st?.phase || 0).toFixed(2)} 刀光=${st?.trailActive ? 1 : 0}` })
      console.log('  [main snap]', label, st?.clip, (st?.phase || 0).toFixed(2))
    }
    const waitTrailAndSnap = async (wantClips, label) => {
      try {
        await page.waitForFunction(clips => {
          const inst = window.__silverMainPool?.find(x => x && x.inUse)
          if (!inst || !inst.getActionState) return false
          const st = inst.getActionState()
          return st.trailActive && clips.includes(st.clip)
        }, wantClips, { polling: 'raf', timeout: 12000 })
      } catch {}
      await snap(label)
    }

    // Light combo J x 3: wait for trail window before queuing next press for clean non-interrupted showcase
    for (let k = 0; k < 3; k++) {
      await page.keyboard.press('KeyJ')
      await waitTrailAndSnap(['cb_slash1', 'cb_slash2', 'cb_slash3'], `轻击第 ${k + 1} 段峰值`)
      await page.waitForTimeout(900)
    }
    await page.keyboard.press('KeyK')
    await waitTrailAndSnap(['cb_heavy', 'cb_thrust'], '重击 K 蓄力下砸峰值')
    await page.waitForTimeout(1200)
    await page.keyboard.press('KeyQ')
    await waitTrailAndSnap(['cb_slash1', 'cb_slash2', 'cb_thrust', 'cb_slash3', 'cb_heavy'], '战技 Q 释放刀光')
    await page.waitForTimeout(450)
    await snap('战技 Q 连段中段')
    await page.waitForTimeout(1400)
    // Forward dodge (low-body lunge dash) with W held
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(150)
    await page.keyboard.press('Space')
    try {
      await page.waitForFunction(() => {
        const inst = window.__silverMainPool?.find(x => x && x.inUse)
        if (!inst) return false
        const st = inst.getActionState()
        return st.clip === 'ual_slide' && st.phase >= 0.2
      }, null, { polling: 'raf', timeout: 8000 })
    } catch {}
    await page.keyboard.up('KeyW')
    await snap('前闪 Space 低身弓步突进 ual_slide')
    await page.waitForTimeout(1500)

    const video = page.video()
    await ctx.close()
    const vPath = await video.path()
    trimVideoToAction(vPath, actionStartSec, 'stills/combat-main-slowmo.webm')
    console.log('Main video trimmed from', actionStartSec.toFixed(2), 's')
    await makeSheet(frames, 'stills/combat-main-slowmo-frames.jpg', '主游戏 · 赤璃 0.38倍真实慢动作（rAF 时钟缩放 · 按刀光/相位触发截帧）')
    console.log('Saved stills/combat-main-slowmo.webm and frames sheet, size MB:', (fs.statSync('stills/combat-main-slowmo.webm').size / 1048576).toFixed(2))
  }

  // Session B: Star Trial (赤璃) light/heavy/skill, parry guard, low dash, hurt recoil, potion, jump/land
  {
    const t0Wall = Date.now()
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
      recordVideo: { dir: TMP_VIDEO_DIR, size: { width: 1280, height: 720 } }
    })
    const page = await ctx.newPage()
    await instrument(page)
    page.setDefaultTimeout(90000)
    page.on('pageerror', e => console.error('TRIAL PAGEERROR:', e.message))
    await page.addInitScript(INIT_CLOCK)
    await page.goto(BASE + '/silver-play.html', { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.__silverReady === true, null, { timeout: 90000 })
    await page.waitForTimeout(400)
    await page.click('[data-pick="2"]') // 赤璃 (roster index 2)
    await page.click('[data-ally="0"]') // solo so screen stays clean & focused
    await page.click('#btn-start-trial')
    await page.waitForFunction(() => window.__silverGame?.getDebugState().mode === 'playing', null, { timeout: 30000 })
    await page.waitForTimeout(1000)
    await page.mouse.move(640, 360)
    for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -260); await page.waitForTimeout(80) }

    await page.evaluate(() => window.__setTimeScale(0.36))
    const actionStartSec = (Date.now() - t0Wall) / 1000 - 0.4
    const frames = []
    const snap = async label => {
      const buf = await page.screenshot({ type: 'jpeg', quality: 90 })
      const info = await page.evaluate(() => {
        const g = window.__silverGame, u = g.units[g.activeIdx]
        const p = u.actor.player, d = p.current?.duration || 1
        return { clip: p.current?.name, phase: +(p.time / d).toFixed(2) }
      })
      frames.push({ b64: buf.toString('base64'), label: `${label} | clip=${info.clip} 相位=${info.phase}` })
      console.log('  [trial snap]', label, info.clip, info.phase)
    }
    // Helper to place 3 living enemies at melee range in front of player so hits visibly connect
    const stageEnemies = (dist = 2.0, invSec = 2.5) => page.evaluate(({ dist, invSec }) => {
      const g = window.__silverGame, u = g.units[g.activeIdx]
      const alive = g.enemies.filter(e => e.hp > 0).slice(0, 3)
      alive.forEach((e, i) => {
        const a = u.yaw + (i - 1) * 0.42
        e.x = u.x + Math.sin(a) * (dist + i * 0.25)
        e.z = u.z + Math.cos(a) * (dist + i * 0.25)
      })
      u.inv = Math.max(u.inv || 0, invSec) // brief protection during windup showcase only
    }, { dist, invSec })

    await stageEnemies(1.9, 8.0)
    await page.keyboard.press('KeyJ')
    for (let k = 0; k < 3; k++) {
      if (k > 0) {
        // Chain inside combo queue window (t > 0.25*dur) so stage advances to cb_slash2 / cb_slash3
        await page.keyboard.press('KeyJ')
      }
      await page.waitForFunction(stageIdx => {
        const u = window.__silverGame.units[window.__silverGame.activeIdx]
        const p = u.actor.player
        return u.atk && u.atk.stage === stageIdx && p.time / (p.current?.duration || 1) > 0.27
      }, k, { polling: 'raf', timeout: 10000 }).catch(() => {})
      await snap(`试炼轻击第 ${k + 1} 段挥砍`)
      if (k < 2) {
        // Keep refreshing input protection between stages for an uninterrupted clean combo demo
        await stageEnemies(1.9, 5.0)
        await page.waitForFunction(stageIdx => {
          const u = window.__silverGame.units[window.__silverGame.activeIdx]
          return u.atk && u.atk.stage === stageIdx && u.atk.t > u.atk.dur * 0.3
        }, k, { polling: 'raf', timeout: 8000 }).catch(() => {})
      }
    }
    await page.waitForFunction(() => !window.__silverGame.units[window.__silverGame.activeIdx].atk, null, { polling: 'raf', timeout: 10000 }).catch(() => {})
    await page.keyboard.press('KeyK')
    await page.waitForTimeout(1100)
    await snap('试炼重击 K')

    await page.waitForTimeout(900)
    await stageEnemies(2.2, 3.0)
    await page.keyboard.press('KeyQ')
    await page.waitForFunction(() => {
      const u = window.__silverGame.units[window.__silverGame.activeIdx]
      return u.actor.player.current?.name === 'cb_heavy' && (u.atk ? false : true)
    }, null, { polling: 'raf', timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(1100)
    await snap('赤璃专属战技 Q：蓄力碎星重劈 + 法阵爆发')

    await page.waitForTimeout(1800)
    // Parry guard (cb_guard)
    await page.keyboard.press('KeyF')
    await page.waitForFunction(() => window.__silverGame.units[window.__silverGame.activeIdx].actor.player.current?.name === 'cb_guard', null, { polling: 'raf', timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(500)
    await snap('弹反架挡 cb_guard 身前斜架剑刃')
    await page.waitForTimeout(1200)

    // Low dash dodge (ual_slide) with W held forward relative to camera
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(200)
    await page.keyboard.press('Space')
    try {
      await page.waitForFunction(() => {
        const p = window.__silverGame.units[window.__silverGame.activeIdx].actor.player
        return p.current?.name === 'ual_slide' && p.time / (p.current?.duration || 1) > 0.35
      }, null, { polling: 'raf', timeout: 6000 })
    } catch {}
    await page.keyboard.up('KeyW')
    await snap('前闪低身弓步突进 ual_slide')
    await page.waitForTimeout(1400)

    // Hurt recoil cb_hit: drop inv, place an enemy right beside and let it strike naturally
    await page.evaluate(() => {
      const g = window.__silverGame, u = g.units[g.activeIdx]
      u.inv = 0; u.parryT = 0; u.dodgeT = 0; u.actor.lockTimer = 0; u.actor.lockClip = null
      const e = g.enemies.find(x => x.hp > 0) || null
      g.damageUnit(u, 16, e)
    })
    await page.waitForFunction(() => window.__silverGame.units[window.__silverGame.activeIdx].actor.player.current?.name === 'cb_hit' && window.__silverGame.units[window.__silverGame.activeIdx].actor.player.time > 0.06, null, { polling: 'raf', timeout: 6000 }).catch(() => {})
    await snap('真实受击结算 cb_hit 站立后仰顿挫')
    await page.waitForTimeout(1400)

    // Potion drink (left-hand Consume + sword held low)
    await page.evaluate(() => { const g = window.__silverGame, u = g.units[g.activeIdx]; u.hp = Math.max(30, u.hp - 50); u.inv = 2.5; u.potionCd = 0 })
    await page.keyboard.press('KeyR')
    try {
      await page.waitForFunction(() => {
        const u = window.__silverGame.units[window.__silverGame.activeIdx]
        const p = u.actor.player
        return u.potionT > 0 && p.current?.name === 'ual_consume' && (1 - u.potionT / 0.92) > 0.38
      }, null, { polling: 'raf', timeout: 8000 })
    } catch {}
    await snap('原生喝药 ual_consume（右手持剑自然下垂，左手举杯饮用）')
    await page.waitForTimeout(1600)

    // Jump X: airborne and land cushion
    await page.evaluate(() => { const u = window.__silverGame.units[window.__silverGame.activeIdx]; u.inv = 2.5 })
    await page.keyboard.press('KeyX')
    try {
      await page.waitForFunction(() => {
        const u = window.__silverGame.units[window.__silverGame.activeIdx]
        return u.actor.player.current?.name === 'ual_jump_air' && u.jumpHeight > 0.45
      }, null, { polling: 'raf', timeout: 6000 })
    } catch {}
    await snap('跳跃滞空 ual_jump_air')
    try {
      await page.waitForFunction(() => window.__silverGame.units[window.__silverGame.activeIdx].actor.player.current?.name === 'ual_land', null, { polling: 'raf', timeout: 6000 })
      await page.waitForTimeout(200)
    } catch {}
    await snap('落地屈膝缓冲 ual_land')
    await page.waitForTimeout(1000)

    const video = page.video()
    await ctx.close()
    const vPath = await video.path()
    trimVideoToAction(vPath, actionStartSec, 'stills/combat-trial-slowmo.webm')
    console.log('Trial video trimmed from', actionStartSec.toFixed(2), 's')
    await makeSheet(frames, 'stills/combat-trial-slowmo-frames.jpg', '星门试炼 · 赤璃 0.36倍真实慢动作（rAF 时钟缩放 · 连段/重击/战技/格挡/低身突进/受击/喝药/跳跃落地）')
    console.log('Saved stills/combat-trial-slowmo.webm and frames sheet, size MB:', (fs.statSync('stills/combat-trial-slowmo.webm').size / 1048576).toFixed(2))
  }
} finally {
  await browser.close()
  server.kill()
  fs.rmSync(TMP_VIDEO_DIR, { recursive: true, force: true })
}
