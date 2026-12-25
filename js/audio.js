// Tiny procedural chiptune + SFX engine. No samples, no network.
const NOTE_IDX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function nf(name) {
  if (!name) return 0;
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  if (!m) return 440;
  const midi = 12 * (parseInt(m[2], 10) + 1) + NOTE_IDX[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const TRACKS = {
  title: {
    bpm: 128,
    lead: ['E5', null, 'G5', 'A5', 'B5', null, 'A5', 'G5', 'E5', null, 'D5', 'E5', 'G5', null, 'E5', null, 'A5', null, 'B5', 'C6', 'D6', null, 'B5', 'G5', 'A5', null, 'G5', 'E5', 'D5', null, 'E5', null],
    bass: ['C3', null, 'C3', null, 'G2', null, 'G2', null, 'A2', null, 'A2', null, 'E2', null, 'E2', 'G2', 'F2', null, 'F2', null, 'C3', null, 'C3', null, 'G2', null, 'G2', null, 'D3', null, 'G2', 'B2'],
    chords: [['C4', 'E4', 'G4'], ['C4', 'E4', 'G4'], ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'], ['G3', 'B3', 'D4'], ['G3', 'B3', 'D4']],
    kick: [0, 8, 16, 24], snare: [4, 12, 20, 28], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
  battle: {
    bpm: 154,
    lead: ['A4', null, 'E5', 'A5', 'G5', 'E5', 'D5', 'E5', 'A4', null, 'E5', 'A5', 'B5', 'C6', 'B5', 'G5', 'F5', null, 'C5', 'F5', 'A5', 'G5', 'F5', 'E5', 'G5', null, 'D5', 'G5', 'B5', 'A5', 'G5', 'E5'],
    bass: ['A2', null, 'A2', 'A2', 'E2', null, 'E2', null, 'A2', null, 'A2', 'A2', 'C3', null, 'C3', null, 'F2', null, 'F2', 'F2', 'C3', null, 'C3', null, 'G2', null, 'G2', 'G2', 'D3', null, 'E3', 'E3'],
    chords: [['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'], ['G3', 'B3', 'D4'], ['G3', 'B3', 'D4']],
    kick: [0, 6, 8, 16, 22, 24], snare: [4, 12, 20, 28], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
  castle: {
    bpm: 144,
    lead: ['D4', null, 'A4', 'D5', 'C5', 'A4', 'G4', 'A4', 'D4', null, 'F4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4', null, 'G4', 'C5', 'B4', 'G4', 'F4', 'G4', 'A4', null, 'E4', 'A4', 'C5', 'B4', 'A4', 'E4'],
    bass: ['D2', null, 'D2', 'D2', 'A2', null, 'A2', null, 'D2', null, 'D2', 'D2', 'F2', null, 'F2', null, 'C3', null, 'C3', 'C3', 'G2', null, 'G2', null, 'A2', null, 'A2', 'A2', 'E2', null, 'E2', 'A2'],
    chords: [['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'], ['G3', 'B3', 'D4'], ['A3', 'C#4', 'E4']],
    kick: [0, 8, 12, 16, 24, 28], snare: [4, 12, 20, 28], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
  sky: {
    bpm: 138,
    lead: ['G5', 'E5', 'C5', 'E5', 'G5', null, 'A5', 'G5', 'E5', null, 'D5', 'E5', 'C5', null, null, null, 'A5', 'G5', 'E5', 'G5', 'A5', null, 'B5', 'A5', 'G5', null, 'E5', 'D5', 'C5', null, 'G5', null],
    bass: ['C3', null, 'G3', null, 'C3', null, 'G3', null, 'A2', null, 'E3', null, 'A2', null, 'E3', null, 'F2', null, 'C3', null, 'F2', null, 'C3', null, 'G2', null, 'D3', null, 'G2', null, 'G3', null],
    chords: [['C4', 'E4', 'G4'], ['C4', 'E4', 'G4'], ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'], ['G3', 'B3', 'D4'], ['G3', 'B3', 'D4']],
    kick: [0, 8, 16, 24], snare: [4, 12, 20, 28], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    try { this.enabled = localStorage.getItem('smash3d_sound') !== 'off'; } catch { /* ignore */ }
    this.master = null; this.musicGain = null; this.sfxGain = null;
    this.trackName = null; this.track = null; this.step = 0; this.nextTime = 0; this.timer = null;
    this.noiseBuf = null; this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 0.9 : 0;
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.55; this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.9; this.sfxGain.connect(this.master);
      // shared noise buffer
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.timer = setInterval(() => this._schedule(), 28);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.ctx.state === 'running') this._schedule();
    } catch { this.ctx = null; }
    return this.ctx;
  }

  setEnabled(v) {
    this.enabled = !!v;
    try { localStorage.setItem('smash3d_sound', this.enabled ? 'on' : 'off'); } catch { /* ignore */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? 0.9 : 0, this.ctx.currentTime, 0.03);
  }
  toggle() { this.setEnabled(!this.enabled); if (this.enabled) { this.ensure(); this.ui(); } return this.enabled; }

  setMusic(name) {
    if (this.trackName === name) return;
    this.trackName = name;
    this.track = name && TRACKS[name] ? TRACKS[name] : null;
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.06;
  }
  duck(on) {
    if (!this.ctx) return;
    this.musicGain.gain.setTargetAtTime(on ? 0.18 : 0.55, this.ctx.currentTime, 0.08);
  }

  _schedule() {
    if (!this.ctx || !this.track || this.ctx.state !== 'running') return;
    const tr = this.track;
    const stepDur = 60 / tr.bpm / 4;
    if (this.nextTime < this.ctx.currentTime - 0.25) this.nextTime = this.ctx.currentTime + 0.05;
    let guard = 0;
    while (this.nextTime < this.ctx.currentTime + 0.14 && guard++ < 8) {
      this._playStep(tr, this.step, this.nextTime, stepDur);
      this.step = (this.step + 1) % 32;
      this.nextTime += stepDur;
    }
  }

  _playStep(tr, step, when, sd) {
    const lead = tr.lead[step];
    if (lead) this._inst('square', nf(lead), when, sd * 1.75, 0.042, 2500, 'music');
    const bass = tr.bass[step];
    if (bass) this._inst('triangle', nf(bass), when, sd * 1.7, 0.12, 700, 'music');
    const ch = tr.chords[Math.floor(step / 4) % tr.chords.length];
    if (ch && step % 2 === 0) {
      const idx = (Math.floor(step / 2) % 3);
      this._inst('triangle', nf(ch[idx]) * 2, when, sd * 1.2, 0.022, 1800, 'music');
    }
    if (tr.hat.includes(step)) this._noise(0.035, 0.028, 6500, 1.4, 'highpass', when, 'music');
    if (tr.kick.includes(step)) this._kick(when, 0.16, 'music');
    if (tr.snare.includes(step)) this._noise(0.11, 0.075, 1700, 0.8, 'bandpass', when, 'music');
  }

  // low-level voices
  _inst(type, freq, when, dur, vol, cutoff, bus = 'sfx', freqEnd = null, attack = 0.008) {
    const c = this.ctx; if (!c) return;
    const t = Math.max(when, c.currentTime);
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
    node.connect(g); g.connect(bus === 'music' ? this.musicGain : this.sfxGain);
    o.start(t); o.stop(t + dur + 0.03);
  }
  _noise(dur, vol, freq, q, type = 'lowpass', when = 0, bus = 'sfx', freqEnd = null, attack = 0.004) {
    const c = this.ctx; if (!c || !this.noiseBuf) return;
    const t = Math.max(when || c.currentTime, c.currentTime);
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 0.8;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus === 'music' ? this.musicGain : this.sfxGain);
    src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.03);
  }
  _kick(when, vol = 0.3, bus = 'sfx') {
    const c = this.ctx; if (!c) return;
    const t = Math.max(when, c.currentTime);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(bus === 'music' ? this.musicGain : this.sfxGain); o.start(t); o.stop(t + 0.22);
  }
  _seq(notes, type, vol, cutoff, spacing, when = 0) {
    const c = this.ctx; if (!c) return;
    const base = Math.max(when || (c.currentTime + 0.01), c.currentTime + 0.01);
    notes.forEach((n, i) => { if (n) this._inst(type, nf(n), base + i * spacing, spacing * 1.7, vol, cutoff); });
  }

  // ---- public sound effects ----
  ui() { if (!this.ctx) return; this._inst('triangle', 740, this.ctx.currentTime, 0.07, 0.12, 3200, 'sfx', 980); }
  uiBack() { if (!this.ctx) return; this._inst('triangle', 520, this.ctx.currentTime, 0.09, 0.11, 2400, 'sfx', 330); }
  select() { if (!this.ctx) return; const t = this.ctx.currentTime; this._inst('triangle', 660, t, 0.08, 0.11, 3200); this._inst('triangle', 990, t + 0.055, 0.11, 0.1, 3600); }
  jump() { if (!this.ctx) return; this._inst('triangle', 260, this.ctx.currentTime, 0.16, 0.14, 2600, 'sfx', 680); }
  doubleJump() { if (!this.ctx) return; this._inst('sine', 520, this.ctx.currentTime, 0.17, 0.14, 3600, 'sfx', 1120); this._noise(0.1, 0.045, 2600, 1, 'bandpass', this.ctx.currentTime, 'sfx', 5200); }
  land() { if (!this.ctx) return; this._noise(0.08, 0.07, 280, 0.7, 'lowpass', this.ctx.currentTime); }
  swing(kind = 'jab') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(kind === 'smash' ? 0.22 : 0.11, kind === 'smash' ? 0.12 : 0.075, kind === 'smash' ? 1500 : 1100, 1.2, 'bandpass', t, 'sfx', 420);
    this._inst('sawtooth', kind === 'smash' ? 190 : 250, t, kind === 'smash' ? 0.22 : 0.12, 0.045, 900, 'sfx', 70);
  }
  hit(power = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, p = Math.min(1, Math.max(0, power));
    this._kick(t, 0.18 + p * 0.26, 'sfx');
    this._noise(0.07 + p * 0.16, 0.16 + p * 0.16, 1400 - p * 800, 0.8, 'lowpass', t, 'sfx', 300);
    this._inst('square', 220 - p * 70, t, 0.07 + p * 0.08, 0.07 + p * 0.04, 1300, 'sfx', 55);
    if (p > 0.65) this._inst('triangle', 980, t + 0.01, 0.15, 0.07, 4200, 'sfx', 380);
  }
  ko() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._kick(t, 0.55); this._kick(t + 0.09, 0.35);
    this._noise(0.65, 0.34, 1100, 0.6, 'lowpass', t, 'sfx', 120);
    this._inst('sawtooth', 520, t, 0.6, 0.14, 2000, 'sfx', 45);
    [660, 880, 1320].forEach((f, i) => this._inst('triangle', f, t + 0.05 + i * 0.07, 0.24, 0.12, 4200, 'sfx', f * 1.25));
  }
  shield() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._inst('triangle', 900, t, 0.13, 0.13, 3600, 'sfx', 620);
    this._noise(0.08, 0.09, 2800, 2.5, 'bandpass', t);
  }
  shieldBreak() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(0.3, 0.25, 4200, 1.5, 'highpass', t, 'sfx', 900);
    this._inst('square', 640, t, 0.32, 0.11, 2400, 'sfx', 90);
  }
  dodge() { if (!this.ctx) return; this._noise(0.15, 0.1, 500, 1.2, 'bandpass', this.ctx.currentTime, 'sfx', 2200); }
  special(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    switch (kind) {
      case 'fireball': this._noise(0.25, 0.13, 700, 1.4, 'bandpass', t, 'sfx', 2500); this._inst('sawtooth', 320, t, 0.22, 0.09, 1600, 'sfx', 130); break;
      case 'missile': this._noise(0.5, 0.19, 500, 0.9, 'bandpass', t, 'sfx', 3200); this._inst('sawtooth', 120, t, 0.5, 0.14, 1400, 'sfx', 760); break;
      case 'hearts': [880, 1100, 1320].forEach((f, i) => this._inst('sine', f, t + i * 0.045, 0.22, 0.09, 4200, 'sfx', f * 1.15)); break;
      case 'egg': this._inst('triangle', 360, t, 0.2, 0.12, 2200, 'sfx', 840); this._noise(0.2, 0.07, 1500, 1.2, 'bandpass', t, 'sfx', 3800); break;
      case 'spore': this._kick(t, 0.28); this._noise(0.38, 0.18, 600, 1, 'bandpass', t, 'sfx', 4200); [700, 940, 1250, 1560].forEach((f, i) => this._inst('triangle', f, t + 0.04 + i * 0.04, 0.17, 0.06, 3800, 'sfx', f * 1.1)); break;
      case 'fire': this._noise(0.8, 0.24, 520, 0.7, 'lowpass', t, 'sfx', 1400); this._inst('sawtooth', 96, t, 0.75, 0.13, 700, 'sfx', 58); break;
      default: this._inst('triangle', 500, t, 0.15, 0.1, 3000, 'sfx', 800);
    }
  }
  chargeTick(c = 0) { if (!this.ctx) return; this._inst('triangle', 460 + c * 620, this.ctx.currentTime, 0.05, 0.07, 4200); }
  chargeReady() { if (!this.ctx) return; const t = this.ctx.currentTime; this._inst('triangle', 990, t, 0.12, 0.1, 4200); this._inst('triangle', 1320, t + 0.05, 0.16, 0.1, 4200); }
  countdown(n) { if (!this.ctx) return; const f = n <= 1 ? 660 : n === 2 ? 580 : 510; this._inst('square', f, this.ctx.currentTime, 0.16, 0.11, 2600); this._kick(this.ctx.currentTime, 0.2); }
  go() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._inst('square', f, t + i * 0.02, 0.5, 0.082, 3600));
    this._noise(0.4, 0.15, 3500, 0.8, 'highpass', t);
    this._kick(t, 0.35);
  }
  respawn() { if (!this.ctx) return; [523, 784, 1046].forEach((f, i) => this._inst('sine', f, this.ctx.currentTime + i * 0.07, 0.25, 0.1, 4200, 'sfx', f * 1.2)); }
  win() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const seq = [[523, 0], [659, 0.13], [784, 0.26], [1046, 0.39], [1318, 0.52], [1568, 0.68]];
    seq.forEach(([f, d]) => { this._inst('square', f, t + d, 0.36, 0.085, 3600); this._inst('triangle', f / 2, t + d, 0.38, 0.08, 2000); });
    [523, 659, 784, 1046].forEach(f => this._inst('triangle', f, t + 0.84, 1.1, 0.07, 2800, 'sfx', null, 0.02));
    this._noise(0.25, 0.12, 5200, 0.8, 'highpass', t + 0.84);
  }
  lose() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [[392, 0], [349, 0.2], [311, 0.4], [261, 0.6]].forEach(([f, d]) => this._inst('triangle', f, t + d, 0.42, 0.1, 1800));
  }
  clickChargeReady() {}
}

export const audio = new AudioEngine();
