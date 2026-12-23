// Every clip name Town Helpers can play, derived from its content tables. Shared by
// tests/town-helpers/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/town-helpers/index.html that allClips() reads. */
const TABLES = ["HELPERS", "TEAMS", "HOUSE_WORDS", "PLACES", "WAYS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  return [
    ...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES), ...C.PRAISE.map((_, i) => `p-${i}`),
    ...C.HELPERS.filter((h) => h.need).flatMap((h) => [`n-${h.k}`, `y-${h.k}`, `h-${h.k}`]),
    ...C.HELPERS.filter((h) => h.place).map((h) => `where-${h.k}`),
    ...C.TEAMS.map((t) => `t-${t.k}`), ...C.HOUSE_WORDS.map((_, i) => `house-${i}`).slice(1),
    ...C.PLACES.map((p) => `at-${p.k}`), ...C.WAYS.map((w) => `m-${w.k}`),
  ];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["n-dentist", "who"], ["p-0", "y-dentist"], ["here-who", "y-paramedic"], ["try-again"],
  ["where-librarian", "find-place"], ["p-2", "at-library"], ["here-it-is", "at-community"],
  ["t-snow", "two-help"], ["y-snowplow", "who-else"], ["house-7", "which-road"], ["try-again", "road-tip"], ["p-1", "mail"],
  ["how", "pick"], ["p-3", "m-plant", "thanks"],
];

module.exports = { TABLES, allClips, SAMPLES };
