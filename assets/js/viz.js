/* Neural Anvil — small looping capability animations for cards.
   <canvas class="viz" data-viz="net|cluster|graph|pipeline|code|phone|stack|bars|scan|conveyor|line">
   Each runs only while on screen; under reduced motion a single still frame is drawn. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const rnd = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

  function palette(el) {
    const light = !!el.closest(".tone-light");
    return light
      ? { ink: "rgba(10,20,38,.75)", faint: "rgba(10,20,38,.12)", mid: "rgba(10,20,38,.35)", acc: "#0a6dff", glow: "rgba(10,109,255,.35)", gold: "#b0812f", bad: "#e0344a", bg: "#ffffff" }
      : { ink: "rgba(220,232,248,.85)", faint: "rgba(130,180,245,.14)", mid: "rgba(196,206,220,.4)", acc: "#1fa8ff", glow: "rgba(31,168,255,.55)", gold: "#d4af6a", bad: "#ff4d61", bg: "#0b0e14" };
  }
  function dot(c, x, y, r, fill, glow) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; if (glow) { c.shadowColor = glow; c.shadowBlur = 12; } c.fill(); c.shadowBlur = 0; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  const SCENES = {
    // neural network with signals travelling through it
    net(c, w, h, t, p, s) {
      if (!s.layers) {
        const r = rnd(11), L = [3, 5, 5, 2];
        s.layers = L.map((n, i) => Array.from({ length: n }, (_, j) => ({ x: (0.1 + (0.8 * i) / (L.length - 1)), y: (j + 1) / (n + 1) })));
        s.edges = []; s.layers.slice(0, -1).forEach((a, i) => a.forEach((u) => s.layers[i + 1].forEach((v) => s.edges.push([u, v, r()]))));
      }
      s.edges.forEach(([u, v]) => { c.strokeStyle = p.faint; c.lineWidth = 1; c.beginPath(); c.moveTo(u.x * w, u.y * h); c.lineTo(v.x * w, v.y * h); c.stroke(); });
      s.edges.forEach(([u, v, ph]) => {
        const k = (t * 0.45 + ph) % 1; if (k > 0.5) return;
        const q = k * 2;
        dot(c, (u.x + (v.x - u.x) * q) * w, (u.y + (v.y - u.y) * q) * h, 1.8, p.acc, p.glow);
      });
      s.layers.flat().forEach((n, i) => { const a = 0.5 + 0.5 * Math.sin(t * 2 + i); dot(c, n.x * w, n.y * h, 4.2, a > 0.8 ? p.acc : p.mid, a > 0.8 ? p.glow : null); });
    },
    // points settle into clusters; a query finds its neighbours
    cluster(c, w, h, t, p, s) {
      if (!s.pts) {
        const r = rnd(5), C = [[0.25, 0.35], [0.7, 0.3], [0.5, 0.75]];
        s.pts = Array.from({ length: 42 }, (_, i) => { const cc = C[i % 3]; return { sx: r(), sy: r(), tx: cc[0] + (r() - 0.5) * 0.24, ty: cc[1] + (r() - 0.5) * 0.24, g: i % 3 }; });
      }
      const cyc = t % 7, k = ease(clamp(cyc / 2.2)), q = { x: 0.62, y: 0.4 };
      const P = s.pts.map((o) => ({ x: (o.sx + (o.tx - o.sx) * k) * w, y: (o.sy + (o.ty - o.sy) * k) * h }));
      const show = clamp((cyc - 2.6) / 0.6);
      if (show > 0) {
        const qx = q.x * w, qy = q.y * h;
        const near = P.map((pt, i) => [Math.hypot(pt.x - qx, pt.y - qy), i]).sort((a, b) => a[0] - b[0]).slice(0, 4);
        near.forEach(([, i], r) => { const pk = clamp(show * 1.4 - r * 0.15); c.strokeStyle = p.acc; c.globalAlpha = 0.7 * pk; c.lineWidth = 1.2; c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + (P[i].x - qx) * pk, qy + (P[i].y - qy) * pk); c.stroke(); c.globalAlpha = 1; });
        P.forEach((pt, i) => dot(c, pt.x, pt.y, near.some(([, j]) => j === i) ? 3.6 : 2.6, near.some(([, j]) => j === i) ? p.acc : p.mid, near.some(([, j]) => j === i) ? p.glow : null));
        dot(c, qx, qy, 4 + 3 * Math.sin(t * 5) * show, p.gold, p.gold);
      } else P.forEach((pt) => dot(c, pt.x, pt.y, 2.6, p.mid));
    },
    // agent hub with tools; packets out and back
    graph(c, w, h, t, p, s) {
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.36, n = 6;
      const nodes = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i * TAU) / n; return [cx + R * 1.5 * Math.cos(a), cy + R * Math.sin(a)]; });
      const active = Math.floor(t / 1.1) % n, k = (t % 1.1) / 1.1;
      nodes.forEach(([x, y], i) => { c.strokeStyle = i === active ? p.acc : p.faint; c.lineWidth = i === active ? 1.8 : 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(x, y); c.stroke(); });
      const [ax, ay] = nodes[active], q = k < 0.5 ? ease(k * 2) : ease(2 - k * 2);
      dot(c, cx + (ax - cx) * q, cy + (ay - cy) * q, 2.8, p.acc, p.glow);
      nodes.forEach(([x, y], i) => { c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fillStyle = p.bg; c.fill(); c.strokeStyle = i === active ? p.acc : p.mid; c.lineWidth = 1.4; c.stroke(); });
      dot(c, cx, cy, 11, p.acc, p.glow); dot(c, cx, cy, 4.5, p.bg);
    },
    // data flowing through a pipeline of stages
    pipeline(c, w, h, t, p, s) {
      const n = 4, bw = w / (n * 1.6), bh = Math.min(34, h * 0.36), y = h / 2 - bh / 2, gap = (w - n * bw) / (n - 1);
      for (let i = 0; i < n - 1; i++) { c.strokeStyle = p.faint; c.lineWidth = 1.2; c.beginPath(); c.moveTo(i * (bw + gap) + bw, h / 2); c.lineTo((i + 1) * (bw + gap), h / 2); c.stroke(); }
      for (let j = 0; j < 7; j++) { const k = ((t * 0.22 + j / 7) % 1), x = k * w; dot(c, x, h / 2 + Math.sin(j * 3) * 3, 2, p.acc, p.glow); }
      for (let i = 0; i < n; i++) {
        const on = Math.floor(t * 1.3) % n === i;
        rr(c, i * (bw + gap), y, bw, bh, 6); c.fillStyle = p.bg; c.fill(); c.strokeStyle = on ? p.acc : p.mid; c.lineWidth = on ? 1.8 : 1.1; c.stroke();
        for (let l = 0; l < 3; l++) { c.fillStyle = on ? p.acc : p.faint; c.fillRect(i * (bw + gap) + 7, y + 8 + l * 7, (bw - 14) * (0.4 + 0.5 * ((i + l) % 3) / 2), 2.5); }
      }
    },
    // code being typed
    code(c, w, h, t, p, s) {
      const lines = [[0, 0.5], [1, 0.7], [1, 0.42], [2, 0.6], [2, 0.35], [1, 0.25], [0, 0.18]];
      const lh = h / (lines.length + 1), cyc = t % 6, shown = cyc * 2.2;
      lines.forEach(([ind, len], i) => {
        const k = clamp(shown - i), x0 = 14 + ind * 16, maxW = (w - x0 - 10) * len;
        c.fillStyle = p.faint; c.fillRect(4, lh * (i + 0.8), 4, 2);
        c.fillStyle = i % 3 === 1 ? p.acc : p.mid; c.fillRect(x0, lh * (i + 0.65), maxW * 0.28 * k, 3.5);
        c.fillStyle = p.mid; c.fillRect(x0 + maxW * 0.32, lh * (i + 0.65), maxW * 0.68 * clamp(k * 1.4 - 0.4), 3.5);
        if (k > 0 && k < 1 && Math.sin(t * 10) > 0) { c.fillStyle = p.acc; c.fillRect(x0 + maxW * k + 3, lh * (i + 0.45), 2, 9); }
      });
    },
    // a phone UI with cards sliding in
    phone(c, w, h, t, p, s) {
      const ph = h * 0.92, pw = ph * 0.52, x = w / 2 - pw / 2, y = (h - ph) / 2;
      rr(c, x, y, pw, ph, 10); c.fillStyle = p.bg; c.fill(); c.strokeStyle = p.mid; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = p.faint; c.fillRect(x + pw / 2 - 10, y + 5, 20, 3);
      const cyc = t % 5;
      for (let i = 0; i < 4; i++) {
        const k = ease(clamp(cyc * 1.2 - i * 0.35)), cy = y + 16 + i * (ph - 26) / 4 + (1 - k) * 18;
        c.globalAlpha = k; rr(c, x + 6, cy, pw - 12, (ph - 34) / 4 - 4, 4); c.fillStyle = i === 0 ? p.acc : p.faint; c.fill(); c.globalAlpha = 1;
      }
      const tk = (cyc - 3.2) / 0.8; if (tk > 0 && tk < 1) { c.beginPath(); c.arc(x + pw * 0.6, y + ph * 0.62, 4 + tk * 14, 0, TAU); c.strokeStyle = p.acc; c.globalAlpha = 1 - tk; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = 1; }
      // side panels: web
      [-1, 1].forEach((d) => { const bx = w / 2 + d * (pw / 2 + 14) - (d < 0 ? w * 0.26 : 0), bw = w * 0.26; rr(c, bx, y + ph * 0.2, bw, ph * 0.6, 5); c.strokeStyle = p.faint; c.lineWidth = 1; c.stroke(); c.fillStyle = p.faint; c.fillRect(bx + 6, y + ph * 0.28, bw * 0.5, 3); c.fillRect(bx + 6, y + ph * 0.36, bw * 0.7, 3); });
    },
    // racks, blinking LEDs, metrics flowing up
    stack(c, w, h, t, p, s) {
      const n = 3, rw = w / 6, rh = h * 0.62, y = h * 0.3;
      for (let i = 0; i < n; i++) {
        const x = w / 2 + (i - 1) * rw * 1.5 - rw / 2;
        rr(c, x, y, rw, rh, 4); c.strokeStyle = p.mid; c.lineWidth = 1.1; c.stroke();
        for (let u = 0; u < 4; u++) {
          const yy = y + 6 + u * (rh - 8) / 4; c.fillStyle = p.faint; c.fillRect(x + 5, yy, rw - 10, (rh - 8) / 4 - 4);
          const on = Math.sin(t * (3 + i + u) + i * 2 + u) > 0.3; dot(c, x + rw - 9, yy + 4, 1.8, on ? p.acc : p.mid, on ? p.glow : null);
        }
        for (let j = 0; j < 2; j++) { const k = (t * 0.5 + i * 0.3 + j * 0.5) % 1; dot(c, x + rw / 2, y - k * y * 0.9, 1.8, p.acc, p.glow); }
      }
      c.strokeStyle = p.faint; c.beginPath(); c.moveTo(w * 0.15, h * 0.08); c.lineTo(w * 0.85, h * 0.08); c.stroke();
    },
    // token probabilities resampling
    bars(c, w, h, t, p, s) {
      const n = 8, T = 0.6 + 0.55 * (1 + Math.sin(t * 0.8)), logits = [3, 2.4, 2, 1.6, 1.1, 0.7, 0.3, -0.2];
      const e = logits.map((l) => Math.exp(l / T)), sm = e.reduce((a, b) => a + b, 0), bw = w / (n * 1.5);
      const pick = Math.floor(t * 1.5) % n === 0 ? 0 : Math.floor((Math.sin(Math.floor(t * 1.5) * 9.7) * 0.5 + 0.5) * 3);
      e.forEach((v, i) => {
        const bh = (v / sm) * (h - 16) * 1.6, x = i * bw * 1.5 + bw * 0.25;
        rr(c, x, h - 6 - Math.min(h - 12, bh), bw, Math.min(h - 12, bh), 3); c.fillStyle = i === pick ? p.acc : p.mid; if (i === pick) { c.shadowColor = p.glow; c.shadowBlur = 12; } c.fill(); c.shadowBlur = 0;
      });
    },
    // a document being scanned, fields boxed
    scan(c, w, h, t, p, s) {
      const dw = Math.min(w * 0.5, h * 0.78), dh = h * 0.9, x = w / 2 - dw / 2, y = (h - dh) / 2, cyc = t % 5;
      rr(c, x, y, dw, dh, 4); c.fillStyle = p.bg; c.fill(); c.strokeStyle = p.mid; c.lineWidth = 1.1; c.stroke();
      const rows = [[0.1, 0.45], [0.1, 0.3], [0.55, 0.35], [0.1, 0.8], [0.1, 0.8], [0.1, 0.8], [0.5, 0.4]];
      rows.forEach(([a, l], i) => { const yy = y + 10 + i * (dh - 16) / rows.length; c.fillStyle = p.faint; c.fillRect(x + dw * a, yy, dw * l, 4); });
      const sy = y + ease(clamp(cyc / 1.6)) * dh;
      if (cyc < 1.7) { const g = c.createLinearGradient(0, sy - 20, 0, sy); g.addColorStop(0, "transparent"); g.addColorStop(1, p.glow); c.fillStyle = g; c.fillRect(x, sy - 20, dw, 20); }
      [[0, 0.1, 0.45], [2, 0.55, 0.35], [6, 0.5, 0.4]].forEach(([r, a, l], i) => {
        const k = clamp((cyc - 1.7 - i * 0.35) / 0.3); if (!k) return;
        const yy = y + 10 + r * (dh - 16) / rows.length; c.globalAlpha = k; c.strokeStyle = i === 2 && cyc > 3.2 ? p.bad : p.acc; c.lineWidth = 1.4; c.strokeRect(x + dw * a - 3, yy - 3, dw * l + 6, 10); c.globalAlpha = 1;
      });
      // JSON lines appearing to the right
      for (let i = 0; i < 4; i++) { const k = clamp((cyc - 2 - i * 0.3) / 0.3); c.globalAlpha = k; c.fillStyle = i % 2 ? p.mid : p.acc; c.fillRect(x + dw + 12, y + 14 + i * 12, (w - x - dw - 22) * (0.5 + 0.1 * i), 3); c.globalAlpha = 1; }
    },
    // parts passing an inspection camera
    conveyor(c, w, h, t, p, s) {
      const y = h * 0.62, sz = Math.min(26, h * 0.3), sp = sz * 2.2, v = 40;
      c.fillStyle = p.faint; c.fillRect(0, y + sz / 2 + 3, w, 3);
      c.strokeStyle = p.acc; c.setLineDash([4, 3]); c.lineWidth = 1.2; c.strokeRect(w / 2 - sz * 0.8, y - sz * 0.8, sz * 1.6, sz * 1.6); c.setLineDash([]);
      for (let i = -1; i < w / sp + 1; i++) {
        const x = ((t * v + i * sp) % (w + sp)) - sp / 2, id = Math.floor((t * v + i * sp) / (w + sp)) * 7 + i, bad = ((id * 7919) % 5) === 0;
        rr(c, x - sz / 2, y - sz / 2, sz, sz, 4); c.fillStyle = p.mid; c.fill();
        dot(c, x, y, sz * 0.16, p.bg);
        if (bad) { c.strokeStyle = p.ink; c.lineWidth = 1; c.beginPath(); c.moveTo(x - sz * 0.3, y - sz * 0.25); c.lineTo(x + sz * 0.1, y + sz * 0.05); c.stroke(); }
        if (x > w / 2) { c.strokeStyle = bad ? p.bad : "#3ddc97"; c.lineWidth = 1.5; c.strokeRect(x - sz / 2 - 3, y - sz / 2 - 3, sz + 6, sz + 6); }
      }
    },
    // a forecast drawing itself with an uncertainty fan
    line(c, w, h, t, p, s) {
      const n = 40, split = 28, cyc = t % 6, k = clamp(cyc / 2.5);
      const f = (i) => h * 0.62 - i * h * 0.008 - Math.sin(i * 0.52) * h * 0.13 - (i % 12 === 10 ? h * 0.08 : 0);
      const X = (i) => 6 + (i / (n - 1)) * (w - 12), last = Math.floor(k * (n - 1));
      if (last > split) {
        c.beginPath(); for (let i = split; i <= last; i++) c.lineTo(X(i), f(i) - (i - split) * 1.3 - 2); for (let i = last; i >= split; i--) c.lineTo(X(i), f(i) + (i - split) * 1.3 + 2); c.closePath(); c.fillStyle = p.faint; c.fill();
      }
      c.lineWidth = 1.6; c.strokeStyle = p.mid; c.beginPath(); for (let i = 0; i <= Math.min(last, split); i++) c.lineTo(X(i), f(i)); c.stroke();
      if (last > split) { c.strokeStyle = p.acc; c.lineWidth = 2; c.shadowColor = p.glow; c.shadowBlur = 8; c.beginPath(); for (let i = split; i <= last; i++) c.lineTo(X(i), f(i)); c.stroke(); c.shadowBlur = 0; }
      c.strokeStyle = p.gold; c.setLineDash([3, 3]); c.lineWidth = 1; c.beginPath(); c.moveTo(X(split), 4); c.lineTo(X(split), h - 4); c.stroke(); c.setLineDash([]);
    },
  };

  const items = [];
  function setup(cv) {
    const type = cv.dataset.viz; if (!SCENES[type]) return;
    const it = { cv, type, p: palette(cv), s: {}, on: false, t0: performance.now() - Math.random() * 3000 };
    const size = () => {
      const w=it.w=cv.clientWidth, h=it.h=cv.clientHeight;
      const dpr=Math.min(3,Math.max(1.5,devicePixelRatio||1),Math.sqrt(2200000/(w*h)));
      cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr);
      it.c=cv.getContext("2d");
      if(w&&h)it.c.setTransform(cv.width/w,0,0,cv.height/h,0,0);
    };
    it.size = size; size(); items.push(it);
    render(it, reduce ? 2.4 : 0);
  }
  function render(it, tt) {
    const t = tt != null ? tt : (performance.now() - it.t0) / 1000;
    it.c.clearRect(0, 0, it.w, it.h);
    SCENES[it.type](it.c, it.w, it.h, t, it.p, it.s);
  }
  function loop() {
    items.forEach((it) => it.on && render(it));
    if (items.some((it) => it.on)) requestAnimationFrame(loop); else running = false;
  }
  let running = false;
  function init() {
    document.querySelectorAll("canvas.viz").forEach(setup);
    let rt;
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt=setTimeout(()=>items.forEach(it=>{it.size();render(it,reduce?2.4:undefined);}),120);
    });
    if (reduce) return;
    const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
      const it = items.find((x) => x.cv === e.target); if (!it) return;
      it.on = e.isIntersecting;
      if (it.on && !running) { running = true; requestAnimationFrame(loop); }
    }), { rootMargin: "60px" }) : null;
    items.forEach((it) => (io ? io.observe(it.cv) : (it.on = true)));
    if (!io) { running = true; requestAnimationFrame(loop); }

  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", init); else init();
})();
