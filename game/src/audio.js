// audio.js — synthesised WebAudio sounds only: thuds, clanks, rocket roar and
// a little success chime. No audio files, no network.
export function createAudio() {
  return {
    ctx: null,
    enabled: true,
    master: null,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.35;
          this.master.connect(this.ctx.destination);
        } catch {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain); gain.connect(this.master);
      osc.start(); osc.stop(ctx.currentTime + dur);
    },
    noise(dur, vol = 0.4, lowpass = 1200) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = lowpass;
      const gain = ctx.createGain(); gain.gain.value = vol;
      src.connect(filter); filter.connect(gain); gain.connect(this.master);
      src.start();
    },
    /** Impact thud scaled by collision speed. */
    impact(speed) {
      const v = Math.min(1, speed / 900);
      if (v < 0.08) return;
      this.noise(0.12, v * 0.5, 500 + v * 900);
      this.tone(90 + v * 60, 0.12, 'triangle', v * 0.4, 55);
    },
    place() { this.tone(520, 0.07, 'square', 0.18, 660); },
    select() { this.tone(760, 0.05, 'sine', 0.15); },
    delete() { this.tone(300, 0.09, 'square', 0.2, 140); },
    rocket() { this.noise(0.5, 0.35, 900); this.tone(70, 0.45, 'sawtooth', 0.2, 140); },
    success() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.3), i * 90));
    },
    fail() { this.tone(220, 0.3, 'sawtooth', 0.2, 110); },
  };
}
