#!/usr/bin/env node
// Part 1 audio: an original chiptune bed + 8-bit effects, written from the cue sheet.
//   node part1/src/audio.mjs  ->  part1/assets/audio/music.wav, sfx.wav
import path from "node:path";
import { fileURLToPath } from "node:url";
import { meta, sfx as cues, music as sections } from "./script.mjs";
import { SR, buffer, tone, noise, lowpass, gain, silence, crushRange, writeWav, mtof, mulberry32, SFX } from "../../kit/audio/synth.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "../assets/audio");
const D = meta.duration;

// ---------------------------------------------------------------- music
const music = buffer(D);
const BPM = 120;
const STEP = 60 / BPM / 4; // 16th note
const T0 = 0.35; // grid anchored on the wall hit
// A minor: Am  F  C  G   (one bar each = 16 steps)
const PROG = [
  { root: 45, tri: [0, 3, 7] },
  { root: 41, tri: [0, 4, 7] },
  { root: 48, tri: [0, 4, 7] },
  { root: 43, tri: [0, 4, 7] },
];
const LEAD = [
  [12, 15, 19, 17, 15, -1, 12, -1, 10, 12, -1, 15, 14, -1, 12, -1],
  [12, -1, 16, 19, -1, 16, 14, -1, 12, -1, 11, -1, 12, -1, -1, -1],
  [7, -1, 12, 16, 19, -1, 16, -1, 14, 12, -1, 14, 16, -1, -1, -1],
  [14, -1, 11, -1, 7, -1, 11, 14, 19, -1, 17, -1, 14, -1, 11, -1],
];

function stepsIn(s, e, step = STEP, origin = T0) {
  const out = [];
  let i = Math.ceil((s - origin) / step - 1e-6);
  for (;; i++) {
    const t = origin + i * step;
    if (t >= e - 1e-6) break;
    if (t >= s - 1e-6) out.push({ i, t });
  }
  return out;
}

function kick(t, v = 0.55) {
  tone(music, t, 0.11, { f: 160, f1: 42, type: "tri", vol: v, d: 0.08, s: 0.3, r: 0.04 });
}
function snare(t, v = 0.22, seed = 1) {
  noise(music, t, 0.11, { vol: v, decay: 28, lp: 0.7, hold: 2, seed });
  tone(music, t, 0.04, { f: 220, f1: 140, type: "square", duty: 0.5, vol: v * 0.4, r: 0.02 });
}
function hat(t, v = 0.06, seed = 2) {
  noise(music, t, 0.03, { vol: v, decay: 90, lp: 1, hold: 1, seed });
}

function groove(s, e, { lead = false, warp = 0, stutter = false, tense = false, arpVol = 0.06 } = {}) {
  const r = mulberry32(Math.floor(s * 100));
  for (const { i, t } of stepsIn(s, e)) {
    const bar = Math.floor(i / 16);
    const st = ((i % 16) + 16) % 16;
    const ch = tense ? PROG[0] : PROG[((bar % 4) + 4) % 4];
    const w = warp ? 1 + warp * ((t - s) / (e - s)) * Math.sin(2 * Math.PI * 0.9 * t) : 1;
    const crush = warp && t - s > (e - s) * 0.6 ? 5 : 0;
    if (st % 8 === 0) kick(t);
    if (st % 8 === 4) snare(t, 0.2, i);
    if (st % 2 === 1) hat(t, 0.05, i);
    if (st % 2 === 0) {
      const oct = st % 4 === 0 ? 0 : 12;
      tone(music, t, STEP * 1.6, { f: mtof(ch.root - 12 + oct) * w, type: "tri", vol: 0.34, d: 0.05, s: 0.6, r: 0.03, crush });
    }
    if (!(stutter && r() < 0.3)) {
      const iv = ch.tri[st % 3] + 12 * (1 + Math.floor((st % 6) / 3));
      tone(music, t, STEP * 0.8, { f: mtof(ch.root + iv) * w, type: "square", duty: 0.125, vol: arpVol, r: 0.02, crush });
    }
    if (lead) {
      const n = LEAD[((bar % 4) + 4) % 4][st];
      if (n >= 0) tone(music, t, STEP * 1.7, { f: mtof(57 + n) * w, type: "square", duty: 0.25, vol: 0.07, d: 0.05, s: 0.7, r: 0.05, vib: 0.004 });
    }
  }
}

function hum(s, e) {
  const d = e - s;
  tone(music, s, d, { f: 55, type: "tri", vol: 0.32, a: 0.4, d: 0.1, s: 1, r: 0.2, vib: 0.003, vibRate: 3 });
  tone(music, s, d, { f: 82.4, type: "tri", vol: 0.14, a: 0.8, d: 0.1, s: 1, r: 0.2 });
  tone(music, s, d, { f: 110, type: "square", duty: 0.5, vol: 0.025, a: 1.2, s: 1, r: 0.2, trem: 0.8, tremRate: 1.4 });
}

