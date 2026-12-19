// Tiny deterministic 8-bit synth for the Shorts kit (Node, no dependencies).
// Square / triangle / noise voices, envelopes, glides, a one-pole low-pass,
// bit-crush, and a WAV writer. Everything is original, generated in code.
import fs from "node:fs";

export const SR = 44100;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buffer(seconds) {
  return new Float32Array(Math.ceil(seconds * SR));
}

function wave(type, p, duty) {
  p -= Math.floor(p);
  if (type === "square") return p < duty ? 0.8 : -0.8;
  if (type === "tri") return 4 * Math.abs(p - 0.5) - 1;
  if (type === "saw") return 2 * p - 1;
  return Math.sin(2 * Math.PI * p);
}

/**
 * A pitched note. f -> f1 glide (exponential). ADSR: a, d, s(level), r.
 * dur is the gate length; the release rings after it unless cut=true.
 */
export function tone(buf, t0, dur, o = {}) {
  const {
    f = 440,
    f1 = f,
    type = "square",
    duty = 0.5,
    vol = 0.3,
    a = 0.004,
    d = 0.06,
    s = 0.7,
    r = 0.04,
    vib = 0,
    vibRate = 6,
    trem = 0,
    tremRate = 12,
    cut = false,
    crush = 0,
  } = o;
  const i0 = Math.max(0, Math.floor(t0 * SR));
  const n = Math.floor((dur + (cut ? 0 : r)) * SR);
  let phase = 0;
  let held = 0;
  for (let k = 0; k < n && i0 + k < buf.length; k++) {
    const t = k / SR;
    const g = Math.min(1, t / Math.max(dur, 1e-4));
    let fr = f * Math.pow(f1 / f, g);
    if (vib) fr *= 1 + vib * Math.sin(2 * Math.PI * vibRate * t);
    phase += fr / SR;
    let env;
    if (t < a) env = t / a;
    else if (t < a + d) env = 1 - (1 - s) * ((t - a) / d);
    else if (t < dur) env = s;
    else env = s * Math.max(0, 1 - (t - dur) / r);
    if (trem) env *= 1 - trem * (0.5 + 0.5 * Math.sin(2 * Math.PI * tremRate * t));
    let v = wave(type, phase, duty) * env * vol;
    if (crush) {
      if (k % crush === 0) held = v;
      v = held;
    }
    buf[i0 + k] += v;
  }
}

/** Noise burst; lp in 0..1 (one-pole coefficient), hold = sample-and-hold period. */
export function noise(buf, t0, dur, o = {}) {
  const { vol = 0.3, a = 0.002, decay = 0, lp = 1, lp1 = lp, hold = 1, seed = 1, shape } = o;
  const rnd = mulberry32(seed);
  const i0 = Math.max(0, Math.floor(t0 * SR));
  const n = Math.floor(dur * SR);
  let y = 0;
  let h = 0;
  for (let k = 0; k < n && i0 + k < buf.length; k++) {
    const t = k / SR;
    const u = t / dur;
    if (k % hold === 0) h = rnd() * 2 - 1;
    const c = lp + (lp1 - lp) * u;
    y += c * (h - y);
    let env = t < a ? t / a : 1;
    env *= decay ? Math.exp(-t * decay) : 1 - u;
    if (shape) env *= shape(u);
    buf[i0 + k] += y * env * vol;
  }
}

export function lowpass(buf, t0, t1, alpha) {
  let y = 0;
  const i0 = Math.floor(t0 * SR);
  const i1 = Math.min(buf.length, Math.floor(t1 * SR));
  for (let i = i0; i < i1; i++) {
    y += alpha * (buf[i] - y);
    buf[i] = y;
  }
}

export function gain(buf, t0, t1, fn) {
  const i0 = Math.floor(t0 * SR);
  const i1 = Math.min(buf.length, Math.floor(t1 * SR));
  for (let i = i0; i < i1; i++) buf[i] *= typeof fn === "number" ? fn : fn((i - i0) / Math.max(1, i1 - i0));
}

