# That: Shorts animation studio

Animation studio for vertical YouTube Shorts (**1080×1920, 30 fps**), built on
[HyperFrames](https://hyperframes.heygen.com) (HTML + GSAP + Three.js rendered to MP4).

## Episodes

| Part | Project | Output |
| --- | --- | --- |
| 1: Can AI glitch the universe? | [`part1/`](part1/README.md) | [`out/part1.mp4`](out/part1.mp4) |
| Test: glowing shape | `test-short/` | `test-short/renders/test-short.mp4` |

## The kit (reusable across parts)

| Path | What |
| --- | --- |
| `kit/world/ps1.js` | PS1 look: low-res render target, vertex snapping, Bayer dithering + 15-bit quantise, edge chromatic fringing, glitch slices, flashes; seeded RNG; pixel/text/sprite textures; HyperFrames seek driver |
| `kit/world/actors.js` | The crystal (the AI), the invisible wall (+ seam), floating island, void grid, rocket, speed lines, Earth, stars, town, pixel people, party room |
| `kit/hud/kit.css`, `kit.js` | Achievement popups, locked card, title cards, chips, clocks, menu buttons, captions, CRT finish; GSAP helpers (toast, pop, shake, glitch, blink, pixel-art icons) |
| `kit/audio/synth.mjs` | Deterministic 8-bit synth (square/triangle/noise) + SFX library (bonk, chime, fanfare, glitch, whoosh, corrupt, sad note, blip, tick, charge) + WAV writer |
| `kit/tools/build.mjs` | Builds a part: syncs the kit into it, bundles its world with esbuild, generates captions and audio |
| `kit/tools/gen-captions.mjs` | Cue sheet (or a `transcript.json`) → captions composition |
| `kit/tools/tts.py`, `gen-voice.mjs` | Local narrator (Kokoro-82M, open weights): script → voiceover WAV, word times, draft→voice anchors |
| `kit/tools/warp.mjs` | Draft→voice time map (Node and the browser `window.PartWarp`, with a GSAP timeline wrapper) |
| `kit/tools/master.mjs` | Masters a render's audio to −14 LUFS / −1.5 dBTP (gain + peak limiter), video copied |

New part: copy `part1/` to `part2/`, rewrite `src/script.mjs` and `src/world.js`, then run `node kit/tools/build.mjs part2`.

## Setup

```bash
npm install        # ffmpeg-static, ffprobe-static, gsap, three, esbuild, Press Start 2P
npm run doctor     # FFmpeg, FFprobe and Chrome should all be ok
```

`scripts/hf.sh <project> <command>` runs the HyperFrames CLI (pinned to 0.10.49, override with `HF_VERSION`).
It points it at the npm FFmpeg/FFprobe and at `$CHROME_PATH`.

Skills: HyperFrames (`heygen-com/hyperframes`) and GSAP (`greensock/gsap-skills`) are in `.claude/skills/`,
with versions pinned in `skills-lock.json`.
