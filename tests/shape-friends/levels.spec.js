// Shape Friends: Easy | Medium | Hard, and Hard's new game: make a big shape from smaller shapes, any way that fits.
// Golden rules R7 (free activity), C1, C4, C5, C9, P2, A3.
const { test, expect } = require("@playwright/test");
const { openApp, clipExists, toggleSettings, skipIntro } = require("../helpers");

const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const piece = (page, s) => page.locator(`#tray .piece[data-shape="${s}"]`);
const said = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const clear = (page) => page.evaluate(() => { window.__clips.length = 0; });
const placed = (page) => page.evaluate(() => states[index].placed.map((p) => p.shape));
/** A new step ignores the second half of a double tap: wait that out. */
const settle = (page) => page.waitForFunction(() => performance.now() >= quietUntil);

async function make(page, ...ks) {
  await page.evaluate((ks) => {
    stopAudio();
    level = "hard"; mode = "make";
    deck = ks.map((k) => ({ type: "make", make: k })); states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  }, ks);
}
/** Tap the middle of a small place, as a finger does. */
async function tapCell(page, i) {
  await settle(page);
  const [x, y] = await page.evaluate((i) => {
    const [cx, cy] = middle(makeOf(deck[index].make).cells[i]), r = document.getElementById("board").getBoundingClientRect();
    return [r.left + cx / 200 * r.width, r.top + cy / 200 * r.height];
  }, i);
  await page.mouse.click(x, y);
}

test("levels: Easy until a grown-up chooses, then remembered; Hard opens on its new game", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  expect(await page.evaluate(() => [level, mode])).toEqual(["easy", "meet"]);
  await toggleSettings(page);
  await expect(chip(page, "level", "easy")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "mode", "make")).toBeHidden();
  await chip(page, "level", "hard").click();
  await expect(page.locator("#levelNote")).toHaveText("Make big shapes from smaller shapes");
  await expect(chip(page, "mode", "make")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await skipIntro(page);
  expect(await page.evaluate(() => [level, mode, deck[0].type])).toEqual(["hard", "make", "make"]);
  await toggleSettings(page);
  await chip(page, "mode", "find").click();
  await chip(page, "level", "medium").click();
  expect(await page.evaluate(() => [level, mode])).toEqual(["medium", "find"]); // the grown-up's own choice stays
  await chip(page, "level", "hard").click();
  await chip(page, "level", "easy").click();
  expect(await page.evaluate(() => mode)).toBe("meet");
});

