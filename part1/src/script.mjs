// Part 1 cue sheet: the single source of timing for captions and sound.
// Times are seconds. When a real voiceover arrives, replace `lines[].words`
// timings with the transcript (kit/tools/gen-captions.mjs reads either).

export const meta = {
  id: "part1",
  title: "Can AI glitch the universe? (Part 1/3)",
  duration: 50,
  fps: 30,
};

// Voiceover lines (draft timings from the script). `key` words render amber.
export const lines = [
  { start: 0.15, end: 1.95, text: "This AI is trying to glitch the universe.", key: ["glitch", "universe"] },
  { start: 2.05, end: 4.95, text: "It's smarter than every human combined. It already beat the game.", key: ["smarter", "beat"] },
  { start: 5.1, end: 7.9, text: "There's one achievement left.", key: ["one"] },
  { start: 8.05, end: 11.95, text: "Every speedrunner knows: games have rules, and rules have exploits.", key: ["rules", "exploits"] },
  { start: 12.05, end: 15.95, text: "First, go forward in time. Move fast enough, and time slows down for you.", key: ["forward", "slows"] },
  { start: 16.05, end: 18.95, text: "That one's real. Astronauts actually age a tiny bit slower.", key: ["real", "slower"] },
  { start: 19.05, end: 25.95, text: "Now go backwards. Stop your grandparents from meeting, and you're never born. So who went back?", key: ["backwards", "never", "born", "who"] },
  { start: 26.05, end: 30.85, text: "Stephen Hawking once threw a party for time travelers, and only sent the invitations after it ended.", key: ["Hawking", "party", "after"] },
  { start: 32.15, end: 33.9, text: "Nobody came.", key: ["Nobody"] },
  { start: 34.05, end: 41.9, text: "But we haven't read the whole rulebook. A mind this smart might find a glitch we can't see.", key: ["rulebook", "glitch"] },
  { start: 42.05, end: 45.9, text: "Or prove there isn't one. Comment: glitch, or no glitch?", key: ["prove", "glitch", "no"] },
  { start: 46.05, end: 49.9, text: "So until it finds one...", key: ["finds"] },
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
