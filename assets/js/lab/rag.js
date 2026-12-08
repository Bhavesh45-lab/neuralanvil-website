/* 01 — Retrieval-augmented answers over a sample handbook.
   Semantic mode: all-MiniLM-L6-v2 via transformers.js, running in the browser.
   Until the model is ready (or if it can't load) the same pipeline runs on BM25. */
(() => {
  const CORPUS = [
    { t: "Annual leave", x: "Full-time employees receive 24 days of paid annual leave per calendar year, plus 10 public holidays. Up to 8 unused days can be carried over to the next year. Leave requests should be raised in the HR portal at least two weeks in advance." },
    { t: "Sick leave", x: "Employees get 12 days of paid sick leave each year. A medical certificate is required for absences longer than two consecutive days. Sick leave does not carry over." },
    { t: "Parental leave", x: "Birthing parents receive 26 weeks of paid parental leave and other parents receive 6 weeks. Parental leave can be taken at any time in the first year after a birth or adoption." },
    { t: "Refunds", x: "Monthly plans can be cancelled at any time and the current month is not refunded. Annual plans are refunded in full within 30 days of purchase. After 30 days, unused months on an annual plan are refunded pro rata, minus a 10% processing fee." },
    { t: "Uptime SLA", x: "Northwind guarantees 99.95% monthly uptime for production workloads on Business and Enterprise plans. If we miss the target, customers receive service credits of 10% of the monthly fee for every 0.1% below the guarantee, up to 50%." },
    { t: "Security incidents", x: "If you suspect a security incident, such as a compromised or hacked laptop, a phishing email or a leaked password, disconnect the device from the network immediately. Report it to security@northwind.example or the 24/7 security hotline. Do not try to investigate it yourself." },
    { t: "Data residency", x: "Data for customers in India is stored in our Mumbai and Hyderabad regions and never leaves the country unless the customer explicitly enables cross-region backup. All data is encrypted at rest with AES-256 and in transit with TLS 1.3." },
    { t: "Remote work", x: "Employees may work remotely up to three days a week with their manager's approval. Everyone on a hybrid or remote arrangement receives a monthly internet allowance of ₹1,500." },
    { t: "Travel & expenses", x: "Business travel must be booked through the travel portal. Hotel stays are reimbursed up to ₹7,000 per night in metro cities and ₹4,500 elsewhere. Receipts must be submitted within 30 days of returning." },
    { t: "Laptops & equipment", x: "New joiners receive a laptop on their first day, and laptops are refreshed every three years. Lost or stolen devices must be reported to IT within 24 hours so they can be remotely wiped." },
    { t: "Support hours", x: "Standard customer support is available Monday to Friday, 9am to 7pm IST. Enterprise customers get round-the-clock support with a 15-minute response time for priority-one incidents." },
    { t: "Plans & pricing", x: "Northwind offers three plans: Starter at ₹2,000 per month, Business at ₹9,500 per month, and Enterprise with custom pricing. Paying annually saves 20% on Starter and Business." },
    { t: "Learning budget", x: "Every employee has an annual learning budget of ₹40,000 for courses, books and conferences. Unused learning budget does not roll over to the next year." },
    { t: "Gifts & conduct", x: "Employees may not accept gifts from vendors worth more than ₹2,500. Any gift above that value must be declined or declared to the compliance team." },
  ];
  const STOP = new Set("a an the is are was were be been of to in on for at by with and or but if then than so do does did i my me we our you your it its this that these those what which who how when where why can could should would will shall may might get got have has had any not no there their them they he she his her as from about into up out over under per much many more most some such".split(" "));
  const MODEL = "Xenova/all-MiniLM-L6-v2";
  const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3";

  NALab.register("rag", (root) => {
    const $ = (s) => root.querySelector(s);
    const form = $("[data-form]"), input = $("#rag-q"), status = $("[data-status]");
    const hitsEl = $(".rag-hits"), ansBox = $(".rag-answer"), ansEl = $("[data-answer]");
    const canvas = $(".rag-map canvas");
    const steps = Object.fromEntries([...root.querySelectorAll("[data-step]")].map((d) => [d.dataset.step, d]));

    // ---- text prep
    const splitSents = (s) => s.split(/(?<=[.!?])\s+(?=[A-Z])/).map((x) => x.trim()).filter(Boolean);
    const stem = (w) => w.replace(/(ing|ed|es|s)$/,"").replace(/ies$/, "y");
    const toks = (s) => (s.toLowerCase().replace(/['’]s\b/g, "").match(/[a-z0-9₹%.]+/g) || []).map((w) => w.replace(/\.$/, "")).filter((w) => w.length > 1 && !STOP.has(w)).map(stem).filter((w) => w.length > 1);
    const chunks = CORPUS.map((c, i) => ({ ...c, i, sents: splitSents(c.x), tk: toks(c.t + " " + c.x) }));
    const allSents = chunks.flatMap((c) => c.sents.map((s, j) => ({ c: c.i, j, s, tk: toks(s) })));

    // ---- BM25 (fallback + instant first run)
    const N = chunks.length, avgdl = chunks.reduce((a, c) => a + c.tk.length, 0) / N;
    const df = new Map();
    chunks.forEach((c) => new Set(c.tk).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
    const idf = (w) => Math.log(1 + (N - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5));
    function bm25(qt, tk, dl = tk.length) {
      let s = 0;
      const tf = new Map(); tk.forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
      new Set(qt).forEach((w) => { const f = tf.get(w) || 0; if (f) s += idf(w) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * dl / avgdl)); });
      return s;
    }
    // TF-IDF vectors give the keyword-mode map a real geometry too
    const vocab = [...df.keys()];
    const tfidf = (tk) => { const v = vocab.map((w) => tk.filter((x) => x === w).length * idf(w)); return norm(v); };

    // ---- vector maths
    function norm(v) { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); }
    const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
    function pca2(vecs) {
      const d = vecs[0].length, mean = new Array(d).fill(0);
      vecs.forEach((v) => v.forEach((x, i) => (mean[i] += x / vecs.length)));
      const X = vecs.map((v) => v.map((x, i) => x - mean[i]));
      const comps = [];
      for (let k = 0; k < 2; k++) {
        let w = norm(Array.from({ length: d }, (_, i) => Math.sin(i * 12.9898 + k * 78.233)));
        for (let it = 0; it < 60; it++) {
          const nw = new Array(d).fill(0);
          X.forEach((x) => { const p = dot(x, w); x.forEach((xi, i) => (nw[i] += p * xi)); });
          comps.forEach((c) => { const p = dot(nw, c); nw.forEach((_, i) => (nw[i] -= p * c[i])); });
          w = norm(nw);
        }
        comps.push(w);
      }
      const proj = (v) => { const x = v.map((xi, i) => xi - mean[i]); return [dot(x, comps[0]), dot(x, comps[1])]; };
      return { proj, pts: vecs.map(proj) };
    }

    // ---- state
    let mode = "keyword", embed = null, chunkVec = chunks.map((c) => tfidf(c.tk)), sentVec = null;
    let space = pca2(chunkVec), lastQ = "", busy = false, queued = null, anim = null;

    // ---- map rendering
    let view = { hits: [], q: null, t: 1 };
    function bounds() {
      const xs = space.pts.map((p) => p[0]), ys = space.pts.map((p) => p[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    }
    function draw() {
      const { ctx, w, h } = NALab.fit(canvas);
      const b = bounds(), pad = 34;
      const sx = (x) => pad + ((x - b.x0) / (b.x1 - b.x0 || 1)) * (w - pad * 2);
      const sy = (y) => pad + ((y - b.y0) / (b.y1 - b.y0 || 1)) * (h - pad * 2);
      ctx.clearRect(0, 0, w, h);
      // faint grid
      ctx.strokeStyle = "rgba(130,180,245,.06)"; ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo((w * i) / 6, 0); ctx.lineTo((w * i) / 6, h); ctx.moveTo(0, (h * i) / 6); ctx.lineTo(w, (h * i) / 6); ctx.stroke(); }
      const t = view.t, hitSet = new Map(view.hits.map((hh, r) => [hh.i, r]));
      // links from query to hits
      if (view.q) {
        const qx = sx(view.q[0]), qy = sy(view.q[1]);
        view.hits.forEach((hh, r) => {
          const p = space.pts[hh.i], k = Math.max(0, Math.min(1, t * 1.6 - r * 0.25));
          if (!k) return;
          const tx = sx(p[0]), ty = sy(p[1]);
          ctx.strokeStyle = `rgba(31,168,255,${0.25 + 0.6 * hh.n})`; ctx.lineWidth = 1 + 2.5 * hh.n;
          ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx + (tx - qx) * k, qy + (ty - qy) * k); ctx.stroke();
        });
      }
      // passages
      ctx.font = "600 10px Manrope, system-ui, sans-serif"; ctx.textAlign = "center";
      space.pts.forEach((p, i) => {
        const x = sx(p[0]), y = sy(p[1]), r = hitSet.has(i);
        ctx.beginPath(); ctx.arc(x, y, r ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = r ? "#1fa8ff" : "rgba(196,206,220,.45)";
        if (r) { ctx.shadowColor = "#1fa8ff"; ctx.shadowBlur = 14; }
        ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = r ? "#f4f7fb" : "rgba(196,206,220,.55)";
        ctx.fillText(chunks[i].t, x, y - 10);
      });
      // the query
      if (view.q) {
        const x = sx(view.q[0]), y = sy(view.q[1]), pulse = 10 + 6 * Math.sin(performance.now() / 260);
        ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.fillStyle = "rgba(212,175,106,.18)"; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fillStyle = "#d4af6a"; ctx.shadowColor = "#d4af6a"; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = "#f3dfb4"; ctx.fillText("your question", x, y + 20);
      }
    }
    function animate() {
      cancelAnimationFrame(anim);
      const t0 = performance.now();
      const loop = (now) => {
        view.t = NALab.reduce ? 1 : Math.min(1, (now - t0) / 900);
        draw();
        if (view.t < 1 || (!NALab.reduce && visible)) anim = requestAnimationFrame(loop);
      };
      anim = requestAnimationFrame(loop);
    }
    let visible = true;
    NALab.onVisible(root, (v) => { visible = v; if (v && view.q) animate(); });
    addEventListener("resize", () => draw());

    // ---- pipeline UI helpers
    const setStep = (name, state, ms) => {
      const el = steps[name]; if (!el) return;
      el.classList.toggle("on", state === "on"); el.classList.toggle("done", state === "done");
      if (ms != null) el.querySelector("em").textContent = ms < 1 ? "<1 ms" : `${Math.round(ms)} ms`;
      if (state === "reset") el.querySelector("em").textContent = "–";
    };
    async function typeOut(parts) {
      // parts: [{ t: "plain text", n: citation number | undefined }]
      ansEl.textContent = ""; ansEl.classList.add("caret-blink");
      for (const p of parts) {
        if (NALab.reduce) ansEl.insertAdjacentText("beforeend", p.t);
        else for (let i = 0; i < p.t.length; i += 3) { ansEl.insertAdjacentText("beforeend", p.t.slice(i, i + 3)); await NALab.sleep(10); }
        if (p.n) { const sup = document.createElement("sup"); sup.textContent = p.n; ansEl.appendChild(sup); }
        ansEl.insertAdjacentText("beforeend", " ");
      }
      ansEl.classList.remove("caret-blink");
    }

    // ---- the pipeline
    async function run(q) {
      q = q.trim(); if (!q) return;
      if (busy) { queued = q; return; }
      busy = true; lastQ = q;
      Object.keys(steps).forEach((k) => setStep(k, "reset"));
      hitsEl.innerHTML = ""; ansBox.classList.remove("refuse"); ansEl.textContent = "";
      NALab.track("rag_query", { mode });

      // 1. embed
      setStep("embed", "on");
      let t = performance.now(), qv;
      if (mode === "semantic") qv = (await embed([q]))[0]; else qv = tfidf(toks(q));
      setStep("embed", "done", performance.now() - t);

      // 2. search every passage
      setStep("search", "on"); t = performance.now();
      const qt = toks(q);
      let scored = chunks.map((c, i) => ({ i, s: mode === "semantic" ? dot(qv, chunkVec[i]) : bm25(qt, c.tk) }));
      setStep("search", "done", performance.now() - t);
      await NALab.sleep(120);

      // 3. rank + threshold
      setStep("rank", "on"); t = performance.now();
      scored.sort((a, b) => b.s - a.s);
      const best = scored[0].s;
      const floor = mode === "semantic" ? 0.36 : 1.2;
      const top = scored.slice(0, 3);
      const maxS = Math.max(best, 1e-6);
      top.forEach((h) => (h.n = Math.max(0.08, h.s / maxS)));
      const kept = top.filter((h, r) => h.s >= floor && (r === 0 || h.s >= best * (mode === "semantic" ? 0.82 : 0.6)));
      setStep("rank", "done", performance.now() - t);

      view = { hits: top, q: space.proj(qv), t: 0 }; animate();

      // 4. answer from evidence only
      setStep("answer", "on"); t = performance.now();
      let picked = [];
      if (kept.length) {
        const cands = allSents.filter((s) => kept.some((k) => k.i === s.c)).map((s) => ({
          ...s, sim: mode === "semantic" ? dot(qv, sentVec[allSents.indexOf(s)]) : bm25(qt, s.tk, avgdl / 3),
        }));
        const topSim = Math.max(...cands.map((c) => c.sim));
        picked = cands.filter((c) => c.sim >= topSim * (mode === "semantic" ? 0.84 : 0.55) && c.sim > 0)
          .sort((a, b) => b.sim - a.sim).slice(0, 3)
          .sort((a, b) => kept.findIndex((k) => k.i === a.c) - kept.findIndex((k) => k.i === b.c) || a.j - b.j);
      }
      setStep("answer", "done", performance.now() - t);

      // render hits
      top.forEach((h, r) => {
        const c = chunks[h.i], used = picked.filter((p) => p.c === h.i).map((p) => p.j);
        const body = c.sents.map((s, j) => (used.includes(j) ? `<mark>${NALab.esc(s)}</mark>` : NALab.esc(s))).join(" ");
        const cite = kept.findIndex((k) => k.i === h.i);
        const el = document.createElement("article");
        el.className = "hit";
        el.innerHTML = `<header><b>${cite >= 0 ? `[${cite + 1}] ` : ""}${NALab.esc(c.t)}</b><span>${mode === "semantic" ? "cos " + h.s.toFixed(3) : "bm25 " + h.s.toFixed(2)}</span></header><p>${body}</p><div class="score"><i></i></div>`;
        hitsEl.appendChild(el);
        setTimeout(() => { el.classList.add("in"); el.querySelector(".score i").style.width = Math.round(h.n * 100) + "%"; }, 160 * r + 60);
      });

      if (!picked.length) {
        ansBox.classList.add("refuse");
        await typeOut([{ t: "I couldn't find this in the Northwind handbook, so I won't guess. Try asking HR or the relevant team directly." }]);
      } else {
        await typeOut(picked.map((p) => ({ t: p.s, n: kept.findIndex((k) => k.i === p.c) + 1 })));
      }
      busy = false;
      if (queued) { const n = queued; queued = null; run(n); }
    }

    // ---- wiring
    form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); });
    root.querySelector("[data-suggest]").addEventListener("click", (e) => {
      const b = e.target.closest(".chip"); if (!b) return;
      input.value = b.textContent; run(b.textContent);
    });

    // ---- load the semantic model in the background
    (async () => {
      try {
        status.textContent = "Loading MiniLM…";
        const tf = await import(TRANSFORMERS);
        tf.env.allowLocalModels = false;
        const files = {};
        const extractor = await tf.pipeline("feature-extraction", MODEL, {
          dtype: "q8",
          progress_callback: (p) => {
            if (p.status === "progress" && p.total) {
              files[p.file] = [p.loaded, p.total];
              const [l, tt] = Object.values(files).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
              status.textContent = `Loading MiniLM… ${Math.round((l / tt) * 100)}%`;
            }
          },
        });
        embed = async (texts) => (await extractor(texts, { pooling: "mean", normalize: true })).tolist();
        status.textContent = "Indexing handbook…";
        chunkVec = await embed(chunks.map((c) => c.t + ". " + c.x));
        sentVec = await embed(allSents.map((s) => s.s));
        space = pca2(chunkVec);
        mode = "semantic";
        status.classList.remove("is-loading");
        status.textContent = "MiniLM · running in your browser";
        if (lastQ) run(lastQ); else draw();
      } catch (err) {
        console.warn("[lab] semantic model unavailable, staying on BM25", err);
        status.classList.remove("is-loading");
        status.textContent = "Keyword search (BM25)";
      }
    })();

    draw();
    run(input.value);
  });
})();
