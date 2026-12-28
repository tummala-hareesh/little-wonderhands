<h1 align="center">🖐️ Little Wonderhands</h1>

<p align="center">
  <b>Talking games for curious kids, ages 3 to 6.</b><br>
  Play a little. Then put the screen down and do it for real.
</p>

<p align="center">
  <a href="https://little-wonderhands.vercel.app/micro-apps/"><b>▶️ Play now</b></a> ·
  <a href="docs/games.md">🎮 The games</a> ·
  <a href="docs/development.md">🛠️ Develop</a> ·
  <a href="docs/deploy.md">🚀 Deploy</a>
</p>

<p align="center">
  <img src="docs/images/hub.png" alt="The playroom: a big picture tile for every game" width="200">
  <img src="docs/images/shape-friends.png" alt="Shape Friends: a question about shapes" width="200">
  <img src="docs/images/number-pals.png" alt="Number Pals: counting" width="200">
  <img src="docs/images/story-steps.png" alt="Story Steps: a page of a story" width="200">
</p>

## ✨ What it is

22 small games that talk, so a child who can't read yet can play alone. Big pictures, big buttons, kind words.

| | | |
|---|---|---|
| 1️⃣ | **Spark** | A short game makes a child curious. |
| 2️⃣ | **Continue** | Ideas to talk about, find and make together. |
| 3️⃣ | **Practise** | Free one-page prints, and a paperback for those who want more. |

## 🎮 The games

| Topic | Games |
|---|---|
| 🔤 Letters and stories | ✏️ Letter Friends · 🐱 Word Pictures · 📖 Story Steps |
| 🔢 Numbers and shapes | 🐞 Number Pals · 🔺 Shape Friends · 🦢 Paper Pals · 🦓 Pattern Parade · 📏 Measure Mates · 🐻 Sorting Bears · 🪙 Coin Buddies |
| 🌱 Nature and science | 🐿️ Animal Explorers · 🐸 Animal Detectives · ☁️ Cloud Makers · 🌱 Nature Keepers · 🔬 Test It Lab |
| 🧭 The world and coding | 🌍 World Explorer · 🚦 Sign Spotters · 🚒 Town Helpers · 🐰 Bunny Hops |
| 💛 Body and feelings | 🧸 Feeling Friends · 💃 Move Makers · 🥦 Healthy Heroes |

👉 [What a child does in each game](docs/games.md) · [How they link to Ontario's 2026 Kindergarten program](docs/ontario-kindergarten-checklist.md)

## 🎚️ Three levels

Every game has **Easy**, **Medium** and **Hard**. Hard adds a new idea, still with no reading needed.
A grown-up picks: hold ⚙️ in a game for that game, or in the playroom for all of them.
[What's new on Hard](docs/games.md)

## 🤝 Our promises

- 🔒 **Private.** No accounts, ads, tracking or analytics. Nothing a child does leaves the device.
- 🚪 **No way out by accident.** No outside links where a child can tap.
- ✈️ **Works offline.** Download it and open `index.html`.
- 👂 **No reading needed.** Everything important is a picture or a sound.
- ♿ **For every child.** Big targets, keyboard and screen-reader support, calm motion.
- 💬 **Always kind.** "Try again!", never "Wrong!".

## 👋 For grown-ups

- ⚙️ **Settings:** press and hold the gear for 2 seconds. Pick a girl or boy voice, Easy, Medium or Hard, or evening colours.
- 🖨️ **Prints and ideas:** open [Practise it together](https://little-wonderhands.vercel.app/practise-it-together/).
- 📚 **Printable booklets:** browse [free activity booklets](printables/index.html) about pets, builders, dinosaurs, ocean life, bugs, community helpers, space, shopping, weather and backyard nature.
- 🏡 **Using it at home:** start with the [welcome page](https://little-wonderhands.vercel.app/).
- ⬇️ **Offline copy:** Code → Download ZIP → unzip → open `index.html`.

## 🛠️ For developers

One HTML file per game. No build step, no runtime dependencies.

```bash
npm install                       # once
npx playwright install chromium firefox webkit   # once
npm run serve                     # http://127.0.0.1:4173/
npm test                          # every test, desktop and phone
```

| Guide | What's in it |
|---|---|
| 🎮 [Games](docs/games.md) | Every game, and the rules they share |
| 🛠️ [Development](docs/development.md) | Files, tests, adding content, voices, prints or a new game |
| 🚀 [Deploy](docs/deploy.md) | How a merged pull request goes live on Vercel and GitHub Pages |
| 🔁 [Learning loop](docs/learning-loop.md) | Why the games lead away from the screen |
| 🎙️ [Voices](tools/voices/README.md) | Making the voice clips |

## 🖨️ Printable booklets

Each booklet is a self-contained HTML page with an A4 print layout and a **Print / Save PDF** button. Browse them at [`printables/index.html`](printables/index.html). Booklet content and the matching static pages are maintained in [`tools/printables.js`](tools/printables.js); after editing the source, run `node tools/printables.js` to regenerate the pages.

## 💡 Contributing

Ideas, bug reports and pull requests are welcome. Please keep our promises and run `npm test` first.

## 📄 Licence

None chosen yet, so all rights are reserved. Want to reuse something? Open an issue and ask.
