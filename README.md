# Little Wonderhands

Voice-narrated early-learning games for young children (about ages 3 to 6), built to be the start of learning
at home, not the whole of it:

1. **Spark:** a short, talking game makes a child curious about shapes, letters, numbers, signs, animals…
2. **Continue with a grown-up:** each game's grown-ups page gives you things to talk about, find at home and
   make together.
3. **Practise on paper:** free one-page prints for every game, and a longer paperback for those who want one.

Every game talks, so a child who can't read yet can still play on their own. Big pictures, big buttons, short
happy words, and nothing to sign up for.

**Play it:** https://tummala-hareesh.github.io/little-wonderhands/

<p align="center">
  <img src="docs/images/hub.png" alt="The Little Wonderhands home screen with two big picture tiles" width="260">
  <img src="docs/images/shape-friends.png" alt="Shape Friends asking the child to find the cube" width="260">
  <img src="docs/images/word-pictures.png" alt="Word Pictures with letter tiles to spell a word" width="260">
</p>

**Logo:** a "w" made of two strokes, a big pink one (the grown-up) in front of a small blue one (the child), with a
yellow sparkle (wonder) above. It is the favicon of every page, sits in the playroom and welcome page headers, and
appears in one colour on the prints and the books' title pages. The one source is `tests/brand/logo.js`.

## Contents

