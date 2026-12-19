#!/usr/bin/env node
// Speak a part's script with the local Kokoro voice and write its real timing.
//   node kit/tools/gen-voice.mjs part1
// -> <part>/assets/voiceover.wav, <part>/assets/transcript.json, <part>/src/timing.json
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dir = path.resolve(root, process.argv[2] || "part1");
const script = await import(pathToFileURL(path.join(dir, "src/script.mjs")).href + "?v=" + Date.now());
const v = script.voice || {};
const job = {
  out_wav: path.join(dir, "assets/voiceover.wav"),
  out_words: path.join(os.tmpdir(), `voice-${path.basename(dir)}.json`),
  voice: v.voice || "am_michael",
  speed: v.speed || 1.0,
  lead: v.lead ?? 0.12,
  lines: script.lines.map((l) => ({ text: l.text, pause_after: l.pause_after ?? 0.35 })),
};
const jobPath = path.join(os.tmpdir(), `voice-job-${path.basename(dir)}.json`);
fs.writeFileSync(jobPath, JSON.stringify(job));
execFileSync(path.join(root, ".venv/bin/python"), [path.join(root, "kit/tools/tts.py"), jobPath], { stdio: "inherit" });
const res = JSON.parse(fs.readFileSync(job.out_words, "utf8"));

// Anchors [draft, real]: each script row starts just before its spoken line;
// `beats` pin a draft moment to a spoken word, `fixed` keep a moment as is, and
// `tail` keeps the last seconds at real speed (for the loop).
const CUT_LEAD = 0.12;
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
const anchors = [[0, 0]];
script.lines.forEach((l, i) => {
  const real = res.lines[i];
  for (const f of l.fixed || []) anchors.push(f);
  if (i > 0) anchors.push([l.draft, real.start - CUT_LEAD]);
  for (const [d, word, off = 0] of l.beats || []) {
    const w = res.words.find((x) => x.line === i && norm(x.text) === norm(word));
    if (!w) throw new Error(`beat word "${word}" not in line ${i + 1}`);
    anchors.push([d, w.start + off]);
  }
  if (l.silenceDraft != null) anchors.push([l.silenceDraft, real.end + 0.2]);
});
const last = script.lines[script.lines.length - 1];
if (last.tail) anchors.push([script.meta.draftDuration - last.tail, res.duration - last.tail]);
anchors.push([script.meta.draftDuration, res.duration]);
anchors.sort((a, b) => a[0] - b[0]);
for (let i = 1; i < anchors.length; i++) {
  if (!(anchors[i][1] > anchors[i - 1][1] + 0.2)) throw new Error(`anchors out of order near draft ${anchors[i][0]}: ${JSON.stringify(anchors.slice(i - 1, i + 1))}`);
}

fs.writeFileSync(path.join(dir, "assets/transcript.json"), JSON.stringify({ words: res.words }, null, 1));
fs.writeFileSync(
  path.join(dir, "src/timing.json"),
  JSON.stringify({ voice: job.voice, speed: job.speed, duration: res.duration, lines: res.lines, anchors }, null, 1),
);
console.log("voice: rows", res.lines.map((l, i) => `${i + 1}:${l.start.toFixed(2)}-${l.end.toFixed(2)}`).join(" "));
console.log("voice: duration", res.duration, "s");
