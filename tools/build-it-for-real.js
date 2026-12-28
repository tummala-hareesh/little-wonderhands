// Writes build-it-for-real/ (Build it together): one page with a card for each game, laid out like Do it together, and one
// page for each project.
//   node tools/build-it-for-real.js                 write the pages
//   node tools/build-it-for-real.js --check         exit 1 if they are out of date
//   node tools/build-it-for-real.js --prompts FILE  the AI picture prompts, with copy buttons (for the owner, not on the site)
// Project text comes from CRAFTS in each game's extras page; times, talk and safety from tools/build-it-for-real/projects.js.
// Pictures: build-it-for-real/pictures/<game>-<project>-<main|1|2…>.<photo|ai>.webp (put there by
// tools/build-it-for-real-pictures.py). A photo beats an AI picture, which beats a drawing.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { slug } = require("./catalogue.js");
const logo = require("../tests/brand/logo.js");
const siteMenu = require("./site-menu.js");
const { PROJECTS, STYLE } = require("./build-it-for-real/projects.js");
const { DRAWINGS } = require("./build-it-for-real/drawings.js");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "build-it-for-real");
const COLOURS = ["#ffd23f", "#4cc9f0", "#06d6a0", "#ff9f1c", "#c6a8ff", "#ffa8bd"]; // the playroom's TILE_COLORS
const WHO = { g: "Grown-up", c: "Child", b: "Together" };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function between(html, from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`no "${from}" block`);
  return html.slice(a, b + to.length);
}
function table(html, name) {
  const m = html.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\]);`));
  if (!m) throw new Error(`no ${name} table`);
  return vm.runInNewContext(`(${m[1]})`);
}

/** Every game with its projects, ready to draw. */
function games() {
  return table(read("micro-apps", "index.html"), "APPS").filter((a) => a.extras).map((a, i) => {
    const html = read(a.extras), prints = table(html, "PRINTS"), folder = path.posix.dirname(a.extras) + "/";   // from the site root
    const projects = table(html, "CRAFTS").map((c) => {
      const id = slug(c.name), plan = (PROJECTS[a.id] || {})[id] || null, print = prints.find((p) => p.name === c.from);
      if (plan && (plan.min.length !== c.steps.length || plan.who.length !== c.steps.length || plan.shots.length !== c.steps.length + 1)) {
        throw new Error(`${a.id}/${id}: projects.js doesn't match its ${c.steps.length} steps`);
      }
      return { ...c, id, key: `${a.id}-${id}`, plan, print: print ? { name: print.name, href: folder + print.href } : null };
    });
    for (const id of Object.keys(PROJECTS[a.id] || {})) if (!projects.some((p) => p.id === id)) throw new Error(`projects.js: no project ${a.id}/${id}`);
    return { id: a.id, e: a.e, name: a.name, ages: a.ages, k: a.k, words: [a.name, a.skills, ...a.find, ...projects.map((p) => p.name)].join(" "), colour: COLOURS[i % COLOURS.length], projects,
      grownups: `${folder}index.html` };
  });
}

/** Which picture a spot shows: { kind: "photo" | "ai" | "drawing" | "none", file? } */
function pictureFor(project, spot) {
  for (const kind of ["photo", "ai"]) {
    const file = `${project.key}-${spot}.${kind}.webp`;
    if (fs.existsSync(path.join(SRC, "pictures", file))) return { kind, file };
  }
  return { kind: DRAWINGS[project.key] ? "drawing" : "none" };
}
const TAGS = { photo: "", ai: "AI picture", drawing: "Drawing", none: "Picture to come" };
function picture(g, p, n, link, first) {
  const spot = n ? String(n) : "main", got = pictureFor(p, spot), what = n ? `Step ${n}: ${p.steps[n - 1]}` : `The finished project: ${p.name}`;
  const inner = got.file ? `<img src="${link.picture(got.file)}" alt="${esc(what)}" width="1200" height="900"${first ? "" : ' loading="lazy"'}>`
    : got.kind === "drawing" ? `<svg viewBox="0 0 400 300" role="img" aria-label="${esc(what)}">${DRAWINGS[p.key][n]}</svg>`
    : `<div class="big" style="background:${n ? g.colour : "var(--card)"}" aria-hidden="true">${p.e}</div>`;
  // On phones the spot is square: the drawing's own sky and table carry on above and below it.
  const sky = got.kind === "drawing" ? ` style="background:linear-gradient(${DRAWINGS[p.key][n].match(/fill="(#\w+)"/)[1]} 70%,#f3d9a4 70%)"` : "";
  return `<div class="pic"${sky}>${inner}${TAGS[got.kind] ? `<span class="tag">${TAGS[got.kind]}</span>` : ""}</div>`;
}

