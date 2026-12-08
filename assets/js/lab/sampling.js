/* 02 — Temperature, top-k and top-p, computed exactly as a decoder does it. */
(() => {
  // Next-token logits for three prompts (illustrative values shaped like a real model's output)
  const PROMPTS = [
    { name: "Learning", text: "The best way to learn AI is to", toks: [[" build", 4.2], [" start", 3.7], [" practice", 3.3], [" understand", 2.9], [" read", 2.6], [" experiment", 2.3], [" teach", 1.6], [" watch", 1.3], [" forge", 0.4], [" dance", -0.6]] },
    { name: "Factual", text: "The capital of India is", toks: [[" New Delhi", 7.4], [" Delhi", 5.9], [" a", 2.2], [" located", 1.7], [" the", 1.5], [" home", 1.1], [" Mumbai", 0.9], [" known", 0.7], [" one", 0.3], [" Kolkata", -0.2]] },
    { name: "Creative", text: "At midnight, the robot opened the door and", toks: [[" stepped", 3.1], [" saw", 2.9], [" whispered", 2.6], [" froze", 2.5], [" smiled", 2.3], [" listened", 2.2], [" ran", 2.0], [" began", 1.9], [" sang", 1.4], [" exploded", 0.6]] },
  ];
  const PRESETS = { greedy: { t: 0.1, k: 1, p: 1 }, balanced: { t: 0.7, k: 10, p: 0.9 }, creative: { t: 1.3, k: 10, p: 1 } };

  NALab.register("sampling", (root) => {
    const $ = (s) => root.querySelector(s);
    const st = { t: 1, k: 10, p: 1, i: 0 };
    const rand = NALab.rng(42);
    const promptsEl = $("[data-prompts]"), promptEl = $("[data-prompt]"), barsEl = $("[data-bars]"), samplesEl = $("[data-samples]");

    PROMPTS.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = p.name; b.setAttribute("aria-pressed", String(i === 0));
      b.onclick = () => { st.i = i; promptsEl.querySelectorAll(".chip").forEach((c, j) => c.setAttribute("aria-pressed", String(j === i))); build(); };
      promptsEl.appendChild(b);
    });

    function dist() {
      const toks = PROMPTS[st.i].toks;
      const z = toks.map(([, l]) => l / st.t), m = Math.max(...z);
      const e = z.map((x) => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0);
      const raw = e.map((x) => x / s);
      const order = raw.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]);
      const keep = new Set(); let cum = 0;
      for (let r = 0; r < order.length; r++) {
        if (r >= st.k) break;
        keep.add(order[r][1]); cum += order[r][0];
        if (cum >= st.p - 1e-9) break;
      }
      const ks = [...keep].reduce((a, i) => a + raw[i], 0);
      const fin = raw.map((p, i) => (keep.has(i) ? p / ks : 0));
      return { toks, raw, fin, keep };
    }

    function build() {
      const toks = PROMPTS[st.i].toks;
      barsEl.innerHTML = toks.map(([t]) => `<div class="bar"><span class="t">${NALab.esc(t.trim())}</span><span class="strack"><span class="sfill"></span></span><span class="p"></span></div>`).join("");
      samplesEl.innerHTML = ""; $('[data-kpi="u"]').textContent = "–";
      render();
    }

    function render(picked = -1) {
      const d = dist();
      promptEl.innerHTML = `${NALab.esc(PROMPTS[st.i].text)}<span class="tok">${picked >= 0 ? NALab.esc(d.toks[picked][0]) : " ___"}</span>`;
      [...barsEl.children].forEach((row, i) => {
        row.classList.toggle("cut", !d.keep.has(i));
        row.classList.toggle("picked", i === picked);
        row.querySelector(".sfill").style.width = (100 * (d.keep.has(i) ? d.fin[i] : d.raw[i])).toFixed(1) + "%";
        row.querySelector(".p").textContent = d.keep.has(i) ? (100 * d.fin[i]).toFixed(1) + "%" : "0%";
      });
      const H = -d.fin.reduce((a, p) => a + (p > 0 ? p * Math.log2(p) : 0), 0);
      $('[data-kpi="h"]').textContent = H.toFixed(2) + " bits";
      $('[data-kpi="n"]').textContent = String(d.keep.size);
      return d;
    }

    function draw1(d) {
      let r = rand(), acc = 0;
      for (let i = 0; i < d.fin.length; i++) { acc += d.fin[i]; if (r <= acc && d.fin[i] > 0) return i; }
      return d.fin.findIndex((p) => p > 0);
    }

    let running = false;
    $("[data-sample]").onclick = async () => {
      if (running) return; running = true;
      NALab.track("sampling_draw", { t: st.t, k: st.k, p: st.p });
      samplesEl.innerHTML = "";
      const d = dist(), seen = new Set();
      for (let n = 0; n < 30; n++) {
        const i = draw1(d); seen.add(i);
        const s = document.createElement("span"); s.textContent = d.toks[i][0].trim(); samplesEl.appendChild(s);
        render(i);
        $('[data-kpi="u"]').textContent = String(seen.size);
        if (!NALab.reduce) await NALab.sleep(55);
      }
      running = false;
    };

    root.querySelectorAll("input[data-k]").forEach((inp) => {
      inp.addEventListener("input", () => {
        st[inp.dataset.k] = parseFloat(inp.value);
        $(`[data-out="${inp.dataset.k}"]`).textContent = inp.dataset.k === "p" ? st.p.toFixed(2) : inp.dataset.k === "t" ? st.t.toFixed(2) : String(st.k);
        render();
      });
    });
    root.querySelectorAll("[data-preset]").forEach((b) => (b.onclick = () => {
      const pr = PRESETS[b.dataset.preset];
      Object.entries(pr).forEach(([k, v]) => { const inp = root.querySelector(`input[data-k="${k}"]`); inp.value = v; inp.dispatchEvent(new Event("input")); });
    }));

    build();
  });
})();
