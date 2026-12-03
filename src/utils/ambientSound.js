/**
 * Sound for Paths sessions, made on the phone with Web Audio as it plays: a
 * soft bell, and four optional ambient beds (rain, wind, water, nature).
 *
 * There are no recordings, no voice and nothing downloaded. Every session is
 * whole in silence; ambient sound is off unless the person chooses it. All of
 * this fails quietly wherever audio is unavailable, and nothing depends on it.
 *
 * iPhone only lets a page start audio from a tap, so the screens call
 * `unlockAudio()` in the tap that begins a session; anything started after
 * that, such as the opening bell or a chosen ambience, then plays.
 */

let ctx = null;

/** The shared audio context, created and resumed on demand. Null where unsupported. */
export function audioContext() {
  try {
    const Ctx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!Ctx) return null;
    ctx = ctx || new Ctx();
    if (ctx.state === 'suspended') ctx.resume?.();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a tap that starts a session, so later sound is allowed. */
export function unlockAudio() {
  const c = audioContext();
  if (!c) return;
  try {
    // A silent blip inside the gesture is what unlocks playback on iOS.
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch { /* fine */ }
}

/** A soft bell: two sine partials with a long, gentle decay. */
export function ringBell() {
  const c = audioContext();
  if (!c) return;
  try {
    const t = c.currentTime;
    for (const [freq, gain] of [[528, 0.22], [1056, 0.06]]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 3.1);
    }
  } catch { /* no sound is fine */ }
}

// ── Ambient beds ────────────────────────────────────────────────────────────

const LEVEL = 0.32;           // master level: quiet; the phone's volume does the rest
const FADE_IN = 2.2;
const FADE_OUT = 1.2;
const buffers = {};

function noise(c, kind) {
  const key = `${kind}:${c.sampleRate}`;
  if (buffers[key]) return buffers[key];
  const len = Math.floor(c.sampleRate * 6);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  if (kind === 'white') {
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } else if (kind === 'pink') {
    // Paul Kellet's economical pink noise filter.
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    // Brown: a gentle random walk.
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // Smooth the loop point so it never clicks.
  const fade = Math.min(2048, Math.floor(len / 10));
  for (let i = 0; i < fade; i++) { const k = i / fade; d[i] *= k; d[len - 1 - i] *= k; }
  buffers[key] = buf;
  return buf;
}

/** The running ambience, if any. */
let current = null;

function makeBed(c, kind) {
  const nodes = [];
  const timers = [];
  const master = c.createGain();
  master.gain.value = 0.0001;
  master.connect(c.destination);
  const keep = (n) => { nodes.push(n); return n; };
  const src = (type, rate = 1) => {
    const s = keep(c.createBufferSource());
    s.buffer = noise(c, type);
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(c.currentTime + Math.random() * 0.1, Math.random() * 4);
    return s;
  };
  const filter = (type, freq, q = 0.7) => {
    const f = keep(c.createBiquadFilter());
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  };
  const gain = (v) => { const g = keep(c.createGain()); g.gain.value = v; return g; };
  /** A slow sine that moves a parameter around its value. */
  const lfo = (param, hz, depth) => {
    const o = keep(c.createOscillator());
    const g = gain(depth);
    o.frequency.value = hz;
    o.connect(g).connect(param);
    o.start();
  };

  const wind = (level) => {
    const s = src('brown');
    const bp = filter('bandpass', 420, 0.8);
    const g = gain(level);
    lfo(bp.frequency, 0.061, 240);
    lfo(bp.frequency, 0.13, 90);
    lfo(g.gain, 0.047, level * 0.45);
    s.connect(bp).connect(g).connect(master);
    const air = src('white', 0.7);
    const hp = filter('highpass', 2600, 0.5);
    const ga = gain(level * 0.08);
    lfo(ga.gain, 0.083, level * 0.05);
    air.connect(hp).connect(ga).connect(master);
  };

  if (kind === 'rain') {
    const s = src('pink');
    const hp = filter('highpass', 380, 0.5);
    const lp = filter('lowpass', 6800, 0.5);
    const g = gain(0.9);
    lfo(lp.frequency, 0.07, 900);
    s.connect(hp).connect(lp).connect(g).connect(master);
    // Patter: brighter noise, flickering quickly.
    const p = src('white', 0.9);
    const bp = filter('bandpass', 2400, 1.1);
    const gp = gain(0.18);
    lfo(gp.gain, 11.3, 0.07);
    lfo(gp.gain, 0.21, 0.05);
    p.connect(bp).connect(gp).connect(master);
    const low = src('brown');
    const lpl = filter('lowpass', 260, 0.6);
    low.connect(lpl).connect(gain(0.5)).connect(master);
  } else if (kind === 'wind') {
    wind(0.9);
  } else if (kind === 'water') {
    const s = src('pink');
    const bp = filter('bandpass', 900, 0.55);
    const g = gain(0.95);
    lfo(bp.frequency, 0.11, 180);
    s.connect(bp).connect(g).connect(master);
    // Babble: a brighter band, quickly modulated.
    const b = src('white', 0.8);
    const bb = filter('bandpass', 1900, 2.2);
    const gb = gain(0.16);
    lfo(gb.gain, 4.7, 0.08);
    lfo(bb.frequency, 0.9, 380);
    b.connect(bb).connect(gb).connect(master);
    const low = src('brown');
    const lpl = filter('lowpass', 320, 0.6);
    low.connect(lpl).connect(gain(0.55)).connect(master);
  } else if (kind === 'nature') {
    // An evening meadow: a little wind, and crickets.
    wind(0.45);
    const crickets = [
      { f: 4480, every: 1.35, pulses: 3, level: 0.022, pan: -0.5 },
      { f: 4920, every: 1.9, pulses: 4, level: 0.016, pan: 0.6 },
      { f: 4210, every: 2.6, pulses: 2, level: 0.012, pan: 0.1 },
    ];
    for (const cr of crickets) {
      const o = keep(c.createOscillator());
      o.type = 'sine';
      o.frequency.value = cr.f;
      const g = gain(0);
      let out = g;
      if (c.createStereoPanner) { const p = keep(c.createStereoPanner()); p.pan.value = cr.pan; g.connect(p); out = p; }
      o.connect(g);
      out.connect(master);
      o.start();
      let next = c.currentTime + 0.5 + Math.random();
      const schedule = () => {
        // Schedule a little ahead, so a busy page never makes them stutter.
        while (next < c.currentTime + 1.2) {
          for (let i = 0; i < cr.pulses; i++) {
            const t = next + i * 0.055;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(cr.level, t + 0.012);
            g.gain.linearRampToValueAtTime(0, t + 0.04);
          }
          next += cr.every * (0.85 + Math.random() * 0.3);
        }
      };
      schedule();
      timers.push(setInterval(schedule, 400));
    }
  } else {
    master.disconnect();
    return null;
  }

  master.gain.setValueAtTime(0.0001, c.currentTime);
  master.gain.exponentialRampToValueAtTime(LEVEL, c.currentTime + FADE_IN);
  return { kind, master, nodes, timers };
}

function tearDown(bed, c, fade = FADE_OUT) {
  if (!bed) return;
  try {
    const t = c.currentTime;
    bed.master.gain.cancelScheduledValues(t);
    bed.master.gain.setValueAtTime(Math.max(0.0001, bed.master.gain.value), t);
    bed.master.gain.exponentialRampToValueAtTime(0.0001, t + fade);
  } catch { /* fine */ }
  bed.timers.forEach(clearInterval);
  setTimeout(() => {
    for (const n of bed.nodes) { try { n.stop?.(); } catch { /* fine */ } try { n.disconnect(); } catch { /* fine */ } }
    try { bed.master.disconnect(); } catch { /* fine */ }
  }, fade * 1000 + 80);
}

/** Play an ambience ('rain' | 'wind' | 'water' | 'nature'), or stop with 'off'. */
export function setAmbient(kind) {
  const c = audioContext();
  if (!c) return;
  if (current?.kind === kind) return;
  tearDown(current, c);
  current = null;
  if (!kind || kind === 'off') return;
  try { current = makeBed(c, kind); } catch { current = null; }
}

/** Quiet the ambience while a session is paused, and bring it back after. */
export function holdAmbient(held) {
  const c = audioContext();
  if (!c || !current) return;
  try {
    const g = current.master.gain;
    const t = c.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.exponentialRampToValueAtTime(held ? 0.0001 : LEVEL, t + (held ? 0.6 : 1.2));
  } catch { /* fine */ }
}

/** Stop whatever is playing. */
export function stopAmbient() {
  setAmbient('off');
}

/** What is playing now, for tests and for the controls. */
export const ambientPlaying = () => current?.kind || 'off';
