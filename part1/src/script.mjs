// Part 1 cue sheet: the single source of timing for captions, sound and the voice.
// `draft` is where each script row starts on the draft timeline that the shots,
// HUD and sound are choreographed on. kit/tools/gen-voice.mjs speaks the lines
// with a local Kokoro voice and writes src/timing.json; the build then stretches
// the draft timeline so every row starts on its spoken line.
import fs from "node:fs";

const timingPath = new URL("./timing.json", import.meta.url);
export const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, "utf8")) : null;

export const meta = {
  id: "part1",
  title: "Can AI glitch the universe? (Part 1/3)",
  draftDuration: 50,
  duration: timing ? timing.duration : 50,
  fps: 30,
};

// Narrator: Kokoro-82M (open weights, Apache-2.0), run locally. No account needed.
export const voice = { voice: "am_michael", speed: 1.1, lead: 0.55 };

// Script v2, written to be understood on first watch. `key` words render amber.
// start/end are the draft timings, used only when there is no voice yet.
export const lines = [
  { draft: 0, start: 0.5, end: 1.95, pause_after: 0.3,
    // the hit plays in real time; the push-in starts on "smarter"
    fixed: [[0.35, 0.35], [0.7, 0.7]], beats: [[1.2, "smarter", -0.15]],
    text: "This AI just hit a wall. And it's smarter than all of humanity.", key: ["wall", "smarter"] },
  { draft: 2, start: 2.05, end: 4.95, pause_after: 0.3,
    beats: [[3.2, "built", -0.1]],
    text: "It cured every disease. It built a city on Mars.", key: ["disease", "Mars"] },
  { draft: 5, start: 5.1, end: 7.9, pause_after: 0.35,
    text: "Only one thing is still locked: traveling back in time.", key: ["locked", "back"] },
  { draft: 8, start: 8.05, end: 11.95, pause_after: 0.3,
    text: "So it does what gamers do. It hunts for a glitch in the rules.", key: ["gamers", "glitch"] },
  { draft: 12, start: 12.05, end: 15.95, pause_after: 0.3,
    text: "Going forward is easy. Fly close to light speed, and your clock ticks slower than Earth's.", key: ["forward", "slower"] },
  { draft: 16, start: 16.05, end: 18.95, pause_after: 0.35,
    text: "That's real. Astronauts come home from space a tiny bit younger.", key: ["real", "younger"] },
  { draft: 19, start: 19.05, end: 25.95, pause_after: 0.35,
    beats: [[21.4, "Stop", -0.1], [23.7, "never", -0.3]],
    text: "But going back breaks the game. Stop your grandparents from meeting, and you're never born. So who stopped them?", key: ["breaks", "never", "born", "who"] },
  { draft: 26, start: 26.05, end: 30.85, pause_after: 1.25, silenceDraft: 31,
    beats: [[28.6, "sent", -0.15]],
    text: "Stephen Hawking tested it. He threw a party for time travelers, and sent the invitations after it was over.", key: ["Hawking", "party", "after"] },
  { draft: 32, start: 32.15, end: 33.9, pause_after: 0.45,
    text: "Nobody came.", key: ["Nobody"] },
  { draft: 34, start: 34.05, end: 41.9, pause_after: 0.35,
    beats: [[39.4, "glitch", -0.15]],
    text: "Maybe the past is locked for good. Or maybe there's a glitch we're not smart enough to see.", key: ["locked", "glitch", "see"] },
  { draft: 42, start: 42.05, end: 45.9, pause_after: 0.3,
    text: "So what do you think? Glitch, or no glitch?", key: ["Glitch", "no"] },
  { draft: 46, start: 46.05, end: 49.9, pause_after: 0.3,
    tail: 2.0, // the charge shot keeps its real speed so the loop stays seamless
    text: "Because if there is one... this AI will find it.", key: ["find"] },
];

// Sound effect cues: [time, name, options]
export const sfx = [
  [0.35, "bonk"],
  [2.25, "chime", { root: 72 }],
  [3.45, "chime", { root: 74 }],
  [8.05, "glitch", { seed: 1 }],
  [8.6, "glitch", { seed: 2, len: 0.2 }],
  [9.35, "glitch", { seed: 3 }],
  [9.62, "boing", { f: 520 }],
  [10.0, "boing", { f: 600 }],
  [10.32, "boing", { f: 680 }],
  [10.7, "glitch", { seed: 4 }],
  [11.25, "glitch", { seed: 5, len: 0.25 }],
  [12.3, "ignite"],
  [12.42, "whoosh", { dur: 1.5 }],
  [14.0, "whoosh", { dur: 0.9, up: false }],
  [16.2, "fanfare"],
  [21.85, "thud"],
  [23.9, "corrupt", { dur: 2.0 }],
  [28.6, "whoosh", { dur: 0.5, up: false, vol: 0.25 }],
  [32.2, "sadnote"],
  [42.35, "blip", { f: 880 }],
  [43.2, "blip", { f: 660 }],
  [44.25, "blip", { f: 880 }],
  [45.15, "blip", { f: 660 }],
  [46.1, "charge", { end: 50.0 }],
];
// Clock ticks during the two-clock HUD (fast Earth, slow ship).
for (let t = 12.85; t < 15.95; t += 0.2) sfx.push([+t.toFixed(3), "tick", { f: 1800, vol: 0.18 }]);
for (let t = 12.9; t < 15.95; t += 0.6) sfx.push([+t.toFixed(3), "tick", { f: 900, vol: 0.28 }]);

// Music sections for the chiptune bed: [start, end, kind]
export const music = [
  [0.35, 5.0, "groove"],
  [5.0, 8.0, "hum"],
  [8.0, 12.0, "groove-stutter"],
  [12.0, 19.0, "groove-bright"],
  [19.0, 26.0, "groove-warp"],
  [26.0, 31.0, "party-muffled"],
  // 31.0–34.0 : total silence, then one sad note (sfx)
  [34.0, 42.0, "build"],
  [42.0, 46.0, "menu"],
  [46.0, 50.0, "groove-tense"],
];
