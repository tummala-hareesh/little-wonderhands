// The Build it for Real website: what each project page adds to the project's own text.
// Names, things to gather and steps are NOT here: they come from CRAFTS in apps/<id>/extras/index.html.
// A project without an entry still gets a page, marked "Pictures coming soon".
//   ready  minutes to get everything on the table      min  minutes for each step
//   who    one letter a step: g grown-up, c child, b both together
//   talk   questions to ask while building             safe  the safety note
//   shots  what the AI picture shows: the finished project first, then one for each step (tools/build-real.js --prompts)
const STYLE = "Realistic bright photo for a family craft guide. Close-up, one clear action, plain light wooden table, soft daylight, " +
  "simple uncluttered background, true-to-life home-made look. If people are needed, show only hands, never faces. " +
  "No words, letters, logos or watermarks anywhere. Landscape 4:3, with the subject in the middle so it can also be cropped square.";

const PROJECTS = {
  "shape-friends": {
    "box-truck": {
      ready: 3, min: [5, 7, 7, 3], who: "bgcb",
      talk: ["Which part rolls? Why?", "Is every side of the box a rectangle?", "What would your truck carry?"],
      safe: "A grown-up does all the cutting. Put the scissors away before the glue comes out.",
      shots: [
        "A finished toy truck made from one small brown cardboard box with a smaller box taped to its front as the cab. Two round white paper-plate wheels glued on the side we see, a square window drawn on the cab and a rectangle door drawn on the big box in crayon.",
        "An adult's hand and a small child's hand pressing masking tape to join a smaller cardboard box to the front of a bigger cardboard box. No wheels and no drawings on the boxes yet.",
        "An adult's hands cutting a circle out of a white paper plate with scissors. Three cut circles lie beside it, next to the two taped cardboard boxes.",
        "A small child's hand drawing a square window with a blue crayon on the front of a cardboard box truck that already has round white paper wheels.",
        "An adult's hand and a small child's hand each pointing at a different flat side of the finished cardboard box truck.",
      ],
    },
    "sponge-shape-stamps": {
      ready: 5, min: [5, 10, 10, 5], who: "gccb",
      talk: ["Which shape has no corners?", "What can you make from two shapes?", "Which stamp did you use the most?"],
      safe: "A grown-up cuts the sponges. Use washable paint and an apron, and wipe up drips so nobody slips.",
      shots: [
        "A big sheet of white paper stamped with bright washable-paint prints of a circle, a square, a triangle and a star. The four cut sponges with paint on them lie beside the paper.",
        "An adult's hands cutting a yellow kitchen sponge into a triangle with scissors. A circle, a square and a star already cut from sponge lie beside them.",
        "A small child's hand pressing a round sponge covered in orange washable paint onto white paper. A paper plate of orange paint is beside it.",
        "White paper with a simple house stamped in paint: one blue square with one red triangle sitting on top as the roof, and a yellow circle for the sun. A small child's hand lifts the triangle sponge away.",
        "A small child's hand and an adult's hand pointing at the painted star on a page of stamped circles, squares, triangles and stars.",
      ],
    },
    "straw-and-dough-shapes": {
      ready: 3, min: [2, 5, 5, 5], who: "gccb",
      talk: ["How many corners does a square have?", "Which is stronger, the triangle or the square?", "What happens if one side is longer?"],
      safe: "A grown-up cuts the straws. Keep the dough and the cut pieces away from any child who still puts things in their mouth.",
      shots: [
        "A flat triangle and a flat square made from paper straws joined at the corners by balls of coloured play dough: three balls and three straws in the triangle, four balls and four straws in the square.",
        "An adult's hands cutting a striped paper straw in half with scissors. A few straw halves, all the same length, lie on the table.",
        "A small child's hand pushing a short paper straw into a round ball of pink play dough. More dough balls are ready beside it.",
        "A small child's finger touching one play dough corner of a square made from four paper straws and four dough balls. A finished straw triangle lies beside it.",
        "A standing cube made from exactly 12 short paper straws and 8 play dough balls, one ball at each corner. An adult's hand and a small child's hand steady it.",
      ],
    },
  },
};

module.exports = { PROJECTS, STYLE };
