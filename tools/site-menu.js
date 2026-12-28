// The site's menu: Home, Play, Do it together, Build it together, About. One menu, the same on every page for grown-ups
// (owner 2026-12-28). The playroom has none: its way out sits in the grown-ups corner, behind the 2 s hold.
//   node tools/site-menu.js           put it into the hand-written pages (run tools/build-it-for-real.js afterwards)
//   node tools/site-menu.js --check   change nothing; exit 1 if a page is out of step
const fs = require("fs");
const path = require("path");
const logo = require("../tests/brand/logo.js");

const ROOT = path.join(__dirname, "..");
const ITEMS = [
  { id: "home", name: "Home", href: "index.html", art: '<path d="M7 23L24 8l17 15 M12 20v20h24V20 M20 40V29h8v11"/>' },
  { id: "play", name: "Play", href: "micro-apps/index.html", art: '<rect x="6" y="9" width="36" height="30" rx="6"/><path d="M20 17v14l11-7z"/>' },
  { id: "do", name: "Do it together", href: "practise-it-together/index.html", art: '<circle cx="17" cy="13" r="6"/><path d="M6 40V32a11 11 0 0 1 21-4"/><circle cx="34" cy="26" r="4.5"/><path d="M26 41v-1a8 8 0 0 1 16 0v1"/>' },
  { id: "build", name: "Build it together", href: "build-it-for-real/index.html", art: '<path d="M7 27h16v14H7z M25 27h16v14H25z M16 24l8-15 8 15z"/>' },
  { id: "about", name: "About", href: "about/index.html", art: '<circle cx="24" cy="24" r="17"/><path d="M24 22v11 M24 15v.5"/>' },
];
const PAGES = { "index.html": "home", "practise-it-together/index.html": "do", "about/index.html": "about" };
const mark = `<svg class="logo" viewBox="${logo.VIEWBOX}" aria-hidden="true">${logo.COLOR}</svg>`;

const CSS = `/* ---------- site menu (the same in every page; tools/site-menu.js) ---------- */
.site { background: #17324f; color: #fff; }
.site > div { max-width: 1180px; margin: 0 auto; padding: 8px 16px; display: flex; align-items: center; justify-content: space-between; gap: 6px 20px; }
.site a { color: inherit; text-decoration: none; }
.site .name { display: flex; align-items: center; gap: 10px; min-height: 48px; font: 600 1.3rem/1.05 Fredoka, ui-rounded, system-ui, sans-serif; }
.site .name small { display: block; margin-top: 3px; font-size: 0.875rem; font-weight: 500; color: #dbe6f2; }
.site .logo { width: 44px; height: 40px; flex: none; }
.site nav { display: flex; gap: 4px; }
.site nav a { display: flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 15px; border-radius: 23px; font: 600 1.05rem/1.1 Fredoka, ui-rounded, system-ui, sans-serif; text-align: center; }
.site nav a:hover { background: rgba(255, 255, 255, 0.12); }
.site nav a[aria-current] { background: var(--yel); color: #17324f; }
.site nav svg { display: none; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 3.6; stroke-linecap: round; stroke-linejoin: round; }
.site a:focus-visible { outline: 3px solid var(--yel); outline-offset: 2px; }
.site nav a[aria-current]:focus-visible { outline-color: #fff; }
/* Phones and small tablets: five picture buttons under the name, always all in view. */
@media (max-width: 899px) {
  .site > div { flex-direction: column; align-items: stretch; padding: 6px 8px 8px; }
  .site .name { padding-left: 8px; }
  .site nav { display: grid; grid-template-columns: 1fr 1fr 1.6fr 1.6fr 1.2fr; gap: 2px; }
  .site nav a { flex-direction: column; justify-content: flex-start; gap: 4px; min-width: 0; min-height: 64px; padding: 7px 0 6px; border-radius: 16px; font-size: 0.9rem; }
  .site nav svg { display: block; flex: none; }
}
@media (max-width: 899px) and (max-height: 500px) {
  .site > div { flex-direction: row; align-items: center; }
  .site .name span { display: none; }
  .site nav { flex: 1; }
  .site nav a { min-height: 58px; padding-top: 5px; }
}
@media print { .site { display: none; } }
/* ---------- end site menu ---------- */`;

/** The menu for a page `up` levels below the site's front page; `now` is the page's own item. */
const menu = (up, now) => `<!-- site menu (tools/site-menu.js) -->
<div class="site"><div><a class="name" href="${up}index.html">${mark}<span>Little Wonderhands<small>learn · connect · build</small></span></a>
<nav aria-label="Main menu">${ITEMS.map((i) => `<a href="${up}${i.href}"${i.id === now ? ' aria-current="page"' : ""}><svg viewBox="0 0 48 48" aria-hidden="true">${i.art}</svg>${i.name}</a>`).join("")}</nav></div></div>
<!-- end site menu -->`;

const swap = (html, from, to, now, f) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`${f}: no "${from}"`);
  return html.slice(0, a) + now + html.slice(b + to.length);
};
const withMenu = (html, f) => swap(swap(html, "/* ---------- site menu", "/* ---------- end site menu ---------- */", CSS, f),
  "<!-- site menu", "<!-- end site menu -->", menu("../".repeat(f.split("/").length - 1), PAGES[f]), f);

if (require.main === module) {
  let stale = 0;
  for (const f of Object.keys(PAGES)) {
    const file = path.join(ROOT, f), old = fs.readFileSync(file, "utf8"), now = withMenu(old, f);
    if (now === old) continue;
    stale++;
    if (!process.argv.includes("--check")) fs.writeFileSync(file, now);
    console.log(`${process.argv.includes("--check") ? "out of step" : "updated"}: ${f}`);
  }
  if (!stale) console.log("the menu is the same everywhere");
  if (stale && process.argv.includes("--check")) process.exit(1);
}
module.exports = { ITEMS, PAGES, CSS, menu, withMenu };
