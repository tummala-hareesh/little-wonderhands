# 🎙️ Voice clips

Makes every game's **girl** (`audio/`) and **boy** (`audio-m/`) clips with
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0, no graphics card needed). It runs on your computer only.
Nothing here is published, and the games just play the finished `.wav` files.

> Kokoro has no child voices. "Girl" and "boy" are a bright, friendly female and male voice, set in `voices.json`.

## 🧰 Set up (once)

```bash
cd tools/voices
uv venv --python 3.12 .venv          # Kokoro does not support Python 3.13 yet
VIRTUAL_ENV=$PWD/.venv uv pip install --index-url https://download.pytorch.org/whl/cpu torch   # ~200 MB, not ~3 GB
VIRTUAL_ENV=$PWD/.venv uv pip install -r requirements.txt
```

The first run downloads the model (about 330 MB). After that it works offline.

## 🎬 Make clips

```bash
node tools/voices/manifest.js <id>                                    # reads the words from the game
tools/voices/.venv/bin/python tools/voices/make_clips.py <id>         # makes only the missing clips
```

`<id>` is a game's folder name, or `hub` for the game names in the playroom.

| Add | To |
|---|---|
| `--only n-3 p-0` | make just these clips |
| `--force` | redo clips that exist, **hand recordings too** |
| `--skip ipa-` | protect clips, even with `--force`. A final `-` means "starts with"; without it, one exact name |
| `--audition` | hear the first clips in every candidate voice |

> ⚠️ **Word Pictures' letter sounds are recorded by hand.** Always use `make_clips.py word-pictures --force --skip ipa-`,
> then check that `git diff --stat` shows no `ipa-*` files. A `--skip` that matches nothing stops the run before it writes.

## 👂 Listen

Open `tools/voices/out/<id>/listen.html`: every clip in both voices, and the sentences the game builds from them. Then play a
full round in each voice.

## ➕ A new game

1. Add `tests/<id>/clips.js` with `TABLES`, `allClips(C)` and, if you like, `SAMPLES` for the listen page.
2. Make the game's clips, then the `hub` ones for its name.
3. Set `CLIPS_RECORDED = true` in the game, and remove `clips: false` from its `APPS` entry.

The words come from the game's own `clipText()`, so clips, on-screen text and tests can't drift apart.

## 🔁 Change the voices

Listen with `--audition` (it writes `out/<id>/audition/audition.html`), put your pair in `voices.json`, then run every game again
with `--force` (and `--skip ipa-` for Word Pictures).

## ✅ Test

```bash
tools/voices/.venv/bin/pytest tools/voices        # no model needed
```

Clips are 16-bit mono at 22,050 Hz, trimmed and evened out to -1 dBFS.
