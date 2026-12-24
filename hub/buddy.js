// The buddy: a small drawn helper each child designs and names. It helps pick a game in the playroom, and on the
// grown-ups pages it answers questions about games, prints, do-it-together ideas and projects.
// It is lists and rules only: no network, no microphone, no accounts. What it knows about games comes from
// hub/catalogue.js, so a new game joins by itself; its answers to questions are the tables in hub/answers.js. Its look and name live in this browser only (ll.buddy).
//
//   Buddy.get()                       the saved buddy (made: false while it is still the starter one)
//   Buddy.svg(profile, size)          its drawing, as an SVG string
//   Buddy.suggest(feelingId, opts)    games for one of the child's picture choices
//   Buddy.ask(text, opts)             a grown-up's question → { intent, title, text, games, steps, items, chips }
//   Buddy.know(text)                  a child's or grown-up's question → its row in BUDDY_QA, or null
//   Buddy.mountPlayroom(button, opts) the child's helper and buddy maker (index.html)
//   Buddy.mountAsk(element, { base }) the grown-ups' ask box; base = path to the site root, like "../"

/* ---------- content: parts, names and lines (each line is a clip: hub/audio{,-m}/<key>.wav) ---------- */
var BUDDY_BODIES = [
  { id: "robot", say: "Robot!" }, { id: "cloud", say: "Cloud!" }, { id: "bear", say: "Bear!" }, { id: "monster", say: "Friendly monster!" },
  { id: "star", say: "Star!" }, { id: "dino", say: "Dinosaur!" }, { id: "cat", say: "Cat!" }, { id: "octopus", say: "Octopus!" },
];
// m = main, d = outline and dark parts, l = tummy and light parts
var BUDDY_COLOURS = [
  { id: "blue", say: "Blue!", m: "#7cc8ee", d: "#23597d", l: "#dff3fc" }, { id: "red", say: "Red!", m: "#f0837a", d: "#83302b", l: "#fde3df" },
  { id: "orange", say: "Orange!", m: "#f9ad5c", d: "#80481a", l: "#ffebd0" }, { id: "yellow", say: "Yellow!", m: "#fbd34d", d: "#73570f", l: "#fff6cf" },
  { id: "green", say: "Green!", m: "#86cf8b", d: "#2b6335", l: "#e3f6e1" }, { id: "purple", say: "Purple!", m: "#b9a0ea", d: "#4f3a86", l: "#eee7fc" },
  { id: "pink", say: "Pink!", m: "#f8a3bd", d: "#8a3454", l: "#ffe8ef" }, { id: "brown", say: "Brown!", m: "#c79a72", d: "#5f3d22", l: "#f5e6d5" },
];
var BUDDY_EYES = [
  { id: "round", say: "Big round eyes!" }, { id: "happy", say: "Happy eyes!" }, { id: "sleepy", say: "Sleepy eyes!" },
  { id: "one", say: "One big eye!" }, { id: "glasses", say: "Glasses!" }, { id: "stars", say: "Starry eyes!" },
];
var BUDDY_EXTRAS = [
  { id: "none", say: "Just me!" }, { id: "party", say: "Party hat!" }, { id: "crown", say: "Crown!" }, { id: "tuque", say: "Warm winter hat!" },
  { id: "hard", say: "Builder's hat!" }, { id: "flower", say: "Flower!" }, { id: "bow", say: "Bow tie!" }, { id: "wand", say: "Magic wand!" },
];
var BUDDY_MOODS = [
  { id: "silly", e: "🤪", say: "Silly!", hello: "Boing, boing! Hee hee! It's me!", pick: "Ooh! These ones tickle my tummy!" },
  { id: "gentle", e: "🤗", say: "Gentle!", hello: "Hello, friend. I'm so happy to see you.", pick: "Take your time. How about these?" },
  { id: "brave", e: "🦸", say: "Brave!", hello: "Ta-da! I'm ready for an adventure!", pick: "Here we go! Let's try these!" },
  { id: "curious", e: "🧐", say: "Curious!", hello: "Ooh, hello! I wonder what we'll find.", pick: "Hmm! I wonder about these!" },
];
var BUDDY_NAMES = [
  { say: "Pickle", e: "🥒" }, { say: "Waffle", e: "🧇" }, { say: "Sprout", e: "🌱" }, { say: "Ziggy", e: "⚡" },
  { say: "Noodle", e: "🍜" }, { say: "Maple", e: "🍁" }, { say: "Sunny", e: "☀️" }, { say: "Comet", e: "☄️" },
  { say: "Mango", e: "🥭" }, { say: "Pumpkin", e: "🎃" }, { say: "Cookie", e: "🍪" }, { say: "Pepper", e: "🌶️" },
];
// The child's picture choices. A game joins a choice by its curriculum codes (k: "A2" takes every A2.x, "B12.1" just that one) or a find word.
var BUDDY_FEELINGS = [
  { id: "letters", e: "📖", name: "Letters & stories", say: "Letters and stories!", k: ["A1.1", "A1.3", "A2", "A3", "A4"], find: ["story", "stories", "rhyme"] },
  { id: "numbers", e: "🧮", name: "Numbers & shapes", say: "Numbers and shapes!", k: ["A5", "A6", "A7", "A8", "A9", "A10"], find: [] },
  { id: "nature", e: "🦋", name: "Animals & nature", say: "Animals and nature!", k: ["B13", "D23"], find: ["animals", "nature", "weather", "plants"] },
  { id: "how", e: "🛠️", name: "How things work", say: "How things work!", k: ["B11", "B12.1", "B12.2", "B12.3", "B12.4", "B12.5"], find: ["experiment", "jobs", "traffic"] },
  { id: "friends", e: "🤝", name: "Feelings & friends", say: "Feelings and friends!", k: ["C14", "C15", "D19", "D20", "D21", "D22"], find: ["feelings", "emotions", "friendship"] },
  { id: "move", e: "🤸", name: "Move & make", say: "Move and make!", k: ["C17", "C18", "D24", "D25"], find: ["dance", "music", "exercise", "clap", "build picture", "healthy"] },
];
var BUDDY_LINES = {
  "hi": "Hi! I'm your new buddy! Make me look just how you like!",
  "tab-body": "Who am I?", "tab-colour": "Pick my colour!", "tab-eyes": "Pick my eyes!",
  "tab-extra": "What can I wear?", "tab-mood": "What am I like?",
  "surprise": "Surprise!", "over-ask": "Tap again to start over.", "over": "All new! Let's make a buddy!",
  "name": "What's my name? Tap one to hear it!", "name-is": "My name is", "name-help": "A grown-up can hold this button to type a name.",
  "love": "I love it! Thank you!", "ask": "What do you feel like doing?", "one": "How about this one?", "more": "Here are some more!",
  "again": "Tap it again to play!",
  "ask-me": "Ask me a question! Tap a picture, or type one.", "dont-know": "Good question! I don't know that one. Let's ask a grown-up!",
  "know-game": "I know a game about that!", "grown-up": "Want to print and make things? Ask a grown-up to hold the little wheel button!",
};
/** Every recorded line: clip name → words. tests/hub/clips.js and tools/voices read this table. */
var BUDDY_CLIPS = (() => {
  const c = {};
  for (const k in BUDDY_LINES) c["buddy-" + k] = BUDDY_LINES[k];
  BUDDY_BODIES.forEach(x => { c["buddy-body-" + x.id] = x.say; });
  BUDDY_COLOURS.forEach(x => { c["buddy-colour-" + x.id] = x.say; });
  BUDDY_EYES.forEach(x => { c["buddy-eyes-" + x.id] = x.say; });
  BUDDY_EXTRAS.forEach(x => { c["buddy-extra-" + x.id] = x.say; });
  BUDDY_MOODS.forEach(x => { c["buddy-mood-" + x.id] = x.say; c["buddy-hello-" + x.id] = x.hello; c["buddy-pick-" + x.id] = x.pick; });
  BUDDY_NAMES.forEach(x => { c["buddy-n-" + x.say.toLowerCase()] = x.say + "!"; });
  BUDDY_FEELINGS.forEach(x => { c["buddy-feel-" + x.id] = x.say; });
  if (typeof BUDDY_QA !== "undefined") BUDDY_QA.forEach(x => { if (x.q) c["buddy-q-" + x.id] = x.q; c["buddy-a-" + x.id] = x.a; });
  return c;
})();

