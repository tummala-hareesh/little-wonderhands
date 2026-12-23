#!/usr/bin/env python3
"""Fill in WORD_TIMES in apps/story-steps/index.html: when each word of a story line starts in its clip.

    node tools/voices/manifest.js story-steps
    tools/voices/.venv/bin/python tools/voices/make_clips.py story-steps
    tools/voices/.venv/bin/python tests/story-steps/word_times.py

Kokoro tells us when it says each word, so this renders every line that lights up on screen once more (same voice,
speed and trimming as make_clips.py) and keeps the start times. Run it after changing or redoing a story line.
"""
import json
import re
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "tools" / "voices"))
import make_clips as mc  # noqa: E402

PAGE = ROOT / "apps" / "story-steps" / "index.html"
LINES = re.compile(r"^(s|who|where|what)-")


def trim_start(x, sr):
    """Seconds make_clips.trim_silence cuts from the front."""
    loud = np.nonzero(np.abs(x) > float(np.max(np.abs(x))) * 10 ** (mc.SILENCE_DB / 20))[0]
    return max(0, loud[0] - int(sr * mc.LEAD_MS / 1000)) / sr


def word_starts(pipe, text, voice, speed):
    audio, starts, offset, new_word = [], [], 0.0, True
    for part in pipe(text, voice=voice, speed=speed):
        for tok in part.tokens or []:
            if new_word and tok.start_ts is not None:
                starts.append(offset + tok.start_ts)
                new_word = False
            if tok.whitespace:
                new_word = True
        new_word = True
        x = np.asarray(part.audio, dtype=np.float32)
        audio.append(x)
        offset += len(x) / mc.KOKORO_SR
    cut = trim_start(np.concatenate(audio), mc.KOKORO_SR)
    return [round(max(0.0, s - cut), 2) for s in starts]


def main():
    from kokoro import KPipeline
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    clips = json.loads((mc.HERE / "out" / "story-steps" / "manifest.json").read_text())["clips"]
    voices = json.loads((mc.HERE / "voices.json").read_text())
    rows = []
    for who in ("girl", "boy"):
        v, lines = voices[who], []
        for name, text in clips.items():
            if not LINES.match(name):
                continue
            starts = word_starts(pipe, text, v["voice"], v["speed"])
            if len(starts) != len(text.split(" ")):
                print(f"{who} {name}: {len(starts)} times for {len(text.split(' '))} words, left out")
                continue
            lines.append(f'    "{name}": {json.dumps(starts)},')
        rows.append(f"  {who}: {{\n" + "\n".join(lines) + "\n  },")
    html = PAGE.read_text()
    block = "const WORD_TIMES = {\n" + "\n".join(rows) + "\n};"
    new, n = re.subn(r"const WORD_TIMES = \{\n.*?\n\};", lambda m: block, html, count=1, flags=re.S)
    if n != 1:
        sys.exit("word_times: no WORD_TIMES table in the page")
    PAGE.write_text(new)
    print(f"wrote times for {sum(r.count('[') for r in rows)} lines")


if __name__ == "__main__":
    main()
