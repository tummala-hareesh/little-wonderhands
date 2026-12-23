// Every clip name Move Makers can play, derived from its content tables. Shared by
// tests/move-makers/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list). The music (tune-*) is made in the browser (Web Audio), not clips.

/** Globals of apps/move-makers/index.html that allClips() reads. */
const TABLES = ["MOVES", "SOUNDS", "HEAR", "PRAISE", "PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set(Object.keys(C.PHRASES));
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const m of C.MOVES) for (const kind of ["say", "how", "call", "like"]) names.add(`${kind}-${m.k}`);
  for (const s of C.SOUNDS) for (const kind of ["is", "now"]) names.add(`${kind}-${s.k}`);
  for (const k of Object.keys(C.HEAR)) { names.add(`q-${k}`); names.add(`qb-${k}`); }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page (tools/voices). */
const SAMPLES = [
  ["room", "room-check"],
  ["say-stomp", "how-stomp", "tap-go"],
  ["ready", "call-stomp", "call-stomp", "and-freeze", "again"],
  ["listen", "q-speed"],
  ["p-0", "is-fast", "put-down", "now-fast"],
  ["dance", "freeze", "dance", "like-balance"],
  ["breathe", "froze", "p-2"],
  ["call-flap", "dance-ready", "tap-go"],
  ["watch", "call-stomp", "call-flap", "call-stomp", "call-curl", "first-move"], ["try-again", "watch-again"], ["call-flap", "next-move"],
];

module.exports = { TABLES, allClips, SAMPLES };
