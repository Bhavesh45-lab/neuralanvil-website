/* Hero video: start only when it helps, never when it hurts.
   - Reduced motion or data-saver: keep the still poster, never download the video.
   - Plays only while the hero is on screen; pauses when scrolled away or the tab is hidden.
   - Fades in once the first frame is ready, so there's no black flash. */
(() => {
  const v = document.querySelector("[data-hero-video]");
  if (!v) return;
  const hero = v.closest(".hero");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const conn = navigator.connection || {};
  const saveData = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "");
  if (reduce || saveData) { hero.classList.add("hero-video-still"); return; }

  let visible = true, started = false;
  const tryPlay = () => {
    if (!visible || document.hidden) return;
    const p = v.play();
    if (p && p.catch) p.catch(() => hero.classList.add("hero-video-still"));
  };
  v.addEventListener("playing", () => { hero.classList.remove("hero-video-still"); hero.classList.add("hero-video-on"); });
  v.addEventListener("error", () => hero.classList.add("hero-video-still"), true);

  const start = () => {
    if (started) return;
    started = true;
    v.preload = "auto";
    v.load();
    tryPlay();
  };
  // Let the page's text and fonts land first, then fetch the video
  if (document.readyState === "complete") setTimeout(start, 300);
  else addEventListener("load", () => setTimeout(start, 300), { once: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!started) return;
      if (visible) tryPlay(); else v.pause();
    }, { threshold: 0.05 }).observe(hero);
  }
  document.addEventListener("visibilitychange", () => { if (!started) return; if (document.hidden) v.pause(); else tryPlay(); });
})();
