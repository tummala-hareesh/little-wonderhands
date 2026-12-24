// Simple drawings that stand in until a project has AI pictures or real photos. Keyed by game and project: the finished project
// first, then one for each step, as in projects.js.
const K = 'stroke="#1d3557" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const scene = (inner, bg = "#dff3fc") => `<rect width="400" height="300" fill="${bg}"/><path d="M0 232H400V300H0z" fill="#f3d9a4"/>${inner}`;
const at = (x, y, inner, more = "") => `<g transform="translate(${x} ${y})${more && " " + more}">${inner}</g>`;
const words = (x, y, t, w) => `<rect x="${x}" y="${y}" width="${w}" height="38" rx="19" fill="#fffdf8" ${K}/><text x="${x + w / 2}" y="${y + 26}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="20" fill="#1d3557">${t}</text>`;
const scissors = `<g fill="none" ${K}><path d="M-8 10L34-46M8 10L-34-46" stroke-width="7"/><circle cx="-14" cy="24" r="14" fill="#ff8a9e"/><circle cx="14" cy="24" r="14" fill="#ff8a9e"/></g>`;

const wheel = (x, y) => `<circle cx="${x}" cy="${y}" r="29" fill="#fffdf8" ${K}/><circle cx="${x}" cy="${y}" r="18" fill="none" stroke="#c9d3df" stroke-width="3"/>`;
const truck = (n) => `<g ${K}><path d="M150 92l22-20h190l-22 20z" fill="#edc793"/><path d="M340 92l22-20v112l-22 20z" fill="#b98450"/><rect x="150" y="92" width="190" height="112" fill="#d9a56b"/>` +
  `<path d="M60 134l18-16h88l-16 16z" fill="#f3d6ab"/><rect x="60" y="134" width="90" height="70" fill="#e5b67d"/></g>` +
  (n < 3 ? `<path d="M138 146h26M138 176h26" stroke="#4cc9f0" stroke-width="14" opacity=".85"/>` : "") +
  (n > 2 ? `<rect x="78" y="144" width="36" height="36" fill="#c6ecfa" ${K}/><rect x="206" y="112" width="48" height="90" fill="#ffa8bd" ${K}/><circle cx="244" cy="160" r="4" fill="#1d3557"/>` : "") +
  (n > 1 ? wheel(106, 210) + wheel(296, 210) : "");
const plate = `<circle cx="66" cy="84" r="52" fill="#fffdf8" ${K}/>` + [[48, 66], [84, 66], [48, 102], [84, 102]]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="#eef4f8" stroke="#1d3557" stroke-width="3" stroke-dasharray="5 5"/>`).join("");

const PATHS = { circle: '<circle r="34"/>', square: '<rect x="-32" y="-32" width="64" height="64" rx="3"/>', triangle: '<path d="M0-36L38 32H-38z"/>',
  star: '<path d="M0-38L11-13 38-10 18 9 23 36 0 22-23 36-18 9-38-10-11-13z"/>' };
const shape = (s, x, y, fill, size = 1, more = K) => `<g transform="translate(${x} ${y}) scale(${size})" fill="${fill}" ${more}>${PATHS[s]}</g>`;
const cut = 'stroke="#1d3557" stroke-width="3" stroke-dasharray="6 6"';
const sponge = (x, y) => at(x, y, `<rect width="130" height="62" rx="10" fill="#ffd23f" ${K}/><g fill="#d9a31c"><circle cx="24" cy="20" r="5"/><circle cx="62" cy="42" r="6"/><circle cx="104" cy="22" r="5"/><circle cx="92" cy="48" r="4"/></g>`);
const row = shape("circle", 62, 96, "#ff9f1c") + shape("square", 154, 96, "#4cc9f0") + shape("triangle", 246, 96, "#e05252") + shape("star", 338, 98, "#ffd23f");

const straw = (pts, colour, r = 17) => {
  const p = pts.map((a) => a.join()).join(" ");
  return `<polygon points="${p}" fill="none" stroke="#1d3557" stroke-width="16" stroke-linejoin="round"/><polygon points="${p}" fill="none" stroke="${colour}" stroke-width="9"/>` + balls(pts, r);
};
const stick = (a, b, colour) => `<path d="M${a.join()}L${b.join()}" stroke="#1d3557" stroke-width="15" stroke-linecap="round"/><path d="M${a.join()}L${b.join()}" stroke="${colour}" stroke-width="8" stroke-linecap="round"/>`;
const balls = (pts, r = 17) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffa8bd" ${K}/>`).join("");
const flat = straw([[100, 70], [165, 200], [35, 200]], "#e05252") + straw([[230, 80], [350, 80], [350, 200], [230, 200]], "#4cc9f0");
const back = [[180, 50], [300, 50], [300, 170], [180, 170]], front = [[110, 100], [230, 100], [230, 220], [110, 220]];
const cube = straw(back, "#ffd23f", 15) + back.map((b, i) => stick(b, front[i], "#e05252")).join("") + balls(back, 15) + straw(front, "#4cc9f0");

const DRAWINGS = {
  "shape-friends-box-truck": [scene(truck(3)), scene(truck(1)), scene(at(60, 34, truck(2), "scale(.86)") + plate), scene(truck(3)),
    scene(truck(3) + words(12, 16, "Which are squares?", 206) + words(236, 16, "Rectangles?", 148))],
  "shape-friends-sponge-shape-stamps": [scene(row + sponge(135, 192), "#fffdf8"),
    scene(at(70, 60, `<rect width="230" height="110" rx="14" fill="#ffd23f" ${K}/>`) + shape("circle", 128, 115, "none", 0.9, cut) + shape("triangle", 236, 116, "none", 0.9, cut) + at(334, 196, scissors)),
    scene(`<ellipse cx="110" cy="200" rx="86" ry="34" fill="#fffdf8" ${K}/><ellipse cx="110" cy="198" rx="54" ry="18" fill="#ff9f1c"/>` + shape("circle", 296, 110, "#ff9f1c", 1.3) + `<path d="M150 150q50-70 88-52m-18-14l20 13-14 20" fill="none" ${K}/>`, "#fffdf8"),
    scene(shape("square", 160, 176, "#4cc9f0", 1.7) + shape("triangle", 160, 70, "#e05252", 1.6) + shape("circle", 318, 74, "#ffd23f"), "#fffdf8"),
    scene(row + words(18, 160, "circle", 88) + words(108, 160, "square", 92) + words(202, 160, "triangle", 96) + words(302, 160, "star", 76), "#fffdf8")],
  "shape-friends-straw-and-dough-shapes": [scene(flat, "#e3f7d5"),
    scene(stick([50, 90], [260, 90], "#e05252") + stick([50, 140], [140, 140], "#4cc9f0") + stick([170, 140], [260, 140], "#4cc9f0") + `<path d="M155 60v110" ${cut} fill="none"/>` + at(326, 150, scissors), "#e3f7d5"),
    scene(stick([120, 130], [250, 130], "#4cc9f0") + balls([[110, 130]], 30) + `<path d="M330 130h-44m16-16l-16 16 16 16" fill="none" ${K}/>` + balls([[90, 226], [160, 236], [230, 226]], 22), "#e3f7d5"),
    scene(flat, "#e3f7d5"), scene(cube, "#e3f7d5")],
};
module.exports = { DRAWINGS };
