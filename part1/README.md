# Part 1: "Can AI glitch the universe?"

Vertical 1080×1920, 30 fps, 50 s. Rendered file: [`../out/part1.mp4`](../out/part1.mp4).
Stills to review: [`../out/stills/`](../out/stills/) (0:01, 0:06 thumbnail, 0:28, 0:38).

This render is the **silent timing draft**: no voiceover yet, but captions, the coded chiptune
bed and 8-bit effects are in. Integrated loudness is about −23 LUFS, which leaves room for the voice.

## Files

| File | What |
| --- | --- |
| `src/script.mjs` | **Cue sheet**: VO lines and times, amber key words, SFX cues, music sections |
| `src/world.js` | The 3D shot list (23 shots, none longer than 3 s), built on `kit/world` |
| `src/audio.mjs` | Writes `assets/audio/music.wav` and `sfx.wav` from the cue sheet |
| `compositions/world.html` | Three.js canvas (270×480, nearest-neighbour upscale) |
| `compositions/hud.html` | PART tag, achievements, title cards, clocks, menu |
| `compositions/captions.html` | **Generated** from the cue sheet; don't hand-edit |
| `compositions/finish.html` | CRT scanlines, vignette and rolling bar |

## Rebuild and render

```bash
npm run build:part1     # bundle the world, regenerate captions and audio
npm run check:part1     # HyperFrames check against the Shorts safe zone
npm run render:part1    # build + render to out/part1.mp4 (about 2.5 min here)
```

## Adding the ElevenLabs voiceover

1. Put the file at `part1/assets/voiceover.mp3`.
2. Transcribe it for word timings:
   `scripts/hf.sh part1 transcribe assets/voiceover.mp3 --model small.en`, which writes `assets/transcript.json`.
   `gen-captions` then uses the real word times automatically.
3. Move each line's `start`/`end` in `src/script.mjs` (and any shot or SFX that should land on a word)
   to match the speech, then add the voice track to `index.html`:
   `<audio id="voice" src="assets/voiceover.mp3" data-start="0" data-track-index="4" data-volume="1"></audio>`
4. Under the voice, drop the music to about 0.5 (`data-volume` on `#music`), then rebuild and render.
   Aim for −16 to −14 LUFS overall.

## Posting

- **Title:** Can AI glitch the universe? (Part 1/3)
- **Caption:** A superintelligent AI has beaten every level except one: time travel. Glitch or no glitch? 👇 #physics #ai #timetravel #philosophy #shorts
- **Pinned comment:** Part 2: an AI that knows your next move. Follow so you don't miss it.
- **Thumbnail:** `out/stills/part1-0m06s-thumbnail.png` (the locked achievement)
