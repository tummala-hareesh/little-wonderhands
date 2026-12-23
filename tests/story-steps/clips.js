// Every clip name Story Steps can play, derived from its content tables. Shared by
// tests/story-steps/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/story-steps/index.html that allClips() reads. */
const TABLES = ["STORIES", "FACES", "MAKE", "PRAISE", "PHRASES"];

/** A word on the page as its clip is named: lowercase, no punctuation. */
const wordKey = (w) => w.toLowerCase().replace(/[^a-z']/g, "");

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set(Object.keys(C.PHRASES));
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const f of Object.keys(C.FACES)) names.add(`f-${f}`);
  for (const [step, list] of Object.entries(C.MAKE)) for (const o of list) names.add(`${step}-${o.k}`);
  for (const s of C.STORIES) {
    for (const k of ["t", "new", "ask", "why", "cause", "because"]) names.add(`${k}-${s.id}`);
    s.pages.forEach((p, i) => {
      names.add(`s-${s.id}-${i + 1}`);
      for (const w of p.t.split(" ")) names.add(`w-${wordKey(w)}`);
    });
  }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["pick-story"],
  ["t-mitten", "s-mitten-1"],
  ["s-mitten-4", "w-snug", "new-mitten"],
  ["ask-mitten", "f-happy", "try-again", "p-2", "why-mitten"],
  ["next-q", "good-guess"],
  ["order-0", "order-1", "order-2", "p-3", "order-done"],
  ["cause-loon", "s-loon-2", "try-again"],
  ["p-1", "because-loon"],
  ["which-mixed", "listen-order", "s-loon-4", "s-loon-1"],
  ["page-home"],
  ["my-story", "who-moose", "where-moon", "what-ducks"],
  ["all-right"],
];

module.exports = { TABLES, allClips, wordKey, SAMPLES };
