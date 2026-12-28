# 🛠️ Development

One HTML file per game. No build step, no runtime dependencies. Edit, refresh, done.

## 🚀 Start

You need Node 20+ and Python 3.

```bash
npm install
npx playwright install chromium firefox webkit
npm run serve                             # http://127.0.0.1:4173/
npm test                                  # everything
npx playwright test tests/word-pictures   # one game
```

## 🗂️ Where things are

| Path | What it is |
|---|---|
| `index.html` | 👋 The welcome page |
| `micro-apps/` | 🏠 The playroom. Its `APPS` table lists every game. |
| `practise-it-together/` | 🖨️ Prints and ideas for every game, for grown-ups |
| `build-it-for-real/` | 🔨 A page for every project, made by `tools/build-it-for-real.js` ([how](../tools/build-it-for-real/README.md)) |
| `about/` | 🏡 The project and who makes it |
| `apps/<id>/` | 🎮 A game: `index.html`, `audio/` (girl), `audio-m/` (boy), `extras/` (grown-ups page and prints) |
| `grownups/`, `welcome/` | ↪️ Old addresses that forward |
| `hub/` | 🔤 Game-name clips, the Buddy helper and its answers (`answers.js`), the catalogue, which prints show |
| `books/` | 📚 Paperback interiors (not published) |
| `tests/` | ✅ One folder per game, plus shared checks |
| `tools/` | 🔧 Voices, books, catalogue, and `build-site.sh`, which decides what is published |

## 📏 House rules

- 🔒 No tracking, accounts, ads or data collection.
- 🚪 No outside links where a child can tap.
- 👯 Every spoken clip exists in **both** voices, with the same filename.
- 🧩 Blocks marked "the same in every game" must stay identical. The tests compare them.
- ♿ Buttons are at least 44 px, and everything works by keyboard and with reduced motion.

## ➕ Add content

Content lives in tables at the top of each game's script. You rarely need to touch the logic.

1. Edit the table, for example `WORDS` in Word Pictures or `OBJECTS` in Shape Friends.
2. Make the voice clips:
   ```bash
   node tools/voices/manifest.js <id>
   tools/voices/.venv/bin/python tools/voices/make_clips.py <id>
   ```
3. Run `npx playwright test tests/<id>`. It names anything that's missing.

> ⚠️ Word Pictures' letter sounds (`ipa-*`) are recorded by hand. Always add `--skip ipa-` when you use `--force`.

More in the [voices guide](../tools/voices/README.md).

## 🎮 Add a game

1. Copy the closest game to `apps/<id>/`. Keep its 🏠 button and shared blocks.
2. Add it to `APPS` in `micro-apps/index.html`, with a picture emoji:
   ```js
   { id: "<id>", href: "apps/<id>/index.html", e: "🦉", name: "Owl Counting",
     say: "Owl Counting! Count with me!", ages: "3–5", skills: "Counting to 10", extras: false }
   ```
3. Make its clips and its name clip: the two commands above, with `<id>` and then with `hub`.
4. Add `tests/<id>/`, starting from a similar game's tests.
5. Run `node tools/catalogue.js` and `node tools/build-it-for-real.js`, then `npm test`.

## 🖨️ Add prints, ideas and a book

A game's grown-ups page is `apps/<id>/extras/index.html`. It has four tables:

| Table | What it holds |
|---|---|
| `PRINTS` | One-page prints, `print-*.html`, for Letter and A4. `hub/extras-config.js` sets which ones show, and their order. |
| `ACTIVITIES` | Things to do together: 3 steps, 3 things to say, a cost band |
| `CRAFTS` | Things to build for real. Run `node tools/build-it-for-real.js` after a change: each has its own page |
| `BOOK` | The paperback, made with `node tools/book.js <id>` |

- 🚫 Nothing small enough to choke on. Never a price, only the bands $, $$ and $$$.
- 🔗 Amazon links are plain: no affiliate tag, no tracking.
- 📖 A source's site must be in `REFERENCE_HOSTS` (`tests/extras/rules.js`). Open the page and check it first.
- 🔄 Then run `node tools/catalogue.js`, so the grown-ups page and Buddy know about it.

Once it has all that, set `extras` in `APPS` to the page's path.

## ✅ What the tests check

Real rounds in a real browser: right and wrong answers, hints, keyboard, swipes, small screens, evening colours, missing
clips, `file://`. Sound is silent, chance is seeded and the network is blocked, so runs repeat exactly.

🚀 Ready to ship? See [Deploy](deploy.md).
