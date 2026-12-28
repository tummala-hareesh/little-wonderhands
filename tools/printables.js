// Creates the self-contained, A4 Little Wonderhands activity booklets in /printables.
// Content lives here so new themed booklets can follow the same short, print-friendly pattern.
const fs = require("node:fs");
const path = require("node:path");
const { MONO, VIEWBOX } = require("../tests/brand/logo.js");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "printables");
const SITE_HOME = "https://little-wonderhands.vercel.app/";
const books = [
  { slug:"pets", title:"Cats & Dogs", subtitle:"Notice how pets move, feel and communicate.", emoji:"🐾", intro:"Every pet has its own needs. We can watch gently and help it feel safe.", pages:[
    ["A cat uses whiskers", "Whiskers help a cat notice spaces around its face.", "Find the whiskers. Add a few more with short lines.", "What might the cat be noticing?", "cat"],
    ["Dogs use their noses", "A dog can follow a scent with its nose.", "Draw a sniffing trail from the nose to the treat.", "What safe things could a dog sniff outside?", "dog"],
    ["Pets show how they feel", "A relaxed body can tell us a pet feels calm.", "Circle the calm pet. Give it a quiet place to rest.", "How can we give an animal space?", "pets"],
    ["Pets need daily care", "Fresh water, kind handling and care help pets stay well.", "Draw a bowl of fresh water and one other care item.", "Who helps care for a pet at home?", "care"],
    ["Make a cosy pet place", "A safe resting place is quiet and comfy.", "Design a cosy spot. Add a bed, shade or favourite toy.", "How would you know the pet likes this place?", "home"]
  ]},
  { slug:"construction-machines", title:"Busy Builders", subtitle:"Meet the machines that help build a town.", emoji:"🚜", intro:"Different machines move, lift and carry materials in different ways.", pages:[
    ["A digger scoops", "A bucket can move soil from one place to another.", "Draw a little pile of soil in the bucket.", "Where could the soil go next?", "digger"],
    ["A crane reaches high", "A crane uses a long arm and a hook to lift things.", "Trace the hook down to the block it can lift.", "What should workers check before lifting?", "crane"],
    ["A truck carries loads", "A truck can carry building materials to a work site.", "Count the wheels. Draw a safe stack of blocks in the truck bed.", "What else might a building truck carry?", "truck"],
    ["A roller presses", "A road roller presses a surface smooth and firm.", "Make bumpy and smooth road lines for the roller.", "Why might a smooth road help people?", "roller"],
    ["Plan a building site", "A site needs space for people, tools and materials.", "Draw a safe route for a truck and a place for blocks.", "How can the machines share the space?", "site"]
  ]},
  { slug:"dinosaurs", title:"Dinosaur Discoveries", subtitle:"Look closely at dinosaur bodies and clues.", emoji:"🦕", intro:"Fossils give scientists clues about animals that lived long ago.", pages:[
    ["Some dinosaurs ate plants", "Flat teeth could help some dinosaurs chew plants.", "Give this plant-eater leafy food to munch.", "What plants do you think it might find?", "dino"],
    ["Some dinosaurs had horns", "Horns and frills made different dinosaur shapes.", "Add your own pattern to the frill.", "Which shape or pattern did you choose?", "horn"],
    ["Fossils are clues", "A fossil can be a preserved bone, tooth or footprint.", "Follow the footprints. Where do they lead?", "What could a footprint tell a scientist?", "tracks"],
    ["Dinosaurs came in many sizes", "Some dinosaurs were small; others were very large.", "Point to the bigger dinosaur. Add a tiny one beside it.", "What might each size be good at?", "sizes"],
    ["Be a fossil finder", "Scientists compare clues before making an idea.", "Draw a fossil clue and show where you found it.", "What would you like to learn from your clue?", "dig"]
  ]},
  { slug:"ocean-life", title:"Ocean Neighbours", subtitle:"Discover how ocean animals live in water.", emoji:"🐠", intro:"The ocean is home to animals with many shapes and ways to move.", pages:[
    ["Fish use fins", "Fins help many fish steer and move through water.", "Add scales and a pattern to the fish.", "Which fin might help the fish turn?", "fish"],
    ["Octopuses have arms", "An octopus uses its arms to explore and hold things.", "Give each arm a different curl or pattern.", "How many arms can you count?", "octopus"],
    ["A shell can protect", "A shell gives some sea animals a hard covering.", "Decorate the shell with stripes, dots or swirls.", "Where might a shell animal hide?", "shell"],
    ["Sea animals share habitats", "A habitat has what an animal needs to live.", "Add sea plants and a hiding place to this ocean scene.", "Which animal could use the hiding place?", "scene"],
    ["Keep the ocean clean", "Rubbish can hurt ocean animals and their homes.", "Draw a rubbish bin on the shore and keep the water clear.", "How can we care for water near us?", "care"]
  ]},
  { slug:"bugs-butterflies", title:"Little Bug Explorers", subtitle:"Look for wings, legs, patterns and tiny homes.", emoji:"🦋", intro:"Small creatures are busy all around us. We can observe without harm.", pages:[
    ["Butterflies have four wings", "Butterfly wings often have matching patterns.", "Make a pattern on both wings. Do they match?", "What colours might you see outdoors?", "butterfly"],
    ["Beetles have hard wing covers", "A beetle's outer wings protect its flying wings.", "Add dots or lines to the beetle's wing covers.", "Can you find a repeating pattern?", "beetle"],
    ["Bees visit flowers", "A bee can carry pollen as it visits flowers.", "Draw a path from flower to flower.", "What might the bee find in a flower?", "bee"],
    ["Tiny legs do big jobs", "Many insects have six legs.", "Count the legs, then draw six footprints.", "Which legs might help it climb?", "bug"],
    ["Observe with care", "We can watch tiny creatures and leave their homes safe.", "Draw a bug you might spot. Keep its home just as you found it.", "How can we look without touching?", "garden"]
  ]},
  { slug:"community-helpers", title:"Helpers in Our Town", subtitle:"Notice the many ways people help a community.", emoji:"🚒", intro:"People use different skills and tools to help neighbours every day.", pages:[
    ["A firefighter helps in emergencies", "Firefighters train to help people and keep places safe.", "Add a badge to the firefighter's helmet.", "Who can you ask for help in an emergency?", "fire"],
    ["A nurse cares for people", "Nurses listen, check how people feel and give care.", "Draw a kind note for someone who feels unwell.", "What helps you feel cared for?", "nurse"],
    ["A builder makes useful places", "Builders work together to make and fix buildings.", "Design a place your neighbourhood needs.", "Who might use this place?", "builder"],
    ["A librarian shares stories", "Libraries are places to find books and learn together.", "Draw a book you would place on a library shelf.", "What would you like to learn about?", "library"],
    ["Helpers work as a team", "People can share skills to solve a community problem.", "Draw two helpers working together on one job.", "What can you do to help someone nearby?", "team"]
  ]},
  { slug:"space", title:"Space Explorers", subtitle:"Look at the Sun, Moon, planets and space tools.", emoji:"🚀", intro:"Space is huge. Scientists use careful observations to learn about it.", pages:[
    ["The Sun is a star", "The Sun gives Earth light and warmth.", "Draw rays around the Sun. We can enjoy sunlight without looking straight at it.", "What do you notice on a sunny day?", "sun"],
    ["The Moon changes shape in the sky", "We see different lit parts of the Moon over time.", "Shade a moon shape and draw it in the night sky.", "Have you seen the Moon during the day?", "moon"],
    ["Planets travel around the Sun", "Earth is one of the planets in our solar system.", "Draw another planet in a different size beside this one.", "What might you see from a spacecraft near Earth?", "planet"],
    ["A rover explores", "A rover can take pictures and study a faraway place.", "Add wheels and a tool to this rover.", "What would you want your rover to investigate?", "rover"],
    ["Design a space mission", "A mission needs a question, a plan and useful tools.", "Draw a spacecraft and the thing it will explore.", "What question will your mission answer?", "rocket"]
  ]},
  { slug:"grocery-store", title:"At the Market", subtitle:"Sort, count and choose foods for a family shop.", emoji:"🛒", intro:"A shop has many kinds of food. We can sort items and plan what we need.", pages:[
    ["Fruit comes in many colours", "Fruit can have different colours, shapes and tastes.", "Colour the fruit, then find two that are the same colour.", "Which fruit would you like to learn about?", "fruit"],
    ["Shops group things", "Putting similar items together can make them easier to find.", "Draw a line to sort the foods into fruit and vegetables.", "What other groups could a shop make?", "sort"],
    ["Count what you need", "A list can help us remember what to buy.", "Count the apples. Draw enough dots to show the number.", "What might you add to a shopping list?", "count"],
    ["Packages share information", "A label can tell us a food's name and what is inside.", "Design a clear label for a pretend snack.", "What picture would help someone find it?", "label"],
    ["Plan a balanced basket", "Different foods can give our bodies different things they need.", "Draw a pretend basket with a few different foods.", "What colours can you spot in your basket?", "basket"]
  ]},
  { slug:"weather", title:"Weather Watchers", subtitle:"Notice what the sky and air are doing.", emoji:"🌦️", intro:"Weather can change. We can notice it and choose what helps us outside.", pages:[
    ["Clouds can look different", "Some clouds look thin; others look big and puffy.", "Turn these cloud shapes into a sky picture.", "What shapes do you see in clouds?", "cloud"],
    ["Rain fills puddles", "Rain is water falling from clouds.", "Draw raindrops and a safe place for a puddle to flow.", "What do you like to wear on a rainy day?", "rain"],
    ["Wind moves things", "Moving air can make leaves and flags flutter.", "Draw wind lines to show which way the leaves move.", "What can you see moving in the wind?", "wind"],
    ["The Sun warms the day", "Sunlight can make surfaces feel warmer.", "Draw a sun-safe hat beside the sunny sky.", "How can we protect our skin in strong sun?", "sun"],
    ["Be a weather watcher", "Noticing the sky helps us describe today's weather.", "Draw today's sky. Add one clue you noticed.", "What might the weather be like tomorrow?", "watch"]
  ]},
  { slug:"backyard-nature", title:"Backyard Nature Hunt", subtitle:"Explore the small wonders close to home.", emoji:"🌱", intro:"A tiny patch of nature can be full of shapes, colours and signs of life.", pages:[
    ["Leaves have different shapes", "Leaf shapes and edges can help us notice differences.", "Trace the leaf, then add its veins.", "Where did you see a leaf like this?", "leaf"],
    ["Flowers have parts", "Petals, stems and leaves can look different from flower to flower.", "Add petals to make a flower. Count them.", "What visitors might come to a flower?", "flower"],
    ["Birds leave clues", "Feathers, songs and nests can tell us birds are nearby.", "Draw a bird-sized safe space in a tree.", "How can we watch birds quietly?", "bird"],
    ["Look for tiny patterns", "Nature has repeating patterns, spots, lines and spirals.", "Continue the pattern: dot, line, dot, line…", "Where else might you find a pattern outside?", "pattern"],
    ["Explore gently", "We can look closely and leave plants and animals safe.", "Draw one small nature discovery from your outdoor hunt.", "What did you notice when you slowed down?", "hunt"]
  ]}
];

