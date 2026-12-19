# That — Shorts animation studio

Animation studio for vertical YouTube Shorts (**1080×1920, 30 fps**), built on
[HyperFrames](https://hyperframes.heygen.com) (HTML + GSAP rendered to MP4).

## Layout

| Path | What |
| --- | --- |
| `.claude/skills/` | HyperFrames skills (`heygen-com/hyperframes`) and GSAP skills (`greensock/gsap-skills`), pinned in `skills-lock.json` |
| `scripts/hf.sh` | HyperFrames launcher: wires in FFmpeg/FFprobe from npm and Chrome from `$CHROME_PATH` |
| `test-short/` | HyperFrames project (portrait): the 5 s "IT CAN'T DO THIS" test |
| `test-short/renders/test-short.mp4` | The rendered test |

## Setup

```bash
npm install        # ffmpeg-static, ffprobe-static, gsap
npm run doctor     # FFmpeg, FFprobe and Chrome should all be ok
```

`scripts/hf.sh` sets `HYPERFRAMES_FFMPEG_PATH` / `HYPERFRAMES_FFPROBE_PATH` from the
`ffmpeg-static` / `ffprobe-static` packages and `HYPERFRAMES_BROWSER_PATH=$CHROME_PATH`, then
runs the CLI pinned to HyperFrames 0.10.49 (override with `HF_VERSION=…`).

## Working on a short

```bash
scripts/hf.sh <project> check --safe-zone shorts
scripts/hf.sh <project> snapshot --at 1,2,3
scripts/hf.sh <project> render --quality delivery --fps 30 -o renders/<name>.mp4
```

New short: `scripts/hf.sh . init <name> --skip-skills --resolution portrait --non-interactive`.

GSAP is vendored per project at `assets/vendor/gsap.min.js` (copied from the `gsap` npm package),
so renders don't depend on a CDN.
