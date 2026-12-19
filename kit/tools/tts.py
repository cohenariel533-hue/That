#!/usr/bin/env python3
"""Local voiceover with Kokoro-82M (Apache-2.0, open weights, runs offline on CPU).

    .venv/bin/python kit/tools/tts.py job.json

job.json: {
  "out_wav": "...", "out_words": "...",
  "voice": "am_michael" | {"am_michael": 0.6, "am_fenrir": 0.4},
  "speed": 1.0, "lead": 0.15,
  "lines": [{"text": "...", "pause_after": 0.35}, ...]
}

Each sentence is synthesised on its own, so sentence boundaries are exact.
Inside a sentence, word times come from phoneme counts, snapped to the
quietest moment near each comma/colon (where Kokoro pauses).
Writes a 24 kHz mono WAV and a word list [{text, start, end, line}] in seconds.
"""
import json
import re
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

MODEL = "/root/.cache/kokoro/kokoro-v1.0.onnx"
VOICES = "/root/.cache/kokoro/voices-v1.0.bin"


def split_sentences(text):
    parts = re.findall(r"[^.?!…]+(?:\.\.\.|[.?!…])*", text)
    return [p.strip() for p in parts if p.strip()]


def voice_style(k, voice):
    if isinstance(voice, str):
        return voice
    total = sum(voice.values())
    return sum(k.get_voice_style(name) * (w / total) for name, w in voice.items())


def rms_frames(x, sr, win=0.02):
    n = int(sr * win)
    m = len(x) // n
    return np.sqrt(np.mean(x[: m * n].reshape(m, n) ** 2, axis=1) + 1e-12), n


def word_times(k, sentence, audio, sr):
    """Phoneme-weighted word spans within one sentence's audio (seconds from 0)."""
    words = sentence.split()
    weights = []
    for w in words:
        core = re.sub(r"[^A-Za-z0-9']", "", w) or w
        ph = k.tokenizer.phonemize(core, "en-us")
        weights.append(max(1, len(re.sub(r"[ˈˌː\s]", "", ph))))
    dur = len(audio) / sr
    # pause-aware: punctuation inside the sentence gets extra weight for its silence
    pause_w = [3.0 if re.search(r"[,:;]$", w) or w.endswith("...") else 0.0 for w in words]
    total = sum(weights) + sum(pause_w)
    spans, acc = [], 0.0
    for w, wt, pw in zip(words, weights, pause_w):
        s = acc / total * dur
        acc += wt
        e = acc / total * dur
        acc += pw
        spans.append([s, e])
    # snap each internal pause to the quietest 20 ms frame near its expected place
    env, hop = rms_frames(audio, sr)
    for i, pw in enumerate(pause_w):
        if not pw or i == len(words) - 1:
            continue
        expect = (spans[i][1] + spans[i + 1][0]) / 2
        lo = max(0, int((expect - 0.35) * sr / hop))
        hi = min(len(env) - 1, int((expect + 0.35) * sr / hop))
        if hi <= lo:
            continue
        j = lo + int(np.argmin(env[lo:hi]))
        # widen to the silent run around j
        thr = env[j] * 3 + 1e-4
        a = j
        while a > lo and env[a - 1] < thr:
            a -= 1
        b = j
        while b < hi and env[b + 1] < thr:
            b += 1
        gap_s, gap_e = a * hop / sr, (b + 1) * hop / sr
        spans[i][1] = gap_s
        spans[i + 1][0] = gap_e
    # make spans monotonic and contiguous-ish
    for i in range(1, len(spans)):
        if spans[i][0] < spans[i - 1][1]:
            spans[i][0] = spans[i - 1][1]
        if spans[i][1] <= spans[i][0]:
            spans[i][1] = spans[i][0] + 0.05
    return words, spans


def main():
    job = json.load(open(sys.argv[1]))
    k = Kokoro(MODEL, VOICES)
    style = voice_style(k, job.get("voice", "am_michael"))
    speed = float(job.get("speed", 1.0))
    sr_out = None
    chunks, words_out, lines_out = [], [], []
    t = float(job.get("lead", 0.15))
    if t > 0:
        chunks.append(None)  # placeholder for lead silence
    for li, line in enumerate(job["lines"]):
        line_start = t
        sents = split_sentences(line["text"])
        for si, sent in enumerate(sents):
            audio, sr = k.create(sent, voice=style, speed=speed, lang="en-us", trim=True)
            sr_out = sr
            audio = audio.astype(np.float32)
            ws, spans = word_times(k, sent, audio, sr)
            for w, (s, e) in zip(ws, spans):
                words_out.append({"text": w, "start": round(t + s, 3), "end": round(t + e, 3), "line": li})
            chunks.append(audio)
            t += len(audio) / sr
            if si < len(sents) - 1:
                gap = 0.55 if sent.endswith("...") else float(line.get("sentence_pause", 0.32))
                chunks.append(np.zeros(int(gap * sr), np.float32))
                t += gap
        lines_out.append({"start": round(line_start, 3), "end": round(t, 3)})
        gap = float(line.get("pause_after", 0.35))
        if li < len(job["lines"]) - 1 or gap > 0:
            chunks.append(np.zeros(int(gap * sr_out), np.float32))
            t += gap
    lead = float(job.get("lead", 0.15))
    if chunks and chunks[0] is None:
        chunks[0] = np.zeros(int(lead * sr_out), np.float32)
    wav = np.concatenate(chunks)
    peak = float(np.max(np.abs(wav)))
    if peak > 0:
        wav = wav * (10 ** (-1.5 / 20) / peak)  # true-peak headroom
    sf.write(job["out_wav"], wav, sr_out, subtype="PCM_16")
    json.dump({"words": words_out, "lines": lines_out, "duration": round(len(wav) / sr_out, 3), "sample_rate": sr_out}, open(job["out_words"], "w"), indent=1)
    print(f"tts: {len(job['lines'])} lines, {len(words_out)} words, {len(wav) / sr_out:.2f}s -> {job['out_wav']}")


if __name__ == "__main__":
    main()