const esc = (s) => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const logo = (id) => {
  const mark = MONO.replaceAll('id="wh-gap"', `id="gap-${id}"`).replaceAll("url(#wh-gap)", `url(#gap-${id})`);
  return `<svg class="logo" viewBox="${VIEWBOX}" role="img" aria-label="Little Wonderhands logo">${mark}</svg>`;
};
function drawing(kind, variant) {
  const common = `fill="none" stroke="#111" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
  const shapes = {
    cat:`<path d="M78 125 66 48l47 27q36-10 70 0l47-27-12 78q-12 62-69 64-61-2-71-65Z" ${common}/><circle cx="129" cy="123" r="5" fill="#111"/><circle cx="177" cy="123" r="5" fill="#111"/><path d="M145 141q9 8 18 0m-10 4q-5 18-22 12m22-12q8 16 23 11M111 137H83m28 14H76m105-14h29m-29 14h36" ${common}/>` ,
    dog:`<path d="M88 104q-9-38 17-52 18-8 31 18 25-12 51 0 19-18 32-5 14 18-10 49l-2 49H96Z" ${common}/><circle cx="128" cy="114" r="5" fill="#111"/><circle cx="176" cy="114" r="5" fill="#111"/><ellipse cx="151" cy="136" rx="18" ry="13" ${common}/><path d="M116 168v28m65-28v28m-94-75q-27 6-24-20" ${common}/>` ,
    digger:`<path d="M51 151h148v34H51zM76 151l20-51h71l24 51M111 100V66h43v34m-43-20H88v21m78-9 27-19 24 8-15 17-19 28m15-28 26 28" ${common}/><circle cx="88" cy="186" r="15" ${common}/><circle cx="167" cy="186" r="15" ${common}/>` ,
    crane:`<path d="M67 163h125v27H67zM88 163l22-20 19 20m26 0 20-20 19 20M117 142V43h10v99m5-91h95m-74 0 45 51m-45-51-37 38m98-38v70m-7 0h14l-7 13Z" ${common}/><circle cx="97" cy="190" r="12" ${common}/><circle cx="170" cy="190" r="12" ${common}/>` ,
    truck:`<path d="M46 97h128v72H46zM174 119h38l28 31v19h-66zM194 124v25h27M77 169a18 18 0 1 0 36 0 18 18 0 1 0-36 0Zm105 0a18 18 0 1 0 36 0 18 18 0 1 0-36 0Z" ${common}/>` ,
    roller:`<path d="M50 150h145v35H50zM93 150v-55h69v55m0-38h31q21 0 21 21v17m-136 35a21 21 0 1 0 42 0 21 21 0 1 0-42 0Z" ${common}/>` ,
    dino:`<path d="M60 154q3-55 54-66 31-41 81-20l30 30-18 23-27-7q-14 23-38 31l-7 47h-19l-6-39q-18 4-31-1l-5 40H56Zm118-87q8-31 27-28 16 4 7 22l-21 10" ${common}/><circle cx="177" cy="91" r="4" fill="#111"/>` ,
    horn:`<path d="M66 154q7-49 49-63 44-22 84 9l31 40-28 13-18-14q-10 18-35 22l-8 40h-16l-7-36-27 1-7 36H70Zm44-63-16-33 38 21m50 12 15-35 8 44" ${common}/><circle cx="183" cy="111" r="4" fill="#111"/>` ,
    tracks:`<ellipse cx="91" cy="92" rx="15" ry="29" transform="rotate(-35 91 92)" ${common}/><circle cx="69" cy="69" r="8" fill="#111"/><circle cx="83" cy="58" r="8" fill="#111"/><circle cx="99" cy="62" r="8" fill="#111"/><circle cx="112" cy="75" r="8" fill="#111"/><ellipse cx="181" cy="161" rx="15" ry="29" transform="rotate(-35 181 161)" ${common}/><circle cx="159" cy="138" r="8" fill="#111"/><circle cx="173" cy="127" r="8" fill="#111"/><circle cx="189" cy="131" r="8" fill="#111"/><circle cx="202" cy="144" r="8" fill="#111"/>` ,
    sizes:`<path d="M45 170h95v-27q-5-28-31-31l-8-22H70l-12 22q-13 9-13 31Zm110 0h97v-34q-3-39-37-42l-12-35h-45l-15 35q-8 13-8 42Z" ${common}/><circle cx="76" cy="171" r="15" ${common}/><circle cx="121" cy="171" r="15" ${common}/><circle cx="180" cy="171" r="16" ${common}/><circle cx="220" cy="171" r="16" ${common}/>` ,
    fish:`<path d="M56 124q45-64 112 0-67 64-112 0Zm112 0 57-42v84Z" ${common}/><circle cx="91" cy="117" r="5" fill="#111"/><path d="M126 88q-12 36 0 72" ${common}/>` ,
    octopus:`<path d="M94 131v-29a50 50 0 0 1 100 0v29m-85 10q-30 50-52 15m69-11q-11 57-34 57m44-55q11 57 34 57m1-63q31 50 53 15" ${common}/><circle cx="124" cy="109" r="5" fill="#111"/><circle cx="164" cy="109" r="5" fill="#111"/>` ,
    shell:`<path d="M61 172q-3-82 65-104 72 17 66 104Zm64-1 1-99m0 99-38-80m38 80 37-80m-37 80-59-49m59 49 58-49" ${common}/>` ,
    butterfly:`<path d="M145 80v105m0-91q-52-57-74-20-18 31 56 52-61 12-48 46 17 38 66-9m0-69q53-57 75-20 18 31-57 52 62 12 48 46-17 38-66-9M141 78q-30-52-47-34m51 34q28-52 46-34" ${common}/><circle cx="145" cy="132" r="8" fill="#111"/>` ,
    beetle:`<path d="M111 76q34-24 68 0 30 30 8 85-21 43-48 43t-48-43q-22-55 8-85Zm28 0v128m-35-119L79 66m74 19 24-19M90 111l-31-17m106 17 31-17M91 151l-31 9m108-9 31 9" ${common}/><circle cx="124" cy="116" r="5" fill="#111"/><circle cx="166" cy="116" r="5" fill="#111"/>` ,
    bee:`<path d="M80 130q0-54 65-54t65 54q0 54-65 54t-65-54Zm35-47q-30-59-56-29-16 30 45 48m43-20q17-61 47-35 17 30-39 52m-40-41-15 81m50-81 15 81" ${common}/><circle cx="128" cy="120" r="4" fill="#111"/><circle cx="161" cy="120" r="4" fill="#111"/>` ,
    fire:`<path d="M66 156q-2-73 73-73t73 73v44H66Zm30-72V58h87v26M99 48h77m-38 35V45m-33 73h69m-69 23h69" ${common}/><path d="M116 168q0-18 23-29 23 11 23 29a23 23 0 0 1-46 0Z" ${common}/>` ,
    nurse:`<path d="M86 73q0-28 54-28t54 28v17q21 17 21 52v62H65v-62q0-35 21-52Zm54-28v47m-22-24h44m-61 42v70m78-70v70" ${common}/><path d="M140 125v35m-18-17h36" ${common}/>` ,
    builder:`<path d="M65 93q4-45 74-45t74 45Zm-9 0h166M78 93v105m125-105v105M78 126h125m-125 37h125" ${common}/>` ,
    library:`<path d="M58 73h178v126H58zM76 97h40v80H76zm51 0h42v80h-42zm53 0h40v80h-40zM110 48h77" ${common}/>` ,
    sun:`<circle cx="145" cy="126" r="46" ${common}/><path d="M145 43v24m0 118v24M62 126h24m118 0h24M86 67l17 17m84 84 17 17m0-118-17 17m-84 84-17 17" ${common}/>` ,
    moon:`<path d="M170 56q-53 27-40 78 12 48 69 43-31 37-75 15-51-24-39-78 11-51 85-58Z" ${common}/><path d="M204 67v18m-9-9h18M83 128v14m-7-7h14" ${common}/>` ,
    planet:`<circle cx="145" cy="122" r="50" ${common}/><ellipse cx="145" cy="122" rx="105" ry="24" transform="rotate(-18 145 122)" ${common}/><path d="M120 100q15-16 31 0m-18 55q19 8 34-7" ${common}/>` ,
    rover:`<path d="M61 117h141v46H61zm30-42h68l32 42H91Zm-11 88a18 18 0 1 0 36 0 18 18 0 1 0-36 0Zm71 0a18 18 0 1 0 36 0 18 18 0 1 0-36 0Zm-23-88V50m0 0h34m-34 0-18-17m18 17 18-17" ${common}/>` ,
    rocket:`<path d="M145 38q49 44 38 111l-38 40-38-40Q96 82 145 38Zm-38 91-34 18v46l45-20m65-44 34 18v46l-45-20m-27-69a12 12 0 1 0 0 24 12 12 0 1 0 0-24Z" ${common}/><path d="M130 189q-8 17 0 32m30-32q8 17 0 32" ${common}/>` ,
    fruit:`<path d="M104 92q-42-14-50 30-10 54 43 70 20 5 39-8 18 13 40 8 53-16 43-70-8-44-50-30-17 6-33 6-16 0-32-6Zm27-3q-2-34 26-43m-27 43q-10-27-34-21" ${common}/><path d="M157 47q19-19 37-6-10 22-37 16" ${common}/>` ,
    sort:`<path d="M47 83h94v114H47zm118 0h94v114h-94ZM64 108q16-25 31 0t31 0m-53 45q21-31 42 0t42 0m-41-36v45m59-15q14-30 29 0t29 0m-57 33q28-25 56 0" ${common}/>` ,
    count:`<path d="M72 89h145v110H72zM93 89l15-33h77l15 33" ${common}/><circle cx="113" cy="132" r="10" ${common}/><circle cx="174" cy="132" r="10" ${common}/><circle cx="113" cy="164" r="10" ${common}/><circle cx="174" cy="164" r="10" ${common}/>` ,
    label:`<path d="M64 69h151v130H64zM91 97h97m-97 27h67m-67 27h84" ${common}/><circle cx="117" cy="171" r="12" ${common}/><path d="M157 182q14-27 28 0" ${common}/>` ,
    basket:`<path d="M65 101h162l-20 97H85Zm25 0 55-57 56 57m-102 18 6 56m44-56v56m45-56-7 56" ${common}/>` ,
    cloud:`<path d="M76 159q-38-5-30-42 6-24 32-25 9-54 68-42 31 7 37 40 48-5 48 37 0 31-38 32Z" ${common}/>` ,
    rain:`<path d="M72 106q-32-4-25-34 5-19 26-20 7-43 54-33 24 5 29 32 38-4 38 30 0 24-30 25Z" ${common}/><path d="m87 125-8 22m42-22-8 22m42-22-8 22m42-22-8 22" ${common}/>` ,
    wind:`<path d="M45 92h157q37 0 24-28-12-19-31-4M45 125h183q30 0 22 25-8 19-29 9M45 158h110q35 0 19 26-12 15-28 4" ${common}/>` ,
    watch:`<circle cx="145" cy="125" r="67" ${common}/><path d="M145 58v67l42 28m-89-94 14 14m66 0 14-14" ${common}/>` ,
    leaf:`<path d="M78 177q-21-96 96-119 27-4 42 1-3 116-111 121m-28-3 106-93m-62 54-4-42m32 17 37-1" ${common}/>` ,
    flower:`<circle cx="145" cy="98" r="20" ${common}/><path d="M145 78q-25-57 0-58 25 1 0 58Zm20 20q57-25 58 0-1 25-58 0Zm-20 20q25 57 0 58-25-1 0-58Zm-20-20q-57 25-58 0 1-25 58 0Zm20 40v53m0-30q-41-37-55-6 26 25 55 6m0 10q41-37 55-6-26 25-55 6" ${common}/>` ,
    bird:`<path d="M62 140q11-60 76-60 47 0 67 35l39 2-31 24q-14 42-74 45-53-1-77-46Zm72-44q22 30 56 31m-82 5q-25 24-43 4m73 55v33m28-35v35m-42 0h22m12 0h22" ${common}/>` ,
    pattern:`<circle cx="81" cy="86" r="17" ${common}/><path d="m144 68 20 36h-40Z" ${common}/><rect x="181" y="69" width="36" height="36" ${common}/><circle cx="81" cy="159" r="17" ${common}/><path d="m144 141 20 36h-40Z" ${common}/><rect x="181" y="142" width="36" height="36" ${common}/>` ,
    hunt:`<path d="M145 47q-13 34-49 51-30 16-16 47 10 19 43 9 42-12 61 18 19 31 47 16 31-18 5-48-26-29-15-60 10-30-16-42-30-13-60 9Z" ${common}/><circle cx="115" cy="118" r="8" ${common}/><path d="M151 128q16-17 31 0" ${common}/>` ,
    pets:`<path d="M62 174q-4-42 31-50 20-5 36 12 18-21 38-12 36 11 31 50Zm-5-65q-18-18-6-31 17-12 29 11m118 20q18-18 6-31-17-12-29 11" ${common}/><circle cx="108" cy="153" r="4" fill="#111"/><circle cx="151" cy="153" r="4" fill="#111"/>` ,
    care:`<path d="M62 95h70v88H62zm106 0h70v88h-70zM97 118v42m-21-21h42m64 0h31" ${common}/><path d="M183 113v10m-5-5h10" ${common}/>` ,
    home:`<path d="m51 111 94-72 95 72v88H51Zm62 88v-58h64v58m-102-73h29m91 0h28" ${common}/>` ,
    site:`<path d="M48 81h79v117H48zm99 42h91v75h-91Zm-83-17h18m-18 25h18m-18 25h18m96-13h24m-24 20h24M135 49l28-20 29 20v37h-57Z" ${common}/>`
  };
  let art = shapes[kind] || shapes.hunt;
  if (variant % 2) art += `<path d="M53 212h184" ${common}/>`;
  return `<svg viewBox="0 0 290 240" role="img" aria-label="A simple black and white ${esc(kind)} illustration" xmlns="http://www.w3.org/2000/svg">${art}</svg>`;
}

function page(book, page, n, cover=false) {
  const id = `${book.slug}-${n}`;
  return `<section class="sheet ${cover ? "cover" : ""}" aria-label="${cover ? "Cover" : `Page ${n}`}">
    <header class="mast">${logo(id)}<span>Little Wonderhands</span><span class="counter">${cover ? "Print · colour · discover" : `${String(n).padStart(2,"0")} / 05`}</span></header>
    ${cover ? `<div class="cover-copy"><p class="eyebrow">A little activity booklet</p><h1>${esc(book.title)}</h1><p class="subtitle">${esc(book.subtitle)}</p></div><div class="hero-art">${drawing(book.pages[0][4],0)}</div><div class="cover-note"><b>Explore at your own pace.</b><br>Point, talk, colour and draw. A grown-up can read each little discovery aloud.</div><div class="name">My name <span></span></div>` : `<p class="eyebrow">Little discovery ${n} · ${esc(book.title)}</p><h2>${esc(page[0])}</h2><p class="fact">${esc(page[1])}</p><div class="illustration">${drawing(page[4], n)}</div><div class="challenge"><b>Try this</b><p>${esc(page[2])}</p></div><div class="response"><span>My picture / idea</span><div class="response-art"></div></div><p class="talk"><b>Talk together:</b> ${esc(page[3])}</p><footer>Talking, pointing and drawing all count.</footer>`}
  </section>`;
}
function render(book) {
  const pages = [page(book, null, 0, true), ...book.pages.map((p,i)=>page(book,p,i+1))].join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(book.subtitle)} A free printable activity booklet for children ages 3 to 7."><title>${esc(book.title)} · Little Wonderhands printable</title><style>
*{box-sizing:border-box}html{background:#edf0f2;color:#111;font:16px/1.4 Arial,"Trebuchet MS",sans-serif}body{margin:0}.toolbar{position:sticky;top:0;z-index:2;display:flex;justify-content:center;align-items:center;gap:12px;padding:11px;background:#17324f;color:white}.toolbar button{min-height:44px;padding:8px 18px;border:0;border-radius:24px;background:#ffc93c;color:#17324f;font:700 16px Arial;cursor:pointer}.toolbar a{color:#fff}.sheet{position:relative;display:flex;flex-direction:column;width:210mm;height:297mm;margin:16px auto;padding:12mm 13mm 10mm;overflow:hidden;background:white;box-shadow:0 3px 18px #0002;break-after:page;page-break-after:always}.sheet:last-child{break-after:auto;page-break-after:auto}.mast{display:flex;align-items:center;gap:3mm;padding-bottom:3mm;border-bottom:1.2pt solid #111;font-size:10pt;font-weight:800;letter-spacing:.02em}.logo{width:10mm;height:9mm}.counter{margin-left:auto;font-size:9pt;font-weight:700}.eyebrow{margin:8mm 0 2mm;text-transform:uppercase;letter-spacing:.1em;font-size:9pt;font-weight:800}.cover-copy{margin-top:8mm}.cover h1{font-size:39pt;line-height:1.02;margin:0;max-width:160mm}.subtitle{font-size:17pt;margin:4mm 0 0}.hero-art{height:111mm;margin:7mm 0 3mm;display:grid;place-items:center}.hero-art svg{width:88%;height:100%}.cover-note{margin-top:auto;padding:5mm;border:1.4pt solid #111;border-radius:4mm;font-size:12pt}.name{margin-top:7mm;font-size:12pt;font-weight:700}.name span{display:inline-block;width:70mm;margin-left:3mm;border-bottom:1.2pt solid #111}.sheet h2{font-size:26pt;line-height:1.08;margin:1mm 0 0;max-width:170mm}.fact{margin:3mm 0 0;font-size:14pt;line-height:1.25}.illustration{height:83mm;flex:none;margin:4mm 0 4mm;border:1.4pt solid #111;border-radius:4mm;display:grid;place-items:center}.illustration svg{width:74%;height:92%}.challenge{padding:4mm 5mm;border:1.4pt solid #111;border-radius:4mm}.challenge b{font-size:9pt;letter-spacing:.08em;text-transform:uppercase}.challenge p{font-size:15pt;font-weight:700;margin:1mm 0 0}.response{position:relative;flex:1;min-height:37mm;margin-top:4mm;border:1.4pt dashed #555;border-radius:4mm}.response>span{position:absolute;top:2mm;left:3mm;padding:0 1mm;background:white;color:#333;font-size:9pt}.talk{margin:3mm 0 0;font-size:11pt}.sheet footer{margin-top:3mm;padding-top:2mm;border-top:1pt solid #bbb;color:#444;font-size:9pt}.cover .mast{flex:none}@page{size:A4 portrait;margin:0}@media(max-width:760px){.sheet{width:calc(100vw - 16px);height:auto;min-height:140vw;margin:8px;padding:6vw}.hero-art{height:52vw}.illustration{height:38vw}.toolbar{position:static}}@media print{html,body{background:white}.toolbar{display:none!important}.sheet{width:210mm;height:297mm;margin:0;padding:12mm 13mm 10mm;box-shadow:none}}
</style></head><body><div class="toolbar"><strong>${esc(book.title)} · Print at home</strong><button type="button" onclick="window.print()">Print / Save PDF</button><a href="../index.html">All printables</a><a href="${SITE_HOME}">Home</a></div><main>${pages}</main></body></html>`;
}