export function silence(buf, t0, t1, fade = 0.03) {
  gain(buf, t0 - fade, t0, (u) => 1 - u);
  gain(buf, t0, t1, 0);
}

export function crushRange(buf, t0, t1, hold = 6, bits = 5) {
  const i0 = Math.floor(t0 * SR);
  const i1 = Math.min(buf.length, Math.floor(t1 * SR));
  const q = Math.pow(2, bits - 1);
  let h = 0;
  for (let i = i0; i < i1; i++) {
    if ((i - i0) % hold === 0) h = Math.round(buf[i] * q) / q;
    buf[i] = h;
  }
}

export function mixInto(dst, src, vol = 1) {
  for (let i = 0; i < Math.min(dst.length, src.length); i++) dst[i] += src[i] * vol;
}

/** Normalise to a peak (dBFS) if louder, then write 16-bit mono WAV. */
export function writeWav(path, buf, { peakDb = -1.5, normalize = false } = {}) {
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const target = Math.pow(10, peakDb / 20);
  const k = peak > 0 && (normalize || peak > target) ? target / peak : 1;
  const data = Buffer.alloc(44 + buf.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + buf.length * 2, 4);
  data.write("WAVE", 8);
  data.write("fmt ", 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.max(-1, Math.min(1, buf[i] * k));
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path, data);
  return { peak: peak * k, scale: k };
}