const top = (link) => `${siteMenu.menu(link.root, "build")}\n`;
const footer = (link) => `<footer><a class="btn" href="${link.root}index.html#questions">Questions, answered</a>
<p class="note">No accounts. No tracking. Nothing leaves this device.</p></footer>`;
const EVENING = `<div class="chips">${[["off", "Off"], ["on", "On"], ["auto", "Match device"]].map(([id, name]) => `<button type="button" class="chip" data-evening-choice="${id}" aria-pressed="${id === "off"}">${name}</button>`).join("")}</div>`;

// The first page looks like Do it together: its styles, topics and step pictures are read from that page.
const TOGETHER = () => read("practise-it-together", "index.html");
const HOW = [["do", "Pick", "side by side"], ["print", "Gather", "you"], ["build", "Build", "side by side"], ["do", "Talk", "side by side"]];
const topicsOf = (g, topics) => topics.filter((t) => g.k.some((k) => t.codes.some((c) => c.endsWith(".") ? k.startsWith(c) : k === c)));
const agesOf = (g) => { const [a, b = a] = g.ages.split("–").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => String(a + i)); };

function homePage(list, link) {
  const page = TOGETHER(), topics = table(page, "TOPICS").filter((t) => list.some((g) => topicsOf(g, [t]).length)), steps = table(page, "STEPS");
  const art = (id) => `<span class="ico ${id}"><svg viewBox="0 0 48 48" aria-hidden="true">${steps.find((s) => s.id === id).art}</svg></span>`;
  const chips = (group, name, options) => `<fieldset><legend>${name}</legend><div class="chips">${options.map(([id, words]) =>
    `<button type="button" class="chip" data-group="${group}" data-id="${id}" aria-pressed="false">${words} <i></i></button>`).join("")}</div></fieldset>`;
  return `${top(link)}<header class="top"><div class="wrap hero"><div><p class="kick">Build it together</p><h1>What shall we build?</h1></div>
<ol class="path" aria-label="Four steps, in order">${HOW.map(([id, name, who]) => `<li>${art(id)}<span><b>${name}</b><small>${who}</small></span></li>`).join("")}</ol></div></header>
<nav class="jump" aria-label="On this page"><div class="wrap"><a href="#find">Projects</a><a href="#safe">Stay safe</a><a href="#device">Device</a></div></nav>
<main class="wrap">
<section id="find" aria-labelledby="findTitle"><h2 id="findTitle">Find something to build</h2>
<label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15.5 15.5L21 21"/></svg><input id="q" type="search" placeholder="Try truck, bear or dough" aria-label="Search projects and games" autocomplete="off"></label>
<div class="filters" id="filters">${chips("topic", "Topic", topics.map((t) => [t.id, t.name]))}${chips("age", "My child is", [...new Set(list.flatMap(agesOf))].sort().map((a) => [a, a]))}</div>
<div class="found"><p id="count" role="status">All ${list.length} games</p><button type="button" class="btn" id="clear" hidden>Clear all</button></div>
<ul class="games" id="games">${list.map((g) => `<li class="game" id="${g.id}" style="--c:${g.colour}" data-topic="${topicsOf(g, topics).map((t) => t.id).join(" ")}" data-age="${agesOf(g).join(" ")}" data-words="${esc(g.words)}"><header><span class="e" aria-hidden="true">${g.e}</span><div><h3>${esc(g.name)}</h3><p>Ages ${esc(g.ages)}</p></div></header><p>${g.projects.length} projects with things from home.${g.projects.every((p) => p.plan) ? "" : " Pictures coming soon."}</p><ul class="four three">${
    g.projects.map((p) => `<li><a href="${link.project(g, p)}"><span class="ico" aria-hidden="true">${p.e}</span>${esc(p.name)}</a></li>`).join("")}</ul></li>`).join("\n")}</ul></section>
<section id="safe" aria-labelledby="safeTitle"><h2 id="safeTitle">Stay safe</h2><p>A grown-up does all the cutting and stays close by the whole time. Nothing here needs small parts.</p></section>
<section id="device" aria-labelledby="deviceTitle"><h2 id="deviceTitle">On this device</h2><h3 style="font-size:1.1rem;margin:6px 0">Evening colours</h3>${EVENING}</section>
${footer(link)}</main>`;
}