test("rounds go from easier shapes to harder ones", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  const bad = await page.evaluate(() => {
    const out = [];
    for (const l of ["easy", "medium", "hard"]) for (const m of ["find", "make"]) for (let i = 0; i < 60; i++) {
      level = l; mode = m;
      const r = makeDeck().map((q) => (m === "find" ? rankOf(q.target) : MAKES.findIndex((x) => x.k === q.make)));
      if (r.join() !== [...r].sort((a, b) => a - b).join()) out.push(`${l} ${m} ${r}`);
      if (m === "make" && new Set(r).size !== roundSize) out.push(`repeats ${r}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test("every outline is a real shape: the cells fill it, and each piece is the shape it is called", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  const bad = await page.evaluate(() => {
    const out = [], corners = { triangle: 3, square: 4, rectangle: 4, rhombus: 4, trapezoid: 4, pentagon: 5, hexagon: 6 };
    const area = (p) => p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
    const sides = (p) => p.map((a, i) => Math.hypot(a[0] - p[(i + 1) % p.length][0], a[1] - p[(i + 1) % p.length][1]));
    const even = (p) => Math.max(...sides(p)) - Math.min(...sides(p)) < 1.5;
    for (const m of MAKES) {
      const all = around(m, m.cells.map((_, i) => i)), sum = m.cells.reduce((t, c) => t + area(c), 0);
      if (m.cells.some((c) => area(c) <= 0) || Math.abs(area(all) - sum) > 2) out.push(`${m.k}: cells ${sum} outline ${area(all)}`);
      if (corners[m.k] && all.length !== corners[m.k]) out.push(`${m.k}: ${all.length} corners`);
      if (["square", "rhombus", "hexagon"].includes(m.k) && !even(all)) out.push(`${m.k}: sides ${sides(all)}`);
      if (all.some(([x, y]) => x < 2 || x > 198 || y < 2 || y > 198)) out.push(`${m.k}: off the board`);
      for (const [shape, ids] of coversOf(m)) {
        const p = around(m, ids);
        if (ids.length === m.cells.length) out.push(`${m.k}: one ${shape} fills it all`);
        if (corners[shape] && p.length !== corners[shape]) out.push(`${m.k}: ${shape} with ${p.length} corners`);
        if (["square", "rhombus"].includes(shape) && !even(p)) out.push(`${m.k}: ${shape} ${sides(p)}`);
      }
      // whatever is put down, one of the shapes always fits in what is left
      m.cells.forEach((_, i) => { if (!coversOf(m).some((c) => c[1].length === 1 && c[1][0] === i)) out.push(`${m.k}: place ${i} can get stuck`); });
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test("a hexagon: two trapezoids fill it, and the voice names them", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  await make(page, "hexagon");
  await expect(page.locator("#prompt")).toHaveText("Make a hexagon from smaller shapes!");
  await expect(page.locator("#tray .piece")).toHaveCount(3);
  await tapCell(page, 0); // nothing picked yet
  await expect(page.locator("#msg")).toHaveText("Pick a shape first!");
  await piece(page, "trapezoid").click();
  await tapCell(page, 0);
  expect(await placed(page)).toEqual(["trapezoid"]);
  const free = await page.evaluate(() => [0, 1, 2, 3, 4, 5].filter((i) => !cellTaken(states[0], i)));
  expect(free).toHaveLength(3);
  await clear(page);
  await tapCell(page, free.find((i) => !free.includes((i + 1) % 6) || !free.includes((i + 5) % 6)));
  await expect(page.locator("#prompt")).toHaveText("Two trapezoids make a hexagon!");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await said(page)).slice(1)).toEqual(["shape-trapezoid", "shape-trapezoid", "makes-hexagon"]);
});

test("another way works too: mixed pieces; a big one with no room asks for a different shape; a tap takes one off", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  await make(page, "hexagon", "circle");
  await piece(page, "triangle").click();
  for (const i of [0, 2, 4]) await tapCell(page, i);
  await piece(page, "rhombus").click();
  await clear(page);
  await tapCell(page, 1); // only one small place is free here
  await expect(page.locator("#msg")).toHaveText("Pick a different shape for here!");
  expect(await said(page)).toEqual(["other-shape"]);
  await tapCell(page, 2); // off again
  expect(await placed(page)).toEqual(["triangle", "triangle"]);
  await tapCell(page, 2);
  expect(await placed(page)).toEqual(["triangle", "triangle", "rhombus"]);
  await piece(page, "triangle").click();
  const free = await page.evaluate(() => [0, 1, 2, 3, 4, 5].filter((i) => !cellTaken(states[0], i)));
  for (const i of free) await tapCell(page, i);
  await expect(page.locator("#prompt")).toHaveText("Four triangles and a rhombus make a hexagon!");
  await page.locator("#next").click(); // one kind of piece: it is picked up already
  await tapCell(page, 0); await tapCell(page, 1);
  await expect(page.locator("#prompt")).toHaveText("Two semicircles make a circle!");
});

test("a double tap puts one piece down, once", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  await make(page, "square");
  const b = await page.locator('.place[data-part="0"]').boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  expect(await placed(page)).toEqual(["triangle"]);
});

test("dragging a piece onto the outline fills it too; dropped outside, it goes back", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse drag");
  await openApp(page, "shape-friends", { seed: 5 });
  await make(page, "pentagon");
  const b = await page.locator('.place[data-part="0"]').boundingBox(), h = await page.locator("#prompt").boundingBox();
  for (const [x, y, n] of [[h.x + 5, h.y + 5, 0], [b.x + b.width / 2, b.y + b.height / 2, 1]]) {
    const p = await piece(page, "square").boundingBox();
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 6 });
    await page.mouse.up();
    expect(await placed(page)).toHaveLength(n);
  }
});

test("keyboard and Help me: a glowing piece and place, Enter puts it there", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  await make(page, "rectangle");
  await page.locator("#hintBtn").click();
  await expect(piece(page, "square")).toHaveClass(/hint/);
  await expect(page.locator("#board polygon.slot.hint")).toHaveCount(1);
  await piece(page, "square").focus();
  await page.keyboard.press("Enter");
  for (const i of [0, 2]) {
    await settle(page);
    await page.locator(`.place[data-part="${i}"]`).focus();
    await page.keyboard.press("Enter");
  }
  await expect(page.locator("#prompt")).toHaveText("Two squares make a rectangle!");
  await expect(page.locator("#next")).toBeFocused();
});

test("a miss in Find says what was tapped, then asks again", async ({ page }) => {
  await openApp(page, "shape-friends", { seed: 5 });
  await page.evaluate(() => {
    stopAudio(); mode = "find";
    const o = (k) => OBJECTS.find((x) => x.k === k);
    deck = [{ type: "find", target: "triangle", obj: o("pizza"), choices: [o("pizza"), o("clock"), o("egg")] },
      { type: "name", target: "triangle", obj: o("pizza"), choices: ["triangle", "circle", "star"] }];
    states = deck.map(freshState); index = 0; renderQuestion(); window.__clips.length = 0;
  });
  await page.locator('.choice[data-value="clock"]').click();
  await expect.poll(() => said(page)).toEqual(["try-again", "obj-clock", "is-a", "shape-circle", "find-the", "shape-triangle"]);
  await page.locator("#next").click();
  await clear(page);
  await page.waitForTimeout(400);
  await page.locator('.choice[data-value="circle"]').click();
  await expect.poll(async () => (await said(page)).slice(-3)).toEqual(["try-again", "line-circle", "what-shape"]);
});

test("the new words exist in both voices", async () => {
  for (const c of ["other-shape", "same-place", "fill-hexagon", "makes-hexagon", "makes-circle"])
    for (const v of ["audio", "audio-m"]) expect(clipExists(`/apps/shape-friends/${v}/${c}.wav`), `${v}/${c}`).toBe(true);
});

for (const [w, h] of [[320, 568], [360, 640], [568, 320], [768, 1024]]) {
  test(`making shapes fits ${w}×${h}, every place big enough to tap`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, "shape-friends", { seed: 5 });
    const out = [];
    for (const k of ["hexagon", "rectangle", "triangle", "circle"]) for (const done of [false, true]) {
      await make(page, k);
      if (done) await page.evaluate(() => {
        const m = makeOf(deck[0].make);
        states[0].placed = m.cells.map((_, i) => ({ shape: coversOf(m).find((c) => c[1].length === 1 && c[1][0] === i)[0], cells: [i] }));
        states[0].solved = true; renderQuestion();
      });
      else if (k === "hexagon") { await piece(page, "rhombus").click(); await tapCell(page, 3); }
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sf-${w}-${k}${done ? "-done" : ""}.png` });
      out.push(...(await page.evaluate((tag) => {
        const bad = [], vis = (s) => [...document.querySelectorAll(s)].map((e) => [e.id || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width);
        const seen = vis("#board, #tray .piece, #prompt, #msg, .buttons .btn, .arrow");
        for (const [n, r] of seen) if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) bad.push(`${n} off screen`);
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        seen.forEach(([n, a], i) => seen.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) bad.push(`${n} × ${m}`); }));
        const p = vis(".place").map(([, r]) => r);
        if (p.some((r) => r.width < 43.9)) bad.push("place too small");
        p.forEach((a, i) => p.slice(i + 1).forEach((b) => { const d = Math.hypot(a.left - b.left, a.top - b.top); if (d < 38) bad.push(`places ${Math.round(d)} px apart`); }));
        return bad.map((x) => `${tag}: ${x}`);
      }, `${k}${done ? " done" : ""}`)));
    }
    expect([...new Set(out)]).toEqual([]);
  });
}
