// Content-table integrity and puzzle generation for Bunny Hops.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { TABLES, allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "bunny-hops");
  C = await page.evaluate((names) => Object.fromEntries([...names, "LEVELS", "CLIPS_RECORDED"].map((n) => [n, eval(n)])), TABLES);
});

const allClips = () => sharedAllClips(C);

test("four directions, each a one-step move with a spoken word", () => {
  expect(Object.keys(C.DIRS).sort()).toEqual(["down", "left", "right", "up"]);
  for (const [k, d] of Object.entries(C.DIRS)) {
    expect(Math.abs(d.dx) + Math.abs(d.dy), k).toBe(1);
    expect(d.say, k).toBe(k);
  }
});

test("levels: Easy is a small board with short paths and no trees; Medium is bigger, with trees; Hard is no bigger", () => {
  expect(Object.keys(C.LEVELS).sort()).toEqual(["easy", "hard", "medium"]);
  const { easy: little, medium: big, hard } = C.LEVELS;
  expect([hard.size, hard.steps, hard.maxCards]).toEqual([big.size, big.steps, big.maxCards]);
  expect(little.trees).toEqual([0, 0]);
  expect(little.steps[0]).toBeGreaterThanOrEqual(2);
  expect(little.steps[1]).toBeLessThanOrEqual(3);
  expect(big.size).toBeGreaterThan(little.size);
  expect(big.trees[0]).toBeGreaterThan(0);
  for (const l of [little, big]) {
    expect(l.size).toBeLessThanOrEqual(5); // fits a 320 px phone
    expect(l.steps[0]).toBeLessThanOrEqual(l.steps[1]);
    expect(l.maxCards).toBeGreaterThan(l.steps[1]);
  }
});

test("five praise lines, one per p-<i> clip", () => {
  expect(C.PRAISE.length).toBe(5);
});

test("child-facing words never say wrong, no or fail", () => {
  for (const t of [...C.PRAISE, ...Object.values(C.PHRASES)]) expect(t).not.toMatch(/\b(wrong|no|fail\w*|lost)\b/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  expect(await page.evaluate(() => [clipText("dir-up"), clipText("p-0"), clipText("go")])).toEqual(["up", C_P0(), "Go!"]);
  function C_P0() { return C.PRAISE[0]; }
});

test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("bunny-hops", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

// Every generated puzzle must be fair: the path is a shortest one that really reaches the carrot, and in
// Fix it exactly one card is mixed up and exactly one arrow fixes it.
test("generated puzzles are always solvable and fair, for every mode and level", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    const key = (p) => p.join(",");
    const bfs = (q) => {
      const seen = new Map([[key(q.start), 0]]), todo = [q.start];
      while (todo.length) {
        const [x, y] = todo.shift();
        for (const d of Object.values(DIRS)) {
          const n = [x + d.dx, y + d.dy];
          if (n[0] < 0 || n[1] < 0 || n[0] >= q.size || n[1] >= q.size) continue;
          if (q.trees.some((t) => key(t) === key(n)) || seen.has(key(n))) continue;
          seen.set(key(n), seen.get(key([x, y])) + 1);
          todo.push(n);
        }
      }
      return seen.get(key(q.goal));
    };
    for (const m of ["hop", "fix", "both"]) {
      for (const lv of ["easy", "medium"]) {
        mode = m; level = lv;
        const L = LEVELS[lv], seen = new Set();
        for (let i = 0; i < 300; i++) {
          const q = makeQuestion();
          const tag = `${m}/${lv} ${q.type}`;
          seen.add(q.type);
          if (m !== "both" && q.type !== m) out.push(`${tag}: wrong type`);
          if (q.size !== L.size) out.push(`${tag}: size ${q.size}`);
          if (q.trees.length < L.trees[0] || q.trees.length > L.trees[1]) out.push(`${tag}: ${q.trees.length} trees`);
          if (key(q.start) === key(q.goal)) out.push(`${tag}: start is the goal`);
          if (q.trees.some((t) => key(t) === key(q.start) || key(t) === key(q.goal))) out.push(`${tag}: tree on start/goal`);
          if (q.path.length < L.steps[0] || q.path.length > L.steps[1]) out.push(`${tag}: ${q.path.length} steps`);
          if (!simulate(q, q.path).ok) out.push(`${tag}: path misses`);
          if (bfs(q) !== q.path.length) out.push(`${tag}: path not shortest`);
          if (q.type === "fix") {
            if (q.prog.length !== q.path.length) out.push(`${tag}: program length`);
            const diff = q.prog.map((d, j) => (d !== q.path[j] ? j : -1)).filter((j) => j >= 0);
            if (diff.length !== 1 || diff[0] !== q.mixAt) out.push(`${tag}: not exactly one mixed-up card`);
            if (simulate(q, q.prog).ok) out.push(`${tag}: mixed-up program still works`);
            const fixes = [];
            q.prog.forEach((_, j) => Object.keys(DIRS).forEach((d) => {
              if (d === q.prog[j]) return;
              const p = q.prog.slice(); p[j] = d;
              if (simulate(q, p).ok) fixes.push(`${j}:${d}`);
            }));
            if (fixes.join() !== `${q.mixAt}:${q.path[q.mixAt]}`) out.push(`${tag}: fixes ${fixes.join()}`);
          }
        }
        if (m === "both" && seen.size !== 2) out.push(`both/${lv}: only ${[...seen]}`);
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("simulate: moves one cell per card, stops with a bump at an edge or a tree", async ({ page }) => {
  const r = await page.evaluate(() => {
    const q = { size: 4, start: [0, 3], goal: [2, 2], trees: [[1, 2]] };
    return [simulate(q, ["right", "right", "up"]), simulate(q, ["up", "right"]), simulate(q, ["left"]), simulate(q, ["right"]), simulate(q, [])];
  });
  expect(r[0]).toMatchObject({ ok: true, bump: -1, end: [2, 2], cells: [[1, 3], [2, 3], [2, 2]] });
  expect(r[1]).toMatchObject({ ok: false, bump: 1, end: [0, 2] });
  expect(r[2]).toMatchObject({ ok: false, bump: 0, end: [0, 3] });
  expect(r[3]).toMatchObject({ ok: false, bump: -1, end: [1, 3] });
  expect(r[4]).toMatchObject({ ok: false });
});
