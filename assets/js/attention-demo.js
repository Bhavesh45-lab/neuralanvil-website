/* Interactive attention demo for the "Attention from scratch" lesson.
   Every number on screen is computed here with softmax(q·k / √d_k), then used to mix the values.
   The query, key and value vectors are small and hand-picked for teaching; a real model learns them.
   Usage: <div class="attn" data-attention-demo></div> */
(() => {
  const root = document.querySelector("[data-attention-demo]");
  if (!root) return;

  // q and k slots: [money, water, person, thing].  v slots: [money, water].
  const W = {
    The:      { q: [0, 0, 0, 2],     k: [0, 0, 0, 0],   v: [0, 0] },
    bank:     { q: [2, 2, 0, 0],     k: [1, 1, 0, 2],   v: [1, 1] },
    raised:   { q: [1, 0, 0, 3],     k: [1, 0, 0, 0],   v: [1, 0] },
    its:      { q: [0, 0, 0, 4],     k: [0, 0, 0, 0],   v: [0, 0] },
    interest: { q: [2, 0, 0, 0],     k: [3, 0, 0, 0],   v: [3, 0] },
    rates:    { q: [2, 0, 0, 0],     k: [2.5, 0, 0, 0], v: [3, 0] },
    so:       { q: [.5, .5, .5, .5], k: [0, 0, 0, 0],   v: [0, 0] },
    Priya:    { q: [0, 0, 2, 0],     k: [0, 0, 2.5, 0], v: [0, 0] },
    moved:    { q: [0, 0, 2, 2],     k: [0, 0, 0, 0],   v: [0, 0] },
    her:      { q: [0, 0, 4, 0],     k: [0, 0, .5, 0],  v: [0, 0] },
    savings:  { q: [2, 0, 1, 0],     k: [3, 0, 0, 1],   v: [3, 0] },
    flooded:  { q: [0, 2, 0, 2],     k: [0, 2.5, 0, 0], v: [0, 3] },
    as:       { q: [.5, .5, .5, .5], k: [0, 0, 0, 0],   v: [0, 0] },
    river:    { q: [0, 2, 0, 0],     k: [0, 3, 0, 0],   v: [0, 3] },
    water:    { q: [0, 2, 0, 0],     k: [0, 3, 0, 0],   v: [0, 3] },
    rose:     { q: [0, 3, 0, 0],     k: [0, 1.5, 0, 0], v: [0, 1] },
    tent:     { q: [0, 0, 2, 1],     k: [0, 0, 0, 1],   v: [0, 0] },
  };
  const SENTENCES = [
    { name: "Money sentence", words: "The bank raised its interest rates so Priya moved her savings".split(" ") },
    { name: "River sentence", words: "The bank flooded as river water rose so Priya moved her tent".split(" ") },
  ];
  const ROOT_DK = Math.sqrt(4);
  const STEPS = ["Dot product", "Scale", "Softmax", "Mix"];
  const state = { s: 0, i: 1, step: 2, mask: false };

  const dot = (a, b) => a.reduce((t, x, n) => t + x * b[n], 0);
  const num = (x) => String(+x.toFixed(2));
  const pct = (x) => (x > 0 && x < .01 ? "<1%" : Math.round(x * 100) + "%");

  function attend() {
    const words = SENTENCES[state.s].words;
    const q = W[words[state.i]].q;
    const rows = words.map((word, j) => {
      const hidden = state.mask && j > state.i;
      const score = dot(q, W[word].k);
      return { word, j, hidden, score, scaled: score / ROOT_DK };
    });
    const sum = rows.reduce((t, r) => t + (r.hidden ? 0 : Math.exp(r.scaled)), 0);
    rows.forEach((r) => { r.w = r.hidden ? 0 : Math.exp(r.scaled) / sum; });
    const out = [0, 1].map((d) => rows.reduce((t, r) => t + r.w * W[r.word].v[d], 0));
    return { rows, out, sum, q };
  }

  root.innerHTML = `
    <div class="attn-bar">
      <div class="attn-seg" role="group" aria-label="Choose a sentence">${SENTENCES.map((s, n) => `<button type="button" data-s="${n}">${s.name}</button>`).join("")}</div>
      <label class="attn-mask"><input type="checkbox"> Causal mask <span>(hide later words)</span></label>
    </div>
    <p class="attn-hint">Click any word to see which words it attends to.</p>
    <div class="attn-stage"><svg aria-hidden="true"></svg><div class="attn-words"></div></div>
    <div class="attn-out">
      <p class="attn-read" aria-live="polite"></p>
      <div class="attn-meter"><span>Money</span><i><b data-m="0"></b></i><em data-n="0"></em></div>
      <div class="attn-meter"><span>River</span><i><b data-m="1"></b></i><em data-n="1"></em></div>
    </div>
    <div class="attn-steps" role="group" aria-label="Choose a step of the calculation">${STEPS.map((s, n) => `<button type="button" data-step="${n}"><small>${n + 1}</small>${s}</button>`).join("")}</div>
    <p class="attn-explain" aria-live="polite"></p>
    <div class="attn-scroll" tabindex="0" role="region" aria-label="Calculation table"><table>
      <thead><tr><th scope="col">Word</th><th scope="col" data-c="0">q · k</th><th scope="col" data-c="1">÷ √d<sub>k</sub></th><th scope="col" data-c="2">Weight</th><th scope="col" data-c="3">Value [money, river]</th></tr></thead>
      <tbody></tbody></table></div>
    <p class="attn-note">The arithmetic is real, but these small vectors are hand-picked for teaching. A trained model learns its own, with far more dimensions, and its slots rarely have names like “money”.</p>`;

  const $ = (s) => root.querySelector(s);
  const stage = $(".attn-stage"), svg = $("svg"), wordsEl = $(".attn-words");
  // Set here as well as in style.css: if the SVG were in normal flow (say, with an old cached stylesheet),
  // each redraw would make the stage taller and trigger another redraw, forever.
  stage.style.position = "relative";
  svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";

  function buildWords() {
    wordsEl.innerHTML = SENTENCES[state.s].words.map((w, j) => `<button type="button" data-i="${j}"><span>${w}</span><small></small></button>`).join("");
  }

  function drawLines(rows) {
    const box = stage.getBoundingClientRect();
    const btns = [...wordsEl.children].map((b) => {
      const r = b.getBoundingClientRect();
      return { x: r.left - box.left + r.width / 2, y: r.top - box.top };
    });
    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const a = btns[state.i];
    // draw arcs only to words on the same line; when the sentence wraps (phones), arcs to other
    // lines would cut through the text, and those words already show their weight as shading and %.
    svg.innerHTML = rows.filter((r) => r.j !== state.i && r.w >= .02 && Math.abs(btns[r.j].y - a.y) < 6).map((r) => {
      const b = btns[r.j];
      const lift = Math.min(64, 18 + Math.abs(a.x - b.x) * .16);
      const top = Math.max(4, Math.min(a.y, b.y) - lift);
      return `<path d="M${a.x} ${a.y} C${a.x} ${top} ${b.x} ${top} ${b.x} ${b.y}" stroke-width="${(1 + r.w * 9).toFixed(1)}" opacity="${Math.min(1, .3 + r.w * 1.6).toFixed(2)}"/>`;
    }).join("");
  }

  function reading(word, out) {
    const [m, r] = out;
    if (state.mask && word === "bank") return `With the mask on, <b>bank</b> can't see the words after it. Nothing has settled its meaning yet, so money and river are tied.`;
    if (word === "bank") return m > r
      ? `<b>bank</b> now leans towards <b>money</b>: it has absorbed meaning from the finance words.`
      : `<b>bank</b> now leans towards <b>river</b>. Its own vectors are the same in both sentences; only its neighbours changed.`;
    return `After attention, <b>${word}</b> carries this mix of the two meanings from the words it looked at.`;
  }

  function explain(d, top) {
    const me = SENTENCES[state.s].words[state.i];
    const k = W[top.word].k;
    return [
      `Compare the query of <b>${me}</b> with the key of every word. For <b>${top.word}</b>: [${d.q.join(", ")}] · [${k.join(", ")}] = <b>${num(top.score)}</b>.`,
      `Divide each score by √d<sub>k</sub>. These vectors have 4 numbers, so √4 = 2. For <b>${top.word}</b>: ${num(top.scaled * ROOT_DK)} ÷ 2 = <b>${num(top.scaled)}</b>.`,
      `Softmax turns the scores into weights that sum to 1. For <b>${top.word}</b>: e<sup>${num(top.scaled)}</sup> ÷ ${num(d.sum)} = <b>${pct(top.w)}</b>.`,
      `Multiply each word's value by its weight and add them up. The new vector for <b>${me}</b> is <b>[${d.out.map((x) => x.toFixed(2)).join(", ")}]</b>.`,
    ][state.step];
  }

  function render() {
    const d = attend();
    const me = SENTENCES[state.s].words[state.i];
    const others = d.rows.filter((r) => !r.hidden && r.j !== state.i);
    const top = (others.length ? others : [d.rows[state.i]]).reduce((a, b) => (b.w > a.w ? b : a));

    root.querySelectorAll("[data-s]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.s === state.s)));
    root.querySelectorAll("[data-step]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.step === state.step)));
    [...wordsEl.children].forEach((b, j) => {
      const r = d.rows[j];
      b.setAttribute("aria-pressed", String(j === state.i));
      b.classList.toggle("is-hidden", r.hidden);
      b.style.setProperty("--w", r.w.toFixed(3));
      b.querySelector("small").textContent = r.hidden ? "masked" : pct(r.w);
    });
    $(".attn-read").innerHTML = reading(me, d.out);
    d.out.forEach((x, n) => {
      $(`[data-m="${n}"]`).style.width = (x / 3) * 100 + "%";
      $(`[data-n="${n}"]`).textContent = x.toFixed(2);
    });
    $(".attn-explain").innerHTML = explain(d, top);
    $("tbody").innerHTML = d.rows.map((r) => `<tr class="${r.hidden ? "is-hidden" : ""}${r === top ? " is-top" : ""}"><th scope="row">${r.word}</th>
      <td data-c="0">${num(r.score)}</td><td data-c="1">${r.hidden ? "−∞" : num(r.scaled)}</td><td data-c="2">${pct(r.w)}</td><td data-c="3">[${W[r.word].v.join(", ")}]</td></tr>`).join("");
    root.querySelectorAll("[data-c]").forEach((c) => c.classList.toggle("is-on", +c.dataset.c === state.step));
    drawLines(d.rows);
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.s) { state.s = +b.dataset.s; state.i = 1; buildWords(); }
    else if (b.dataset.step) state.step = +b.dataset.step;
    else if (b.dataset.i) state.i = +b.dataset.i;
    render();
  });
  $("input").addEventListener("change", (e) => { state.mask = e.target.checked; render(); });

  buildWords();
  render();
  new ResizeObserver(() => drawLines(attend().rows)).observe(stage);
  if (document.fonts) document.fonts.ready.then(() => drawLines(attend().rows));
})();
