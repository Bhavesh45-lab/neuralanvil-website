/* 05 — Visual inspection on a simulated production line.
   Each part is captured with sensor noise, diffed against a golden reference,
   thresholded and split into connected components. Ground truth is known,
   so precision and recall are real measurements of this detector. */
(() => {
  const S = 64; // capture resolution
  const TYPES = ["plate", "gear"];
  const DEFECTS = ["scratch", "hole", "chip", "stain"];

  function drawPart(c, type, defect, s) {
    const k = s / S;
    c.save(); c.scale(k, k);
    if (type === "plate") {
      c.fillStyle = "#9aa7b8"; roundRect(c, 6, 10, 52, 44, 7); c.fill();
      c.fillStyle = "#3b4a5f"; c.fillRect(24, 24, 16, 16);
      c.fillStyle = "#c9d3df"; c.fillRect(27, 27, 10, 10);
      c.fillStyle = "#0b1220";
      [[13, 17], [51, 17], [13, 47], [51, 47]].forEach(([x, y], i) => { if (!(defect && defect.kind === "hole" && defect.i === i)) { c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); } });
    } else {
      c.fillStyle = "#b7a27a";
      c.beginPath();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 23 : 28; c.lineTo(32 + r * Math.cos(a), 32 + r * Math.sin(a)); }
      c.closePath(); c.fill();
      c.fillStyle = "#8e7a55"; c.beginPath(); c.arc(32, 32, 15, 0, 7); c.fill();
      c.fillStyle = "#0b1220";
      if (!(defect && defect.kind === "hole")) { c.beginPath(); c.arc(32, 32, 6, 0, 7); c.fill(); }
    }
    if (defect) {
      const d = defect;
      if (d.kind === "scratch") {
        c.strokeStyle = `rgba(20,24,32,${d.a})`; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + d.len * Math.cos(d.ang), d.y + d.len * Math.sin(d.ang)); c.stroke();
      } else if (d.kind === "chip") {
        c.fillStyle = "rgb(18,22,30)"; // the belt shows through the missing material
        c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill();
      } else if (d.kind === "stain") {
        c.fillStyle = `rgba(60,40,20,${d.a})`;
        c.beginPath(); c.ellipse(d.x, d.y, d.r, d.r * 0.7, d.ang, 0, 7); c.fill();
      }
    }
    c.restore();
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  NALab.register("vision", (root) => {
    const $ = (s) => root.querySelector(s);
    const line = $("[data-line]"), cam = $("[data-cam]"), camCtx = cam.getContext("2d");
    const status = $("[data-status]"), pauseBtn = $("[data-pause]");
    const rand = NALab.rng(7);
    const st = { sens: 78, rate: 25, speed: 1 };
    const off = document.createElement("canvas"); off.width = off.height = S;
    const octx = off.getContext("2d", { willReadFrequently: true });
    const BG = 18; // belt luminance under the part
    const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

    function capture(type, defect, noise) {
      octx.fillStyle = `rgb(${BG},${BG + 4},${BG + 12})`; octx.fillRect(0, 0, S, S);
      drawPart(octx, type, defect, S);
      const d = octx.getImageData(0, 0, S, S).data, g = new Float32Array(S * S);
      for (let i = 0; i < S * S; i++) g[i] = lum(d, i * 4) + (noise ? NALab.gauss(rand) * 9 : 0);
      return g;
    }
    const golden = Object.fromEntries(TYPES.map((t) => [t, capture(t, null, false)]));

    function inspect(p) {
      const t0 = performance.now();
      const img = capture(p.type, p.defect, true), ref = golden[p.type];
      const T = 112 - st.sens, minArea = 5;
      const diff = new Float32Array(S * S), mask = new Uint8Array(S * S);
      for (let i = 0; i < S * S; i++) { diff[i] = Math.abs(img[i] - ref[i]); mask[i] = diff[i] > T ? 1 : 0; }
      // connected components (4-neighbourhood)
      const lab = new Int32Array(S * S), comps = [];
      for (let i = 0; i < S * S; i++) {
        if (!mask[i] || lab[i]) continue;
        const stack = [i], c = { n: 0, x0: S, y0: S, x1: 0, y1: 0 }; lab[i] = comps.length + 1;
        while (stack.length) {
          const j = stack.pop(), x = j % S, y = (j / S) | 0;
          c.n++; c.x0 = Math.min(c.x0, x); c.y0 = Math.min(c.y0, y); c.x1 = Math.max(c.x1, x); c.y1 = Math.max(c.y1, y);
          for (const k of [j - 1, j + 1, j - S, j + S]) {
            if (k < 0 || k >= S * S || lab[k] || !mask[k]) continue;
            if ((k === j - 1 && x === 0) || (k === j + 1 && x === S - 1)) continue;
            lab[k] = comps.length + 1; stack.push(k);
          }
        }
        if (c.n >= minArea) comps.push(c);
      }
      comps.forEach((c) => {
        const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1, el = Math.max(w, h) / Math.min(w, h);
        const fill = c.n / (w * h);
        const edge = refAlpha(c);
        c.cls = el > 2.6 && fill < 0.5 ? "scratch" : edge ? "chip" : fill > 0.55 && c.n < 60 && w < 14 ? "missing hole" : "stain";
      });
      p.ms = performance.now() - t0;
      p.comps = comps; p.flag = comps.length > 0; p.diff = diff; p.T = T;
      return p;
      function refAlpha(c) { // component touches the part boundary → chip
        let edge = 0;
        for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (Math.abs(ref[y * S + x] - BG - 6) < 14) edge++;
        return edge > c.n * 0.3;
      }
    }

    function makeDefect(type) {
      const kind = type === "gear" ? DEFECTS[[0, 1, 2, 3][(rand() * 4) | 0]] : DEFECTS[(rand() * 4) | 0];
      if (kind === "scratch") return { kind, x: 16 + rand() * 18, y: 18 + rand() * 20, len: 14 + rand() * 18, ang: rand() * Math.PI, a: 0.45 + rand() * 0.5 };
      if (kind === "hole") return { kind, i: (rand() * 4) | 0 };
      if (kind === "chip") { const a = rand() * Math.PI * 2; return type === "gear" ? { kind, x: 32 + 27 * Math.cos(a), y: 32 + 27 * Math.sin(a), r: 4 + rand() * 3 } : { kind, x: rand() < .5 ? 6 : 58, y: 16 + rand() * 32, r: 4 + rand() * 3 }; }
      return { kind, x: 20 + rand() * 24, y: 20 + rand() * 24, r: 3 + rand() * 3, ang: rand() * 3, a: 0.35 + rand() * 0.45 };
    }

    // ---- line simulation
    let parts = [], spacing = 150, dist = 0, last = performance.now(), paused = false, visible = false, raf = 0, W = 0, H = 0, ctx;
    const stats = { n: 0, f: 0, tp: 0, fp: 0, fn: 0, ms: 0, times: [] };
    const resize = () => { ({ ctx, w: W, h: H } = NALab.fit(line, 16 / 6)); };
    resize(); addEventListener("resize", () => { resize(); if (!visible) { const v = visible; visible = false; frame(performance.now()); visible = v; } });

    function spawn() {
      const type = TYPES[(rand() * 2) | 0], bad = rand() * 100 < st.rate;
      parts.push({ type, defect: bad ? makeDefect(type) : null, x: -60, drop: 0, done: false });
    }
    function setKpis() {
      $('[data-kpi="n"]').textContent = stats.n;
      $('[data-kpi="f"]').textContent = stats.f;
      const P = stats.tp + stats.fp ? stats.tp / (stats.tp + stats.fp) : null, R = stats.tp + stats.fn ? stats.tp / (stats.tp + stats.fn) : null;
      const pe = $('[data-kpi="p"]'), re = $('[data-kpi="r"]');
      pe.textContent = P == null ? "–" : (P * 100).toFixed(0) + "%"; pe.className = P == null ? "" : P > 0.9 ? "good" : P < 0.7 ? "bad" : "";
      re.textContent = R == null ? "–" : (R * 100).toFixed(0) + "%"; re.className = R == null ? "" : R > 0.9 ? "good" : R < 0.7 ? "bad" : "";
      $('[data-kpi="ms"]').textContent = stats.n ? stats.ms.toFixed(1) + " ms" : "–";
      $('[data-kpi="tp"]').textContent = Math.round((60 * 95 * st.speed) / spacing) + "/min";
    }
    function drawCam(p) {
      const img = camCtx.createImageData(S, S);
      for (let i = 0; i < S * S; i++) {
        const v = Math.min(255, p.diff[i] * 2.2), on = p.diff[i] > p.T;
        img.data[i * 4] = on ? 255 : v * 0.2; img.data[i * 4 + 1] = on ? 80 : v * 0.55; img.data[i * 4 + 2] = on ? 97 : v; img.data[i * 4 + 3] = 255;
      }
      const tmp = document.createElement("canvas"); tmp.width = tmp.height = S; tmp.getContext("2d").putImageData(img, 0, 0);
      camCtx.imageSmoothingEnabled = false; camCtx.clearRect(0, 0, 96, 96); camCtx.drawImage(tmp, 0, 0, 96, 96);
      camCtx.strokeStyle = "#ff4d61"; camCtx.lineWidth = 1.5;
      p.comps.forEach((c) => camCtx.strokeRect(c.x0 * 1.5 - 1, c.y0 * 1.5 - 1, (c.x1 - c.x0 + 1) * 1.5 + 2, (c.y1 - c.y0 + 1) * 1.5 + 2));
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const v = 95 * st.speed, size = Math.min(118, H * 0.46), beltY = H * 0.56, camX = W * 0.5;
      if (!paused) {
        dist += v * dt;
        spacing = size * 1.9;
        if (dist > spacing) { dist = 0; spawn(); }
        parts.forEach((p) => {
          p.x += v * dt;
          if (!p.done && p.x >= camX) {
            p.done = true; inspect(p); p.flash = 1;
            stats.n++; if (p.flag) stats.f++;
            if (p.flag && p.defect) stats.tp++; else if (p.flag) stats.fp++; else if (p.defect) stats.fn++;
            stats.times.push(p.ms); if (stats.times.length > 30) stats.times.shift();
            stats.ms = stats.times.reduce((a, b) => a + b, 0) / stats.times.length;
            drawCam(p); setKpis();
          }
          if (p.done && p.flag && p.x > W * 0.78) p.drop += 180 * dt;
          if (p.flash) p.flash = Math.max(0, p.flash - dt * 2.5);
        });
        parts = parts.filter((p) => p.x < W + 80 && p.drop < H);
      }
      // ---- draw
      ctx.clearRect(0, 0, W, H);
      // belt
      const bh = size * 1.35, by = beltY - bh / 2;
      ctx.fillStyle = "#0c1422"; ctx.fillRect(0, by, W, bh);
      ctx.strokeStyle = "rgba(130,180,245,.08)"; ctx.lineWidth = 2;
      const off = (performance.now() / 1000 * v) % 28;
      for (let x = -28 + off; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x - 10, by + bh); ctx.stroke(); }
      ctx.fillStyle = "#1a2638"; ctx.fillRect(0, by - 4, W, 4); ctx.fillRect(0, by + bh, W, 4);
      // reject chute
      ctx.fillStyle = "rgba(255,77,97,.08)"; ctx.fillRect(W * 0.8, by + bh + 4, W * 0.2, H - by - bh);
      ctx.fillStyle = "rgba(255,120,135,.7)"; ctx.font = "600 10px Manrope, system-ui"; ctx.textAlign = "center";
      ctx.fillText("REJECT", W * 0.9, H - 8);
      // camera frame
      ctx.strokeStyle = "rgba(31,168,255,.55)"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
      ctx.strokeRect(camX - size * 0.62, by - 8, size * 1.24, bh + 16); ctx.setLineDash([]);
      ctx.fillStyle = "#1fa8ff"; ctx.fillText("CAMERA 03", camX, by - 16);
      // parts
      parts.forEach((p) => {
        const x = p.x - size / 2, y = beltY - size / 2 + p.drop;
        ctx.save(); ctx.translate(x, y);
        if (p.done && p.drop) ctx.globalAlpha = Math.max(0, 1 - p.drop / (H * 0.5));
        drawPart(ctx, p.type, p.defect, size);
        if (p.done) {
          const k = size / S;
          ctx.lineWidth = 2;
          if (p.flag) {
            p.comps.forEach((c) => {
              ctx.strokeStyle = "#ff4d61"; ctx.strokeRect(c.x0 * k - 3, c.y0 * k - 3, (c.x1 - c.x0 + 1) * k + 6, (c.y1 - c.y0 + 1) * k + 6);
              ctx.fillStyle = "#ff4d61"; ctx.font = "600 9px Manrope, system-ui"; ctx.textAlign = "left";
              const lbl = c.cls; const tw = ctx.measureText(lbl).width + 6;
              ctx.fillRect(c.x0 * k - 3, c.y0 * k - 15, tw, 12); ctx.fillStyle = "#fff"; ctx.fillText(lbl, c.x0 * k, c.y0 * k - 6);
            });
          } else {
            ctx.fillStyle = "rgba(61,220,151,.95)"; ctx.font = "700 11px Manrope, system-ui"; ctx.textAlign = "center"; ctx.fillText("✓ OK", size / 2, -6);
          }
          // a missed defect (ground truth) is outlined after the fact so the miss is visible
          if (!p.flag && p.defect) { ctx.strokeStyle = "rgba(212,175,106,.9)"; ctx.setLineDash([3, 3]); ctx.strokeRect(-3, -3, size + 6, size + 6); ctx.setLineDash([]); ctx.fillStyle = "#d4af6a"; ctx.font = "600 9px Manrope"; ctx.fillText("missed", size / 2, size + 14); }
          if (p.flag && !p.defect) { ctx.fillStyle = "#d4af6a"; ctx.font = "600 9px Manrope"; ctx.textAlign = "center"; ctx.fillText("false alarm", size / 2, size + 14); }
        }
        if (p.flash) { ctx.fillStyle = `rgba(191,234,255,${p.flash * 0.35})`; ctx.fillRect(-4, -4, size + 8, size + 8); }
        ctx.restore();
      });
      if (visible && !NALab.reduce) raf = requestAnimationFrame(frame);
    }

    function start() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }
    NALab.onVisible(root, (v) => { visible = v; if (v) start(); else cancelAnimationFrame(raf); });
    if (NALab.reduce) { // static, stepped mode: advance on demand
      paused = false; status.textContent = "Reduced motion: stepping";
      setInterval(() => { if (visible) { last = performance.now() - 50; frame(performance.now()); } }, 400);
    }

    pauseBtn.onclick = () => {
      paused = !paused; pauseBtn.textContent = paused ? "Resume" : "Pause"; pauseBtn.setAttribute("aria-pressed", String(paused));
      status.textContent = paused ? "Paused" : "Running"; status.classList.toggle("is-off", paused);
    };
    root.querySelectorAll("input[data-k]").forEach((inp) => inp.addEventListener("input", () => {
      const k = inp.dataset.k; st[k] = parseFloat(inp.value);
      $(`[data-out="${k}"]`).textContent = k === "rate" ? st.rate + "%" : k === "speed" ? st.speed.toFixed(1) + "×" : String(st.sens);
      if (k !== "speed") { Object.assign(stats, { n: 0, f: 0, tp: 0, fp: 0, fn: 0 }); }
      setKpis();
    }));
    for (let i = 0; i < 4; i++) { spawn(); parts[parts.length - 1].x = -60 + i * 150 - 150 * 4 + W * 0.45; }
    parts = parts.filter((p) => p.x > -70);
    setKpis();
  });
})();
