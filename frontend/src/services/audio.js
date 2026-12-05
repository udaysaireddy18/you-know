/**
 * Tiny procedural audio engine — no external audio assets required.
 * Everything is synthesized with WebAudio after the first user gesture,
 * which satisfies browser autoplay policies.
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.muted = false;
    this.musicOn = false;
    this.volume = 0.7;
  }

  ensure() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  /** Mobile browsers suspend the context when the tab is backgrounded. */
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  tone({ freq = 440, type = 'sine', dur = 0.12, gain = 0.08, slide = 0, delay = 0, dest }) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(dest || this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.08, gain = 0.05, delay = 0, highpass = 700 }) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'click':
        this.tone({ freq: 660, type: 'triangle', dur: 0.06, gain: 0.045, slide: 880 });
        break;
      case 'hover':
        this.tone({ freq: 1200, type: 'sine', dur: 0.04, gain: 0.015 });
        break;
      case 'deal':
        this.noise({ dur: 0.055, gain: 0.04, highpass: 1600 });
        this.tone({ freq: 520, type: 'triangle', dur: 0.05, gain: 0.025, slide: 700 });
        break;
      case 'draw':
        this.noise({ dur: 0.11, gain: 0.045, highpass: 1000 });
        this.tone({ freq: 380, type: 'sine', dur: 0.12, gain: 0.04, slide: 520 });
        break;
      case 'play':
        this.noise({ dur: 0.04, gain: 0.035, highpass: 900 });
        this.tone({ freq: 560, type: 'triangle', dur: 0.16, gain: 0.06, slide: 840 });
        break;
      case 'special':
        this.tone({ freq: 220, type: 'sawtooth', dur: 0.24, gain: 0.06, slide: 880 });
        this.tone({ freq: 330, type: 'sine', dur: 0.3, gain: 0.05, slide: 990, delay: 0.04 });
        break;
      case 'attack':
        this.tone({ freq: 160, type: 'sawtooth', dur: 0.3, gain: 0.09, slide: 60 });
        this.noise({ dur: 0.22, gain: 0.06, highpass: 500 });
        break;
      case 'uno':
        this.tone({ freq: 523, type: 'square', dur: 0.12, gain: 0.05 });
        this.tone({ freq: 659, type: 'square', dur: 0.12, gain: 0.05, delay: 0.1 });
        this.tone({ freq: 1046, type: 'square', dur: 0.24, gain: 0.05, delay: 0.2 });
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.34, gain: 0.09, delay: i * 0.12 }));
        [130, 196].forEach((f) => this.tone({ freq: f, type: 'sine', dur: 1.2, gain: 0.05 }));
        break;
      case 'lose':
        [392, 349, 294, 233].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.3, gain: 0.07, delay: i * 0.16 }));
        break;
      case 'error':
        this.tone({ freq: 180, type: 'square', dur: 0.12, gain: 0.045, slide: 120 });
        break;
      case 'notify':
        this.tone({ freq: 880, type: 'sine', dur: 0.1, gain: 0.05 });
        this.tone({ freq: 1320, type: 'sine', dur: 0.14, gain: 0.04, delay: 0.08 });
        break;
      case 'turn':
        this.tone({ freq: 523, type: 'triangle', dur: 0.1, gain: 0.045 });
        this.tone({ freq: 784, type: 'triangle', dur: 0.18, gain: 0.045, delay: 0.09 });
        break;
      case 'tick':
        this.tone({ freq: 1180, type: 'square', dur: 0.035, gain: 0.025 });
        break;
      case 'reject':
        this.tone({ freq: 200, type: 'triangle', dur: 0.08, gain: 0.035, slide: 150 });
        break;
      default:
        break;
    }
  }

  startMusic() {
    if (!this.ensure()) return;
    this.musicOn = true;
    this.musicGain.gain.setTargetAtTime(0.14, this.ctx.currentTime, 1.2);
    if (this.musicTimer) return;

    const progression = [
      [110, 164.81, 220], [98, 146.83, 196], [87.31, 130.81, 174.61], [98, 146.83, 220],
    ];
    const tick = () => {
      if (!this.musicOn || this.muted) return;
      const notes = progression[this.musicStep % progression.length];
      notes.forEach((freq, i) => {
        this.tone({ freq, type: 'sine', dur: 3.6, gain: 0.035, delay: i * 0.06, dest: this.musicGain });
        this.tone({ freq: freq * 2, type: 'triangle', dur: 2.4, gain: 0.008, delay: 0.4 + i * 0.12, dest: this.musicGain });
      });
      this.musicStep += 1;
    };
    tick();
    this.musicTimer = setInterval(tick, 3600);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}

export const audio = new AudioEngine();