function projectPage(g, p, link) {
  const x = p.plan, minutes = x && x.ready + x.min.reduce((a, b) => a + b, 0), next = g.projects[(g.projects.indexOf(p) + 1) % g.projects.length];
  return `${top(link)}<div style="background:${g.colour}"><div class="wrap"><a class="more" href="${link.home(g)}">◀ All projects</a></div>
<div class="wrap phead">${picture(g, p, 0, link, true)}
<div><h1>${esc(p.name)}</h1><ul class="facts">${minutes ? `<li>About ${minutes} minutes</li>` : ""}<li>Ages ${esc(g.ages)}</li><li>${p.need.length} things</li><li>${p.steps.length} steps</li></ul>
<p class="lead">Goes with the game <b>${esc(g.name)}</b>. The grown-up reads, the child builds.</p>
${p.print ? `<a class="more" href="${link.root}${p.print.href}">Free print that goes with it: ${esc(p.print.name)}</a>` : ""}
<div style="margin-top:12px"><a class="btn" href="#steps">Go to the steps</a></div></div></div></div>
<main>${x ? `<section class="wrap sec" style="padding-bottom:0"><h2>The time plan</h2><ol class="bar"><li class="r" style="flex:${x.ready + 2}">Get ready<br>${x.ready} min</li>${x.min.map((m, i) => `<li class="${x.who[i]}" style="flex:${m + 2}">Step ${i + 1}<br>${m} min</li>`).join("")}</ol>
<p class="key"><span><i class="g"></i>Grown-up</span><span><i class="c"></i>Child</span><span><i class="b"></i>Together</span></p></section>` : ""}
<div class="wrap sec${x ? " two" : ""}"><section><h2>Gather these first</h2><ul class="list">${p.need.map((n) => `<li><label><input type="checkbox"><span>${esc(n)}</span></label></li>`).join("")}</ul></section>
${x ? `<section class="timer"><h2>Your build time</h2><output id="time">${minutes}:00</output><p id="tell" role="status">Start it when everything is on the table.</p><button class="btn yel" id="tick" data-minutes="${minutes}">Start the timer</button></section>` : ""}</div>
<section class="wrap sec" style="padding-top:0" id="steps"><h2>Build it, step by step</h2><ol class="steps">${p.steps.map((s, i) => `<li class="step">${picture(g, p, i + 1, link)}<div class="t"><h3>Step ${i + 1}</h3>${
    x ? `<span class="who ${x.who[i]}">${WHO[x.who[i]]} · ${x.min[i]} min</span>` : ""}<p>${esc(s)}</p></div></li>`).join("")}</ol></section>
<div class="wrap two">${x ? `<section><h2>Talk while you build</h2><ul class="talk">${x.talk.map((t) => `<li>“${esc(t)}”</li>`).join("")}</ul></section>` : ""}
<section><h2>Stay safe</h2><p>${esc(x ? x.safe : "A grown-up does all the cutting and stays close by the whole time.")}</p></section></div>
<nav class="wrap next"><a class="btn" href="${link.project(g, next)}">Next: ${esc(next.name)}</a><a class="btn line" href="${link.root}${g.grownups}">More from ${esc(g.name)}</a></nav><section class="wrap sec"><h2>Evening colours</h2>${EVENING}</section></main>${footer(link)}`;
}

/** One page: <head> with the shared blocks copied from the welcome page, so they never drift. */
function shell(title, about, head, body) {
  const page = read("index.html");
  return `<!DOCTYPE html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<link rel="icon" href="${logo.FAVICON}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;600;700&display=swap">
<style>
${between(page, "/* ---------- design tokens (the same in every page)", "/* ---------- end design tokens ---------- */")}
${siteMenu.CSS}
</style>
<script>
${between(page, "/* ---------- evening mode (the same in every page)", "/* ---------- end evening mode ---------- */")}
</script>
${head}
</head>
<body>
${body}
</body>
</html>
`;
}
const ABOUT = "Hands-on projects for ages 3 to 6 with things from home: a time plan, what to gather and a picture for every step.";
const files = (up) => `<link rel="stylesheet" href="${up}style.css">\n<script src="${up}site.js" defer></script>`;
const start = `<script>addEventListener("DOMContentLoaded", () => startPage(document.body, location.hash.slice(1)));</script>`;

