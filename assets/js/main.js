/* Neural Anvil — shared site behaviour */
(() => {
  const doc = document.documentElement;

  // Page-load moment (hero headline lift)
  requestAnimationFrame(() => setTimeout(() => doc.classList.add("is-loaded"), 60));

  // When opened straight from disk (file://), folder links like "services/" need index.html
  if (location.protocol === "file:") {
    document.querySelectorAll('a[href]').forEach((a) => {
      const h = a.getAttribute("href");
      if (!/^(https?:|mailto:|tel:|#)/.test(h) && /\/$/.test(h.split("#")[0])) {
        const [path, hash] = h.split("#");
        a.setAttribute("href", path + "index.html" + (hash ? "#" + hash : ""));
      }
    });
  }

  // Optional separate Academy origin. Retain path choices and lesson anchors.
  const academyHost = "";
  window.naAcademyHost = academyHost;
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('a[href]').forEach(a=>{
      const url=new URL(a.href,location.href);
      if(!/\/app\/(?:index\.html)?$/.test(url.pathname) || url.origin!==location.origin)return;
      if(academyHost) a.href=academyHost+url.search+url.hash;
      else if(location.protocol==="file:"&&url.pathname.endsWith("/")){
        url.pathname+="index.html";a.href=url.href;
      }
    });
  });

  // Header turns solid after scrolling
  const header = document.querySelector(".site-header");
  const onScroll = () => header && header.classList.toggle("is-solid", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mobile menu
  const btn = document.querySelector(".menu-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      const open = doc.classList.toggle("menu-open");
      btn.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    });
    document.querySelectorAll(".nav-links a").forEach((a) =>
      a.addEventListener("click", () => {
        doc.classList.remove("menu-open");
        btn.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
      })
    );
  }


  // Reuse the header contact action inside the small-screen panel.
  const contact = document.querySelector(".nav-cta a");
  const links = document.querySelector(".nav-links");
  if (contact && links) {
    const item = document.createElement("li");
    item.className = "mobile-contact";
    const action = contact.cloneNode(true);
    action.addEventListener("click", () => {
      doc.classList.remove("menu-open");
      btn?.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    });
    const holder = document.createElement("div");
    holder.appendChild(action);
    item.appendChild(holder);
    links.appendChild(item);
  }

  // Education dropdown: hover on desktop; tap to open on touch screens; Esc closes
  document.querySelectorAll(".nav-links .has-menu").forEach((li) => {
    const a = li.querySelector(":scope > a");
    const set = (on) => { li.classList.toggle("open", on); a.setAttribute("aria-expanded", String(on)); };
    li.addEventListener("mouseenter", () => a.setAttribute("aria-expanded", "true"));
    li.addEventListener("mouseleave", () => set(false));
    a.addEventListener("click", (e) => {
      const touch = window.matchMedia("(hover: none)").matches;
      const mobileMenu = doc.classList.contains("menu-open");
      if (touch && !mobileMenu && !li.classList.contains("open")) { e.preventDefault(); set(true); }
    });
    document.addEventListener("click", (e) => { if (!li.contains(e.target)) set(false); });
    li.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(false); a.focus(); } });
  });

  // Opt-in reveal for a few key blocks only
  const els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && els.length) {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }),
      { threshold: 0.15 }
    );
    els.forEach((el) => io.observe(el));
  } else {
    els.forEach((el) => el.classList.add("in"));
  }

  // Highlight the current section in the nav (also covers blog posts and lessons)
  const here = location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".nav-links a").forEach((a) => {
    const path = new URL(a.href, location.href).pathname.replace(/index\.html$/, "");
    if (here === path || (a.textContent.trim()!=="Home" && path !== "/" && here.startsWith(path))) a.setAttribute("aria-current", "page");
    if (a.closest(".menu") && here.startsWith(path)) a.closest(".has-menu").classList.add("current");
  });

  // Update the local clock only while the page is visible.
  const clock=document.querySelector("[data-india]");
  if(clock){
    const india=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
    let timer;
    const syncClock=()=>{
      clearTimeout(timer);
      if(document.hidden)return;
      const now=new Date();
      clock.dateTime=now.toISOString();
      clock.textContent=india.format(now)+" IST";
      timer=setTimeout(syncClock,60000-(Date.now()%60000)+50);
    };
    syncClock();
    document.addEventListener("visibilitychange",syncClock);
  }
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&doc.classList.contains("menu-open")){
      btn.click();
      btn.focus();
    }
  });
  // Footer year
  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
