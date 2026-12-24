// Makes the separate Build it for Real website: one page of swipe tiles (a tile for each game) and one page for each project.
//   node tools/build-real.js OUT             the website, into the folder OUT (new, empty or an earlier build)
//   node tools/build-real.js --preview FILE  the same pages in one file, to look at before going live
//   node tools/build-real.js --prompts FILE  the AI picture prompts, with copy buttons (for the owner, never on the website)
// Project text comes from CRAFTS in each game's extras page; times, talk and safety from build-real/projects.js.
// Pictures: build-real/pictures/<game>-<project>-<main|1|2…>.<photo|ai>.webp (put there by tools/build-real-pictures.py). A photo beats an AI picture, which beats a drawing.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { slug } = require("./catalogue.js");
const logo = require("../tests/brand/logo.js");
const { PROJECTS, STYLE } = require("../build-real/projects.js");
const { DRAWINGS } = require("../build-real/drawings.js");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "build-real");
const MAIN = "https://little-wonderhands.vercel.app/";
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
  return table(read("index.html"), "APPS").filter((a) => a.extras).map((a, i) => {
    const html = read(a.extras), prints = table(html, "PRINTS"), folder = path.posix.dirname(a.extras) + "/";
    const projects = table(html, "CRAFTS").map((c) => {
      const id = slug(c.name), plan = (PROJECTS[a.id] || {})[id] || null, print = prints.find((p) => p.name === c.from);
      if (plan && (plan.min.length !== c.steps.length || plan.who.length !== c.steps.length || plan.shots.length !== c.steps.length + 1)) {
        throw new Error(`${a.id}/${id}: projects.js doesn't match its ${c.steps.length} steps`);
      }
      return { ...c, id, key: `${a.id}-${id}`, plan, print: print ? { name: print.name, href: new URL(print.href, MAIN + folder).href } : null };
    });
    for (const id of Object.keys(PROJECTS[a.id] || {})) if (!projects.some((p) => p.id === id)) throw new Error(`projects.js: no project ${a.id}/${id}`);
    return { id: a.id, e: a.e, name: a.name, ages: a.ages, colour: COLOURS[i % COLOURS.length], projects,
      grownups: `${MAIN}${folder}?step=build` };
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

const mark = `<svg class="logo" viewBox="${logo.VIEWBOX}" aria-hidden="true">${logo.COLOR}</svg>`;
const top = (link, button) => `<header class="top"><a class="brand" href="${link.home()}">${mark}<span>Build it for Real<small>by Little Wonderhands</small></span></a>${button}</header>`;
const footer = `<footer class="wrap"><p>For grown-ups and children to use together. No accounts, no ads, no tracking.</p>
<div class="eve" role="group" aria-label="Evening mode"><span>Evening mode</span><button data-evening-choice="off">Off</button><button data-evening-choice="on">On</button><button data-evening-choice="auto">Match device</button></div></footer>`;

function homePage(list, link) {
  return `<div class="home">${top(link, `<a class="btn line" href="${MAIN}welcome/">The games</a>`)}
<main><h1>What shall we build?</h1><p class="sub">Swipe to a game, then pick a project.</p>
<div class="rail" tabindex="0" role="group" aria-label="Games. Use the left and right arrow keys.">${list.map((g) => `<section class="tile" id="${g.id}" aria-label="${esc(g.name)}"><div style="background:${g.colour}"><span class="emo" aria-hidden="true">${g.e}</span><h2>${esc(g.name)}</h2><ul>${
    g.projects.map((p) => `<li><a href="${link.project(g, p)}"><i aria-hidden="true">${p.e}</i>${esc(p.name)}</a></li>`).join("")}</ul>${g.projects.every((p) => p.plan) ? "" : '<p class="soon">Pictures coming soon</p>'}</div></section>`).join("")}</div>
<div class="ctl"><button class="round" id="prev" aria-label="Game before">◀</button><span class="count" aria-live="polite"></span><button class="round" id="next" aria-label="Next game">▶</button></div>
<div class="jump" role="group" aria-label="Jump to a game">${list.map((g) => `<button aria-label="${esc(g.name)}">${g.e}</button>`).join("")}</div></main></div>${footer}`;
}

function projectPage(g, p, link) {
  const x = p.plan, minutes = x && x.ready + x.min.reduce((a, b) => a + b, 0), next = g.projects[(g.projects.indexOf(p) + 1) % g.projects.length];
  return `<div style="background:${g.colour}">${top(link, `<a class="btn line" href="${link.home(g)}"><span aria-hidden="true">${g.e}</span> All tiles</a>`)}
<div class="wrap phead">${picture(g, p, 0, link, true)}
<div><h1>${esc(p.name)}</h1><ul class="facts">${minutes ? `<li>About ${minutes} minutes</li>` : ""}<li>Ages ${esc(g.ages)}</li><li>${p.need.length} things</li><li>${p.steps.length} steps</li></ul>
<p class="lead">Goes with the game <b>${esc(g.name)}</b>. The grown-up reads, the child builds.</p>
${p.print ? `<a class="more" href="${p.print.href}">Free print that goes with it: ${esc(p.print.name)}</a>` : ""}
<div style="margin-top:12px"><a class="btn" href="#steps">Go to the steps</a></div></div></div></div>
<main>${x ? `<section class="wrap sec" style="padding-bottom:0"><h2>The time plan</h2><ol class="bar"><li class="r" style="flex:${x.ready + 2}">Get ready<br>${x.ready} min</li>${x.min.map((m, i) => `<li class="${x.who[i]}" style="flex:${m + 2}">Step ${i + 1}<br>${m} min</li>`).join("")}</ol>
<p class="key"><span><i class="g"></i>Grown-up</span><span><i class="c"></i>Child</span><span><i class="b"></i>Together</span></p></section>` : ""}
<div class="wrap sec${x ? " two" : ""}"><section><h2>Gather these first</h2><ul class="list">${p.need.map((n) => `<li><label><input type="checkbox"><span>${esc(n)}</span></label></li>`).join("")}</ul></section>
${x ? `<section class="timer"><h2>Your build time</h2><output id="time">${minutes}:00</output><p id="tell" role="status">Start it when everything is on the table.</p><button class="btn yel" id="tick" data-minutes="${minutes}">Start the timer</button></section>` : ""}</div>
<section class="wrap sec" style="padding-top:0" id="steps"><h2>Build it, step by step</h2><ol class="steps">${p.steps.map((s, i) => `<li class="step">${picture(g, p, i + 1, link)}<div class="t"><h3>Step ${i + 1}</h3>${
    x ? `<span class="who ${x.who[i]}">${WHO[x.who[i]]} · ${x.min[i]} min</span>` : ""}<p>${esc(s)}</p></div></li>`).join("")}</ol></section>
<div class="wrap two">${x ? `<section><h2>Talk while you build</h2><ul class="talk">${x.talk.map((t) => `<li>“${esc(t)}”</li>`).join("")}</ul></section>` : ""}
<section><h2>Stay safe</h2><p>${esc(x ? x.safe : "A grown-up does all the cutting and stays close by the whole time.")}</p></section></div>
<nav class="wrap next"><a class="btn" href="${link.project(g, next)}">Next: ${esc(next.name)}</a><a class="btn line" href="${g.grownups}">${esc(g.name)}'s grown-ups page</a></nav></main>${footer}`;
}

function shell(title, about, head, body) {
  const page = read("welcome", "index.html");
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

function site(out) {
  const old = fs.existsSync(out) ? fs.readdirSync(out) : [];
  if (old.length && !old.includes(".build-real")) throw new Error(`${out} is not empty and isn't an earlier build; refusing to clear it`);
  old.forEach((f) => fs.rmSync(path.join(out, f), { recursive: true }));
  const write = (f, text) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), text); };
  const link = (up) => ({ home: (g) => (up || "./") + (g ? "#" + g.id : ""), project: (g, p) => `${up}${g.id}/${p.id}/`, picture: (f) => `${up}pictures/${f}` });
  const list = games();
  write(".build-real", "");
  write("style.css", read("build-real", "style.css"));
  write("site.js", read("build-real", "site.js"));
  write("index.html", shell("Build it for Real · Little Wonderhands", ABOUT, files("") + start, homePage(list, link(""))));
  write("404.html", shell("Page not found · Build it for Real", ABOUT, '<link rel="stylesheet" href="/style.css">',
    `<main class="wrap sec"><h1>That page isn't here</h1><p class="lead">Let's find something to build.</p><p style="margin-top:16px"><a class="btn" href="/">See all the projects</a></p></main>`));
  for (const g of list) for (const p of g.projects) {
    write(`${g.id}/${p.id}/index.html`, shell(`${p.name} · Build it for Real`, `${p.name}: ${p.steps.length} steps with things from home. Goes with the game ${g.name}, ages ${g.ages}.`,
      files("../../") + start, projectPage(g, p, link("../../"))));
    for (let n = 0; n <= p.steps.length; n++) {
      const { file } = pictureFor(p, n ? String(n) : "main");
      if (file) { fs.mkdirSync(path.join(out, "pictures"), { recursive: true }); fs.copyFileSync(path.join(SRC, "pictures", file), path.join(out, "pictures", file)); }
    }
  }
  return list;
}

