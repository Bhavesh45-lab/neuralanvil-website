/* 06 — Holt-Winters (additive) demand forecast, fitted in the browser.
   Parameters are chosen by grid search on one-step-ahead error, scored on a 6-month
   holdout the model never saw, then refitted on all data and projected with intervals. */
(() => {
  const M = 12, HOLD = 6, START = { y: 2023, m: 0 };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const label = (i) => { const m = (START.m + i) % 12, y = START.y + Math.floor((START.m + i) / 12); return `${MON[m]} ${String(y).slice(2)}`; };
  const longLabel = (i) => { const m = (START.m + i) % 12, y = START.y + Math.floor((START.m + i) / 12); return `${MON[m]} ${y}`; };

  function generate(seed, fest, noise) {
    const rand = NALab.rng(seed), base = [-6, -8, 0, -2, -4, -5, -3, 0, 4, 0, 0, 9];
    return Array.from({ length: 48 }, (_, i) => {
      const m = i % 12, level = 120 * Math.pow(1.011, i);
      let s = base[m]; if (m === 9) s += fest * 0.55; if (m === 10) s += fest;
      return Math.max(5, level * (1 + s / 100) * (1 + (NALab.gauss(rand) * noise) / 100));
    });
  }

  function hw(y, a, b, g) {
    const s0 = y.slice(0, M), L0 = s0.reduce((p, c) => p + c, 0) / M;
    const T0 = (y.slice(M, 2 * M).reduce((p, c) => p + c, 0) / M - L0) / M;
    let L = L0, T = T0; const S = s0.map((v) => v - L0), fit = [], err = [];
    for (let t = 0; t < y.length; t++) {
      const f = L + T + S[t % M]; fit.push(f);
      if (t >= M) err.push(y[t] - f);
      const Lp = L;
      L = a * (y[t] - S[t % M]) + (1 - a) * (L + T);
      T = b * (L - Lp) + (1 - b) * T;
      S[t % M] = g * (y[t] - L) + (1 - g) * S[t % M];
    }
    const sse = err.reduce((p, e) => p + e * e, 0);
    return { L, T, S, fit, sse, sigma: Math.sqrt(sse / Math.max(1, err.length)), n: y.length };
  }
  function predict(m, h) { return Array.from({ length: h }, (_, k) => m.L + (k + 1) * m.T + m.S[(m.n + k) % M]); }
  function search(y) {
    let best = null;
    for (let a = 0.05; a <= 0.95; a += 0.1) for (let b = 0; b <= 0.3; b += 0.05) for (let g = 0; g <= 0.9; g += 0.1) {
      const r = hw(y, a, b, g);
      if (!best || r.sse < best.r.sse) best = { a, b, g, r };
    }
    return best;
  }

  NALab.register("forecast", (root) => {
    const $ = (s) => root.querySelector(s);
    const svg = $("svg"), tip = $("[data-tip]"), chart = $("[data-chart]");
    const st = { h: 12, fest: 35, noise: 8, seed: 3 };
    const W = 800, H = 340, P = { l: 56, r: 18, t: 22, b: 34 };
    let model = null;

    function compute() {
      const y = generate(st.seed, st.fest, st.noise);
      const train = y.slice(0, y.length - HOLD), test = y.slice(-HOLD);
      const p = search(train);
      const testPred = predict(p.r, HOLD);
      const mape = test.reduce((s, v, i) => s + Math.abs((v - testPred[i]) / v), 0) / HOLD;
      const full = hw(y, p.a, p.b, p.g), fc = predict(full, st.h);
      const sd = (k) => { let v = 1; for (let j = 1; j < k; j++) v += Math.pow(p.a + j * p.a * p.b + (j % M === 0 ? p.g : 0), 2); return full.sigma * Math.sqrt(v); };
      const band = fc.map((f, k) => ({ f, s: sd(k + 1) }));
      return { y, p, mape, full, fc, band, testPred };
    }

    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent.appendChild(e); return e; };

    function draw() {
      model = compute();
      const { y, full, band, p } = model, n = y.length, total = n + st.h;
      const hi = Math.max(...y, ...band.map((b) => b.f + 1.96 * b.s)), lo = Math.min(...y, ...band.map((b) => b.f - 1.96 * b.s), ...full.fit.slice(M));
      const y0 = Math.max(0, lo * 0.9), y1 = hi * 1.04;
      const X = (i) => P.l + (i / (total - 1)) * (W - P.l - P.r), Y = (v) => H - P.b - ((v - y0) / (y1 - y0)) * (H - P.t - P.b);
      const path = (pts) => pts.map(([i, v], k) => `${k ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
      svg.innerHTML = "";
      // grid + axes
      const g = mk("g", { class: "grid" }), ax = mk("g", { class: "axis" });
      for (let k = 0; k <= 4; k++) {
        const v = y0 + ((y1 - y0) * k) / 4;
        mk("line", { x1: P.l, x2: W - P.r, y1: Y(v), y2: Y(v) }, g);
        mk("text", { x: P.l - 8, y: Y(v) + 4, "text-anchor": "end" }, ax).textContent = "₹" + Math.round(v) + "L";
      }
      for (let i = 0; i < total; i += 6) mk("text", { x: X(i), y: H - 10, "text-anchor": "middle" }, ax).textContent = label(i);
      // holdout region
      mk("rect", { class: "hold", x: X(n - HOLD), y: P.t, width: X(n - 1) - X(n - HOLD), height: H - P.t - P.b });
      mk("text", { x: (X(n - HOLD) + X(n - 1)) / 2, y: P.t + 12, "text-anchor": "middle", class: "now-l", style: "font-size:10px" }).textContent = "holdout";
      // bands
      const area = (k) => {
        const up = band.map((b, j) => [n - 1 + j + 1, b.f + k * b.s]), dn = band.map((b, j) => [n - 1 + j + 1, b.f - k * b.s]).reverse();
        return path([[n - 1, y[n - 1]], ...up]) + " " + dn.map(([i, v]) => `L${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ") + ` L${X(n - 1)} ${Y(y[n - 1])} Z`;
      };
      mk("path", { class: "band95", d: area(1.96) });
      mk("path", { class: "band80", d: area(1.2816) });
      // lines
      const lines = [
        mk("path", { class: "fit", d: path(full.fit.map((v, i) => [i, v]).slice(M)) }),
        mk("path", { class: "hist draw", d: path(y.map((v, i) => [i, v])) }),
        mk("path", { class: "fcst draw", d: path([[n - 1, y[n - 1]], ...band.map((b, j) => [n + j, b.f])]), style: "animation-delay:.5s" }),
      ];
      lines.forEach((l) => { try { l.style.setProperty("--len", Math.ceil(l.getTotalLength())); } catch (e) { /* hidden */ } });
      mk("line", { class: "now", x1: X(n - 1), x2: X(n - 1), y1: P.t, y2: H - P.b });
      mk("text", { class: "now-l", x: X(n - 1) + 6, y: P.t + 12 }).textContent = "forecast →";
      // hover
      const cursor = mk("line", { class: "fc-cursor", y1: P.t, y2: H - P.b, x1: -10, x2: -10 });
      const dot = mk("circle", { r: 4, fill: "#1fa8ff", cx: -10, cy: -10 });
      chart.onpointermove = (e) => {
        const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
        const i = Math.max(0, Math.min(total - 1, Math.round(((sx - P.l) / (W - P.l - P.r)) * (total - 1))));
        const isF = i >= n, b = band[i - n], v = isF ? b.f : y[i];
        cursor.setAttribute("x1", X(i)); cursor.setAttribute("x2", X(i)); dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(v));
        tip.style.left = (X(i) / W) * 100 + "%"; tip.style.top = (Y(v) / H) * 100 + "%"; tip.style.opacity = 1;
        tip.innerHTML = isF ? `<b>${longLabel(i)}</b> forecast ₹${b.f.toFixed(1)}L<br>80%: ₹${(b.f - 1.2816 * b.s).toFixed(0)}–${(b.f + 1.2816 * b.s).toFixed(0)}L` : `<b>${longLabel(i)}</b> actual ₹${v.toFixed(1)}L${i >= M ? `<br>model ₹${full.fit[i].toFixed(1)}L` : ""}`;
      };
      chart.onpointerleave = () => { tip.style.opacity = 0; cursor.setAttribute("x1", -10); cursor.setAttribute("x2", -10); dot.setAttribute("cx", -10); };

      // KPIs
      const mapeEl = $('[data-kpi="mape"]');
      mapeEl.textContent = (model.mape * 100).toFixed(1) + "%"; mapeEl.className = model.mape < 0.06 ? "good" : model.mape > 0.12 ? "bad" : "";
      let pk = -1; band.forEach((b, j) => { const m = (START.m + n + j) % 12; if ((m === 9 || m === 10) && (pk < 0 || b.f > band[pk].f)) pk = j; });
      $('[data-kpi="peak"]').textContent = pk < 0 ? "beyond horizon" : `${label(n + pk)} · ₹${Math.round(band[pk].f)}L`;
      const k = Math.min(12, st.h), next = band.slice(0, k).reduce((a, b) => a + b.f, 0), prev = y.slice(n - 12, n - 12 + k).reduce((a, b) => a + b, 0);
      $('[data-kpi="growth"]').textContent = (next / prev - 1 >= 0 ? "+" : "") + ((next / prev - 1) * 100).toFixed(1) + "%" + (k < 12 ? ` (${k} mo)` : "");
      $('[data-kpi="params"]').textContent = `${p.a.toFixed(2)} · ${p.b.toFixed(2)} · ${p.g.toFixed(1)}`;
    }

    let pending = 0;
    const redraw = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(draw); };
    root.querySelectorAll("input[data-k]").forEach((inp) => inp.addEventListener("input", () => {
      const k = inp.dataset.k; st[k] = parseFloat(inp.value);
      $(`[data-out="${k}"]`).textContent = k === "h" ? st.h + " mo" : st[k] + "%";
      redraw();
    }));
    $("[data-regen]").onclick = () => { st.seed = (Math.random() * 1e6) | 0; NALab.track("forecast_regen"); redraw(); };
    draw();
  });
})();