var Buddy = (() => {
  const KEY = "ll.buddy", PLAYS_KEY = "ll.plays", NAME_MAX = 12, HOLD = 2000, TAP_GAP = 600, SCREEN_GAP = 350;
  const PARTS = { body: BUDDY_BODIES, colour: BUDDY_COLOURS, eyes: BUDDY_EYES, extra: BUDDY_EXTRAS, mood: BUDDY_MOODS };
  const STARTER = { name: "", body: "robot", colour: "blue", eyes: "round", extra: "none", mood: "gentle" };

  /* ---------- the saved buddy ---------- */
  const load = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  /** At most 12 characters, one line, no stray spaces. */
  const cleanName = s => [...String(s == null ? "" : s).replace(/[\p{C}\s]+/gu, " ").trim()].slice(0, NAME_MAX).join("").trim();
  function tidy(p) {
    p = p && typeof p === "object" ? p : {};
    const out = { name: typeof p.name === "string" ? cleanName(p.name) : "" };
    for (const k in PARTS) out[k] = PARTS[k].some(x => x.id === p[k]) ? p[k] : STARTER[k];
    return out;
  }
  let kept = null;   // this visit's buddy when the browser won't store anything
  function get() {
    let p = kept;
    try { p = JSON.parse(load(KEY)) || kept; } catch (e) {}
    return { ...tidy(p), made: !!p && typeof p === "object" };
  }
  function set(p) {
    kept = tidy(p);
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...kept })); } catch (e) {}
  }
  function forget() { kept = null; try { localStorage.removeItem(KEY); } catch (e) {} }

  /* ---------- drawing: a 120 × 120 picture made from parts ---------- */
  // Each body: draw(c, bare) with c = its colours; face = middle of the eyes; hat = top of the head; w = head width at the hat.
  const BODY = {
    robot: { face: [60, 50], hat: [60, 27], w: 1, draw: (c, bare) =>
      (bare ? `<path d="M60 28V16"/><circle cx="60" cy="13" r="5.5" fill="#ffc93c"/>` : "") +
      `<path d="M36 90H25q-6 0-6-7M84 90H95q6 0 6-7" fill="none" stroke-width="7"/><rect x="42" y="98" width="13" height="14" rx="5" fill="${c.d}"/><rect x="65" y="98" width="13" height="14" rx="5" fill="${c.d}"/>` +
      `<rect x="36" y="76" width="48" height="29" rx="10" fill="${c.m}"/><circle cx="51" cy="93" r="4" fill="#ff8a9e" stroke="none"/><circle cx="62" cy="93" r="4" fill="#ffc93c" stroke="none"/><path d="M71 93h5" stroke-width="4"/>` +
      `<rect x="14" y="44" width="12" height="20" rx="5" fill="${c.d}"/><rect x="94" y="44" width="12" height="20" rx="5" fill="${c.d}"/><rect x="22" y="27" width="76" height="54" rx="18" fill="${c.m}"/><rect x="29" y="34" width="62" height="40" rx="13" fill="${c.l}" stroke="none"/>` },
    cloud: { face: [60, 60], hat: [60, 27], w: 1.05, draw: c =>
      `<path d="M47 92v14q0 4-6 4M73 92v14q0 4 6 4" fill="none" stroke-width="6"/>` +
      `<path d="M30 95A21 21 0 0 1 22 55A20 20 0 0 1 42 34A24 24 0 0 1 80 35A20 20 0 0 1 99 56A20.5 20.5 0 0 1 90 95Z" fill="${c.m}"/>` +
      `<path d="M31 88A14 14 0 0 1 24 74M44 42a12 12 0 0 1 9-7" fill="none" stroke="${c.l}" stroke-width="5"/>` },
    bear: { face: [60, 50], hat: [60, 25], w: 1, draw: c =>
      `<circle cx="32" cy="28" r="12" fill="${c.m}"/><circle cx="88" cy="28" r="12" fill="${c.m}"/><circle cx="32" cy="28" r="5.5" fill="${c.l}" stroke="none"/><circle cx="88" cy="28" r="5.5" fill="${c.l}" stroke="none"/>` +
      `<ellipse cx="60" cy="92" rx="30" ry="21" fill="${c.m}"/><ellipse cx="60" cy="96" rx="17" ry="13" fill="${c.l}" stroke="none"/><ellipse cx="29" cy="88" rx="8" ry="11" transform="rotate(28 29 88)" fill="${c.m}"/><ellipse cx="91" cy="88" rx="8" ry="11" transform="rotate(-28 91 88)" fill="${c.m}"/>` +
      `<ellipse cx="42" cy="110" rx="12" ry="7" fill="${c.m}"/><ellipse cx="78" cy="110" rx="12" ry="7" fill="${c.m}"/><ellipse cx="60" cy="52" rx="38" ry="32" fill="${c.m}"/><ellipse cx="60" cy="67" rx="18" ry="13" fill="${c.l}" stroke="none"/><path d="M55 60h10q0 5-5 6q-5-1-5-6z" fill="${c.d}" stroke-width="1"/>` },
    monster: { face: [60, 54], hat: [60, 23], w: 1, draw: c =>
      `<path d="M31 37Q14 30 17 12Q32 14 42 28zM89 37Q106 30 103 12Q88 14 78 28z" fill="${c.l}"/><path d="M24 74Q10 74 10 60M96 74Q110 74 110 60" fill="none" stroke-width="8"/>` +
      `<path d="M22 104V58Q22 23 60 23T98 58V104Q91 114 85 104Q78 114 72 104Q66 114 60 104Q54 114 48 104Q42 114 35 104Q29 114 22 104Z" fill="${c.m}"/>` +
      `<g fill="${c.d}" stroke="none" opacity=".45"><circle cx="34" cy="90" r="4"/><circle cx="45" cy="96" r="3"/><circle cx="85" cy="88" r="4.5"/><circle cx="75" cy="96" r="2.5"/></g>` },
    star: { face: [60, 58], hat: [60, 17], w: .62, draw: c =>
      `<path d="M60 14L73.5 42L104 46L82 67.5L87.5 98L60 83.5L32.5 98L38 67.5L16 46L46.5 42Z" fill="${c.d}" stroke-width="21"/><path d="M60 14L73.5 42L104 46L82 67.5L87.5 98L60 83.5L32.5 98L38 67.5L16 46L46.5 42Z" fill="${c.m}" stroke="${c.m}" stroke-width="14"/>` +
      `<path d="M57 20l-7 15" stroke="${c.l}" stroke-width="5" fill="none"/>` },
    dino: { face: [57, 46], hat: [57, 20], w: .95, draw: c =>
      `<path d="M80 92Q108 98 113 70Q100 80 86 72" fill="${c.m}"/><path d="M80 23l15-3-4 14 13 3-9 11 10 8-13 6" fill="${c.l}"/>` +
      `<rect x="33" y="96" width="19" height="16" rx="7" fill="${c.m}"/><rect x="63" y="96" width="19" height="16" rx="7" fill="${c.m}"/><path d="M31 74Q28 106 58 106T88 74Z" fill="${c.m}"/><path d="M42 80Q41 102 58 102T75 80Z" fill="${c.l}" stroke="none"/><path d="M45 88h26M47 95h22" stroke-width="2" opacity=".5"/>` +
      `<path d="M30 86q-9 0-10 7M86 84q8 1 8 8" fill="none" stroke-width="7"/><path d="M57 20Q94 20 94 50Q94 80 57 80T20 50Q20 20 57 20Z" fill="${c.m}"/><g fill="${c.d}" stroke="none"><circle cx="51" cy="61" r="1.8"/><circle cx="63" cy="61" r="1.8"/></g>` },
    cat: { face: [60, 51], hat: [60, 24], w: .9, draw: c =>
      `<path d="M86 98Q112 100 107 74" fill="none" stroke-width="12"/><path d="M86 98Q112 100 107 74" fill="none" stroke="${c.m}" stroke-width="6"/><path d="M25 46L23 13L49 27zM95 46L97 13L71 27z" fill="${c.m}"/><path d="M31 32L30 22L38 27zM89 32L90 22L82 27z" fill="${c.l}" stroke="none"/>` +
      `<path d="M36 78Q30 112 60 112T84 78Z" fill="${c.m}"/><path d="M47 84Q44 108 60 108T73 84Z" fill="${c.l}" stroke="none"/><ellipse cx="46" cy="110" rx="9" ry="5.5" fill="${c.m}"/><ellipse cx="74" cy="110" rx="9" ry="5.5" fill="${c.m}"/><ellipse cx="60" cy="53" rx="39" ry="30" fill="${c.m}"/>` +
      `<path d="M10 54l15 3M9 66l16-2M110 54l-15 3M111 66l-16-2" stroke-width="2.2"/><path d="M56 60h8l-4 5z" fill="${c.d}" stroke-width="1.5"/>` },
    octopus: { face: [60, 52], hat: [60, 22], w: 1, draw: c =>
      `<path d="M34 78Q32 98 17 97Q10 96 12 89M47 84Q46 108 32 111M60 86V112M73 84Q74 108 88 111M86 78Q88 98 103 97Q110 96 108 89" fill="none" stroke-width="16"/><path d="M34 78Q32 98 17 97Q10 96 12 89M47 84Q46 108 32 111M60 86V112M73 84Q74 108 88 111M86 78Q88 98 103 97Q110 96 108 89" fill="none" stroke="${c.m}" stroke-width="9.5"/>` +
      `<path d="M60 16Q100 16 97 58Q95 90 60 90T23 58Q20 16 60 16Z" fill="${c.m}"/><path d="M33 40Q36 29 45 25" fill="none" stroke="${c.l}" stroke-width="5"/>` },
  };
  const INK = "#1d3557";
  const starAt = (x, y, r) => `<path d="M${x} ${y - r}L${x + r * .3} ${y - r * .36}L${x + r} ${y - r * .28}L${x + r * .48} ${y + r * .2}L${x + r * .62} ${y + r * .85}L${x} ${y + r * .5}L${x - r * .62} ${y + r * .85}L${x - r * .48} ${y + r * .2}L${x - r} ${y - r * .28}L${x - r * .3} ${y - r * .36}Z" fill="#ffc93c" stroke="${INK}" stroke-width="2"/>`;
  const eye = (x, r) => `<circle cx="${x}" cy="0" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${x}" cy="1" r="${r * .62}" fill="${INK}" stroke="none"/><circle cx="${x + r * .25}" cy="${-r * .25}" r="${r * .24}" fill="#fff" stroke="none"/>`;
  const EYES = {
    round: eye(-14, 8.5) + eye(14, 8.5),
    happy: `<path d="M-22 3Q-14 -10 -6 3M6 3Q14 -10 22 3" fill="none" stroke="${INK}" stroke-width="4.5"/>`,
    sleepy: `<path d="M-22 -1Q-14 9 -6 -1M6 -1Q14 9 22 -1M-21 4l-3 3M21 4l3 3" fill="none" stroke="${INK}" stroke-width="4"/>`,
    one: eye(0, 13.5),
    glasses: eye(-14, 6.5) + eye(14, 6.5) + `<g fill="none" stroke="${INK}" stroke-width="3"><circle cx="-14" cy="0" r="12"/><circle cx="14" cy="0" r="12"/><path d="M-2 -1Q0 -3 2 -1"/></g>`,
    stars: starAt(-14, 0, 10.5) + starAt(14, 0, 10.5),
  };
  const MOUTH = {
    silly: `<path d="M-10 15Q0 27 10 15Z" fill="${INK}" stroke="${INK}" stroke-width="3"/><path d="M-2 20h9v6a4.5 4.5 0 0 1-9 0z" fill="#ff8a9e" stroke="${INK}" stroke-width="2"/>`,
    gentle: `<path d="M-7 16Q0 23 7 16" fill="none" stroke="${INK}" stroke-width="3.5"/>`,
    brave: `<path d="M-12 14H12Q9 27 0 27T-12 14Z" fill="#fff" stroke="${INK}" stroke-width="3"/>`,
    curious: `<ellipse cx="0" cy="19" rx="4.5" ry="5" fill="${INK}" stroke="none"/>`,
  };
  const BROWS = { brave: `<path d="M-22 -16L-9 -13M22 -16L9 -13" stroke="${INK}" stroke-width="3.5" fill="none"/>`, curious: `<path d="M-21 -14Q-14 -17 -7 -14M7 -17Q14 -23 21 -17" stroke="${INK}" stroke-width="3" fill="none"/>` };
  // Hats sit on (0, 0) = the top of the head; the bow tie and wand are placed from the face.
  const HAT = {
    party: `<path d="M-15 4L0 -26L15 4Q0 10 -15 4Z" fill="#ff8a9e"/><path d="M-9 -8L10 -6M-4.5 -17L5 -16" stroke="#ffc93c" stroke-width="4"/><circle cx="0" cy="-26" r="5" fill="#ffc93c"/>`,
    crown: `<path d="M-21 6L-24 -16L-11 -6L0 -21L11 -6L24 -16L21 6Q0 12 -21 6Z" fill="#ffc93c"/><circle cx="0" cy="0" r="3.5" fill="#e05252" stroke="none"/><circle cx="-12" cy="0" r="2.5" fill="#3fb8e6" stroke="none"/><circle cx="12" cy="0" r="2.5" fill="#3fb8e6" stroke="none"/>`,
    tuque: `<path d="M-25 6Q-24 -21 0 -21T25 6Z" fill="#e05252"/><rect x="-28" y="1" width="56" height="11" rx="5.5" fill="#fffdf8"/><circle cx="0" cy="-22" r="6.5" fill="#fffdf8"/>`,
    hard: `<path d="M-23 6Q-23 -17 0 -17T23 6Z" fill="#ffc93c"/><path d="M-7 -16V-2M7 -16V-2" stroke-width="2.5"/><rect x="-31" y="3" width="62" height="7" rx="3.5" fill="#ffc93c"/>`,
    flower: `<g transform="translate(17 0)"><g fill="#ff8a9e" stroke-width="2.5"><circle cx="0" cy="-9" r="6.5"/><circle cx="8.5" cy="-3" r="6.5"/><circle cx="5.5" cy="7" r="6.5"/><circle cx="-5.5" cy="7" r="6.5"/><circle cx="-8.5" cy="-3" r="6.5"/></g><circle cx="0" cy="0" r="6" fill="#ffc93c" stroke-width="2.5"/></g>`,
  };
  const HELD = {
    bow: `<g transform="translate(0 36)"><path d="M0 0L-16 -9V9ZM0 0L16 -9V9Z" fill="#e05252" stroke="${INK}"/><circle cx="0" cy="0" r="5" fill="#ffc93c" stroke="${INK}" stroke-width="2.5"/></g>`,
    wand: `<g transform="translate(41 28)"><path d="M-3 18L7 -8" stroke="${INK}" stroke-width="5"/>${starAt(9, -14, 13)}</g>`,
  };
  const colourOf = id => BUDDY_COLOURS.find(c => c.id === id) || BUDDY_COLOURS[0];
  /** The buddy as an SVG string. Only ids from the part tables are used, so nothing typed can end up in the markup. */
  function svg(profile, size = 120, view = "-6 -13 133 133") {
    const p = tidy(profile), c = colourOf(p.colour), b = BODY[p.body], hat = HAT[p.extra];
    const px = Math.max(16, Math.min(1000, Number(size) || 120));
    const lift = p.eyes === "glasses" && BROWS[p.mood] ? -3 : 0;
    return `<svg class="bd-svg bd-m-${p.mood}" viewBox="${view}" width="${px}" height="${px}" aria-hidden="true" focusable="false">` +
      `<g class="bd-all" stroke="${c.d}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${b.draw(c, !hat)}` +
      `<g transform="translate(${b.face[0]} ${b.face[1]})"><ellipse cx="-26" cy="13" rx="5.5" ry="3.5" fill="#ff8a9e" stroke="none" opacity=".75"/><ellipse cx="26" cy="13" rx="5.5" ry="3.5" fill="#ff8a9e" stroke="none" opacity=".75"/>` +
      `<g transform="translate(0 ${p.body === "bear" || p.body === "cat" ? 5 : 0})">${MOUTH[p.mood]}</g>` +
      `<g class="bd-eyes">${EYES[p.eyes]}</g>${p.eyes === "one" ? "" : `<g transform="translate(0 ${lift})">${BROWS[p.mood] || ""}</g>`}${HELD[p.extra] || ""}</g>` +
      (hat ? `<g transform="translate(${b.hat[0]} ${b.hat[1]}) scale(${b.w})" stroke="${INK}" stroke-width="3">${hat}</g>` : "") + `</g></svg>`;
  }

  /* ---------- styles (shared colours come from the page's design tokens) ---------- */
  const CSS = `
.bd-svg { display: block; overflow: visible; flex: none; }
.bd-svg .bd-all, .bd-svg .bd-eyes { transform-box: fill-box; }
.bd-all { transform-origin: 50% 100%; } .bd-eyes { transform-origin: 50% 50%; }
.bd-live .bd-eyes { animation: bd-blink 5.3s infinite; }
.bd-live .bd-m-silly .bd-all { animation: bd-silly 3s ease-in-out infinite; }
.bd-live .bd-m-gentle .bd-all { animation: bd-gentle 4s ease-in-out infinite; }
.bd-live .bd-m-brave .bd-all { animation: bd-brave 3.5s ease-in-out infinite; }
.bd-live .bd-m-curious .bd-all { animation: bd-curious 5s ease-in-out infinite; }
.bd-hop .bd-svg { animation: bd-hop .5s ease-out; }
@keyframes bd-blink { 0%, 94%, 100% { transform: none; } 97% { transform: scaleY(.1); } }
@keyframes bd-silly { 0%, 100% { transform: none; } 20% { transform: rotate(-7deg) scale(1.04, .96); } 40% { transform: rotate(7deg); } 60% { transform: rotate(-4deg) scale(.96, 1.04); } }
@keyframes bd-gentle { 0%, 100% { transform: none; } 50% { transform: scale(1.02, 1.035); } }
@keyframes bd-brave { 0%, 60%, 100% { transform: none; } 75% { transform: translateY(-7%) scale(1.03); } }
@keyframes bd-curious { 0%, 35%, 100% { transform: none; } 50%, 80% { transform: rotate(9deg); } }
@keyframes bd-hop { 0%, 100% { transform: none; } 40% { transform: translateY(-14px); } }
.bd-over[hidden], .bd-over [hidden] { display: none !important; }
.bd-over { position: fixed; inset: 0; z-index: 8; background: var(--cream); color: var(--ink); display: grid; justify-items: center;
  grid-template: "top" auto "stage" minmax(96px, 1fr) "work" auto / minmax(0, 1fr); overflow-y: auto; padding: 8px max(12px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); }
.bd-over button { font: inherit; font-weight: 600; color: var(--ink); border: 0; cursor: pointer; }
.bd-over button:focus-visible, .bd-over input:focus-visible { outline: 4px solid var(--ink); outline-offset: 2px; }
.bd-top { grid-area: top; width: 100%; max-width: 560px; display: flex; gap: 8px; }
.bd-top button { width: 52px; height: 52px; border-radius: 50%; background: var(--card); font-size: 1.4rem; box-shadow: 0 4px 0 rgba(29, 53, 87, .15); }
.bd-top .bd-gap { flex: 1; } .bd-top #bdAsk { width: 92px; border-radius: 26px; background: var(--hl); }
.bd-stage { grid-area: stage; min-height: 0; width: 100%; max-width: 560px; display: flex; align-items: center; justify-content: center; gap: 14px; padding: 4px 0 8px; }
.bd-pic { height: 100%; max-height: 240px; min-height: 88px; aspect-ratio: 1; flex: 0 1 auto; min-width: 88px; display: grid; place-items: center; }
.bd-pic .bd-svg { width: 100%; height: 100%; }
.bd-say { position: relative; flex: 0 1 260px; min-width: 0; background: var(--card); border: 3px solid var(--ink); border-radius: 22px; padding: 10px 14px; font-size: clamp(1rem, 4.5vw, 1.35rem); font-weight: 600; line-height: 1.2; overflow-wrap: anywhere; }
.bd-say b { display: block; color: var(--accent-dark); }
.bd-work { grid-area: work; width: 100%; max-width: 560px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.bd-tabs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.bd-tabs button { height: 52px; border-radius: 16px 16px 6px 6px; background: var(--card); display: grid; place-items: center; font-size: 1.5rem; line-height: 1; }
.bd-tabs button[aria-selected="true"] { background: var(--hl); box-shadow: inset 0 -5px 0 var(--ink); }
.bd-grid { display: grid; gap: 8px; }
.bd-opt { min-height: 64px; border-radius: 18px; background: var(--card); display: grid; place-items: center; padding: 4px; box-shadow: 0 4px 0 rgba(29, 53, 87, .15); }
.bd-opt[aria-pressed="true"] { outline: 5px solid var(--ink); outline-offset: -1px; background: var(--hl); }
.bd-opt .bd-svg { width: min(100%, 76px); height: auto; overflow: hidden; }
.bd-over .bd-opt:focus-visible { outline: 5px dashed var(--ink); outline-offset: 1px; }
.bd-dot { width: 44px; height: 44px; border-radius: 50%; display: block; }
.bd-look .bd-grid, .bd-moods .bd-grid { grid-template-columns: repeat(4, 1fr); }
.bd-look .bd-grid.bd-three { grid-template-columns: repeat(3, 1fr); }
.bd-mood { min-height: 136px; align-content: center; gap: 6px; font-size: .95rem; }
.bd-mood i { display: block; font-style: normal; font-size: 1.3rem; }
.bd-ng { grid-template-columns: repeat(3, 1fr); }
.bd-ng .bd-opt { min-height: 54px; font-size: .9rem; line-height: 1.1; padding: 4px 2px; }
.bd-ng .bd-opt span { font-size: 1.4rem; display: block; text-align: center; }
.bd-foot { display: flex; gap: 10px; justify-content: center; align-items: center; }
.bd-over .bd-yes { width: 100%; height: 60px; border-radius: 30px; background: var(--accent-dark); color: #fff; font-size: 1.7rem; box-shadow: 0 5px 0 var(--ink); }
.bd-over .bd-hold { position: relative; overflow: hidden; width: 100%; min-height: 48px; border-radius: 24px; background: var(--card); box-shadow: inset 0 0 0 2px #cfc6b6; font-size: .95rem; touch-action: none; -webkit-touch-callout: none; }
.bd-hold i { position: absolute; inset: 0; background: var(--hl); transform-origin: 0 50%; transform: scaleX(var(--p, 0)); } .bd-hold span { position: relative; }
.bd-type { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; } .bd-type label { font-weight: 600; } .bd-type p { margin: 0; color: var(--soft); font-size: .95rem; }
.bd-type div { display: flex; gap: 8px; }
.bd-type input { flex: 1; min-width: 0; min-height: 52px; font: inherit; font-size: 1.2rem; padding: 0 14px; border: 3px solid var(--ink); border-radius: 16px; background: var(--card); color: var(--ink); user-select: text; -webkit-user-select: text; }
.bd-over .bd-ok { min-width: 64px; border-radius: 16px; background: var(--ink); color: #fff; }
.bd-feel .bd-grid { grid-template-columns: repeat(2, 1fr); }
.bd-feel .bd-big { min-height: 92px; }
.bd-over .bd-big { border-radius: 24px; padding: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; box-shadow: 0 6px 0 rgba(29, 53, 87, .2); font-size: 1rem; line-height: 1.15; }
.bd-big .emo { font-size: 2.5rem; line-height: 1; }
.bd-pick .bd-grid { gap: 14px; padding: 2px 6px 4px; }
.bd-over .bd-pick .bd-big { min-height: 88px; flex-direction: row; gap: 14px; justify-content: flex-start; padding: 8px 18px; font-size: 1.3rem; text-align: left; }
.bd-pick .bd-big .emo { font-size: 3.2rem; } .bd-pick .bd-big .go { margin-left: auto; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; background: var(--accent-dark); color: #fff; visibility: hidden; }
.bd-pick .bd-big[aria-pressed="true"] { outline: 6px solid var(--ink); outline-offset: 1px; } .bd-pick .bd-big[aria-pressed="true"] .go { visibility: visible; }
.bd-quest .bd-tabs { grid-template-columns: repeat(6, 1fr); }
.bd-quest .bd-grid { grid-template-columns: repeat(2, 1fr); }
.bd-over .bd-q { min-height: 66px; border-radius: 18px; background: var(--card); display: flex; align-items: center; gap: 8px; padding: 4px 10px; box-shadow: 0 4px 0 rgba(29, 53, 87, .15); font-size: .95rem; line-height: 1.12; text-align: left; }
.bd-q i { font-style: normal; font-size: 1.9rem; line-height: 1; }
.bd-wonder { display: flex; gap: 8px; margin: 0; }
.bd-wonder input { flex: 1; min-width: 0; min-height: 52px; font: inherit; font-size: 1.05rem; padding: 0 14px; border: 3px solid var(--ink); border-radius: 26px; background: var(--card); color: var(--ink); user-select: text; -webkit-user-select: text; }
.bd-over .bd-wonder button { width: 60px; min-height: 52px; border-radius: 26px; background: var(--ink); color: #fff; font-size: 1.2rem; }
.bd-reply .bd-grid { padding: 2px 6px 4px; }
.bd-over .bd-reply .bd-big { min-height: 88px; flex-direction: row; gap: 14px; justify-content: flex-start; padding: 8px 18px; font-size: 1.3rem; text-align: left; }
.bd-reply .bd-big .emo { font-size: 3rem; } .bd-reply .bd-big .go { margin-left: auto; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; background: var(--accent-dark); color: #fff; visibility: hidden; }
.bd-reply .bd-big[aria-pressed="true"] { outline: 6px solid var(--ink); outline-offset: 1px; } .bd-reply .bd-big[aria-pressed="true"] .go { visibility: visible; }
.bd-over .bd-round { flex: 1; min-height: 56px; border-radius: 28px; background: var(--card); box-shadow: 0 4px 0 rgba(29, 53, 87, .15); font-size: 1.5rem; }
@media (min-width: 700px) and (min-height: 700px) { .bd-over { align-content: center; grid-template-rows: auto 260px auto; } .bd-feel .bd-grid { grid-template-columns: repeat(3, 1fr); } .bd-feel .bd-big { min-height: 130px; } }
@media (orientation: landscape) and (max-height: 699px) {
  .bd-over { grid-template: "top work" auto "stage work" minmax(0, 1fr) / minmax(0, 2fr) minmax(0, 3fr); gap: 0 14px; }
  .bd-stage { flex-direction: column-reverse; gap: 6px; } .bd-pic { flex: 1 1 0; min-height: 60px; height: auto; } .bd-say { flex: none; font-size: 1rem; padding: 6px 12px; }
  .bd-work { align-content: center; gap: 8px; } .bd-tabs button { height: 48px; } .bd-mood { min-height: 120px; }
  .bd-ng { grid-template-columns: repeat(4, 1fr); } .bd-ng .bd-opt { min-height: 52px; font-size: .9rem; }
  .bd-over .bd-yes { height: 52px; } .bd-feel .bd-grid { grid-template-columns: repeat(3, 1fr); } .bd-over .bd-feel .bd-big { min-height: 96px; font-size: .95rem; }
  .bd-top { gap: 5px; } .bd-top button, .bd-top #bdAsk { min-width: 44px; } .bd-top #bdAsk { width: 46px; font-size: .95rem; padding: 0; }
  .bd-quest .bd-grid { grid-template-columns: repeat(3, 1fr); } .bd-over .bd-q { min-height: 58px; font-size: .8rem; padding: 2px 6px; gap: 5px; } .bd-q i { font-size: 1.4rem; }
  .bd-wonder input, .bd-over .bd-wonder button { min-height: 46px; } .bd-over .bd-reply .bd-big { min-height: 66px; }
  .bd-pick .bd-grid { gap: 10px; } .bd-over .bd-pick .bd-big { min-height: 66px; } .bd-pick .bd-big .emo { font-size: 2.5rem; } .bd-over .bd-round { min-height: 50px; }
}
@media (orientation: landscape) and (max-width: 640px) { .bd-quest .bd-grid { gap: 6px; } .bd-over .bd-q { min-height: 52px; font-size: .75rem; line-height: 1.05; padding: 2px 4px; gap: 4px; } .bd-q i { font-size: 1.15rem; } .bd-over .bd-quest { gap: 6px; } .bd-over .bd-quest .bd-tabs button { height: 44px; } }
.bd-ask { color: var(--ink); font-size: 1rem; line-height: 1.45; user-select: text; -webkit-user-select: text; }
.bd-ask * { box-sizing: border-box; }
.bd-ask form { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 8px; align-items: center; margin: 0; }
.bd-ask form .bd-face { grid-row: 1 / 3; } .bd-ask label { grid-column: 2 / 4; font-weight: 700; font-size: 1.1rem; }
.bd-ask input { width: 100%; min-width: 0; min-height: 48px; padding: 0 14px; font: inherit; border: 2px solid var(--ink); border-radius: 24px; background: var(--card); color: var(--ink); }
.bd-ask button { font: inherit; font-weight: 600; cursor: pointer; border: 0; color: var(--ink); min-height: 44px; border-radius: 22px; padding: 0 16px; }
.bd-ask button.bd-send { min-height: 48px; background: var(--ink); color: #fff; }
.bd-ask button:focus-visible, .bd-ask input:focus-visible, .bd-ask a:focus-visible { outline: 4px solid var(--blue); outline-offset: 2px; }
@media (max-width: 559px) { .bd-ask form .bd-face { grid-row: auto; } .bd-ask form .bd-face .bd-svg { width: 56px; height: 56px; } .bd-ask label { align-self: center; } .bd-ask input { grid-column: 1 / 3; } }
.bd-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; } .bd-chips button { background: var(--card); box-shadow: inset 0 0 0 2px #cfc6b6; font-size: .95rem; text-align: left; }
.bd-answer { margin-top: 12px; } .bd-answer > div { background: var(--card); border-radius: 20px; padding: 14px 16px; overflow-wrap: anywhere; }
.bd-ask h3 { margin: 0 0 4px; font-size: 1.15rem; } .bd-ask h4 { margin: 12px 0 2px; font-size: 1rem; } .bd-ask p { margin: 0 0 8px; } .bd-ask p.bd-small { color: var(--soft); font-size: .95rem; }
.bd-steps { list-style: none; margin: 10px 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 8px; }
.bd-steps li { display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; gap: 0 10px; background: var(--cream); border-radius: 16px; padding: 8px 12px; box-shadow: inset 0 0 0 2px #e9e2d6; } .bd-steps li.bd-on { box-shadow: inset 0 0 0 3px var(--ink); }
.bd-steps .bd-step { flex: 0 0 100%; font-weight: 700; font-size: .95rem; }
.bd-ask a { color: var(--ink); font-weight: 600; text-underline-offset: 3px; } .bd-steps a, .bd-items a, .bd-ask a.bd-go { display: inline-flex; align-items: center; min-height: 44px; }
.bd-items { list-style: none; margin: 4px 0; padding: 0; } .bd-items li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; } .bd-items span { color: var(--soft); font-size: .95rem; }
@media (prefers-reduced-motion: reduce) { .bd-svg, .bd-svg * { animation: none !important; transition: none !important; } }
`;
  function addStyles() {
    if (document.getElementById("bd-css")) return;
    const s = document.createElement("style");
    s.id = "bd-css"; s.textContent = CSS;
    document.head.appendChild(s);
  }
  /** el("button", { class: "x", onclick: f, "aria-label": "…" }, "text" | node, …): words are always text, never markup. */
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const k in attrs) {
      if (k.startsWith("on")) n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    if (tag === "button" && !attrs.type) n.type = "button";
    n.append(...kids.filter(k => k !== null && k !== undefined));
    return n;
  }
  /** The drawing as a node. */
  function pic(p, size, view, cls = "") {
    const s = el("span", { class: cls, "aria-hidden": "true" });
    s.innerHTML = svg(p, size, view);   // built only from the part tables above
    return s;
  }

  /* ---------- picking games for a child ---------- */
  const catalogue = o => (o && o.catalogue) || (typeof CATALOGUE === "undefined" ? [] : CATALOGUE);
  const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  /** Rounds finished per game over the last n days on this device. */
  function played(n) {
    const out = {};
    try {
      const log = JSON.parse(load(PLAYS_KEY));
      if (!log || log.v !== 1 || !log.days) return out;
      for (let i = 0; i < n; i++) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const day = log.days[dayKey(d)] || {};
        for (const id in day) { const r = Number(day[id] && day[id].rounds) || 0; if (r > 0) out[id] = (out[id] || 0) + r; }
      }
    } catch (e) {}
    return out;
  }
  const joins = (feeling, g) => (g.k || []).some(k => feeling.k.includes(k) || feeling.k.includes(k.split(".")[0])) || (g.find || []).some(w => feeling.find.includes(w));
  /** The choices that have at least one game today. */
  const feelings = o => BUDDY_FEELINGS.filter(f => catalogue(o).some(g => joins(f, g)));
  /** All games for a choice, in a fresh order, the ones not played in the last 3 days first. */
  function suggest(id, o) {
    const f = BUDDY_FEELINGS.find(x => x.id === id), lately = played(3);
    if (!f) return [];
    return catalogue(o).filter(g => joins(f, g)).map(g => ({ g, r: (lately[g.id] ? 1 : 0) + Math.random() }))
      .sort((a, b) => a.r - b.r).map(x => x.g);
  }

  /* ---------- the child's helper and buddy maker (playroom only) ---------- */
  // opts: voice() → "girl" | "boy", games = the playroom's APPS, open(id), onOpen()
  function mountPlayroom(button, opts) {
    addStyles();
    let me = get(), draft = null, screen = "", tab = "body", at = 0, picked = null, pickedAt = 0, feel = null, list = [], from = 0, overArmed = null, seq = 0;
    const audio = new Audio();   // one shared element: iOS only lets an element a touch has started keep playing
    const root = el("div", { class: "bd-over", role: "dialog", "aria-modal": "true", "aria-label": "Your buddy", hidden: true });
    const top = el("div", { class: "bd-top" }), stage = el("div", { class: "bd-stage" }), work = el("div", { class: "bd-work" });
    const face = el("div", { class: "bd-pic bd-live" }), bubble = el("div", { class: "bd-say", "aria-live": "polite" });
    stage.append(face, bubble);
    root.append(top, stage, work);
    document.body.appendChild(root);

    /* ----- voice ----- */
    const clip = (name, text) => ({ clip: name, text: text || BUDDY_CLIPS[name] });
    const line = k => clip("buddy-" + k);
    function hush() {
      seq++;
      audio.onended = audio.onerror = null;
      try { audio.pause(); } catch (e) {}
      try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) {}
    }
    function speak(text, done) {
      try {
        if (!("speechSynthesis" in window) || !text) return done();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = .85; u.pitch = 1.2; u.onend = u.onerror = done;
        window.__utter = u;   // keep a reference so the browser does not drop it
        speechSynthesis.resume(); speechSynthesis.speak(u);
      } catch (e) { done(); }
    }
    /** Say lines one after another; a new say() cuts the old one off. */
    function say(...lines) {
      hush();
      const token = seq;
      const next = i => {
        if (token !== seq || i >= lines.length) return;
        const l = lines[i], voice = opts.voice() || "girl";
        let left = false;
        const on = () => { if (!left && token === seq) { left = true; next(i + 1); } };
        if (!l.clip) return speak(l.text, on);
        let fell = false;
        const fall = () => { if (!fell && token === seq) { fell = true; speak(l.text, on); } };
        audio.onended = on; audio.onerror = fall;
        audio.src = `${voice === "boy" ? "hub/audio-m/" : "hub/audio/"}${l.clip}.wav`;
        const p = audio.play();
        if (p && typeof p.catch === "function") p.catch(fall);
      };
      next(0);
    }
    const nameLine = p => {
      const n = BUDDY_NAMES.find(x => x.say === p.name);
      return n ? clip("buddy-n-" + n.say.toLowerCase()) : { text: p.name };   // a typed name has no clip: the device voice says it
    };

    /* ----- drawing the screens ----- */
    function show(p, words) {
      face.innerHTML = svg(p, 240);
      bubble.textContent = "";
      if (p.name) bubble.append(el("b", {}, p.name));
      bubble.append(words);
    }
    function hop() { face.classList.remove("bd-hop"); void face.offsetWidth; face.classList.add("bd-hop"); }
    function layout(name, bar, ...kids) {
      disarm();
      screen = name; at = performance.now();
      top.replaceChildren(...bar);
      work.className = "bd-work bd-" + name;
      work.replaceChildren(...kids);
    }
    const gap = () => el("span", { class: "bd-gap" });
    const icon = (e, label, onclick, id) => el("button", { "aria-label": label, onclick, id }, e);
    const xButton = () => icon("✕", "Close", close, "bdClose");
    const settled = f => ev => { if (performance.now() - at >= SCREEN_GAP) f(ev); };   // the tail of a double-tap never lands on the next screen

    function openMaker() {
      draft = { ...me }; tab = "body";
      look();
      show(draft, BUDDY_LINES.hi);
      say(line("hi"), line("tab-body"));
    }
    const TABS = [["body", "Body"], ["colour", "Colour"], ["eyes", "Eyes"], ["extra", "Hats and extras"], ["mood", "What it is like"]];
    function tabPic(k) {
      if (k === "body") return pic({ ...draft, extra: "none" }, 40);
      if (k === "colour") return "🎨";
      if (k === "eyes") return "👀";
      if (k === "extra") return "🎩";
      return "🎭";
    }
    function look() {
      const tabs = el("div", { class: "bd-tabs", role: "tablist", "aria-label": "Parts" });
      TABS.forEach(([k, label]) => tabs.append(el("button", { role: "tab", "aria-label": label, "aria-selected": String(k === tab), "data-tab": k,
        onclick: () => { tab = k; look(); show(draft, BUDDY_LINES["tab-" + k]); say(line("tab-" + k)); work.querySelector(`[data-tab="${k}"]`).focus(); } }, tabPic(k))));
      const grid = el("div", { class: "bd-grid" + (tab === "eyes" ? " bd-three" : ""), role: "group", "aria-label": TABS.find(t => t[0] === tab)[1] });
      PARTS[tab].forEach(o => {
        const p = { ...draft, [tab]: o.id }, f = BODY[p.body].face;
        const inside = tab === "colour" ? el("span", { class: "bd-dot", style: `background:${o.m};box-shadow:inset 0 0 0 4px ${o.d}` })
          : tab === "eyes" ? pic({ ...p, extra: "none" }, 76, `${f[0] - 32} ${f[1] - 24} 64 56`)
          : tab === "mood" ? pic(p, 76, undefined, "bd-live") : pic(p, 76);
        grid.append(el("button", { class: "bd-opt" + (tab === "mood" ? " bd-mood" : ""), "aria-label": o.say.replace("!", ""), "aria-pressed": String(draft[tab] === o.id), "data-pick": o.id,
          onclick: () => pick(o) }, inside, tab === "mood" ? el("span", { "aria-hidden": "true" }, el("i", {}, o.e), o.say.replace("!", "")) : null));
      });
      layout("look", [xButton(), gap(), ...(QA.length ? [askButton()] : []), icon("↺", "Start over", startOver, "bdOver"), icon("🎲", "Surprise me", surprise, "bdDice")],
        tabs, grid, el("div", { class: "bd-foot" }, el("button", { class: "bd-yes", id: "bdYes", "aria-label": "Done: pick a name", onclick: openNames }, "✓")));
    }
    function pick(o) {
      draft[tab] = o.id;
      look();
      work.querySelector(`[data-pick="${o.id}"]`).focus();
      if (tab === "mood") { show(draft, o.hello); say(clip("buddy-mood-" + o.id), clip("buddy-hello-" + o.id)); }
      else { show(draft, o.say); say(clip(`buddy-${tab}-${o.id}`)); }
      hop();
    }
    const any = a => a[Math.floor(Math.random() * a.length)];
    function surprise() {
      const was = JSON.stringify(draft);
      do { for (const k in PARTS) draft[k] = any(PARTS[k]).id; } while (JSON.stringify(draft) === was);
      look(); show(draft, BUDDY_LINES.surprise); hop(); say(line("surprise"));
      top.querySelector("#bdDice").focus();
    }
    function disarm() { clearTimeout(overArmed); overArmed = null; }
    function startOver() {
      if (!overArmed) {
        bubble.lastChild.textContent = BUDDY_LINES["over-ask"];
        say(line("over-ask"));
        overArmed = setTimeout(disarm, 4000);
        return;
      }
      forget(); me = get(); draft = { ...me }; tab = "body"; face_();
      look(); show(draft, BUDDY_LINES.over); hop(); say(line("over"));
      top.querySelector("#bdOver").focus();
    }

    function openNames() { names(false); show(draft, BUDDY_LINES.name); say(line("name")); }
    function names(typing) {
      const done = el("button", { class: "bd-yes", id: "bdYes", "aria-label": "Done", onclick: settled(finish) }, "✓");
      const bar = [icon("◀", "Back to the parts", () => { look(); show(draft, BUDDY_LINES["tab-" + tab]); say(line("tab-" + tab)); }, "bdBack"), gap(), xButton()];
      if (typing) {
        const input = el("input", { id: "bdName", maxlength: NAME_MAX, autocomplete: "off", autocapitalize: "words", spellcheck: "false", "aria-describedby": "bdNameNote" });
        const use = e => {
          e.preventDefault();
          const n = cleanName(input.value);
          if (!n) return input.focus();
          nameIt(n); names(false); work.querySelector("#bdYes").focus();
        };
        layout("names", bar, el("form", { class: "bd-type", onsubmit: use }, el("label", { for: "bdName" }, "A name for the buddy"),
          el("div", {}, input, el("button", { class: "bd-ok", type: "submit" }, "OK")),
          el("p", { id: "bdNameNote" }, "Up to 12 letters. Make one up, please don't use your child's name. It stays on this device.")));
        input.focus();
        return;
      }
      const grid = el("div", { class: "bd-grid bd-ng", role: "group", "aria-label": "Names" });
      BUDDY_NAMES.forEach(n => grid.append(el("button", { class: "bd-opt", "aria-label": n.say, "aria-pressed": String(draft.name === n.say), "data-name": n.say,
        onclick: settled(() => nameIt(n.say)) }, el("span", { "aria-hidden": "true" }, n.e), n.say)));
      layout("names", bar, grid, holdButton(), el("div", { class: "bd-foot" }, done));
    }
    function nameIt(n) {
      draft.name = n;
      work.querySelectorAll("[data-name]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.name === n)));
      show(draft, BUDDY_LINES["name-is"] + " " + n + "!");
      say(line("name-is"), nameLine(draft)); hop();
    }
    // Typing is for grown-ups: the same 2-second hold as the ⚙ button.
    function holdButton() {
      let timer = null, raf = 0, opened = false;
      const b = el("button", { class: "bd-hold", id: "bdHold", "aria-label": "Grown-ups: press and hold to type a name" }, el("i", { "aria-hidden": "true" }), el("span", {}, "Grown-ups: hold to type a name"));
      const stop = () => { clearTimeout(timer); timer = null; cancelAnimationFrame(raf); b.style.setProperty("--p", 0); };
      const start = () => {
        if (timer) return;
        const t0 = performance.now();
        const tick = () => { if (timer) { b.style.setProperty("--p", Math.min(1, (performance.now() - t0) / HOLD)); raf = requestAnimationFrame(tick); } };
        timer = setTimeout(() => { stop(); opened = true; hush(); names(true); }, HOLD);
        tick();
      };
      b.addEventListener("pointerdown", e => { if (e.button === 0) start(); });
      ["pointerup", "pointerleave", "pointercancel", "blur"].forEach(k => b.addEventListener(k, stop));
      b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) start(); } });
      b.addEventListener("keyup", stop);
      b.addEventListener("contextmenu", e => e.preventDefault());
      b.addEventListener("click", () => { if (!opened) { bubble.lastChild.textContent = BUDDY_LINES["name-help"]; say(line("name-help")); } });
      return b;
    }
    function finish() {
      set(draft); me = get(); face_();
      feelScreen(); show(me, BUDDY_LINES.ask); hop();
      say(line("love"), line("ask"));
    }

    function feelScreen() {
      const grid = el("div", { class: "bd-grid", role: "group", "aria-label": "Things to do" });
      feelings(opts).forEach((f, i) => grid.append(el("button", { class: "bd-big", "data-feel": f.id, style: `background:${["#ffd23f", "#8ddcf7", "#7fe3c4", "#ffbf73", "#d6c0ff", "#ffbccb"][i % 6]}`,
        onclick: settled(() => { feel = f; list = suggest(f.id, opts); from = 0; pickScreen(clip("buddy-feel-" + f.id)); }) },
        el("span", { class: "emo", "aria-hidden": "true" }, f.e), f.name)));
      layout("feel", [xButton(), gap(), icon("🎨", "Change your buddy", openMaker, "bdMake")], grid, el("div", { class: "bd-foot" }, QA.length ? el("button", { class: "bd-round", id: "bdAsk", "aria-label": "Ask me a question", onclick: settled(() => openQuestions()) }, "💬❓") : null, makeThings()));
      const first = grid.querySelector("button");
      if (first) first.focus();
    }
    const makeThings = () => el("button", { class: "bd-round", id: "bdGrown", "aria-label": "Print and make things", onclick: () => {
      bubble.lastChild.textContent = "Ask a grown-up to hold the ⚙️ button!"; hop(); say(line("grown-up"));
    } }, "🖍️✂️");
    function pickScreen(lead) {
      picked = null;
      const now = list.slice(from, from + 3);
      const grid = el("div", { class: "bd-grid", role: "group", "aria-label": feel.name + ": games" });
      now.forEach((g, i) => grid.append(el("button", { class: "bd-big", "data-game": g.id, "aria-pressed": "false", "aria-label": g.name, style: `background:${["#ffd23f", "#8ddcf7", "#ffbccb"][i]}`,
        onclick: settled(() => tapGame(g)) }, el("span", { class: "emo", "aria-hidden": "true" }, g.e), g.name, el("span", { class: "go", "aria-hidden": "true" }, "▶"))));
      const more = list.length > 3 ? el("button", { class: "bd-round", id: "bdMore", "aria-label": "Show me different games", onclick: () => {
        from = from + 3 >= list.length ? 0 : from + 3; pickScreen(line("more"));
      } }, "🔁") : null;
      layout("pick", [icon("◀", "Back", () => { feelScreen(); show(me, BUDDY_LINES.ask); say(line("ask")); }, "bdBack"), gap(), xButton()], grid, el("div", { class: "bd-foot" }, more, makeThings()));
      const words = now.length === 1 ? "one" : "pick-" + me.mood, clipName = "buddy-" + words;
      show(me, lead.clip === "buddy-more" ? lead.text : BUDDY_CLIPS[clipName]);
      say(lead, ...(lead.clip === "buddy-more" ? [] : [clip(clipName)]));
      grid.querySelector("button").focus();
    }
    /* ----- questions: tap a picture, or type ----- */
    const askButton = () => icon("💬❓", "Ask me a question", () => openQuestions(), "bdAsk");
    let page = "nature";
    function openQuestions(quiet) {
      questions(); show(me, BUDDY_LINES["ask-me"]);
      if (quiet) hush(); else say(line("ask-me"));
      work.querySelector(".bd-q").focus();
    }
    // Typing is optional: every question on the pages has a picture and is said when it is tapped.
    function wonder() {
      const input = el("input", { id: "bdWonder", type: "text", maxlength: 120, autocomplete: "off", spellcheck: "false", enterkeyhint: "send", "aria-label": "Type a question", placeholder: "Type a question" });
      return el("form", { class: "bd-wonder", onsubmit: e => { e.preventDefault(); if (input.value.trim()) wondered(input.value); else input.focus(); } },
        input, el("button", { type: "submit", "aria-label": "Ask" }, "Ask"));
    }
    function backButton() {
      return icon("◀", "Back", () => { if (!me.made) return openMaker(); feelScreen(); show(me, BUDDY_LINES.ask); say(line("ask")); }, "bdBack");
    }
    function questions() {
      const pages = BUDDY_FEELINGS.filter(f => QA.some(x => x.f === f.id && x.q));
      const tabs = el("div", { class: "bd-tabs", role: "tablist", "aria-label": "Kinds of questions" });
      pages.forEach(f => tabs.append(el("button", { role: "tab", "aria-label": f.name, "aria-selected": String(f.id === page), "data-page": f.id,
        onclick: () => { page = f.id; questions(); show(me, f.say); say(clip("buddy-feel-" + f.id)); work.querySelector(`[data-page="${f.id}"]`).focus(); } }, f.e)));
      const grid = el("div", { class: "bd-grid", role: "group", "aria-label": "Questions" });
      QA.filter(x => x.f === page && x.q).forEach(x => grid.append(el("button", { class: "bd-q", "data-q": x.id, onclick: settled(() => answer(x, true)) }, el("i", { "aria-hidden": "true" }, x.e), el("span", {}, x.q))));
      layout("quest", [backButton(), gap(), xButton()], wonder(), tabs, grid);
    }
    function answer(x, asked) {
      const g = catalogue(opts).find(c => c.id === x.game);
      reply(x.a, g ? [g] : [], [...(asked ? [clip("buddy-q-" + x.id)] : []), clip("buddy-a-" + x.id)]);
    }
    /** A typed question: a known answer, else a game about it, else a kind "let's ask a grown-up". Never kept or sent. */
    function wondered(text) {
      const x = know(text);
      if (x) return answer(x);
      const games = about(text, opts);
      if (games.length) reply(BUDDY_LINES["know-game"], games.slice(0, 1), [line("know-game")]);
      else reply(BUDDY_LINES["dont-know"], [], [line("dont-know")]);
    }
    function reply(words, games, lines) {
      picked = null;
      const grid = games.length ? el("div", { class: "bd-grid", role: "group", "aria-label": "A game about it" }) : null;
      games.forEach(g => grid.append(el("button", { class: "bd-big", "data-game": g.id, "aria-pressed": "false", "aria-label": g.name, style: "background:#8ddcf7", onclick: settled(() => tapGame(g)) },
        el("span", { class: "emo", "aria-hidden": "true" }, g.e), g.name, el("span", { class: "go", "aria-hidden": "true" }, "▶"))));
      const more = el("button", { class: "bd-round", id: "bdMoreQ", "aria-label": "More questions", onclick: settled(() => openQuestions(true)) }, "💬❓");
      layout("reply", [icon("◀", "Back to the questions", () => openQuestions(true), "bdBack"), gap(), xButton()], wonder(), ...(grid ? [grid] : []),
        el("div", { class: "bd-foot" }, el("button", { class: "bd-round", id: "bdSay", "aria-label": "Say it again", onclick: () => { show(me, words); say(...lines); hop(); } }, "🔊"), more));
      show(me, words); hop(); say(...lines);
      more.focus();
    }
    // Like the playroom: the first tap says the name, the second opens the game.
    function tapGame(g) {
      const now = performance.now();
      if (picked === g.id) {
        if (now - pickedAt < TAP_GAP) return;
        close(); opts.open(g.id);
        return;
      }
      picked = g.id; pickedAt = now;
      work.querySelectorAll("[data-game]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.game === g.id)));
      show(me, g.name + "! " + BUDDY_LINES.again); hop();
      const app = (opts.games || []).find(a => a.id === g.id) || {};
      say(app.clips === false ? { text: app.say || g.name } : clip("app-" + g.id, app.say || g.name), line("again"));
    }

    /* ----- open, close, keyboard ----- */
    let behind = [];
    function open() {
      if (!root.hidden) return;
      if (opts.onOpen) opts.onOpen();
      root.hidden = false;
      behind = [...document.body.children].filter(n => n !== root && !n.hasAttribute("inert") && !/^(SCRIPT|STYLE)$/.test(n.tagName));
      behind.forEach(n => n.setAttribute("inert", ""));
      me = get();
      if (me.made) { feelScreen(); show(me, BUDDY_LINES.ask); say(clip("buddy-hello-" + me.mood), line("ask")); }
      else { openMaker(); work.querySelector("[data-pick]").focus(); }
    }
    function close() {
      if (root.hidden) return;
      disarm(); hush();
      root.hidden = true;
      behind.forEach(n => n.removeAttribute("inert"));
      work.replaceChildren(); screen = "";
      button.focus();
    }
    root.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
      if (e.key === "Tab") {
        const all = [...root.querySelectorAll("button, input")], a = all[0], z = all[all.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
        return;
      }
      const box = e.target.closest(".bd-grid, .bd-tabs");
      if (!box || !e.key.startsWith("Arrow")) return;
      const bs = [...box.querySelectorAll("button")], cols = getComputedStyle(box).gridTemplateColumns.split(" ").length;
      const to = bs[bs.indexOf(e.target.closest("button")) + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key]];
      e.preventDefault();
      if (to) to.focus();
    });
    function face_() {   // the little buddy on the playroom button
      button.querySelector(".bd-face").innerHTML = svg(me, 64);
      button.setAttribute("aria-label", me.name ? `${me.name}, your buddy: ask me, or get help to pick` : "Your buddy: ask me, or get help to pick");
    }
    button.classList.add("bd-live");
    button.addEventListener("click", open);
    window.addEventListener("pageshow", e => { if (e.persisted) { close(); me = get(); face_(); } });
    face_();
    return { open, close };
  }

  /* ---------- answering grown-ups: words ---------- */
  // Words that carry no topic. Questions made only of these are answered by what they ask for (print, build, …).
  const STOP = new Set(("a about after again all also am an and any anything are as at away be because been before being best better between big both but by can cannot cant child children childs come could " +
    "daughter day days did different do does doing dont down each easy else enjoy enough ever every everything explain few find first for from fun game games app apps get gets getting girl boy give go goes going good got grown up ups had " +
    "hard has have having he hello help helps her here hers hey hi him his home house how i id idea ideas if im in inside into is isnt it its ive jk just keep kid kids kind kindergarten kindergartner know last learn learned learning learns let lets like likes " +
    "little lot love loves main making many may me mean minute minutes min mins month months more most much must my name need needs new nice no not now of off ok okay old older on once one only open or other our out over own page pages parent parents " +
    "people pick play played playing plays please practice practise practices practises practising practicing preschool preschooler pretty quick quickly ready really recommend right show should simple sk so some someone something son start started still stuff such suggest suggestion sure " +
    "tablet take teach teaches teaching tell than thank thanks that thats the their them then there these they thing things think this those three till time to today together tomorrow tonight too topic toddler toddlers topics try trying two under until us use used using very want wants was way ways we week weekend well were " +
    "change changes changed changing what whats when where which while who whos why will wish with without wont work working works would year years yes yet yo you young younger youngest your four five six ten phone screen screens computer morning afternoon evening bedtime minutes hour hours next daily " +
    "activity activities print prints printed printing printable printables printer printout printouts paper worksheet worksheets make build building craft crafts crafty project projects diy real create offscreen handson hands wonderhands wonder free rainy indoor indoors outside outdoors stuck bored boring sheet sheets booklet booklets available book books workbook workbooks paperback paperbacks fine skill skills download install age ages aged curriculum ontario follow follows cover covers expectation expectations full whole safe set sets call called made put see look looking show showing hear fit fits suitable appropriate toy toys dad mom mum grandma grandpa grandparent class classroom teacher school").split(" "));
  const PLAIN = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  /** One form for a word and its plural or -ing/-ed cousins: "counting", "counts" → "count". */
  function stem(w) {
    if (/^feelings?$/.test(w)) return "feeling";   // not the same as "feel the clues"
    if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
    else if (w.length > 4 && /(ch|sh|x|ss)es$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 3 && /[^su]s$/.test(w)) w = w.slice(0, -1);
    const cut = w.length > 5 && w.endsWith("ing") ? 3 : w.length > 5 && w.endsWith("ed") ? 2 : 0;
    if (cut && /[aeiouy]/.test(w.slice(0, -cut))) { w = w.slice(0, -cut); if (/([bdgmnprt])\1$/.test(w)) w = w.slice(0, -1); }
    return w.length > 4 && w.endsWith("e") ? w.slice(0, -1) : w;
  }
  const words = s => PLAIN(s).split(" ").filter(Boolean).map(stem);
  // Other words parents use → a word games are listed under. Only used when the word itself isn't known.
  const ALSO = Object.create(null), ALSO_WORDS = [];
  Object.entries({
    letters: "abc abcs alphabet handwriting writing write", reading: "literacy reader", spell: "spelled", math: "maths mathematics arithmetic numeracy",
    add: "addition plus sum sums", subtract: "subtraction minus", code: "programming program programmer coder algorithm robotics", coins: "cash penny pennies nickel dime quarter loonie toonie loonies toonies",
    measure: "bigger biggest smaller taller tallest longer longest shorter heavier heaviest lighter size sizes ruler scale", reptile: "snake lizard turtle", fish: "shark sharks", weather: "storm thunder sunny snowstorm",
    shape: "shapes hexagon oval diamond", sort: "classify organize organise", graph: "chart charts", world: "earth planet places", road: "roads cars driving pedestrian", mammal: "mammals dog whale", bird: "owl duck penguin", frog: "toad tadpole tadpoles",
    feelings: "emotion emotions angry anger mad sad upset tantrum tantrums worry worried scared kindness jealous frustrated", dance: "dancing", music: "song songs sing singing", exercise: "yoga stretch stretching active", story: "stories storytelling", nature: "outdoors recycle recycling",
    cut: "scissors cutting motor", colour: "color colors coloring crayons", trace: "tracing pencil",
  }).forEach(([to, list]) => list.split(" ").forEach(w => { ALSO_WORDS.push([w, stem(to)]); (ALSO[stem(w)] = ALSO[stem(w)] || []).push(stem(to)); }));

  /** Whether typing a gave b by one small slip (two in long words). The first letter must match. */
  function slip(a, b) {
    if (a[0] !== b[0] || Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 4) return false;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    const n = d[a.length][b.length], long = Math.min(a.length, b.length);
    if (long >= 8) return n <= 2;
    // In short words one swapped letter is often a real other word (plane/plant), so only a missing, extra or turned-round letter counts.
    return n === 1 && (long >= 6 || a.length !== b.length || [...a].sort().join() === [...b].sort().join());
  }

  const GENERIC = new Set(["friend", "pal", "mate", "buddy", "maker", "explorer", "picture"].map(stem));
  const topicWords = s => words(s).filter((w, i, all) => !STOPPED.has(w) && !/^\d+$/.test(w) && all.indexOf(w) === i);
  const STOPPED = new Set([...STOP].map(stem));
  const holds = (hay, needle) => needle.length > 0 && hay.some((_, i) => needle.every((w, j) => hay[i + j] === w));
  let indexed = null, indexOf = null;
  function index(cat) {
    if (indexOf === cat) return indexed;
    indexOf = cat;
    indexed = cat.map(g => {
      const paper = (list, more) => list.map(x => ({ x, all: words(x.name), w: topicWords(x.name + " " + (more ? x[more] : "")) }));
      return { g, name: words(g.name), nameW: topicWords(g.name).filter(w => !GENERIC.has(w)), find: (g.find || []).map(words), skills: topicWords(g.skills),
        prints: paper(g.prints || [], "kind"), activities: paper(g.activities || []), crafts: paper(g.crafts || []) };
    });
    return indexed;
  }
  /** Games for a list of topic words, best first: [{ g, score, hit: Set of words, ... }]. */
  function rank(cat, all, topic) {
    return index(cat).map(ix => {
      let score = 0;
      const hit = new Set(), named = holds(all, ix.name), phrase = ix.find.some(f => f.length > 1 && holds(all, f));
      if (named) score += 100;
      for (const f of ix.find) if (f.length > 1 && holds(all, f)) { score += 12; f.forEach(w => hit.add(w)); }
      const papers = [...ix.prints, ...ix.activities, ...ix.crafts], full = papers.filter(p => p.all.length > 1 && holds(all, p.all));
      if (full.length) { score += 14; full.forEach(p => p.all.forEach(w => hit.add(w))); }
      for (const w of topic) {
        const s = ix.find.some(f => f.length === 1 && f[0] === w) ? 10 : ix.nameW.includes(w) ? 6 : ix.skills.includes(w) ? 4 : papers.some(p => p.w.includes(w)) ? 3 : 0;
        if (s) { score += s; hit.add(w); }
      }
      const paper = phrase ? null : ["activities", "crafts", "prints"].find(k => ix[k].some(p => full.includes(p)));
      return { ix, g: ix.g, score, hit, named, paper };
    }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
  }
  /** Swap words nobody knows for a known one: another word for it, or a small typing slip. */
  function understand(cat, topic, text) {
    const written = new Map();   // every word the catalogue uses, as written → its stem
    cat.forEach(g => [...(g.find || []), g.name, g.skills, ...["prints", "activities", "crafts"].flatMap(k => (g[k] || []).map(p => p.name + " " + (p.kind || "")))]
      .forEach(x => PLAIN(x).split(" ").forEach(w => written.set(w, stem(w)))));
    const known = new Set(written.values()), typed = PLAIN(text).split(" "), guesses = [], missed = [];
    const out = topic.map(w => {
      if (known.has(w)) return w;
      const also = (ALSO[w] || []).find(x => known.has(x));
      if (also) return also;
      const as = typed.find(x => stem(x) === w) || w;   // slips are looked for in whole words, before endings are cut
      const near = [...written.keys()].find(k => !STOP.has(k) && slip(as, k));
      const word = near ? written.get(near) : (ALSO_WORDS.filter(([k]) => as.length > 6 && slip(as, k)).map(([, to]) => to).find(x => known.has(x)));
      if (!word) { missed.push(w); return null; }
      guesses.push([w, word]);
      return word;
    }).filter(Boolean);
    return { out: [...new Set(out)], guesses, missed };
  }

  /* ---------- questions with a ready answer (hub/answers.js) ---------- */
  const QA = typeof BUDDY_QA === "undefined" ? [] : BUDDY_QA, HELP = typeof BUDDY_HELP === "undefined" ? [] : BUDDY_HELP;
  const ABOUT_GAME = typeof BUDDY_GAMES === "undefined" ? {} : BUDDY_GAMES;
  let keyed = null;
  /** The row that answers this: every word of one of its keys is there (small typing slips allowed); most words wins. */
  function know(text) {
    const said = PLAIN(String(text == null ? "" : text).slice(0, 200)), typed = said.split(" ").filter(Boolean), roots = typed.map(stem);
    if (!typed.length) return null;
    keyed = keyed || QA.map(x => ({ x, q: PLAIN(x.q || ""), keys: x.keys.map(k => PLAIN(k).split(" ")) }));
    const there = w => roots.includes(stem(w)) || (w.length > 4 && typed.some(t => !STOP.has(t) && slip(t, w)));
    let best = null, most = 0;
    for (const { x, q, keys } of keyed) {
      if (q && q === said) return x;
      for (const k of keys) if (k.every(there)) { if (x.first) return x; if (k.length > most) { best = x; most = k.length; } }
    }
    return best;
  }
  /** Games that are clearly about a typed question: every topic word is known, and one is a word the game is listed under. */
  function about(text, o) {
    const cat = catalogue(o), all = words(text), known = understand(cat, topicWords(text), text);
    if (!known.out.length || known.missed.length) return [];
    const ranked = rank(cat, all.map(w => (known.guesses.find(x => x[0] === w) || [w, w])[1]), known.out);
    return ranked.filter(r => r.score >= 6 && r.score >= ranked[0].score * .6).map(r => r.g);
  }

  /* ---------- answering grown-ups: the four steps ---------- */
  const folder = g => g.extras ? g.extras.replace(/index\.html$/, "") : "";
  /** The page of a game's extras that holds this project (its cards are paged; hub/extras-config.js can hide prints). */
  function craftHref(g, craft) {
    const pick = typeof EXTRAS_PRINTS === "object" && EXTRAS_PRINTS && EXTRAS_PRINTS[g.id];
    const shown = Array.isArray(pick) ? pick.length : g.prints.length, cards = g.activities.length + g.crafts.length;
    const i = g.activities.length + g.crafts.indexOf(craft);
    const page = (shown <= 6 && cards <= 3) || i < 2 ? 1 : 2 + Math.floor((Math.max(0, shown - 6) + i - 2) / 6);
    return `${folder(g)}index.html${page > 1 ? "?page=" + page : ""}#craftTitle`;
  }
  const strand = k => k[0], number = k => parseInt(k.slice(1), 10);
  /** For a step a game doesn't have yet: the game nearest in the curriculum that has one. */
  function nearest(cat, g, key) {
    let best = null, gap = 99;
    for (const o of cat) {
      if (o === g || !(o[key] || []).length) continue;
      for (const a of g.k || []) for (const b of o.k || []) {
        if (strand(a) === strand(b) && Math.abs(number(a) - number(b)) < gap) { gap = Math.abs(number(a) - number(b)); best = o; }
      }
    }
    return gap <= 3 ? best : null;
  }
  function steps(cat, g, topic, all, focus) {
    const best = (key, extra) => {
      const list = index(cat).find(x => x.g === g)[key];
      let top = null, most = 0;
      list.forEach(p => { const s = p.w.filter(w => topic.includes(w)).length + (p.all.length > 1 && holds(all, p.all) ? 10 : 0) + (extra ? extra(p.x) : 0); if (s > most) { most = s; top = p.x; } });
      return top;
    };
    const askedCraft = best("crafts"), askedPrint = best("prints", x => all.includes(stem("poster")) && x.kind === "Poster" ? 2 : 0);
    const craft = askedCraft || (askedPrint && g.crafts.find(c => c.from === askedPrint.name)) || g.crafts[0];
    // Asked what to build: the print that goes with the project, not another one on the same topic.
    const goesWith = craft && g.prints.find(p => p.name === craft.from);
    const print = (focus === "build" && goesWith) || askedPrint || goesWith || g.prints[0];
    const act = best("activities") || g.activities[0];
    const row = (id, step, x, href, note, key, none) => {
      if (x) return { id, step, name: x.name, e: x.e || "🖨️", href, note };
      const o = nearest(cat, g, key), y = o && o[key][0];
      return { id, step, name: none, e: "", href: null, note: "", instead: y ? { name: y.name, game: o.name, href: hrefOf(o, key, y) } : null };
    };
    return [
      { id: "play", step: "Play", name: g.name, e: g.e, href: g.href, note: `ages ${g.ages}` },
      row("print", "Print", print, print && folder(g) + print.href, print && print.kind, "prints", "No prints yet"),
      row("together", "Do it together", act, act && hrefOf(g, "activities", act), act && act.time, "activities", "No idea card yet"),
      row("build", "Build it real", craft, craft && hrefOf(g, "crafts", craft), craft && `goes with the “${craft.from}” print`, "crafts", "No project yet"),
    ];
  }
  const hrefOf = (g, key, x) => key === "prints" ? folder(g) + x.href : key === "activities" ? `${folder(g)}index.html?print=${encodeURIComponent(x.slug)}` : craftHref(g, x);

  /* ---------- answering grown-ups: questions ---------- */
  const CHIPS = ["Which game is best for age 4?", "What can I print for numbers?", "Make a plan for this week", "Rainy day ideas", "How do the levels work?", "We have 5 minutes", "I don't have a printer", "What order should we do things in?",
    "How much screen time is this?", "Is it free? Is anything saved?", "What has my child been practising?"];
  const chipsFor = said => CHIPS.filter(c => PLAIN(c) !== said).slice(0, 5);
  const item = (g, key, x) => ({ e: x.e || g.e, name: x.name, href: hrefOf(g, key, x), note: [g.name, x.time || (key === "prints" ? x.kind : "")].filter(Boolean).join(" · ") });
  const gameItem = g => ({ e: g.e, name: g.name, href: g.href, note: `ages ${g.ages} · ${g.skills}` });
  /** The print service in hub/print-delivery.js, when it has a proper https address. */
  function shop() {
    const d = typeof PRINT_DELIVERY === "object" && PRINT_DELIVERY;
    return d && d.name && /^https:\/\/[^\s"'<>]+$/.test(d.href) ? { name: String(d.name), href: d.href, affiliate: d.affiliate !== false } : null;
  }
  /** One from each game in turn, so a list isn't all about one topic. */
  function spread(cat, key, ok = () => true, n = 4) {
    const rows = cat.map(g => (g[key] || []).filter(x => ok(x, g)).map(x => item(g, key, x))), out = [];
    for (let i = 0; out.length < n && rows.some(r => r[i]); i++) for (const r of rows) if (r[i] && out.length < n) out.push(r[i]);
    return out;
  }
  const OUTSIDE = /walk|bird|chalk|snow|rain|sign|flashlight|nature/i;   // ideas whose names say they need the outdoors or the weather
  const ages = g => { const m = String(g.ages).match(/(\d+)\D+(\d+)/); return m ? [Number(m[1]), Number(m[2])] : [3, 6]; };
  const minutes = t => { const m = String(t).match(/^(\d+)(?:\D+\d+)? min$/); return m ? Number(m[1]) : null; };   // "10 min + 3 h" isn't quick

  function askedAge(t) {
    const small = t.match(/\b(\d{1,2}) ?(?:months?|mo) old\b/);
    if (small) return Math.floor(small[1] / 12);
    const word = { three: 3, four: 4, five: 5, six: 6, two: 2, seven: 7, eight: 8 };
    const n = "(\\d{1,2}|two|three|four|five|six|seven|eight)";
    const m = t.match(new RegExp(`\\b${n} ?(?:and a half )?(?:year|yr|yo)s?\\b`)) || t.match(new RegExp(`\\b(?:age|aged|ages) ${n}\\b`)) || t.match(new RegExp(`\\b(?:is|turned|just turned|hes|shes) ${n}$`));
    if (m) return word[m[1]] || Number(m[1]);
    return /\bjk\b|junior kindergarten/.test(t) ? 4 : /\bsk\b|senior kindergarten/.test(t) ? 5 : null;
  }

  function ask(text, o) {
    const cat = catalogue(o), raw = String(text == null ? "" : text).slice(0, 200), t = PLAIN(raw), all = words(raw);
    const say = (intent, title, body, more = {}) => ({ intent, title, text: body, games: [], steps: [], items: [], links: [], chips: chipsFor(t), guess: [], ...more });
    const has = re => re.test(t);
    if (!t) return say("empty", "Ask me about a topic", "Try a word like “counting”, or pick a question below.");

    const topicAll = topicWords(raw), known = understand(cat, topicAll, raw);
    // Words put right (typing slips, other words for it) also count inside a name or phrase.
    const fixed = all.map(w => { const g = known.guesses.find(x => x[0] === w); return g ? g[1] : w; });
    let ranked = rank(cat, fixed, known.out);
    const age = askedAge(t);
    const pop = ranked[0], topic = pop && pop.score >= 3 ? pop : null;
    const rainy = has(/\brain(y|ing) (day|weekend|afternoon|morning)|stuck (inside|at home|indoors)|indoors?\b|snow day|its raining/);
    const quickM = t.match(/\b(\d{1,2}|five|ten) ?(?:min|mins|minute|minutes)\b/), quick = quickM || has(/\b(quick|short|fast|few minutes|not much time|no time)\b/) && !topic;
    const noPrinter = has(/(no|dont have|havent got|without|broken|out of) (a |an |any |my |our )*(printer|ink|paper)|printer (is |isnt )?(broken|not|out)|cant print|not print|without print/);
    let focus = has(/\b(print\w*|worksheets?|posters?|colou?ring (page|sheet)s?|tracing)\b/) && !noPrinter ? "print"
      : has(/\b(together|activit\w+|off ?screen|hands ?on|with me|away from the (screen|tablet))\b/) ? "together"
      : has(/\b(build|crafts?|crafty|mak(?:e|ing)(?! (?:new )?friends?)|diy|projects?|for real|real life)\b/) ? "build" : "play";

    // "Bird feeder" or "scissors" names a print, an idea or a project rather than a game: open the answer on that step.
    if (topic && focus === "play" && !topic.named && (topic.paper || topic.score <= 3 * topic.hit.size)) {
      const key = topic.paper || ["activities", "crafts", "prints"].find(k => topic.ix[k].some(p => p.w.some(w => known.out.includes(w))));
      focus = { prints: "print", activities: "together", crafts: "build" }[key] || focus;
    }

    // A child's kind of question with a ready answer, and whether the name of a print, idea or project is in the question.
    const fact = know(raw), asks = /^(why|what|whats|how|who|where|when|is|are|do|does|can)\b/.test(t);
    const card = topic && ["prints", "activities", "crafts"].some(k => topic.ix[k].some(p => p.all.length > 1 && holds(fixed, p.all)));

    /* curriculum codes: "A6.3", or "A6" with a word like curriculum */
    const code = raw.match(/\b([a-d]\d{1,2}\.\d{1,2})\b/i) || (/^\s*[a-d]\d{1,2}\s*\??\s*$/i.test(raw) || has(/curriculum|expectation|code/) ? raw.match(/\b([a-d]\d{1,2})\b/i) : null);
    if (code) {
      const c = code[1].toUpperCase(), found = cat.filter(g => (g.k || []).some(k => k === c || k.startsWith(c + ".")));
      if (!found.length) return say("unknown", `Nothing for ${c} yet`, `No game is linked to expectation ${c}. Try asking for the topic in plain words.`);
      return topicAnswer(found, [], `Linked to ${c}: ${found[0].name}`, { code: c });
    }

    /* questions about the site itself */
    if (has(/\b(sign (up|in|me)|log ?in|accounts?|register|privacy|private|tracking|tracked|do you track|track (my|me|us|our)|ads?|adverts?|advertising|saved?|stored|collect\w*|share my|use cookies|personal|delete)\b/) && !has(/\bads? (up|to|two|with)\b/))
      return say("saved", "Nothing leaves this device", "No accounts, no ads, no tracking. This browser remembers a few things for you: the voice, evening colours, rounds finished, and your child's buddy. You can clear the rounds on the grown-ups page, and ↺ in the buddy maker deletes the buddy.");
    if (has(/screen ?time|too much (time|screen|tablet)|how (long|much) (should|can|may|do|does|is).*(play|day|screen|round|game)|limit/) && !has(/how much (is|does) .*cost/))
      return say("screen", "A few minutes, then off the screen", "One game takes a few minutes. The rest happens off the screen, with you. For ages 2 to 5, Canada's paediatricians suggest about an hour or less of screen time a day, and using screens together.", { links: [{ name: "Where this comes from", href: "welcome/index.html" }] });
    if (has(/\b(are you|is this|is it) (an? )?(ai|real|person|human|robot|bot|chatbot|chatgpt)\b|who are you|what are you|chatgpt|artificial intelligence/))
      return say("buddy", "I'm a small helper, not a person and not AI", "I match your words to our own list of games, prints and ideas. If something isn't on the list, I'll say so.");
    if (has(/\b(change|new|delete|name|rename|design|make) .*buddy\b|\bbuddy\b.*(name|look|change)/))
      return say("buddy", "Your child's buddy", "Tap the buddy in the playroom, then 🎨 to change how it looks or its name. ↺ starts over and deletes the old one.", { links: [{ name: "Open the playroom", href: "index.html" }] });

    /* a plan for the week: five short days, by topic and age */
    if (!card && has(/\b(plan|plans|learning path|course|courses|lesson|lessons|schedule)\b/) && !has(/\b(plane|trip|travel|vacation|party)\b/)) return plan();
    const help = noPrinter || card ? null : HELP.find(h => h.on.test(t) && !(h.off && h.off.test(t)) && !(h.topic === false && topic));
    if (help) {
      const g = cat.find(x => x.id === help.game) || (help.ideas && topic ? topic.g : null);
      return say("help", help.title, help.text, { help: help.id, links: help.link ? [{ name: help.link[0], href: help.link[1] }] : [],
        items: help.ideas ? (g && g.activities.length ? g.activities.map(x => item(g, "activities", x)).slice(0, 3) : spread(cat, "activities", undefined, 3)) : g ? [gameItem(g)] : [] });
    }

    if (noPrinter) {
      const some = topic ? cat.filter(g => ranked.some(r => r.g === g && r.score >= topic.score * .6)) : cat;
      const home = list => [...spread(list, "activities", x => !x.from, 2), ...spread(list, "crafts", x => x.needsPrint === false, 3)];
      const mine = home(some), prints = spread(some, "prints", undefined, 3);
      return say("noprinter", "No printer? Two ways to go", "Make something with things from home, or have the pages printed for you.",
        { items: mine.length ? mine : home(cat), itemsTitle: "1. No printing needed", deliver: { title: "2. Print it and get it delivered", items: prints.length ? prints : spread(cat, "prints", undefined, 3), shop: shop() } });
    }
    if (rainy) {
      const some = topic && !["rain", "weather"].some(w => topic.hit.has(w)) ? [topic.g] : cat;
      const inside = x => !OUTSIDE.test(x.name);
      const list = [...spread(some, "crafts", inside, 2), ...spread(some, "activities", inside, 2)];
      return say("rainy", "Rainy day ideas", "Pick one to make and one to do together, all indoors.", { items: list.length ? list : [...spread(cat, "crafts", inside, 2), ...spread(cat, "activities", inside, 2)] });
    }
    if (quick) {
      const n = quickM ? ({ five: 5, ten: 10 }[quickM[1]] || Number(quickM[1])) : 10;
      const fits = (from, m) => spread(from, "activities", x => minutes(x.time) !== null && minutes(x.time) <= m);
      let list = topic ? fits([topic.g], n) : [];
      if (!list.length) list = fits(cat, n);
      if (list.length) return say("quick", `Ideas for ${n} minutes`, "Short things to do together, off the screen.", { items: list });
      return say("quick", `Nothing as short as ${n} minutes`, "These are the shortest ideas I have.", { items: fits(cat, 15) });
    }
    if (topic && !topic.named && !known.missed.length && topic.score < 6 && has(/\b(order|sequence)\b/)) ranked = [];
    if (has(/what (order|sequence|next|now|do we do (next|first|after))|which (order|first)|where (do|should|to) .*start|how (do|does|should) (i|we|it|this) (use|work|start)|in order|after the game|steps\b/) && !(topic && topic.score >= 10 && !has(/order|sequence/)))
      return say("order", "Play, print, do it together, build it real", "Start with one game. Then try one print, one thing to do together, and one thing to build. Spread it over a few days if you like, and stop while it's still fun.", { items: orderItems(cat) });
    if (has(/\b(practi[cs]e books?|workbooks?|paperbacks?)\b/) || (has(/\bbooks?\b/) && !topic)) {
      const all = cat.filter(g => g.book), mine = topic ? all.filter(g => g === topic.g) : [], books = mine.length ? mine : all, sold = books.filter(g => g.book.status === "available");
      return say("book", sold.length ? "Practice books" : "Practice books are coming", sold.length ? "These paperbacks are out. Each game's extras page says more." : "The paperbacks aren't out yet. Each game's extras page has a preview, and the free prints are ready now.",
        { items: (sold.length ? sold : books).slice(0, 4).map(g => ({ e: g.e, name: g.book.title, href: g.extras, note: `${g.book.pages} pages` })) });
    }
    if (has(/\b(costs?|price|priced|expensive|subscription|subscribe|(have|need) to pay|do (i|we) pay|really free|is (it|this|everything|all of (it|this)) (all |really )?free|how much is (it|this))\b/) || (!topic && has(/\bfree\b/)))
      return say("free", "Yes, it's free", "The games, prints and ideas are free, with no ads and no accounts. The practice books are optional.");
    if (has(/progress|been (practi[sc]|play|learn|do)|how is .*doing|what (does|did|has|is) (my|our|the) (child|kid|kids|son|daughter)\w* (practi|learn|play|work|do)/) && !topic) {
      const week = played(7), list = cat.filter(g => week[g.id]).sort((a, b) => week[b.id] - week[a.id]);
      if (!list.length) return say("practise", "No rounds finished yet this week", "When a round is finished on this device, I can tell you what it practised.");
      return say("practise", "This week on this device", "Finished rounds, and what each game practises.", { games: list.map(g => g.id), items: list.slice(0, 6).map(g => ({ ...gameItem(g), note: `${week[g.id]} ${week[g.id] === 1 ? "round" : "rounds"} · ${g.skills}` })) });
    }
    if (has(/\b(voices?|girl voice|boy voice|accent)\b/) && !topic)
      return say("voice", "Changing the voice", "In the playroom, hold the ⚙️ button for 2 seconds and pick a voice there. Each game has its own voice setting behind its ⚙️ button.", { links: [{ name: "Open the playroom", href: "index.html" }] });
    if (has(/\b(download|install|app store|play store)\b/) && !topic)
      return say("install", "Nothing to install", "Everything opens in the browser, on a phone, a tablet or a computer.", { links: [{ name: "Open the playroom", href: "index.html" }] });
    if (has(/who (made|makes|built|created|is behind)/) && !topic)
      return say("about", "Made by a parent in Ontario", "The story behind Little Wonderhands is on the welcome page.", { links: [{ name: "Read the welcome page", href: "welcome/index.html" }] });
    if (has(/\bsafe\b/) && !topic)
      return say("saved", "Made for small children", "The games have no ads, no accounts, no tracking and no links out to other sites. Settings sit behind a 2-second hold.");
    if (has(/\b(curriculum|ontario|kindergarten program)\b/) && !topic)
      return say("curriculum", "Linked to Ontario Kindergarten (2026)", "Each game is linked to expectations in the 2026 program. The links are our own judgment, not an official match. Ask me a code like “A6.8”, or a topic.", { chips: ["A6.8", "A2.4", "A9.1", ...chipsFor(t).slice(0, 2)] });

    if (topic) return topicAnswer(ranked.map(r => r.g), known.guesses, null, {});
    if (known.missed.length) return unknown();
    if (age !== null) {
      const fit = cat.filter(g => { const [a, b] = ages(g); return age >= a && age <= b; });
      if (!fit.length) return say("age", "Made for ages 3 to 6", age < 3 ? "The games may be too early at this age. Sitting together with the do-it-together ideas is a gentler start." : "Most children this age will find the games easy. The projects may still be fun together.", { items: spread(cat, age < 3 ? "activities" : "crafts", undefined, 3) });
      return say("age", `Good at age ${age}`, "Any of these is a good place to start. Let your child pick.", { games: fit.map(g => g.id), items: starters(fit).map(gameItem) });
    }
    if (focus === "print") return say("print", "Free prints", "Each one is a single page, black and white. Ask me for a topic to see more.", { items: spread(cat, "prints", undefined, 5) });
    if (focus === "together" || has(/what (can|could|should|do) (we|i|you) do|(something|things?|anything) to do/)) return say("together", "Do it together", "Short ideas for you and your child, off the screen.", { items: spread(cat, "activities", undefined, 5) });
    if (focus === "build") return say("build", "Build it real", "Projects with things from home. A grown-up does the cutting.", { items: spread(cat, "crafts", undefined, 5) });
    if (has(/\b(games?|apps?|play|start|recommend|suggest\w*|best|ideas?|bored)\b/)) return say("games", "Good games to start with", "Tell me a topic or an age and I can narrow it down.", { games: cat.map(g => g.id), items: starters(cat).map(gameItem) });
    if (has(/^(hi|hello|hey|help|thanks|thank you)\b|what can you do/)) return say("hello", "Hello!", "Ask me for a topic, an age, something to print, or something to make.");
    return unknown();

    function plan() {
      const ok = g => age === null || (age >= ages(g)[0] && age <= ages(g)[1]);
      const near = topic ? ranked.filter(r => r.score >= Math.min(6, topic.score)).map(r => r.g) : [];
      // The topic's own games, then others from the same picture choice; with no topic, one from each choice in turn.
      const kin = near.length ? BUDDY_FEELINGS.filter(f => joins(f, near[0])).flatMap(f => cat.filter(g => joins(f, g))) : [];
      const turns = BUDDY_FEELINGS.map(f => cat.filter(g => joins(f, g) && ok(g))), mixed = [];
      for (let i = 0; turns.some(r => r[i]); i++) turns.forEach(r => { if (r[i]) mixed.push(r[i]); });
      const five = [...new Set([...near, ...kin, ...mixed].filter(ok))].slice(0, 5);
      if (five.length < 5) return say("plan", "Made for ages 3 to 6", "I can make a plan for a child from 3 to 6. Try “a plan for age 4”.");
      const then = (g, i) => { const c = i % 2 ? g.crafts[0] || g.activities[0] : g.activities[0] || g.crafts[0]; return c ? ` · then, off the screen: ${c.name}${c.time ? ` (${c.time})` : ""}` : ""; };
      return say("plan", `A plan for the week${topic ? `, starting with ${near[0].name}` : ""}`,
        `Five short days${age === null ? "" : `, for age ${age}`}. One game a day is plenty, then something off the screen. Swap or repeat days as you like, and stop while it's still fun.`,
        { games: five.map(g => g.id), items: five.map((g, i) => ({ e: g.e, name: `Day ${i + 1}: ${g.name}`, href: g.href, note: g.skills.split(/[,:]/)[0] + then(g, i) })) });
    }
    function unknown() {
      if (fact && (asks || fact.keys.some(k => PLAIN(k) === t))) return say("fact", fact.q || "Here's a short answer", fact.a, { items: cat.filter(g => g.id === fact.game).map(gameItem) });
      const w = topicAll.length && known.missed.length ? raw.split(/[^\p{L}\p{N}’']+/u).find(x => known.missed.includes(stem(PLAIN(x)))) : "";
      return say("unknown", w ? `I don't have anything about “${w}”` : "I didn't understand that", "I know the games, prints and ideas on this site, and how they work. Try a topic like “shapes”, or one of these.", { chips: chipsFor(t) });
    }
    function starters(list) {   // one per strand and number first, so the starting list isn't all counting
      const seen = new Set(), first = [], rest = [];
      list.forEach(g => { const k = (g.k && g.k[0] || "").split(".")[0]; (seen.has(k) ? rest : first).push(g); seen.add(k); });
      return [...first, ...rest].slice(0, 4);
    }
    function orderItems(c) {
      const g = c.find(x => x.prints.length && x.activities.length && x.crafts.length);
      return g ? steps(c, g, [], []).map(s => ({ e: s.e, name: `${s.step}: ${s.name}`, href: s.href, note: s.note })) : [];
    }
    function topicAnswer(list, guesses, title, more) {
      let games = list;
      let note = "";
      if (!more.code) {
        const cut = ranked[0].named ? 100 : ranked[0].score * .6;
        const close = ranked.filter(r => r.score >= cut).map(r => r.g);
        const fits = g => age === null || (age >= ages(g)[0] && age <= ages(g)[1]);
        games = [...close.filter(fits), ...close.filter(g => !fits(g))];
        // Asked for a print, idea or project the best match doesn't have yet: a game close behind that has one goes first.
        const key = { print: "prints", together: "activities", build: "crafts" }[focus];
        if (key && !ranked[0].named && !(games[0][key] || []).length) {
          const has = ranked.find(r => r.score >= ranked[0].score * .3 && (r.g[key] || []).length);
          if (has) games = [has.g, ...games.filter(g => g !== has.g)];
        }
        if (!fits(games[0])) note = ` It's made for ages ${games[0].ages}, so it may be ${age < ages(games[0])[0] ? "a bit early" : "a bit easy"} at ${age}.`;
      }
      const g = games[0], s = steps(cat, g, known.out, fixed, focus), on = s.find(x => x.id === focus);
      const paper = focus === "print" && g.prints.length > 1 ? g.prints.filter(p => p.name !== on.name).slice(0, 5).map(p => ({ ...item(g, "prints", p), e: "🖨️", note: p.kind })) : [];
      const lead = { play: g.name, print: on.href ? `Print “${on.name}”` : `${g.name} has no prints yet`, together: on.href ? on.name : `${g.name} has no idea card yet`, build: on.href ? `Build: ${on.name}` : `${g.name} has no project yet` }[focus];
      return say(focus === "play" ? "game" : focus, title || lead, `${fact && asks && focus === "play" && !ranked[0].named && !more.code ? fact.a + " " : ""}${g.name} practises: ${g.skills[0].toLowerCase()}${g.skills.slice(1)}.${note}${more.code || !ABOUT_GAME[g.id] ? "" : has(/\b(hard|harder|level|levels)\b/) && ranked[0].named ? ` New on Hard: ${ABOUT_GAME[g.id][1][0].toLowerCase()}${ABOUT_GAME[g.id][1].slice(1)}` : focus === "play" ? ` ${ABOUT_GAME[g.id][0]}` : ""}`,
        { games: games.slice(0, 4).map(x => x.id), steps: s, focus, items: paper, also: games.slice(1, 4).map(gameItem),
          guess: guesses.map(([a, b]) => [raw.split(/[^\p{L}\p{N}’']+/u).find(x => stem(PLAIN(x)) === a) || a, spelled(cat, b)]), matched: [...(topic ? topic.hit : [])], ...more });
    }
  }
  /** A stemmed word back as it is written in the catalogue. */
  function spelled(cat, w) {
    for (const g of cat) for (const x of [...(g.find || []), g.name, g.skills, ...["prints", "activities", "crafts"].flatMap(k => (g[k] || []).map(p => p.name))]) { const f = PLAIN(x).split(" ").find(y => stem(y) === w); if (f) return f; }
    return w;
  }

  /* ---------- the grown-ups' ask box ---------- */
  function mountAsk(element, o = {}) {
    addStyles();
    const base = o.base === undefined ? "" : o.base, me = get(), id = "bdAsk" + Math.random().toString(36).slice(2, 7);
    const input = el("input", { id, type: "text", maxlength: 120, autocomplete: "off", enterkeyhint: "search", placeholder: "Like: counting, or what can we build?" });
    const answer = el("div", { class: "bd-answer", "aria-live": "polite" }), chips = el("div", { class: "bd-chips", role: "group", "aria-label": "Questions to try" });
    const link = (href, words, attrs = {}) => el("a", { href: base + href, ...attrs }, words);
    const setChips = list => chips.replaceChildren(...list.map(c => el("button", { onclick: () => { input.value = c; reply(c); } }, c)));
    const rows = list => el("ul", { class: "bd-items" }, ...list.map(x => el("li", {}, link(x.href, `${x.e} ${x.name}`), x.note ? el("span", {}, x.note) : null)));
    function reply(text) {
      const a = ask(text, o), box = el("div", {});
      box.append(el("h3", {}, a.title));
      if (a.guess.length) box.append(el("p", { class: "bd-small" }, a.guess.map(([x, y]) => `I read “${x}” as “${y}”.`).join(" ")));
      box.append(el("p", {}, a.text));
      if (a.steps.length) box.append(el("ol", { class: "bd-steps", "aria-label": "Play, print, do it together, build it real" }, ...a.steps.map((s, i) => el("li", { class: s.id === a.focus ? "bd-on" : null, "data-step": s.id },
        el("span", { class: "bd-step" }, `${i + 1}. ${s.step}`),
        s.href ? link(s.href, `${s.e} ${s.name}`) : el("span", {}, `${s.name}. `),
        s.instead ? el("span", {}, "Try ", link(s.instead.href, `“${s.instead.name}”`), ` from ${s.instead.game}.`) : null,
        s.note ? el("p", { class: "bd-small", style: "margin:0" }, s.note) : null))));
      if (a.itemsTitle) box.append(el("h4", {}, a.itemsTitle));
      if (a.items.length) { if (a.steps.length) box.append(el("p", { class: "bd-small", style: "margin:0" }, "More prints for this game")); box.append(rows(a.items)); }
      if (a.also && a.also.length) box.append(el("p", { class: "bd-small", style: "margin:0" }, "Also good for this"), rows(a.also));
      if (a.deliver) {
        const { title, items, shop } = a.deliver;
        box.append(el("h4", {}, title), el("p", {}, `Open a page below, tap Print and choose “Save as PDF”. Then send the PDF to ${shop ? shop.name : "a print shop that delivers"}.`), rows(items));
        if (shop) box.append(el("a", { href: shop.href, class: "bd-go", target: "_blank", rel: (shop.affiliate ? "sponsored " : "") + "noopener noreferrer" }, `Order prints from ${shop.name}`),
          el("p", { class: "bd-small" }, (shop.affiliate ? "Affiliate link: we may earn a little if you order. " : "") + "It opens another website, with its own prices and privacy rules."));
      }
      a.links.forEach(l => box.append(link(l.href, l.name, { class: "bd-go" })));
      answer.replaceChildren(box);
      setChips(a.chips);
    }
    const form = el("form", { onsubmit: e => { e.preventDefault(); reply(input.value); } }, pic(me, 72, undefined, "bd-face bd-live"),
      el("label", { for: id }, me.name ? `Ask ${me.name}` : "Ask the buddy"), input, el("button", { class: "bd-send", type: "submit" }, "Ask"));
    setChips(CHIPS.slice(0, 6));
    const root = el("div", { class: "bd-ask" }, form, answer, chips);
    element.replaceChildren(root);
    return { ask: text => { input.value = text; reply(text); } };
  }

  return { svg, get, ask, know, suggest, feelings, mountPlayroom, mountAsk, cleanName, NAME_MAX };
})();
