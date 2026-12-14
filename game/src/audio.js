// audio.js — synthesized WebAudio sound: no audio files, no network.
// Short oscillator and noise voices for selection, movement, steel, bows,
// ember magic, mending, phase banners and the victory/defeat stings.
// The context is created lazily on the first user gesture, as browsers ask.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { gain = 0.1, delay = 0, lowpass = 2400 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t0);
  }

  select() { this.tone(660, 0.07, { type: 'triangle', gain: 0.06 }); }
  step() { this.noise(0.05, { gain: 0.03, lowpass: 700 }); }
  sword() { this.noise(0.14, { gain: 0.12, lowpass: 5200 }); this.tone(190, 0.12, { type: 'square', gain: 0.05, slide: -90 }); }
  bow() { this.noise(0.1, { gain: 0.07, lowpass: 3400 }); this.tone(880, 0.12, { type: 'sine', gain: 0.04, slide: -420 }); }
  magic() { this.tone(320, 0.28, { type: 'sawtooth', gain: 0.05, slide: 520 }); this.noise(0.24, { gain: 0.06, lowpass: 1800 }); }
  mend() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, { type: 'sine', gain: 0.07, delay: i * 0.08 })); }
  miss() { this.noise(0.09, { gain: 0.05, lowpass: 4200 }); }
  hurt() { this.tone(140, 0.16, { type: 'square', gain: 0.07, slide: -60 }); }
  death() { this.tone(220, 0.4, { type: 'triangle', gain: 0.1, slide: -160 }); this.noise(0.3, { gain: 0.06, lowpass: 600 }); }
  banner(enemy) {
    const base = enemy ? 196 : 262;
    this.tone(base, 0.18, { type: 'triangle', gain: 0.09 });
    this.tone(base * 1.5, 0.24, { type: 'triangle', gain: 0.09, delay: 0.12 });
  }
  victory() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.34, { type: 'triangle', gain: 0.1, delay: i * 0.14 })); }
  defeat() { [330, 262, 196, 147].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', gain: 0.1, delay: i * 0.17 })); }
}
