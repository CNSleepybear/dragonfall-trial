// Silver Sanctum playable battle mode (Silver Girls 5-roster action trial).
import * as T from '../l-BkoRo2O1y41P.js'
import { createSharedNPRUniforms } from '../actors/npr-material.js'
import { createSilverActor } from './actor.js'
import { SILVER_ROSTER, ARENA_INFO, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, BATTLE_TIMING, CLIP_LABEL, approachAngle, clampAngle } from './roster.js'
import { buildSanctum, createEnemyModel } from './world.js'
import { GIRL_ATTACK_MARKERS } from '../actors/silver-clip-markers.js'
import { JUMP_TOTAL_DURATION, JUMP_AIR_DURATION, JUMP_LAND_DURATION, dodgePlan } from '../actors/silver-action-math.js'
import { installExtraClips } from '../actors/extra-clips.js'
import { VFXManager } from './vfx.js'
import { ECLIPSE, GOLD_WINDOW, LOCK_PHASE, MOVES, visibleLane, insideLane, knightPose, lungeDelta, nextThreat, smooth, untilHit } from './duel.js'
import { SoundFX } from './sound.js'

const $ = id => document.getElementById(id)
const STORE_KEY = 'dragonfall.silverTrial.best.v1'
const clampAngle01 = v => Math.max(0, Math.min(1, v))
const BLESSINGS = ['完美闪避减少 2 秒战技冷却', '弹反为全队提供 20 点盾', '击破韧性恢复 8 点生命']

const WAVES = [
  { title: '第一幕 · 残影初现', sub: '金色扇面内按 F 弹反，接 K 突刺', list: [['shade', 6]] },
  { title: '第二幕 · 银卫巡夜', sub: '看清银卫突刺，锁向后侧闪', list: [['shade', 5], ['knight', 2]] },
  { title: '第三幕 · 黑街围猎', sub: '点亮三盏遗灯，获得不同的战斗赐福', list: [['shade', 5], ['knight', 3]] },
  { title: '终幕 · 银骸执事', sub: '「四方断风」赤纹转金时按 F 弹反，或走进对角空隙！', list: [['boss', 1], ['shade', 2]] }
]