function preview(file) {
  const link = { home: (g) => "#tiles" + (g ? "-" + g.id : ""), project: (g, p) => `#project-${g.id}-${p.id}`,
    picture: (f) => "data:image/webp;base64," + fs.readFileSync(path.join(SRC, "pictures", f)).toString("base64") };
  const list = games(), pages = { tiles: homePage(list, link) };
  for (const g of list) for (const p of g.projects) pages[`project-${g.id}-${p.id}`] = projectPage(g, p, link);
  const code = `${read("build-real", "site.js")}
const PAGES = ${JSON.stringify(pages).replace(/</g, "\\u003c")};
function openPage() {
  const at = location.hash.slice(1) || "tiles", view = document.getElementById("view");
  if (at === "steps") return;
  view.innerHTML = Object.hasOwn(PAGES, at) ? PAGES[at] : PAGES.tiles;
  scrollTo(0, 0); startPage(view, at.replace("tiles-", "")); dispatchEvent(new StorageEvent("storage", { key: "ll.evening" })); // mark the evening buttons
}
document.addEventListener("click", (e) => { if (e.target.closest('a[href="#steps"]')) { e.preventDefault(); document.getElementById("steps").scrollIntoView(); } });
addEventListener("hashchange", openPage); openPage();`;
  fs.writeFileSync(file, shell("Build it for Real preview", ABOUT, `<style>${read("build-real", "style.css")}</style>`, `<div id="view"></div>\n<script>\n${code}\n</script>`));
}

