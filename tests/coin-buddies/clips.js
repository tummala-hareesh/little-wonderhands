// Every clip name Coin Buddies can play, derived from its content tables. Shared by
// tests/coin-buddies/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/coin-buddies/index.html that allClips() reads. */
const TABLES = ["COINS", "ITEMS", "DOLLARS", "CENTS", "PRAISE", "PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set(Object.keys(C.PHRASES));
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const c of C.COINS) { names.add(`coin-${c.k}`); names.add(`worth-${c.k}`); }
  for (const it of C.ITEMS) names.add(`cost-${it.k}`);
  for (const n of C.DOLLARS) names.add(`d-${n}`);
  for (const n of C.CENTS) names.add(`c-${n}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["find-the", "coin-loonie"],
  ["worth-nickel", "try-again"],
  ["this-one", "coin-dime", "worth-dime"],
  ["which-more"],
  ["more-is", "worth-toonie"],
  ["cost-apple", "d-3", "tap-to-pay"],
  ["cost-sticker", "c-15", "tap-to-pay"],
  ["need-more", "c-10"],
  ["p-0", "d-7"],
  ["cost-kite", "d-5", "another-way"], ["p-3", "two-ways"],
  ["how-much"], ["try-again", "count-on", "d-2", "d-4"],
];

module.exports = { TABLES, allClips, SAMPLES };