const ENEMY_DEF = {
  shade: { name: '残月影偶', hp: 155, poise: 55, speed: 2.55, score: 80, color: 0xff5d7a },
  knight: { name: '失誓银卫', hp: 285, poise: 100, speed: 2.05, score: 150, color: 0xff6b7a },
  boss: { name: '银骸执事 · 奥兰', hp: 1180, poise: 210, speed: 2.3, score: 800, color: 0xd47aff }
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export class SilverGame {
  constructor(canvas, opts = {}) {
    this.canvas = canvas
    this.renderer = new T.a2({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    if (T.S && 'outputColorSpace' in this.renderer) this.renderer.outputColorSpace = T.S
    if ('shadowMap' in this.renderer) { this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = 2 }

    this.scene = new T.a4()
    this.camera = new T.y(44, window.innerWidth / window.innerHeight, 0.08, 260)
    this.nprShared = createSharedNPRUniforms()
    this.nprShared.uSceneLight.value = 0.8
    this.npr = { mix: 1, sharp: 0.45, outline: 0.0, rim: 1.0 }
    this.world = (opts.buildWorld || buildSanctum)(this.scene)
    this.soloIndex = opts.soloIndex
    this.vfx = new VFXManager(this.scene)
    this.sfx = new SoundFX()

    this.actors = []
    this.units = []
    this.enemies = []
    this.pickups = []
    this.mode = 'loading'
    this.selectedIdx = 0
    this.activeIdx = 0
    this.allyCount = 2 // 0 = solo, 2 = squad of 3, 4 = full party of 5
    this.deployed = []
    this.waveIdx = -1
    this.waveTimer = 0
    this.waveActive = false
    this.time = 0
    this.runTime = 0
    this.score = 0
    this.stats = { kills: 0, parries: 0, perfectDodges: 0, comboMax: 0, skills: 0, lamps: 0 }
    this.comboHits = 0
    this.comboTimer = 0
    this.resultShown = false
    this.endTimer = 0
    this.shakeT = 0
    this.shakeMag = 0

    this.keys = new Set()
    this.camYaw = Math.PI
    this.camPitch = 0.3
    this.camDist = 7.8
    this.camTarget = new T.V(0, 1.1, 0)
    this.camPos = new T.V(0, 3, -7.8)
    this.emoteMode = false
    this.actionDrawerOpen = false

    this.best = this._loadBest()
    this._floatPool = []
    this._enemyBarPool = []
    this._markerPool = []
    this._prevPad = []
    this._uiTick = 0

    this._bindInputs()
    this._buildStaticUI()
  }

  _loadBest() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {} } catch { return {} }
  }
  _saveBest() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.best)) } catch {}
  }

  async loadAll() {
    const manifest = await fetch('./assets/silver-girls/manifest.json').then(r => r.json())
    this.manifest = manifest
    const bar = $('load-bar-fill'), txt = $('load-text')
    let done = 0
    const jobs = SILVER_ROSTER.map((profile, idx) => async () => {
      if (this.soloIndex != null && this.soloIndex !== idx) return
      const meta = manifest.characters.find(c => c.id === profile.id)
      const actor = await createSilverActor(meta, profile, { nprShared: this.nprShared, ring: true, startClip: 'cb_idle' })
      installExtraClips(actor.player)
      this.actors[idx] = actor
      this.scene.add(actor.outer)
      actor.initTrail(this.scene, profile.accent || profile.color)
      // Fan formation on stage for background preview
      const a = (idx - 2) * 0.26
      actor.outer.position.set(Math.sin(a) * 4.2, 0, Math.cos(a) * 4.2 - 3.6)
      actor.outer.rotation.y = a * 0.55
      actor.player.play(['wave', 'peace', 'idle', 'heart', 'dance'][idx], 0)
      done += this.soloIndex == null ? 1 : 5
      if (bar) bar.style.width = `${done * 20}%`
      if (txt) txt.textContent = this.soloIndex != null ? '正在接引' + profile.name + ' …' : `正在唤醒白银少女 ${done} / 5 …`
    })
    await Promise.all(SILVER_ROSTER.map((_, i) => (async () => {
      // Stagger slightly so textures decode without long main-thread stalls
      await new Promise(r => setTimeout(r, i * 90))
      return jobs[i]()
    })()))

    // Initialize units
    this.units = SILVER_ROSTER.map((profile, idx) => ({
      idx, profile, actor: this.actors[idx],
      onField: !!this.actors[idx], x: Math.sin((idx - 2) * 0.26) * 4.2, z: Math.cos((idx - 2) * 0.26) * 4.2 - 3.6, yaw: (idx - 2) * 0.14,
      hp: profile.hp, maxHp: profile.hp, sta: profile.sta, maxSta: profile.sta, shield: 0,
      flasks: 3, down: false, downTimer: 0, inv: 0, parryT: 0, parryCd: 0, skillCd: 0,
      atk: null, lockMove: 0, overrideClip: null, overrideTimer: 0, overrideSpeed: 1,
      dodgeT: 0, dodgeDX: 0, dodgeDZ: 1, buffReprisal: 0, buffParry: 0,
      crouch: false, walkToggle: false, jumpT: 0, jumpHeight: 0, speed: 0,
      aiSkillCd: 6 + idx * 2, aiAttackCd: 0, aiPendingHit: null, aiCombo: 0,
      emote: null, isPlayer: false
    }))

    this._renderSelectCards()
    this.mode = 'select'
    $('loading-screen').hidden = true
    $('select-screen').hidden = false
    $('hud').hidden = true
    this._loopBound = this._loop.bind(this)
    this._lastT = performance.now()
    requestAnimationFrame(this._loopBound)
    return true
  }

  _renderSelectCards() {
    const wrap = $('select-cards')
    if (!wrap) return
    wrap.innerHTML = SILVER_ROSTER.map((p, i) => {
      const meta = this.manifest.characters.find(c => c.id === p.id)
      return `<button class="pick-card ${i === this.selectedIdx ? 'picked' : ''}" data-pick="${i}" style="--pc:${p.color};--pa:${p.accent}">
        <div class="pick-art"><img src="${meta.frontArt}" alt="${p.name}"></div>
        <div class="pick-body">
          <div class="pick-role">${p.role}</div>
          <div class="pick-name">${p.name} <small>${p.en}</small></div>
          <div class="pick-skill">战技 · ${p.skillName}</div>
          <div class="pick-mini">${p.archetype}</div>
        </div>
      </button>`
    }).join('')
    wrap.querySelectorAll('[data-pick]').forEach(b => {
      b.addEventListener('click', () => {
        this.selectedIdx = Number(b.dataset.pick)
        this.sfx.ui()
        this._renderSelectCards()
      })
      b.addEventListener('dblclick', () => this.start({ charIdx: this.selectedIdx }))
    })
    document.querySelectorAll('[data-ally]').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.ally) === this.allyCount)
      b.onclick = () => { this.allyCount = Number(b.dataset.ally); this.sfx.ui(); this._renderSelectCards() }
    })
    const bStart = $('btn-start-trial')
    if (bStart) bStart.onclick = () => this.start({ charIdx: this.selectedIdx })
    const bCodex = $('btn-select-codex')
    if (bCodex) bCodex.onclick = () => { location.href = './silver-codex.html' }
    const bestText = $('select-best')
    if (bestText) {
      const entries = Object.entries(this.best).map(([k, v]) => `${k}人团 最高 ${v.score} 分（${v.grade}）`)
      let masterTag = ''
      try { const cd = JSON.parse(localStorage.getItem('dragonfall.silverCodex.v1') || '{}'); if ((cd.clips || []).length >= 41) masterTag = '　✦ 图鉴称号：星辉传说' } catch {}
      bestText.textContent = (entries.length ? `星庭最佳战绩：${entries.join('　·　')}` : '尚无通关纪录 — 点亮三座遗灯，击败银骸执事吧！') + masterTag
    }
  }

  start(opts = {}) {
    this.sfx.ensure()
    if (opts.allyCount !== undefined) this.allyCount = opts.allyCount
    this.activeIdx = opts.charIdx !== undefined ? opts.charIdx : this.selectedIdx
    this.selectedIdx = this.activeIdx
    this._clearEnemies()
    this._clearPickups()
    this.vfx.clear()
    this.world.resetLamps()
    this.shakeT = 0; this.hitStop = 0
    this._floatPool.forEach(f => f.el.remove())
    this._floatPool.length = 0
    this.keys.clear()
    this.world.setAct(0)
    this.runTime = 0; this.score = 0; this.waveIdx = -1; this.waveActive = false; this.waveTimer = 2.2
    this.comboHits = 0; this.comboTimer = 0; this.resultShown = false; this.endTimer = 0
    this.pendingSkills = []; this.gearVolleys = []; this.zones = []
    this.stats = { kills: 0, parries: 0, perfectDodges: 0, comboMax: 0, skills: 0, lamps: 0 }

    // Deploy active + companions
    this.deployed = [this.activeIdx]
    for (let k = 1; k <= 4 && this.deployed.length < this.allyCount + 1; k++) {
      this.deployed.push((this.activeIdx + k) % 5)
    }
    const a0 = this.units[this.activeIdx]
    a0.x = 0; a0.z = -4; a0.yaw = 0
    this.units.forEach((u, idx) => {
      u.onField = this.deployed.includes(idx)
      if (!u.actor) return
      u.hp = u.maxHp = u.profile.hp
      u.sta = u.maxSta = u.profile.sta
      u.shield = 0; u.flasks = 3; u.down = false; u.inv = 1.5
      u.parryT = 0; u.parryCd = 0; u.skillCd = 0; u.atk = null; u.comboGraceT = 0; u.skillTrailT = 0
      u.lockMove = 0; u.overrideTimer = 0; u.dodgeT = 0; u.jumpT = 0; u.jumpHeight = 0
      u.buffReprisal = 0; u.buffParry = 0; u.aiSkillCd = 6 + idx; u.aiAttackCd = 1.2; u.aiPendingHit = null
      u.emote = null; u.crouch = false; u.walkToggle = false
      u.actor.lockTimer = 0; u.actor.lockClip = null; u.actor.overlay = null
      u.potionT = 0; u._perfectGiven = false; u.speed = 0; u.nextStage = 0; u.aiCombo = 0
      u.actor.trail?.clear()
      u.actor.player.play('cb_idle', 0)
      u.actor.player.paused = false
      u.actor.player.speed = 1
      u.actor.setWeaponVisible(true)
      u.actor.ring.visible = true
      u.actor.outer.visible = u.onField
      if (u.onField && idx !== this.activeIdx) {
        const slot = this.deployed.indexOf(idx)
        const ang = Math.PI + (slot % 2 === 1 ? -1 : 1) * (0.6 + Math.floor(slot / 2) * 0.55)
        u.x = a0.x + Math.sin(ang) * 2.4
        u.z = a0.z + Math.cos(ang) * 2.4
        u.yaw = 0
      } else if (idx === this.activeIdx) {
        u.isPlayer = true
      }
      u.isPlayer = (idx === this.activeIdx)
      u.actor.activeRing.visible = u.isPlayer
      u.actor.outer.position.set(u.x, 0, u.z)
      u.actor.outer.rotation.y = u.yaw
    })

    this.camYaw = Math.PI; this.camPitch = 0.325; this.camDist = this.deployed.length > 1 ? 7.9 : 6.9
    this.camTarget.set(a0.x, 1.1, a0.z)
    $('select-screen').hidden = true
    $('pause-screen').hidden = true
    $('result-screen').hidden = true
    $('action-drawer').hidden = true
    this.actionDrawerOpen = false
    $('hud').hidden = false
    this.mode = 'playing'
    this._buildPartyBar()
    this.toast(`「星门试炼」开启 — 操作 ${a0.profile.name}，${WAVES[0].title}`, 3.2)
    this.sfx.wave()
  }

  _bindInputs() {
    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight)
      this.camera.aspect = window.innerWidth / window.innerHeight
      this.camera.updateProjectionMatrix()
    })

    window.addEventListener('keydown', e => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      this.sfx.ensure()
      if (this.mode === 'select') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { this.selectedIdx = (this.selectedIdx + 4) % 5; this._renderSelectCards() }
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') { this.selectedIdx = (this.selectedIdx + 1) % 5; this._renderSelectCards() }
        else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.start({ charIdx: this.selectedIdx }) }
        return
      }
      if (e.code === 'Escape') {
        if (this.actionDrawerOpen) this.toggleActionDrawer(false)
        else if (this.mode === 'playing' || this.mode === 'paused') this.togglePause()
        return
      }
      if (this.mode !== 'playing') return
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      this.keys.add(e.code)
      if (e.repeat) return
      const u = this.units[this.activeIdx]
      switch (e.code) {
        case 'KeyJ': this.tryLight(u); break
        case 'KeyK': this.tryHeavy(u); break
        case 'Space': this.tryDodge(u); break
        case 'KeyF': this.tryParry(u); break
        case 'KeyQ': this.trySkill(u); break
        case 'KeyR': this.tryPotion(u); break
        case 'KeyE': this.interact(); break
        case 'KeyC': u.crouch = !u.crouch; u.crouch && (u.walkToggle = false); this.toast(u.crouch ? '蹲伏姿态（再按 C 起身）' : '起身', 1.2); break
        case 'KeyV': u.walkToggle = !u.walkToggle; u.walkToggle && (u.crouch = false); this.toast(u.walkToggle ? '慢步模式（V 切回奔跑）' : '奔跑模式', 1.2); break
        case 'KeyX': this.tryJump(u); break
        case 'KeyB': this.toggleActionDrawer(); break
        case 'Tab': this.cycleCharacter(); break
        default:
          if (/^Digit[1-5]$/.test(e.code)) this.switchTo(Number(e.code.slice(-1)) - 1)
      }
    })
    window.addEventListener('keyup', e => { this.keys.delete(e.code) })
    window.addEventListener('blur', () => { this.keys.clear() })

    this.canvas.addEventListener('contextmenu', e => e.preventDefault())
    let downInfo = null
    this.canvas.addEventListener('pointerdown', e => {
      if (this.mode !== 'playing') return
      this.sfx.ensure()
      downInfo = { x: e.clientX, y: e.clientY, btn: e.button, moved: false }
      this.canvas.setPointerCapture?.(e.pointerId)
    })
    this.canvas.addEventListener('pointermove', e => {
      if (!downInfo) return
      const dx = e.clientX - downInfo.x, dy = e.clientY - downInfo.y
      if (Math.hypot(dx, dy) > 6) downInfo.moved = true
      if (downInfo.moved) {
        this.camYaw -= (e.movementX || 0) * 0.0055
        this.camPitch = Math.max(0.08, Math.min(1.05, this.camPitch + (e.movementY || 0) * 0.0045))
      }
    })
    this.canvas.addEventListener('pointerup', e => {
      if (!downInfo) return
      if (!downInfo.moved && this.mode === 'playing') {
        const u = this.units[this.activeIdx]
        if (downInfo.btn === 0) this.tryLight(u)
        else if (downInfo.btn === 2) this.tryHeavy(u)
      }
      downInfo = null
    })
    this.canvas.addEventListener('wheel', e => {
      if (this.mode !== 'playing') return
      this.camDist = Math.max(3.6, Math.min(13, this.camDist + e.deltaY * 0.006))
    }, { passive: true })
  }

  _buildStaticUI() {
    $('btn-pause-continue')?.addEventListener('click', () => this.togglePause(false))
    $('btn-pause-restart')?.addEventListener('click', () => this.start({ charIdx: this.activeIdx }))
    $('btn-pause-codex')?.addEventListener('click', () => { location.href = './silver-codex.html' })
    $('btn-pause-home')?.addEventListener('click', () => { location.href = './index.html' })
    $('btn-pause-allsame')?.addEventListener('click', () => {
      this.togglePause(false)
      this.toggleActionDrawer(false)
      this.deployed.forEach((idx, k) => {
        const u = this.units[idx]
        if (!u.down) u.actor.playClip(['dance', 'wave', 'heart', 'spin', 'peace'][k % 5], 0.2, 1, true)
      })
      this.toast('✦ 星庭小剧场 — 全员即兴演出！', 3)
    })
    $('btn-res-allies')?.addEventListener('click', () => {
      this.allyCount = (this.allyCount + 2) % 6
      const label = this.allyCount === 0 ? '独行（仅出战角色）' : this.allyCount === 2 ? '三人小队（你 + 2 位 AI）' : '五人全团（你 + 4 位 AI）'
      $('btn-res-allies').textContent = '同伴协战：' + label
      if (this.mode === 'playing' || this.mode === 'paused') this._redeployKeepPositions()
      this.sfx.ui()
    })
    $('btn-pause-restart') && ($('btn-pause-restart').textContent = '从第一幕重新挑战')
    $('btn-pause-npr')?.addEventListener('click', () => {
      this.npr.mix = this.npr.mix > 0.5 ? 0 : 1
      this._applyNPR()
      $('btn-pause-npr').textContent = '渲染风格：' + (this.npr.mix > 0.5 ? 'NPR 二次元色阶' : 'PBR 原图材质')
    })
    $('btn-result-retry')?.addEventListener('click', () => this.start({ charIdx: this.selectedIdx }))
    $('btn-result-codex')?.addEventListener('click', () => { location.href = './silver-codex.html' })
    $('btn-result-home')?.addEventListener('click', () => { location.href = './index.html' })
    $('btn-next-wave-now')?.addEventListener('click', () => { if (!this.waveActive) this._startNextWave() })

    // HUD top-right buttons
    $('hud-btns')?.addEventListener('click', e => {
      const act = e.target?.dataset?.hud
      if (!act) return
      if (act === 'npr') { this.npr.mix = this.npr.mix > 0.5 ? 0 : 1; this._applyNPR() }
      else if (act === 'sound') { this.sfx.muted = !this.sfx.muted; e.target.textContent = this.sfx.muted ? '静音' : '音效' }
      else if (act === 'drawer') this.toggleActionDrawer()
      else if (act === 'pause') this.togglePause()
      else if (act === 'codex') location.href = './silver-codex.html'
    })
  }

  _applyNPR() {
    this.actors.forEach(a => a && a.setNPR(this.nprShared, this.npr.mix, this.npr.sharp, this.npr.outline, this.npr.rim))
  }

  _redeployKeepPositions() {
    const desired = [this.activeIdx]
    for (let k = 1; k <= 4 && desired.length < this.allyCount + 1; k++) {
      const cand = (this.activeIdx + k) % 5
      desired.push(cand)
    }
    this.deployed = desired
    const a0 = this.units[this.activeIdx]
    this.units.forEach((u, idx) => {
      const nowOn = desired.includes(idx)
      if (nowOn && !u.onField) {
        u.onField = true
        u.hp = Math.max(u.hp, u.maxHp * 0.8)
        u.down = false; u.flasks = 3
        u.x = a0.x + (Math.random() - 0.5) * 2.5
        u.z = a0.z - 2.2 - Math.random() * 1.2
        u.actor.player.play('idle', 0.2)
        this.vfx.ring(u.x, u.z, 1.4, u.profile.color, 0.6)
      } else if (!nowOn && u.onField) {
        this._releaseControl(u); u.onField = false
        this.vfx.ring(u.x, u.z, 1.2, u.profile.color, 0.5)
      }
      u.actor.outer.visible = u.onField
    })
    this._buildPartyBar()
  }

  _releaseControl(u) {
    // A player strike must not freeze indefinitely when its owner becomes an AI unit.
    // A pending AI attack may not discharge later when control switches back either.
    u.atk = null; u.aiPendingHit = null; u.parryT = 0; u.dodgeT = 0
    u.comboGraceT = 0; u.overrideTimer = 0; u.emote = null
    this._cancelJump(u)
    if (!this.pendingSkills.some(c => c.u === u)) {
      u.lockMove = 0; u.actor.lockTimer = 0; u.actor.lockClip = null
      u.actor.trail?.clear()
    }
  }

  switchTo(idx) {
    if (this.mode !== 'playing') return false
    const target = this.units[idx]
    if (!target || this.endTimer > 0) return false
    if (target.down) {
      this.toast(target.onField ? `${target.profile.name} 倒下了，靠近按 E 救援` : `${target.profile.name} 已力竭，无法替补`, 2)
      return false
    }
    const oldIdx = this.activeIdx
    if (oldIdx === idx) return true
    const oldU = this.units[oldIdx]
    this._releaseControl(oldU)
    this._releaseControl(target)
    if (!target.onField) {
      // Swap benched heroine into old heroine's deployed slot
      target.onField = true
      if (target.hp <= 0) target.hp = target.maxHp * 0.6
      target.down = false
      target.x = oldU.x; target.z = oldU.z; target.yaw = oldU.yaw
      target.inv = 0.8
      target.actor.player.play('idle', 0)
      target.actor.outer.visible = true
      oldU.onField = false
      oldU.actor.outer.visible = false
      oldU.atk = null
      const di = this.deployed.indexOf(oldIdx)
      if (di >= 0) this.deployed[di] = idx
      else this.deployed.push(idx)
      this.vfx.ring(target.x, target.z, 2.0, target.profile.color, 0.55)
      this.vfx.sparks(target.x, 1.1, target.z, target.profile.color, 24, 4)
    }
    this.activeIdx = idx
    this.units.forEach((u, i) => { u.isPlayer = i === idx; u.actor.activeRing.visible = u.isPlayer && u.onField })
    target.emote = null
    this.sfx.ui()
    this.toast(`出战切换 → ${target.profile.name} · ${target.profile.role}`, 1.8)
    this._buildPartyBar()
    return true
  }

  cycleCharacter() {
    const n = this.deployed.length
    if (n <= 1) return
    const curPos = this.deployed.indexOf(this.activeIdx)
    for (let step = 1; step <= n; step++) {
      const cand = this.deployed[(curPos + step) % n]
      if (!this.units[cand].down) { this.switchTo(cand); return }
    }
  }

  _buildPartyBar() {
    const bar = $('party-bar')
    if (!bar) return
    bar.innerHTML = SILVER_ROSTER.map((p, i) => {
      const meta = this.manifest.characters.find(c => c.id === p.id)
      return `<div class="party-slot" data-pslot="${i}" style="--pc:${p.color}" title="点击或按 ${i + 1} 切换 ${p.name}">
        <img src="${meta.frontArt}" alt="">
        <div class="ps-info"><b>${p.name}</b><div class="ps-hp"><i></i></div></div>
        <span class="ps-key">${i + 1}</span>
        <span class="ps-tag"></span>
      </div>`
    }).join('')
    bar.querySelectorAll('[data-pslot]').forEach(el => {
      el.addEventListener('click', () => this.switchTo(Number(el.dataset.pslot)))
    })
  }

  togglePause(force) {
    if (this.mode !== 'playing' && this.mode !== 'paused') return
    const toPause = force !== undefined ? force : this.mode === 'playing'
    this.mode = toPause ? 'paused' : 'playing'
    $('pause-screen').hidden = !toPause
    if (toPause) {
      this.keys.clear()
      const btn = $('btn-res-allies')
      if (btn) btn.textContent = '同伴协战：' + (this.allyCount === 0 ? '独行（仅出战角色）' : this.allyCount === 2 ? '三人小队（你 + 2 位 AI）' : '五人全团（你 + 4 位 AI）')
    }
  }

  toggleActionDrawer(force) {
    this.actionDrawerOpen = force !== undefined ? force : !this.actionDrawerOpen
    const el = $('action-drawer')
    el.hidden = !this.actionDrawerOpen
    if (this.actionDrawerOpen && !el.dataset.built) {
      el.innerHTML = `<div class="ad-head"><b>星庭动作试演库 · 60 套（含剑术与 Ajian 全身动作）</b><button id="ad-close">收起 (B)</button></div>
        <div class="ad-note">点选动作让当前角色立即表演（移动或攻击可随时打断）。</div>
        <div class="ad-groups">${[BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, ...ALL_CLIP_GROUPS].map(([g, en, items]) =>
          `<div class="ad-g"><small>${g} · ${en}</small><div class="ad-grid">${items.map(([k, label]) => `<button data-emote="${k}">${label}</button>`).join('')}</div></div>`
        ).join('')}</div>`
      el.dataset.built = '1'
      el.querySelector('#ad-close').onclick = () => this.toggleActionDrawer(false)
      el.querySelectorAll('[data-emote]').forEach(b => {
        b.onclick = () => this.performEmote(b.dataset.emote)
      })
    }
  }

  performEmote(clipName) {
    const u = this.units[this.activeIdx]
    if (u.down || this.pendingSkills.some(c => c.u === u) || this.mode !== 'playing') return
    this._releaseControl(u)
    if (this.actionDrawerOpen) this.toggleActionDrawer(false)
    u.emote = { clip: clipName }
    u.actor.lockTimer = 0; u.actor.lockClip = null
    u.actor.playClip(clipName, 0.18, 1, true)
    if ((clipName.startsWith('cb_') && !['cb_idle', 'cb_guard', 'cb_hit', 'cb_down'].includes(clipName)) || clipName === 'aj_wrist_flurry') u.actor.emitTrail(0.4)
    u.lockMove = clipName.startsWith('cb_') ? 0.25 : 0.35
    this.toast(`${u.profile.name} · ${CLIP_LABEL[clipName] || clipName}`, 2)
  }

  // ---------------- Combat actions ----------------
  tryLight(u) {
    if (u.down || this.mode !== 'playing') return false
    u.emote = null
    if (u.atk) {
      if (u.atk.kind === 'light' && u.atk.t > u.atk.dur * 0.25 && u.atk.stage < 2) u.atk.queued = true
      return false
    }
    if (u.lockMove > 0 || u.dodgeT > 0.16 || u.sta < 6) return false
    u.crouch = false
    // Combo grace window: pressing J shortly after a swing recovers continues stage 1/2 instead of resetting
    const stage = (u.comboGraceT > 0 && Number.isFinite(u.nextStage)) ? Math.max(0, Math.min(2, u.nextStage)) : 0
    u.comboGraceT = 0
    this._startLightStage(u, stage)
    return true
  }

  _softFaceTarget(u, maxDist = 5.6) {
    let best = null, bestScore = Infinity
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.state === 'dead') continue
      const dx = e.x - u.x, dz = e.z - u.z
      const d = Math.hypot(dx, dz)
      if (d > maxDist) continue
      const ang = Math.abs(clampAngle(Math.atan2(dx, dz) - u.yaw))
      if (ang > 1.85 && d > 2.4) continue // allow wide front cone, or close proximity magnetism
      const score = d + ang * 0.8
      if (score < bestScore) { bestScore = score; best = e }
    }
    if (best) {
      u.yaw = Math.atan2(best.x - u.x, best.z - u.z)
      return best
    }
    return null
  }

  _startLightStage(u, stage) {
    this._cancelJump(u)
    const tgt = this._softFaceTarget(u, 6.0)
    const distance = tgt ? Math.hypot(tgt.x - u.x, tgt.z - u.z) : Infinity
    const pull = distance < 5.2 ? Math.min(0.45, Math.max(0, (distance - 2.2) * 0.16)) : 0
    u.dodgeT = 0; u.overrideTimer = 0; u.parryT = 0
    const names = ['cb_slash1', 'cb_slash2', 'cb_slash3']
    const useBaked = u.actor.player.has(names[stage])
    const clipName = useBaked ? names[stage] : null
    // Paced close to native full-body UAL2 swing speed (~1.2x / 1.2x / 0.92x) for weight instead of rushed 1.85x swings
    const durs = [0.62, 0.70, 0.78]
    const dur = durs[stage]
    let hits = [0.30 * dur], dmg = [28, 33, 50][stage] * u.profile.atk
    let range = [3.2, 3.3, 3.9][stage], arc = [2.5, 2.5, 3.1][stage], poise = [18, 22, 42][stage]
    const step = Math.min([0.62, 0.67, 0.82][stage] + pull, Math.max(0, distance - 1.2))
    const perGirl = GIRL_ATTACK_MARKERS[u.profile.id]
    const hf = clipName ? (perGirl?.[clipName] ?? BATTLE_TIMING[clipName].hitFrac) : 0.3
    hits = [hf * dur]
    u.atk = { kind: 'light', stage, t: 0, dur, hits, done: new Set(), queued: false, clipName, trailColor: u.profile.color, dmg, range, arc, poise, step }
    u.sta = Math.max(0, u.sta - 6)
    u.lockMove = 0.08
    if (useBaked) {
      const cd = u.actor.player.clips[clipName].duration || dur
      u.actor.playClip(clipName, 0.085, cd / dur, true)
    } else {
      u.actor.triggerUpper('slash' + (stage + 1), dur)
    }
  }

  tryHeavy(u) {
    if (this.mode !== 'playing' || u.down) return false
    if (u.atk?.kind === 'light' && u.atk.t >= u.atk.hits[0]) {
      u.atk.queued = 'heavy'
      return false
    }
    if (u.atk || u.dodgeT > 0.16 || u.lockMove > 0 || u.sta < 18) return false
    this._cancelJump(u)
    u.emote = null; u.crouch = false
    u.sta -= 18
    u.dodgeT = 0; u.overrideTimer = 0; u.parryT = 0; u.comboGraceT = 0
    const tgt = this._softFaceTarget(u, 6.0)
    const distance = tgt ? Math.hypot(tgt.x - u.x, tgt.z - u.z) : Infinity
    const counter = u.buffReprisal > 0 || u.buffParry > 0
    const clipName = counter ? 'cb_thrust' : 'cb_heavy'
    const timing = BATTLE_TIMING[clipName]
    const dur = timing.dur
    const useBaked = u.actor.player.has(clipName)
    const hf = GIRL_ATTACK_MARKERS[u.profile.id]?.[clipName] ?? timing.hitFrac
    u.atk = { kind: 'heavy', sub: clipName, stage: 0, t: 0, dur, hits: [hf * dur], trailColor: counter ? 0xffe08a : u.profile.color, done: new Set(),
      dmg: (counter ? 96 : 84) * u.profile.atk, range: counter ? 4.8 : 4.5, arc: counter ? 1.6 : Math.PI * 2,
      poise: counter ? 85 : 68, step: Math.min(counter ? 1.32 : 0.53, Math.max(0, distance - 1.2)), clipName: useBaked ? clipName : null }
    u.lockMove = 0.12
    if (useBaked) {
      const cd = u.actor.player.clips[clipName].duration || dur
      u.actor.playClip(clipName, 0.09, cd / dur, true)
    } else {
      u.actor.triggerUpper('heavy', dur)
    }
    this.sfx.heavy()
    return true
  }

  tryDodge(u) {
    if (u.down || u.sta < 14 || u.dodgeT > 0 || this.pendingSkills.some(c => c.u === u) || this.mode !== 'playing') return false
    this._cancelJump(u)
    u.emote = null; u.atk = null; u.crouch = false
    u.actor.lockClip = null
    u.sta -= 14
    u._perfectGiven = false
    u.parryT = 0; u.comboGraceT = 0
    u.dodgeT = 0.40
    u.inv = Math.max(u.inv, 0.30)
    u.lockMove = 0
    const input = this._moveInput()
    if (input.len > 0.05) { u.dodgeDX = input.x; u.dodgeDZ = input.z }
    else { u.dodgeDX = -Math.sin(u.yaw); u.dodgeDZ = -Math.cos(u.yaw) }
    const dodgeYaw = input.len > 0.05 ? Math.atan2(u.dodgeDX, u.dodgeDZ) : Math.atan2(u.dodgeDX, u.dodgeDZ)
    const dp = dodgePlan({ yaw: u.yaw, dodgeYaw })
    const clip = dp.clip === 'st_jump' ? 'ual_slide' : dp.clip
    const cd = u.actor.player.clips[clip]?.duration || 0.9
    u.overrideClip = clip
    u.overrideTimer = 0.40
    u.overrideSpeed = Math.min(3.2, cd / 0.4)
    u.actor.lockTimer = 0
    this.sfx.dodge()
    return true
  }

  tryParry(u) {
    if (u.down || u.parryCd > 0 || this.pendingSkills.some(c => c.u === u) || this.mode !== 'playing') return false
    this._cancelJump(u)
    u.emote = null
    u.atk = null; u.aiPendingHit = null; u.dodgeT = 0; u.overrideTimer = 0; u.comboGraceT = 0
    u.parryCd = 0.95
    u.parryT = u.profile.parry
    if (u.actor.player.has('cb_guard')) {
      const gd = u.actor.player.clips['cb_guard'].duration || 0.44
      const hold = Math.max(0.38, u.profile.parry)
      u.actor.playClip('cb_guard', 0.08, gd / hold, true)
    } else u.actor.triggerUpper('parry', Math.max(0.38, u.profile.parry))
    this.sfx.parry(false)
    this.vfx.ring(u.x, u.z, 1.7, 0xffe08a, 0.32, 0.9, 0.92)

    const threat = nextThreat(this.enemies, u)
    if (threat && threat.remaining <= GOLD_WINDOW) {
      u.yaw = Math.atan2(threat.e.x - u.x, threat.e.z - u.z)
      u.parryT = Math.max(u.parryT, threat.remaining + 0.08)
    }
    return true
  }

  trySkill(u, byAI = false) {
    if (u.down || u.skillCd > 0 || this.mode !== 'playing') return false
    if (!byAI && u.sta < 20) { this.toast('耐力不足，稍候再战技', 1.2); return false }
    if (!byAI) u.sta -= 20
    u.emote = null; u.atk = null; u.crouch = false; u.dodgeT = 0
    this._cancelJump(u)
    u.parryT = 0; u.aiPendingHit = null; u.comboGraceT = 0; u.overrideTimer = 0
    u.skillCd = u.profile.cd
    u.inv = Math.max(u.inv, 0.85)
    // Player melee heroes cast with signature physical weapon moves whose blade-impact peak aligns with the burst
    const sigMap = { 1: { clip: 'cb_slash3', dur: 0.92 }, 3: { clip: 'cb_heavy', dur: 1.15 }, 4: { clip: 'spin', dur: 1.6 } }
    const sig = sigMap[u.profile.id]
    const skillClip = (sig && u.actor.player.has(sig.clip)) ? sig.clip : 'magic'
    const clipDur = u.actor.player.clips[skillClip]?.duration || 3
    const dur = sig ? sig.dur : (byAI ? 1.75 : 2.05)
    u.actor.playClip(skillClip, sig ? 0.11 : 0.16, clipDur / dur, true)
    u.lockMove = dur * 0.72
    u.skillTrailT = 0
    if (!byAI) this.stats.skills++
    this.sfx.skill(u.idx)
    const speedMul = byAI ? 0.78 : 1
    let burstT = byAI ? 0.62 : 0.72
    if (sig) {
      const marker = GIRL_ATTACK_MARKERS[u.profile.id]?.[skillClip] ?? 0.35
      burstT = Math.max(0.22, Math.min(dur * 0.8, marker * dur))
    }
    this.pendingSkills = this.pendingSkills || []
    this.pendingSkills.push({ u, t: burstT, mul: speedMul, melee: !!sig })
    return true
  }

  _castSkillBurst(u, mul) {
    const p = u.profile
    const x = u.x, z = u.z
    this.vfx.ring(x, z, p.id === 1 || p.id === 4 ? 7.5 : 7, p.color, 0.7)
    this.vfx.pillar(x, z, p.id === 2 ? 2.2 : 1.6, p.color, 0.9)
    this.vfx.sparks(x, 1.5, z, p.accent, 36, 7, 0.9)
    if (p.id === 1) {
      // Viola: timewarp zone + burst
      this.vfx.magicCircle(x, z, 7.5, '#9db8ff', 5.2, 'clock')
      this.zones = this.zones || []
      this.zones.push({ type: 'slow', x, z, r: 7.5, t: 0, life: 5.2 })
      this._hitEnemies({ ox: x, oz: z, yaw: u.yaw, range: 7.5, arc: Math.PI * 2, dmg: 145 * mul, poise: 45, owner: u, slow: 5.0, color: 0x9db8ff })
    } else if (p.id === 2) {
      // Lux: burst + shields
      for (const a of this.units) {
        if (!a.onField || a.down) continue
        if (Math.hypot(a.x - x, a.z - z) <= 9.5) {
          a.shield = Math.max(a.shield, 40)
          this.vfx.ring(a.x, a.z, 1.2, 0xe0b3ff, 0.5)
        }
      }
      this._hitEnemies({ ox: x, oz: z, yaw: u.yaw, range: 7.2, arc: Math.PI * 2, dmg: 180 * mul, poise: 60, owner: u, knock: 4.5, color: 0xe0b3ff })
    } else if (p.id === 3) {
      // Akari: rose field with damage over time
      this.vfx.magicCircle(x, z, 6.5, '#ff4d6d', 3.6, 'rose')
      this.zones = this.zones || []
      this.zones.push({ type: 'burn', x, z, r: 6.5, t: 0, life: 3.4, tick: 0.25, owner: u })
      this._hitEnemies({ ox: x, oz: z, yaw: u.yaw, range: 6.5, arc: Math.PI * 2, dmg: 160 * mul, poise: 95, owner: u, knock: 5.5, color: 0xff4d6d })
    } else if (p.id === 4) {
      // Cyan: orbiting gears + homing bolts
      const ownerRef = u
      this.vfx.orbitGears(() => ({ x: ownerRef.x, z: ownerRef.z }), 2.4, 0x5fd3c7, 5.5, 6)
      this.gearVolleys = this.gearVolleys || []
      this.gearVolleys.push({ u, left: 12, t: 0.12, mul, baseAngle: Math.random() * 6 })
      this._hitEnemies({ ox: x, oz: z, yaw: u.yaw, range: 4.2, arc: Math.PI * 2, dmg: 85 * mul, poise: 30, owner: u, color: 0x8fffee })
    } else {
      // Luna: moonlight wave + heal & revive team
      for (const a of this.units) {
        if (!a.onField) continue
        if (Math.hypot(a.x - x, a.z - z) <= 14) {
          if (a.down) { a.down = false; a.hp = a.maxHp * 0.32; a.inv = 1.5; a.actor.playClip(a.actor.player.has('st_standUp') ? 'st_standUp' : 'idle', 0.2, 1.2, true); a.lockMove = 0.5; this.toast(`月华复苏 · ${a.profile.name} 重新站起！`, 2.4) }
          else a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.42)
          this.vfx.ring(a.x, a.z, 1.5, 0xbfffe8, 0.8)
          this.vfx.sparks(a.x, 0.8, a.z, 0xbfffe8, 20, 4, 0.9)
        }
      }
      this._hitEnemies({ ox: x, oz: z, yaw: u.yaw, range: 8.2, arc: Math.PI * 2, dmg: 135 * mul, poise: 55, owner: u, color: 0xd9fff4 })
    }
  }

  tryPotion(u) {
    if (u.down || u.flasks <= 0 || u.hp >= u.maxHp || this.mode !== 'playing') {
      if (u.flasks <= 0) this.toast(this.soloIndex == null ? '药瓶已空 — 前往点亮的遗灯按 E 补充' : '药瓶已空', 1.8)
      return false
    }
    if (u.potionT > 0 || u.atk || u.dodgeT > 0 || u.lockMove > 0) return false
    u.flasks--
    u.parryT = 0; u.comboGraceT = 0
    u.potionT = 0.92
    u.jumpT = 0; u.jumpHeight = 0
    const heal = Math.min(u.maxHp - u.hp, u.maxHp * 0.42)
    u.hp = Math.min(u.maxHp, u.hp + heal)
    u.actor.emitTrail(0.2, 0x9dffb8)
    this.vfx.ring(u.x, u.z, 1.4, 0x9dffb8, 0.6)
    this.vfx.sparks(u.x, 1.0, u.z, 0x9dffb8, 20, 3.2, 0.8)
    this.addFloat(u.x, 1.9, u.z, `+${Math.round(heal)}`, '#9dffb8', true)
    this.sfx.lamp()
    return true
  }

  _cancelJump(u) {
    u.jumpT = 0; u.jumpHeight = 0; u.landT = 0; u.potionT = 0
  }

  tryJump(u) {
    if (u.down || u.jumpT > 0 || u.atk || u.dodgeT > 0 || u.lockMove > 0 || this.mode !== 'playing') return false
    u.emote = null; u.crouch = false
    u.jumpT = JUMP_TOTAL_DURATION
    u._airTime = 0
    u.potionT = 0
    u.overrideClip = null; u.overrideTimer = 0
    u.jumpHeight = 0
    u.actor.lockTimer = 0; u.actor.lockClip = null
    this.sfx.dodge()
    return true
  }

  interact() {
    const u = this.units[this.activeIdx]
    if (u.down || this.mode !== 'playing') return false
    // Revive nearby downed ally
    for (const a of this.units) {
      if (a.onField && a.down && a !== u && Math.hypot(a.x - u.x, a.z - u.z) <= 2.5) {
        a.down = false; a.hp = a.maxHp * 0.45; a.inv = 1.5
        a.actor.playClip(a.actor.player.has('st_standUp') ? 'st_standUp' : 'idle', 0.2, 1.2, true)
        a.lockMove = 0.5
        this.vfx.ring(a.x, a.z, 1.8, a.profile.color, 0.7)
        this.sfx.lamp()
        this.toast(`✦ 扶起同伴 ${a.profile.name}，继续并肩作战！`, 2.4)
        return true
      }
    }
    // Lamp shrine
    for (const L of this.world.lamps) {
      if (Math.hypot(L.x - u.x, L.z - u.z) <= 2.9) {
        const first = !L.lit
        if (first) {
          this.world.setLampLit(L.idx, true); this.stats.lamps++; this.score += 100
          this.vfx.ring(L.x, L.z, 6, L.color, 0.95)
          this.vfx.sparks(L.x, 1.8, L.z, L.color, 32, 3.8)
        }
        if (L.healCooldown <= 0 || first) {
          L.healCooldown = 12
          for (const a of this.units) {
            if (!a.onField) continue
            a.hp = a.down ? a.maxHp * 0.4 : Math.min(a.maxHp, a.hp + a.maxHp * 0.5)
            if (a.down) { a.down = false; a.actor.playClip(a.actor.player.has('st_standUp') ? 'st_standUp' : 'idle', 0.2, 1.2, true); a.lockMove = 0.5 }
            a.flasks = 3; a.sta = a.maxSta; a.skillCd = Math.max(0, a.skillCd - 4)
            this.vfx.ring(a.x, a.z, 1.4, L.color, 0.7)
          }
          this.sfx.lamp()
          this.toast(first ? `✦ ${L.name} · ${BLESSINGS[L.idx]}` : `✦ 「${L.name}」赐福：恢复生命并补满药瓶`, 2.6)
          return true
        } else {
          this.toast(`遗灯祝福冷却中（${Math.ceil(L.healCooldown)}s）`, 1.4)
          return false
        }
      }
    }
    this.toast('附近没有可互动的遗灯或倒地同伴', 1.4)
    return false
  }

  // ---------------- Enemy & wave management ----------------
  _clearEnemies() {
    for (const e of this.enemies) {
      this.scene.remove(e.model.group)
      e.model.dispose()
      this._removeTelegraphs(e)
    }
    this.enemies = []
  }
  _clearPickups() {
    for (const p of this.pickups) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose() }
    this.pickups = []
  }

  _startNextWave() {
    if (this.waveIdx + 1 >= WAVES.length) return
    this.waveIdx++
    this.waveActive = true
    const w = WAVES[this.waveIdx]
    const sizeMul = 1 + 0.32 * (this.deployed.length - 1)
    let n = 0
    for (const [kind, count] of w.list) {
      for (let k = 0; k < count; k++) {
        const a = (n * 2.39996 + this.waveIdx * 1.1) % (Math.PI * 2)
        const r = kind === 'boss' ? 13 : 16 + (k % 3) * 1.6
        this._spawnEnemy(kind, Math.sin(a) * r, Math.cos(a) * r, sizeMul)
        n++
      }
    }
    this.world.setAct(this.waveIdx)
    this.sfx.wave()
    const banner = $('wave-banner')
    if (banner) { banner.innerHTML = `<h3>${w.title}</h3><p>${w.sub}</p>`; banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show') }
  }

  _spawnEnemy(kind, x, z, mul = 1) {
    const d = ENEMY_DEF[kind]
    const model = createEnemyModel(kind)
    model.baseScale = model.group.scale.x || 1
    model.group.position.set(x, 0, z)
    this.scene.add(model.group)
    const maxHp = Math.round(d.hp * mul * (kind === 'boss' ? 1.45 : 1.1))
    const e = {
      kind, name: d.name, model, x, z, yaw: Math.atan2(-x, -z),
      hp: maxHp, maxHp, poise: d.poise * (1 + 0.15 * (this.deployed.length - 1)), maxPoise: d.poise * (1 + 0.15 * (this.deployed.length - 1)),
      speed: d.speed, radius: model.radius, reward: d.score,
      state: 'spawn', age: 0, slowT: 0, burnT: 0, burnTick: 0, burnOwner: null,
      attackCd: 0.8 + Math.random(), move: null, windupDur: 1, strikeDone: false,
      moveCycle: 0, telegraphs: [], animPhase: Math.random() * 6, walkAmt: 0
    }
    this.enemies.push(e)
    this.vfx.pillar(x, z, 0.9, d.color, 1.0)
    this.vfx.ring(x, z, 1.8, d.color, 0.8)
    return e
  }

  _makeTelegraphs(e, mv) {
    this._removeTelegraphs(e)
    const group = new T.G()
    this.scene.add(group)
    e.teleGroup = group
    e.nextLane = 0; e.originX = e.x; e.originZ = e.z
    e.teleItems = mv.lanes.map(lane => {
      const radius = lane.radius, start = -Math.PI / 2 + lane.off - lane.arc / 2
      const layer = (geometry, y) => {
        const mesh = new T.c(geometry, new T.g({ color: 0xff4766, transparent: true, depthWrite: false, side: 2 }))
        mesh.rotation.x = -Math.PI / 2
        mesh.position.y = y
        group.add(mesh)
        return mesh
      }
      const field = layer(new T.q(radius, 64, start, lane.arc), 0.047)
      const rim = layer(new T.a9(radius - 0.065, radius, 64, 1, start, lane.arc), 0.055)
      const pulse = layer(new T.a9(radius - 0.11, radius, 64, 1, start, lane.arc), 0.058)
      return {field, rim, pulse, lane}
    })
    this._syncTelegraphs(e)
  }

  _syncTelegraphs(e) {
    if (!e.teleGroup) return
    e.teleGroup.position.set(e.x, 0, e.z)
    e.teleGroup.rotation.y = e.yaw
    for (let i = 0; i < e.teleItems.length; i++) {
      const { field, rim, pulse, lane } = e.teleItems[i]
      field.visible = rim.visible = pulse.visible = i >= e.nextLane && visibleLane(e,lane)
      if (!field.visible) continue
      const remain = untilHit(e, lane)
      const gold = remain <= GOLD_WINDOW
      const active = lane.time === e.move.lanes[e.nextLane].time
      const col = gold ? 0xffbe37 : active ? 0xf13150 : 0xb93872
      field.material.color.setHex(col)
      rim.material.color.setHex(gold ? 0xffedaf : 0xff6a72)
      pulse.material.color.setHex(gold ? 0xffeb94 : 0xff8c79)
      const progress = 1 - clampAngle01(remain / (lane.time ? (e.move.echo ? 0.92 : 0.42) : e.windupDur))
      field.material.opacity = gold ? 0.42 : active ? 0.16 + progress * 0.14 : 0.09
      rim.material.opacity = active ? 0.98 : 0.52
      pulse.material.opacity = 0.52 + progress * 0.37
      pulse.visible = active
      pulse.scale.setScalar(0.12 + progress * 0.88)
    }
  }

  _removeTelegraphs(e) {
    if (!e.teleGroup) return
    this.scene.remove(e.teleGroup)
    e.teleGroup.traverse(o => { if (o.geometry) o.geometry.dispose?.(); if (o.material) o.material.dispose?.() })
    e.teleGroup = null; e.teleItems = null
  }

  _nearestEnemy(x, z, maxD = Infinity) {
    let best = null, bd = maxD
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.state === 'dead') continue
      const d = Math.hypot(e.x - x, e.z - z)
      if (d < bd) { bd = d; best = e }
    }
    return best
  }

  _hitEnemies(opts) {
    let hits = 0
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.state === 'dead') continue
      const dx = e.x - opts.ox, dz = e.z - opts.oz
      const d = Math.hypot(dx, dz)
      if (d > opts.range + e.radius) continue
      if (opts.arc < Math.PI * 1.99) {
        const ang = Math.abs(clampAngle(Math.atan2(dx, dz) - opts.yaw))
        const allowance = opts.arc / 2 + Math.atan2(e.radius, Math.max(0.2, d)) * 0.6
        if (ang > allowance) continue
      }
      this._damageEnemy(e, opts.dmg, opts.poise, opts.owner, opts.color || 0xffe6a8, opts.knock || 0, opts.slow)
      hits++
    }
    return hits
  }

  _damageEnemy(e, rawDmg, poiseDmg, owner, color = 0xffe6a8, knock = 0, slow = 0) {
    const isPlayer = owner && owner === this.units[this.activeIdx]
    let mul = 1
    if (owner) {
      if (owner.buffReprisal > 0 && owner.atk) { mul *= 1.45; owner.buffReprisal = 0; this.addFloat(e.x, 2.1, e.z, '返星！', '#ffe08a', true) }
      if (owner.buffParry > 0) { mul *= 1.3; if (owner.atk?.sub === 'cb_thrust') owner.buffParry = 0 }
    }
    const staggerBonus = e.state === 'stagger' ? 1.25 : 1
    const dmg = Math.max(1, Math.round(rawDmg * mul * staggerBonus * (0.94 + Math.random() * 0.12)))
    e.hp -= dmg
    e.poise -= poiseDmg
    e.flash = 0.16
    if (owner) {
      const facing = Math.atan2(owner.x - e.x, owner.z - e.z) - e.yaw
      e.recoil = (rawDmg > 60 ? 0.25 : 0.13) * (e.state === 'windup' ? 0.44 : 1)
      e.hitSide = Math.sin(facing)
      e.hitFront = Math.cos(facing)
    }
    if (slow) e.slowT = Math.max(e.slowT, slow)
    if (knock > 0 && e.kind !== 'boss' && e.state !== 'windup' && e.state !== 'strike') {
      const a = Math.atan2(e.x - (owner ? owner.x : e.x), e.z - (owner ? owner.z : e.z))
      e.knockX = Math.sin(a) * knock * 0.18; e.knockZ = Math.cos(a) * knock * 0.18
    }
    this.vfx.sparks(e.x, 1.25, e.z, color, e.kind === 'boss' ? 12 : 16, 4.5, 0.45)
    this.addFloat(e.x + (Math.random() - 0.5) * 0.4, e.model.height * 0.78, e.z, String(dmg), isPlayer ? '#fff1b8' : '#dfe8ff', isPlayer)

    if (isPlayer) {
      this.stats.hits = (this.stats.hits || 0) + 1
      this.comboHits++; this.comboTimer = 3.2
      if (this.comboHits > this.stats.comboMax) this.stats.comboMax = this.comboHits
      this.sfx.hit(rawDmg > 60)
      if (owner.atk || rawDmg > 70) this._impact(rawDmg > 60 ? 0.065 : 0.027, rawDmg > 60 ? 0.085 : 0.043)
    }

    if (e.hp <= 0) {
      e.hp = 0; e.state = 'dead'; e.age = 0
      this._removeTelegraphs(e)
      this.stats.kills++
      this.score += e.reward + Math.min(200, this.comboHits * 4)
      this.vfx.ring(e.x, e.z, 2.0, e.kind === 'boss' ? 0xd47aff : 0xff7a90, 0.8)
      this.vfx.sparks(e.x, 1.2, e.z, color, 32, 6, 0.9)
      // Healing dust drop
      if (e.kind !== 'boss' && Math.random() < 0.35) this._spawnPickup(e.x, e.z)
      else if (e.kind === 'boss') { this._spawnPickup(e.x - 1, e.z); this._spawnPickup(e.x + 1, e.z) }
      return
    }
    if (e.poise <= 0 && e.state !== 'stagger') {
      e.state = 'stagger'; e.age = 0; e.staggerDur = e.kind === 'boss' ? 1.65 : 2.2
      if (owner?.onField && !owner.down && this.world.lamps[2].lit) {
        owner.hp = Math.min(owner.maxHp, owner.hp + 8)
        this.vfx.ring(owner.x, owner.z, 0.9, 0xffb8d0, 0.34)
      }
      e.poise = e.maxPoise
      this._removeTelegraphs(e)
      this.addFloat(e.x, e.model.height + 0.3, e.z, '破韧！', '#8fe8ff', true)
      this.vfx.ring(e.x, e.z, 1.5, 0x8fe8ff, 0.5)
    }
  }

  _spawnPickup(x, z) {
    const mesh = new T.c(new T.a8(0.16, 0), new T.M({ color: 0xbfffd8, emissive: 0x6dffb0, emissiveIntensity: 1.6, roughness: 0.3 }))
    mesh.position.set(x, 0.55, z)
    this.scene.add(mesh)
    this.pickups.push({ mesh, x, z, t: 0 })
  }

  damageUnit(u, dmg, attacker) {
    if (u.down || this.mode !== 'playing') return false
    if (u.inv > 0 && !(u.parryT > 0 && u.dodgeT <= 0)) {
      if (u.dodgeT > 0.1 && !u._perfectGiven) {
        u._perfectGiven = true
        u.buffReprisal = 5.0
        if (this.world.lamps[0].lit) u.skillCd = Math.max(0, u.skillCd - 2)
        this.stats.perfectDodges++
        this.score += 45
        this.addFloat(u.x, 2.0, u.z, '完美闪避 · 返星！', '#9de8ff', true)
        this.vfx.ring(u.x, u.z, 1.8, 0x9de8ff, 0.45)
      }
      return false
    }
    if (u.parryT > 0) {
      u.parryT = 0
      u.buffParry = 3.5
      u.sta = Math.min(u.maxSta, u.sta + 18)
      if (this.world.lamps[1].lit) {
        for (const ally of this.units) if (ally.onField && !ally.down) ally.shield = Math.max(20, ally.shield)
      }
      this.stats.parries++
      this.score += 90
      this.sfx.parry(true)
      this.vfx.ring(u.x, u.z, 3.2, 0xffd34d, 0.5, 1.1)
      this.vfx.sparks(u.x, 1.3, u.z, 0xffe08a, 36, 6, 0.7)
      this.addFloat(u.x, 2.2, u.z, '金闪 · 弹反！', '#ffd34d', true)
      this._impact(0.085, 0.12)
      if (attacker && attacker.hp > 0) {
        attacker.poise -= 85
        if (attacker.kind === 'boss') {
          attacker.slowT = Math.max(attacker.slowT, 2.0)
          this._damageEnemy(attacker, 95, 30, u, 0xffd34d)
          // Cancel remaining triple/sector hit on boss parry to reward precise timing
          if (attacker.state === 'strike' || attacker.state === 'windup') { attacker.state = 'recover'; attacker.age = 0; attacker.recoverDur = 1.8; this._removeTelegraphs(attacker) }
        } else {
          attacker.state = 'stagger'; attacker.age = 0; attacker.staggerDur = 2.6; attacker.poise = attacker.maxPoise
          this._removeTelegraphs(attacker)
        }
      }
      return false
    }

    u.inv = 0.55
    let rem = dmg
    if (u.shield > 0) {
      const abs = Math.min(u.shield, rem)
      u.shield -= abs; rem -= abs
    }
    u.hp = Math.max(0, u.hp - rem)
    if (u.hp === 0) this._lastStand?.(u)
    if (u.actor.player.has('cb_hit') && !u.atk) {
      const cd = u.actor.player.clips['cb_hit'].duration || 0.34
      u.actor.playClip('cb_hit', 0.06, cd / 0.32, true)
    } else u.actor.triggerUpper('hurt', 0.3)
    this.sfx.hurt()
    if (u.isPlayer) {
      this._impact(0.04, 0.10)
      const vg = $('vignette')
      if (vg) { vg.classList.remove('flash'); void vg.offsetWidth; vg.classList.add('flash') }
      this.comboHits = 0
    }
    this.addFloat(u.x, 1.85, u.z, `-${Math.round(rem)}`, '#ff8b9e', true)
    if (u.hp <= 0) {
      this.pendingSkills = this.pendingSkills.filter(c => c.u !== u)
      this._releaseControl(u)
      u.down = true; u.downTimer = 0; u.atk = null; u.parryT = 0; u.skillCd = Math.min(u.skillCd, 3)
      u.actor.lockTimer = 0
      u.actor.lockClip = null
      u.actor.trail?.clear()
      u.actor.playClip(u.actor.player.has('cb_down') ? 'cb_down' : 'st_crouchIdle', 0.25, 1, false)
      u.actor.player.speed = u.actor.player.has('cb_down') ? 1.2 : 0.5
      if (this.soloIndex == null) this.toast(`${u.profile.name} 倒下了！${this.allyCount > 0 ? '靠近按 E 救援，或按数字键换人' : '可按 1-5 让其他少女替补登场'}`, 3.2)
      if (u.isPlayer) this._handlePlayerDown()
    }
    return true
  }

  _handlePlayerDown() {
    // Prefer another alive deployed unit; otherwise deploy a benched heroine
    for (const idx of this.deployed) {
      if (!this.units[idx].down) { this._autoSwitchTo(idx); return }
    }
    for (let i = 0; i < 5; i++) {
      if (!this.units[i].onField && !this.units[i].down) {
        const old = this.activeIdx
        this.units[old].onField = false
        this.units[old].actor.outer.visible = false
        this.units[old].actor.trail?.clear()
        this.units[i].inv = 1.25
        this.units[i].onField = true
        this.units[i].x = this.units[old].x; this.units[i].z = this.units[old].z
        this.units[i].actor.outer.visible = true
        this.units[i].actor.outer.position.set(this.units[i].x, 0, this.units[i].z)
        const pos = this.deployed.indexOf(old)
        if (pos >= 0) this.deployed[pos] = i; else this.deployed.push(i)
        this.toast(`替补登场 · ${this.units[i].profile.name} 接续星庭战斗！`, 3)
        this._autoSwitchTo(i)
        return
      }
    }
    // All five downed -> defeat
    this.endTimer = 1.8
  }

  _autoSwitchTo(idx) {
    this._releaseControl(this.units[idx])
    this.activeIdx = idx
    this.units.forEach((u, i) => { u.isPlayer = i === idx; u.actor.activeRing.visible = u.isPlayer && u.onField })
    const nu = this.units[idx]
    this.camYaw = Math.atan2(this.camPos.x - nu.x, this.camPos.z - nu.z) || Math.PI
    this.sfx.ui()
    this._buildPartyBar()
  }

  // ---------------- Per-frame simulation ----------------
  _moveInput() {
    if (this._padMoveWorld) return this._padMoveWorld
    let fx = 0, fz = 0
    const k = this.keys
    if (k.has('KeyW') || k.has('ArrowUp')) fz += 1
    if (k.has('KeyS') || k.has('ArrowDown')) fz -= 1
    if (k.has('KeyA') || k.has('ArrowLeft')) fx -= 1
    if (k.has('KeyD') || k.has('ArrowRight')) fx += 1
    // Camera ground forward = (-sin(camYaw), -cos(camYaw)); right = (-fz_cam? computed earlier) = (cos? )
    // camYaw = PI puts camera at (0,0,-dist) relative to player looking +Z. Camera screen-right is -X => (-cos? ) let's derive:
    // camPos offset from target = (sin(camYaw), cos(camYaw)) * dist. View forward from cam to target = (-sin(camYaw), -cos(camYaw)).
    // Camera local right = viewForward x up? For viewForward=(0,0,1): right on screen = (-1,0,0) as verified earlier.
    // Formula right = (viewForward.z * (-1), viewForward.x * (1))? (0,0,1) -> (-1,0,0): (-fz, fx) gives (-1,0) yes!
    const vfx = -Math.sin(this.camYaw), vfz = -Math.cos(this.camYaw)
    const rx = -vfz, rz = vfx
    let mx = vfx * fz + rx * fx
    let mz = vfz * fz + rz * fx
    const len = Math.hypot(mx, mz)
    if (len > 1e-5) { mx /= len; mz /= len }
    return { x: mx, z: mz, len: Math.min(1, len) }
  }

  _stepPlayer(u, dt) {
    const input = this._moveInput()
    u.inv = Math.max(0, u.inv - dt)
    u.parryT = Math.max(0, u.parryT - dt)
    u.parryCd = Math.max(0, u.parryCd - dt)
    u.skillCd = Math.max(0, u.skillCd - dt)
    u.buffReprisal = Math.max(0, u.buffReprisal - dt)
    u.buffParry = Math.max(0, u.buffParry - dt)
    u.lockMove = Math.max(0, u.lockMove - dt)
    u.overrideTimer = Math.max(0, u.overrideTimer - dt)
    u.potionT = Math.max(0, (u.potionT || 0) - dt)
    u.comboGraceT = Math.max(0, (u.comboGraceT || 0) - dt)
    if (u.skillTrailT > 0) {
      u.skillTrailT = Math.max(0, u.skillTrailT - dt)
      if (u.actor.lockTimer > 0) u.actor.emitTrail(0.06, u.profile.color)
    }
    if (u.jumpT > 0) {
      const prevJt = u.jumpT
      u.jumpT = Math.max(0, u.jumpT - dt)
      if (u.down) { u.jumpT = 0; u.jumpHeight = 0 }
      else if (u.jumpT > JUMP_LAND_DURATION) {
        const airU = clampAngle01(1 - (u.jumpT - JUMP_LAND_DURATION) / JUMP_AIR_DURATION)
        u.jumpHeight = 0.72 * Math.pow(Math.sin(Math.PI * airU), 0.85)
      } else {
        u.jumpHeight = 0
        if (prevJt > JUMP_LAND_DURATION) {
          // Touchdown: landing dust ring + impact sparks
          this.vfx.ring(u.x, u.z, 1.35, u.profile.color || 0x9db8ff, 0.32)
          this.vfx.sparks(u.x, 0.12, u.z, 0xdde8ff, 10, 1.8, 0.5)
        }
      }
    } else if (u.jumpHeight) u.jumpHeight = 0
    u.sta = Math.min(u.maxSta, u.sta + (u.atk ? 10 : 26) * dt)
    if (u.down) { u.speed = 0; return }

    // Attack update (runs even while attack's own full-body lockTimer is active)
    if (u.atk) {
      const a = u.atk
      a.t += dt
      u.speed = 0
      if (a.clipName && u.actor.trail) {
        const h0 = a.hits[0], hLast = a.hits[a.hits.length - 1]
        if (a.t >= h0 - 0.045 && a.t <= hLast + 0.1) u.actor.emitTrail(0.055, a.trailColor || u.profile.color)
      }
      const step = lungeDelta(a, a.t - dt, a.t)
      u.x += Math.sin(u.yaw) * step; u.z += Math.cos(u.yaw) * step
      if (!a.execute && a.t < 0.1 && input.len > 0.05) u.yaw = approachAngle(u.yaw, Math.atan2(input.x, input.z), 18 * dt)
      for (const ht of a.hits) {
        if (a.t >= ht && !a.done.has(ht)) {
          a.done.add(ht)
          if (a.kind === 'heavy') {
            this.vfx.ring(u.x, u.z, 4.4, 0xffe2a8, 0.45)
            this.vfx.sparks(u.x + Math.sin(u.yaw) * 1.5, 0.3, u.z + Math.cos(u.yaw) * 1.5, 0xffd890, 28, 5, 0.6)
          } else {
            this.vfx.slash(u.x, u.z, u.yaw, [3.1, 3.2, 3.9][a.stage || 0], a.stage === 2 ? 0xffe6a8 : u.profile.accent || u.profile.color, a.stage || 0)
          }
          this.sfx.slash(a.stage || 0)
          this._hitEnemies({ ox: u.x, oz: u.z, yaw: u.yaw, range: a.range, arc: a.arc, dmg: a.dmg, poise: a.poise, owner: u, knock: a.kind === 'heavy' ? 3.5 : 1.4 })
        }
      }
      if (a.t >= a.dur) {
        u.atk = null
        if (a.queued === 'heavy' && u.sta >= 18) {
          this.tryHeavy(u)
        } else if (a.kind === 'light' && a.queued === true && a.stage < 2 && u.sta >= 6) {
          this._startLightStage(u, a.stage + 1)
        } else {
          if (a.kind === 'light' && a.stage < 2) { u.comboGraceT = 0.24; u.nextStage = a.stage + 1 }
          u.actor.lockTimer = Math.min(u.actor.lockTimer, 0.08)
          u.actor.lockClip = null
        }
      }
      return
    }

    // Skill cast lock stays committal; emote/step locks can be cancelled immediately by movement input
    if (input.len > 0.05 && u.actor.lockTimer > 0 && u.actor.lockClip !== 'magic' && u.parryT <= 0 && !this.pendingSkills.some(c => c.u === u) && !(u.skillTrailT > 0) && !u.atk) {
      u.actor.lockTimer = 0; u.actor.lockClip = null; u.lockMove = 0; u.emote = null
    }
    // Skill cast / stand-up lock window: immobilize briefly
    if (u.actor.lockTimer > 0 || u.lockMove > 0) {
      u.speed = 0
      return
    }
    u.emote = null

    // Dodge burst movement
    if (u.dodgeT > 0) {
      const elapsed = Math.min(u.dodgeT, dt)
      u.dodgeT = Math.max(0, u.dodgeT - dt)
      const v = 11.8 * (0.4 + 0.6 * ((u.dodgeT + elapsed * 0.5) / 0.4))
      u.x += u.dodgeDX * v * elapsed; u.z += u.dodgeDZ * v * elapsed
      u.speed = v
      return
    }

    // Normal locomotion
    let targetSpeed = 0
    if (input.len > 0.05 && u.lockMove <= 0) {
      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || !!this._gpSprint
      let base = u.profile.speed
      if (u.crouch) base = 0.98
      else if (u.walkToggle) base = 1.3
      else if (sprint) base = 6.4
      targetSpeed = base * Math.min(1, input.len)
      const mh = Math.atan2(input.x, input.z)
      u.yaw = approachAngle(u.yaw, mh, 14 * dt)
      if (u.jumpT > JUMP_LAND_DURATION) {
        u.x += input.x * 3.6 * dt; u.z += input.z * 3.6 * dt
      } else {
        const landDamp = u.jumpT > 0 ? 0.32 : 1
        u.x += input.x * targetSpeed * dt * landDamp; u.z += input.z * targetSpeed * dt * landDamp
      }
      u.speed = u.jumpT > 0 ? 0 : targetSpeed
    } else {
      u.speed = 0
    }
    this._constrainUnit(u)
  }

  _stepCompanionAI(u, dt) {
    u.inv = Math.max(0, u.inv - dt)
    u.parryT = Math.max(0, u.parryT - dt)
    u.parryCd = Math.max(0, u.parryCd - dt)
    u.skillCd = Math.max(0, u.skillCd - dt)
    u.buffReprisal = Math.max(0, u.buffReprisal - dt)
    u.buffParry = Math.max(0, u.buffParry - dt)
    u.lockMove = Math.max(0, u.lockMove - dt)
    u.overrideTimer = Math.max(0, u.overrideTimer - dt)
    u.aiAttackCd = Math.max(0, u.aiAttackCd - dt)
    u.aiSkillCd = Math.max(0, u.aiSkillCd - dt)
    u.sta = Math.min(u.maxSta, u.sta + 22 * dt)
    if (u.down) {
      u.downTimer += dt
      u.speed = 0
      if (u.downTimer > 20) { u.down = false; u.hp = u.maxHp * 0.35; u.actor.playClip(u.actor.player.has('st_standUp') ? 'st_standUp' : 'idle', 0.2, 1.2, true); this.toast(`${u.profile.name} 自行苏醒归队`, 1.8) }
      return
    }

    // Pending AI basic hit resolution
    if (u.aiPendingHit) {
      u.aiPendingHit.t -= dt
      if (u.aiPendingHit.t <= 0.055) u.actor.emitTrail(0.08, u.profile.color)
      if (u.aiPendingHit.t <= 0) {
        const tgt = u.aiPendingHit.target
        const tyaw = tgt && tgt.hp > 0 ? Math.atan2(tgt.x - u.x, tgt.z - u.z) : u.yaw
        u.yaw = tyaw
        this.vfx.slash(u.x, u.z, u.yaw, 2.8, u.profile.color, u.aiCombo % 2)
        this.sfx.slash(u.aiCombo)
        this._hitEnemies({ ox: u.x, oz: u.z, yaw: u.yaw, range: 3.4, arc: 2.6, dmg: 24 * u.profile.atk, poise: 16, owner: u })
        u.aiPendingHit = null
      }
    }

    const target = this._nearestEnemy(u.x, u.z, 18)
    const pu = this.units[this.activeIdx]
    let moveX = 0, moveZ = 0, goalDist = 0

    if (u.lockMove > 0 || u.atk) { u.speed = 0; return }

    // AI heal/revive priority for Luna (index 4)
    if (u.profile.id === 5 && u.aiSkillCd <= 0 && u.skillCd <= 0) {
      const needHeal = this.units.some(a => a.onField && (a.down || a.hp < a.maxHp * 0.55) && Math.hypot(a.x - u.x, a.z - u.z) < 12)
      if (needHeal) { this.trySkill(u, true); return }
    }

    if (target) {
      const dx = target.x - u.x, dz = target.z - u.z
      const d = Math.hypot(dx, dz) || 0.001
      const ang = Math.atan2(dx, dz)
      if (d > 2.5) {
        moveX = dx / d; moveZ = dz / d
        goalDist = d
      } else {
        u.yaw = approachAngle(u.yaw, ang, 10 * dt)
        u.speed = 0
        if (u.aiAttackCd <= 0) {
          u.aiAttackCd = 1.15 + Math.random() * 0.55
          u.aiCombo = (u.aiCombo + 1) % 3
          const cbNames = ['cb_slash1', 'cb_slash2', 'cb_slash3']
          if (u.actor.player.has(cbNames[u.aiCombo])) {
            const cn = cbNames[u.aiCombo]
            const cd = u.actor.player.clips[cn].duration || 0.5
            u.actor.playClip(cn, 0.12, cd / 0.54, true)
          } else u.actor.triggerUpper('slash' + (u.aiCombo + 1), 0.42)
          const phase = GIRL_ATTACK_MARKERS[u.profile.id]?.[cbNames[u.aiCombo]] ?? 0.3
          u.aiPendingHit = { t: phase * 0.54, target }
          u.lockMove = 0.46
        }
        // AI skill on clustered enemies or boss
        if (u.aiSkillCd <= 0 && (target.kind === 'boss' || this._countEnemiesNear(u.x, u.z, 5) >= 3)) {
          this.trySkill(u, true)
        }
      }
    } else {
      // Follow formation around player
      const slot = this.deployed.indexOf(u.idx)
      const ang = pu.yaw + Math.PI + (slot % 2 === 1 ? -1 : 1) * (0.7 + Math.floor(slot / 2) * 0.5)
      const gx = pu.x + Math.sin(ang) * 2.4, gz = pu.z + Math.cos(ang) * 2.4
      const dx = gx - u.x, dz = gz - u.z, d = Math.hypot(dx, dz)
      if (d > 1.1) { moveX = dx / d; moveZ = dz / d; goalDist = d }
    }

    if (moveX !== 0 || moveZ !== 0) {
      const spd = Math.min(u.profile.speed * 1.1, 2.2 + goalDist * 2.2)
      u.x += moveX * spd * dt; u.z += moveZ * spd * dt
      u.yaw = approachAngle(u.yaw, Math.atan2(moveX, moveZ), 11 * dt)
      u.speed = spd
      this._constrainUnit(u)
    } else u.speed = 0
  }

  _countEnemiesNear(x, z, r) {
    let n = 0
    for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - x, e.z - z) <= r) n++
    return n
  }

  _constrainUnit(u) {
    const r = Math.hypot(u.x, u.z)
    if (this.world.constrain) this.world.constrain(u)
    else if (r > ARENA_INFO.softRadius) { u.x *= ARENA_INFO.softRadius / r; u.z *= ARENA_INFO.softRadius / r }
    // Keep outside lamp pedestals
    for (const L of this.world.lamps) {
      const dx = u.x - L.x, dz = u.z - L.z, d = Math.hypot(dx, dz)
      if (d < 1.35 && d > 1e-4) { u.x = L.x + dx * 1.35 / d; u.z = L.z + dz * 1.35 / d }
    }
  }

  _stepEnemy(e, dt) {
    if (e.state === 'dead') {
      e.age += dt
      const m = e.model
      const fall = Math.min(1, e.age / 0.55)
      const easeF = fall * fall * (3 - 2 * fall)
      m.body.rotation.x = -1.42 * easeF
      m.body.position.y = -0.35 * easeF
      m.armR.rotation.x = -0.3; m.armL.rotation.x = -0.5
      const sink = Math.max(0, e.age - 0.7) * 0.85
      m.group.position.set(e.x, -sink, e.z)
      m.group.scale.setScalar((m.baseScale || 1) * Math.max(0.2, 1 - Math.max(0, e.age - 0.8) * 0.5))
      m.glowMat.emissiveIntensity = Math.max(0, 2.2 - e.age * 3)
      if (e.age > 1.6) m.group.visible = false
      return
    }

    e.slowT = Math.max(0, e.slowT - dt)
    e.burnT = Math.max(0, e.burnT - dt)
    if (e.burnT > 0) {
      e.burnTick = (e.burnTick || 0) - dt
      if (e.burnTick <= 0) {
        e.burnTick = 0.85
        this._damageEnemy(e, 22, 0, e.burnOwner, 0xff6b7a)
        if (e.hp <= 0) return
      }
    }
    if (e.state === 'spawn') {
      e.age += dt
      e.model.group.position.y = -1.2 * Math.max(0, 1 - e.age / 0.9)
      if (e.age >= 0.9) { e.state = 'chase'; e.age = 0; e.model.group.position.y = 0 }
      e.model.group.position.x = e.x; e.model.group.position.z = e.z
      return
    }

    // Decaying displacement is applied only before aim commits. The marked footprint never slides.
    if (e.state !== 'windup' && e.state !== 'strike' && e.knockX !== undefined) {
      const f = 1 - Math.exp(-17 * dt)
      e.x += e.knockX * f; e.z += e.knockZ * f
      e.knockX *= 1 - f; e.knockZ *= 1 - f
    }
    const slowMul = e.slowT > 0 ? 0.34 : 1
    const windupMul = e.slowT > 0 ? 0.42 : 1
    e.attackCd = Math.max(0, e.attackCd - dt)
    e.age += dt * (e.state === 'windup' ? windupMul : 1)

    // Choose target: nearest alive on-field heroine
    let target = null, td = Infinity
    for (const u of this.units) {
      if (!u.onField || u.down || u.hp <= 0) continue
      const d = Math.hypot(u.x - e.x, u.z - e.z)
      if (d < td) { td = d; target = u }
    }
    if (!target) { e.walkAmt = 0; return }

    const dx = target.x - e.x, dz = target.z - e.z, dist = Math.hypot(dx, dz) || 0.001
    const toYaw = Math.atan2(dx, dz)

    if (e.state === 'chase' || e.state === 'idle') {
      const moves = MOVES[e.kind]
      // pick move
      let chosen = moves[0]
      if (e.lordId != null) chosen = this._lordMove(e, dist)
      else if (e.kind === 'boss') {
        if (dist < 4.2 && e.moveCycle % 3 === 2) chosen = moves[2]
        else chosen = moves[e.moveCycle % 2 === 0 ? 0 : 1]
        if (e.hp <= e.maxHp * 0.5 && (!e.eclipse || chosen === moves[0])) chosen = ECLIPSE
      } else if (e.kind === 'knight' && dist > 3.4 && dist < 5.8) chosen = moves[1]
      // Keep at least a brief gap between two attacks on the same heroine. Flankers
      // may still pressure other party members and bosses retain priority.
      const crowded = e.kind !== 'boss' && this.enemies.some(o => o !== e && o.target === target &&
        o.state === 'windup' && Math.abs(o.windupDur - o.age - chosen.windup) < 0.42)
      if (!crowded && e.attackCd <= 0 && dist <= chosen.trigger) {
        if (chosen === ECLIPSE && !e.eclipse) {
          e.eclipse = true
          this.toast('断风回响 · 第一击后，沿空隙再转一步', 2.2)
        }
        e.target = target; e.knockX = e.knockZ = 0
        e.move = chosen
        e.windupDur = chosen.windup
        e.state = 'windup'; e.age = 0
        e.lockYaw = false
        e.moveCycle++
        this._makeTelegraphs(e, chosen)
        e.walkAmt = 0
      } else {
        e.yaw = approachAngle(e.yaw, toYaw, 5 * dt)
        const pref = e.kind === 'boss' ? 2.8 : 1.85
        if (dist > pref) {
          e.x += Math.sin(e.yaw) * e.speed * slowMul * dt
          e.z += Math.cos(e.yaw) * e.speed * slowMul * dt
          e.walkAmt = Math.min(1, e.walkAmt + dt * 5)
        } else e.walkAmt = Math.max(0, e.walkAmt - dt * 6)
      }
    } else if (e.state === 'windup') {
      e.walkAmt = 0
      // Keep the same target while tracking. Side-stepping after lock must stay safe.
      if (e.age < e.windupDur * LOCK_PHASE) {
        const tracked = e.target?.onField && !e.target.down ? e.target : target
        e.yaw = approachAngle(e.yaw, Math.atan2(tracked.x - e.x, tracked.z - e.z), 4.5 * dt)
      } else e.lockYaw = true
      if (e.age >= e.windupDur) {
        e.age -= e.windupDur
        e.state = 'strike'
        this._advanceStrike(e)
      } else this._syncTelegraphs(e)
    } else if (e.state === 'strike') {
      this._advanceStrike(e)
      if (e.state === 'strike' && e.age >= e.move.duration) {
        e.state = 'recover'; e.age = 0; e.recoverDur = e.move.recover
      }
    } else if (e.state === 'recover') {
      if (e.age >= (e.recoverDur || e.move?.recover || 1.0)) {
        e.state = 'chase'; e.age = 0
        e.attackCd = e.kind === 'boss' ? 0.55 : 0.75 + Math.random() * 0.6
      }
    } else if (e.state === 'stagger') {
      e.walkAmt = 0
      if (e.age >= (e.staggerDur || 2)) { e.state = 'chase'; e.age = 0; e.attackCd = 0.6 }
    }

    if (e.state === 'windup' || e.state === 'strike' || e.state === 'dead') return
    // Separation from other enemies & lamp pedestals
    for (const lamp of this.world.lamps) {
      const x = e.x - lamp.x, z = e.z - lamp.z, d = Math.hypot(x, z)
      const r = 1.05 + e.radius
      if (d < r) {
        e.x = lamp.x + (d > 1e-5 ? x / d : 1) * r
        e.z = lamp.z + (d > 1e-5 ? z / d : 0) * r
      }
    }
    for (const o of this.enemies) {
      if (o === e || o.hp <= 0) continue
      const ox = e.x - o.x, oz = e.z - o.z, d = Math.hypot(ox, oz)
      const minD = e.radius + o.radius + 0.2
      if (d < minD && d > 1e-4) { e.x += ox / d * (minD - d) * 0.4; e.z += oz / d * (minD - d) * 0.4 }
    }
    const r = Math.hypot(e.x, e.z)
    if (this.world.constrain) this.world.constrain(e)
    else if (r > 23) { e.x *= 23 / r; e.z *= 23 / r }
  }

  _advanceStrike(e) {
    const mv = e.move
    if (mv.dash && e.nextLane > 0) {
      const delta = smooth(e.age / 0.24) * mv.dash
      e.x = e.originX + Math.sin(e.yaw) * delta; e.z = e.originZ + Math.cos(e.yaw) * delta
    }
    const first = e.nextLane
    while (e.nextLane < mv.lanes.length && mv.lanes[e.nextLane].time <= e.age + 1e-6) {
      const lane = mv.lanes[e.nextLane++]
      if (e.nextLane === first + 1) {
        if (mv.circle || mv.lanes.length >= 4) this.sfx.heavy()
        else this.sfx.slash(mv.line ? 2 : 1)
      }
      if (mv.circle) {
        this.vfx.ring(e.x, e.z, mv.radius, 0xff6b8e, 0.5)
        this.vfx.sparks(e.x, 0.4, e.z, 0xd47aff, 30, 6, 0.7)
      } else {
        this.vfx.slash(e.x, e.z, e.yaw + lane.off, lane.radius, e.kind === 'boss' ? 0xc98cff : 0xff6b8e, 0, 0.25, lane.arc)
      }
    }
    if (e.nextLane > first) {
      // A simultaneous cross is a single action. A parry on any arm protects the whole team.
      const player = this.units[this.activeIdx]
      const strike = u => {
        if (!u.onField || u.down) return
        for (let i=first; i<e.nextLane; i++) {
          if (!insideLane(e, u, mv.lanes[i])) continue
          this.damageUnit(u, mv.dmg, e)
          return
        }
      }
      strike(player)
      for (const u of this.units) {
        if (e.state !== 'strike') return
        if (u !== player) strike(u)
      }
    }
    if (e.nextLane >= mv.lanes.length) this._removeTelegraphs(e)
    else this._syncTelegraphs(e)
  }

  _animateEnemyModel(e, dt) {
    const m = e.model
    const g = m.group
    g.position.set(e.x, g.position.y, e.z)
    g.rotation.y = e.yaw
    if (e.state === 'dead') return
    e.animPhase += dt * (4.5 + e.walkAmt * 6.5) * (e.slowT > 0 ? 0.38 : 1)
    const s = Math.sin(e.animPhase), c = Math.cos(e.animPhase)
    const w = e.walkAmt
    const k = e.state === 'windup' || e.state === 'strike' ? knightPose(e) : null
    const broken = e.state === 'stagger' ? smooth(e.age / 0.16) * smooth((e.staggerDur - e.age) / 0.38) : 0
    const brace = k?.bend || 0
    const bend = brace + 1.15 * broken
    const breath = 0.016 * Math.sin(e.animPhase * 0.54)
    const lift = k?.open || 0, follow = k?.strike || 0
    const amplitude = 1 - (k?.w || 0)
    m.body.rotation.x = 0
    m.body.rotation.y = k?.aim || 0
    m.body.position.y = Math.abs(s) * 0.034 * w - 0.85 * (1 - Math.cos(0.5 * bend))
    m.legL.rotation.x = s * 0.44 * w - bend * 0.5
    m.legR.rotation.x = -s * 0.44 * w - bend * 0.5
    m.kneeL.rotation.x = Math.max(0, -c) * 0.58 * w + bend
    m.kneeR.rotation.x = Math.max(0, c) * 0.58 * w + bend
    m.armL.rotation.x = -0.35 - s * 0.28 * w - 0.58 * lift + 0.3 * follow
    m.elbowL.rotation.x = -0.45 - 0.15 * w - 0.32 * lift
    m.armL.rotation.z = 0.18 + follow * 0.25
    if (m.capePivot) {
      const drag = 0.11 + w * 0.32 + 0.17 * follow + Math.sin(e.animPhase * 1.3) * 0.05 * (0.4 + w)
      m.capePivot.rotation.x += (drag - m.capePivot.rotation.x) * (1 - Math.exp(-12 * dt))
    }
    e.flash = Math.max(0, (e.flash || 0) - dt)
    const jolt = Math.sin(Math.PI * Math.sqrt(e.flash / 0.16)) * (e.recoil || 0)
    m.torso.rotation.z = jolt * (e.hitSide || 0) + Math.sin(e.age * 12) * 0.04 * broken
    m.torso.rotation.x = (0.06 + 0.06 * w + breath) * amplitude + (k?.chest || 0) +
      0.54 * broken - jolt * (e.hitFront || 0) + (e.state === 'spawn' ? 0.22 * (1 - e.age/0.9) : 0)
    m.torso.rotation.y = (k?.twist || 0) + w * s * 0.12
    m.head.rotation.y = -0.48 * m.torso.rotation.y
    m.head.rotation.x = 0.18 * broken - 0.42 * m.torso.rotation.x
    m.armR.rotation.x = (-0.35 + s * 0.25 * w) * amplitude + (k?.arm || 0)
    m.armR.rotation.z = -0.1 - 0.32 * lift + 0.18 * follow
    m.elbowR.rotation.x = -0.65 * amplitude + (k?.elbow || 0)
    m.sword.rotation.x = -0.55 * amplitude + (k?.blade || 0) - broken * 0.08
    const gold = e.teleGroup && untilHit(e, e.move.lanes[e.nextLane]) <= GOLD_WINDOW
    m.glowMat.emissive.setHex(gold ? 0xffbf4c : m.glowMat.color.getHex())
    m.glowMat.emissiveIntensity = (gold ? 4.5 : e.slowT > 0 ? 0.8 : 2.4) + lift + jolt * 6
  }

  _syncActorLocomotion(u, dt) {
    const a = u.actor
    if (!u.onField) return
    if (u.down) {
      if (a.player.current?.name !== 'cb_down' && a.player.has('cb_down')) a.playClip('cb_down', 0.25, 1.2, false)
      else if (!a.player.has('cb_down') && a.player.current?.name !== 'st_crouchIdle') a.playClip('st_crouchIdle', 0.3, 0.5)
      a.player.paused = false
      a.player.speed = a.player.current?.name === 'cb_down' ? 1.2 : 0.5
    } else if (u.atk?.clipName) {
      // The combo may begin late in a frame. Sample the action clock instead of
      // advancing the new clip an extra frame before its first gameplay tick.
      a.poseSegment(u.atk.clipName, u.atk.t / u.atk.dur, 0.085)
    } else if (u.jumpT > 0 && !u.atk) {
      a.lockTimer = 0; a.lockClip = null
      if (u.jumpT > JUMP_LAND_DURATION) {
        u._airTime = (u._airTime || 0) + dt
        if (u._airTime < 0.24) a.poseSegment('ual_jump_start', u._airTime / 0.24, 0.09)
        else a.poseSegment('ual_jump_air', (u._airTime / 2.0) % 1, 0.16)
      } else {
        const lp = 1 - u.jumpT / JUMP_LAND_DURATION
        a.poseSegment('ual_land', lp, 0.11)
      }
    } else if (u.potionT > 0 && !u.atk) {
      a.lockTimer = 0; a.lockClip = null
      a.poseSegment('ual_consume', 1 - u.potionT / 0.92, 0.14)
    } else if (u.overrideTimer > 0 && u.overrideClip) {
      if (u.overrideClip === 'ual_slide') {
        const lu = clampAngle01(1 - u.overrideTimer / 0.40)
        a.poseSegment('ual_slide', lu, 0.08)
      } else {
        if (a.player.current?.name !== u.overrideClip) a.playClip(u.overrideClip, 0.09, u.overrideSpeed)
        a.player.speed = u.overrideSpeed
        a.player.paused = false
      }
    } else if (a.lockTimer <= 0 && !u.emote) {
      let clip = a.player.has('cb_idle') ? 'cb_idle' : 'st_idle', spd = 1
      if (u.crouch) {
        if (u.speed > 0.1) {
          const c = a.player.clips['st_crouchWalk']?.duration || 1.45
          clip = 'st_crouchWalk'; spd = Math.max(0.5, Math.min(1.8, u.speed * c / 1.241))
        } else clip = 'st_crouchIdle'
      } else if (u.speed > 0.12) {
        const g = a.gaitClipAndSpeed(u.speed)
        clip = g.clip; spd = g.speed
      }
      a.setLocomotion(clip, spd, 0.2)
    }
    a.outer.position.set(u.x, (this.world.ground?.(u.x,u.z) || 0) + (u.jumpHeight || 0), u.z)
    a.outer.rotation.y = u.yaw
    a.ring.material.opacity = u.down ? 0.12 : (u.buffReprisal > 0 || u.buffParry > 0 ? 0.95 : 0.5)
    a.update(dt)
  }

  _resolveBodySeparation() {
    for (const u of this.units) {
      if (!u.onField || u.down) continue
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.state === 'dead' || e.state === 'spawn') continue
        const dx = u.x - e.x, dz = u.z - e.z
        const d = Math.hypot(dx, dz)
        const minD = 0.38 + e.radius * 0.88
        if (d < minD && d > 1e-4) {
          const push = (minD - d)
          const share = e.state === 'windup' || e.state === 'strike' ? 0 : 0.22
          u.x += (dx / d) * push * (1 - share); u.z += (dz / d) * push * (1 - share)
          e.x -= (dx / d) * push * share; e.z -= (dz / d) * push * share
        }
      }
      this._constrainUnit(u)
    }
  }

  _updateZonesAndPickups(dt) {
    if (this.pendingSkills) {
      for (let i = this.pendingSkills.length - 1; i >= 0; i--) {
        const ps = this.pendingSkills[i]
        ps.t -= dt
        if (ps.melee && ps.t <= 0.065) ps.u.skillTrailT = 0.15
        if (ps.t <= 0) {
          this.pendingSkills.splice(i, 1)
          if (!ps.u.down && ps.u.onField) this._castSkillBurst(ps.u, ps.mul)
        }
      }
    }
    if (this.gearVolleys) {
      for (let i = this.gearVolleys.length - 1; i >= 0; i--) {
        const gv = this.gearVolleys[i]
        gv.t -= dt
        if (gv.t <= 0) {
          gv.t = 0.17
          if (gv.u.down || gv.left <= 0) { this.gearVolleys.splice(i, 1); continue }
          const target = this._nearestEnemy(gv.u.x, gv.u.z, 14)
          if (target) {
            const a = gv.baseAngle + gv.left * Math.PI / 6
            const ox = gv.u.x + Math.cos(a) * 1.2, oz = gv.u.z + Math.sin(a) * 1.2
            this.vfx.slash(ox, oz, Math.atan2(target.x - ox, target.z - oz), 1.5, 0x8fffee, gv.left % 2, 0.22)
            this._damageEnemy(target, 38 * gv.mul, 14, gv.u, 0x8fffee, true)
          }
          gv.left--
          if (gv.left <= 0) this.gearVolleys.splice(i, 1)
        }
      }
    }
    if (this.zones) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i]
        z.t += dt
        if (z.type === 'burn') {
          z.tick -= dt
          if (z.tick <= 0) {
            z.tick = 1.05
            for (const e of this.enemies) {
              if (e.hp > 0 && Math.hypot(e.x - z.x, e.z - z.z) <= z.r) {
                this._damageEnemy(e, 26, 8, z.owner, 0xff4d6d)
                e.burnT = 2.2; e.burnOwner = z.owner
              }
            }
            this.vfx.ring(z.x, z.z, z.r, 0xff4d6d, 0.6)
          }
        }
        if (z.t >= z.life) this.zones.splice(i, 1)
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]
      p.t += dt
      p.mesh.rotation.y += dt * 3
      p.mesh.position.y = (this.world.ground?.(p.x,p.z) || 0) + 0.55 + Math.sin(p.t * 4) * 0.1
      if (p.t > 0.4) {
        let collected = false
        for (const u of this.units) {
          if (u.onField && !u.down && Math.hypot(u.x - p.x, u.z - p.z) < 1.3) {
            u.hp = Math.min(u.maxHp, u.hp + 20)
            this.addFloat(u.x, 1.7, u.z, '+20', '#bfffd8', false)
            collected = true; break
          }
        }
        if (collected || p.t > 25) {
          this.scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose()
          this.pickups.splice(i, 1)
        }
      }
    }
    for (const L of this.world.lamps) L.healCooldown = Math.max(0, L.healCooldown - dt)
  }

  _impact(stop, magnitude) {
    this.hitStop = Math.max(this.hitStop || 0, stop)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    this.shakeMag = Math.max(this.shakeMag * (this.shakeT / 0.19), magnitude)
    this.shakeT = 0.19
  }

  _updateCamera(dt) {
    const u = this.units[this.activeIdx]
    if (this.mode === 'select' || this.mode === 'loading') {
      // Orbit the lineup slowly
      const t = performance.now() * 0.00012
      this.camPos.set(Math.sin(t) * 6.5, 2.3, Math.cos(t) * 6.5 - 0.5)
      this.camera.position.copy(this.camPos)
      this.camera.lookAt(0, 1.05, -2.2)
      return
    }
    const gx = u.x, gz = u.z
    const smooth = 1 - Math.exp(-8 * dt)
    this.camTarget.x += (gx - this.camTarget.x) * smooth
    this.camTarget.z += (gz - this.camTarget.z) * smooth
    this.camTarget.y += ((this.world.ground?.(gx,gz) || 0) + 1.12 - this.camTarget.y) * smooth
    const ox = Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    const oy = Math.sin(this.camPitch) * this.camDist
    const oz = Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    let sx = 0, sy = 0
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt)
      const t = 0.19 - this.shakeT
      const strength = this.shakeMag * (this.shakeT / 0.19) ** 2
      sx = Math.sin(t * 84) * strength
      sy = Math.sin(t * 59) * strength
    }
    this.camPos.set(this.camTarget.x + ox + sx, Math.max(0.45, this.camTarget.y + oy + sy), this.camTarget.z + oz)
    // Avoid camera sitting inside columns or lantern pedestals
    for (const col of this.world.columns) {
      const dx = this.camPos.x - col.x, dz = this.camPos.z - col.z, d = Math.hypot(dx, dz)
      if (d < col.r + 0.45 && d > 1e-4 && this.camPos.y < 9.6) {
        const push = (col.r + 0.45) / d
        this.camPos.x = col.x + dx * push; this.camPos.z = col.z + dz * push
      }
    }
    for (const L of this.world.lamps) {
      const dx = this.camPos.x - L.x, dz = this.camPos.z - L.z, d = Math.hypot(dx, dz)
      if (d < 1.75 && d > 1e-4 && this.camPos.y < 2.7) {
        const push = 1.75 / d
        this.camPos.x = L.x + dx * push; this.camPos.z = L.z + dz * push
      }
    }
    if (this.world.ground) {
      const p=this.camPos, t=this.camTarget
      // Test the entire line of sight on a ridge, not just the camera endpoint.
      for(let i=1;i<=8;i++){
        const f=i/8,h=this.world.ground(t.x+(p.x-t.x)*f,t.z+(p.z-t.z)*f)
        p.y=Math.max(p.y,t.y+(h+.34-t.y)/f)
      }
    }
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camTarget.x + sx, this.camTarget.y + sy * 0.5, this.camTarget.z)
  }

  _pollGamepad(dt) {
    if (!navigator.getGamepads) return
    let pads
    try { pads = navigator.getGamepads() } catch { return }
    const gp = pads && [...pads].find(p => p && p.connected)
    if (!gp) { this.padMove = null; this._gpSprint = false; this._prevPad = []; return }
    const b = gp.buttons.map(x => x.pressed || x.value > 0.45)
    const pressed = i => b[i] && !this._prevPad[i]
    this._prevPad = b

    if (this.mode === 'select') {
      if (pressed(14)) { this.selectedIdx = (this.selectedIdx + 4) % 5; this._renderSelectCards() }
      if (pressed(15)) { this.selectedIdx = (this.selectedIdx + 1) % 5; this._renderSelectCards() }
      if (pressed(0)) this.start({ charIdx: this.selectedIdx })
      return
    }
    if (pressed(9)) { if (this.mode === 'playing' || this.mode === 'paused') this.togglePause() }
    if (this.mode !== 'playing') return
    const u = this.units[this.activeIdx]
    // Right stick camera
    const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0
    if (Math.abs(rx) > 0.15) this.camYaw -= rx * 2.2 * dt
    if (Math.abs(ry) > 0.15) this.camPitch = Math.max(0.08, Math.min(1.05, this.camPitch + ry * 1.5 * dt))
    const lx = gp.axes[0] || 0, ly = gp.axes[1] || 0
    const lm = Math.hypot(lx, ly)
    this.padMove = lm > 0.2 ? { x: lx / lm, z: -ly / lm, len: Math.min(1, lm) } : null
    this._gpSprint = !!(gp.buttons[6]?.value > 0.35)
    if (pressed(2)) this.tryLight(u)
    if (pressed(3)) this.tryHeavy(u)
    if (pressed(0)) this.tryDodge(u)
    if (pressed(4)) this.tryParry(u)
    if (pressed(5)) this.trySkill(u)
    if (pressed(1)) this.tryPotion(u)
    if (pressed(7)) this.interact()

  }

  _loop(now) {
    requestAnimationFrame(this._loopBound)
    const rawDt = (now - this._lastT) / 1000
    this._lastT = now
    const frame = Math.min(0.05, Math.max(0.001, rawDt || 0.016))
    this._pollGamepad(frame)
    const held = this.mode === 'playing' ? Math.min(this.hitStop || 0, frame) : 0
    this.hitStop = Math.max(0, (this.hitStop || 0) - held)
    const dt = this.mode === 'paused' ? 0 : frame - 0.88 * held
    this.time += dt

    if (this.mode === 'playing') {
      this.runTime += dt
      this.comboTimer -= dt
      if (this.comboTimer <= 0) this.comboHits = 0
      if (this.comboHits >= 5 && Math.floor(this.comboHits) % 5 === 0) this.score += 0 // combo bonus applied on kill

      // Player control update (with optional gamepad stick)
      const pu = this.units[this.activeIdx]
      if (this.padMove) {
        const m = this.padMove
        const vfx = -Math.sin(this.camYaw), vfz = -Math.cos(this.camYaw)
        const rx = -vfz, rz = vfx
        this._padMoveWorld = { x: vfx * m.z + rx * m.x, z: vfz * m.z + rz * m.x, len: m.len }
      } else this._padMoveWorld = null
      this._stepPlayer(pu, dt)

      for (const u of this.units) if (u.onField && !u.isPlayer) this._stepCompanionAI(u, dt)
      for (const e of this.enemies) this._stepEnemy(e, dt)

      // Cleanup dead enemies after fade
      this.enemies = this.enemies.filter(e => {
        if (e.state === 'dead' && e.age > 1.8) { this.scene.remove(e.model.group); e.model.dispose(); return false }
        return true
      })

      this._resolveBodySeparation()
      this._updateZonesAndPickups(dt)

      this._advanceEncounter(dt)

      for (const u of this.units) this._syncActorLocomotion(u, dt)
      for (const e of this.enemies) this._animateEnemyModel(e, dt)
      this.world.update(dt, pu)
    } else if (this.mode === 'select' || this.mode === 'loading') {
      // Idle preview lineup on stage
      for (const a of this.actors) if (a) a.update(dt)
      this.world.update(dt, { x: 0, z: -2 })
    } else if (this.mode === 'won' || this.mode === 'lost') {
      for (const u of this.units) if (u.onField) u.actor.update(dt)
      for (const e of this.enemies) this._animateEnemyModel(e, dt)
      this.world.update(dt, this.units[this.activeIdx])
      this.vfx.update(dt)
    }

    if (this.mode === 'playing' || this.mode === 'paused') {
      this.vfx.update(this.mode === 'paused' ? 0 : dt)
      this._updateHUD(dt)
    }
    this._updateCamera(this.mode === 'paused' ? 0 : frame)
    this.renderer.render(this.scene, this.camera)
  }

  _advanceEncounter(dt) {
    // Wave progression
    const aliveEnemies = this.enemies.filter(e => e.hp > 0).length
    if (this.waveActive && aliveEnemies === 0) {
      this.waveActive = false
      if (this.waveIdx >= WAVES.length - 1) {
        this.endTimer = 2.0 // victory countdown
        this.toast('✦ 银骸执事已击败！星庭重归宁静 —', 3)
      } else {
        this.waveTimer = 6
        this.score += 150
        this.toast(`第 ${this.waveIdx + 1} 幕告捷！靠近遗灯按 E 获得赐福`, 3.6)
      }
    } else if (!this.waveActive && this.endTimer <= 0) {
      this.waveTimer -= dt
      if (this.waveTimer <= 0) this._startNextWave()
    }

    // Defeat / victory end timers
    if (this.endTimer > 0) {
      this.endTimer -= dt
      if (this.endTimer <= 0) {
        const allDown = this.units.every(u => u.down || !u.onField)
        const won = this.waveIdx >= WAVES.length - 1 && !this.waveActive && this.enemies.every(e => e.hp <= 0)
        if (won || allDown) this._finish(won)
      }
    }
  }

  _finish(won) {
    if (this.resultShown) return
    this.resultShown = true
    this.mode = won ? 'won' : 'lost'
    this.keys.clear()
    this._removeAllEnemyTelegraphs()
    if (won) {
      this.sfx.win()
      const bonus = Math.max(0, Math.round(900 - this.runTime * 4))
      this.score += bonus
      const pps = this.deployed.length
      const prev = this.best[pps]?.score || 0
      if (this.score > prev) this.best[pps] = { score: this.score, grade: this.score > 4200 ? 'S' : this.score > 3000 ? 'A' : 'B', time: Math.round(this.runTime) }
      this._saveBest()
      // Celebration emotes on surviving girls
      this.deployed.forEach((idx, k) => {
        const u = this.units[idx]
        if (!u.down) u.actor.playClip(['dance', 'wave', 'heart', 'spin', 'peace'][(k + u.idx) % 5], 0.3, 1, true)
      })
    } else this.sfx.lose()

    const grade = !won ? '—' : this.score > 4200 ? 'S' : this.score > 3000 ? 'A' : 'B'
    $('res-title').textContent = won ? '星庭凯旋' : '星门暂黯'
    $('res-sub').textContent = won ? `${WAVES[this.waveIdx]?.title || ''} 全部告捷 · 评级 ${grade}` : '五位少女力竭倒下，重整旗鼓再来'
    $('res-grade').textContent = grade
    $('res-stats').innerHTML = [
      ['总分', this.score], ['用时', fmtTime(this.runTime)], ['击败敌人', this.stats.kills],
      ['金闪弹反', this.stats.parries], ['完美闪避', this.stats.perfectDodges], ['最高连击', this.stats.comboMax],
      ['释放战技', this.stats.skills], ['点亮遗灯', `${this.stats.lamps} / 3`]
    ].map(([k, v]) => `<div class="rs-item"><small>${k}</small><b>${v}</b></div>`).join('')
    $('result-screen').hidden = false
  }

  _removeAllEnemyTelegraphs() { for (const e of this.enemies) this._removeTelegraphs(e) }

  // ---------------- HUD ----------------
  _project(x, y, z) {
    const v = new T.V(x, y, z).project(this.camera)
    if (v.z > 1 || v.z < -1) return null
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight }
  }

  addFloat(x, y, z, text, color = '#fff', big = false) {
    const box = $('floats')
    if (!box) return
    if (this._floatPool.length > 42) {
      const oldest = this._floatPool.shift()
      oldest.el.remove()
    }
    const el = document.createElement('div')
    el.className = 'dmg-float' + (big ? ' big' : '')
    el.textContent = text
    el.style.color = color
    box.appendChild(el)
    this._floatPool.push({ el, x, y, z, t: 0, life: big ? 1.15 : 0.8 })
  }

  _updateHUD(dt) {
    const u = this.units[this.activeIdx]
    // Bars
    $('hud-name').textContent = `${u.profile.name} · ${u.profile.role}`
    $('hud-hp-fill').style.transform = `scaleX(${Math.max(0, u.hp / u.maxHp)})`
    $('hud-shield-fill').style.transform = `scaleX(${Math.min(1, u.shield / u.maxHp)})`
    $('hud-hp-text').textContent = `${Math.ceil(u.hp)} / ${u.maxHp}` + (u.shield > 0 ? ` (+${Math.ceil(u.shield)}盾)` : '')
    $('hud-sta-fill').style.transform = `scaleX(${Math.max(0, u.sta / u.maxSta)})`
    const cdRatio = u.skillCd / u.profile.cd
    $('hud-skill-cd').style.height = `${Math.max(0, Math.min(1, cdRatio)) * 100}%`
    $('hud-skill-name').textContent = u.profile.skillName
    $('hud-skill-time').textContent = u.skillCd > 0 ? u.skillCd.toFixed(1) : '就绪 Q'
    $('hud-flask').textContent = `× ${u.flasks}`

    // Skill box accent
    $('hero-status').style.setProperty('--pc', u.profile.color)

    // Party slots
    const bar = $('party-bar')
    if (bar && bar.children.length === 5) {
      for (let i = 0; i < 5; i++) {
        const unit = this.units[i], el = bar.children[i]
        el.classList.toggle('active', i === this.activeIdx)
        el.classList.toggle('benched', !unit.onField)
        el.classList.toggle('down', unit.down)
        el.querySelector('.ps-hp i').style.transform = `scaleX(${unit.onField ? Math.max(0, unit.hp / unit.maxHp) : 0})`
        el.querySelector('.ps-tag').textContent = unit.down ? '倒地' : unit.onField ? (i === this.activeIdx ? '操控中' : 'AI') : '备战'
      }
    }

    // Boss bar & wave info
    const boss = this.enemies.find(e => e.kind === 'boss' && e.hp > 0 && (!e.eco || e.eco.engaged))
    $('boss-box').hidden = !boss
    if (boss) {
      $('boss-name').textContent = `${boss.name}${boss.eclipse ? ' · 回响' : ''}${boss.slowT > 0 ? ' · 时滞中' : ''}`
      $('boss-hp-fill').style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`
      $('boss-poise-fill').style.transform = `scaleX(${Math.max(0, boss.poise / boss.maxPoise)})`
    }
    const alive = this.enemies.filter(e => e.hp > 0).length
    if (this.soloIndex == null) $('wave-info').innerHTML = `<b>第 ${Math.max(1, this.waveIdx + 1)} / ${WAVES.length} 幕</b><span>${this.waveActive ? `余敌 ${alive}` : this.endTimer > 0 ? '战斗结束' : `整备 ${Math.ceil(this.waveTimer)} 秒`}</span><span>遗灯 ${this.stats.lamps}/3</span>`
    if (this.soloIndex == null) $('score-box').innerHTML = `<b>${this.score}</b><span>${fmtTime(this.runTime)}</span>${this.comboHits >= 3 ? `<em>${this.comboHits} 连击</em>` : ''}`
    if (this.soloIndex == null) $('btn-next-wave-now').hidden = this.waveActive || this.mode !== 'playing' || this.endTimer > 0

    // Toast & prompt handled via DOM classes
    this._combatHint(u)
    this._promptAndMarkers(u)
    this._drawMinimap(u)
    this._uiTick += dt
    this._updateFloats(dt)

    // Enemy bars
    const ebox = $('enemy-bars')
    if (ebox) {
      let bi = 0
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.kind === 'boss' || bi >= 16) continue
        const p = this._project(e.x, e.model.height + 0.35, e.z)
        if (!p || p.x < 0 || p.x > window.innerWidth || p.y < 0 || p.y > window.innerHeight) continue
        let el = this._enemyBarPool[bi]
        if (!el) {
          el = document.createElement('div')
          el.className = 'enemy-bar'
          el.innerHTML = `<div class="eb-hp"><i></i></div><div class="eb-po"><i></i></div>`
          ebox.appendChild(el)
          this._enemyBarPool.push(el)
        }
        el.style.display = 'block'
        el.style.transform = `translate(${p.x - 34}px, ${p.y}px)`
        el.querySelector('.eb-hp i').style.transform = `scaleX(${Math.max(0, e.hp / e.maxHp)})`
        el.querySelector('.eb-po i').style.transform = `scaleX(${Math.max(0, e.poise / e.maxPoise)})`
        el.classList.toggle('stagger', e.state === 'stagger')
        bi++
      }
      for (let k = bi; k < this._enemyBarPool.length; k++) this._enemyBarPool[k].style.display = 'none'
    }
  }

  _combatHint(u) {
    const box = $('duel-hint')
    const threat = nextThreat(this.enemies, u)
    const hot = threat && threat.remaining <= GOLD_WINDOW
    const buff = Math.max(u.buffReprisal, u.buffParry)
    box.hidden = !threat && buff <= 0
    if (box.hidden) return
    let text, progress
    if (threat) {
      const e = threat.e
      const action = u.parryT >= threat.remaining ? '已架势' : u.inv >= threat.remaining ? '免伤中' :
        this.pendingSkills.some(c => c.u === u) ? '施法中' :
        u.parryCd > threat.remaining ? (u.sta >= 14 ? '空格闪避' : '走出红纹') :
        hot ? 'F 弹反' : e.move.circle ? '离开圆阵' : e.lockYaw ? '横移避开' : '正在追踪'
      text = `${e.move.name}  ·  ${action}`
      progress = 1 - clampAngle01(threat.remaining / (threat.lane.time || e.windupDur))
    } else {
      text = `${u.buffReprisal > 0 ? '返星' : '金闪'}  ·  K 反击突刺`
      progress = buff / (u.buffReprisal >= u.buffParry ? 5 : 3.5)
    }
    box.classList.toggle('gold', !!hot || !threat)
    box.firstElementChild.textContent = text
    box.lastElementChild.style.transform = `scaleX(${progress})`
  }

  _promptAndMarkers(u) {
    let prompt = ''
    for (const a of this.units) {
      if (a.onField && a.down && a !== u && Math.hypot(a.x - u.x, a.z - u.z) <= 2.5) prompt = `按 E 扶起倒地的 ${a.profile.name}`
    }
    if (!prompt) {
      for (const L of this.world.lamps) {
        if (Math.hypot(L.x - u.x, L.z - u.z) <= 2.9) {
          prompt = !L.lit ? `E · ${L.name}　${BLESSINGS[L.idx]}` : (L.healCooldown <= 0 ? `按 E 在「${L.name}」休整（回血/补药）` : `「${L.name}」已点亮（赐福冷却 ${Math.ceil(L.healCooldown)}s）`)
        }
      }
    }
    const pr = $('prompt')
    pr.textContent = prompt
    pr.style.opacity = prompt ? '1' : '0'

    // Lamp markers projected
    const mbox = $('markers')
    this.world.lamps.forEach((L, i) => {
      let el = this._markerPool[i]
      if (!el) {
        el = document.createElement('div')
        el.className = 'lamp-marker'
        mbox.appendChild(el)
        this._markerPool[i] = el
      }
      const p = this._project(L.x, 2.95, L.z)
      if (!p || Math.hypot(L.x - u.x, L.z - u.z) < 3.5) { el.style.display = 'none'; return }
      el.style.display = 'block'
      el.style.opacity = L.lit ? '0.92' : '0.65'
      el.innerHTML = `<i style="background:${L.lit ? '#' + new T.C(L.color).getHexString() : '#6d7691'}"></i>${L.lit ? '✦ ' + L.name : L.name}`
      el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`
    })
  }

  _updateFloats(dt) {
    for (let i = this._floatPool.length - 1; i >= 0; i--) {
      const f = this._floatPool[i]
      f.t += dt
      if (f.t >= f.life) { f.el.remove(); this._floatPool.splice(i, 1); continue }
      const p = this._project(f.x, f.y + f.t * 1.1, f.z)
      if (!p) { f.el.style.display = 'none'; continue }
      f.el.style.display = 'block'
      const u = f.t / f.life
      f.el.style.opacity = String(u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85)
      f.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${f.el.classList.contains('big') ? 1.15 : 0.95})`
    }
  }

  _drawMinimap(u) {
    const c = $('minimap')
    if (!c) return
    const ctx = c.getContext('2d')
    const W = c.width, cx = W / 2, cy = W / 2, scale = (W / 2 - 8) / 25
    ctx.clearRect(0, 0, W, W)
    ctx.fillStyle = 'rgba(12,18,34,0.82)'
    ctx.beginPath(); ctx.arc(cx, cy, W / 2 - 2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(214,186,126,0.55)'; ctx.lineWidth = 1.5
    ctx.stroke()
    // Lamp dots
    for (const L of this.world.lamps) {
      ctx.fillStyle = L.lit ? '#ffe08a' : '#66708e'
      ctx.beginPath(); ctx.arc(cx + L.x * scale, cy + L.z * scale, 3.2, 0, Math.PI * 2); ctx.fill()
    }
    // Enemy dots
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      ctx.fillStyle = e.kind === 'boss' ? '#d47aff' : '#ff5d7a'
      ctx.beginPath(); ctx.arc(cx + e.x * scale, cy + e.z * scale, e.kind === 'boss' ? 5 : 2.8, 0, Math.PI * 2); ctx.fill()
    }
    // Ally dots
    for (const a of this.units) {
      if (!a.onField || a.isPlayer) continue
      ctx.fillStyle = a.down ? '#777' : '#' + new T.C(a.profile.color).getHexString()
      ctx.beginPath(); ctx.arc(cx + a.x * scale, cy + a.z * scale, 3, 0, Math.PI * 2); ctx.fill()
    }
    // Player arrow
    ctx.save()
    ctx.translate(cx + u.x * scale, cy + u.z * scale)
    ctx.rotate(Math.PI - u.yaw)
    ctx.fillStyle = '#ffe9a8'
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill()
    ctx.restore()
  }

  toast(text, dur = 2.5) {
    const el = $('toast')
    if (!el) return
    el.textContent = text
    el.classList.add('on')
    clearTimeout(this._toastTimer)
    this._toastTimer = setTimeout(() => el.classList.remove('on'), dur * 1000)
  }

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
  }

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
