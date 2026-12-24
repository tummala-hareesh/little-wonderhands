// Loads hub/buddy.js and the catalogue outside a browser, to test the matching on its own.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { ROOT } = require("../helpers");

const FIRST = ["shape-friends", "word-pictures", "number-pals", "sign-spotters", "animal-explorers", "cloud-makers", "animal-detectives",
  "world-explorer", "pattern-parade", "measure-mates", "sorting-bears", "coin-buddies", "bunny-hops"];

function load(store = {}) {
  const box = { localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } } };
  vm.createContext(box);
  for (const f of ["hub/extras-config.js", "hub/catalogue.js", "hub/answers.js", "hub/buddy.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), box);
  return { Buddy: vm.runInContext("Buddy", box), CATALOGUE: box.CATALOGUE, box, store, FIRST: box.CATALOGUE.filter((g) => FIRST.includes(g.id)) };
}
module.exports = { load };