fs.mkdirSync(OUT, { recursive:true });
for (const book of books) {
  const dir = path.join(OUT, book.slug);
  fs.mkdirSync(dir, { recursive:true });
  fs.writeFileSync(path.join(dir,"index.html"), render(book));
}
const sharedBooks = books.map(({slug,title,subtitle,emoji,pages})=>({slug,title,subtitle,emoji,activities:pages.length}));
fs.writeFileSync(path.join(ROOT,"hub","printables.js"), `// Made by tools/printables.js from the printable booklet list.\nvar PRINTABLES = ${JSON.stringify(sharedBooks)};\n`);
const cards = books.map(b=>`<article class="card"><div class="icon" aria-hidden="true">${b.emoji}</div><div><p class="tag">5 activities · Ages 3–7 · A4</p><h2>${esc(b.title)}</h2><p>${esc(b.subtitle)}</p><a class="button" href="${b.slug}/index.html">Open printable <span aria-hidden="true">→</span></a></div></article>`).join("\n");
const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Free Little Wonderhands printables: short, playful activity booklets for children ages 3 to 7."><title>Printables · Little Wonderhands</title><style>*{box-sizing:border-box}body{margin:0;background:#fbf7f0;color:#1d3557;font:17px/1.55 Arial,"Trebuchet MS",sans-serif}.top{display:flex;justify-content:space-between;gap:16px;padding:18px 24px;background:#17324f;color:#fff}.top a{color:#fff;text-decoration:none;font-weight:700;min-height:44px;display:inline-flex;align-items:center}.wrap{max-width:1100px;margin:auto;padding:28px 20px}.hero{padding-block:42px}.eyebrow{font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#53637a}.hero h1{font-size:clamp(38px,7vw,64px);line-height:1.05;margin:8px 0}.hero p{max-width:62ch;color:#53637a;font-size:19px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.card{display:grid;grid-template-columns:90px 1fr;gap:16px;align-items:start;padding:20px;background:#fffdf8;border-radius:24px;border:1px solid #e9e2d6}.icon{font-size:52px;line-height:1.2}.tag{margin:0 0 4px;color:#53637a;font-size:13px;font-weight:700}.card h2{font-size:23px;margin:0 0 4px}.card p:not(.tag){margin:0;color:#53637a}.button{display:inline-flex;align-items:center;gap:9px;margin-top:15px;padding:10px 16px;border-radius:24px;background:#17324f;color:white;text-decoration:none;font-weight:700;min-height:44px}.button:focus-visible,a:focus-visible{outline:3px solid #3fb8e6;outline-offset:3px}.note{margin-top:24px;padding:18px 20px;background:#fff0c2;border-radius:18px}@media(max-width:640px){.grid{grid-template-columns:1fr}.card{grid-template-columns:62px 1fr;padding:16px}.icon{font-size:42px}}@media print{.top{background:white;color:#111;border-bottom:1px solid}.top a{color:#111}.button{display:none}.grid{grid-template-columns:1fr 1fr}}</style></head><body><header class="top"><a href="../practise-it-together/index.html">← Practise it together</a><a href="${SITE_HOME}">Home</a></header><main class="wrap"><section class="hero"><p class="eyebrow">Little Wonderhands · printables</p><h1>Make a little discovery.</h1><p>Short, friendly booklets for ages 3–7. Each one introduces a few ideas through looking, talking, colouring and drawing. Open a booklet, then print at home or save it as a PDF.</p></section><section class="grid" aria-label="Printable activity booklets">${cards}</section><p class="note"><b>Grown-up tip:</b> You don’t need to finish every page at once. Follow your child’s interest, read the short fact aloud and let talking, pointing or drawing count as an answer.</p></main></body></html>`;
fs.writeFileSync(path.join(OUT,"index.html"), index);
console.log(`wrote ${books.length} printable booklets and a library page`);
