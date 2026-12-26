// Original four companions (绫夜 / 白凛 / 烬羽 / 沧衡) placed into game scenes as NPCs
// after the five Silver Girls take over as playable companions.
// - Rendered with the game's own original createHero + wardrobe pipeline.
// - Snapped to terrain via the view's ground height function.
// - Face approaching players, breathe in idle, and show floating nameplates +
//   proximity dialogue bubbles. Hidden during special side-story boss arenas.

import * as T from '../l-BkoRo2O1y41P.js'
import { inVale } from '../vale/land.js'

const NPC_INFO = [
  {
    oldId: 0, name: '绫夜', title: '逐星使 · 原同行者',
    lines: [
      '月蚀退去后，龙城里的剑鸣都安静了许多。你们的剑，比我们当年更亮。',
      '我守了半生的夜，如今该把这条路交给你们了。',
      '前面桥上的封印还未解，去点亮遗灯，别一个人硬闯。'
    ]
  },
  {
    oldId: 1, name: '白凛', title: '霜歌者 · 原同行者',
    lines: [
      '霜潮现在只用来守灯，不再用来封住谁的退路。',
      '雪落在你身上会融化……是因为你心里有火吧。',
      '寒露东庭的冰还没有化，路过时留意脚下。'
    ]
  },
  {
    oldId: 2, name: '烬羽', title: '焚花令 · 原同行者',
    lines: [
      '以前这把重剑替王城守门，如今换我们替你们看住后方。',
      '哈哈，好利落的身法！比我当年在城头练剑时还痛快。',
      '火没有熄，只是换了一种烧法。去吧，把北边的钟敲响。'
    ]
  },
  {
    oldId: 3, name: '沧衡', title: '听潮客 · 原同行者',
    lines: [
      '潮声未歇，你们尽管往前去。受伤了就回灯下歇一歇。',
      '我的玉剑还能护住这盏灯，城外的风浪交给你们了。',
      '听，钟在等你们。别回头，我们一直在这儿。'
    ]
  }
]

// City positions around 落星庭 south plaza (spawn is near (-1.8, 23) facing -Z; lantern at (-1.8, 21))
const CITY_POS = [
  [-6.2, 20.2, 0.6], [-4.2, 17.6, 0.35], [2.2, 17.8, -0.35], [4.4, 20.2, -0.6]
]
// Vale positions near 听风驿 lantern (-123, -57)
const VALE_POS = [
  [-125.4, -56.5, 0.55], [-123.9, -58.5, 0.25], [-118.8, -58.5, -0.25], [-117.0, -56.5, -0.55]
]

