/* Neural Anvil — Agent Playground UI: canvas, wiring, inspector, run trace, under-the-hood views. */
(() => {
  "use strict";
  const E = window.PGEngine, L = window.NALab;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = L.esc, NS = "http://www.w3.org/2000/svg";

  const AGENTS = {
    assistant: { name: "Assistant", abbr: "AI", desc: "Picks tools, calls them and writes the answer." },
    planner: { name: "Planner", abbr: "PL", desc: "Splits a request into sub-tasks and delegates to teammates." },
    reviewer: { name: "Reviewer", abbr: "RV", desc: "Checks a draft for unsupported claims before you see it." },
  };
  const PROMPTS = [
    { q: "How many days of annual leave do I get?", tag: "📚" },
    { q: "Can I get a refund on my annual plan?", tag: "📚" },
    { q: "What were total sales in the South region in Q3?", tag: "🗄️" },
    { q: "Which product sold the most units, and what is its share of the total?", tag: "🗄️🧮" },
    { q: "What is 18% GST on ₹56,350?", tag: "🧮" },
    { q: "Explain what a vector database is", tag: "🌐" },
    { q: "Find our refund policy and then email a summary to the support team", tag: "📚✉️" },
    { q: "Remember that my team is Platform Engineering", tag: "🧠" },
    { q: "Which team am I on?", tag: "🧠" },
    { q: "What's on the cafeteria menu today?", tag: "?" },
  ];
  const TEMPLATES = {
    rag: { prompt: 0, nodes: [["a1", "agent", "assistant", "Assistant", 0.12, 0.42], ["t1", "tool", "kb", null, 0.7, 0.42]], edges: [["a1", "t1"]] },
    analyst: { prompt: 3, nodes: [["a1", "agent", "assistant", "Analyst", 0.1, 0.45], ["t1", "tool", "sql", null, 0.72, 0.12], ["t2", "tool", "calc", null, 0.72, 0.45], ["t3", "tool", "email", null, 0.72, 0.78]], edges: [["a1", "t1"], ["a1", "t2"], ["a1", "t3"]] },
    team: {
      prompt: 6,
      nodes: [["p", "agent", "planner", "Planner", 0.03, 0.4], ["r", "agent", "assistant", "Researcher", 0.4, 0.14], ["n", "agent", "assistant", "Analyst", 0.4, 0.66], ["v", "agent", "reviewer", "Reviewer", 0.03, 0.9],
        ["kb", "tool", "kb", null, 0.97, 0.0], ["w", "tool", "web", null, 0.97, 0.22], ["m", "tool", "memory", null, 0.97, 0.44], ["s", "tool", "sql", null, 0.97, 0.66], ["c", "tool", "calc", null, 0.97, 0.86], ["e", "tool", "email", null, 0.62, 1.0]],
      edges: [["p", "r"], ["p", "n"], ["p", "v"], ["r", "kb"], ["r", "w"], ["r", "m"], ["n", "s"], ["n", "c"], ["n", "e"]],
    },
    blank: { prompt: 0, nodes: [], edges: [] },
  };

  let graph = { nodes: [], edges: [] }, sel = null, seq = 1, running = false, last = null, pinnedStage = null, runCount = 0;
  const opts = { preset: "concise", temperature: 0.7, topk: 3, chunk: 40 };
  let canvas, nodesEl, edgesSvg, inspector, traceEl;

  // ---------------- canvas ----------------
  const nodeById = (id) => graph.nodes.find((n) => n.id === id);
  const info = (n) => (n.kind === "agent" ? AGENTS[n.type] : E.TOOLS[n.type]);
  function addNode(kind, type, x, y, name, id) {
    const cw = canvas && canvas.classList.contains("compact") ? Math.min(140, (canvas.clientWidth - 40) / 2) : 176;
    const n = { id: id || "n" + seq++, kind, type, name: name || (kind === "agent" ? uniqueName(AGENTS[type].name) : E.TOOLS[type].name), x, y, w: cw, h: 58 };
    graph.nodes.push(n);
    return n;
  }
  function uniqueName(base) { let n = base, i = 2; while (graph.nodes.some((x) => x.name === n)) n = `${base} ${i++}`; return n; }
  function canConnect(a, b) {
    if (!a || !b || a === b || a.kind !== "agent") return false;
    if (graph.edges.some((e) => e.from === a.id && e.to === b.id)) return false;
    if (b.kind === "agent") { // no cycles
      const seen = new Set(), stack = [b.id];
      while (stack.length) { const id = stack.pop(); if (id === a.id) return false; if (seen.has(id)) continue; seen.add(id); graph.edges.filter((e) => e.from === id).forEach((e) => stack.push(e.to)); }
      if (b.type === "planner") return false;
    }
    return true;
  }
  function connect(a, b) { if (canConnect(a, b)) { graph.edges.push({ from: a.id, to: b.id }); return true; } return false; }

  function loadTemplate(key) {
    const t = TEMPLATES[key], W = canvas.clientWidth, H = canvas.clientHeight, compact = W < 600;
    canvas.classList.toggle("compact", compact);
    const nw = compact ? Math.min(140, (W - 40) / 2) : 176, nh = compact ? 44 : 58;
    graph = { nodes: [], edges: [] }; sel = null;
    if (compact) { // two columns: agents left, tools right
      const ag = t.nodes.filter((n) => n[1] === "agent"), tl = t.nodes.filter((n) => n[1] === "tool");
      const place = (list, x) => list.forEach(([id, kind, type, name], i) => { const n = addNode(kind, type, x, 14 + ((i + 0.5) * (H - 40)) / list.length - nh / 2, name, id); n.w = nw; });
      place(ag, 10); place(tl, W - nw - 10);
    } else t.nodes.forEach(([id, kind, type, name, fx, fy]) => { const n = addNode(kind, type, 14 + fx * (W - nw - 28), 14 + fy * (H - nh - 50), name, id); n.w = nw; });
    t.edges.forEach(([a, b]) => graph.edges.push({ from: a, to: b }));
    $$("[data-template]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.template === key)));
    if (key !== "blank") $("#pg-q").value = PROMPTS[t.prompt].q;
    render(); L.track("pg_template", { key });
  }

  function render() {
    nodesEl.innerHTML = "";
    graph.nodes.forEach((n) => {
      const i = info(n), el = document.createElement("div");
      el.className = `pg-node ${n.kind}` + (sel && sel.id === n.id ? " sel" : "");
      el.dataset.id = n.id; el.tabIndex = 0; el.setAttribute("role", "button");
      el.setAttribute("aria-label", `${n.name}, ${n.kind === "agent" ? AGENTS[n.type].name + " agent" : "tool"}`);
      el.style.left = n.x + "px"; el.style.top = n.y + "px"; el.style.width = n.w + "px";
      el.innerHTML = `${isEntry(n) ? '<span class="badge">start</span>' : ""}<div class="hd"><span class="ic">${n.kind === "agent" ? i.abbr : i.icon}</span><div><b>${esc(n.name)}</b><small>${n.kind === "agent" ? esc(AGENTS[n.type].name.toLowerCase()) + " agent" : esc(i.short)}</small></div></div>
        <span class="pg-port in" aria-hidden="true"></span>${n.kind === "agent" ? '<span class="pg-port out" title="Drag to connect" aria-hidden="true"></span>' : ""}`;
      nodesEl.appendChild(el);
      n.h = el.offsetHeight;
    });
    if (!graph.nodes.length) nodesEl.innerHTML = '<div class="pg-empty-canvas">Drag an <b>&nbsp;Assistant&nbsp;</b> and a <b>&nbsp;tool&nbsp;</b> here, then connect them.</div>';
    drawEdges(); renderInspector(); renderWarnings();
  }
  function isEntry(n) { return n.kind === "agent" && !graph.edges.some((e) => e.to === n.id) && graph.nodes.filter((x) => x.kind === "agent" && !graph.edges.some((e) => e.to === x.id))[0] === n; }
  const portOut = (n) => [n.x + n.w, n.y + n.h / 2], portIn = (n) => [n.x, n.y + n.h / 2];
  const curve = ([x1, y1], [x2, y2]) => { const dx = Math.max(40, Math.abs(x2 - x1) / 2); return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`; };
  function drawEdges() {
    $$("g.e", edgesSvg).forEach((g) => g.remove());
    graph.edges.forEach((e, i) => {
      const a = nodeById(e.from), b = nodeById(e.to); if (!a || !b) return;
      const g = document.createElementNS(NS, "g"); g.setAttribute("class", "e");
      const d = curve(portOut(a), portIn(b));
      g.innerHTML = `<path class="edge-hit" d="${d}"/><path class="edge${sel && sel.edge === i ? " sel" : ""}" d="${d}" marker-end="url(#pgArrow)" data-edge="${i}"/>`;
      g.querySelector(".edge-hit").addEventListener("pointerdown", (ev) => { ev.stopPropagation(); sel = { edge: i }; render(); canvas.focus(); });
      edgesSvg.appendChild(g);
    });
  }
  function edgePath(from, to) { const i = graph.edges.findIndex((e) => e.from === from && e.to === to); return i < 0 ? null : edgesSvg.querySelector(`[data-edge="${i}"]`); }

  function renderWarnings() {
    const msg = $("[data-canvas-msg]"), w = [];
    const agents = graph.nodes.filter((n) => n.kind === "agent");
    agents.forEach((a) => {
      const out = graph.edges.filter((e) => e.from === a.id).map((e) => nodeById(e.to));
      if (a.type === "assistant" && !out.some((n) => n.kind === "tool")) w.push(`${a.name} has no tools, so it can only refuse.`);
      if (a.type === "planner" && !out.some((n) => n.kind === "agent" && n.type === "assistant")) w.push(`${a.name} has no assistants to delegate to.`);
      if (a.type === "reviewer" && !graph.edges.some((e) => e.to === a.id)) w.push(`Connect an agent → ${a.name} so it can review.`);
    });
    graph.nodes.filter((n) => n.kind === "tool" && !graph.edges.some((e) => e.to === n.id)).forEach((t) => w.push(`${t.name} isn't connected to any agent.`));
    msg.innerHTML = w.slice(0, 3).map((t) => `<span class="warn">${esc(t)}</span>`).join("");
  }

  function bindCanvas() {
    let drag = null;
    canvas.addEventListener("pointerdown", (ev) => {
      if (running) return;
      const port = ev.target.closest(".pg-port.out"), nodeEl = ev.target.closest(".pg-node");
      if (port && nodeEl) {
        const from = nodeById(nodeEl.dataset.id);
        const temp = document.createElementNS(NS, "path"); temp.setAttribute("class", "edge temp"); edgesSvg.appendChild(temp);
        drag = { mode: "wire", from, temp }; port.classList.add("on");
      } else if (nodeEl) {
        const n = nodeById(nodeEl.dataset.id);
        sel = { id: n.id }; render();
        drag = { mode: "move", n, el: nodesEl.querySelector(`[data-id="${n.id}"]`), dx: ev.clientX - n.x, dy: ev.clientY - n.y, moved: false };
      } else { sel = null; render(); return; }
      canvas.setPointerCapture(ev.pointerId); ev.preventDefault();
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      const r = canvas.getBoundingClientRect();
      if (drag.mode === "move") {
        const n = drag.n;
        n.x = Math.max(4, Math.min(r.width - n.w - 4, ev.clientX - drag.dx)); n.y = Math.max(4, Math.min(r.height - n.h - 4, ev.clientY - drag.dy));
        drag.el.style.left = n.x + "px"; drag.el.style.top = n.y + "px"; drag.moved = true; drawEdges();
      } else {
        const p = [ev.clientX - r.left, ev.clientY - r.top];
        drag.temp.setAttribute("d", curve(portOut(drag.from), p));
        $$(".pg-node.target-ok", nodesEl).forEach((x) => x.classList.remove("target-ok"));
        const t = targetAt(ev.clientX, ev.clientY);
        if (t && canConnect(drag.from, t)) nodesEl.querySelector(`[data-id="${t.id}"]`).classList.add("target-ok");
      }
    });
    const end = (ev) => {
      if (!drag) return;
      if (drag.mode === "wire") {
        drag.temp.remove();
        const t = targetAt(ev.clientX, ev.clientY);
        if (t && connect(drag.from, t)) { sel = { id: drag.from.id }; L.track("pg_connect"); }
        render();
      } else if (!drag.moved) drag.el.focus({ preventScroll: true });
      drag = null;
    };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("keydown", (ev) => {
      if (running) return;
      if ((ev.key === "Delete" || ev.key === "Backspace") && sel) { ev.preventDefault(); removeSelected(); }
    });
    nodesEl.addEventListener("keydown", (ev) => {
      const el = ev.target.closest(".pg-node"); if (!el) return;
      const n = nodeById(el.dataset.id);
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); sel = { id: n.id }; render(); nodesEl.querySelector(`[data-id="${n.id}"]`).focus(); }
      const step = ev.shiftKey ? 30 : 10, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
      if (mv) { ev.preventDefault(); n.x = Math.max(4, n.x + mv[0]); n.y = Math.max(4, n.y + mv[1]); el.style.left = n.x + "px"; el.style.top = n.y + "px"; drawEdges(); }
    });
  }
  function targetAt(x, y) {
    const el = document.elementsFromPoint(x, y).find((e) => e.classList && e.classList.contains("pg-node"));
    return el ? nodeById(el.dataset.id) : null;
  }
  function removeSelected() {
    if (!sel) return;
    if (sel.edge != null) graph.edges.splice(sel.edge, 1);
    else { graph.edges = graph.edges.filter((e) => e.from !== sel.id && e.to !== sel.id); graph.nodes = graph.nodes.filter((n) => n.id !== sel.id); }
    sel = null; render(); canvas.focus();
  }
  function freeSpot() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    for (let y = 20; y < H - 70; y += 74) for (let x = 20; x < W - 190; x += 196) {
      if (!graph.nodes.some((n) => Math.abs(n.x - x) < 170 && Math.abs(n.y - y) < 66)) return [x, y];
    }
    return [20 + Math.random() * (W - 220), 20 + Math.random() * (H - 100)];
  }

  // ---------------- palette ----------------
  function buildPalette() {
    const mk = (kind, type) => {
      const i = kind === "agent" ? AGENTS[type] : E.TOOLS[type], b = document.createElement("button");
      b.type = "button"; b.className = "pg-pal " + kind; b.dataset.kind = kind; b.dataset.type = type;
      b.innerHTML = `<span class="ic">${kind === "agent" ? i.abbr : i.icon}</span><span>${esc(i.name)}<small>${esc(kind === "agent" ? { assistant: "uses tools", planner: "delegates work", reviewer: "checks answers" }[type] : i.short)}</small></span>`;
      b.title = i.desc;
      return b;
    };
    Object.keys(AGENTS).forEach((t) => $('[data-palette="agent"]').appendChild(mk("agent", t)));
    ["kb", "web", "sql", "calc", "email", "memory"].forEach((t) => $('[data-palette="tool"]').appendChild(mk("tool", t)));
    let d = null;
    $(".pg-palette").addEventListener("pointerdown", (ev) => {
      const b = ev.target.closest(".pg-pal"); if (!b || running) return;
      d = { b, x: ev.clientX, y: ev.clientY, ghost: null }; b.setPointerCapture(ev.pointerId);
    });
    $(".pg-palette").addEventListener("pointermove", (ev) => {
      if (!d) return;
      if (!d.ghost && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 6) { d.ghost = d.b.cloneNode(true); d.ghost.classList.add("pg-ghost"); document.body.appendChild(d.ghost); }
      if (d.ghost) {
        d.ghost.style.left = ev.clientX + "px"; d.ghost.style.top = ev.clientY + "px";
        const r = canvas.getBoundingClientRect(); canvas.classList.toggle("drop-ok", ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom);
      }
    });
    const up = (ev) => {
      if (!d) return;
      const { b, ghost } = d; d = null; canvas.classList.remove("drop-ok");
      if (!ghost) return; // treated as a click
      ghost.remove(); b.dataset.dragged = "1";
      const r = canvas.getBoundingClientRect();
      if (ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) {
        const n = addNode(b.dataset.kind, b.dataset.type, Math.max(4, Math.min(r.width - 180, ev.clientX - r.left - 88)), Math.max(4, Math.min(r.height - 64, ev.clientY - r.top - 28)));
        autoWire(n); sel = { id: n.id }; render(); L.track("pg_add", { type: n.type });
      }
    };
    $(".pg-palette").addEventListener("pointerup", up); $(".pg-palette").addEventListener("pointercancel", up);
    $(".pg-palette").addEventListener("click", (ev) => {
      const b = ev.target.closest(".pg-pal"); if (!b || running) return;
      if (b.dataset.dragged) { delete b.dataset.dragged; return; }
      const [x, y] = freeSpot(), n = addNode(b.dataset.kind, b.dataset.type, x, y);
      autoWire(n); sel = { id: n.id }; render();
    });
  }
  // convenience: a new tool joins the selected agent (or the only assistant)
  function autoWire(n) {
    if (n.kind !== "tool") return;
    const s = sel && nodeById(sel.id);
    const target = s && s.kind === "agent" && s.type === "assistant" ? s : (() => { const a = graph.nodes.filter((x) => x.kind === "agent" && x.type === "assistant"); return a.length === 1 ? a[0] : null; })();
    if (target) connect(target, n);
  }

  // ---------------- inspector ----------------
  function renderInspector() {
    const n = sel && sel.id && nodeById(sel.id);
    if (sel && sel.edge != null) {
      const e = graph.edges[sel.edge], a = nodeById(e.from), b = nodeById(e.to);
      inspector.innerHTML = `<span class="role">Connection</span><h3>${esc(a.name)} → ${esc(b.name)}</h3><p>${b.kind === "tool" ? `${esc(a.name)} can call ${esc(b.name)}.` : b.type === "reviewer" ? `${esc(b.name)} reviews ${esc(a.name)}'s answers.` : `${esc(a.name)} can hand work to ${esc(b.name)}.`}</p><div class="pg-insp-actions"><button class="pg-danger" data-del>Remove connection</button></div>`;
    } else if (!n) {
      const agents = graph.nodes.filter((x) => x.kind === "agent"), tools = graph.nodes.filter((x) => x.kind === "tool");
      const entry = graph.nodes.find(isEntry);
      inspector.innerHTML = `<span class="role">Workflow</span><h3>${agents.length} agent${agents.length === 1 ? "" : "s"} · ${tools.length} tool${tools.length === 1 ? "" : "s"} · ${graph.edges.length} connection${graph.edges.length === 1 ? "" : "s"}</h3>
        <p>${entry ? `Runs start at <b>${esc(entry.name)}</b>.` : "Add an agent to start."}</p>
        <h4>How to use</h4><p>1. Drag agents and tools from the left.<br>2. Drag from an agent's <b style="color:var(--arc)">●</b> to a tool or another agent.<br>3. Pick an instruction below and press Run.<br>4. Click a node to see its system prompt and data.</p>
        <h4>Try this</h4><p>Remove the Calculator from “Analyst with tools” and run the share question. The router notices the missing tool.</p>`;
    } else if (n.kind === "agent") {
      const outs = graph.edges.filter((e) => e.from === n.id).map((e) => e.to);
      const cands = graph.nodes.filter((x) => x.id !== n.id && (x.kind === "tool" || (x.type !== "planner")));
      inspector.innerHTML = `<span class="role">${AGENTS[n.type].name} agent</span><h3>${esc(n.name)}</h3>
        <label class="sr-only" for="pg-name">Name</label><input class="input" id="pg-name" value="${esc(n.name)}" maxlength="24">
        <p>${esc(AGENTS[n.type].desc)}</p>
        <h4>System prompt sent to the model</h4><pre>${esc(E.PRESETS[opts.preset].prompt + "\n" + E.ROLE_PROMPTS[n.type])}</pre>
        <h4>Connected to</h4><div class="pg-conn">${cands.map((x) => `<label><input type="checkbox" data-conn="${x.id}" ${outs.includes(x.id) ? "checked" : ""} ${!outs.includes(x.id) && !canConnect(n, x) ? "disabled" : ""}> ${x.kind === "tool" ? E.TOOLS[x.type].icon : "🤖"} ${esc(x.name)}</label>`).join("") || "<p>Add tools to the canvas to connect them.</p>"}</div>
        <div class="pg-insp-actions"><button class="pg-danger" data-del>Remove agent</button></div>`;
      $("#pg-name", inspector).addEventListener("input", (ev) => { n.name = ev.target.value || AGENTS[n.type].name; const el = nodesEl.querySelector(`[data-id="${n.id}"] b`); if (el) el.textContent = n.name; });
      $$("[data-conn]", inspector).forEach((c) => c.addEventListener("change", () => {
        const t = nodeById(c.dataset.conn);
        if (c.checked) connect(n, t); else graph.edges = graph.edges.filter((e) => !(e.from === n.id && e.to === t.id));
        render();
      }));
    } else {
      const t = E.TOOLS[n.type], users = graph.edges.filter((e) => e.to === n.id).map((e) => nodeById(e.from).name);
      let extra = "";
      if (n.type === "kb") extra = `<h4>Vector store</h4><p>${E.kbStore.docs.length} documents → ${E.kbStore.chunks.length || "?"} chunks of ≤${opts.chunk} words. Edit documents in “Your knowledge base” below.</p>`;
      if (n.type === "web") extra = `<h4>Indexed articles</h4><p>${E.webStore.docs.map((d) => esc(d.title)).join(" · ")}</p>`;
      if (n.type === "sql") extra = `<h4>Table: sales (64 rows)</h4><table class="pg-table"><tr><th>region</th><th>product</th><th>qtr</th><th class="num">revenue (₹L)</th><th class="num">units</th></tr>${E.SALES.slice(0, 6).map((r) => `<tr><td>${r.region}</td><td>${r.product}</td><td>${r.quarter}</td><td class="num">${r.revenue}</td><td class="num">${r.units.toLocaleString("en-IN")}</td></tr>`).join("")}<tr><td colspan="5">… 58 more rows</td></tr></table>`;
      if (n.type === "memory") extra = `<h4>Remembered</h4><p>${E.memory.length ? E.memory.map((m) => "• " + esc(m.text)).join("<br>") : "Nothing yet."}</p>`;
      if (n.type === "calc") extra = `<h4>Examples</h4><p>“18% GST on ₹56,350”, “(1250 + 980) * 12”, or a share of a total found by SQL.</p>`;
      if (n.type === "email") extra = `<h4>Guardrail</h4><p>Every send pauses for your Approve or Reject in the trace. Nothing actually leaves this page.</p>`;
      inspector.innerHTML = `<span class="role">Tool</span><h3>${t.icon} ${esc(t.name)}</h3><p>${esc(t.desc)}</p>
        <h4>Description the agent reads</h4><pre>${esc(JSON.stringify({ name: n.type, description: t.desc }, null, 2))}</pre>
        <h4>Used by</h4><p>${users.length ? users.map(esc).join(", ") : "No agent yet. Connect one."}</p>${extra}
        <div class="pg-insp-actions"><button class="pg-danger" data-del>Remove tool</button></div>`;
    }
    const del = $("[data-del]", inspector); if (del) del.onclick = () => { if (!running) removeSelected(); };
  }

  // ---------------- trace ----------------
  function log(cls, label, html) {
    const d = document.createElement("div");
    d.className = "ev " + cls; d.innerHTML = `<span class="k">${label}</span>${html}`;
    traceEl.appendChild(d); traceEl.scrollTop = traceEl.scrollHeight;
    return d;
  }
  const setActive = (id, on) => { const el = nodesEl.querySelector(`[data-id="${id}"]`); if (el) el.classList.toggle("active", on); };
  function packet(from, to, back) {
    const p = edgePath(from, to); if (!p || L.reduce) return Promise.resolve();
    p.classList.add("flow");
    const len = p.getTotalLength(), dot = document.createElementNS(NS, "circle"); dot.setAttribute("r", 5); dot.setAttribute("class", "packet"); edgesSvg.appendChild(dot);
    const t0 = performance.now(), dur = 520;
    return new Promise((res) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur), pt = p.getPointAtLength((back ? 1 - k : k) * len);
        dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
        if (k < 1) requestAnimationFrame(step); else { dot.remove(); res(); }
      };
      requestAnimationFrame(step);
    });
  }
  const unflow = () => $$("path.flow", edgesSvg).forEach((p) => p.classList.remove("flow"));
  const factLine = (f) => esc(f.text) + (f.src && !f.src.tool ? ` <span style="color:var(--mute)">— ${esc(f.src.title)}</span>` : "");

  function onEvent(ev) {
    const name = (id) => (nodeById(id) || {}).name || "";
    switch (ev.type) {
      case "warn": log("warn", "heads-up", esc(ev.text)); break;
      case "agent": $$(".pg-node.active", nodesEl).forEach((x) => x.classList.remove("active")); setActive(ev.node, true); log("think", `${esc(name(ev.node))} · thought`, esc(ev.text)); break;
      case "route": {
        const rows = ev.scores.filter((s) => ev.tools.some((t) => t.type === s.tool) || ev.missing.includes(s.tool)).slice(0, 6);
        log("route", `${esc(name(ev.node))} · tool routing`, (ev.chosen.length ? `Chose ${ev.chosen.map((c) => E.TOOLS[c].icon + " " + E.TOOLS[c].name).join(" → ")}` : "No connected tool fits this request") +
          `<div class="rbars">${rows.map((s) => `<div class="rbar${s.chosen ? " on" : ""}${ev.missing.includes(s.tool) ? " miss" : ""}"><span>${E.TOOLS[s.tool].icon} ${E.TOOLS[s.tool].name}${ev.missing.includes(s.tool) ? " (not connected)" : ""}</span><i><em style="width:${Math.round(s.score * 100)}%"></em></i><span>${s.score.toFixed(2)}</span></div>`).join("")}</div>`);
        break;
      }
      case "call": {
        setActive(ev.to, true);
        if (ev.tool === "review") log("delegate", `${esc(name(ev.from))} → ${esc(name(ev.to))}`, "Sent draft answer for review");
        else log("tool", `call · ${E.TOOLS[ev.tool].icon} ${E.TOOLS[ev.tool].name}`, `<code>${esc(ev.tool)}(${esc(JSON.stringify(ev.input))})</code>`);
        packet(ev.from, ev.to);
        break;
      }
      case "result": {
        const o = ev.out;
        let html = esc(o.summary);
        if (o.sql) html += `<div class="pg-sql">${esc(o.sql)}</div>`;
        if (o.facts && o.facts.length && ev.tool !== "email") html += "<br>" + o.facts.map(factLine).join("<br>");
        log(o.error ? "err" : "obs", `observation · ${E.TOOLS[ev.tool].name}`, html);
        packet(ev.to, ev.from, true).then(() => { setActive(ev.from, false); unflow(); });
        break;
      }
      case "delegate": setActive(ev.to, true); log("delegate", "delegate", esc(ev.text)); packet(ev.from, ev.to); break;
      case "answer": log("think", `${esc(name(ev.node))} · draft answer`, esc(ev.text.length > 220 ? ev.text.slice(0, 220) + "…" : ev.text)); break;
      case "review": log("review", `${esc(name(ev.node))} · ${ev.verdict}`, ev.checks.map((c) => `<span class="ck${c.ok ? "" : " no"}">${c.ok ? "✓" : "✕"} ${esc(c.text)}</span>`).join("")); unflow(); break;
      case "stage": markStage(ev.name); break;
      case "final": renderAnswer(ev); break;
    }
  }
  function approveGate(draft) {
    const d = log("gate", "approval required · ✉️ Email", `Send this email?<div class="pg-email"><b>To:</b> ${esc(draft.to)}\n<b>Subject:</b> ${esc(draft.subject)}\n\n${esc(draft.body)}</div><div class="acts"><button class="ok" type="button">Approve &amp; send</button><button type="button">Reject</button></div>`);
    const [ok, no] = d.querySelectorAll("button");
    ok.focus({ preventScroll: true });
    return new Promise((res) => {
      ok.onclick = () => { d.querySelector(".acts").outerHTML = '<div style="margin-top:.4rem;font-weight:600">✓ Approved by you</div>'; res(true); };
      no.onclick = () => { d.querySelector(".acts").outerHTML = '<div style="margin-top:.4rem;font-weight:600">✕ Rejected by you</div>'; res(false); };
    });
  }

  function richText(text) { return esc(text).replace(/\[(\d+)\]/g, "<sup>[$1]</sup>"); }
  function renderAnswer(r) {
    $("[data-answer]").innerHTML = `<p class="txt">${richText(r.text)}</p>` +
      (r.sources.length ? `<ol class="srcs">${r.sources.map((s, i) => `<li><b>[${i + 1}]</b>${esc(s.title)} · ${esc(s.store)} · similarity ${s.score.toFixed(2)}</li>`).join("")}</ol>` : "") +
      `<p class="meta">${E.PRESETS[opts.preset].label} prompt · temperature ${opts.temperature.toFixed(1)} · top-k ${opts.topk} · ${Math.round(r.ms)} ms · ${E.Embedder.mode === "minilm" ? "MiniLM" : "hashed"} embeddings</p>`;
  }

  // ---------------- under the hood ----------------
  const STAGES = ["prompt", "tokens", "embedding", "route", "retrieval", "augment", "generate"];
  function resetStages() { $$("[data-stage]").forEach((b) => b.classList.remove("done", "lit", "cur", "skip")); }
  function markStage(name) {
    const b = $(`[data-stage="${name}"]`); if (!b) return;
    $$("[data-stage].lit").forEach((x) => x.classList.remove("lit"));
    b.classList.add("done", "lit");
    if (!pinnedStage) showStage(name);
  }
  function showStage(name) {
    $$("[data-stage]").forEach((b) => b.classList.toggle("cur", b.dataset.stage === name));
    const view = $("[data-stage-view] .panel-body"), st = last && last.stage;
    if (!st) { view.innerHTML = '<p class="pg-empty">Run an instruction, then click a step.</p>'; return; }
    const R = RENDER[name]; view.innerHTML = ""; R(view, st);
  }
  const RENDER = {
    prompt(v, st) {
      v.innerHTML = `<h3>1 · Your prompt</h3><p class="expl">Everything starts as plain text: your instruction, plus a system prompt you never see that sets the assistant's behaviour.</p>
        <div class="pg-two"><div><h4 class="pg-sub">Instruction</h4><pre class="pg-prompt-view"><span class="user">${esc(st.prompt.task)}</span></pre></div>
        <div><h4 class="pg-sub">System prompt · ${esc(E.PRESETS[st.prompt.preset].label)}</h4><pre class="pg-prompt-view"><span class="system">${esc(E.PRESETS[st.prompt.preset].prompt)}</span></pre></div></div>
        <ul class="pg-notes"><li>Temperature ${st.prompt.temperature.toFixed(1)}: how adventurous word choice is.</li><li>Top-k ${st.prompt.topk}: how many passages the vector search may return.</li></ul>`;
    },
    tokens(v, st) {
      const t = st.tokens;
      v.innerHTML = `<h3>2 · Tokens</h3><p class="expl">Models don't read words; they read tokens. ${t.real ? "This is MiniLM's real WordPiece tokenizer:" : "Approximate WordPiece split (the real tokenizer loads with MiniLM):"} common words are one token, rarer words are split into pieces marked <code>##</code>, and <code>[CLS]</code>/<code>[SEP]</code> mark the start and end. Each token maps to an ID in a ${t.real ? "30,522" : "~30,000"}-entry vocabulary.</p>
        <div class="pg-toks">${t.tokens.map((x, i) => `<span class="pg-tok" style="--h:${(i * 47) % 360};animation-delay:${Math.min(i, 30) * 20}ms">${esc(x)}<small>${t.ids[i]}</small></span>`).join("")}</div>
        <ul class="pg-notes"><li>${t.tokens.length} tokens for ${st.prompt.task.length} characters.</li><li>API pricing and context limits are counted in tokens, not words.</li></ul>`;
    },
    embedding(v, st) {
      const vec = st.embedding.vec;
      v.innerHTML = `<h3>3 · Embedding</h3><p class="expl">The tokens pass through the embedding model and come out as one vector of ${vec.length} numbers, its “meaning fingerprint”. Each cell below is one dimension: blue is negative, gold is positive. Similar meanings produce similar patterns.</p>
        <canvas class="pg-vec" aria-label="Embedding vector heat strip"></canvas>
        <p class="pg-vecnums">Strongest dimensions: ${vec.map((x, i) => [i, x]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6).map(([i, x]) => `d${i}=${x.toFixed(3)}`).join(" · ")} · first values [${vec.slice(0, 4).map((x) => x.toFixed(4)).join(", ")}, …]</p>
        <ul class="pg-notes"><li>${st.embedding.mode === "minilm" ? "all-MiniLM-L6-v2, running in your browser" : "Hashed bag-of-words embedding (offline fallback while MiniLM is unavailable)"} · computed in ${Math.max(1, Math.round(st.embedding.ms))} ms.</li><li>The vector is normalised to length 1, so cosine similarity is a simple dot product.</li></ul>`;
      const c = $("canvas", v), { ctx, w, h } = L.fit(c), cw = w / vec.length, mx = Math.max(...vec.map(Math.abs));
      vec.forEach((x, i) => { const k = x / mx; ctx.fillStyle = k >= 0 ? `rgba(212,175,106,${Math.abs(k)})` : `rgba(31,168,255,${Math.abs(k)})`; ctx.fillRect(i * cw, 0, Math.ceil(cw), h); });
    },
    route(v, st) {
      const r = st.route;
      if (!r) { v.innerHTML = "<h3>4 · Tool routing</h3><p class='expl'>No routing happened in this run.</p>"; return; }
      v.innerHTML = `<h3>4 · Tool routing · ${esc(r.agent)}</h3><p class="expl">This is the “agentic” part. The agent compares the request with each tool's description (embedding similarity) plus simple signals like numbers or words like “email”. Tools above 0.45 get called, in a sensible order.</p>
        <table class="pg-hits"><tr><th>Tool</th><th>Meaning match</th><th>Signal bonus</th><th>Score</th><th></th></tr>
        ${r.scores.map((s) => `<tr class="${s.chosen ? "kept" : "cut"}"><td>${E.TOOLS[s.tool].icon} ${E.TOOLS[s.tool].name}</td><td>${s.sem.toFixed(2)}</td><td>${s.rule ? "+" + s.rule.toFixed(2) : "–"}</td><td>${s.score.toFixed(2)}<span class="bar"><em style="width:${Math.round(s.score * 100)}%"></em></span></td><td>${s.chosen ? "✓ called" : r.missing.includes(s.tool) ? "⚠ not connected" : ""}</td></tr>`).join("")}</table>
        <ul class="pg-notes"><li>Request: “${esc(r.task)}”</li>${r.missing.length ? `<li>Missing capability: connect ${r.missing.map((m) => E.TOOLS[m].name).join(", ")} to answer this fully.</li>` : ""}<li>Real frameworks let the LLM itself pick from tool descriptions; the idea is the same.</li></ul>`;
    },
    retrieval(v, st) {
      const rt = st.retrieval;
      if (!rt) { v.innerHTML = "<h3>5 · Vector search</h3><p class='expl'>No knowledge tool was called in this run, so nothing was retrieved. Try a policy question with the 📚 Knowledge base connected.</p>"; $('[data-stage="retrieval"]').classList.add("skip"); return; }
      const shown = rt.hits.slice(0, Math.max(6, rt.k));
      v.innerHTML = `<h3>5 · Vector search · ${esc(rt.store)}</h3><p class="expl">The question's vector is compared with every chunk in the store (${rt.nChunks} chunks of ≤${rt.chunkWords} words). The top ${rt.k} are candidates; only those above the similarity threshold (${rt.thr.toFixed(2)}) are trusted as evidence.</p>
        <div class="pg-two"><canvas class="pg-map" aria-label="2D projection of chunks and the query"></canvas>
        <table class="pg-hits"><tr><th>#</th><th>Chunk</th><th>Cosine</th></tr>
        ${shown.map((h, i) => { const kept = rt.kept.includes(h); const row = `<tr class="${kept ? "kept" : "cut"}"><td>${i + 1}</td><td>${esc(h.c.label)}<br><span style="color:var(--mute)">${esc(h.c.text.slice(0, 90))}…</span></td><td>${h.s.toFixed(3)}<span class="bar"><em style="width:${Math.max(2, Math.round(Math.max(0, h.s) * 100))}%"></em></span></td></tr>`; return row + (i === rt.k - 1 ? `<tr class="thr"><td colspan="3"></td></tr>` : ""); }).join("")}
        </table></div>
        <ul class="pg-notes"><li>${rt.kept.length} chunk(s) kept · search took ${Math.max(1, Math.round(rt.ms))} ms.</li><li>Change “Top-k” or “Chunk size” and run again to see the effect.</li></ul>`;
      drawMap($("canvas", v), rt);
    },
    augment(v, st) {
      const a = st.augment;
      if (!a) { v.innerHTML = "<h3>6 · Augment</h3><p class='expl'>Not reached in this run.</p>"; return; }
      v.innerHTML = `<h3>6 · Augmented prompt</h3><p class="expl">Retrieved passages and tool results are pasted into the prompt, between the system rules and your question. This exact text is what a language model would receive: about ${a.tokens} tokens.</p>
        <pre class="pg-prompt-view">${a.parts.map(([k, t]) => `<span class="${k}"><span class="lbl">${{ system: "SYSTEM", context: "CONTEXT (retrieved)", tools: "TOOL RESULTS", user: "USER" }[k]}</span>\n${esc(t)}\n\n</span>`).join("")}</pre>`;
    },
    generate(v, st) {
      const g = st.generate;
      if (!g) { v.innerHTML = "<h3>7 · Generate</h3><p class='expl'>Not reached in this run.</p>"; return; }
      v.innerHTML = `<h3>7 · Generate · ${esc(g.agent)}</h3><p class="expl">The model writes the answer token by token, following the system prompt. In this playground the wording is assembled only from the evidence above, so you can trace every sentence; the system prompt and temperature still shape it.</p>
        <div class="pg-answer"><p class="txt">${richText(g.text)}</p></div>
        <ul class="pg-notes">${g.notes.map((n) => `<li>${esc(n)}</li>`).join("")}<li>Try “Compare all system prompts” to see the same evidence written four ways.</li></ul>`;
    },
  };
  function drawMap(canvasEl, rt) {
    const { ctx, w, h } = L.fit(canvasEl, 4 / 3);
    if (!rt.space) { ctx.fillStyle = "#8592a6"; ctx.fillText("Too few chunks to project", 12, 20); return; }
    const pts = rt.space.pts, q = rt.space.proj(rt.qv);
    const xs = pts.map((p) => p[0]).concat(q[0]), ys = pts.map((p) => p[1]).concat(q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 30;
    const X = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (w - 2 * pad), Y = (y) => pad + ((y - y0) / (y1 - y0 || 1)) * (h - 2 * pad);
    const keptIdx = new Set(rt.kept.map((k) => k.i)), topIdx = new Set(rt.hits.slice(0, rt.k).map((k) => k.i));
    rt.hits.slice(0, rt.k).forEach((hh) => { const p = pts[hh.i]; ctx.strokeStyle = keptIdx.has(hh.i) ? "rgba(31,168,255,.8)" : "rgba(130,146,166,.35)"; ctx.lineWidth = keptIdx.has(hh.i) ? 2 : 1; ctx.setLineDash(keptIdx.has(hh.i) ? [] : [3, 3]); ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[1])); ctx.lineTo(X(p[0]), Y(p[1])); ctx.stroke(); });
    ctx.setLineDash([]); ctx.font = "600 9.5px Manrope, system-ui"; ctx.textAlign = "center";
    pts.forEach((p, i) => {
      const k = keptIdx.has(i), t = topIdx.has(i);
      ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), k ? 5.5 : 3.5, 0, 7); ctx.fillStyle = k ? "#1fa8ff" : t ? "#8592a6" : "rgba(196,206,220,.35)"; ctx.fill();
      if (k || t) { ctx.textAlign = "left"; ctx.fillStyle = k ? "#f4f7fb" : "#8592a6"; ctx.fillText(rt.hits.find((hh) => hh.i === i).c.label.slice(0, 26), X(p[0]) + 8, Y(p[1]) + 3 + (i % 2 ? 9 : -3)); }
    });
    ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), 7, 0, 7); ctx.fillStyle = "#d4af6a"; ctx.shadowColor = "#d4af6a"; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
    ctx.textAlign = "right"; ctx.fillStyle = "#f3dfb4"; ctx.fillText("your question", X(q[0]) - 11, Y(q[1]) + 4);
  }

  // ---------------- run ----------------
  async function run(task) {
    task = (task || "").trim(); if (!task || running) return;
    running = true; runCount++;
    const btn = $("[data-run]"); btn.disabled = true; btn.innerHTML = "Running…";
    traceEl.innerHTML = ""; $("[data-compare-out]").hidden = true;
    $("[data-answer]").innerHTML = '<p class="pg-empty caret-blink">Working</p>';
    resetStages(); pinnedStage = null; last = { stage: null };
    $$(".pg-node", nodesEl).forEach((x) => x.classList.remove("active", "err"));
    E.kbStore.setChunkWords(opts.chunk);
    L.track("pg_run", { preset: opts.preset });
    const t0 = performance.now();
    try {
      const out = await E.run(graph, task, { ...opts, seed: runCount * 7919 }, {
        emit: (ev) => { if (ev.stage) last.stage = ev.stage; onEvent(ev); },
        approve: approveGate,
        pause: (ms) => L.sleep(L.reduce ? 0 : ms),
      });
      if (out) { last = out; showStage(pinnedStage || "generate"); }
      else $("[data-answer]").innerHTML = '<p class="pg-empty">Nothing ran. See the heads-up in the trace.</p>';
      $("[data-trace-meta]").textContent = out ? `${traceEl.children.length} steps · ${Math.round(performance.now() - t0)} ms` : "";
    } catch (err) {
      console.error(err); log("err", "error", esc(err.message || String(err)));
    } finally {
      running = false; btn.disabled = false; btn.innerHTML = 'Run <span aria-hidden="true">▶</span>';
      $$(".pg-node", nodesEl).forEach((x) => x.classList.remove("active")); unflow();
      renderInspector();
    }
  }

  function compare() {
    if (!last || !last.stage || !last.stage.final) { log("warn", "heads-up", "Run an instruction first, then compare."); return; }
    const facts = last.stage.final.facts, drift = last.stage.drift || null, out = $("[data-compare-out]");
    out.innerHTML = Object.entries(E.PRESETS).map(([k, p], i) => {
      const seed = 99 + i; let s = seed;
      const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const g = E.generate({ preset: k, temperature: opts.temperature, facts, drift, rand });
      return `<article><h4>${esc(p.label)}</h4><p class="sp">“${esc(p.prompt)}”</p><p class="txt">${richText(g.text)}</p></article>`;
    }).join("");
    out.hidden = false; out.scrollIntoView({ behavior: L.reduce ? "auto" : "smooth", block: "nearest" });
    L.track("pg_compare");
  }

  // ---------------- knowledge base editor ----------------
  function renderDocs() {
    $("[data-docs]").innerHTML = E.kbStore.docs.map((d, i) => `<li class="${d.user ? "user" : ""}"><span>${esc(d.title)} <small>· ${d.text.split(/\s+/).length} words</small></span>${d.user ? `<button type="button" data-rm="${i}" aria-label="Remove ${esc(d.title)}">✕</button>` : ""}</li>`).join("");
    $$("[data-rm]").forEach((b) => (b.onclick = () => { E.kbStore.removeDoc(+b.dataset.rm); renderDocs(); }));
  }

  // ---------------- init ----------------
  function init() {
    canvas = $("[data-canvas]"); nodesEl = $("[data-nodes]"); edgesSvg = $("[data-edges]"); inspector = $("[data-inspector]"); traceEl = $("[data-trace]");
    buildPalette(); bindCanvas();
    $$("[data-template]").forEach((b) => (b.onclick = () => { if (!running) loadTemplate(b.dataset.template); }));
    const pr = $("[data-prompts]");
    PROMPTS.forEach((p) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.innerHTML = `${esc(p.q)}<small>${p.tag}</small>`; b.onclick = () => { $("#pg-q").value = p.q; run(p.q); }; pr.appendChild(b); });
    $("[data-run-form]").addEventListener("submit", (e) => { e.preventDefault(); run($("#pg-q").value); });
    $$("[data-opt]").forEach((inp) => inp.addEventListener("input", () => {
      const k = inp.dataset.opt; opts[k] = k === "preset" ? inp.value : parseFloat(inp.value);
      const out = $(`[data-out="${k}"]`);
      if (out) out.textContent = k === "temperature" ? opts[k].toFixed(1) : k === "chunk" ? `${opts.chunk} words` : String(opts[k]);
      if (k === "preset") renderInspector();
    }));
    $("[data-compare]").onclick = compare;
    $$("[data-stage]").forEach((b) => (b.onclick = () => { pinnedStage = b.dataset.stage; showStage(b.dataset.stage); }));
    $("[data-adddoc]").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      E.kbStore.addDoc(f.title.value.trim(), f.text.value.trim()); f.reset(); renderDocs();
      $("#pg-q").focus(); L.track("pg_add_doc");
    });
    renderDocs();
    const st = $("[data-model]");
    E.Embedder.on((em) => { st.textContent = em.status; st.className = "status pg-model" + (em.loading ? " is-loading" : em.mode === "hash" ? " is-off" : ""); });
    E.Embedder.load();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { const W = canvas.clientWidth, H = canvas.clientHeight; graph.nodes.forEach((n) => { n.x = Math.min(n.x, W - n.w - 4); n.y = Math.min(n.y, H - n.h - 4); }); render(); }, 150); });
    loadTemplate("rag");
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", init); else init();
})();
