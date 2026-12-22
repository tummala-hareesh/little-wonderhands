// WCAG AA contrast of every visible bit of text (the same maths as tests/design/design.spec.js, which checks the other
// pages as they open; here it also runs on opened cards, chosen filters and printable sheets). Evening mode is a CSS
// filter on the page, so colours go through the same filter first.
module.exports = (page) => page.evaluate(() => {
  const f = document.documentElement.hasAttribute("data-evening") ? getComputedStyle(document.documentElement).filter : "none";
  const num = (k, d) => { const m = f.match(new RegExp(`${k}\\(([\\d.]+)\\)`)); return m ? parseFloat(m[1]) : d; };
  const br = num("brightness", 1), k = 1 - num("sepia", 0), a = num("saturate", 1);
  const mul = (m, c) => m.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]);
  const filt = (c) => mul([[0.213 + 0.787 * a, 0.715 - 0.715 * a, 0.072 - 0.072 * a], [0.213 - 0.213 * a, 0.715 + 0.285 * a, 0.072 - 0.072 * a],
    [0.213 - 0.213 * a, 0.715 - 0.715 * a, 0.072 + 0.928 * a]],
  mul([[0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k], [0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k],
    [0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]], c.map((v) => v * br))).map((v) => Math.max(0, Math.min(255, v)));
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const v = rgb(getComputedStyle(e).backgroundColor);
      if (v.length && (v.length < 4 || v[3] > 0.5)) return v.slice(0, 3);
    }
    return [255, 255, 255];
  };
  const out = new Set();
  for (const el of document.querySelectorAll("body *")) {
    const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
    if (!t || !el.getClientRects().length || /^\p{Extended_Pictographic}/u.test(t)) continue;
    const cs = getComputedStyle(el), size = parseFloat(cs.fontSize);
    const [hi, lo] = [lum(filt(rgb(cs.color).slice(0, 3))), lum(filt(bgOf(el)))].sort((x, y) => y - x), ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < (size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5)) out.add(`${t.slice(0, 24)} ${ratio.toFixed(2)}`);
  }
  return [...out];
});