export function installSilverNPCs(scene, groundFn) {
  const npcs = []
  let initPromise = null
  let lastModeKey = null, speaker = null
  const projected = new T.V()
  let group = new T.G()
  group.name = 'LegacyCompanionsNPC'
  scene.add(group)

  // Dedicated DOM overlay for NPC labels & speech bubbles (never touched by main HUD innerHTML)
  // Remove stale overlay from any previous makeView scene before creating a fresh singleton.
  document.getElementById('silver-npc-overlay')?.remove()
  document.getElementById('silver-npc-style')?.remove()
  const overlay = document.createElement('div')
  overlay.id = 'silver-npc-overlay'
  overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14;overflow:hidden;'
  const style = document.createElement('style')
  style.id = 'silver-npc-style'
  style.textContent = `
    #silver-npc-overlay{display:none}
    body[data-mode="play"] #silver-npc-overlay{display:block}
    .npc-tag{position:absolute;left:0;top:0;white-space:nowrap;text-align:center;color:#fff4d9;will-change:transform;text-shadow:0 1px 3px #14100d,0 1px 6px #14100d}
    .npc-name{display:inline-block;font:600 clamp(12px,.92vw,16px)/1.5 "Noto Serif SC","Songti SC",serif;letter-spacing:.16em;background:linear-gradient(90deg,transparent,#17161c91 31%,#17161c91 70%,transparent);padding:3px 19px}
    .npc-name:after{content:"";display:block;width:5px;height:5px;margin:4px auto 0;background:#e4b874;box-shadow:0 0 1px 1px #352813;transform:rotate(45deg)}
    .npc-bubble{display:none}
    .npc-bubble.on{display:block;position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);max-width:min(230px,54vw);width:max-content;white-space:normal;text-wrap:balance;background:linear-gradient(90deg,#12131888,#11121bea 15%,#10151ceb 85%,#13151c88);border-block:1px solid #bf9e6259;color:#ffebc7;padding:7px 14px;font:13px/1.6 "Noto Serif SC","Songti SC",serif;animation:npc-speak .21s ease-out}
    @keyframes npc-speak{from{opacity:0;translate:0 4px}}
    @media(prefers-reduced-motion:reduce){.npc-bubble.on{animation:none}}
  `
  document.head.appendChild(style)
  document.body.appendChild(overlay)

  function ensureLoaded() {
    if (initPromise) return initPromise
    initPromise = (async () => {
      const wMod = await import('../l-BrHF5tdx6rlQ-v39.js')
      await wMod.a.prepare([0, 1, 2, 3])
      const hMod = await import('../l-D4lryPonO6_2-v39.js')
      for (const info of NPC_INFO) {
        const h = hMod.m(info.oldId) // m = createHero
        group.add(h.root)
        try { h.cloth?.setEnabled?.(true) } catch {}
        const tag = document.createElement('div')
        tag.className = 'npc-tag'
        tag.innerHTML = `<div class="npc-name">${info.name}</div><div class="npc-bubble"></div>`
        overlay.appendChild(tag)
        npcs.push({
          ...info, h, tag, bubbleEl: tag.querySelector('.npc-bubble'),
          x: 0, z: 0, baseYaw: 0, yaw: 0, tx: 0, tz: 0, active: true,
          lineIdx: 0, lineTimer: 0
        })
      }
      window.__silverNPCs = npcs
      return true
    })().catch(err => {
      console.error('Silver NPC init failed:', err)
      return false
    })
    return initPromise
  }
  ensureLoaded()

  function placeForMode(inCityVale, players) {
    const key = inCityVale ? 'vale' : 'city'
    if (key === lastModeKey) return
    lastModeKey = key
    speaker?.bubbleEl.classList.remove('on')
    speaker = null
    const positions = inCityVale ? VALE_POS : CITY_POS
    npcs.forEach((n, i) => {
      const [x, z, yaw] = positions[i]
      n.x = n.tx = x; n.z = n.tz = z; n.baseYaw = n.yaw = yaw
      n.h.root.position.set(x, groundFn ? groundFn(x, z) : 0, z)
      n.h.root.rotation.y = yaw
    })
  }

  return {
    group,
    npcs,
    update(dt, time, game, camera) {
      const ready = npcs.length === 4
      const p0 = game?.players?.[0]
      const sideArena = !!(game?.silk || game?.dock || game?.tide)
      const show = ready && !sideArena && !!p0 && !!camera

      if (typeof window !== 'undefined' && camera) window.__silverNpcCam = [camera.position.x, camera.position.y, camera.position.z]
      if (ready && p0) {
        const vale = inVale(p0)
        placeForMode(vale, game.players)
        for (const n of npcs) {
          n.active = show
          n.h.root.visible = show
        }
      }

      group.visible = show
      if (!show) {
        speaker?.bubbleEl.classList.remove('on')
        speaker = null
        for (const n of npcs) if (n.tag.style.display !== 'none') n.tag.style.display = 'none'
        return
      }

      const combat = game.players.some(p => p.lock || p.down || !['idle','run','sprint'].includes(p.state)) ||
        game.enemies.some(e => e.hp > 0 && e.aggro && Math.hypot(e.x-p0.x,e.z-p0.z)<10)
      const quiet = !combat && !game.vista && !(game.homecoming && game.time-game.homecoming.start < 6) && game.status === 'playing'
      const canSpeak = quiet && game.players.some(p=>p.hp > 0 && p.state==='idle')
      let best = Infinity, next = null
      camera.updateMatrixWorld()
      const stepDt = Math.min(0.08, Math.max(0.001, dt || 0.016))
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i]
        // Ground snap
        const gy = groundFn ? groundFn(n.x, n.z) : 0
        n.h.root.position.set(n.x, gy, n.z)

        // Nearest living player distance for facing & speech bubble
        let nearest = null, nd = Infinity
        for (const pl of game.players) {
          if (!pl || pl.hp <= 0) continue
          const d = Math.hypot(pl.x - n.x, pl.z - n.z)
          if (d < nd) { nd = d; nearest = pl }
        }
        const near = nd < 6.5
        let targetYaw = n.baseYaw
        if (near && nearest) {
          const toP = Math.atan2(nearest.x - n.x, nearest.z - n.z)
          // Blend facing toward player
          targetYaw = n.baseYaw + Math.atan2(Math.sin(toP - n.baseYaw), Math.cos(toP - n.baseYaw)) * 0.75
        }
        let dy = targetYaw - n.yaw
        dy = Math.atan2(Math.sin(dy), Math.cos(dy))
        n.yaw += dy * Math.min(1, 4 * stepDt)
        n.h.root.rotation.y = n.yaw

        // Idle animation via original createHero animate contract
        try {
          n.h.animate(stepDt, time, {
            state: 'idle', phase: (time * 0.25 + i * 0.23) % 1, combo: 0, preview: true,
            moveSide: 0, moveForward: 0, speed: 0, age: (time + i * 0.7) % 3.6, duration: 3.6, contact: 0
          })
        } catch {}

        const v = projected.set(n.x, gy + 1.99, n.z).project(camera)
        const sx = (v.x * .5 + .5) * innerWidth, sy = (.5 - v.y * .5) * innerHeight
        const visible = quiet && nd < 13 && v.z > -1 && v.z < 1 && sx > 38 && sx < innerWidth-38 &&
          sy > 60 && sy < innerHeight*.8 && !(sx>innerWidth*.79 && sy<innerHeight*.33)
        n.tag.style.display = visible ? 'block' : 'none'
        if (!visible) continue
        n.tag.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`
        n.tag.style.opacity = String(Math.min(1,(13-nd)*.24))
        // Keep the current speaker until another is clearly closer. A greeting
        // only appears if a player intentionally stops within talking distance.
        const edge = Math.min(134,innerWidth*.28)
        const score = nd + .96*Math.abs(v.x) - (speaker === n ? .55 : 0)
        if (canSpeak && nearest?.state==='idle' && nd < (speaker===n?3.95:3.35) &&
            sx > edge && sx < innerWidth-edge && sy > 141 && score < best) {
          best = score
          next = n
        }
      }
      if (speaker !== next) {
        speaker?.bubbleEl.classList.remove('on')
        speaker = next
        if (next) {
          next.lineTimer = 0
          const advice = lastModeKey === 'vale' ? [
            '东边芦花里藏着一口铃，西边那口在枫林。',
            '在纸鸢丘找找断线的风筝。镜草泽有人等着它。',
            '断鸢侯举剑时，先找四面风刃之间的空隙。',
            '两声铃响，就能去北关敲天风古钟。'
          ] : ['看见金光就弹反，再接重击回锋。','往东走能找到寒露东庭，先解决守灯者。',
            '连中两记轻击，接重击试试。剑尖能挑开重甲。','两庭的遗灯都亮起，龙骸的力量就会衰退。']
          next.bubbleEl.textContent = next.lineIdx === 0 ? advice[next.oldId] : next.lines[next.lineIdx-1]
          next.lineIdx = (next.lineIdx+1) % (next.lines.length+1)
        }
      }
      if (speaker) {
        speaker.lineTimer += stepDt
        speaker.bubbleEl.classList.toggle('on',speaker.lineTimer>.32 && speaker.lineTimer<5.6)
      }
    },
    dispose() {
      for (const n of npcs) { try { n.h.dispose?.() } catch {} }
      overlay.remove(); style.remove()
    }
  }
}
