// Every grown-ups page (apps/<id>/extras/index.html) is the same page with its own title and tables. Edit the shared
// parts in Shape Friends' page, then run this: it copies them into every other one and keeps each page's own
// <title>, PRINTS, BOOK, ACTIVITIES and CRAFTS exactly as they are. It also brings a page made from an older template
// up to date, as long as it has those four tables and its title.
//   node tools/extras-sync.js              every extras page
//   node tools/extras-sync.js <id> …       only these games
//   node tools/extras-sync.js --check      change nothing; exit 1 if a page is out of step
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SOURCE = "shape-friends";
const TABLES = [["PRINTS", "]"], ["BOOK", "}"], ["ACTIVITIES", "]"], ["CRAFTS", "]"]];
const CONTENT = "/* ---------- content:";
const file = (id) => path.join(ROOT, "apps", id, "extras", "index.html");
const pages = () => fs.readdirSync(path.join(ROOT, "apps")).filter((id) => fs.existsSync(file(id))).sort();

/** A page cut in five: before its title, the title, up to the tables, the tables (with their comments), the rest. */
function split(html, id) {
  const title = html.match(/<title>([^<]+)<\/title>/);
  if (!title) throw new Error(`${id}: no <title>`);
  const t = title.index + "<title>".length, from = html.indexOf(CONTENT);
  if (from < 0) throw new Error(`${id}: no "${CONTENT}" comment above the tables`);
  const to = Math.max(...TABLES.map(([name, close]) => {
    const start = html.indexOf(`\nconst ${name} = `, from), end = html.indexOf(`\n${close};\n`, start);
    if (start < 0 || end < 0) throw new Error(`${id}: no ${name} table`);
    return end + close.length + 3;
  }));
  return [html.slice(0, t), title[1], html.slice(t + title[1].length, from), html.slice(from, to), html.slice(to)];
}

/** `target`'s own title and tables inside `source`'s shared parts. */
function sync(target, source, id = "page") {
  const [a, , b, , c] = split(source, SOURCE), [, title, , tables] = split(target, id);
  return a + title + b + tables + c;
}

/** Only the parts every page shares. */
const shared = (html, id = "page") => { const [a, , b, , c] = split(html, id); return a + b + c; };

if (require.main === module) {
  const args = process.argv.slice(2), check = args.includes("--check"), ids = args.filter((a) => !a.startsWith("--"));
  const source = fs.readFileSync(file(SOURCE), "utf8");
  let stale = 0;
  for (const id of ids.length ? ids : pages()) {
    if (id === SOURCE) continue;
    const old = fs.readFileSync(file(id), "utf8"), now = sync(old, source, id);
    if (now === old) continue;
    stale++;
    if (!check) fs.writeFileSync(file(id), now);
    console.log(`${check ? "out of step" : "updated"}: apps/${id}/extras/index.html`);
  }
  if (!stale) console.log("every extras page is in step");
  if (check && stale) process.exit(1);
}
module.exports = { sync, shared, split, pages, file, SOURCE };
