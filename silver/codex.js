// Silver Codex — brand-new character & motion archive for Dragonfall.
import * as T from '../l-BkoRo2O1y41P.js'
import { createSharedNPRUniforms } from '../actors/npr-material.js'
import { createSilverActor } from './actor.js'
import { SILVER_ROSTER, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, BATTLE_TIMING, CLIP_LABEL, CLIP_NOTES } from './roster.js'
import { VFXManager } from './vfx.js'

const $ = id => document.getElementById(id)
const SAVE_KEY = 'dragonfall.silverCodex.v1'
const TRIAL_BEST_KEY = 'dragonfall.silverTrial.best.v1'
const TABS = ['lore', 'actions', 'art', 'npr']
const TAB_NAMES = { lore: '角色档案', actions: '动作图鉴', art: '原画对比', npr: 'NPR 工坊' }
const TOTAL_CLIPS = ALL_CLIP_GROUPS.reduce((n, g) => n + g[2].length, 0)
const CLIP_GROUP_NAME = {}
for (const [g, , items] of ALL_CLIP_GROUPS) for (const [k] of items) CLIP_GROUP_NAME[k] = g

const CAM_PRESETS = {
  face: { yaw: 0.05, pitch: 0.03, dist: 0.62 },
  bust: { yaw: 0.22, pitch: 0.06, dist: 1.95 },
  front: { yaw: 0, pitch: 0.04, dist: 3.35 },
  threeq: { yaw: 0.58, pitch: 0.07, dist: 3.35 },
  side: { yaw: Math.PI / 2, pitch: 0.04, dist: 3.3 },
  back: { yaw: Math.PI, pitch: 0.05, dist: 3.35 },
  hand: { yaw: 0.32, pitch: 0.1, dist: 0.88 }
}

function makeFloorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const x = c.getContext('2d')
  const g = x.createRadialGradient(256, 256, 8, 256, 256, 256)
  g.addColorStop(0, '#3a4870'); g.addColorStop(0.55, '#273250'); g.addColorStop(1, '#172037')
  x.fillStyle = g; x.fillRect(0, 0, 512, 512)
  for (const [r, col, w] of [[248, 'rgba(216,186,126,0.85)', 3], [232, 'rgba(216,186,126,0.3)', 1.5], [165, 'rgba(170,195,250,0.25)', 1.5], [95, 'rgba(216,186,126,0.25)', 1.5]]) {
    x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(256, 256, r, 0, Math.PI * 2); x.stroke()
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    x.strokeStyle = 'rgba(216,186,126,0.25)'; x.lineWidth = 1.5
    x.beginPath(); x.moveTo(256 + Math.cos(a) * 232, 256 + Math.sin(a) * 232); x.lineTo(256 + Math.cos(a) * 246, 256 + Math.sin(a) * 246); x.stroke()
  }
  const t = new T.a7(c); t.colorSpace = T.S || t.colorSpace
  return t
}

