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
  let lastModeKey = null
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
    .npc-tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);text-align:center;transition:opacity .25s;will-change:transform}
    .npc-name{display:inline-block;padding:4px 11px;min-width:88px;border-radius:12px;font:600 12px/1.4 "Noto Serif SC","Songti SC",serif;letter-spacing:.08em;color:#f7e7c3;background:rgba(12,18,32,.78);border:1px solid rgba(216,186,126,.48);box-shadow:0 2px 10px rgba(0,0,0,.4);white-space:nowrap}
    .npc-name small{display:block;font:400 9.5px/1.3 sans-serif;color:#c9d2ea;margin:2px 0 0;letter-spacing:0}
    .npc-bubble{margin:6px auto 0;max-width:212px;padding:6px 10px;border-radius:11px;font:11.5px/1.45 "PingFang SC","Microsoft YaHei",sans-serif;color:#1f2438;background:rgba(255,248,232,.94);border:1px solid rgba(184,145,80,.65);box-shadow:0 6px 20px rgba(0,0,0,.28);position:relative;opacity:0;transition:opacity .3s}
    .npc-bubble.on{opacity:1}
    .npc-bubble:after{content:'';position:absolute;left:50%;top:-6px;margin-left:-6px;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:6px solid rgba(255,248,232,.96)}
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
        tag.innerHTML = `<div class="npc-name">${info.name}<small>${info.title}</small></div><div class="npc-bubble"></div>`
        overlay.appendChild(tag)
        npcs.push({
          ...info, h, tag, bubbleEl: tag.querySelector('.npc-bubble'),
          x: 0, z: 0, baseYaw: 0, yaw: 0, tx: 0, tz: 0, active: true,
          lineIdx: 0, lineTimer: 0, bubbleUntil: 0, bubbleLine: '', lastNear: false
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

      if (!show) {
        for (const n of npcs) if (n.tag.style.display !== 'none') n.tag.style.display = 'none'
        return
      }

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

        // Speech bubble lifecycle
        n.lineTimer += stepDt
        const entered = near && !n.lastNear
        if (entered || (near && n.lineTimer > 7.5)) {
          if (!entered && near) n.lineIdx = (n.lineIdx + 1) % n.lines.length
          n.lineTimer = 0
          n.bubbleLine = n.lines[n.lineIdx % n.lines.length]
          n.bubbleUntil = time + 6.2
        }
        n.lastNear = near
        const showBubble = near && time < n.bubbleUntil && n.bubbleLine
        if (n.bubbleEl._line !== (showBubble ? n.bubbleLine : '')) {
          n.bubbleEl._line = showBubble ? n.bubbleLine : ''
          n.bubbleEl.textContent = showBubble ? n.bubbleLine : ''
        }
        n.bubbleEl.classList.toggle('on', !!showBubble)

        // Project to screen
        const camPos = camera.position
        const distToCam = Math.hypot(camPos.x - n.x, camPos.z - n.z)
        const v = new T.V(n.x, gy + 2.05 + (i % 2) * 0.32, n.z).project(camera)
        const sx = (v.x * 0.5 + 0.5) * window.innerWidth
        const sy = (-v.y * 0.5 + 0.5) * window.innerHeight
        const onScreen = v.z > -1 && v.z < 1 && sx > 40 && sx < window.innerWidth - 40 && sy > 30 && sy < window.innerHeight - 60 && distToCam < 38
        n.tag.style.display = onScreen ? 'block' : 'none'
        if (onScreen) {
          n.tag.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`
          n.tag.style.opacity = String(Math.max(0.35, Math.min(1, 1.4 - distToCam / 32)))
        }
      }
    },
    dispose() {
      for (const n of npcs) { try { n.h.dispose?.() } catch {} }
      overlay.remove(); style.remove()
    }
  }
}