function party(s, e) {
  // a slow, slightly sad oom-pah tune in C, then muffled as if through a wall
  const step = 60 / 104 / 2;
  const prog = [48, 45, 41, 43]; // C Am F G
  const mel = [64, 67, 72, 71, 69, 67, 64, 62, 60, 64, 65, 64, 62, 60, 59, 55];
  for (const { i, t } of stepsIn(s, e, step, s)) {
    const bar = Math.floor(i / 4);
    const root = prog[bar % 4];
    if (i % 2 === 0) tone(music, t, step * 0.8, { f: mtof(root - 12 + (i % 4 === 0 ? 0 : 7)), type: "tri", vol: 0.38, r: 0.04 });
    else
      for (const iv of [12, 16, 19]) tone(music, t, step * 0.5, { f: mtof(root + iv - (root === 45 ? 1 : 0)), type: "square", duty: 0.5, vol: 0.05, r: 0.03 });
    tone(music, t, step * 0.9, { f: mtof(mel[i % mel.length]), type: "square", duty: 0.25, vol: 0.12, r: 0.06, vib: 0.006 });
  }
  lowpass(music, s, e, 0.07);
  lowpass(music, s, e, 0.12);
  gain(music, s, e, (u) => 2.2 * Math.min(1, u * 8));
}

function build(s, e) {
  const chords = [45, 41, 48, 43, 45, 41, 48, 52];
  const dur = e - s;
  for (const { i, t } of stepsIn(s, e, STEP / 2, s)) {
    const u = (t - s) / dur;
    const rate = u < 0.25 ? 4 : u < 0.6 ? 2 : 1; // 8ths -> 16ths -> 32nds
    if (i % rate !== 0) continue;
    const bar = Math.min(chords.length - 1, Math.floor(u * chords.length));
    const root = chords[bar] + Math.floor(u * 3) * 0; // keep key, rise by octave ladder
    const ladder = [0, 3, 7, 12, 15, 19, 24, 19, 15, 12, 7, 3];
    const iv = ladder[(i / rate) % ladder.length] + Math.floor(u * 2.99) * 12;
    tone(music, t, (STEP / 2) * rate * 0.8, { f: mtof(root + 12 + iv), type: "square", duty: 0.125 + 0.125 * (bar % 2), vol: 0.045 + 0.06 * u, r: 0.02 });
    if ((i / rate) % 4 === 0) tone(music, t, STEP * 1.5, { f: mtof(root - 12), type: "tri", vol: 0.2 + 0.2 * u, r: 0.03 });
    if (u > 0.5 && i % 8 === 0) kick(t, 0.35 + 0.25 * u);
    if (u > 0.75 && i % 8 === 4) snare(t, 0.16, i);
  }
  noise(music, e - 2.4, 2.4, { vol: 0.12, lp: 0.02, lp1: 0.4, hold: 1, seed: 9, shape: (u) => (u * u) / (1 - u + 0.08) * 0.08 });
}

function menu(s, e) {
  const prog = [48, 43, 45, 41];
  for (const { i, t } of stepsIn(s, e, STEP * 2, s)) {
    const bar = Math.floor(i / 8);
    const root = prog[bar % 4];
    if (i % 2 === 0) tone(music, t, STEP * 2, { f: mtof(root - 12), type: "tri", vol: 0.26, r: 0.05 });
    const iv = [12, 16, 19, 24, 19, 16][i % 6];
    tone(music, t, STEP * 1.4, { f: mtof(root + iv), type: "square", duty: 0.5, vol: 0.04, r: 0.05 });
    if (i % 4 === 2) hat(t, 0.04, i);
  }
}

for (const [s, e, kind] of sections) {
  if (kind === "groove") groove(s, e);
  else if (kind === "hum") hum(s, e);
  else if (kind === "groove-stutter") groove(s, e, { stutter: true });
  else if (kind === "groove-bright") groove(s, e, { lead: true });
  else if (kind === "groove-warp") groove(s, e, { warp: 0.06, lead: true });
  else if (kind === "party-muffled") party(s, e);
  else if (kind === "build") build(s, e);
  else if (kind === "menu") menu(s, e);
  else if (kind === "groove-tense") groove(s, e, { tense: true, arpVol: 0.07 });
}
// corrupted save: crush the bed at the end of the warp
crushRange(music, 24.2, 26.0, 7, 4);
// one beat of total silence before the punchline, and nothing until the sad note
silence(music, 31.0, 34.0, 0.04);
// music swells in after the hum (fade edges so cuts don't click)
gain(music, 5.0, 5.15, (u) => 0.4 + 0.6 * u);

// ---------------------------------------------------------------- effects
const fx = buffer(D);
for (const [t, name, opts] of cues) {
  if (!SFX[name]) throw new Error("unknown sfx " + name);
  SFX[name](fx, t, opts || {});
}
silence(fx, 31.0, 32.2, 0.03);

// ---------------------------------------------------------------- write
const m = writeWav(path.join(outDir, "music.wav"), music, { peakDb: -9, normalize: true });
const f = writeWav(path.join(outDir, "sfx.wav"), fx, { peakDb: -2, normalize: true });
console.log(`audio: music peak ${(20 * Math.log10(m.peak)).toFixed(1)} dBFS, sfx peak ${(20 * Math.log10(f.peak)).toFixed(1)} dBFS, ${D}s @ ${SR} Hz`);
