#!/usr/bin/env node
// Build a part: sync the kit into it, bundle its 3D world, generate captions and audio.
//   node kit/tools/build.mjs part1 [--no-audio]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import { makeWarp, warpScript } from "./warp.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const part = process.argv[2];
if (!part) throw new Error("usage: node kit/tools/build.mjs <partDir>");
const dir = path.join(root, part);
const noAudio = process.argv.includes("--no-audio");

// 1) kit assets the compositions link to
fs.mkdirSync(path.join(dir, "assets/kit"), { recursive: true });
for (const f of ["hud/kit.css", "hud/kit.js"]) fs.copyFileSync(path.join(root, "kit", f), path.join(dir, "assets/kit", path.basename(f)));
fs.mkdirSync(path.join(dir, "assets/vendor"), { recursive: true });
fs.copyFileSync(path.join(root, "node_modules/gsap/dist/gsap.min.js"), path.join(dir, "assets/vendor/gsap.min.js"));
fs.mkdirSync(path.join(dir, "assets/fonts"), { recursive: true });
fs.copyFileSync(path.join(root, "node_modules/@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2"), path.join(dir, "assets/fonts/PressStart2P.woff2"));

// 2) time map: draft timeline -> the real voice (src/timing.json, from gen-voice)
{
  const timingFile = path.join(dir, "src/timing.json");
  const timing = fs.existsSync(timingFile) ? JSON.parse(fs.readFileSync(timingFile, "utf8")) : null;
  const script = await import(pathToFileURL(path.join(dir, "src/script.mjs")).href);
  const draft = script.meta.draftDuration || script.meta.duration;
  const anchors = timing ? timing.anchors : [[0, 0], [draft, draft]];
  const total = +(timing ? timing.duration : draft).toFixed(3);
  const { W } = makeWarp(anchors);
  fs.writeFileSync(path.join(dir, "assets/warp.js"), warpScript(anchors, total));
  // every full-length track lasts as long as the voice
  const idx = path.join(dir, "index.html");
  fs.writeFileSync(idx, fs.readFileSync(idx, "utf8").replace(/data-start="0" data-duration="[\d.]+"/g, `data-start="0" data-duration="${total}"`));
  // clips choreographed in draft seconds get their real start/duration
  for (const f of fs.readdirSync(path.join(dir, "compositions"))) {
    const file = path.join(dir, "compositions", f);
    const src = fs.readFileSync(file, "utf8");
    const out = src.replace(/data-draft-start="([\d.]+)" data-draft-duration="([\d.]+)" data-start="[\d.]+" data-duration="[\d.]+"/g, (m, a, d) => {
      const s0 = W(+a), s1 = Math.min(W(+a + +d), total - 0.001);
      return `data-draft-start="${a}" data-draft-duration="${d}" data-start="${s0.toFixed(3)}" data-duration="${(s1 - s0).toFixed(3)}"`;
    });
    if (out !== src) fs.writeFileSync(file, out);
  }
  console.log(`warp: ${anchors.length} anchors, ${draft}s draft -> ${total}s`);
}

// 3) 3D world bundle (Three.js + kit/world + the part's shots)
await build({ entryPoints: [path.join(dir, "src/world.js")], bundle: true, format: "iife", minify: true, outfile: path.join(dir, "assets/world.bundle.js"), logLevel: "warning" });
// Seed Three's randomness (UUIDs) and stub its unused animation-loop hook so the
// bundle is deterministic and has no wall-clock APIs (HyperFrames lint).
{
  const f = path.join(dir, "assets/world.bundle.js");
  let src = fs.readFileSync(f, "utf8");
  src = src.split("Math.random()").join("__hfRand()").split("requestAnimationFrame").join("hfNoFrameLoop");
  const banner = "var __hfSeed=0x9e3779b9;function __hfRand(){__hfSeed=(__hfSeed+0x6d2b79f5)>>>0;var t=__hfSeed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}\n";
  fs.writeFileSync(f, banner + src);
}
console.log("world: assets/world.bundle.js");

// 4) captions + audio from the cue sheet
execFileSync(process.execPath, [path.join(root, "kit/tools/gen-captions.mjs"), dir], { stdio: "inherit" });
if (!noAudio) execFileSync(process.execPath, [path.join(dir, "src/audio.mjs")], { stdio: "inherit" });
