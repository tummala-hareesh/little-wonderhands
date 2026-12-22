// Every clip the Playroom hub can play: hub/audio{,-m}/app-<id>.wav, each saying the entry's `say`, and the buddy's
// lines, buddy-*.wav (BUDDY_CLIPS in hub/buddy.js).
// Shared by tests/hub/content.spec.js and tools/voices/manifest.js (`node tools/voices/manifest.js hub`).

/** Globals of index.html and hub/buddy.js that allClips() reads. */
const TABLES = ["APPS", "BUDDY_CLIPS"];

/** Clip names from the content tables C. */
function allClips(C) {
  return [...C.APPS.map((a) => `app-${a.id}`), ...Object.keys(C.BUDDY_CLIPS || {})];
}

/** What each clip says (the hub has no clipText(); the words are in the tables, which the device voice reads too). */
function clipText(C, name) {
  const app = C.APPS.find((a) => `app-${a.id}` === name);
  return app ? app.say : (C.BUDDY_CLIPS || {})[name] || "";
}

/** Each clip on its own, for the listen-through page (built from the tables, so a new tile is never left out). */
const SAMPLES = (C) => allClips(C).map((n) => [n]);

module.exports = { TABLES, allClips, clipText, SAMPLES };
