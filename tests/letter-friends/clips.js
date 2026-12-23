// Every clip name Letter Friends can play, derived from its content tables. Shared by
// tests/letter-friends/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).
//
// Letter SOUNDS (s-<letter>) are not made by Kokoro: a voice model can't say "mmm" or "buh" on its own.
// They are Word Pictures' hand-recorded phonics (SOUND_FROM says which one), made as loud as the other clips, so
// always protect them:
//   node tools/voices/manifest.js letter-friends
//   tools/voices/.venv/bin/python tools/voices/make_clips.py letter-friends --force --skip s-
// If a phonics recording changes, copy it again and scale its peak to 29203 (content.spec.js fails until it matches).
// Z is "zed" (Canada): LETTER_SAY in the game holds the letters whose name is written out for the voices.

/** Globals of apps/letter-friends/index.html that allClips() reads. */
const TABLES = ["LETTERS", "WORDS", "END_WORDS", "SOUNDS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const l of C.LETTERS) names.add(`l-${l}`);
  for (const l of Object.keys(C.SOUNDS)) names.add(`s-${l}`);
  for (const w of [...C.WORDS, ...C.END_WORDS]) names.add(`w-${w.k}`);
  return [...names];
}

/** Which Word Pictures recording each letter sound is a copy of: s-a.wav = ipa-ae.wav, … */
const SOUND_FROM = {
  a: "ae", b: "b", d: "d", e: "eh", f: "f", g: "g", h: "h", j: "j", l: "l", m: "m", n: "n", o: "ah",
  p: "p", r: "r", s: "s", t: "t", u: "uh", v: "v", w: "w", y: "y", z: "z",
};

/** Sentences the game builds from clips (promptClips / answerClips), for the listen-through page. */
const SAMPLES = [
  ["find-the", "l-m"],
  ["find-the", "l-z"],
  ["p-0", "this-is", "l-a"],
  ["try-again", "find-the", "l-e"],
  ["here-it-is", "this-is", "l-g"],
  ["this-is", "l-w", "find-little"],
  ["this-is", "l-y", "find-big"],
  ["p-1", "this-is", "l-q", "they-match"],
  ["trace-the", "l-i", "start-dot"],
  ["l-m", "says", "s-m", "which-starts", "w-moon", "w-sun", "w-goat"],
  ["p-2", "w-zebra", "starts-with", "s-z"],
  ["try-again", "that-one-is", "l-b", "find-the", "l-d"],
  ["w-goat", "which-box"], ["l-b", "says", "s-b"],
  ["which-odd", "w-fish", "w-moon", "w-fox"],
  ["p-0", "w-fish", "and", "w-fox", "both-start", "s-f", "w-moon", "starts-with", "s-m"],
  ["l-m", "says", "s-m", "which-ends", "w-drum", "w-cat", "w-leaf"],
  ["p-1", "w-drum", "ends-with", "s-m"],
  ["all-right", "great"],
];

module.exports = { TABLES, allClips, SAMPLES, SOUND_FROM };
