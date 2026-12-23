// Grown-ups pages: which free prints show, and in what order. The owner edits this file; nothing else needs to change.
//
// · One line per game. Each name is a print file in apps/<game>/extras/, without "print-" and ".html"
//   ("flat-shapes" = print-flat-shapes.html).
// · Leave a name out to hide that print. Move it to change the order. Leave a whole game out to show all its prints.
// · Up to 6 prints show on the first page; more continue on page 2, 3…
// · Tests (tests/extras/pages.spec.js) fail if a name has no print file, so a typo can't slip through.
var EXTRAS_PRINTS = {
  "shape-friends": ["hexagon-puzzle", "flat-shapes", "shape-cube", "solid-shapes", "mirror-pictures", "match-shapes", "build-a-truck", "shape-hunt"],
  "word-pictures": ["word-window", "alphabet", "word-ladder", "letter-tiles", "picture-crossword", "trace-words", "picture-match", "sound-boxes", "first-sound-hunt"],
  "number-pals": ["build-a-clock", "numbers-poster", "who-is-hiding", "race-to-10", "dot-to-dot", "dot-cards", "trace-numbers", "count-and-circle", "count-and-match", "counting-hunt"],
  "sign-spotters": ["turning-traffic-light", "signs-poster", "way-to-school", "colour-the-light", "signs-for-my-house", "sign-match", "colour-the-signs", "sign-walk"],
  "animal-explorers": ["under-the-snow", "winter-ways", "fly-south", "bird-count", "hide-the-hare", "animal-groups", "winter-homes", "draw-winter", "nature-walk"],
  "cloud-makers": ["raindrop-race", "water-cycle", "weather-mobile", "label-the-cycle", "where-will-it-land", "weather-chart", "cloud-spotter", "rain-gauge"],
  "animal-detectives": ["mixed-up-mammals", "groups-poster", "who-hatched", "clue-match", "secret-animal", "animal-sort", "frog-life-cycle", "tricky-twins"],
  "world-explorer": ["my-place-in-the-world", "colour-the-continents", "treasure-map", "where-from", "post-a-card", "colour-the-flags", "my-passport", "food-hunt"],
  "bunny-hops": ["code-bracelet", "robot-licence", "pixel-picture", "arrow-cards", "hop-board", "bug-hunt", "secret-star", "build-a-snowman"],
  "pattern-parade": ["party-chain", "parade-crown", "growing-caterpillar", "pattern-walk", "kitchen-music", "quilt-surprise", "out-of-step", "pattern-train"],
  "measure-mates": ["my-foot-ruler", "hands-disagree", "snake-line-up", "bookworm-ruler", "sleeping-guess", "heavier-than-my-shoe", "paper-cup-mystery", "me-today"],
  "letter-friends": ["last-sound-garages", "letter-mail", "name-train", "turn-around-letters", "follow-the-b", "letter-builder", "abc-picture-wall", "find-my-little-one", "trace-a-to-z"],
  "story-steps": ["my-comic", "put-the-story-back", "stick-puppets", "fold-out-theatre", "who-said-woo-maze", "little-story-book", "story-cube", "draw-the-feeling", "spot-6-changes"],
  "feeling-friends": ["kindness-tree", "face-changer", "what-could-help", "kind-words-phone", "flip-puppets", "walk-to-the-lake", "calm-trail", "guess-and-peek", "my-day"],
  "move-makers": ["dance-footprints", "whose-tracks", "mix-up-dancers", "paper-stage", "dance-score", "move-log", "sound-map", "freeze-shapes", "air-paint"],
  "sorting-bears": ["will-it-happen", "stand-up-bears", "bear-race", "whats-my-rule", "laundry-day", "food-trail", "messy-den", "toy-vote", "whose-graph"],
  "coin-buddies": ["shop-signs", "build-a-shop", "pretend-money", "toy-shop-trail", "fold-a-wallet", "cafe-menu", "coin-riddles", "market-match", "saving-up"],
  "healthy-heroes": ["eat-a-rainbow", "dress-for-play", "bathroom-theatre", "mix-a-plate", "bedtime-map", "bubble-song", "pack-my-bag", "door-hanger", "brush-the-big-smile"],
  "town-helpers": ["helper-steering-wheel", "find-the-house", "stand-up-street", "my-safe-facts", "mail-time", "helper-hat", "guess-who", "helping-tickets", "thank-you-card"],
  "nature-keepers": ["outside-bingo", "pop-up-pond", "magic-pond", "turtle-maze", "pond-keeper-game", "living-looker", "nature-passport", "who-goes-home", "season-wheel"],
  "test-it-lab": ["shadow-test", "paper-helicopters", "paper-bridges", "float-guess", "ball-run", "guess-first-game", "ramp-shoes", "tower-cards", "lab-badge"],
};
