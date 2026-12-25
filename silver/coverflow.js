// Classic 3D Cover Flow character select — polished celestial edition.
// Motion: fixed-timestep damped spring (no CSS transform transition), velocity-preserving
//   drag release, rubber-band overscroll, C-infinity tanh lateral spacing.
// Rendering: per-card Canvas2D crop from a 96-angle (12x8) pre-rendered WebP turntable,
//   integer-quantized redraws + baked character-only floor reflection (no text ghosting).
// Styling / feedback: astrolabe parallax & rotation coupled to carousel velocity, specular
//   spotlight, WAAPI light sweep (compositor-only), co-op badge flight into slot, and audio
//   routed through the main game's qe.ui bus via opts.playSound (respects game mute).

const LAST_HERO_KEY = 'dragonfall.lastSelectedHero.v1'
export const CF_HERO_GIRL_ID = [1, 2, 3, 5, 4] // hero index 0..4 -> manifest girl id
export const CF_TURN_FRAMES = 96
export const CF_SHEET_COLS = 12
export const CF_CELL_W = 360
export const CF_CELL_H = 400
export const CF_FOOT_Y = 346 // calibrated character sole line in source cell pixels

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const wrapFrame = f => ((f % CF_TURN_FRAMES) + CF_TURN_FRAMES) % CF_TURN_FRAMES

export function getLastHero() {
  try {
    const n = parseInt(localStorage.getItem(LAST_HERO_KEY) || '', 10)
    return Number.isInteger(n) && n >= 0 && n < 5 ? n : 0
  } catch { return 0 }
}

export function setLastHero(i) {
  try { localStorage.setItem(LAST_HERO_KEY, String(i)) } catch {}
}