/** Every page: its path in build-it-for-real/ → its HTML. Links name index.html, so they also work from disk. */
function pages() {
  const link = (up) => ({ root: "../" + up, home: (g) => `${up}index.html${g ? "#" + g.id : ""}`, project: (g, p) => `${up}${g.id}/${p.id}/index.html`, picture: (f) => `${up}pictures/${f}` });
  const list = games(), out = new Map();
  out.set("index.html", shell("Build it together · Little Wonderhands", ABOUT, `<style>\n${["grown-ups look", "together pages"].map((b) => between(TOGETHER(), `/* ---------- ${b} (`, `/* ---------- end ${b} ---------- */`)).join("\n")}\n</style>\n<script src="site.js" defer></script>\n${start}`, homePage(list, link(""))));
  for (const g of list) for (const p of g.projects) {
    out.set(`${g.id}/${p.id}/index.html`, shell(`${p.name} · Build it together · Little Wonderhands`, `${p.name}: ${p.steps.length} steps with things from home. Goes with the game ${g.name}, ages ${g.ages}.`,
      files("../../") + "\n" + start, projectPage(g, p, link("../../"))));
  }
  return out;
}
/** The pages now in the folder, to find ones whose project is gone. */
const written = (dir = "") => fs.readdirSync(path.join(SRC, dir), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? written(path.posix.join(dir, e.name)) : e.name.endsWith(".html") ? [path.posix.join(dir, e.name)] : []);
function stale() {
  const want = pages();
  return [...[...want].filter(([f, html]) => !fs.existsSync(path.join(SRC, f)) || fs.readFileSync(path.join(SRC, f), "utf8") !== html).map(([f]) => f),
    ...written().filter((f) => !want.has(f))];
}
function write() {
  const want = pages();
  for (const f of written()) if (!want.has(f)) fs.rmSync(path.join(SRC, f));
  for (const [f, html] of want) { fs.mkdirSync(path.dirname(path.join(SRC, f)), { recursive: true }); fs.writeFileSync(path.join(SRC, f), html); }
  return want.size;
}

function prompts(file) {
  const all = [];
  for (const g of games()) for (const p of g.projects) if (p.plan) p.plan.shots.forEach((s, n) => {
    const spot = n ? String(n) : "main";
    all.push({ game: g.name, project: p.name, what: n ? `Step ${n}` : "Main picture", save: `${p.key}-${spot}`, text: `${s} ${STYLE}`, have: pictureFor(p, spot).kind });
  });
  fs.writeFileSync(file, shell("Picture prompts for Build it together", "AI picture prompts with copy buttons.", `<style>${read("build-it-for-real", "style.css")}
.shot{border-top:2px solid #e6dfd2;padding:18px 0;display:grid;gap:8px}.shot code{font-size:1rem;font-weight:700;user-select:all}.shot .btn{justify-self:start}</style>`,
  `<main class="wrap sec"><h1>Picture prompts</h1><p class="lead">Copy a prompt into your image tool, then save the picture with the name shown (.png, .jpg or .webp).</p>
${all.map((s, i) => `${i && all[i - 1].project === s.project ? "" : `<h2 style="margin-top:34px">${esc(s.project)} · ${esc(s.game)}</h2>`}<section class="shot"><h3>${s.what}</h3><p>${esc(s.text)}</p><p>Save it as <code>${s.save}</code></p><button class="btn" data-copy="${i}">Copy the prompt</button></section>`).join("")}</main>
<script>const TEXT = ${JSON.stringify(all.map((s) => s.text)).replace(/</g, "\\u003c")};
document.querySelectorAll("[data-copy]").forEach((b) => { b.onclick = async () => { try { await navigator.clipboard.writeText(TEXT[b.dataset.copy]); b.textContent = "Copied"; } catch { b.textContent = "Couldn't copy: select the text above"; } setTimeout(() => { b.textContent = "Copy the prompt"; }, 2500); }; });</script>`));
  return all;
}

if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (a === "--prompts" && b) console.log(`wrote ${prompts(b).length} prompts to ${b}`);
  else if (a === "--check") {
    const old = stale();
    if (old.length) { console.error(`out of date: run \`node tools/build-it-for-real.js\`\n${old.join("\n")}`); process.exit(1); }
  } else if (!a) console.log(`wrote ${write()} pages to build-it-for-real/`);
  else { console.error("usage: node tools/build-it-for-real.js [--check | --prompts FILE]"); process.exit(1); }
}
module.exports = { games, pages, stale, prompts, pictureFor, SRC };
