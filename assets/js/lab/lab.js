/* Neural Anvil Lab — shared runtime.
   Demos register an init function; each one starts only when its panel
   first comes near the viewport, and can pause itself when off-screen. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const registry = new Map();
  const started = new Set();

  const Lab = {
    reduce,
    register(name, init) {
      registry.set(name, init);
      const el = document.querySelector(`[data-demo="${name}"]`);
      if (el) watch(el, name);
    },
    // Visibility helper: calls cb(true|false) as the element enters/leaves view
    onVisible(el, cb) {
      if (!("IntersectionObserver" in window)) { cb(true); return; }
      new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { threshold: 0.05 }).observe(el);
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    // Sharp canvas sized to its CSS box
    fit(canvas, ratio) {
      
      const w = canvas.clientWidth || canvas.parentElement.clientWidth;
      const h = ratio ? w / ratio : (canvas.clientHeight || w);
      const dpr=Math.min(3,Math.max(1.25,devicePixelRatio||1),Math.sqrt(3500000/(w*h)));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      if(w&&h)ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
      return { ctx, w, h };
    },
    esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
    // Seeded RNG so demos are reproducible
    rng(seed = 1) {
      let s = seed >>> 0;
      return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    },
    gauss(rand) { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
    track(name, detail) { try { window.gtag && window.gtag("event", "lab_" + name, detail || {}); } catch (e) { /* analytics optional */ } },
  };
  window.NALab = Lab;

  function watch(el, name) {
    const start = () => {
      if (started.has(name)) return;
      started.add(name);
      try { registry.get(name)(el); } catch (err) { console.error("[lab]", name, err); }
    };
    if (!("IntersectionObserver" in window)) return start();
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
    }, { rootMargin: "400px 0px" });
    io.observe(el);
  }

  // Highlight the demo in view in the sticky index
  addEventListener("DOMContentLoaded", () => {
    const links = [...document.querySelectorAll(".lab-index a")];
    if (!links.length || !("IntersectionObserver" in window)) return;
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.remove("is-active"));
        const a = byId.get(e.target.id);
        if (a) {
          a.classList.add("is-active");
          const ul = a.closest("ul");
          ul.scrollTo({ left: a.offsetLeft - ul.clientWidth / 2 + a.offsetWidth / 2, behavior: reduce ? "auto" : "smooth" });
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll(".demo[id]").forEach((s) => io.observe(s));
  });
})();
