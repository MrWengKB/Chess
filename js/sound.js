// js/sound.js — Synthesized Web Audio API Chess Sound Effects

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _woodenThud(freq = 165, duration = 0.085, gainPeak = 0.24, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  _tone(freq, duration = 0.16, type = 'sine', gainPeak = 0.14, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playMove() {
    this._woodenThud(170, 0.08, 0.22);
  }

  playCapture() {
    this._woodenThud(240, 0.06, 0.26, 0);
    this._woodenThud(135, 0.09, 0.22, 0.032);
  }

  playCastle() {
    this._woodenThud(175, 0.075, 0.20, 0);
    this._woodenThud(145, 0.085, 0.20, 0.095);
  }

  playCheck() {
    this._woodenThud(190, 0.07, 0.18, 0);
    this._tone(660, 0.18, 'sine', 0.12, 0.02);
  }

  playPromote() {
    this._tone(523.25, 0.14, 'triangle', 0.14, 0);
    this._tone(659.25, 0.16, 'triangle', 0.14, 0.08);
    this._tone(783.99, 0.22, 'triangle', 0.14, 0.16);
  }

  playGameOver() {
    this._tone(392, 0.26, 'sine', 0.13, 0);
    this._tone(493.88, 0.28, 'sine', 0.13, 0.12);
    this._tone(587.33, 0.42, 'sine', 0.14, 0.24);
  }

  playBlunder() {
    this._tone(310, 0.15, 'triangle', 0.12, 0);
    this._tone(245, 0.22, 'triangle', 0.12, 0.11);
  }
}

export const sound = new SoundEngine();
