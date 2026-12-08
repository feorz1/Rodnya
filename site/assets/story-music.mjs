// Adapted from Claude Wrapped 2026 by tipsai under the MIT license.
// License: LICENSE-claude-wrapped.txt.
// Generative soundtrack with Web Audio: no audio files. A minor-key synthwave loop
// (pad, bass, drums, arpeggio) whose energy and harmony follow the story on screen.
// The kick drives a 0..1 pulse that the background shader breathes with.

const PROGRESSIONS = [
  [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 10]], // i7 – VI – III – VII
  [[0, 3, 7, 12], [5, 8, 12, 15], [-2, 2, 5, 9], [3, 7, 10, 14]], // i – iv – VII – III
  [[0, 3, 7, 10], [-5, -2, 2, 5], [-4, 0, 3, 8], [-2, 2, 5, 9]], // i – v – VI – VII
];
const ARP = [0, 2, 1, 3, 2, 1, 3, 0];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createMusic() {
  let ctx = null, out, bus, duck, verb, echo, noiseBuf;
  let timer = null, nextStep = 0, step = 0, lastKick = -1;
  let playing = false;
  const mood = { energy: 0.25, root: 57, prog: 0 }; // A3
  let pending = null; // mood change applied on the next bar

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    comp.connect(out).connect(ctx.destination);

    // Pad + bass go through `duck` so the kick can pump them.
    duck = ctx.createGain();
    duck.connect(comp);
    bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(duck);

    // Reverb: generated impulse (decaying stereo noise).
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 3.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb.buffer = ir;
    const verbGain = ctx.createGain();
    verbGain.gain.value = 0.35;
    verb.connect(verbGain).connect(comp);

    // Dotted-eighth echo for the arp.
    echo = ctx.createDelay(1);
    echo.delayTime.value = (60 / 100) * 0.75;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.4;
    echo.connect(fb).connect(echo);
    echo.connect(echoOut).connect(comp);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  const env = (g, t, a, peak, d, end = 0.0001) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + d);
  };

  function pad(notes, t, dur) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(500 + mood.energy * 1700, t);
    f.frequency.linearRampToValueAtTime(800 + mood.energy * 2400, t + dur * 0.6);
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.8);
    g.gain.setValueAtTime(0.05, t + dur - 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.9);
    f.connect(g);
    g.connect(bus);
    g.connect(verb);
    for (const n of notes) for (const det of [-8, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(n);
      o.detune.value = det;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 1);
    }
  }

  function bass(note, t, len) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = mtof(note);
    const sub = ctx.createOscillator();
    sub.frequency.value = mtof(note - 12);
    const g = ctx.createGain();
    env(g, t, 0.01, 0.22, len);
    o.connect(g); sub.connect(g); g.connect(bus);
    o.start(t); sub.start(t); o.stop(t + len + 0.05); sub.stop(t + len + 0.05);
  }

  function kick(t) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = ctx.createGain();
    env(g, t, 0.003, 0.95, 0.34);
    o.connect(g).connect(out); // the kick itself is not ducked
    // Sidechain pump on the pad/bass bus.
    duck.gain.cancelScheduledValues(t);
    duck.gain.setValueAtTime(0.35, t);
    duck.gain.linearRampToValueAtTime(1, t + 0.28);
    o.start(t); o.stop(t + 0.4);
    lastKick = t;
  }

  function noise(t, { type = 'highpass', freq = 7000, peak = 0.08, decay = 0.05, q = 0.7 }) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, 0.002, peak, decay);
    s.connect(f).connect(g).connect(out);
    g.connect(verb);
    s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.1);
  }

  function arp(note, t) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = mtof(note);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1800 + mood.energy * 1500;
    const g = ctx.createGain();
    env(g, t, 0.004, 0.035, 0.2);
    o.connect(f).connect(g);
    g.connect(out); g.connect(echo);
    o.start(t); o.stop(t + 0.3);
  }

  function schedule() {
    const spb = 60 / 100 / 4; // 16th notes at 100 bpm
    if (nextStep < ctx.currentTime) nextStep = ctx.currentTime + 0.02;
    while (nextStep < ctx.currentTime + 0.15) {
      const t = nextStep;
      const s = step % 16;
      const bar = Math.floor(step / 16);
      if (s === 0 && pending) { Object.assign(mood, pending); pending = null; }
      const chord = PROGRESSIONS[mood.prog % PROGRESSIONS.length][bar % 4].map((n) => mood.root + n);
      const e = mood.energy;

      if (s === 0) pad(chord, t, spb * 16);
      if (e >= 0.35 && s % 2 === 0) bass(chord[0] - 12 + (e > 0.7 && s % 8 === 6 ? 12 : 0), t, spb * 1.6);
      if (e >= 0.55 && s % 4 === 0) kick(t);
      if (e >= 0.3 && s % 4 === 2) noise(t, { peak: 0.05 + e * 0.04 });
      if (e >= 0.8 && (s === 4 || s === 12)) noise(t, { type: 'bandpass', freq: 1400, peak: 0.16, decay: 0.16, q: 1.2 });
      if (e >= 0.65 && s % 2 === 1) arp(chord[ARP[(s >> 1) % 8]] + 12, t);

      nextStep += spb;
      step++;
    }
  }

  return {
    /** Must be called from a user gesture (browser autoplay policy). */
    async start() {
      if (!ctx) build();
      await ctx.resume();
      playing = true;
      if (!timer) {
        nextStep = ctx.currentTime + 0.05;
        timer = setInterval(schedule, 25);
      }
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 0.5);
    },
    /** Change energy (0..1), key and progression at the next bar line. */
    setMood(next) { pending = { ...mood, ...pending, ...next }; },
    stop() {
      if (!ctx) return;
      playing = false;
      clearInterval(timer);
      timer = null;
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setValueAtTime(0,ctx.currentTime);
      void ctx.suspend().catch(() => undefined);
    },
    /** 0..1 pulse that decays after each kick; a slow swell when there is no kick. */
    pulse() {
      if (!playing) return 0;
      const since = ctx.currentTime - lastKick;
      if (mood.energy >= 0.55 && since >= 0 && since < 0.6) return Math.exp(-since * 7);
      return 0.25 + 0.25 * Math.sin(ctx.currentTime * 1.6);
    },
    /** Subtle in-key tactile chime when user interacts while soundtrack is active. */
    sfx(kind = 'tap') {
      if (!playing || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.004;
      const playTone = (midi, offset, peak, decay, type = 'triangle') => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = mtof(midi);
        const g = ctx.createGain();
        env(g, t + offset, 0.004, peak, decay);
        o.connect(g);
        g.connect(out);
        g.connect(verb);
        o.start(t + offset);
        o.stop(t + offset + decay + 0.06);
      };
      if (kind === 'correct') {
        playTone(mood.root + 12, 0, 0.14, 0.18, 'triangle');
        playTone(mood.root + 15, 0.06, 0.14, 0.22, 'triangle');
        playTone(mood.root + 19, 0.12, 0.16, 0.34, 'sine');
      } else if (kind === 'wrong') {
        playTone(mood.root + 7, 0, 0.1, 0.14, 'sine');
        playTone(mood.root + 5, 0.07, 0.09, 0.2, 'sine');
      } else if (kind === 'flip') {
        playTone(mood.root + 14, 0, 0.1, 0.14, 'sine');
        playTone(mood.root + 19, 0.045, 0.09, 0.18, 'triangle');
      } else if (kind === 'tear') {
        noise(t, { type: 'bandpass', freq: 2400 + Math.random() * 1800, peak: 0.085, decay: 0.045, q: 1.8 });
      } else if (kind === 'pack-open') {
        noise(t, { type: 'bandpass', freq: 3200, peak: 0.18, decay: 0.18, q: 1.1 });
        noise(t + 0.05, { type: 'highpass', freq: 5200, peak: 0.14, decay: 0.24, q: 0.8 });
        [12, 16, 19, 23, 26].forEach((offset, idx) => {
          playTone(mood.root + offset, 0.06 + idx * 0.055, 0.15, 0.42 + idx * 0.06, idx % 2 ? 'sine' : 'triangle');
        });
      } else if (kind === 'spark') {
        const chord = [12, 15, 19, 22, 24];
        const note = chord[Math.floor(Math.random() * chord.length)];
        playTone(mood.root + note, 0, 0.11, 0.16, 'sine');
      } else {
        playTone(mood.root + 19, 0, 0.07, 0.09, 'sine');
      }
    },
  };
}