// ------------------------------------------------------------------ SFX library
export const SFX = {
  bonk(b, t) {
    tone(b, t, 0.2, { f: 320, f1: 48, type: "square", duty: 0.5, vol: 0.55, d: 0.1, s: 0.5, r: 0.08 });
    tone(b, t, 0.3, { f: 130, f1: 38, type: "tri", vol: 0.8, d: 0.2, s: 0.4, r: 0.1 });
    noise(b, t, 0.16, { vol: 0.55, decay: 22, lp: 0.6, hold: 3, seed: 11 });
  },
  chime(b, t, { root = 72, vol = 0.22 } = {}) {
    [0, 4, 7, 12].forEach((iv, i) => {
      const last = i === 3;
      tone(b, t + i * 0.055, last ? 0.32 : 0.05, { f: mtof(root + iv), type: "square", duty: 0.25, vol, d: 0.05, s: last ? 0.5 : 0.8, r: last ? 0.25 : 0.02 });
      tone(b, t + i * 0.055 + 0.14, last ? 0.2 : 0.04, { f: mtof(root + iv + 12), type: "square", duty: 0.125, vol: vol * 0.3, r: 0.1 });
    });
  },
  fanfare(b, t, { root = 72 } = {}) {
    [0, 4, 7, 12].forEach((iv, i) => tone(b, t + i * 0.07, 0.065, { f: mtof(root + iv), type: "square", duty: 0.25, vol: 0.24, r: 0.02 }));
    tone(b, t + 0.3, 0.55, { f: mtof(root + 12), type: "square", duty: 0.25, vol: 0.2, s: 0.6, r: 0.3, vib: 0.006 });
    tone(b, t + 0.3, 0.55, { f: mtof(root + 16), type: "square", duty: 0.5, vol: 0.12, s: 0.6, r: 0.3 });
    tone(b, t + 0.3, 0.55, { f: mtof(root - 24), type: "tri", vol: 0.4, s: 0.6, r: 0.3 });
  },
  glitch(b, t, { seed = 1, len = 0.35 } = {}) {
    const r = mulberry32(seed * 97);
    let x = t;
    while (x < t + len) {
      const d = 0.015 + r() * 0.035;
      if (r() < 0.5) tone(b, x, d, { f: 150 + r() * 1800, type: "square", duty: r() < 0.5 ? 0.125 : 0.5, vol: 0.18, a: 0.001, d: 0.001, s: 1, r: 0.002, cut: true, crush: 4 });
      else noise(b, x, d, { vol: 0.22, hold: 2 + Math.floor(r() * 12), seed: seed * 13 + Math.floor(x * 1000) });
      x += d + (r() < 0.3 ? 0.02 : 0);
    }
  },
  boing(b, t, { f = 520 } = {}) {
    tone(b, t, 0.09, { f, f1: f * 1.9, type: "square", duty: 0.25, vol: 0.16, r: 0.03 });
  },
  ignite(b, t) {
    noise(b, t, 0.6, { vol: 0.45, lp: 0.5, lp1: 0.1, hold: 2, seed: 5, shape: (u) => Math.min(1, u * 20) * (1 - u) });
    tone(b, t, 0.6, { f: 70, f1: 45, type: "tri", vol: 0.5, s: 0.8, r: 0.2 });
  },
  whoosh(b, t, { dur = 1, up = true, vol = 0.35 } = {}) {
    noise(b, t, dur, { vol, lp: up ? 0.03 : 0.35, lp1: up ? 0.45 : 0.03, hold: 1, seed: 21, shape: (u) => Math.sin(Math.PI * Math.min(1, u * 1.1)) });
  },
  thud(b, t) {
    tone(b, t, 0.18, { f: 110, f1: 40, type: "tri", vol: 0.7, d: 0.12, s: 0.4, r: 0.08 });
    noise(b, t, 0.08, { vol: 0.3, decay: 30, lp: 0.4, hold: 4, seed: 31 });
  },
  corrupt(b, t, { dur = 2 } = {}) {
    const r = mulberry32(404);
    let x = t;
    let f = 900;
    while (x < t + dur - 0.6) {
      const d = 0.03 + r() * 0.06;
      tone(b, x, d, { f: f * (0.6 + r() * 0.8), type: "square", duty: r() < 0.5 ? 0.25 : 0.5, vol: 0.16, cut: true, a: 0.001, d: 0.001, s: 1, crush: 2 + Math.floor(r() * 10) });
      if (r() < 0.4) noise(b, x, d, { vol: 0.15, hold: 8, seed: Math.floor(x * 1000) });
      x += d;
      f *= 0.97;
    }
    // tape-stop
    tone(b, t + dur - 0.6, 0.6, { f: 420, f1: 30, type: "square", duty: 0.5, vol: 0.2, s: 1, r: 0.02, crush: 6 });
  },
  sadnote(b, t) {
    tone(b, t, 1.2, { f: mtof(64), f1: mtof(62.6), type: "square", duty: 0.5, vol: 0.22, a: 0.01, d: 0.25, s: 0.6, r: 0.5, vib: 0.008, vibRate: 5 });
    tone(b, t, 1.2, { f: mtof(52), f1: mtof(50.6), type: "tri", vol: 0.25, a: 0.01, d: 0.25, s: 0.6, r: 0.5 });
  },
  blip(b, t, { f = 880 } = {}) {
    tone(b, t, 0.04, { f, type: "square", duty: 0.25, vol: 0.2, r: 0.01 });
    tone(b, t + 0.05, 0.05, { f: f * 1.5, type: "square", duty: 0.25, vol: 0.16, r: 0.02 });
  },
  tick(b, t, { f = 1800, vol = 0.2 } = {}) {
    tone(b, t, 0.012, { f, type: "square", duty: 0.5, vol, a: 0.0005, d: 0.005, s: 0.4, r: 0.004 });
  },
  charge(b, t, { end = t + 4 } = {}) {
    const dur = end - t;
    tone(b, t, dur, { f: 90, f1: 1400, type: "square", duty: 0.25, vol: 0.2, a: dur * 0.9, d: 0.01, s: 1, trem: 0.6, tremRate: 14, cut: true });
    noise(b, t + dur * 0.4, dur * 0.6, { vol: 0.18, lp: 0.02, lp1: 0.5, hold: 1, seed: 77, shape: (u) => u * u });
  },
};