- [The games](#the-games)
- [Our promises](#our-promises)
- [Using it](#using-it)
- [How it's built](#how-its-built)
- [Development](#development)
- [Adding content](#adding-content)
- [Off-screen extras](#off-screen-extras-prints-book-crafts)
- [Adding a new game](#adding-a-new-game)
- [Contributing](#contributing)
- [Licence](#licence)

## The games

### Playroom (the home screen)
Each game is a big picture tile. **Tap a tile once** and it says the game's name ("Shape Friends! Meet and build!").
**Tap it again**, or press the big ▶, to start. A quick double-tap only picks the tile, so the name is always
heard first. Every game has a 🏠 button that comes back here.

**The buddy.** Each child designs and names a small helper. Tap it, say what you feel like doing, and it suggests two or
three games. On the grown-ups page it answers questions about games, prints and projects. It works from our own lists:
no AI service, no microphone, and nothing leaves the device.

### 🔺 Shape Friends (ages 3–6)
Four games, chosen in ⚙ settings:
- **Meet** (opens first): tap a shape's corners or sides to count them aloud, hear what makes it that shape, then watch
  it change. "Skinny! Upside down! Is it still a triangle? Yes!"
- **Build**: put shapes together to make a house, a butterfly, a boat, a rocket and a turtle, which come alive when
  finished. Drag a piece, or tap it and then tap its place.
- **Find**: a quiz with two kinds of question.
- **Halves**: half a butterfly, leaf, house, face or snowflake is on a folding card. Tap the half that matches, and the
  card folds shut to show that both sides are the same. **Big** adds pictures that fold sideways.

In Find:
- **"Find the triangle"**: tap the real-world object with that shape (a pizza slice, a kite, a dice…).
- **"What shape is this?"**: an object is shown, tap its shape name.

It covers 13 flat shapes (circle, square, triangle, rectangle, star, heart, oval, semicircle, rhombus, trapezoid,
pentagon, hexagon, octagon) and, in Find, 6 solid shapes (sphere, cube, cone, cylinder, pyramid, cuboid), using 37
everyday objects. The Little level uses the first seven flat shapes; Big uses them all. Settings: game, level, 3, 5 or
10 in a round, and for Find 2D, 3D or both and 2–4 choices.

**Off the screen (grown-ups corner → 🖨 Prints, book & crafts):** five free one-page prints (flat shapes poster,
solid shapes poster, match the shape, build a truck, shape hunt), low-quality previews of a 34-page paperback,
*Little Wonderhands Shape Builders*, and three things to make for real (a box truck, sponge shape stamps, straw and
dough shapes) with what you need for each.

### 🐱 Word Pictures (ages 4–6)
A hidden picture and scrambled letter tiles. The child spells the word letter by letter. When it's done, the
picture appears and the word is **sounded out by phonics groups** (c‑a‑t, sh‑i‑p), each group lighting up as
it's spoken, then said whole.

There are 52 words from 2 to 6 letters (ox, cat, fish, apple, rabbit…). Settings: which word lengths to use
(pick several), and 3, 5 or 10 words per round. On a computer, children can also type the letters.

### 🐞 Number Pals (ages 3–6)
Counting with a voice that counts along. Eight kinds of question, mixed in each round (or pick one):
- **"How many bugs?"**: tap each thing to count it (each tap says the next number and shows it), then tap the
  right numeral. A wrong numeral just says "Let's count again!" and counts from one together.
- **"Show me 4 bugs"**: tap things into the 🧺 basket (counted aloud), tap one in the basket to take it out,
  then press ✅.
- **Quick look**: up to 5 things show for two seconds, then a curtain closes. How many did you see? Tap the curtain to
  look again.
- **Good guess**: guess how many are in the jar, then count them together. Every guess is a good one.
- **Make it**: "6 cookies. How many more to make 10?" The answer is said as parts: "6 and 4 make 10."
- **More, less**: "3 bugs and one more. How many now?" or "5 fish, take two away." Pick the answer.
- **Count back**: count down to blast-off, one star going out for each number.
- **Share fairly**: split up to 10 things between 2 or 3 friends until each has the same.

Numbers 11–20 show as a bar of ten plus loose ones (Montessori-inspired), and counting goes on from ten.
Settings: Mix, How many?, Show me, Quick look, Good guess, Make it, More, less, Count back or Share; numbers 1–5, 1–10 or 1–20; 3, 5 or 10 questions per round.
On a computer, the digit keys answer "How many?" up to ten (0 is ten); arrows and Enter answer the rest.
Ontario Kindergarten (2026) A6.2 to A6.5 and A6.7 to A6.12. Its girl/boy clips are made with the Kokoro
voice generator (see below).

### 🚦 Sign Spotters (ages 3–6)
Road signs are shapes that mean something. Two kinds of question, mixed in each round:
- **"Find the stop sign!"**: tap the right sign out of three. The game says its name, its shape and what it
  means ("Stop sign. It's an octagon. Stop!").
- **Road trip**: a car drives up to a traffic light or a sign and waits. Tap 🛑 Stop, 🐢 Slow down or ✅ Go and
  the car obeys. At a walk sign the car stops and Teddy crosses with a grown-up.

Eight signs that look much the same in most countries: stop, traffic light, walk, crossing, school, road works,
give way and no entry. Every line about crossing says "with a grown-up" and "look and listen". Settings: Find the
sign, Road trip or both, and 3, 5 or 10 questions per round. On a computer, 1–3 pick an answer and S/G mean stop/go.
Its girl/boy voices are clips generated with Kokoro, like every other game.

### 🦔 Animal Explorers (ages 3–6)
What animals do in winter, and which group they belong to. Two kinds of question, mixed in each round:
- **Winter ways**: "Bear! What does it do in winter?" Tap 😴 Sleep, 🧳 Trip or 🧣 Stay. The game says the real
  word ("That's called hibernating" / "migrating") and one short fact ("Bears sleep all winter in a cozy den.").
- **Animal groups**: "Whale! Which group is it in?" Tap 🐶 Mammal (fur), 🐦 Bird (feathers) or 🐠 Fish (fins).
  "A whale is a mammal!" **Big explorer** adds 🐢 Reptile (scales) and 🦗 Insect (six legs).

Settings: Winter ways, Animal groups or both, Little or Big explorer, and 5, 8 or 10 questions per round. A wrong
answer fades; after two misses the right one glows. On a computer, 1–5 pick an answer.

### ☁️ Cloud Makers (ages 4–6)
The water cycle, made by the child's own taps. Two games, mixed in each round:
- **Make it rain**: tap the ☀️ sun and the water floats up (evaporation), blow the cold wind and a cloud forms
  (condensation), tap the cloud three times until it's full and it rains (precipitation), then tap the sea as the
  water runs back down (collection). Each step says its real name. "Round and round it goes. That's the water cycle!"
- **What's happening?**: a picture of one step. Tap its name. A wrong pick says that name, so it is still learned.

**Big explorer** asks "Warm air or cold air?" before the rain, and cold air makes it snow. Settings: Make it rain,
What's happening? or both, Little or Big explorer, and 4, 6 or 8 in a round. On a computer, 1–3 pick an answer.

### 🐸 Animal Detectives (ages 4–6)
What makes a mammal a mammal? The child finds the clues, and the group's name comes last. Two games:
- **Meet the groups**: pick an animal picture and tap its two glowing clues. The fur ruffles, the egg hatches, the
  gill opens, a tadpole grows into a frog. Then: "Feathers and eggs. That's a bird!" Tap a clue to see it again.
- **Which group?**: "A dolphin! Which group is it in?" Tap its group; a wrong pick says that group's name. The 🔍
  plays the animal's clue ("It swims like a fish, but its baby drinks milk.").

**Little explorer** has mammals, birds and fish. **Big explorer** adds reptiles and amphibians, and lookalikes side
by side (bat and owl, dolphin and shark, eel and snake, newt and lizard). Settings: Meet the groups, Which group? or
both, how many groups to meet, and 4, 6 or 8 quiz questions. With reduced motion each clue is a still picture.

### 🌍 World Explorer (ages 3–6)
The seven continents on one fixed world map, like a wooden puzzle map with a colour for each continent. Two levels,
picked in ⚙ Settings, each with its own games. (It used to be called World Puzzle; the old address still works.)

**Little explorer (3–4): where do things come from?**
- **Meet**: tap a continent and it lifts up, says its name and one line ("Antarctica is at the bottom of the world.
  It is icy and cold."), and its animals and foods pop up.
- **Find**: "Find Africa!" A wrong tap says that continent's name and asks again; after two, the right one glows.
- **Where's it from?**: a pizza or a kangaroo waves from a little plane ("Where am I from?" / "Take me home!"). Tap
  its continent and the plane flies there: "Pizza comes from Italy, in Europe!" Two or three things per continent
  (Antarctica: the emperor penguin and the Weddell seal; polar bears live in the Arctic). Each has one right answer.
- **Puzzle**: the continents are lifted out. Tap a piece, then its place (or drag it there) until the world is whole.
- **Mix** (the default) starts with Meet, then Find and Where's it from? take turns.

**Big explorer (5–6): countries and a round Earth**
- **Countries**: tap a continent and the map zooms in: how many countries it has (Africa 54, Asia 48, Europe 44,
  North America 23, Oceania 14, South America 12, Antarctica zero) and five well-known ones as flags to tap.
  Flags are small drawings, not emoji (Windows shows flag emoji as letters).
- **Fly**: a plane flies from Toronto to Hyderabad (about 12,900 km). It arches up over Greenland and the top of
  the world beside a dashed straight line, because the Earth is round; then a little globe shows the same way is
  straight.
- **Find** and **Puzzle** as above. **Mix**: Countries, a few Finds, then Fly.

On a computer, ↑ ↓ move between the continents (west to east, Antarctica last), the flags and buttons, and Enter
picks. With reduced motion the plane jumps instead of flying and the globe doesn't turn.

### 🦓 Pattern Parade (ages 3–6)
Repeating patterns, made of the same idea shown three ways: colours, shapes or sounds (👏 clap, 🦶 stomp, 🥁 drum).
Four games, mixed in each round:
- **What comes next?**: a row of six beads ends in a gap. The pattern is read aloud, then tap what comes next.
- **What's missing?**: the gap can be anywhere, even at the start, so the pattern is followed both ways.
- **Make it with sounds**: a colour or shape pattern with a row of empty slots below. The first repeat is made for
  you ("red: clap, blue: stomp"); tap the sounds to make the same pattern. When it's done it plays back: "Same
  pattern!"
- **Which part repeats?**: pick the short string of beads that makes the whole row. It then slides along the row and
  fits every time.

After each answer the whole pattern is read back with a little pause after each repeat, and every second repeat is
shaded, so the part that repeats can be seen and heard. **Little** uses AB and AAB patterns; **Big** adds ABB and
ABC. Settings: game (or Mix), level, and 3, 5 or 8 per round. On a computer, 1–3 pick an answer. Covers the Ontario
Kindergarten (2026) expectations A7.1 to A7.4 (patterns and relationships).

**Off the screen:** six free prints, three things to do together, three projects and a 32-page book (coming soon).

### 📏 Measure Mates (ages 3–6)
Four ways to measure, each asked both ways ("Which one is longer?" / "Which one is shorter?"):
- **Longer?**: pencils, snakes, scarves or caterpillars lined up at one start line. Tap the longer (or shorter) one:
  "This one is longer! It goes further."
- **Heavier?**: two things on a see-saw (a feather and a rock, an elephant and a mouse). The heavy side goes down:
  "The rock is heavier! Its side of the see-saw goes down."
- **Holds more?**: glasses, mugs, buckets or bowls of different sizes. Once answered, one pour fills them all at the
  same speed, so the small one fills up first.
- **Covers more?**: two blankets, leaves or rugs on the floor. The small one slides onto the big one to show it fits
  inside. **Big** compares a long rug with a wide one, and same-size tiles are counted on both.

**Little measurer** compares two things with a big difference, and the see-saw already shows which is heavier.
**Big measurer** lines up three things with closer sizes, and the see-saw waits level until the child has guessed.
Settings: Longer?, Heavier?, Holds more?, Covers more? or Mix, Little or Big measurer, and 3, 6 or 9 in a round. On a
computer, 1–3 pick an answer. Ontario Kindergarten (2026) A10.2: compare length, area, mass and capacity.
Montessori-inspired (line the ends up, use a balance, pour and see).

**Off the screen:** six free prints, three things to do together, three projects and a 32-page book (coming soon).

### 🐻 Sorting Bears (ages 3–6)
Sorting and picture graphs, the way a kindergarten does it with a tray of counting bears. Four games, mixed in each
round:
- **Sort**: the bear holds up one thing at a time ("Sort by colour! Apple. Where does it go?"). Tap its bin: red,
  yellow or green, or animals, food and things that go. A wrong bin wobbles and says "Try again!"; sorting stays free
  to try until every thing is in a bin.
- **Make a graph**: a mixed pile (apples, fish, cars…). Tap the column where each one goes; it joins the column and
  the column's new count is said. When the pile is empty the game reads the graph back ("2 apples, 1 fish").
- **Which has more?**: a finished picture graph. "Which has more?", "Which has fewer?", or with three columns "the
  most" / "the fewest". One retry, then the answer is shown and said.
- **Will it happen?**: hear about something ("A fish will drive the bus"), then tap the bear that nods (will), isn't
  sure (might) or shakes its head (won't). The reason is said after.

Ontario Kindergarten (2026) Data Literacy: sorting by one attribute (A8.1), recording data in a picture graph
(A8.2), reading one (A8.3) and how likely something is (A8.4). Settings: Sort, Make a graph, Which has more?, Will it
happen? or All, and 3, 5 or 10 questions
per round. On a computer, 1–3 pick a bin or column. Its grown-ups page, prints and book come later.

### 🪙 Coin Buddies (ages 4–6)
Canadian money, from the nickel to the toonie. Three games, mixed in each round (or one at a time in ⚙ Settings):
- **Name it**: "Find the dime!" Tap the right coin out of three. A wrong coin says what it is worth ("A nickel is
  worth five cents. Try again!").
- **Which is more?**: two coins (Big: three); tap the one worth more. The coins keep their real sizes, so the small
  dime beats the bigger nickel.
- **Shop**: "The apple costs three dollars." Tap coins from the tray into the till (the total is said each time), tap
  one in the till to take it back, then press ✅. Little pays $1–$5 with loonies; Big pays $2–$10 with loonies and
  toonies, or 10¢–25¢ with nickels, dimes and quarters.

The coins are simple drawings (colour, size and the number on them, a bird on the loonie), not pictures of real
money. Settings: game, Little or Big, and 3, 5 or 10 questions per round. On a computer, 1–3 pick a coin.
Ontario Kindergarten (2026) A6.13. Its grown-ups page, prints and book come later.

### 🐰 Bunny Hops (ages 4–6)
First coding with arrow cards. Bunny wants the carrot; the child plans the way there step by step. Two games, mixed in
each round:
- **Hop there**: tap the arrows (⬅ ⬆ ⬇ ➡) to lay down a path of cards (each one says its word: "up", "right"…), tap a
  card to take it out, then press **Go!** and watch Bunny follow the cards one hop at a time, saying each step. An edge
  or a tree is a "Bump!". A run that misses the carrot is the one retry: Bunny stays where it stopped so the child can
  see why, the cards stay to change, and the next Go tries again. A second miss shows and runs a path that works.
- **Fix it**: a path of cards with one mixed-up arrow. Press Go to watch where it goes, tap the mixed-up card, then
  pick the arrow it should be and Bunny runs the fixed path. Tapping a card that is fine, or picking an arrow that
  still misses, uses the one retry.

**Little hopper**: a 4 × 4 meadow and paths of 2–3 hops. **Big hopper**: a 5 × 5 meadow with trees in the way and
paths of 3–6 hops. Settings: Hop there, Fix it or both, the level, and 3, 5 or 8 puzzles in a round. On a computer
the arrow keys lay down (or choose) arrows, Backspace takes the last card away, G or Enter presses Go, 1–9 pick a card
in Fix it, and Page Up / Page Down move between puzzles.

**Off the screen:** six free prints, three things to do together, three projects and a 32-page book (coming soon).

### ✏️ Letter Friends (ages 3–6)
Find a letter by its name, match big and little letters, trace letters with a finger along a wide path, and find the
picture that starts with a sound. Z is *zed*. The strokes follow the printed letters taught in Canadian kindergartens.
Ontario Kindergarten (2026) A2.1, A2.2 and A2.4.

### 📖 Story Steps (ages 4–6)
Five tiny stories to listen to, with words that light up as they are read. Tap a word to hear it, guess what happens
next, say how someone feels, put the story in order, then make your own story from pictures. *I read it myself* lets a
new reader try each page first. Ontario Kindergarten (2026) A1.1, A3.3, A3.4 and A3.5; it touches on A1.3, A2.6, A3.2
and A4.1.

### 🧸 Feeling Friends (ages 3–6)
- **How do they feel?**: look at a short story and pick the face that fits. The game says "maybe", because nobody can
  know for sure.
- **What could help?**: pick a kind thing to do or say, such as "Can I have a turn next?" When two ways can work, both
  count.
- **Calm corner** (balloon breaths, squeeze and let go, count to five) and **How are you today?** are open any time,
  with no score and nothing saved.

Big adds frustrated and left out, and four faces to choose from. Ontario Kindergarten (2026) C14.1, C14.2, C14.4, C15.4,
C15.5, C16.4, C16.5, D21.1 and D21.2.

### 💃 Move Makers (ages 3–6)
Put the device down and move! Stomp like a bear, balance like a heron, freeze when the music stops, hear fast and slow,
loud and quiet, high and low, and make a dance of your own. Every move works standing or sitting, and nothing watches
the child. Ontario Kindergarten (2026) C17.1, C18.2, C18.3, D24.3 and D25.1.

### 🌱 Nature Keepers (ages 3–6)
Nature is alive, and we look after it. Three games, mixed in each round (or one at a time in ⚙ Settings):
- **Is it alive?**: sort things into Living and Not living. Each new clue is said ("It grows, and it needs food and water."). A wrong basket wobbles and gives the clue; it stays free to try. Big adds a seed, a tree, a teddy bear, a toy robot and a car.
- **Pond keeper**: something changes at the pond (litter, cut cattails, drying up, new little trees, a dog chasing ducks). The animals it matters to are ringed; pick what helps and see the pond afterwards.
- **Where do I live?**: match an animal to the forest, pond, city park, seashore or Arctic tundra, or find the one thing two places share.

Ontario Kindergarten (2026) B13.2, D23.1, D23.2 and D23.3. Settings: game, Little or Big, and 4, 6 or 8 questions per round. On a computer, 1–3 pick an answer. Its grown-ups page, prints and book come later.

### 🔬 Test It Lab (ages 4–6)
Guess, test, find out: 💭 → 🧪 → 💡. A guess is never wrong ("You guessed float. Let's test it!"). The drawn experiment runs, then the child says what happened (one retry, then the answer is shown and said). Four experiments:
- **Sink or float**: a whole apple, a metal spoon, a clay brick…
- **Ramps**: the same car, with only one thing changed (steeper, bumpier or carpet).
- **Soak it up**: sponge, paper towel or cotton cloth against foil, a plastic lid or wax paper.
- **Paper bridges**: flat, folded or rolled. See how many toy bears each holds, then try to beat it.

Ontario Kindergarten (2026) B12.1–B12.5. Settings: experiment, Little or Big, and 4, 6 or 8 questions per round. On a computer, 1–3 pick an answer. Its grown-ups page, prints and book come later.

### 🥦 Healthy Heroes (ages 3–6)
Looking after my body. Three games, mixed in each round:
- **Get ready**: put a routine in order: wash hands (wet, soap, scrub, rinse, dry), brush teeth, or bedtime. The scrub lasts 20 seconds, with a little tune and a filling ring, and the child can stop early. A step that comes later just wobbles, and bedtime works in any order as long as sleep is last.
- **Fill the plate**: pick foods from many kitchens (roti, congee, lentils, tofu, mango…). Each goes to its own part: half vegetables and fruits, a quarter protein foods, a quarter whole grain foods, and water to drink. No pick is wrong.
- **Gear up**: "Let's go out in a boat! What do you need?" Pick the helmet, life jacket, booster seat, sun hat and sunscreen, mittens and boots, or rain gear. The picture then shows the gear being used.

Ontario Kindergarten (2026) C16.2 and C16.3; it touches on B12.6 and C16.1.

### 🚒 Town Helpers (ages 3–6)
Who helps in our town, and where. Three games, mixed in each round:
- **Who can help?**: someone needs help (a cat up a tree, a sore tooth, a leaking pipe, snow on the road). Pick the helper, who then comes into the picture.
- **Where do they work?**: find the helper's place on a town map, such as the library, fire hall, clinic, school, farm, community centre, park or bus station, and hear what it is for.
- **I help too**: choose a way to help, like setting the table or holding the door. Every choice is right.

Ontario Kindergarten (2026) D22.1 and D22.2; it touches on D20.1 and D20.2.

### In every game
- 🔊 **Say it** repeats the question, and 💡 **Help me** highlights the right answer.
- A hint also appears by itself after 10 seconds without progress.
- **One tap answers, with one retry.** A wrong answer wobbles with a gentle "Try again!" (or "Look again!") and
  fades. A second wrong answer locks the question: the right one is shown and said ("Here it is!"). Never "wrong".
  Right on the first or second tap counts. Exploring, building, spelling and filling the basket stay free to try.
- **The victory shield** (each game has its own) appears only when every question is right. Otherwise the child
  hears "Good job! Let's practise again" and a **Practise again** button replays just the missed ones.
- Stars count the right answers, and confetti and a fanfare celebrate each one.
- **A right answer says so:** "Correct!", "That's right!", "You got it!", "Well done!" or the game's own line ("Super
  counting!"). Where no choice is wrong, such as filling your own plate or a dance, it is just "Well done!".
- Swipe left or right, or use ◀ ▶, to move between questions (on a computer the arrow keys do it too; in Bunny Hops, Page Up and Page Down).
- **⚙ Settings are for grown-ups:** press and hold ⚙ for 2 seconds (or hold Enter/Space on it). A quick tap only
  nudges it, so a child can't restart the round by accident. One tap closes the settings.

## Our promises

These apps are made for small children, so:

- **No accounts, no ads, no tracking, no analytics.** Nothing a child does leaves the device.
- **No links out where a child can tap.** The only outside links are on grown-up pages (a game's extras page),
  and they go straight to the game's paperback on Amazon: no affiliate tag, no tracking.
- **Play log for grown-ups, on this device only.** Each finished round is counted in the browser so the
  Grown-ups corner (hold ⚙ for 2 s) can show "This week on this device". It is never sent anywhere and
  **Clear play log** wipes it.
- **Works offline.** Download it and open `index.html`; no internet needed (the rounded font is a nice-to-have).
- **No reading required.** Everything important is a picture or a sound.
- **Accessible:** big touch targets, keyboard support, screen-reader labels, readable contrast, and no motion
  for devices set to reduce motion.
- **Kind wording:** short, positive, and never punishing.

## Using it

**Online:** open https://tummala-hareesh.github.io/little-wonderhands/ on a phone, tablet or computer.

**Offline:** download the repository (Code → Download ZIP), unzip it, and open `index.html` in a browser.

**Voices:** every game has a built-in girl voice and boy voice, recorded clips that work everywhere. Pick
one in the game's ⚙ settings. Those two are the only choices; the device's own voices are never listed.

**Grown-ups corner (home screen):** press and hold ⚙ for 2 seconds (or hold Enter/Space on it). A single tap
won't open it, so little fingers can't wander in. Inside are the home screen's voice, evening colours, and two big
buttons: **Games, prints and ideas** (`grownups/index.html`) and **How to use it at home** (`welcome/index.html`).

**Games, prints and ideas:** every game shows four steps: Play, Print, Do it together, Build it real. Ask a question,
search, or filter by topic, age and what you have (5 minutes, no printer, free). Any idea prints as a one-page card, on
Letter or A4, in black and white.

## How it's built

- **One HTML file per game, no build step, no dependencies.** HTML, CSS and JavaScript all live in the file.
- **Recorded audio in two voices.** Every spoken clip exists as `audio/<name>.wav` (girl) and
  `audio-m/<name>.wav` (boy), and the tests fail if either is missing.
- **Device voices as a fallback.** If a clip is missing or won't play, most games speak the text with the
  browser's speech engine. It is never offered as a choice.
- **Relative links only**, so the same files work from disk, from a local server, and under `/little-wonderhands/` on
  GitHub Pages.

```
index.html               Playroom home screen (the APPS table lists every game)
apps/
  shape-friends/         index.html + audio/ + audio-m/ + extras/ (grown-ups page, prints, book previews)
                         (every game has the same three folders and extras/)
  word-pictures/         index.html + audio/ + audio-m/
  number-pals/           index.html + audio/ + audio-m/
  sign-spotters/         index.html + audio/ + audio-m/
  animal-explorers/      index.html + audio/ + audio-m/
  cloud-makers/          index.html + audio/ + audio-m/
  animal-detectives/     index.html + audio/ + audio-m/
  world-explorer/        index.html + audio/ + audio-m/
  pattern-parade/        index.html + audio/ + audio-m/
  measure-mates/         index.html + audio/ + audio-m/
  sorting-bears/         index.html + audio/ + audio-m/ (extras/ to come)
  coin-buddies/          index.html + audio/ + audio-m/ (extras/ to come)
  bunny-hops/            index.html + audio/ + audio-m/
  letter-friends/  story-steps/  feeling-friends/  move-makers/  nature-keepers/  test-it-lab/
  healthy-heroes/  town-helpers/
                         index.html + audio/ + audio-m/ (extras/ to come)
grownups/index.html      games, prints and ideas for grown-ups, with the ask box
hub/                     home-screen name clips (audio/, audio-m/)
welcome/index.html       welcome page for grown-ups: how to use Little Wonderhands at home
books/<id>/book.html     a game's print-on-demand book interior (not published on the site)
tests/                   Playwright tests: one folder per game, plus hub/ and site/
tools/build-site.sh      assembles exactly what gets published
tools/book.js            makes a book's print-ready PDF and its low-quality previews
tools/catalogue.js       makes hub/catalogue.js, one list of every game, print, idea and project
tools/extras-sync.js     copies the shared parts of Shape Friends' grown-ups page into every other one
tools/voices/            Kokoro clip generator (build time only, never published)
.github/workflows/       CI: tests on every PR; deploy to GitHub Pages from main
docs/images/             screenshots for this README
```

## Development

You need Node 20+ and Python 3 (for the small local web server).

```bash
npm install              # once: Playwright test runner
npx playwright install chromium
npm run serve            # http://127.0.0.1:4173/
npm test                 # all tests, desktop + phone (Pixel 7) profiles
npx playwright test tests/word-pictures      # one area
```

The tests play real rounds in a browser: right and wrong answers, hints, keyboard, swipes, settings, the
grown-ups gate, 🏠 round trips, and opening from `file://`. They also check the content: every word's phonics
add up, every shape has objects, every referenced clip exists in both voices, and every game folder is listed on
the home screen. Randomness is seeded, audio is silenced, time is simulated and the network is blocked, so
runs are repeatable.

**CI and deploy:** GitHub Actions runs the tests on every pull request and on `main`. When they pass on `main`, the
`deploy` job builds the site with `tools/build-site.sh` and publishes it to GitHub Pages. Only git-tracked files
from `index.html`, `apps/`, `hub/` and `welcome/` are published (no tests, tooling or symlinks). Pull requests never deploy.

## Adding content

Content lives in small tables at the top of each game's script, so you never need to touch the game logic.

**Shape Friends:** `SHAPES_2D` / `SHAPES_3D` list the shapes, and `OBJECTS` lists the real-world objects
(`{ k, say, e, shape }`). Every shape needs at least one object. New clips: `shape-<shape>.wav`, `obj-<k>.wav`.

**Word Pictures:** `WORDS` lists the words and emoji (`{ w, e }`, 2–6 uppercase letters), and `PHONICS[word]`
splits each word into sound groups (`[sound, letterCount]`), whose letter counts must add up to the word length.
New clips: `w-<word>.wav`, plus `ipa-<sound>.wav` for any new sound.

Every new clip needs **both** voices (same filename in `audio/` and `audio-m/`); `npm test` tells you exactly
what's missing. All games and the home screen generate their clips: `tools/voices/` turns each app's own clip list
and text into both voices with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), offline (see
`tools/voices/README.md`). Word Pictures' phonics sounds (`ipa-*`) are the exception: they are hand-recorded, so
regenerate that app with `--skip ipa-`.

## Off-screen extras (prints, book, crafts)

Every game gets a grown-ups page at `apps/<id>/extras/index.html`, linked from the `APPS` entry's `extras` field
(grown-ups corner only, never a tile). It has four tables:

- `PRINTS`: the game's **free one-page prints**, `extras/print-*.html`. Each is a self-contained page (same rules
  as a game) that prints on one Letter or A4 page in black and white, with a ◀ Back link and a 🖨 Print button.
  **Which prints show, and in what order, is set in one file: `hub/extras-config.js`** (a game left out shows all
  of them; a name with no print file fails the tests). Up to 6 prints, the book and up to 3 projects fit the first
  page; anything more continues on page 2, 3… (`extras/index.html?page=2`, with ◀ Back and More ▶).
- `ACTIVITIES`: **Do it together**, hands-on ideas for a child and a grown-up (time, ages, cost band, what you need,
  3 steps, 3 things to say, and a checked source where there is one). Nothing small enough to choke on. A source's
  site must be in `REFERENCE_HOSTS` in `tests/extras/rules.js`; open the page and check it before adding it.
- `BOOK`: the game's **print-on-demand paperback**, 30–60 pages. Its interior is `books/<id>/book.html`, which is
  *not* published. `node tools/book.js <id>` checks it, writes the upload-ready PDF to `books/<id>/out/`
  (git-ignored) and photographs 3–5 of its pages as tiny, PREVIEW-stamped JPEGs into `extras/peek-*.jpg`. Set
  `status: "available"`, the `isbn` and the Amazon `url` once it's on sale. The link appears on the extras page
  only, as a plain Amazon product link (no affiliate tag or tracking parameters). The site never shows a price.
- `CRAFTS`: things to build for real, each with what you need and the steps. A grown-up does any cutting.

`tests/extras/` checks all of this for every game, and fails if a game has no extras.

## Adding a new game

1. Create `apps/<id>/index.html` (copying an existing game is the quickest start), with `audio/` and `audio-m/`.
2. Keep the shared 🏠 button in its header: `<a class="home" href="../../index.html" aria-label="Home">🏠</a>`.
3. Add one entry to `APPS` in the root `index.html`:
   ```js
   { id: "<id>", href: "apps/<id>/index.html", e: "🦉", name: "Owl Counting",
     say: "Owl Counting! Count with me!", ages: "3–5", skills: "Counting to 10" }
   ```
   Use a picture emoji, never letters.
4. Make the name clip in both voices (`hub/audio/app-<id>.wav`, `hub/audio-m/app-<id>.wav`):
   `node tools/voices/manifest.js hub && tools/voices/.venv/bin/python tools/voices/make_clips.py hub`.
   Until then, add `clips: false` to the entry and the home screen speaks the name with the device voice.
5. Add its extras (see above) and the `extras` field.
6. Add tests under `tests/<id>/`, following the existing games, and run `npm test`. The home-screen tests fail if
   a game folder isn't listed, or a listed game is missing.

## Contributing

Ideas, bug reports and pull requests are welcome. Please keep to the promises above (no tracking or data
collection, works offline, no reading required) and run `npm test` before opening a PR.

## Licence

No licence has been chosen yet, so all rights are reserved by default. If you'd like to reuse this work, please
open an issue to ask.