export class SilverCodex {
  constructor(canvas, frame) {
    this.canvas = canvas
    this.frame = frame
    this.renderer = new T.a2({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    if (T.S && 'outputColorSpace' in this.renderer) this.renderer.outputColorSpace = T.S
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = 2

    this.scene = new T.a4()
    this.bgHex = 0x1b2542
    this.scene.background = new T.C(this.bgHex)
    this._alignCompareActive = false
    this.cmpBbox = null
    this.camera = new T.y(34, 1, 0.02, 80)

    // Studio lights matching tuned showcase
    this.scene.add(new T.ah(0xffffff, 0xb59ca4, 1.25))
    const key = new T.ac(0xfff1e6, 2.1); key.position.set(-2.2, 4.4, 4.6)
    key.castShadow = true; key.shadow.mapSize.width = 1024; key.shadow.mapSize.height = 1024
    key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4
    this.scene.add(key)
    const fill = new T.ac(0xe8f0ff, 1.0); fill.position.set(3.4, 2.4, 3.4); this.scene.add(fill)
    const ff = new T.ac(0xffe8ee, 0.8); ff.position.set(0.2, 1.8, 5.0); this.scene.add(ff)
    const rim = new T.ac(0xe4eeff, 1.6); rim.position.set(0.5, 3.6, -4.2); this.scene.add(rim)

    this.floor = new T.c(new T.q(2.35, 96), new T.M({ map: makeFloorTex(), roughness: 0.65, metalness: 0.16 }))
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -0.012; this.floor.receiveShadow = true
    this.scene.add(this.floor)
    this.pedestal = new T.c(new T.q(0.62, 64), new T.M({ color: 0x2b385c, roughness: 0.55, metalness: 0.25 }))
    this.pedestal.rotation.x = -Math.PI / 2; this.pedestal.position.y = 0.002; this.pedestal.receiveShadow = true
    this.scene.add(this.pedestal)

    this.nprShared = createSharedNPRUniforms()
    this.npr = { mix: 1, sharp: 0.45, outline: 0.0, rim: 1.0 }
    this.vfx = new VFXManager(this.scene)

    this.characters = []
    this.actors = [] // sparse by roster index
    this.manifest = null
    this.charIdx = 0
    this.currentClip = 'idle'
    this.tab = 'lore'
    this.lineup = false
    this.roundtableOn = false
    this.autoRotate = false
    this.camPreset = 'front'
    this.followBone = null
    this.cam = { yaw: 0, pitch: 0.04, dist: 3.35, tx: 0, ty: 0.92, tz: 0 }
    this.camGoal = { yaw: 0, pitch: 0.04, dist: 3.35, tx: 0, ty: 0.92, tz: 0 }

    this.speedMul = 1
    this.autoIdle = false
    this._autoIdleTimer = null
    this.skillPreviewTimer = -1
    this.skillPreviewPos = new T.V()

    this.filter = 'all' // all | original | stride | unseen
    this.search = ''
    this.artMode = 'front' // front | back | compare
    this.wireframe = false

    // Load persistence
    this.saveData = this._loadSave()
    this.seenChars = new Set(this.saveData.chars || [])
    this.seenClips = new Set(this.saveData.clips || [])
    this.settings = this.saveData.settings || {}
    Object.assign(this.npr, this.settings.npr || {})

    this._prevPad = []
    this._selReq = 0
    this._bindUI()
  }

  _loadSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {} } catch { return {} }
  }
  _save() {
    this.saveData = {
      chars: [...this.seenChars], clips: [...this.seenClips],
      settings: { npr: { ...this.npr } }
    }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.saveData)) } catch {}
  }

  async init() {
    this.manifest = await fetch('./assets/silver-girls/manifest.json').then(r => r.json())
    this.characters = this.manifest.characters

    const p = new URLSearchParams(location.search)
    const ch = p.get('char')
    if (ch !== null) {
      let idx = Number(ch)
      if (idx >= 1 && idx <= 5) idx -= 1
      if (idx >= 0 && idx < 5) this.charIdx = idx
    }
    if (p.get('tab') && TABS.includes(p.get('tab'))) this.tab = p.get('tab')
    const cl = p.get('clip')
    if (cl && CLIP_LABEL[cl]) this.currentClip = cl

    this._renderCharList()
    this._renderHeaderProgress()
    this.setTab(this.tab, true)
    this._bindOrbit()
    this._bindKeys()
    this._resize()
    new ResizeObserver(() => this._resize()).observe(this.frame)

    await this.selectChar(this.charIdx, { initial: true })
    window.__codex = {
      app: this,
      state: () => this.getState()
    }
    window.__codexReady = true
    this._lastT = performance.now()
    requestAnimationFrame(t => this._loop(t))
    return true
  }

  async ensureActor(idx) {
    if (this.actors[idx]) return this.actors[idx]
    const meta = this.manifest.characters.find(c => c.id === SILVER_ROSTER[idx].id)
    const actor = await createSilverActor(meta, SILVER_ROSTER[idx], { nprShared: this.nprShared, ring: false, startClip: 'idle' })
    actor.ring.visible = false
    actor.activeRing.visible = false
    this.scene.add(actor.outer)
    actor.initTrail(this.scene, SILVER_ROSTER[idx].color)
    this.actors[idx] = actor
    const origFinish = actor.player.onFinish
    actor.player.onFinish = (pl) => {
      origFinish?.(pl)
      if (actor !== this._activePlayerOwner()) return
      if (this.autoIdle && !pl.current.loop) {
        clearTimeout(this._autoIdleTimer)
        this._autoIdleTimer = setTimeout(() => {
          if (actor.player === pl && !pl.current.loop) {
            const target = CLIP_GROUP_NAME[pl.current.name] === '原创定制动作' ? 'idle' : 'st_idle'
            this.playClip(target)
          }
        }, 600)
      }
    }
    actor.setNPR(this.nprShared, this.npr.mix, this.npr.sharp, this.npr.outline, this.npr.rim)
    actor.setWeaponVisible($('chk-weapon').checked)
    return actor
  }

  _activePlayerOwner() {
    if (this.lineup) return null
    return this.actors[this.charIdx]
  }

  _resize() {
    const w = Math.max(10, this.frame.clientWidth), h = Math.max(10, this.frame.clientHeight)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.nprShared.uProjScale.value = 2 * Math.tan((this.camera.fov * Math.PI / 180) / 2) / Math.max(1, h * this.renderer.getPixelRatio())
  }

  _renderCharList() {
    $('char-list').innerHTML = SILVER_ROSTER.map((p, i) => {
      const meta = this.characters.find(c => c.id === p.id)
      return `<button class="char-card ${i === this.charIdx && !this.lineup ? 'active' : ''}" data-char="${i}" style="--cc:${p.color}">
        <img src="${meta.frontArt}" alt="${p.name}">
        <div class="cc-meta">
          <div class="cc-name">${p.name}<span class="cc-dot">${p.en}</span></div>
          <div class="cc-title">${p.role}</div>
        </div>
        <span class="seal ${this.seenChars.has(i) ? 'on' : ''}" title="${this.seenChars.has(i) ? '已收录印章' : '未收录'}">✦</span>
      </button>`
    }).join('')
    $('char-list').querySelectorAll('[data-char]').forEach(b => {
      b.onclick = () => this.selectChar(Number(b.dataset.char))
    })
  }

  async selectChar(idx, opts = {}) {
    idx = Math.max(0, Math.min(4, idx))
    const req = ++this._selReq
    this.charIdx = idx
    this.lineup = false
    this.roundtableOn = false
    this.seenChars.add(idx)
    this._save()

    const soloActor = this.actors[idx]
    $('stage-loading').hidden = !!soloActor
    const actor = await this.ensureActor(idx)
    if (req !== this._selReq) return
    $('stage-loading').hidden = true

    this.actors.forEach((a, i) => {
      if (!a) return
      a.outer.visible = i === idx
      a.outer.position.set(0, 0, 0)
      a.outer.rotation.y = 0
    })
    actor.player.paused = false
    this.floor.visible = true
    this.floor.scale.setScalar(1)
    this.pedestal.visible = true

    this._renderCharList()
    this._renderHeaderProgress()
    this._renderLore()
    if (this.tab === 'actions') this._renderActions()
    if (this.tab === 'art') this._renderArt()
    if (this.tab === 'npr') this._renderNPR()

    $('r-name').textContent = this.profile(idx).name
    $('r-title').textContent = `${this.meta(idx).title} · ${this.profile(idx).role}`
    $('r-title').style.color = this.profile(idx).color
    $('r-swatches').innerHTML = this.meta(idx).palette.map(c => `<i style="background:${c}"></i>`).join('')
    document.querySelector('.right-panel').style.setProperty('--pc', this.profile(idx).color)
    document.querySelector('.right-panel').style.setProperty('--pa', this.profile(idx).accent)
    $('badge-bones').textContent = `${actor.res.bones.length} 骨骼`

    if (!opts.keepClip) {
      // keep current clip for cross-character comparison
      if (!opts.initial) this.playClip(this.currentClip)
      else this.playClip(this.currentClip)
    }
    if (this.camPreset === 'hand' || opts.resetCam !== false) this.setCameraPreset(opts.initial ? 'threeq' : this.camPreset === 'hand' ? 'hand' : this.camPreset)
    this._updateCaption()

    try { history.replaceState(null, '', this._makeURL()) } catch {}
  }

  profile(idx = this.charIdx) { return SILVER_ROSTER[idx] }
  meta(idx = this.charIdx) { return this.manifest.characters.find(c => c.id === this.profile(idx).id) }

  _makeURL() {
    const u = new URL(location.href)
    u.searchParams.set('char', String(this.charIdx + 1))
    u.searchParams.set('tab', this.tab)
    u.searchParams.set('clip', this.currentClip)
    return u.pathname + u.search
  }

  playClip(name, opts = {}) {
    if (!CLIP_LABEL[name]) return
    this.currentClip = name
    clearTimeout(this._autoIdleTimer)
    const actor = this.actors[this.charIdx]
    if (actor && !this.lineup) {
      actor.outer.position.set(0, 0, 0) // reset root-motion offset when replaying
      actor.playClip(name, opts.fade ?? 0.24, this.speedMul, false)
      actor.player.paused = false
    }
    if (!name.startsWith('cb_') && !name.startsWith('aj_') && opts.markSeen !== false) {
      this.seenClips.add(name)
      this._save()
      this._renderHeaderProgress()
    }
    if (name.startsWith('cb_') && actor && !this.lineup && !['cb_idle', 'cb_guard', 'cb_hit', 'cb_down'].includes(name)) {
      const dur = actor.player.current?.duration || 0.5
      actor.emitTrail(dur * 0.68, this.profile().color)
      const timing = { cb_slash1: 0.30, cb_slash2: 0.29, cb_slash3: 0.34, cb_heavy: 0.42, cb_thrust: 0.30 }[name] || 0.3
      this.pendingPreviewFx = { t: dur * timing, color: this.profile().color, stage: name === 'cb_slash2' ? 1 : name === 'cb_slash3' || name === 'cb_heavy' ? 2 : 0 }
    }
    this._renderClipButtonsActive()
    this._updateCaption()
    this._renderClipDetail()
    try { history.replaceState(null, '', this._makeURL()) } catch {}
  }

  _renderHeaderProgress() {
    const nc = this.seenChars.size, nl = this.seenClips.size
    $('prog-chars').textContent = `${nc} / 5`
    $('prog-clips').textContent = `${nl} / ${TOTAL_CLIPS}`
    $('prog-fill').style.width = `${Math.round((nc + nl) / (5 + TOTAL_CLIPS) * 100)}%`
    $('title-badge').hidden = nl < TOTAL_CLIPS
    $('rt-lock').textContent = nc >= 5 ? '(已解锁)' : `(${nc}/5)`
    $('btn-roundtable').classList.toggle('subtle', nc < 5)
  }

  setTab(tab, initial = false) {
    if (!TABS.includes(tab)) return
    this.tab = tab
    document.querySelectorAll('#tab-bar [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab))
    for (const t of TABS) $('panel-' + t).hidden = t !== tab
    if (!initial) {
      if (tab === 'lore') this._renderLore()
      if (tab === 'actions') this._renderActions()
      if (tab === 'art') this._renderArt()
      if (tab === 'npr') this._renderNPR()
    } else {
      this._renderLore()
      this._renderActions()
      this._renderArt()
      this._renderNPR()
    }
    if (tab !== 'art' || this.artMode !== 'compare') { $('compare-overlay').hidden = true; this.exitCompareVisual() }
    try { history.replaceState(null, '', this._makeURL()) } catch {}
  }

  // ---------------- Lore tab ----------------
  _renderLore() {
    const p = this.profile(), m = this.meta()
    const statsHtml = Object.entries(p.stats).map(([k, v]) =>
      `<div class="stat-row"><span>${k}</span><i><b style="transform:scaleX(${v / 100})"></b></i><em style="font-style:normal;color:var(--gold-bright)">${v}</em></div>`).join('')
    const swatches = m.palette.map(c => `<button class="pal-chip" data-copy="${c}" title="点击复制色值"><i style="background:${c}"></i><span>${c}</span></button>`).join('')
    $('panel-lore').innerHTML = `
      <div class="tags">
        <span>${p.archetype}</span><span>${m.eyes}</span><span>生命 ${p.hp}</span><span>战技 CD ${p.cd}s</span>
      </div>
      <div class="lore-sub">${m.hair}</div>
      <div class="sec-h">背景故事</div>
      <p class="lore-p">${m.desc}</p>
      <div class="sec-h">星庭战姿</div>
      <p class="lore-sub">${p.combatLore}</p>
      <div class="skill-card">
        <h4>${p.skillName}<small>冷却 ${p.cd}s · 耗耐力 20</small></h4>
        <p>${p.skillDesc}</p>
        <button class="pb-btn primary" id="btn-skill-preview">✦ 在舞台演示战技特效</button>
      </div>
      <div class="sec-h">能力倾向</div>
      ${statsHtml}
      <div class="sec-h">代表色卡（点击复制）</div>
      <div class="pal-row">${swatches}</div>
      <div class="cta-row">
        <a class="cta-btn solid" href="./silver-play.html?char=${p.id}&autostart=1">带 ${p.name} 出战星庭 ⚔</a>
      </div>
      <div class="sec-h">绑定与动作工艺档案</div>
      <div class="record-box">
        专属三节指骨链（拇指/食指/中指/无名指/小指各三节，指根高斯软独占权重）；双轴正交基对齐重定向；Strides CC0/MIT 动作双轴校验；NPR 卡通色阶与锐化高光。
        <br>发型骨骼 ${p.id === 4 ? '短波波头（无长发骨，防呆处理）' : '双马尾 / 长发辅助骨随动'} · 专属武器：${p.weaponName}
      </div>
      <div id="codex-record" class="record-box"></div>
    `
    $('panel-lore').querySelectorAll('[data-copy]').forEach(b => {
      b.onclick = () => {
        const hex = b.dataset.copy
        navigator.clipboard?.writeText(hex).catch(() => {})
        this.toast(`已复制色值 ${hex}`)
      }
    })
    $('btn-skill-preview').onclick = () => this.previewSkill()
    // Cross-link with game trial record
    let trialTxt = '星庭通关纪录：尚无 — 在「星门试炼」击败银骸执事后自动记入图鉴。'
    try {
      const best = JSON.parse(localStorage.getItem(TRIAL_BEST_KEY) || '{}')
      const arr = Object.entries(best)
      if (arr.length) trialTxt = '星庭最佳战绩：' + arr.map(([n, v]) => `${n} 人团 ${v.score} 分（${v.grade} 级 · ${v.time}s）`).join('；')
    } catch {}
    const box = $('codex-record')
    if (box) box.textContent = trialTxt
  }

  previewSkill() {
    const actor = this.actors[this.charIdx]
    if (!actor) return
    if (this.lineup) this.selectChar(this.charIdx)
    this.playClip('magic')
    const idx = this.charIdx, p = this.profile(idx)
    this.skillPreviewTimer = 0.68
    this.skillPreviewPos.set(0, 0, 0)
    this.toast(`${p.name} · 战技「${p.skillName}」预览`)
  }

  // ---------------- Actions tab ----------------
  _clipPass(k) {
    const isBattle = k.startsWith('cb_')
    const isAjian = k.startsWith('aj_')
    const isOrig = CLIP_GROUP_NAME[k] === '原创定制动作'
    if (this.filter === 'battle' && !isBattle) return false
    if (this.filter === 'ajian' && !isAjian) return false
    if (isBattle && ['original', 'stride', 'unseen', 'ajian'].includes(this.filter)) return false
    if (isAjian && ['original', 'stride', 'unseen', 'battle'].includes(this.filter)) return false
    if (this.filter === 'original' && !isOrig) return false
    if (this.filter === 'stride' && isOrig) return false
    if (this.filter === 'unseen' && this.seenClips.has(k)) return false
    if (this.search) {
      const q = this.search.trim().toLowerCase()
      const hay = `${CLIP_LABEL[k]} ${k} ${CLIP_GROUP_NAME[k]}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  }

  _renderActions() {
    const p = this.profile()
    const html = `
      <div class="filter-bar" id="clip-filters">
        <button data-f="all" class="${this.filter === 'all' ? 'active' : ''}">全部 41</button>
        <button data-f="original" class="${this.filter === 'original' ? 'active' : ''}">原创 12</button>
        <button data-f="stride" class="${this.filter === 'stride' ? 'active' : ''}">Stride 29</button>
        <button data-f="battle" class="${this.filter === 'battle' ? 'active' : ''}">实战剑术 9</button>
        <button data-f="ajian" class="${this.filter === 'ajian' ? 'active' : ''}">Ajian 全身 10</button>
        <button data-f="unseen" class="${this.filter === 'unseen' ? 'active' : ''}">未点亮 ${TOTAL_CLIPS - this.seenClips.size}</button>
      </div>
      <input id="clip-search" class="search-input" placeholder="搜索动作名 / 英文名，如：跑、左转、peace …" value="${this.search.replace(/"/g, '&quot;')}">
      <div id="clip-groups-wrap">${this._clipGroupsHTML()}</div>
      <div class="clip-detail" id="clip-detail"></div>
    `
    const wrap = $('panel-actions')
    wrap.innerHTML = html
    wrap.querySelectorAll('[data-f]').forEach(b => {
      b.onclick = () => { this.filter = b.dataset.f; this._renderActions() }
    })
    const si = $('clip-search')
    si.oninput = () => { this.search = si.value; $('clip-groups-wrap').innerHTML = this._clipGroupsHTML(); this._bindClipButtons() }
    this._bindClipButtons()
    this._renderClipDetail()
  }

  _clipGroupsHTML() {
    const groups = this.filter === 'battle' ? [BATTLE_CLIP_GROUP] : this.filter === 'ajian' ? [AJIAN_CLIP_GROUP] : (this.filter === 'all' || this.search) ? [...ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP] : ALL_CLIP_GROUPS
    return groups.map(([g, en, items]) => {
      const list = items.filter(([k]) => this._clipPass(k))
      if (!list.length) return ''
      const isB = items[0][0].startsWith('cb_') || items[0][0].startsWith('aj_')
      return `<div class="clip-group ${isB ? 'battle-g' : ''}">
        <div class="clip-group-head"><span>${g}</span><small>${en} · ${list.length}</small></div>
        <div class="clip-grid">${list.map(([k, label]) => {
          const loop = this.actors[this.charIdx]?.player.clips[k]?.loop !== false
          const seen = this.seenClips.has(k)
          const battle = k.startsWith('cb_'), ajian = k.startsWith('aj_'), isExt = battle || ajian
          return `<button class="clip-btn ${battle ? 'battle' : ''} ${ajian ? 'ajian' : ''} ${k === this.currentClip ? 'active' : ''} ${!isExt && seen ? 'seen' : ''}" data-clip="${k}" title="${k}">
            ${isExt ? '' : `<span class="star">✦</span>`}${label}<span class="lp ${battle ? '' : loop ? '' : 'hold'}">${battle ? '战' : ajian ? (loop ? '循' : '礼') : loop ? '循' : '定'}</span>
          </button>`
        }).join('')}</div>
      </div>`
    }).join('') || '<p style="color:var(--muted);font-size:12px;text-align:center;padding:14px 0">没有匹配的动作，换个关键词或筛选条件试试。</p>'
  }

  _bindClipButtons() {
    $('panel-actions').querySelectorAll('[data-clip]').forEach(b => {
      b.onclick = async () => {
        const k = b.dataset.clip
        if (this.lineup) await this.selectChar(this.charIdx)
        this.playClip(k)
        if (this.filter === 'unseen') this._renderActions()
        else this._renderClipButtonsActive()
      }
    })
  }

  _renderClipButtonsActive() {
    const wrap = $('panel-actions')
    if (!wrap) return
    wrap.querySelectorAll('[data-clip]').forEach(b => {
      const k = b.dataset.clip
      b.classList.toggle('active', k === this.currentClip)
      b.classList.toggle('seen', this.seenClips.has(k))
    })
  }

  _renderClipDetail() {
    const el = $('clip-detail')
    if (!el) return
    const k = this.currentClip
    const actor = this.actors[this.charIdx]
    const clip = actor?.player.clips[k]
    const loop = clip ? clip.loop : true
    const src = k.startsWith('cb_') ? 'Quaternius UAL2 剑术（CC0 1.0）· 双轴方向对齐 + 刃尖瞄准烘焙' : k.startsWith('aj_') ? 'Ajian Motion（MIT License, Ajian-Motion）· 全身脚踝 IK 重定向（不含阿笺人物资产）' : CLIP_GROUP_NAME[k] === '原创定制动作' ? '原创定制动作' : 'Stride 标准动作（MIT License, jakey）· 双轴对齐重定向'
    el.innerHTML = `<h4>${CLIP_LABEL[k]} <small>${k}</small></h4>
      <small>时长 ${(clip ? clip.duration : 0).toFixed(2)}s · ${loop ? '循环动作' : '一次性动作（演完定格）'}${k.startsWith('cb_') && BATTLE_TIMING[k] ? ` · 接触相位 ${Math.round(BATTLE_TIMING[k].hitFrac * 100)}%` : ''} · 来源：${src}</small>
      <p>${CLIP_NOTES[k] || ''}</p>`
  }

  // ---------------- Art compare tab ----------------
  _renderArt() {
    const m = this.meta()
    $('panel-art').innerHTML = `
      <div class="art-btns">
        <button data-am="front" class="${this.artMode === 'front' ? 'active' : ''}">正面原画</button>
        <button data-am="back" class="${this.artMode === 'back' ? 'active' : ''}">背面原画</button>
        <button data-am="compare" class="${this.artMode === 'compare' ? 'active' : ''}">原画 × 3D 叠比</button>
      </div>
      ${this.artMode === 'compare'
        ? `<p class="lore-p">舞台画面已叠加正面原画，拖动画面中的金色分隔线（或下方滑块）左右扫动对比 2D 设定与实时 3D。</p>
           <div class="npr-row"><span>分隔位置</span><input id="cmp-slider" type="range" min="0" max="100" value="50"><span id="cmp-val">50%</span></div>
           <p class="lore-sub">建议搭配上方「全身正面 / 3/4 侧」机位与「甜美待机」动作对比。左侧为原始 2D 立绘，右侧为蒙皮实时渲染。</p>`
        : `<img class="art-preview" src="${this.artMode === 'back' ? m.backArt : m.frontArt}" alt="${m.name}原画">
           <p class="lore-sub" style="margin-top:8px">「${m.title}」· 腾讯混元 3D 图生 3D 多视图建模原画设定。</p>`}
    `
    $('panel-art').querySelectorAll('[data-am]').forEach(b => {
      b.onclick = () => { this.artMode = b.dataset.am; this._renderArt() }
    })
    const co = $('compare-overlay')
    co.hidden = this.artMode !== 'compare'
    if (this.artMode === 'compare') {
      $('compare-img').src = m.frontArt
      this.setCameraPreset('front')
      this.camGoal.yaw = 0; this.camGoal.pitch = 0.02; this.cam.yaw = 0; this.cam.pitch = 0.02
      this.enterCompareVisual(m.frontArt)
      co.style.setProperty('--split', '50%')
      const cs = $('cmp-slider')
      cs.oninput = () => { co.style.setProperty('--split', cs.value + '%'); $('cmp-val').textContent = cs.value + '%' }
    } else {
      this.exitCompareVisual()
    }
  }

  async enterCompareVisual(imgUrl) {
    try {
      const img = new Image()
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = imgUrl })
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0)
      const bg = ctx.getImageData(4, 4, 1, 1).data
      const bgR = bg[0], bgG = bg[1], bgB = bg[2]
      this.scene.background = new T.C((bgR << 16) | (bgG << 8) | bgB)
      this.floor.visible = false; this.pedestal.visible = false
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      let top = 0, bot = c.height - 1
      const rowIsChar = y => {
        let cnt = 0
        for (let x = 8; x < c.width - 8; x += 3) {
          const i = (y * c.width + x) * 4
          if (Math.abs(data[i] - bgR) + Math.abs(data[i + 1] - bgG) + Math.abs(data[i + 2] - bgB) > 75) cnt++
        }
        return cnt >= 8
      }
      while (top < c.height * 0.4 && !rowIsChar(top)) top += 2
      while (bot > c.height * 0.5 && !rowIsChar(bot)) bot -= 2
      this.cmpBbox = { topFrac: top / c.height, botFrac: bot / c.height, imgW: c.width, imgH: c.height }
      this._alignCompareActive = true
    } catch {}
  }

  exitCompareVisual() {
    this._alignCompareActive = false
    this.scene.background = new T.C(this.bgHex)
    this.floor.visible = true
    this.pedestal.visible = !this.lineup
  }

  _alignCompareStep() {
    if (!this.cmpBbox || this.lineup) return
    const co = $('compare-overlay')
    const Wov = co.clientWidth || this.frame.clientWidth
    const Hov = co.clientHeight || (this.frame.clientHeight - 36)
    const { topFrac, botFrac, imgW, imgH } = this.cmpBbox
    const s = Math.min(Wov / imgW, Hov / imgH)
    const rh = imgH * s
    const oy = (Hov - rh) / 2
    const yTopT = oy + topFrac * rh, yBotT = oy + botFrac * rh
    const yaw = this.camGoal.yaw, pitch = this.camGoal.pitch
    const applyCam = (dist, ty) => {
      this.cam.dist = dist; this.cam.ty = ty
      const cp = Math.cos(pitch), sp = Math.sin(pitch)
      this.camera.position.set(this.cam.tx + dist * Math.sin(yaw) * cp, ty + dist * sp, this.cam.tz + dist * Math.cos(yaw) * cp)
      this.camera.lookAt(this.cam.tx, ty, this.cam.tz)
      this.camera.updateMatrixWorld(true)
    }
    const projectY = (yWorld) => {
      const v = new T.V(0, yWorld, 0).project(this.camera)
      return (-v.y * 0.5 + 0.5) * Hov
    }
    applyCam(this.camGoal.dist, this.camGoal.ty)
    const yTopC = projectY(1.74)
    const curSpan = Math.max(20, projectY(0.0) - yTopC), wantSpan = Math.max(20, yBotT - yTopT)
    const dist = Math.max(1.9, Math.min(7.5, this.camGoal.dist * (curSpan / wantSpan)))
    applyCam(dist, this.camGoal.ty)
    const dyTop = yTopT - projectY(1.74)
    const worldPerPx = (2 * dist * Math.tan((this.camera.fov * Math.PI / 180) / 2)) / Hov
    const ty = this.camGoal.ty + dyTop * worldPerPx
    this.camGoal.dist = dist
    this.camGoal.ty = Math.max(0.3, Math.min(2.2, ty))
    if (Math.abs(dyTop) < 1.2 && Math.abs(curSpan - wantSpan) < 3) this._alignCompareActive = false
  }

  // ---------------- NPR workshop tab ----------------
  _renderNPR() {
    const n = this.npr
    $('panel-npr').innerHTML = `
      <div class="npr-row"><span>NPR ↔ PBR</span><input data-npr="mix" type="range" min="0" max="1" step="0.01" value="${n.mix}"><span id="nv-mix">${n.mix.toFixed(2)}</span></div>
      <div class="npr-row"><span>贴图锐化</span><input data-npr="sharp" type="range" min="0" max="1.2" step="0.01" value="${n.sharp}"><span id="nv-sharp">${n.sharp.toFixed(2)}</span></div>
      <div class="npr-row"><span>描边像素</span><input data-npr="outline" type="range" min="0" max="2.5" step="0.05" value="${n.outline}"><span id="nv-outline">${n.outline.toFixed(2)}</span></div>
      <div class="npr-row"><span>边缘光强度</span><input data-npr="rim" type="range" min="0" max="2" step="0.05" value="${n.rim}"><span id="nv-rim">${n.rim.toFixed(2)}</span></div>
      <div class="sec-h">舞台背景氛围</div>
      <div class="preset-grid">
        <button data-bg="0x1b2542" style="background:#1b2542">星夜蓝</button>
        <button data-bg="0x3a2238" style="background:#3a2238">蔷薇雾</button>
        <button data-bg="0xd9dcec" style="background:#d9dcec;color:#222">月白银</button>
        <button data-bg="0x15262c" style="background:#15262c">雾青瓷</button>
      </div>
      <div class="sec-h">模型检视开关</div>
      <div class="cta-row" style="margin-top:4px">
        <button class="cta-btn outline" id="btn-wireframe">${this.wireframe ? '关闭' : '开启'}线框拓扑</button>
        <button class="cta-btn outline" id="btn-rot-ped">旋转展示台</button>
      </div>
      <div class="cta-row">
        <a class="cta-btn solid" href="${this.meta().glb}" download>下载当前角色 GLB（41 动作）</a>
      </div>
      <p class="lore-sub" style="margin-top:10px">提示：描边在蕾丝细带与发梢较密时可设为 0（默认干净卡通色阶）；开启线框可直观检查指骨蒙皮与袖摆网格拓扑。</p>
    `
    $('panel-npr').querySelectorAll('[data-npr]').forEach(inp => {
      inp.oninput = () => {
        const key = inp.dataset.npr, val = Number(inp.value)
        this.npr[key] = val
        $('nv-' + key).textContent = val.toFixed(2)
        this.nprShared.uNprMix.value = this.npr.mix
        this.nprShared.uSharp.value = this.npr.sharp
        this.nprShared.uOutline.value = this.npr.outline
        this.nprShared.uRim.value = this.npr.rim
        for (const a of this.actors) {
          if (!a) continue
          for (const om of a.outlineMeshes) om.visible = this.npr.outline > 0.05 && this.npr.mix > 0.5 && !this.wireframe
        }
        this._save()
      }
    })
    $('panel-npr').querySelectorAll('[data-bg]').forEach(b => {
      b.onclick = () => { this.bgHex = Number(b.dataset.bg); this.scene.background = new T.C(this.bgHex) }
    })
    $('btn-wireframe').onclick = () => {
      this.wireframe = !this.wireframe
      for (const a of this.actors) {
        if (!a) continue
        for (const m of a.res.materials) m.wireframe = this.wireframe
        for (const om of a.outlineMeshes) om.visible = !this.wireframe && this.npr.outline > 0.05 && this.npr.mix > 0.5
      }
      this._renderNPR()
    }
    $('btn-rot-ped').onclick = () => { this.autoRotate = !this.autoRotate }
  }

  // ---------------- Camera & modes ----------------
  setCameraPreset(kind) {
    this.camPreset = kind
    document.querySelectorAll('#camera-bar [data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === kind))
    this.autoRotate = kind === 'auto'
    $('btn-auto-cam').classList.toggle('active', this.autoRotate)
    if (kind === 'auto') {
      this.camGoal.dist = this.lineup ? 8.6 : 3.35
      this.camGoal.ty = this.lineup ? 1.0 : 0.92
      this.camGoal.tx = 0; this.camGoal.tz = 0
      this.followBone = null
      return
    }
    const p = CAM_PRESETS[kind] || CAM_PRESETS.front
    this.camGoal.yaw = p.yaw; this.camGoal.pitch = p.pitch; this.camGoal.dist = this.lineup && kind === 'front' ? 8.6 : p.dist
    this.followBone = kind === 'hand' ? 'Hand_R' : null
    if (this.followBone) {
      const b = this.actors[this.charIdx]?.boneByName.Hand_R
      if (b) {
        const wp = b.getWorldPosition(new T.V())
        this.camGoal.tx = wp.x; this.camGoal.ty = wp.y; this.camGoal.tz = wp.z
        this.cam.tx = wp.x; this.cam.ty = wp.y; this.cam.tz = wp.z
      }
    } else {
      const ty = kind === 'face' ? 1.52 : kind === 'bust' ? 1.24 : this.lineup ? 1.0 : 0.92
      this.camGoal.tx = 0; this.camGoal.ty = ty; this.camGoal.tz = 0
    }
    this.cam.pitch = p.pitch
  }

  async toggleLineup(roundtable = false) {
    if (roundtable && this.seenChars.size < 5) {
      this.toast(`再翻阅 ${5 - this.seenChars.size} 位角色档案即可解锁「圆桌礼特别编舞」`)
      return
    }
    this.lineup = true
    this.roundtableOn = roundtable
    this.camPreset = 'front'
    document.querySelectorAll('#camera-bar [data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === 'front'))
    $('stage-loading').hidden = false
    // Load all 5 in parallel
    await Promise.all([0, 1, 2, 3, 4].map(i => this.ensureActor(i)))
    $('stage-loading').hidden = true
    const slots = roundtable
      ? [['pose', 0], ['heart', 1], ['dance', 2], ['peace', 3], ['magic', 4]]
      : [['wave', 0], ['peace', 1], ['dance', 2], ['pose', 3], ['idle', 4]]
    for (let i = 0; i < 5; i++) {
      const a = this.actors[i]
      a.outer.visible = true
      const x = (i - 2) * 1.28, z = -Math.abs(i - 2) * 0.22
      a.outer.position.set(x, 0, z)
      a.outer.rotation.y = (i - 2) * -0.08
      a.player.speed = 1; a.player.paused = false
      a.playClip(slots[i][0], 0.3, true)
      if (roundtable) a.player.speed = 1
    }
    this.floor.visible = true; this.floor.scale.setScalar(2.15); this.pedestal.visible = false
    this.camGoal.tx = 0; this.camGoal.ty = 1.0; this.camGoal.tz = 0
    this.camGoal.yaw = 0; this.camGoal.pitch = 0.08; this.camGoal.dist = 8.6
    this.followBone = null
    this.currentClip = roundtable ? 'pose' : 'wave'
    this._renderCharList()
    $('cap-char').textContent = roundtable ? '圆桌礼特别编舞 · 五人同屏' : '白银五姬 · 全员同框合影'
    $('cap-clip').textContent = roundtable ? '各展所长（每人专属动作）' : '各展风采'
    const cm = $('cap-mode'); cm.textContent = '合影'; cm.classList.remove('hold')
  }

  _updateCaption() {
    if (this.lineup) return
    const p = this.profile()
    $('cap-char').textContent = `${p.name} · ${p.en}`
    $('cap-clip').textContent = CLIP_LABEL[this.currentClip] || this.currentClip
    const clip = this.actors[this.charIdx]?.player.clips[this.currentClip]
    const loop = clip ? clip.loop : true
    const cm = $('cap-mode')
    cm.textContent = loop ? '循环' : '演完定格'
    cm.classList.toggle('hold', !loop)
    this._updatePlayBtn()
  }

  _updatePlayBtn() {
    const a = this.actors[this.charIdx]
    const b = $('btn-play-pause')
    if (!a || this.lineup) { b.textContent = '合影中'; return }
    b.textContent = a.player.paused ? '▶ 播放' : '⏸ 暂停'
  }

  _bindOrbit() {
    let drag = null
    this.canvas.addEventListener('contextmenu', e => e.preventDefault())
    this.canvas.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, btn: e.button }
      this.canvas.setPointerCapture?.(e.pointerId)
      this.canvas.focus()
    })
    this.canvas.addEventListener('pointermove', e => {
      if (!drag) return
      const dx = e.movementX || (e.clientX - drag.x), dy = e.movementY || (e.clientY - drag.y)
      drag.x = e.clientX; drag.y = e.clientY
      this._alignCompareActive = false
      if (drag.btn === 2) {
        this.camGoal.tx -= dx * 0.003 * this.camGoal.dist
        this.camGoal.ty = Math.max(0.2, Math.min(2.5, this.camGoal.ty + dy * 0.003 * this.camGoal.dist))
      } else {
        this.camGoal.yaw -= dx * 0.006
        this.camGoal.pitch = Math.max(-0.18, Math.min(1.15, this.camGoal.pitch + dy * 0.005))
        if (this.autoRotate) { this.autoRotate = false; $('btn-auto-cam').classList.remove('active') }
      }
    })
    window.addEventListener('pointerup', () => { drag = null })
    this.canvas.addEventListener('wheel', e => {
      this._alignCompareActive = false
      this.camGoal.dist = Math.max(0.32, Math.min(11, this.camGoal.dist * (1 + e.deltaY * 0.001)))
    }, { passive: true })

    // Compare overlay drag
    const co = $('compare-overlay')
    let cdrag = false
    co.addEventListener('pointerdown', e => {
      cdrag = true
      const upd = ev => {
        const r = co.getBoundingClientRect()
        const pct = Math.max(2, Math.min(98, (ev.clientX - r.left) / r.width * 100))
        co.style.setProperty('--split', pct + '%')
        const sl = $('cmp-slider'); if (sl) sl.value = String(Math.round(pct))
        const cv = $('cmp-val'); if (cv) cv.textContent = Math.round(pct) + '%'
      }
      upd(e)
      co.setPointerCapture?.(e.pointerId)
    })
    co.addEventListener('pointermove', e => {
      if (!cdrag) return
      const r = co.getBoundingClientRect()
      const pct = Math.max(2, Math.min(98, (e.clientX - r.left) / r.width * 100))
      co.style.setProperty('--split', pct + '%')
      const sl = $('cmp-slider'); if (sl) sl.value = String(Math.round(pct))
      const cv = $('cmp-val'); if (cv) cv.textContent = Math.round(pct) + '%'
    })
    window.addEventListener('pointerup', () => { cdrag = false })
  }

  _bindUI() {
    $('tab-bar').querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { this.setTab(b.dataset.tab); this.toast(TAB_NAMES[b.dataset.tab]) } })
    $('camera-bar').querySelectorAll('[data-cam]').forEach(b => { b.onclick = () => this.setCameraPreset(b.dataset.cam) })
    $('btn-lineup').onclick = () => this.toggleLineup(false)
    $('btn-roundtable').onclick = () => this.toggleLineup(true)
    $('btn-reset-save').onclick = () => {
      this.seenChars.clear(); this.seenClips.clear(); this._save()
      this._renderCharList(); this._renderHeaderProgress()
      if (this.tab === 'actions') this._renderActions()
      this.toast('图鉴收录记录已重置')
    }
    $('btn-play-pause').onclick = () => {
      const a = this.actors[this.charIdx]
      if (!a || this.lineup) return
      a.player.paused = !a.player.paused
      this._updatePlayBtn()
    }
    $('btn-quarter').onclick = () => {
      this.speedMul = this.speedMul === 1 ? 0.25 : 1
      const a = this.actors[this.charIdx]
      if (a) a.player.speed = this.speedMul
      $('btn-quarter').textContent = this.speedMul === 1 ? '¼ 倍速' : '恢复 1×'
      $('btn-quarter').classList.toggle('toggle', true)
      $('btn-quarter').classList.toggle('on', this.speedMul !== 1)
    }
    $('btn-step').onclick = () => {
      const a = this.actors[this.charIdx]
      if (!a || this.lineup) return
      a.player.paused = true
      a.player.update(1 / 60)
      this._updatePlayBtn()
    }
    $('scrub').addEventListener('input', e => {
      const a = this.actors[this.charIdx]
      if (!a || this.lineup) return
      a.player.paused = true
      a.player.setPhase(Number(e.target.value))
      this._updatePlayBtn()
    })
    $('btn-autoidle').onclick = () => {
      this.autoIdle = !this.autoIdle
      $('btn-autoidle').classList.toggle('on', this.autoIdle)
      $('btn-autoidle').textContent = '自动回待机：' + (this.autoIdle ? '开' : '关')
    }
    $('chk-weapon').addEventListener('change', e => {
      for (const a of this.actors) if (a) a.setWeaponVisible(e.target.checked)
    })
    $('btn-photo').addEventListener('click', () => this.exportPhoto())
  }

  _bindKeys() {
    window.addEventListener('keydown', e => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' && e.target.type === 'text') {
        if (e.code === 'Escape') e.target.blur()
        return
      }
      if (e.target === $('clip-search')) return
      if (e.code === 'ArrowLeft' && !e.repeat && tag !== 'BUTTON') { e.preventDefault(); this.selectChar((this.charIdx + 4) % 5) }
      else if (e.code === 'ArrowRight' && !e.repeat && tag !== 'BUTTON') { e.preventDefault(); this.selectChar((this.charIdx + 1) % 5) }
      else if (/^Digit[1-5]$/.test(e.code) && tag !== 'INPUT') this.selectChar(Number(e.code.slice(-1)) - 1)
      else if (e.code === 'KeyQ' && tag !== 'INPUT') { const i = TABS.indexOf(this.tab); this.setTab(TABS[(i + TABS.length - 1) % TABS.length]) }
      else if (e.code === 'KeyE' && tag !== 'INPUT') { const i = TABS.indexOf(this.tab); this.setTab(TABS[(i + 1) % TABS.length]) }
      else if (e.code === 'Space' && (tag === 'BODY' || e.target === this.canvas)) { e.preventDefault(); $('btn-play-pause').click() }
    })
  }

  exportPhoto() {
    this.renderer.render(this.scene, this.camera)
    const src = this.renderer.domElement
    const c = document.createElement('canvas')
    c.width = src.width; c.height = src.height + 110
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#0e1428'; ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(src, 0, 0)
    const g = ctx.createLinearGradient(0, c.height - 160, 0, c.height)
    g.addColorStop(0, 'rgba(14,20,40,0)'); g.addColorStop(0.6, 'rgba(14,20,40,0.88)'); g.addColorStop(1, 'rgba(14,20,40,0.98)')
    ctx.fillStyle = g; ctx.fillRect(0, c.height - 160, c.width, 160)
    ctx.strokeStyle = '#d8ba7e'; ctx.lineWidth = 3; ctx.strokeRect(12, 12, c.width - 24, c.height - 24)
    ctx.fillStyle = '#f6e3b5'; ctx.font = `bold ${Math.round(c.width * 0.028)}px serif`
    ctx.fillText(`${this.profile().name} · ${this.profile().role}`, Math.round(c.width * 0.04), c.height - 52)
    ctx.fillStyle = '#b9c4e6'; ctx.font = `${Math.round(c.width * 0.016)}px sans-serif`
    ctx.fillText(`动作：${CLIP_LABEL[this.currentClip] || this.currentClip}    |    龙城 · 逆月 白银图鉴`, Math.round(c.width * 0.04), c.height - 24)
    const a = document.createElement('a')
    a.download = `silver-codex-${this.profile().name}-${this.currentClip}.png`
    a.href = c.toDataURL('image/png')
    a.click()
    this.toast('已导出高清署名壁纸 PNG')
  }

  _pollGamepad() {
    if (!navigator.getGamepads) return
    let pads
    try { pads = navigator.getGamepads() } catch { return }
    const gp = pads && [...pads].find(p => p && p.connected)
    if (!gp) return
    const b = gp.buttons.map(x => x.pressed || x.value > 0.45)
    const pressed = i => b[i] && !this._prevPad[i]
    this._prevPad = b
    if (pressed(14)) this.selectChar((this.charIdx + 4) % 5)
    if (pressed(15)) this.selectChar((this.charIdx + 1) % 5)
    if (pressed(4)) { const i = TABS.indexOf(this.tab); this.setTab(TABS[(i + TABS.length - 1) % TABS.length]) }
    if (pressed(5)) { const i = TABS.indexOf(this.tab); this.setTab(TABS[(i + 1) % TABS.length]) }
    if (pressed(0)) { const ae = document.activeElement; if (ae && ae.tagName === 'BUTTON') ae.click(); else $('btn-play-pause').click() }
    if (pressed(1)) this.setCameraPreset('front')
  }

  _loop(now) {
    requestAnimationFrame(t => this._loop(t))
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastT) / 1000 || 0.016))
    this._lastT = now
    this._pollGamepad()

    if (this.skillPreviewTimer >= 0) {
      this.skillPreviewTimer -= dt
      if (this.skillPreviewTimer < 0) {
        const p = this.profile()
        const x = this.skillPreviewPos.x, z = this.skillPreviewPos.z
        this.vfx.ring(x, z, 5.5, p.color, 0.85)
        this.vfx.pillar(x, z, 1.5, p.color, 1.0)
        this.vfx.magicCircle(x, z, 4.6, p.color, 2.6, p.id % 2 === 1 ? 'clock' : 'rose')
        this.vfx.sparks(x, 1.3, z, p.accent, 38, 6, 1.1)
      }
    }
    this.vfx.update(dt)
    if (this.pendingPreviewFx) {
      this.pendingPreviewFx.t -= dt
      if (this.pendingPreviewFx.t <= 0) {
        const fx = this.pendingPreviewFx
        this.vfx.ring(0, 0, 2.4, fx.color, 0.35)
        this.vfx.sparks(0, 1.15, 0.8, fx.color, 20, 4.2, 0.5)
        this.pendingPreviewFx = null
      }
    }
    if (this._alignCompareActive) this._alignCompareStep()

    if (this.lineup) {
      for (let i = 0; i < 5; i++) {
        const a = this.actors[i]
        if (!a) continue
        a.update(dt)
        if (!this.roundtableOn) {
          // Keep 合影 varied but gentle: non-loop clips return via ClipPlayer end pose naturally
        }
      }
    } else {
      const a = this.actors[this.charIdx]
      if (a) {
        a.update(dt)
        // Update hand-follow camera target from bone world position
        if (this.followBone) {
          const b = a.boneByName[this.followBone]
          if (b) {
            b.getWorldPosition(this.skillPreviewPos)
            this.camGoal.tx = this.skillPreviewPos.x
            this.camGoal.ty = this.skillPreviewPos.y
            this.camGoal.tz = this.skillPreviewPos.z
          }
        }
      }
    }

    if (this.autoRotate) this.camGoal.yaw += dt * 0.55
    const k = 1 - Math.exp(-9 * dt)
    this.cam.yaw += (this.camGoal.yaw - this.cam.yaw) * k
    this.cam.pitch += (this.camGoal.pitch - this.cam.pitch) * k
    this.cam.dist += (this.camGoal.dist - this.cam.dist) * k
    const followRate = this.followBone ? 18 : 9
    const kf = 1 - Math.exp(-followRate * dt)
    this.cam.tx += (this.camGoal.tx - this.cam.tx) * kf
    this.cam.ty += (this.camGoal.ty - this.cam.ty) * kf
    this.cam.tz += (this.camGoal.tz - this.cam.tz) * kf

    const cp = Math.cos(this.cam.pitch), sp = Math.sin(this.cam.pitch)
    this.camera.position.set(
      this.cam.tx + this.cam.dist * Math.sin(this.cam.yaw) * cp,
      this.cam.ty + this.cam.dist * sp,
      this.cam.tz + this.cam.dist * Math.cos(this.cam.yaw) * cp
    )
    this.camera.lookAt(this.cam.tx, this.cam.ty, this.cam.tz)
    this.scene.updateMatrixWorld(true)
    this.renderer.render(this.scene, this.camera)

    // Progress bar & time
    const a = this.actors[this.charIdx]
    if (a && !this.lineup && document.activeElement !== $('scrub')) {
      const clip = a.player.current
      const dur = clip ? clip.duration : 1
      const t = Math.min(dur, a.player.time)
      $('scrub').value = String(dur > 0 ? t / dur : 0)
      $('time-text').textContent = `${t.toFixed(1)} / ${dur.toFixed(1)}s`
    }
  }

  toast(text) {
    let el = $('codex-toast')
    if (!el) {
      el = document.createElement('div'); el.id = 'codex-toast'; el.className = 'codex-toast'
      document.body.appendChild(el)
    }
    el.textContent = text
    el.classList.add('on')
    clearTimeout(this._ct)
    this._ct = setTimeout(() => el.classList.remove('on'), 2200)
  }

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

if (typeof document !== 'undefined' && document.getElementById('codex-canvas')) {
  const app = new SilverCodex(document.getElementById('codex-canvas'), document.getElementById('stage-frame'))
  window.__codexApp = app
  try {
    await app.init()
  } catch (err) {
    console.error('Codex init failed:', err)
    const el = $('stage-loading')
    if (el) { el.hidden = false; el.innerHTML = `<p style="color:#ff9aa8">图鉴加载失败：${err?.message || err}</p>` }
  }
}
