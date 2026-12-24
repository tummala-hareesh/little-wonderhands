// The moving parts: the swipe tiles on the first page, the build timer on a project page. Nothing is saved or sent.
function startPage(root, first) {
  const $ = (s) => root.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)");
  const rail = $(".rail"), tick = $("#tick");

  if (rail) {
    const tiles = [...rail.children], picks = [...$(".jump").children];
    let now = -1, waiting = false;
    const go = (i, quick) => {
      const t = tiles[(i + tiles.length) % tiles.length];
      rail.scrollTo({ left: t.offsetLeft - (rail.clientWidth - t.clientWidth) / 2, behavior: quick || still.matches ? "instant" : "smooth" });
    };
    const paint = () => {
      waiting = false;
      const mid = rail.scrollLeft + rail.clientWidth / 2;
      const off = tiles.map((t) => (t.offsetLeft + t.clientWidth / 2 - mid) / t.clientWidth);
      const best = off.reduce((b, d, i) => (Math.abs(d) < Math.abs(off[b]) ? i : b), 0);
      tiles.forEach((t, i) => {
        const r = Math.max(-1, Math.min(1, off[i]));
        t.style.setProperty("--r", r); t.style.setProperty("--d", Math.abs(r)); t.classList.toggle("on", i === best);
      });
      if (best === now) return;
      now = best;
      picks.forEach((b, i) => b.setAttribute("aria-current", String(i === now)));
      $(".count").textContent = `Game ${now + 1} of ${tiles.length}`;
      const j = $(".jump");
      j.scrollTo({ left: picks[now].offsetLeft - j.clientWidth / 2 + 25, behavior: "instant" });
    };
    const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(paint); } };
    rail.addEventListener("scroll", soon, { passive: true });
    addEventListener("resize", soon);
    rail.addEventListener("keydown", (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (by) { e.preventDefault(); go(now + by); }
    });
    $("#prev").onclick = () => go(now - 1);
    $("#next").onclick = () => go(now + 1);
    picks.forEach((b, i) => { b.onclick = () => go(i); });
    go(Math.max(0, tiles.findIndex((t) => t.id === first)), true);
    paint();
  }

  if (tick) {
    const out = $("#time"), tell = $("#tell"), all = Number(tick.dataset.minutes) * 60;
    let left = all, end = 0, clock = null;
    const show = () => { out.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; };
    const stop = (button, words) => { clearInterval(clock); clock = null; tick.textContent = button; tell.textContent = words; };
    tick.onclick = () => {
      if (clock) return stop("Carry on", "Paused. Take your time.");
      if (left <= 0) left = all;
      end = Date.now() + left * 1000;
      tick.textContent = "Pause"; tell.textContent = "Off you go!"; show();
      clock = setInterval(() => {
        if (!tick.isConnected) return clearInterval(clock);
        left = Math.max(0, Math.round((end - Date.now()) / 1000)); show();
        if (!left) stop("Start again", "That's the time! Still having fun? Keep building.");
      }, 250);
    };
  }
}
