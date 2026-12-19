# Part 1: "Can AI glitch the universe?"

Vertical 1080×1920, 30 fps, 57.6 s, narrated. Rendered file: [`../out/part1.mp4`](../out/part1.mp4).
Stills: [`../out/stills/`](../out/stills/) (the hit, the locked-achievement thumbnail, the party, the map edge).

## Script (v2)

1. This AI just hit a wall. And it's smarter than all of humanity.
2. It cured every disease. It built a city on Mars.
3. Only one thing is still locked: traveling back in time.
4. So it does what gamers do. It hunts for a glitch in the rules.
5. Going forward is easy. Fly close to light speed, and your clock ticks slower than Earth's.
6. That's real. Astronauts come home from space a tiny bit younger.
7. But going back breaks the game. Stop your grandparents from meeting, and you're never born. So who stopped them?
8. Stephen Hawking tested it. He threw a party for time travelers, and sent the invitations after it was over.
9. Nobody came.
10. Maybe the past is locked for good. Or maybe there's a glitch we're not smart enough to see.
11. So what do you think? Glitch, or no glitch?
12. Because if there is one... this AI will find it.

## Voice and timing

- **Narrator:** [Kokoro-82M](https://github.com/thewh1teagle/kokoro-onnx) (open weights, Apache-2.0), voice
  `am_michael` at 1.1× speed, run locally on CPU. No account, key or payment needed.
- `npm run voice:part1` (`kit/tools/gen-voice.mjs` → `kit/tools/tts.py`) speaks `src/script.mjs` and writes
  `assets/voiceover.wav`, word times in `assets/transcript.json`, and `src/timing.json`.
- Shots, HUD and sound are choreographed on a 50 s **draft** timeline. `timing.json` holds anchors
  (draft second → voice second): every script row starts on its spoken line, `beats` pin moments to
  words ("smarter", "built", "Stop", "never", "sent", "glitch"), and `fixed`/`tail` keep the wall hit
  and the looping charge at real speed. The build writes `assets/warp.js` from them. Inside each shot
  the action runs at real speed and the camera move fills the stretched shot.
- Captions use the real word times. Music ducks about 6 dB under the voice.
- **Levels:** voice −22.8 LUFS, music 14.4 dB under it, SFX 7.4 dB under it. The mix is then mastered
  (`kit/tools/master.mjs`: one gain plus a peak limiter) to **−14.1 LUFS, −1.5 dBTP**.

Setup for the voice (once): `python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile`,
then put `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the kokoro-onnx GitHub release
`model-files-v1.0` in `~/.cache/kokoro/`.

## Files

| File | What |
| --- | --- |
| `src/script.mjs` | **Cue sheet**: VO lines, voice, beat anchors, amber key words, SFX cues, music sections |
| `src/timing.json` | **Generated** by the voice step: line/word times and draft→voice anchors |
| `src/world.js` | The 3D shot list (26 shots in draft time), built on `kit/world` |
| `src/audio.mjs` | Writes `assets/audio/music.wav` and `sfx.wav` from the cue sheet |
| `compositions/world.html` | Three.js canvas (270×480, nearest-neighbour upscale) |
| `compositions/hud.html` | PART tag, achievements, title cards, clocks, menu |
| `compositions/captions.html` | **Generated** from the cue sheet; don't hand-edit |
| `compositions/finish.html` | CRT scanlines, vignette and rolling bar |

## Rebuild and render

```bash
npm run build:part1     # bundle the world, regenerate captions and audio
npm run check:part1     # HyperFrames check against the Shorts safe zone
npm run voice:part1     # (re)speak the script after editing lines
npm run render:part1    # build + render + master to out/part1.mp4 (about 3.5 min here)
```

## Posting

- **Title:** Can AI glitch the universe? (Part 1/3)
- **Caption:** A superintelligent AI has beaten every level except one: time travel. Glitch or no glitch? 👇 #physics #ai #timetravel #philosophy #shorts
- **Pinned comment:** Part 2: an AI that knows your next move. Follow so you don't miss it.
- **Thumbnail:** `out/stills/part1-locked-thumbnail.png` (the locked achievement)
