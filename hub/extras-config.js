// Grown-ups pages: which free prints show, and in what order. The owner edits this file; nothing else needs to change.
//
// · One line per game. Each name is a print file in apps/<game>/extras/, without "print-" and ".html"
//   ("flat-shapes" = print-flat-shapes.html).
// · Leave a name out to hide that print. Move it to change the order. Leave a whole game out to show all its prints.
// · Up to 6 prints show on the first page; more continue on page 2, 3…
// · Tests (tests/extras/pages.spec.js) fail if a name has no print file, so a typo can't slip through.
var EXTRAS_PRINTS = {
  "shape-friends": ["hexagon-puzzle", "shape-detective", "shape-hunt", "flat-shapes", "picture-from-shapes", "solid-shapes", "shape-cube", "mirror-pictures", "build-a-truck", "match-shapes"],
  "word-pictures": ["the-van", "word-window", "long-dog", "silly-sentences", "word-ladder", "letter-tiles", "rhyming-mittens", "sound-boxes", "trace-words", "picture-crossword"],
  "number-pals": ["numbers-poster", "count-and-circle", "bus-stop-stories", "teen-train", "fair-shares", "trace-numbers", "who-is-hiding", "race-to-10", "dot-cards", "dot-to-dot", "counting-hunt", "build-a-clock"],
  "sign-spotters": ["stop-look-listen", "signs-poster", "paper-street", "snowy-signs", "turning-traffic-light", "sign-match", "way-to-school", "sign-walk", "colour-the-signs", "signs-for-my-house"],
  "animal-explorers": ["winter-homes", "winter-ways", "monarch-trip", "under-the-snow", "quiet-leaves", "nature-walk", "draw-winter", "hide-the-hare", "fly-south", "bird-count"],
  "cloud-makers": ["raindrop-race", "water-cycle", "rain-or-snow", "cloud-spotter", "puddle-detective", "label-the-cycle", "weather-mobile", "rain-gauge", "weather-chart", "where-will-it-land"],
  "animal-detectives": ["case-file", "groups-poster", "muddy-tracks", "secret-animal", "tricky-twins", "clue-match", "who-hatched", "animal-sort", "frog-life-cycle", "mixed-up-mammals"],
  "world-explorer": ["treasure-map", "make-a-globe-ball", "my-walk-map", "my-place-in-the-world", "compass-walk", "colour-the-continents", "hello-cube", "my-passport", "where-from", "food-hunt", "post-a-card", "colour-the-flags"],
  "bunny-hops": ["robot-licence", "arrow-cards", "burrow-map", "hop-board", "bug-hunt", "code-bracelet", "build-a-snowman", "pixel-picture", "say-it-shorter", "secret-star"],
  "pattern-parade": ["snack-mat-patterns", "parade-crown", "party-chain", "out-of-step", "same-pattern-new-clothes", "growing-caterpillar", "pattern-walk", "kitchen-music", "quilt-surprise", "pattern-train"],
  "measure-mates": ["which-covers-more", "my-foot-ruler", "bears-and-scarves", "bookworm-ruler", "hands-disagree", "fill-it-up", "snake-line-up", "sleeping-guess", "heavier-than-my-shoe", "paper-cup-mystery", "me-today"],
  "letter-friends": ["last-sound-garages", "letter-mail", "my-name", "round-letters", "name-train", "turn-around-letters", "bump-letters", "follow-the-b", "letter-builder", "abc-picture-wall"],
  "story-steps": ["moose-and-the-thin-tree", "stick-puppets", "put-the-story-back", "my-comic", "fold-out-theatre", "who-said-woo-maze", "little-story-book", "story-cube", "draw-the-feeling", "spot-6-changes"],
  "feeling-friends": ["kindness-tree", "face-changer", "what-could-help", "kind-words-phone", "flip-puppets", "walk-to-the-lake", "calm-trail", "guess-and-peek", "my-day"],
  "move-makers": ["dance-footprints", "whose-tracks", "mix-up-dancers", "paper-stage", "dance-score", "move-log", "sound-map", "freeze-shapes", "air-paint"],
  "sorting-bears": ["will-it-happen", "stand-up-bears", "bear-race", "whats-my-rule", "laundry-day", "food-trail", "messy-den", "toy-vote", "whose-graph"],
  "coin-buddies": ["shop-signs", "build-a-shop", "pretend-money", "toy-shop-trail", "fold-a-wallet", "cafe-menu", "coin-riddles", "market-match", "saving-up"],
  "healthy-heroes": ["eat-a-rainbow", "dress-for-play", "bathroom-theatre", "mix-a-plate", "bedtime-map", "bubble-song", "pack-my-bag", "door-hanger", "brush-the-big-smile"],
  "town-helpers": ["helper-steering-wheel", "find-the-house", "stand-up-street", "my-safe-facts", "mail-time", "helper-hat", "guess-who", "helping-tickets", "thank-you-card"],
  "nature-keepers": ["outside-bingo", "pop-up-pond", "magic-pond", "turtle-maze", "pond-keeper-game", "living-looker", "nature-passport", "who-goes-home", "season-wheel"],
  "test-it-lab": ["shadow-test", "paper-helicopters", "paper-bridges", "float-guess", "ball-run", "guess-first-game", "ramp-shoes", "tower-cards", "lab-badge"],
};