export function mountSilverCoverflow(opts) {
  // Singleton cleanup: destroy any previous instance before mounting a fresh one
  if (window.__silverCoverflow && window.__silverCoverflow.destroy) window.__silverCoverflow.destroy()

  const {
    root, M, We, isCoop, initialIndex, initialSlot = 0,
    onSoloSelect, onCoopAssignSlot, onSlotChange, onBio,
    playSound, unlockAudio
  } = opts

  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const count = M.length
  const stage = root.querySelector('.cf-stage')
  const cards = [...stage.querySelectorAll('.cf-card')]
  const dotsWrap = root.querySelector('.cf-dots')
  const dots = [...dotsWrap.querySelectorAll('.cf-dot')]
  const prevBtn = root.querySelector('.cf-arrow.prev')
  const nextBtn = root.querySelector('.cf-arrow.next')
  const counterEl = root.querySelector('.cf-counter')
  const autoBtn = root.querySelector('[data-cf-auto]')
  const slotBtns = [...root.querySelectorAll('[data-cf-slot]')]
  const bioEl = root.querySelector('.bio')
  const actionBtns = [...root.querySelectorAll('.chooseActions button')]
  const enterBtn = root.querySelector('[data-action="enter"]')
  const corridorTrack = stage.querySelector('.cf-corridor-track')
  const haloOuter = stage.querySelector('.cf-astrolabe-outer')
  const haloInner = stage.querySelector('.cf-astrolabe-inner')
  const floorGlow = stage.querySelector('.cf-floor-glow')

  // Per-card cached DOM & sprite resources (never querySelector inside the RAF loop)
  const figWraps = cards.map(c => c.querySelector('.cf-figure'))
  const canvases = cards.map((_, i) => {
    let cv = figWraps[i]?.querySelector('canvas')
    if (!cv && figWraps[i]) {
      cv = document.createElement('canvas')
      cv.className = 'cf-figure-canvas'
      cv.setAttribute('aria-hidden', 'true')
      figWraps[i].textContent = ''
      figWraps[i].appendChild(cv)
    }
    return cv
  })
  const ctxs = canvases.map(cv => cv?.getContext('2d') || null)
  const dimEls = cards.map(c => c.querySelector('.cf-dim'))
  const hintEls = cards.map(c => c.querySelector('.cf-action-hint'))
  const focusStatusEl = root.querySelector('.cf-focus-status')
  const spotEls = cards.map(c => c.querySelector('.cf-spot'))
  const sheenEls = cards.map(c => {
    let el = c.querySelector('.cf-sheen')
    if (!el) {
      el = document.createElement('div')
      el.className = 'cf-sheen'
      el.setAttribute('aria-hidden', 'true')
      c.appendChild(el)
    }
    return el
  })

  // Sprite sheets loaded once; drawImage reads sub-rectangles on demand
  const images = cards.map((_, i) => {
    const img = new Image()
    img.decoding = 'async'
    img.src = `./art/silver-turntables/g${CF_HERO_GIRL_ID[i] || 1}.webp`
    img.onload = () => { canvasDirty[i] = true }
    return img
  })
  const canvasDirty = cards.map(() => true)
  const appliedFrames = cards.map(() => -1)
  const canvasCssW = cards.map(() => 0)
  const canvasCssH = cards.map(() => 0)

  // Carousel physics state
  const clampIndex = i => Math.max(0, Math.min(count - 1, i))
  let pos = clampIndex(initialIndex)
  let vel = 0
  let targetPos = pos
  let pointerDown = false
  let drag = null
  let lastPointerDownAt = 0
  let destroyed = false
  let rafId = 0
  let lastT = performance.now()
  let physAcc = 0
  let autoRotate = !reducedMotion
  let spinRate = autoRotate ? 1 : 0 // smoothed turntable rate multiplier
  let slot = initialSlot
  let actionBtnFocus = false
  let focusZone = 'carousel' // 'carousel' | 'action' | 'topbar' — explicit input intent, never guess stale DOM focus
  let navButton = null
  let usingKeyboardNav = false
  let haloDeg = 0
  let layoutWrites = 0
  let drawCount = 0
  let lastAppliedCenter = -1
  let lastAppliedDrag = null
  let lastTargetAnnounced = pos
  const lastHidden = cards.map(() => null)
  const lastDim = cards.map(() => '')
  const lastTf = cards.map(() => '')
  const lastOp = cards.map(() => '')
  const lastZ = cards.map(() => null)
  const flyingTokens = new Set()
  let bioAnim = null

  // Measured once per resize (never read layout in RAF/pointermove hot paths)
  let cardW = 288, cardH = 408, stageWidth = 1200, step1 = 226, step2 = 164, scaleFactor = 1

  const focusIndex = () => (drag && drag.moved ? Math.round(pos) : targetPos)
  const isSettled = () => !drag && Math.abs(pos - targetPos) < 0.0012 && Math.abs(vel) < 0.012

  function measure() {
    const vw = window.innerWidth || 1440
    const vh = window.innerHeight || 900
    const stageH = stage.clientHeight || Math.max(330, Math.min(480, vh * 0.51))
    const maxByHeight = (stageH * 0.9) / 1.42
    cardW = Math.round(Math.max(192, Math.min(308, vw * 0.215, maxByHeight)))
    cardH = Math.round(cardW * 1.42)
    stageWidth = stage.clientWidth || vw
    stage.style.setProperty('--cf-w', cardW + 'px')
    stage.style.setProperty('--cf-h', cardH + 'px')
    scaleFactor = clamp(stageWidth / 1280, 0.62, 1.08)
    step1 = cardW * 0.79 * scaleFactor
    step2 = cardW * 0.57 * scaleFactor

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    for (let i = 0; i < cards.length; i++) {
      const fw = figWraps[i]
      if (!fw || !canvases[i]) continue
      const w = fw.clientWidth, h = fw.clientHeight
      if (w > 0 && h > 0) {
        canvasCssW[i] = w; canvasCssH[i] = h
        const pw = Math.round(w * dpr), ph = Math.round(h * dpr)
        if (canvases[i].width !== pw || canvases[i].height !== ph) {
          canvases[i].width = pw
          canvases[i].height = ph
          canvases[i]._shadowGrad = null
        }
        canvasDirty[i] = true
        appliedFrames[i] = -1
      }
    }
  }

  // Smooth odd C-infinity lateral mapping: derivative step1 at center -> step2 outward
  function lateralX(d) {
    return step2 * d + (step1 - step2) * Math.tanh(d)
  }

  function layout() {
    layoutWrites++
    const activeInt = focusIndex()
    const centerChanged = activeInt !== lastAppliedCenter
    const dragStateChanged = (!!drag && !!drag.moved) !== lastAppliedDrag
    lastAppliedDrag = (!!drag && !!drag.moved)
    stage.classList.toggle('dragging', !!(drag && drag.moved))

    for (let i = 0; i < cards.length; i++) {
      const d = i - pos
      const ad = Math.abs(d)
      const tx = lateralX(d)
      const tz = -112 * ad - 12 * ad * ad
      const rotY = clamp(-d * 37, -52, 52)
      const ty = Math.min(14, ad * ad * 3.2)
      const sc = Math.pow(0.93, ad)
      const op = ad <= 2 ? 1 : Math.max(0, 1 - (ad - 2) / 0.75)
      const hiddenCard = ad > 2.78
      const z = Math.round(300 - ad * 20)

      if (z !== lastZ[i]) { cards[i].style.zIndex = String(z); lastZ[i] = z }
      const tf = `translate(-50%, -50%) translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) rotateY(${rotY.toFixed(2)}deg) scale(${sc.toFixed(4)})`
      if (tf !== lastTf[i]) { cards[i].style.transform = tf; lastTf[i] = tf }
      const opStr = op.toFixed(3)
      if (opStr !== lastOp[i]) { cards[i].style.opacity = opStr; lastOp[i] = opStr }

      if (hiddenCard !== lastHidden[i]) {
        cards[i].style.visibility = hiddenCard ? 'hidden' : 'visible'
        cards[i].style.pointerEvents = hiddenCard ? 'none' : ''
        cards[i].setAttribute('aria-hidden', hiddenCard ? 'true' : 'false')
        lastHidden[i] = hiddenCard
      }

      const dimVal = Math.min(0.66, Math.pow(ad, 1.12) * 0.28).toFixed(3)
      if (dimVal !== lastDim[i]) { if (dimEls[i]) dimEls[i].style.opacity = dimVal; lastDim[i] = dimVal }

      if (centerChanged || dragStateChanged) {
        const isFocus = i === activeInt
        cards[i].classList.toggle('cf-center', isFocus)
        cards[i].setAttribute('aria-pressed', isFocus ? 'true' : 'false')
        cards[i].tabIndex = isFocus && !hiddenCard ? 0 : -1
        if (hintEls[i]) hintEls[i].textContent = isFocus ? (isCoop ? `分配至 ${slot + 1}P` : '点击出战') : '移至中央'
      }
    }
    updateFocusStatus()

    if (corridorTrack) {
      const shift = (-pos * 46).toFixed(2)
      if (corridorTrack._shift !== shift) {
        corridorTrack.style.transform = `translate3d(${shift}px, 0, 0)`
        corridorTrack._shift = shift
      }
    }

    if (centerChanged) {
      lastAppliedCenter = activeInt
      prevBtn.classList.toggle('disabled', targetPos <= 0 && (!drag || pos <= 0.001))
      nextBtn.classList.toggle('disabled', targetPos >= count - 1 && (!drag || pos >= count - 1 - 0.001))
      if (counterEl) counterEl.textContent = `${String(activeInt + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
      dots.forEach((dEl, i) => {
        dEl.classList.toggle('active', i === activeInt)
        dEl.setAttribute('aria-current', i === activeInt ? 'true' : 'false')
      })
      const heroColor = M[activeInt]?.color || '#e6c680'
      root.style.setProperty('--cf-active', heroColor)
    }
  }

  function drawFigure(i) {
    const img = images[i], ctx = ctxs[i], cv = canvases[i]
    if (!img || !ctx || !cv || !img.complete || !img.naturalWidth) return
    const fi = ((Math.floor(frames[i]) % CF_TURN_FRAMES) + CF_TURN_FRAMES) % CF_TURN_FRAMES
    if (!canvasDirty[i] && appliedFrames[i] === fi) return
    appliedFrames[i] = fi
    canvasDirty[i] = false
    drawCount++

    const cw = cv.width, chCanvas = cv.height
    const ch = cw * (CF_CELL_H / CF_CELL_W) // exact source aspect, never stretched
    const col = fi % CF_SHEET_COLS, row = Math.floor(fi / CF_SHEET_COLS)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, cw, chCanvas)
    // Soft contact shadow directly beneath the boots grounds the character on the ring floor
    const feetYCss = (CF_FOOT_Y / CF_CELL_H) * ch
    ctx.save()
    ctx.translate(cw * 0.5, feetYCss)
    ctx.scale(1, 0.15)
    if (!cv._shadowGrad) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, cw * 0.34)
      g.addColorStop(0, 'rgba(0,0,0,0.64)')
      g.addColorStop(0.55, 'rgba(0,0,0,0.28)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      cv._shadowGrad = g
    }
    ctx.fillStyle = cv._shadowGrad
    ctx.beginPath(); ctx.arc(0, 0, cw * 0.34, 0, Math.PI * 2); ctx.fill()
    ctx.restore()

    ctx.drawImage(img, col * CF_CELL_W, row * CF_CELL_H, CF_CELL_W, CF_CELL_H, 0, 0, cw, ch)

    // Character-only floor reflection clipped strictly below the soles (no caption ghosting)
    const feetY = (CF_FOOT_Y / CF_CELL_H) * ch
    if (chCanvas > feetY + 4) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, feetY, cw, chCanvas - feetY)
      ctx.clip()
      ctx.globalAlpha = 0.34
      ctx.translate(0, feetY)
      ctx.scale(1, -1)
      ctx.drawImage(img, col * CF_CELL_W, row * CF_CELL_H, CF_CELL_W, CF_CELL_H, 0, -feetY, cw, ch)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-out'
      const grad = ctx.createLinearGradient(0, feetY, 0, chCanvas)
      grad.addColorStop(0, 'rgba(0,0,0,0.05)')
      grad.addColorStop(0.3, 'rgba(0,0,0,0.6)')
      grad.addColorStop(1, 'rgba(0,0,0,1)')
      ctx.fillStyle = grad
      ctx.fillRect(0, feetY, cw, chCanvas - feetY)
      ctx.restore()
    }
  }

  // Per-card turntable state (float frames in [0, 96))
  const frames = cards.map((_, i) => {
    const a = Math.round(pos)
    if (i === a) return 92 // flattering front 3/4 angle (same orientation as legacy frame 46)
    if (i < a) return 10 // angled inward symmetrically
    return 86
  })

  function refreshBadges() {
    for (let i = 0; i < cards.length; i++) {
      const selIdx = We.indexOf(i)
      const badge = cards[i].querySelector('.cf-pick-badge')
      if (!badge) continue
      if (isCoop) {
        badge.hidden = selIdx < 0
        badge.classList.add('slot-p')
        badge.classList.toggle('slot-1', selIdx === 0)
        badge.classList.toggle('slot-2', selIdx === 1)
        badge.textContent = selIdx >= 0 ? `${selIdx + 1}P` : ''
      } else {
        badge.hidden = selIdx !== 0
        badge.classList.remove('slot-p')
        badge.innerHTML = '✦'
      }
      cards[i].classList.toggle('picked', selIdx >= 0)
      cards[i].dataset.slot = isCoop && selIdx >= 0 ? String(selIdx + 1) : ''
    }
    slotBtns.forEach(b => {
      const sIdx = Number(b.dataset.cfSlot)
      b.classList.toggle('active', sIdx === slot)
      b.setAttribute('aria-pressed', sIdx === slot ? 'true' : 'false')
      const gi = We[sIdx]
      if (gi !== undefined && M[gi]) {
        b.textContent = `${sIdx + 1}P · ${M[gi].name}`
        b.style.setProperty('--slot-hero', M[gi].color)
      }
    })
    updateFocusStatus()
  }

  function updateFocusStatus() {
    if (!focusStatusEl) return
    const txt = isCoop
      ? `当前分配至 ${slot + 1}P · 点击卡牌或按 Enter`
      : '点击主卡立即出战 · 右键拖动可旋转角色'
    if (focusStatusEl.textContent !== txt) focusStatusEl.textContent = txt
  }

  function notifyBio(i, animate = true) {
    if (onBio) onBio(i)
    if (animate && bioEl && !reducedMotion && bioEl.animate) {
      if (bioAnim) bioAnim.cancel()
      bioAnim = bioEl.animate([
        { opacity: 0.25, transform: 'translate3d(0, 7px, 0)', filter: 'blur(2px)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)', filter: 'blur(0px)' }
      ], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' })
    }
  }

  const sfx = kind => {
    try { playSound && playSound(kind) } catch {}
  }

  function playSheen(i) {
    const el = sheenEls[i]
    if (!el || reducedMotion || !el.animate) return
    el.animate([
      { transform: 'translate3d(0, 0, 0) skewX(-20deg)', opacity: 0 },
      { opacity: 0.85, offset: 0.2 },
      { transform: 'translate3d(300%, 0, 0) skewX(-20deg)', opacity: 0 }
    ], { duration: 620, easing: 'cubic-bezier(.22, .85, .25, 1)' })
  }

  // Animate an emblem flying along an arc from a card into a 1P/2P slot capsule
  function flyBadgeToSlot(heroIdx, targetSlot, sourceCardIdx = focusIndex()) {
    const slotEl = slotBtns[targetSlot]
    if (!slotEl) return
    const srcRect = cards[sourceCardIdx]?.getBoundingClientRect()
    const dstRect = slotEl.getBoundingClientRect()
    if (!srcRect || !srcRect.width) return

    const finish = () => {
      slotEl.animate && slotEl.animate([
        { boxShadow: '0 0 0 0 rgba(244, 214, 145, 0.85)' },
        { boxShadow: '0 0 0 12px rgba(244, 214, 145, 0)' }
      ], { duration: 460, easing: 'ease-out' })
    }
    if (reducedMotion || !slotEl.animate) { finish(); return }

    const startX = srcRect.left + srcRect.width * 0.5
    const startY = srcRect.top + srcRect.height * 0.14
    const endX = dstRect.left + dstRect.width * 0.5
    const endY = dstRect.top + dstRect.height * 0.5
    const dx = endX - startX, dy = endY - startY

    const token = document.createElement('div')
    token.className = `cf-fly-token ${targetSlot === 0 ? 't1' : 't2'}`
    token.textContent = `${targetSlot + 1}P`
    token.style.left = `${startX - 19}px`
    token.style.top = `${startY - 19}px`
    token.style.setProperty('--hero', M[heroIdx]?.color || '#e6c680')
    document.body.appendChild(token)
    flyingTokens.add(token)
    const anim = token.animate([
      { transform: 'translate3d(0, 0, 0) scale(.7)', opacity: 0.2 },
      { transform: `translate3d(${(dx * 0.45).toFixed(1)}px, ${(dy * 0.45 - 74).toFixed(1)}px, 0) scale(1.14)`, opacity: 1, offset: 0.52 },
      { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(.82)`, opacity: 0.95 }
    ], { duration: 540, easing: 'cubic-bezier(.24, .82, .26, 1)' })
    anim.onfinish = () => {
      token.remove()
      flyingTokens.delete(token)
      finish()
    }
  }

  function focusCard(i, { fromDrag = false, silent = false } = {}) {
    i = clampIndex(i)
    const prevTarget = targetPos
    targetPos = i
    focusZone = 'carousel'
    actionBtnFocus = false
    navButton = null

    if (!drag || !drag.moved) {
      // Soft boundary nudge when pressing past an end
      if (prevTarget === i && !fromDrag) {
        if (i === 0) vel = Math.min(vel, -4.0)
        else if (i === count - 1) vel = Math.max(vel, 4.0)
      }
    }

    if (!isCoop) {
      if (onSoloSelect) onSoloSelect(i)
      setLastHero(i)
    }
    refreshBadges()
    if (i !== prevTarget || i !== lastTargetAnnounced) {
      notifyBio(i)
      if (!silent && i !== prevTarget) sfx('hover')
      if (i !== prevTarget) playSheen(i)
      lastTargetAnnounced = i
    }
    layout()
  }

  function assignToSlot(i, targetSlot = slot, sourceIdx = i) {
    i = clampIndex(i)
    if (onCoopAssignSlot) onCoopAssignSlot(targetSlot, i)
    slot = targetSlot
    setLastHero(i)
    refreshBadges()
    notifyBio(i)
    flyBadgeToSlot(i, targetSlot, sourceIdx)
    sfx('assign')
    layout()
  }

  function assignCenter(i = targetPos) {
    if (!isCoop) return
    assignToSlot(i, slot, i)
  }

  function confirmSolo(i = targetPos) {
    i = clampIndex(i)
    setLastHero(i)
    if (We[0] !== i) {
      if (onSoloSelect) onSoloSelect(i)
      notifyBio(i, false)
    }
    playSheen(i)
    enterBtn?.click() // main handler plays its own start sound & transition
  }

  function activateCard(i, wasCenterOnDown = null) {
    const isNew = wasCenterOnDown !== null ? !wasCenterOnDown : (i !== targetPos)
    if (isCoop) {
      if (isNew) {
        focusCard(i)
        assignToSlot(i, slot, i)
      } else {
        assignCenter(i)
      }
    } else if (isNew) {
      focusCard(i)
    } else {
      confirmSolo(i)
    }
  }

  function setSlot(sIdx, announce = true) {
    slot = clamp(sIdx, 0, 1)
    if (onSlotChange) onSlotChange(slot)
    refreshBadges()
    layout()
    const gi = We[slot]
    if (gi !== undefined && gi !== targetPos) focusCard(gi, { silent: !announce })
    else if (announce) { sfx('hover'); notifyBio(We[slot] ?? targetPos) }
  }

  // Programmatic click / keyboard activation on cards
  cards.forEach((card, i) => {
    card.addEventListener('click', e => {
      if (e.detail !== 0) { e.preventDefault(); e.stopPropagation(); return }
      e.preventDefault()
      e.stopPropagation()
      activateCard(i, null)
    })
    card.addEventListener('focus', () => {
      usingKeyboardNav && setCardFocusRing(true)
      // Tab / keyboard focus on side card slides it into center (pointer handled on pointerup)
      if (!destroyed && !usingKeyboardPointerLock() && i !== targetPos) focusCard(i)
    })
  })
  function usingKeyboardPointerLock() {
    return performance.now() - lastPointerDownAt < 450
  }
  function setCardFocusRing(on) {
    stage.classList.toggle('cf-kb-nav', on)
  }

  slotBtns.forEach(b => {
    b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation()
      setSlot(Number(b.dataset.cfSlot))
    })
  })

  prevBtn?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); focusCard(targetPos - 1) })
  nextBtn?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); focusCard(targetPos + 1) })
  dots.forEach((dEl, i) => dEl.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); focusCard(i) }))

  function updateAutoBtn() {
    if (!autoBtn) return
    autoBtn.classList.toggle('active', autoRotate)
    autoBtn.setAttribute('aria-pressed', autoRotate ? 'true' : 'false')
    autoBtn.textContent = autoRotate ? '⟳ 自动旋转：开' : '⟳ 自动旋转：关'
  }
  autoBtn?.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation()
    focusZone = 'topbar'
    autoRotate = !autoRotate
    updateAutoBtn()
    sfx('hover')
  })
  updateAutoBtn()

  // Pointer interactions: left-drag slides, right/shift/spin-handle drag rotates character
  let samples = []
  stage.addEventListener('contextmenu', e => e.preventDefault())
  stage.addEventListener('pointerdown', e => {
    lastPointerDownAt = performance.now()
    try { unlockAudio && unlockAudio() } catch {}
    if (e.target.closest('.cf-arrow, .cf-dots, .cf-topbar')) return
    usingKeyboardNav = false
    setCardFocusRing(false)
    actionBtnFocus = false
    navButton = null

    const downCard = e.target.closest('.cf-card')
    const downIdx = downCard ? cards.indexOf(downCard) : -1
    const centerIdx = targetPos
    const spinHandle = !!e.target.closest('[data-cf-spin]')
    const onCenterFigure = spinHandle || (downIdx === centerIdx && (e.button === 2 || e.shiftKey))
    // Non-left mouse buttons outside rotate/spin affordances do not start a slide gesture
    if (e.pointerType === 'mouse' && e.button !== 0 && !onCenterFigure) return

    drag = {
      mode: onCenterFigure ? 'rotate' : 'slide',
      startX: e.clientX, startY: e.clientY, lastX: e.clientX,
      startPos: pos, moved: false, button: e.button,
      downIdx, downWasCenter: downIdx >= 0 && downIdx === centerIdx,
      pointerId: e.pointerId
    }
    if (drag.mode === 'slide') {
      pointerDown = true
      // Grabbing a moving card stops it immediately under the finger
      targetPos = pos
      vel *= 0.15
      samples = [{ p: pos, t: performance.now() }]
    }
  })

  stage.addEventListener('pointermove', e => {
    if (!drag) return
    const dxTotal = e.clientX - drag.startX
    const dyTotal = e.clientY - drag.startY
    if (!drag.moved && Math.hypot(dxTotal, dyTotal) > 7) {
      drag.moved = true
      try { stage.setPointerCapture?.(e.pointerId) } catch {}
    }
    if (!drag.moved) return

    if (drag.mode === 'rotate') {
      const idx = focusIndex()
      const stepDx = e.clientX - drag.lastX
      drag.lastX = e.clientX
      frames[idx] = wrapFrame(frames[idx] - stepDx * 0.34)
      return
    }

    // Button state belongs to pointerdown (e.button is -1 during pointermove per Pointer Events spec)
    const rawPos = drag.startPos - dxTotal / step1
    // Apple-style rubber band past the ends
    let nextPos = rawPos
    if (rawPos < 0) nextPos = -Math.pow(-rawPos, 0.78) * 0.5
    else if (rawPos > count - 1) nextPos = (count - 1) + Math.pow(rawPos - (count - 1), 0.78) * 0.5
    nextPos = clamp(nextPos, -0.42, count - 1 + 0.42)
    const now = performance.now()
    samples.push({ p: nextPos, t: now })
    while (samples.length > 2 && now - samples[0].t > 90) samples.shift()
    pos = nextPos
    vel = 0
    layout()
  })

  function onChromeNavTarget(e) {
    const t = e.target
    return !!(t && t.closest && t.closest('.cf-arrow, .cf-dots, .cf-topbar'))
  }

  const endDrag = e => {
    if (!drag || (drag.mode === 'slide' && e.pointerId !== undefined && drag.pointerId !== e.pointerId)) return
    const d = drag
    drag = null
    pointerDown = false
    try { stage.releasePointerCapture?.(d.pointerId) } catch {}

    if (d.mode === 'rotate') {
      // A simple tap on the spin pad also gives a tactile quarter-sector nudge (45°)
      if (!d.moved) frames[targetPos] = wrapFrame(frames[targetPos] + 12)
      return
    }
    if (!d.moved) {
      if (d.downIdx >= 0 && !onChromeNavTarget(e)) activateCard(d.downIdx, d.downWasCenter)
      else targetPos = clampIndex(targetPos)
      return
    }

    // Velocity from recent position samples (robust across pointer event rates)
    let vPos = 0
    if (samples.length >= 2) {
      const a = samples[0], b = samples[samples.length - 1]
      const span = (b.t - a.t) / 1000
      if (span > 0.004) vPos = (b.p - a.p) / span
    }
    vel = clamp(vPos, -11, 11)
    const projected = clamp(pos + clamp(vel, -14, 14) * 0.085, 0, count - 1)
    let snap = Math.round(projected)
    // Keep one gesture within a predictable flick range
    const startInt = clampIndex(Math.round(d.startPos))
    snap = clamp(snap, Math.max(0, startInt - 2), Math.min(count - 1, startInt + 2))
    targetPos = snap
    layout()

    if (!isCoop) {
      if (onSoloSelect) onSoloSelect(targetPos)
      setLastHero(targetPos)
    }
    refreshBadges()
    if (targetPos !== lastTargetAnnounced) {
      notifyBio(targetPos)
      sfx('hover')
      playSheen(targetPos)
      lastTargetAnnounced = targetPos
    }
  }
  stage.addEventListener('pointerup', endDrag)
  stage.addEventListener('pointercancel', e => {
    if (drag && drag.moved) { targetPos = clampIndex(Math.round(pos)); vel = 0; layout() }
    endDrag(e)
  })
  const onWindowBlur = () => {
    if (drag) { drag = null; pointerDown = false; targetPos = clampIndex(Math.round(pos)); vel = 0; layout() }
  }
  window.addEventListener('blur', onWindowBlur)

  // Distinguish real pointer movement from browser re-hit-testing when cards slide under a still cursor
  let lastRealPointerMoveAt = 0
  const onRealPointerMove = e => {
    if (e.clientX !== lastPointerX || e.clientY !== lastPointerY) {
      lastPointerX = e.clientX; lastPointerY = e.clientY
      lastRealPointerMoveAt = performance.now()
    }
  }
  let lastPointerX = -1, lastPointerY = -1
  window.addEventListener('pointermove', onRealPointerMove, true)

  // Specular spotlight on the center card (GPU transform on an oversized glow orb)
  const spot = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 }
  cards.forEach((c, i) => {
    c.addEventListener('pointermove', e => {
      if (drag?.moved || i !== focusIndex() || !spotEls[i]) return
      const r = c.getBoundingClientRect()
      spot.tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 54
      spot.ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 70
      spot.ta = 1
    })
    c.addEventListener('pointerleave', () => { spot.ta = 0 })
  })

  // Trackpad-aware wheel gesture recognizer
  let wheelAcc = 0, wheelLast = 0, wheelLastStep = 0
  stage.addEventListener('wheel', e => {
    e.preventDefault()
    try { unlockAudio && unlockAudio() } catch {}
    const now = performance.now()
    let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (e.deltaMode === 1) delta *= 28
    if (now - wheelLast > 220) wheelAcc = 0
    wheelLast = now
    if (wheelAcc !== 0 && Math.sign(wheelAcc) !== Math.sign(delta)) wheelAcc = 0
    wheelAcc += delta
    if (Math.abs(wheelAcc) >= 42 && now - wheelLastStep >= 155) {
      const dir = wheelAcc > 0 ? 1 : -1
      wheelAcc = 0
      wheelLastStep = now
      if (navButton) stepBottomRow(dir)
      else focusCard(targetPos + dir)
    }
  }, { passive: false })

  // Console-style focus model: carousel <-> bottom action row, no 15-button maze
  function setNavButton(btn, playAudio = false) {
    navButton = btn
    actionBtnFocus = !!btn
    focusZone = btn ? 'action' : 'carousel'
    actionBtns.forEach(b => b.classList.toggle('highlight', b === btn))
    if (btn) {
      btn.focus({ preventScroll: true })
      if (playAudio) sfx('hover')
    } else {
      usingKeyboardNav = true
      setCardFocusRing(true)
      const c = cards[targetPos]
      if (c) c.focus({ preventScroll: true })
    }
  }

  function stepBottomRow(dir) {
    const cur = Math.max(0, actionBtns.indexOf(navButton))
    const next = actionBtns[clamp(cur + dir, 0, actionBtns.length - 1)]
    setNavButton(next, next !== navButton)
  }

  function menuNavigate(codeDir) {
    // codeDir: -1 left, +1 right, 'up', 'down'
    usingKeyboardNav = true
    try { unlockAudio && unlockAudio() } catch {}
    if (codeDir === 'up') {
      if (navButton) { setNavButton(null); sfx('hover') }
      return
    }
    if (codeDir === 'down') {
      if (!navButton) setNavButton(enterBtn || actionBtns[actionBtns.length - 1], true)
      return
    }
    if (navButton) { stepBottomRow(codeDir); return }
    setCardFocusRing(true)
    focusCard(targetPos + codeDir)
  }

  function activateFromMenu() {
    try { unlockAudio && unlockAudio() } catch {}
    if (actionBtnFocus && navButton && focusZone === 'action') { navButton.click(); return }
    const activeEl = document.activeElement
    if (focusZone === 'topbar' && activeEl && root.contains(activeEl) &&
      activeEl.tagName === 'BUTTON' && activeEl.closest('.cf-topbar, .cf-dots, .cf-arrow')) {
      activeEl.click()
      return
    }
    // Default: carousel intent (after any card navigation or slot selection)
    if (isCoop) assignCenter(targetPos)
    else confirmSolo(targetPos)
  }

  function onKeyDown(e) {
    if (destroyed || !stage.isConnected || document.body.dataset.mode !== 'choose') return
    const tag = e.target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA') return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const code = e.code

    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) menuNavigate(-1)
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) menuNavigate(1)
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) menuNavigate('up')
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) menuNavigate('down')
    } else if (code === 'Home') {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) { setNavButton(null); focusCard(0) }
    } else if (code === 'End') {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) { setNavButton(null); focusCard(count - 1) }
    } else if (isCoop && (code === 'KeyQ' || code === 'KeyE')) {
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) setSlot(1 - slot)
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      // Never leave Enter/Space to main's stale $t()[Je] index on the choose screen.
      const onTopControl = document.activeElement && root.contains(document.activeElement) &&
        document.activeElement.closest('.cf-topbar, .cf-arrow, .cf-dots')
      if (code === 'Space' && onTopControl && !actionBtnFocus) {
        // Native button activation on focused chrome; main document handler must not fire too
        e.stopPropagation()
        e.preventDefault()
        if (!e.repeat) document.activeElement.click()
        return
      }
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) activateFromMenu()
    }
  }
  window.addEventListener('keydown', onKeyDown, true)

  actionBtns.forEach(b => {
    b.addEventListener('pointerenter', () => {
      navButton = b
      actionBtnFocus = true
      focusZone = 'action'
      actionBtns.forEach(x => x.classList.toggle('highlight', x === b))
    })
    b.addEventListener('focus', () => {
      if (usingKeyboardNav) { navButton = b; actionBtnFocus = true }
    })
  })
  stage.addEventListener('pointerenter', () => {
    actionBtnFocus = false; navButton = null
    actionBtns.forEach(b => b.classList.remove('highlight'))
  })

  // Raw gamepad polling hooked from main RAF in choose mode (dpad + left stick + A/B/X/Y)
  const padState = { lx: 0, ly: 0, nextX: 0, nextY: 0, prevHeld: [] }
  function pollGamepad(pads) {
    if (destroyed || !Array.isArray(pads) || !pads.length) return
    const p = pads[0]
    if (!p) return
    const held = p.held || []
    const pressed = p.pressed || []
    const now = performance.now()
    const ax = p.axes?.[0] || 0, ay = p.axes?.[1] || 0
    const xDir = (held[15] || ax > 0.55 ? 1 : 0) - (held[14] || ax < -0.55 ? 1 : 0)
    const yDir = (held[13] || ay > 0.55 ? 1 : 0) - (held[12] || ay < -0.55 ? 1 : 0)

    const axisStep = (dir, prevDir, nextAtKey) => {
      if (!dir) { padState[nextAtKey] = 0; return prevDir }
      if (dir !== prevDir || now >= padState[nextAtKey]) {
        padState[nextAtKey] = now + (dir !== prevDir ? 380 : 175)
        try { unlockAudio && unlockAudio() } catch {}
        menuNavigate(dir)
      }
      return dir
    }
    const lastX = xDir !== 0 ? (padState.lastXDir || 0) : 0
    padState.lastXDir = axisStep(xDir, lastX, 'nextX')
    const lastY = yDir !== 0 ? (padState.lastYDir || 0) : 0
    padState.lastYDir = yDir ? axisStep(yDir === 1 ? 'down' : 'up', lastY, 'nextY') : 0

    if (pressed[0]) { try { unlockAudio && unlockAudio() } catch {} activateFromMenu() }
    if (pressed[1]) {
      try { unlockAudio && unlockAudio() } catch {}
      if (navButton) setNavButton(null)
      else root.querySelector('[data-action="back"]')?.click()
    }
    if ((pressed[3] || pressed[2]) && isCoop) setSlot(1 - slot)
    else if (pressed[3] && autoBtn) autoBtn.click()
  }

  function onResize() {
    measure()
    layout()
  }
  window.addEventListener('resize', onResize)

  function springStep(dt) {
    // Fixed 240Hz semi-implicit Euler steps -> identical feel at 60 / 120 / 144Hz
    const K = reducedMotion ? 420 : 310
    const C = reducedMotion ? 41 : 31
    physAcc += Math.min(dt, 0.12)
    const h = 1 / 240
    while (physAcc >= h) {
      const acc = -K * (pos - targetPos) - C * vel
      vel += acc * h
      pos += vel * h
      if (pos < -0.36) { pos = -0.36; vel = Math.max(0, vel) }
      if (pos > count - 1 + 0.36) { pos = count - 1 + 0.36; vel = Math.min(0, vel) }
      physAcc -= h
    }
    if (Math.abs(pos - targetPos) < 0.0012 && Math.abs(vel) < 0.012 && !drag) {
      pos = targetPos
      vel = 0
      physAcc = 0
    }
  }

  function tick(now) {
    if (destroyed || !stage.isConnected) { destroy(); return }
    const dt = Math.min(0.12, Math.max(0.001, (now - lastT) / 1000))
    lastT = now

    if (drag && drag.moved && drag.mode === 'slide') {
      // pos follows finger directly; spring resumes on release
    } else if (Math.abs(pos - targetPos) > 0.0001 || Math.abs(vel) > 0.0005 || pos < 0 || pos > count - 1) {
      const before = pos
      springStep(dt)
      if (pos !== before) layout()
    }

    // Turntable angular speed envelope: eases down during slides/drag, ramps up on settle
    const moving = (!isSettled()) || (drag && drag.moved)
    const targetRate = autoRotate && !document.hidden ? (moving ? 0.25 : 1) : 0
    spinRate += (targetRate - spinRate) * (1 - Math.exp(-dt * (targetRate === 0 ? 22 : 9)))
    if (targetRate === 0 && spinRate < 0.008) spinRate = 0

    const cIdx = focusIndex()
    for (let i = 0; i < cards.length; i++) {
      if (i === cIdx) {
        if (spinRate !== 0 && !(drag?.mode === 'rotate' && drag.moved)) {
          frames[i] = wrapFrame(frames[i] + dt * 24 * spinRate)
        }
      } else {
        // Subtle ambient drift on side cards; motion-coupled whip turn during travel
        frames[i] = wrapFrame(frames[i] + dt * (autoRotate ? 0.85 : 0) - (moving ? vel * dt * 0.9 : 0))
      }
      drawFigure(i)
    }

    // Astrolabe halo rotation coupled to carousel velocity (GPU transform on SVG root)
    if (!reducedMotion && !document.hidden && (haloOuter || haloInner)) {
      haloDeg = (haloDeg + dt * (2.4 + Math.abs(vel) * 9)) % 360
      if (haloOuter) haloOuter.style.transform = `translate3d(-50%, -50%, 0) rotate(${haloDeg.toFixed(2)}deg)`
      if (haloInner) haloInner.style.transform = `translate3d(-50%, -50%, 0) rotate(${(-haloDeg * 1.45).toFixed(2)}deg)`
    }

    // Specular spotlight smoothing
    const spotEl = spotEls[cIdx]
    if (spotEl) {
      const dx = spot.tx - spot.x, dy = spot.ty - spot.y, da = spot.ta - spot.a
      if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05 || Math.abs(da) > 0.005) {
        spot.x += dx * (1 - Math.exp(-dt * 12))
        spot.y += dy * (1 - Math.exp(-dt * 12))
        spot.a += da * (1 - Math.exp(-dt * 10))
        spotEl.style.transform = `translate3d(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px, 0)`
        spotEl.style.opacity = spot.a.toFixed(3)
      }
    }
    if (floorGlow) floorGlow.style.opacity = (0.78 + 0.22 * Math.min(1, Math.abs(vel) * 0.2)).toFixed(3)

    rafId = requestAnimationFrame(tick)
  }

  function getState() {
    return {
      pos: +pos.toFixed(3), vel: +vel.toFixed(3), targetPos,
      centerIndex: Math.round(pos), focusIndex: focusIndex(),
      isCoop, slot, We: [...We], autoRotate,
      lastSavedHero: getLastHero(),
      cardsCount: cards.length,
      transforms: cards.map(c => c.style.transform),
      opacities: cards.map(c => +c.style.opacity),
      frame: frames[focusIndex()].toFixed(2),
      settled: isSettled(), layoutWrites, drawCount
    }
  }

  function destroy() {
    if (destroyed) return
    destroyed = true
    cancelAnimationFrame(rafId)
    if (bioAnim) bioAnim.cancel()
    flyingTokens.forEach(t => t.remove())
    flyingTokens.clear()
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('blur', onWindowBlur)
    window.removeEventListener('pointermove', onRealPointerMove, true)
    if (window.__silverCoverflow === api) window.__silverCoverflow = null
  }

  const api = {
    focusCard, goTo: i => focusCard(i), assignCenter, setSlot,
    getState, pollGamepad, stepFromMenu: dir => menuNavigate(dir),
    ignoreHover: () => (focusZone === 'action' && usingKeyboardNav) || (performance.now() - lastRealPointerMoveAt > 90),
    destroy
  }
  window.__silverCoverflow = api

  measure()
  refreshBadges()
  layout()
  for (let i = 0; i < cards.length; i++) drawFigure(i)
  notifyBio(isCoop ? (We[slot] !== undefined ? We[slot] : initialIndex) : We[0], false)
  setCardFocusRing(false)

  // One-time staggered entrance on inner elements only (card transform stays exclusively JS-owned)
  if (!reducedMotion) {
    cards.forEach((c, i) => {
      const delay = Math.abs(i - Math.round(pos)) * 48
      const optsAnim = { duration: 520, delay, easing: 'cubic-bezier(.18, .85, .25, 1)', fill: 'backwards' }
      // Animate the inner canvas only; .cf-figure centering transform stays untouched
      canvases[i]?.animate([
        { opacity: 0, transform: 'translate3d(0, 22px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ], optsAnim)
      c.querySelector('.cf-caption')?.animate([
        { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ], { ...optsAnim, duration: 440 })
    })
  }

  rafId = requestAnimationFrame(tick)
  return api
}
