// Lightweight WebAudio synth for combat feedback (no external audio assets needed).
export class SoundFX {
  constructor() {
    this.ctx = null
    this.muted = false
    this.master = null
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return true
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return false
    try {
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.22
      this.master.connect(this.ctx.destination)
      return true
    } catch { return false }
  }
  _tone(freq, endFreq, dur, type = 'sine', vol = 0.5, delay = 0) {
    if (this.muted || !this.ensure()) return
    const t = this.ctx.currentTime + delay
    const o = this.ctx.createOscillator(), g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(this.master)
    o.start(t); o.stop(t + dur + 0.02)
  }
  _noise(dur, freq = 1800, q = 1.2, vol = 0.5, delay = 0) {
    if (this.muted || !this.ensure()) return
    const t = this.ctx.currentTime + delay
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur))
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = this.ctx.createBufferSource(); src.buffer = buf
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f); f.connect(g); g.connect(this.master)
    src.start(t)
  }
  ui() { this._tone(880, 1320, 0.07, 'triangle', 0.22) }
  slash(c = 0) { this._noise(0.16, 2400 - c * 320, 1.6, 0.55); this._tone(520 + c * 80, 180, 0.12, 'triangle', 0.2) }
  heavy() { this._noise(0.32, 700, 1.0, 0.8); this._tone(180, 55, 0.32, 'sawtooth', 0.35) }
  hit(strong = false) { this._noise(0.11, strong ? 900 : 1400, 1.2, strong ? 0.8 : 0.5); this._tone(strong ? 160 : 230, 70, 0.12, 'square', 0.22) }
  dodge() { this._noise(0.18, 1100, 0.8, 0.32) }
  parry(gold = false) {
    if (gold) {
      this._tone(1320, 1320, 0.6, 'sine', 0.5)
      this._tone(1980, 1980, 0.5, 'triangle', 0.35, 0.03)
      this._tone(2640, 2640, 0.7, 'sine', 0.25, 0.06)
    } else {
      this._tone(980, 620, 0.18, 'triangle', 0.3)
    }
  }
  skill(idx = 0) {
    const roots = [523, 587, 440, 659, 494]
    const r = roots[idx] || 523
    this._tone(r, r * 1.5, 0.5, 'sine', 0.42)
    this._tone(r * 1.25, r * 2, 0.7, 'triangle', 0.28, 0.08)
    this._noise(0.5, 3200, 2.5, 0.25, 0.15)
  }
  hurt() { this._tone(220, 95, 0.22, 'sawtooth', 0.3); this._noise(0.14, 500, 1, 0.4) }
  lamp() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, f, 0.8, 'sine', 0.32, i * 0.09)) }
  wave() { this._tone(330, 660, 0.5, 'triangle', 0.32); this._tone(495, 990, 0.6, 'sine', 0.24, 0.12) }
  win() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this._tone(f, f, 0.9, 'triangle', 0.32, i * 0.12)) }
  lose() { [440, 392, 330, 262].forEach((f, i) => this._tone(f, f * 0.96, 0.55, 'sine', 0.3, i * 0.18)) }
}
