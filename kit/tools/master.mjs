#!/usr/bin/env node
// Master a rendered short's audio: one clean gain to the loudness target, then a
// fast peak limiter for the true-peak ceiling (keeps the mix's dynamics; no
// automatic leveling). The video stream is copied untouched.
//   node kit/tools/master.mjs in.mp4 out.mp4 [--lufs -14] [--ceiling -2]
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ffmpeg = require("ffmpeg-static");

const [src, dst] = process.argv.slice(2);
if (!src || !dst) throw new Error("usage: master.mjs in.mp4 out.mp4 [--lufs -14] [--ceiling -2]");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const target = arg("--lufs", -14), ceiling = arg("--ceiling", -2);

function measure(file, pre = "") {
  const log = spawnSync(ffmpeg, ["-hide_banner", "-nostats", "-i", file, "-af", `${pre}ebur128=peak=true`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const sum = log.slice(log.lastIndexOf("Summary:"));
  return { I: +sum.match(/I:\s+(-?[\d.]+) LUFS/)[1], TP: +sum.match(/Peak:\s+(-?[\d.]+) dBFS/)[1], LRA: +sum.match(/LRA:\s+(-?[\d.]+) LU/)[1] };
}
const before = measure(src);
const lim = Math.pow(10, ceiling / 20).toFixed(4);
// the limiter shaves loudness off the peaks, so iterate the gain twice
let gain = target - before.I, chain;
for (let k = 0; k < 2; k++) {
  chain = `aresample=192000,volume=${gain.toFixed(2)}dB,alimiter=limit=${lim}:attack=0.5:release=40:level=false,aresample=48000`;
  gain += target - measure(src, chain + ",").I;
}
chain = `aresample=192000,volume=${gain.toFixed(2)}dB,alimiter=limit=${lim}:attack=0.5:release=40:level=false,aresample=48000`;
execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", src, "-c:v", "copy", "-af", chain, "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", dst]);
const after = measure(dst);
console.log(`master: ${before.I} LUFS, ${before.TP} dBTP, LRA ${before.LRA}  ->  ${after.I} LUFS, ${after.TP} dBTP, LRA ${after.LRA} (gain ${gain.toFixed(1)} dB)`);