function prompts(file) {
  const all = [];
  for (const g of games()) for (const p of g.projects) if (p.plan) p.plan.shots.forEach((s, n) => {
    const spot = n ? String(n) : "main";
    all.push({ game: g.name, project: p.name, what: n ? `Step ${n}` : "Main picture", save: `${p.key}-${spot}`, text: `${s} ${STYLE}`, have: pictureFor(p, spot).kind });
  });
  fs.writeFileSync(file, shell("Picture prompts for Build it for Real", "AI picture prompts with copy buttons.", `<style>${read("build-real", "style.css")}
.shot{border-top:2px solid #e6dfd2;padding:18px 0;display:grid;gap:8px}.shot code{font-size:1rem;font-weight:700;user-select:all}.shot .btn{justify-self:start}</style>`,
  `<main class="wrap sec"><h1>Picture prompts</h1><p class="lead">Copy a prompt into your image tool, then save the picture with the name shown (.png, .jpg or .webp).</p>
${all.map((s, i) => `${i && all[i - 1].project === s.project ? "" : `<h2 style="margin-top:34px">${esc(s.project)} · ${esc(s.game)}</h2>`}<section class="shot"><h3>${s.what}</h3><p>${esc(s.text)}</p><p>Save it as <code>${s.save}</code></p><button class="btn" data-copy="${i}">Copy the prompt</button></section>`).join("")}</main>
<script>const TEXT = ${JSON.stringify(all.map((s) => s.text)).replace(/</g, "\\u003c")};
document.querySelectorAll("[data-copy]").forEach((b) => { b.onclick = async () => { try { await navigator.clipboard.writeText(TEXT[b.dataset.copy]); b.textContent = "Copied"; } catch { b.textContent = "Couldn't copy: select the text above"; } setTimeout(() => { b.textContent = "Copy the prompt"; }, 2500); }; });</script>`));
  return all;
}

if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (a === "--preview" && b) { preview(b); console.log(`wrote ${b}`); }
  else if (a === "--prompts" && b) console.log(`wrote ${prompts(b).length} prompts to ${b}`);
  else if (a && !a.startsWith("--")) { const list = site(path.resolve(a)); console.log(`built ${list.length} tiles and ${list.reduce((n, g) => n + g.projects.length, 0)} project pages in ${a}`); }
  else { console.error("usage: node tools/build-real.js OUT | --preview FILE | --prompts FILE"); process.exit(1); }
}
module.exports = { games, site, preview, prompts, pictureFor, SRC, MAIN };
