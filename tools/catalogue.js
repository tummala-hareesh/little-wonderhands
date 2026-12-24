// Writes hub/catalogue.js: one list of every game with its topics, prints, do-it-together ideas, projects and book,
// read from the playroom's APPS table and each extras page's own tables (those stay the only place to edit content).
// A plain script, not JSON, so pages can load it from file:// too.
//   node tools/catalogue.js            write it
//   node tools/catalogue.js --check    exit 1 if it is out of date
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "hub", "catalogue.js");

/** "Mystery shape bag" → "mystery-shape-bag": the ?print=<slug> name of a do-it-together card. */
const slug = (name) => name.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function table(html, name, open = "[", close = "]") {
  const m = html.match(new RegExp(`const ${name} = (\\${open}[\\s\\S]*?\\n\\${close});`));
  if (!m) throw new Error(`no ${name} table`);
  return vm.runInNewContext(`(${m[1]})`);
}

function build() {
  const apps = table(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), "APPS");
  const list = apps.map((a) => {
    const item = { id: a.id, e: a.e, name: a.name, ages: a.ages, skills: a.skills, k: a.k, find: a.find, href: a.href,
      extras: a.extras || null, prints: [], activities: [], crafts: [], book: null };
    if (!a.extras) return item;
    const html = fs.readFileSync(path.join(ROOT, a.extras), "utf8");
    item.prints = table(html, "PRINTS").map((p) => ({ href: p.href, name: p.name, kind: p.kind }));
    item.activities = table(html, "ACTIVITIES").map((x) =>
      ({ slug: slug(x.name), e: x.e, name: x.name, time: x.time, ages: x.ages, cost: x.cost, from: x.from || null }));
    item.crafts = table(html, "CRAFTS").map((x) => ({ slug: slug(x.name), e: x.e, name: x.name, from: x.from, needsPrint: /\bprints?\b/i.test(JSON.stringify({ ...x, name: "", from: "" })) }));   // its list or steps use a printed page
    const b = table(html, "BOOK", "{", "}");
    item.book = { title: b.title, pages: b.pages, ages: b.ages, status: b.status };
    return item;
  });
  return "// Made by `node tools/catalogue.js` from the playroom's APPS table and the extras pages. Don't edit by hand.\n" +
    "// hrefs of games and extras are relative to the site root; a print's href is relative to its extras folder.\n" +
    "var CATALOGUE = [\n" + list.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n];\n";
}

if (require.main === module) {
  const text = build();
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== text) {
      console.error("hub/catalogue.js is out of date: run `node tools/catalogue.js`");
      process.exit(1);
    }
  } else {
    fs.writeFileSync(OUT, text);
    console.log(`wrote ${path.relative(ROOT, OUT)}`);
  }
}
module.exports = { build, slug, OUT };
