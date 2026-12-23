// Grown-ups pages: which free prints show, and in what order. The owner edits this file; nothing else needs to change.
//
// · One line per game. Each name is a print file in apps/<game>/extras/, without "print-" and ".html"
//   ("flat-shapes" = print-flat-shapes.html).
// · Leave a name out to hide that print. Move it to change the order. Leave a whole game out to show all its prints.
// · Up to 6 prints show on the first page; more continue on page 2, 3…
// · Tests (tests/extras/pages.spec.js) fail if a name has no print file, so a typo can't slip through.
var EXTRAS_PRINTS = {
  "shape-friends": ["flat-shapes", "solid-shapes", "match-shapes", "build-a-truck", "shape-hunt"],
  "word-pictures": ["alphabet", "letter-tiles", "trace-words", "picture-match", "sound-boxes", "first-sound-hunt"],
  "number-pals": ["numbers-poster", "race-to-10", "dot-cards", "trace-numbers", "count-and-circle", "count-and-match", "counting-hunt"],
  "sign-spotters": ["signs-poster", "colour-the-light", "sign-match", "colour-the-signs", "sign-walk"],
  "animal-explorers": ["winter-ways", "bird-count", "animal-groups", "winter-homes", "draw-winter", "nature-walk"],
  "cloud-makers": ["water-cycle", "label-the-cycle", "weather-chart", "cloud-spotter", "rain-gauge"],
  "animal-detectives": ["groups-poster", "clue-match", "animal-sort", "frog-life-cycle", "tricky-twins"],
  "world-explorer": ["colour-the-continents", "where-from", "colour-the-flags", "my-passport", "food-hunt"],
  "bunny-hops": ["robot-licence", "arrow-cards", "hop-board", "bug-hunt", "secret-star", "build-a-snowman"],
  "pattern-parade": ["parade-crown", "pattern-walk", "kitchen-music", "quilt-surprise", "out-of-step", "pattern-train"],
  "measure-mates": ["hands-disagree", "bookworm-ruler", "sleeping-guess", "heavier-than-my-shoe", "paper-cup-mystery", "me-today"],
  "letter-friends": ["letter-mail", "name-train", "turn-around-letters", "follow-the-b", "letter-builder", "abc-picture-wall", "find-my-little-one", "trace-a-to-z"],
  "story-steps": ["put-the-story-back", "stick-puppets", "fold-out-theatre", "who-said-woo-maze", "little-story-book", "story-cube", "draw-the-feeling", "spot-6-changes"],
  "feeling-friends": ["face-changer", "what-could-help", "kind-words-phone", "flip-puppets", "walk-to-the-lake", "calm-trail", "guess-and-peek", "my-day"],
  "move-makers": ["whose-tracks", "mix-up-dancers", "paper-stage", "dance-score", "move-log", "sound-map", "freeze-shapes", "air-paint"],
  "sorting-bears": ["stand-up-bears", "bear-race", "whats-my-rule", "laundry-day", "food-trail", "messy-den", "toy-vote", "whose-graph"],
  "coin-buddies": ["build-a-shop", "pretend-money", "toy-shop-trail", "fold-a-wallet", "cafe-menu", "coin-riddles", "market-match", "saving-up"],
  "healthy-heroes": ["dress-for-play", "bathroom-theatre", "mix-a-plate", "bedtime-map", "bubble-song", "pack-my-bag", "door-hanger", "brush-the-big-smile"],
  "town-helpers": ["find-the-house", "stand-up-street", "my-safe-facts", "mail-time", "helper-hat", "guess-who", "helping-tickets", "thank-you-card"],
  "nature-keepers": ["pop-up-pond", "magic-pond", "turtle-maze", "pond-keeper-game", "living-looker", "nature-passport", "who-goes-home", "season-wheel"],
  "test-it-lab": ["paper-helicopters", "paper-bridges", "float-guess", "ball-run", "guess-first-game", "ramp-shoes", "tower-cards", "lab-badge"],
};
