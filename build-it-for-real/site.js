// The moving parts: search and filters on the first page, the build timer on a project page. Nothing is saved or sent.
function startPage(root, first) {
  const $ = (s) => root.querySelector(s), q = $("#q"), tick = $("#tick");

  if (q) {   // search, topic and age: like Do it together, and just as private
    const cards = [...root.querySelectorAll(".game")], chips = [...root.querySelectorAll("#filters .chip")], on = { topic: "", age: "" };
    const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "");
    const words = new Map(cards.map((c) => [c, plain(c.dataset.words)]));
    const plural = (n) => `${n} game${n === 1 ? "" : "s"}`;
    const fits = (c, s) => plain(q.value).split(/\s+/).every((w) => words.get(c).includes(w)) &&
      ["topic", "age"].every((k) => !s[k] || c.dataset[k].split(" ").includes(s[k]));
    const show = () => {
      const n = cards.filter((c) => !(c.hidden = !fits(c, on))).length, any = Boolean(q.value.trim() || on.topic || on.age);
      chips.forEach((b) => {   // the number is how many games you'd see with this one on
        const { group, id } = b.dataset, many = cards.filter((c) => fits(c, { ...on, [group]: id })).length;
        b.setAttribute("aria-pressed", String(on[group] === id));
        b.querySelector("i").textContent = many;
        b.setAttribute("aria-label", `${group === "age" ? "Age " : ""}${b.firstChild.textContent.trim()}, ${plural(many)}`);
      });
      $("#count").textContent = n ? (any ? plural(n) : `All ${n} games`) : "Nothing fits all of that yet. Try taking one filter off.";
      $("#clear").hidden = !any;
    };
    chips.forEach((b) => { b.onclick = () => { const { group, id } = b.dataset; on[group] = on[group] === id ? "" : id; show(); }; });
    q.oninput = show;
    $("#clear").onclick = () => { q.value = on.topic = on.age = ""; show(); q.focus(); };
    show();
    const from = cards.find((c) => c.id === first);
    if (from) from.scrollIntoView();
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
