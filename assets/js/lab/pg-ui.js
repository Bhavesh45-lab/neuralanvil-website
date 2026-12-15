/* Neural Anvil — Agent Playground UI, laid out like a workflow editor (n8n style):
   top bar · left rail · pan/zoom canvas with nodes and wires · nodes panel ·
   node details view (input | parameters | output) · chat + logs dock · executions. */
(() => {
  "use strict";
  const E = window.PGEngine, L = window.NALab;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = L.esc, NS = "http://www.w3.org/2000/svg";

  // ---------------- catalogue ----------------
  const AGENTS = {
    assistant: { name: "Assistant", icon: "🤖", tag: "AI Agent", desc: "Reads the request, picks tools, calls them and writes the answer." },
    planner: { name: "Planner", icon: "🧭", tag: "AI Agent · planner", desc: "Splits a request into sub-tasks and hands each to the teammate whose tools fit." },
    reviewer: { name: "Reviewer", icon: "🛡️", tag: "Guardrail · rule checks", desc: "Checks a draft for unsupported numbers, missing citations, drift and unapproved actions." },
  };
  const MODEL = { name: "Chat Model", icon: "✨", short: "simulated LLM" };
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
    rag: { label: "RAG assistant", hint: "One agent + a vector knowledge base", prompt: 0, nodes: [["a1", "agent", "assistant", "Assistant"], ["t1", "tool", "kb"]], edges: [["a1", "t1"]] },
    analyst: { label: "Analyst with tools", hint: "SQL, calculator and email with approval", prompt: 3, nodes: [["a1", "agent", "assistant", "Analyst"], ["t1", "tool", "sql"], ["t2", "tool", "calc"], ["t3", "tool", "email"]], edges: [["a1", "t1"], ["a1", "t2"], ["a1", "t3"]] },
    team: {
      label: "Multi-agent team", hint: "Planner delegates, a reviewer checks", prompt: 6,
      nodes: [["p", "agent", "planner", "Planner"], ["r", "agent", "assistant", "Researcher"], ["n", "agent", "assistant", "Analyst"], ["v", "agent", "reviewer", "Reviewer"],
        ["m", "tool", "memory"], ["kb", "tool", "kb"], ["w", "tool", "web"], ["s", "tool", "sql"], ["c", "tool", "calc"], ["e", "tool", "email"]],
      edges: [["p", "r"], ["p", "n"], ["p", "v"], ["r", "m"], ["r", "kb"], ["r", "w"], ["n", "s"], ["n", "c"], ["n", "e"]],
    },
    blank: { label: "Blank canvas", hint: "Start from the chat trigger", prompt: 0, nodes: [], edges: [] },
  };
  const G = { TW: 96, AW: 232, AH: 84, SD: 64, COL: 400, SUBY: 104, SUBX: 92, BLOCK: 318 };

  // ---------------- state ----------------
  let graph = { nodes: [], edges: [] }, sel = null, seq = 1, running = false, runCount = 0, tpl = "rag";
  let view = { x: 0, y: 0, k: 1 }, panelCtx = null, ndvNode = null, cur = null, logSel = null;
  const runs = [], ioView = { input: "visual", output: "visual" };
  const opts = { preset: "concise", temperature: 0.7, topk: 3, chunk: 40 };
  let nx, canvas, world, nodesEl, svg, panel, ndv, chatEl, logsEl, detailEl, chatIn;

  const byId = (id) => graph.nodes.find((n) => n.id === id);
  const trigger = () => byId("trigger");
  const isModelId = (id) => /::model$/.test(id);
  const ownerOf = (id) => byId(id.replace(/::model$/, ""));
  const hasModel = (n) => n.kind === "agent" && n.type !== "reviewer";
  const info = (n) => (n.kind === "agent" ? AGENTS[n.type] : n.kind === "tool" ? E.TOOLS[n.type] : null);
  const iconOf = (id) => (id === "trigger" ? "💬" : isModelId(id) ? MODEL.icon : (info(byId(id)) || {}).icon || "•");
  const nameOf = (id) => (id === "trigger" ? "When chat message received" : isModelId(id) ? `${MODEL.name} · ${(ownerOf(id) || {}).name || ""}` : (byId(id) || {}).name || "");

  // ---------------- graph edits ----------------
  function uniqueName(base) { let n = base, i = 2; while (graph.nodes.some((x) => x.name === n)) n = `${base} ${i++}`; return n; }
  function addNode(kind, type, x, y, name, id) {
    const n = { id: id || "n" + seq++, kind, type, name: name || (kind === "agent" ? uniqueName(AGENTS[type].name) : E.TOOLS[type].name), x, y };
    if (hasModel(n)) { n.mx = x + G.AW * 0.18 - G.SD / 2; n.my = y + G.AH + G.SUBY; }
    graph.nodes.push(n);
    return n;
  }
  function canConnect(a, b) {
    if (!a || !b || a === b || a.kind !== "agent" || b.kind === "trigger") return false;
    if (graph.edges.some((e) => e.from === a.id && e.to === b.id)) return false;
    if (b.kind === "tool" && a.type === "reviewer") return false;
    if (b.kind === "agent") {
      if (b.type === "planner") return false;
      const seen = new Set(), stack = [b.id];
      while (stack.length) { const id = stack.pop(); if (id === a.id) return false; if (seen.has(id)) continue; seen.add(id); graph.edges.filter((e) => e.from === id).forEach((e) => stack.push(e.to)); }
    }
    return true;
  }
  function connect(a, b) { if (canConnect(a, b)) { graph.edges.push({ from: a.id, to: b.id }); return true; } return false; }
  const roots = () => graph.nodes.filter((n) => n.kind === "agent" && !graph.edges.some((e) => e.to === n.id));
  const entryAgent = () => roots()[0] || null;
  const childAgents = (id) => graph.edges.filter((e) => e.from === id).map((e) => byId(e.to)).filter((n) => n && n.kind === "agent");
  const childTools = (id) => graph.edges.filter((e) => e.from === id).map((e) => byId(e.to)).filter((n) => n && n.kind === "tool");

  function removeSelected() {
    if (!sel || running) return;
    if (sel.edge != null) graph.edges.splice(sel.edge, 1);
    else if (sel.id && sel.id !== "trigger") {
      const id = isModelId(sel.id) ? null : sel.id;
      if (!id) { flash("The Chat Model belongs to its agent. Delete the agent to remove it."); return; }
      graph.edges = graph.edges.filter((e) => e.from !== id && e.to !== id); graph.nodes = graph.nodes.filter((n) => n.id !== id);
    }
    sel = null; render(); canvas.focus({ preventScroll: true });
  }

  function issuesOf(n) {
    if (n.kind === "agent") {
      if (n.type === "assistant" && !childTools(n.id).length) return "No tools connected, so it can only refuse.";
      if (n.type === "planner" && !childAgents(n.id).some((x) => x.type === "assistant") && !childTools(n.id).length) return "Connect assistants (or tools) for it to delegate to.";
      if (n.type === "reviewer" && !graph.edges.some((e) => e.to === n.id)) return "Connect an agent's output here so it has something to review.";
      const r = roots(); if (r.length > 1 && r[0] !== n && r.includes(n)) return "Not reachable from the trigger. Connect an agent's output to it.";
    }
    if (n.kind === "tool" && !graph.edges.some((e) => e.to === n.id)) return "Not connected to any agent.";
    return "";
  }

  // ---------------- layout (tidy up) ----------------
  function layout() {
    const agents = graph.nodes.filter((n) => n.kind === "agent");
    const depth = new Map();
    const visit = (n, d) => { if ((depth.get(n.id) ?? -1) >= d) return; depth.set(n.id, d); childAgents(n.id).forEach((c) => visit(c, d + 1)); };
    roots().forEach((r) => visit(r, 0));
    agents.forEach((a) => { if (!depth.has(a.id)) depth.set(a.id, 0); });
    const maxWork = Math.max(0, ...agents.filter((a) => a.type !== "reviewer").map((a) => depth.get(a.id)));
    agents.forEach((a) => { if (a.type === "reviewer") depth.set(a.id, Math.max(depth.get(a.id), maxWork + 1)); });
    const cols = [];
    agents.forEach((a) => { const d = depth.get(a.id); (cols[d] = cols[d] || []).push(a); });
    const placed = new Set();
    cols.forEach((col, d) => {
      const tall = (a) => (hasModel(a) || childTools(a.id).length ? G.BLOCK : G.AH + 70);
      const total = col.reduce((s, a) => s + tall(a), 0);
      let y = -total / 2;
      col.forEach((a) => {
        a.x = 200 + d * G.COL; a.y = y + (tall(a) === G.BLOCK ? 0 : 35);
        const subs = [];
        if (hasModel(a)) subs.push({ model: true });
        childTools(a.id).filter((t) => !placed.has(t.id)).sort((p, q) => (p.type === "memory" ? -1 : q.type === "memory" ? 1 : 0)).forEach((t) => subs.push(t));
        const cx = a.x + G.AW / 2, sy = a.y + G.AH + G.SUBY;
        subs.forEach((s, i) => {
          const x = cx + (i - (subs.length - 1) / 2) * G.SUBX - G.SD / 2;
          if (s.model) { a.mx = x; a.my = sy; } else { s.x = x; s.y = sy; placed.add(s.id); }
        });
        y += tall(a);
      });
    });
    const loose = graph.nodes.filter((n) => n.kind === "tool" && !placed.has(n.id));
    const bottom = Math.max(140, ...graph.nodes.filter((n) => n.kind !== "trigger").map((n) => n.y + 220));
    loose.forEach((t, i) => { t.x = 200 + i * G.SUBX; t.y = bottom; });
    const tr = trigger(), en = entryAgent();
    tr.x = 0; tr.y = en ? en.y + G.AH / 2 - G.TW / 2 : -G.TW / 2;
  }

  function loadTemplate(key) {
    const t = TEMPLATES[key]; tpl = key;
    graph = { nodes: [], edges: [] }; sel = null;
    graph.nodes.push({ id: "trigger", kind: "trigger", type: "chat", name: "When chat message received", x: 0, y: 0 });
    t.nodes.forEach(([id, kind, type, name]) => addNode(kind, type, 0, 0, name, id));
    t.edges.forEach(([a, b]) => graph.edges.push({ from: a, to: b }));
    layout();
    $("[data-wf-name]").value = t.label;
    if (key !== "blank") chatIn.value = PROMPTS[t.prompt].q;
    cur = null; logSel = null; render(); renderLogs(); renderDetail(); chatIntro(); fit(false);
    $$("[data-template]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.template === key)));
    L.track("pg_template", { key });
  }

  // ---------------- view: pan / zoom ----------------
  function apply(animate) {
    world.style.transition = animate && !L.reduce ? "transform .35s cubic-bezier(.2,.7,.2,1)" : "none";
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
    canvas.style.setProperty("--g", `${24 * view.k}px`);
    canvas.style.backgroundPosition = `${view.x}px ${view.y}px`;
    canvas.style.setProperty("--k", view.k);
  }
  function bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
    graph.nodes.forEach((n) => {
      if (n.kind === "trigger") add(n.x, n.y, G.TW + (entryAgent() ? 0 : 150), G.TW + 40);
      else if (n.kind === "agent") { add(n.x, n.y, G.AW + 60, G.AH + 60); if (hasModel(n)) add(n.mx, n.my, G.SD, G.SD + 40); }
      else add(n.x - 20, n.y, G.SD + 40, G.SD + 44);
    });
    return { x0, y0, x1, y1 };
  }
  function fit(animate = true) {
    const W = canvas.clientWidth, H = canvas.clientHeight, b = bounds();
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const k = Math.max(0.3, Math.min(1.05, (W - 60) / bw, (H - 130) / bh));
    view = { k, x: (W - bw * k) / 2 - b.x0 * k, y: (H - 70 - bh * k) / 2 - b.y0 * k + 6 };
    apply(animate);
  }
  function zoomAt(f, cx, cy) {
    const k = Math.max(0.25, Math.min(2, view.k * f)); if (cx == null) { cx = canvas.clientWidth / 2; cy = canvas.clientHeight / 2; }
    view.x = cx - ((cx - view.x) * k) / view.k; view.y = cy - ((cy - view.y) * k) / view.k; view.k = k; apply(true);
  }
  const toWorld = (cx, cy) => { const r = canvas.getBoundingClientRect(); return [(cx - r.left - view.x) / view.k, (cy - r.top - view.y) / view.k]; };

  // ---------------- render nodes ----------------
  const stOf = (id) => (cur && cur.status[id]) || "";
  function nodeHTML(n) {
    const st = stOf(n.id), issue = issuesOf(n), selc = sel && sel.id === n.id ? " sel" : "";
    const tb = `<div class="nx-tb" role="toolbar"><button type="button" data-act="run" title="Execute workflow" aria-label="Execute workflow">▶</button><button type="button" data-act="open" title="Open node" aria-label="Open ${esc(n.name)}">⚙</button>${n.kind !== "trigger" ? `<button type="button" data-act="del" title="Delete" aria-label="Delete ${esc(n.name)}">🗑</button>` : ""}</div>`;
    const badge = `<span class="nx-ok" aria-hidden="true">✓</span>${issue ? `<span class="nx-issue" title="${esc(issue)}" aria-label="Issue: ${esc(issue)}">!</span>` : ""}`;
    const items = cur && cur.items[n.id] != null ? `<span class="nx-items">${cur.items[n.id]} item${cur.items[n.id] === 1 ? "" : "s"}</span>` : "";
    const common = `data-id="${n.id}" tabindex="0" role="button" style="left:${n.x}px;top:${n.y}px"`;
    if (n.kind === "trigger") {
      const empty = !entryAgent();
      return `<div class="nx-node trig${st ? " st-" + st : ""}${selc}" ${common} aria-label="Trigger: when chat message received">
        <div class="box"><span class="ico">💬</span><span class="bolt" aria-hidden="true">⚡</span></div>${badge}${tb}
        <span class="port out" data-port="main" aria-hidden="true"></span>
        <div class="lbl"><b>When chat message received</b></div>
        ${empty ? `<button type="button" class="nx-first" data-stub="trigger"><span>+</span>Add first step</button>` : ""}</div>`;
    }
    if (n.kind === "agent") {
      const i = AGENTS[n.type], tools = childTools(n.id), mem = tools.some((t) => t.type === "memory");
      const subs = hasModel(n) ? `<span class="dport" data-port="model" style="left:18%" aria-hidden="true"></span><span class="plbl" style="left:18%">Chat Model<i>*</i></span>
        <span class="dport" data-port="memory" style="left:50%" title="Connect memory"></span><span class="plbl" style="left:50%">Memory</span>
        <span class="dport" data-port="tool" style="left:82%" title="Connect a tool"></span><span class="plbl" style="left:82%">Tool</span>
        ${mem ? "" : `<button type="button" class="nx-stub" data-stub="memory" style="left:50%" aria-label="Add memory to ${esc(n.name)}">+</button>`}
        ${tools.some((t) => t.type !== "memory") ? "" : `<button type="button" class="nx-stub" data-stub="tool" style="left:82%" aria-label="Add a tool to ${esc(n.name)}">+</button>`}` : "";
      const outStub = n.type !== "reviewer" && !childAgents(n.id).length ? `<button type="button" class="nx-stub out" data-stub="main" aria-label="Add an agent after ${esc(n.name)}">+</button>` : "";
      return `<div class="nx-node agent t-${n.type}${st ? " st-" + st : ""}${selc}" ${common} aria-label="${esc(n.name)}, ${esc(i.tag)}">
        <div class="box"><span class="ico">${i.icon}</span><span class="t"><b>${esc(n.name)}</b><small>${esc(i.tag)}</small></span></div>${badge}${tb}${items}
        <span class="port in" aria-hidden="true"></span>${n.type !== "reviewer" ? '<span class="port out" data-port="main" title="Drag to another agent"></span>' : ""}${subs}${outStub}</div>`;
    }
    const t = E.TOOLS[n.type];
    return `<div class="nx-node nx-sub nx-tool${st ? " st-" + st : ""}${selc}" ${common} aria-label="${esc(n.name)} tool">
      <div class="box"><span class="ico">${t.icon}</span></div>${badge}${tb}${items}
      <span class="port top" data-port="up" title="Drag to an agent"></span>
      <div class="lbl"><b>${esc(n.name)}</b><small>${esc(t.short)}</small></div></div>`;
  }
  function modelHTML(a) {
    const id = a.id + "::model", st = stOf(id), selc = sel && sel.id === id ? " sel" : "";
    return `<div class="nx-node nx-sub nx-model${st ? " st-" + st : ""}${selc}" data-id="${id}" tabindex="0" role="button" style="left:${a.mx}px;top:${a.my}px" aria-label="Chat model of ${esc(a.name)}">
      <div class="box"><span class="ico">✨</span></div><span class="nx-ok" aria-hidden="true">✓</span>
      <div class="nx-tb" role="toolbar"><button type="button" data-act="open" title="Open node" aria-label="Open chat model">⚙</button></div>
      <span class="port top" aria-hidden="true"></span><div class="lbl"><b>Chat Model</b><small>${esc(E.PRESETS[opts.preset].label)} · T ${opts.temperature.toFixed(1)}</small></div></div>`;
  }
  function render() {
    nodesEl.innerHTML = graph.nodes.map(nodeHTML).join("") + graph.nodes.filter(hasModel).map(modelHTML).join("");
    drawWires();
    nx.classList.toggle("is-running", running);
  }
  function setSt(id, st) {
    if (!cur) return;
    cur.status[id] = st;
    const el = nodesEl.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (el) { el.className = el.className.replace(/\sst-\w+/g, "") + (st ? " st-" + st : ""); }
  }
  function setItems(id, n) {
    if (!cur) return; cur.items[id] = n;
    const el = nodesEl.querySelector(`[data-id="${CSS.escape(id)}"]`); if (!el) return;
    let b = el.querySelector(".nx-items"); if (!b) { b = document.createElement("span"); b.className = "nx-items"; el.appendChild(b); }
    b.textContent = `${n} item${n === 1 ? "" : "s"}`;
  }

  // ---------------- wires ----------------
  const P = {
    out: (n) => (n.kind === "trigger" ? [n.x + G.TW, n.y + G.TW / 2] : [n.x + G.AW, n.y + G.AH / 2]),
    in: (n) => [n.x, n.y + G.AH / 2],
    port: (a, p) => [a.x + G.AW * { model: 0.18, memory: 0.5, tool: 0.82 }[p], a.y + G.AH],
    top: (n) => [n.x + G.SD / 2, n.y],
    mtop: (a) => [a.mx + G.SD / 2, a.my],
  };
  const curveH = ([x1, y1], [x2, y2]) => {
    if (x2 >= x1 + 30) { const dx = Math.max(50, (x2 - x1) / 2); return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`; }
    const my = y2 > y1 ? Math.max(y1, y2) + 90 : Math.min(y1, y2) - 90; // route around when going backwards
    return `M${x1} ${y1} C${x1 + 80} ${y1}, ${x1 + 80} ${my}, ${(x1 + x2) / 2} ${my} S${x2 - 80} ${y2}, ${x2} ${y2}`;
  };
  const curveV = ([x1, y1], [x2, y2]) => { const dy = Math.max(30, Math.abs(y1 - y2) / 2); return `M${x1} ${y1} C${x1} ${y1 - dy}, ${x2} ${y2 + dy}, ${x2} ${y2}`; };
  function wires() {
    const w = [], tr = trigger(), en = entryAgent();
    if (tr && en) w.push({ key: `trigger>${en.id}`, main: true, d: curveH(P.out(tr), P.in(en)) });
    graph.edges.forEach((e, i) => {
      const a = byId(e.from), b = byId(e.to); if (!a || !b) return;
      if (b.kind === "agent") w.push({ key: `${a.id}>${b.id}`, main: true, i, d: curveH(P.out(a), P.in(b)) });
      else w.push({ key: `${a.id}>${b.id}`, i, d: curveV(P.top(b), P.port(a, b.type === "memory" ? "memory" : "tool")) });
    });
    graph.nodes.filter(hasModel).forEach((a) => w.push({ key: `${a.id}::model>${a.id}`, d: curveV(P.mtop(a), P.port(a, "model")) }));
    return w;
  }
  function drawWires() {
    $$("g.w", svg).forEach((g) => g.remove());
    wires().forEach((w) => {
      const g = document.createElementNS(NS, "g");
      const flow = cur && cur.flow.has(w.key), done = cur && cur.done.has(w.key), s = sel && sel.edge != null && sel.edge === w.i;
      g.setAttribute("class", `w${w.main ? " main" : " sub"}${flow ? " flow" : ""}${done ? " done" : ""}${s ? " sel" : ""}`);
      g.innerHTML = `${w.i != null ? `<path class="hit" d="${w.d}"/>` : ""}<path class="ln" d="${w.d}"${w.main ? ' marker-end="url(#nxArrow)"' : ""}/>`;
      if (w.i != null) {
        g.querySelector(".hit").addEventListener("pointerdown", (ev) => { if (running) return; ev.stopPropagation(); sel = { edge: w.i }; render(); canvas.focus({ preventScroll: true }); });
      }
      svg.appendChild(g);
      const lbl = cur && cur.edgeItems[w.key];
      if ((lbl && w.main) || s) {
        const p = g.querySelector(".ln"), m = p.getPointAtLength(p.getTotalLength() / 2);
        if (lbl && w.main) { const t = document.createElementNS(NS, "text"); t.setAttribute("x", m.x); t.setAttribute("y", m.y - 9); t.setAttribute("class", "wl"); t.textContent = `${lbl} item${lbl === 1 ? "" : "s"}`; g.appendChild(t); }
        if (s) {
          const fo = document.createElementNS(NS, "foreignObject"); fo.setAttribute("x", m.x - 15); fo.setAttribute("y", m.y - 15); fo.setAttribute("width", 30); fo.setAttribute("height", 30);
          fo.innerHTML = `<button xmlns="http://www.w3.org/1999/xhtml" type="button" class="nx-edel" aria-label="Delete connection">🗑</button>`;
          fo.querySelector("button").addEventListener("pointerdown", (ev) => { ev.stopPropagation(); removeSelected(); });
          g.appendChild(fo);
        }
      }
    });
  }

  // ---------------- canvas interaction ----------------
  function flash(text) {
    const f = $("[data-flash]", nx); f.textContent = text; f.classList.add("on");
    clearTimeout(flash.t); flash.t = setTimeout(() => f.classList.remove("on"), 2600);
  }
  function bindCanvas() {
    let drag = null, lastTap = {}; const pts = new Map(); let pinch = null;
    canvas.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest(".nx-ctrls, .nx-exec, .nx-add, .nx-panel, .nx-banner")) return;
      pts.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; drag = null; return; }
      const stub = ev.target.closest("[data-stub]"), act = ev.target.closest("[data-act]");
      if (stub || act) return; // handled on click
      const port = ev.target.closest("[data-port]"), nodeEl = ev.target.closest(".nx-node");
      if (port && nodeEl && !running) {
        const id = nodeEl.dataset.id, n = byId(id);
        if (!n || n.kind === "trigger") { drag = { mode: "pan", x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y, moved: false }; }
        else {
          const temp = document.createElementNS(NS, "path"); temp.setAttribute("class", "temp"); svg.appendChild(temp);
          drag = { mode: "wire", n, port: port.dataset.port, temp, moved: false, x: ev.clientX, y: ev.clientY };
        }
      } else if (nodeEl) {
        const id = nodeEl.dataset.id;
        if (!sel || sel.id !== id) { sel = { id }; $$(".nx-node.sel", nodesEl).forEach((x) => x.classList.remove("sel")); nodeEl.classList.add("sel"); drawWires(); }
        const n = isModelId(id) ? ownerOf(id) : byId(id);
        drag = { mode: "move", id, n, model: isModelId(id), el: nodeEl, x: ev.clientX, y: ev.clientY, ox: isModelId(id) ? n.mx : n.x, oy: isModelId(id) ? n.my : n.y, moved: false };
      } else {
        drag = { mode: "pan", x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y, moved: false };
      }
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (pts.has(ev.pointerId)) pts.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()], r = canvas.getBoundingClientRect();
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), f = (pinch.k * d) / pinch.d / view.k;
        zoomAt(f, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); world.style.transition = "none"; return;
      }
      if (!drag) return;
      const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      if (drag.mode === "pan") { view.x = drag.vx + dx; view.y = drag.vy + dy; apply(false); canvas.classList.add("panning"); }
      else if (drag.mode === "move" && !running) {
        const nxp = drag.ox + dx / view.k, nyp = drag.oy + dy / view.k;
        if (drag.model) { drag.n.mx = nxp; drag.n.my = nyp; } else {
          if (hasModel(drag.n)) { drag.n.mx += nxp - drag.n.x; drag.n.my += nyp - drag.n.y; const m = nodesEl.querySelector(`[data-id="${CSS.escape(drag.n.id + "::model")}"]`); if (m) { m.style.left = drag.n.mx + "px"; m.style.top = drag.n.my + "px"; } }
          drag.n.x = nxp; drag.n.y = nyp;
        }
        drag.el.style.left = nxp + "px"; drag.el.style.top = nyp + "px"; drawWires();
      } else if (drag.mode === "wire") {
        const [wx, wy] = toWorld(ev.clientX, ev.clientY), n = drag.n;
        const from = drag.port === "main" ? P.out(n) : drag.port === "up" ? P.top(n) : P.port(n, drag.port);
        drag.temp.setAttribute("d", drag.port === "main" ? curveH(from, [wx, wy]) : drag.port === "up" ? curveV(from, [wx, wy]) : curveV([wx, wy], from));
        $$(".nx-node.drop-ok", nodesEl).forEach((x) => x.classList.remove("drop-ok"));
        const t = targetAt(ev.clientX, ev.clientY), pair = t && wirePair(drag, t);
        if (pair && canConnect(pair[0], pair[1])) nodesEl.querySelector(`[data-id="${CSS.escape(t.id)}"]`).classList.add("drop-ok");
      }
    });
    const end = (ev) => {
      pts.delete(ev.pointerId); if (pts.size < 2) pinch = null;
      canvas.classList.remove("panning");
      if (!drag) return;
      const d = drag; drag = null;
      if (d.mode === "wire") {
        d.temp.remove(); $$(".nx-node.drop-ok", nodesEl).forEach((x) => x.classList.remove("drop-ok"));
        if (!d.moved) { if (d.port !== "up") openPanel({ from: d.n.id, port: d.port }); return; }
        const t = targetAt(ev.clientX, ev.clientY), pair = t && wirePair(d, t);
        if (pair && connect(pair[0], pair[1])) { sel = { id: pair[0].id }; render(); L.track("pg_connect"); }
        else if (!t) openPanel({ from: d.n.id, port: d.port === "up" ? null : d.port, at: toWorld(ev.clientX, ev.clientY), tool: d.port === "up" ? d.n.id : null });
        else flash(!pair ? "Drag from an agent's output to an agent, or from a Tool port to a tool." : graph.edges.some((e) => e.from === pair[0].id && e.to === pair[1].id) ? "Those two are already connected." : pair[0].type === "reviewer" ? "A Reviewer checks answers; it doesn't use tools." : "Those two can't be connected: it would create a loop, or a Planner can't receive work.");
      } else if (d.mode === "move") {
        if (!d.moved) { const now = performance.now(); if (lastTap.id === d.id && now - lastTap.t < 420) { lastTap = {}; openNDV(d.id); } else lastTap = { id: d.id, t: now }; }
      } else if (d.mode === "pan" && !d.moved && sel) { sel = null; render(); }
    };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("wheel", (ev) => {
      if (!(ev.ctrlKey || ev.metaKey)) return; // plain scroll keeps scrolling the page
      ev.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(Math.exp(-ev.deltaY * 0.0022), ev.clientX - r.left, ev.clientY - r.top); world.style.transition = "none";
    }, { passive: false });
    canvas.addEventListener("click", (ev) => {
      const stub = ev.target.closest("[data-stub]"), act = ev.target.closest("[data-act]");
      if (stub) { const el = stub.closest(".nx-node"); openPanel({ from: el.dataset.id, port: stub.dataset.stub === "trigger" ? "main" : stub.dataset.stub }); return; }
      if (act) {
        const id = act.closest(".nx-node").dataset.id;
        if (act.dataset.act === "open") openNDV(id);
        else if (act.dataset.act === "run") execute();
        else if (act.dataset.act === "del") { sel = { id }; removeSelected(); }
      }
    });
    nodesEl.addEventListener("keydown", (ev) => {
      const el = ev.target.closest(".nx-node"); if (!el || ev.target !== el) return;
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openNDV(el.dataset.id); }
      if ((ev.key === "Delete" || ev.key === "Backspace")) { ev.preventDefault(); sel = { id: el.dataset.id }; removeSelected(); }
    });
    nodesEl.addEventListener("focusin", (ev) => { const el = ev.target.closest(".nx-node"); if (el && ev.target === el && (!sel || sel.id !== el.dataset.id)) { sel = { id: el.dataset.id }; $$(".nx-node.sel", nodesEl).forEach((x) => x.classList.remove("sel")); el.classList.add("sel"); } });
  }
  function targetAt(x, y) {
    const el = document.elementsFromPoint(x, y).find((e) => e.classList && e.classList.contains("nx-node"));
    return el && !isModelId(el.dataset.id) ? byId(el.dataset.id) : null;
  }
  function wirePair(d, t) { // returns [agent, target] for the gesture, or null
    if (d.port === "main") return t.kind === "agent" ? [d.n, t] : null;
    if (d.port === "up") return t.kind === "agent" ? [t, d.n] : null;
    return t.kind === "tool" ? [d.n, t] : null;
  }

  // ---------------- nodes panel ----------------
  const CATS = [
    { title: "AI Agent", kind: "agent", types: ["assistant", "planner", "reviewer"] },
    { title: "Tools", kind: "tool", types: ["kb", "web", "sql", "calc", "email"] },
    { title: "Memory", kind: "tool", types: ["memory"] },
  ];
  function openPanel(ctx) {
    if (running) return;
    panelCtx = ctx || null;
    const from = ctx && byId(ctx.from);
    const filter = !ctx ? null : ctx.tool ? "agent" : ctx.port === "main" ? "agent" : ctx.port === "memory" ? "memory" : ctx.port === "tool" ? "tool" : null;
    $("[data-panel-title]", panel).textContent = !ctx ? "Add a node" : filter === "agent" ? (from && from.kind === "trigger" ? "What happens next?" : `Add an agent after ${from ? from.name : ""}`) : filter === "memory" ? `Give ${from.name} a memory` : `Add a tool to ${from.name}`;
    panel.dataset.filter = filter || "";
    $("[data-search]", panel).value = ""; listPanel("");
    panel.hidden = false; requestAnimationFrame(() => panel.classList.add("open"));
    $("[data-search]", panel).focus({ preventScroll: true });
  }
  function closePanel() { panel.classList.remove("open"); panel.hidden = true; panelCtx = null; }
  function listPanel(q) {
    const f = panel.dataset.filter, ql = q.trim().toLowerCase();
    const html = CATS.filter((c) => !f || (f === "agent" ? c.kind === "agent" : f === "memory" ? c.title === "Memory" : c.title === "Tools")).map((c) => {
      const items = c.types.filter((t) => !(f === "agent" && t === "planner" && panelCtx && byId(panelCtx.from) && byId(panelCtx.from).kind === "agent")).map((t) => {
        const i = c.kind === "agent" ? AGENTS[t] : E.TOOLS[t];
        if (ql && !(i.name + " " + i.desc).toLowerCase().includes(ql)) return "";
        return `<button type="button" class="nx-item" data-kind="${c.kind}" data-type="${t}"><span class="ico">${i.icon}</span><span><b>${esc(i.name)}</b><small>${esc(i.desc)}</small></span></button>`;
      }).join("");
      return items ? `<h4>${c.title}</h4>${items}` : "";
    }).join("");
    $("[data-panel-list]", panel).innerHTML = html || '<p class="nx-none">No node matches. Try “search”, “sql” or “agent”.</p>';
  }
  function freeAt(x, y, w = G.SD, h = G.SD) {
    const hit = (px, py) => graph.nodes.some((n) => {
      const nw = n.kind === "agent" ? G.AW : n.kind === "trigger" ? G.TW : G.SD, nh = n.kind === "agent" ? G.AH : n.kind === "trigger" ? G.TW : G.SD;
      return px < n.x + nw + 24 && px + w + 24 > n.x && py < n.y + nh + 40 && py + h + 40 > n.y || (hasModel(n) && px < n.mx + G.SD + 24 && px + w + 24 > n.mx && py < n.my + G.SD + 40 && py + h + 40 > n.my);
    });
    let i = 0; while (hit(x, y) && i++ < 40) x += w === G.AW ? 0 : G.SUBX, y += w === G.AW ? G.BLOCK / 2 : 0;
    return [x, y];
  }
  function addFromPanel(kind, type, at) {
    const ctx = panelCtx, from = ctx && byId(ctx.from);
    let x, y;
    if (at) [x, y] = at;
    else if (from && kind === "agent") [x, y] = freeAt(from.kind === "trigger" ? from.x + 200 : from.x + G.COL, from.kind === "trigger" ? from.y + G.TW / 2 - G.AH / 2 : from.y, G.AW, G.AH);
    else if (from && from.kind === "agent") [x, y] = freeAt(from.x + G.AW * (type === "memory" ? 0.5 : 0.82) - G.SD / 2, from.y + G.AH + G.SUBY);
    else { const [cx, cy] = toWorld(canvas.getBoundingClientRect().left + canvas.clientWidth / 2, canvas.getBoundingClientRect().top + canvas.clientHeight / 2 - 40); [x, y] = freeAt(cx - (kind === "agent" ? G.AW / 2 : G.SD / 2), cy, kind === "agent" ? G.AW : G.SD, kind === "agent" ? G.AH : G.SD); }
    const n = addNode(kind, type, x, y);
    if (from && from.kind === "agent") connect(from, n);
    else if (ctx && ctx.tool && kind === "agent") connect(n, byId(ctx.tool));
    else if (kind === "tool" && !from) {
      const s = sel && sel.id && byId(sel.id), only = graph.nodes.filter((a) => a.kind === "agent" && a.type === "assistant");
      const target = s && s.kind === "agent" && s.type !== "reviewer" ? s : only.length === 1 ? only[0] : null;
      if (target) connect(target, n);
    }
    closePanel(); sel = { id: n.id }; render(); L.track("pg_add", { type });
    const el = nodesEl.querySelector(`[data-id="${n.id}"]`); if (el) el.focus({ preventScroll: true });
  }
  function bindPanel() {
    $("[data-search]", panel).addEventListener("input", (e) => listPanel(e.target.value));
    $("[data-search]", panel).addEventListener("keydown", (e) => { if (e.key === "Enter") { const b = $(".nx-item", panel); if (b) b.click(); } if (e.key === "Escape") closePanel(); });
    $("[data-close-panel]", panel).onclick = closePanel;
    let d = null;
    panel.addEventListener("pointerdown", (ev) => { const b = ev.target.closest(".nx-item"); if (!b) return; d = { b, x: ev.clientX, y: ev.clientY, ghost: null }; b.setPointerCapture(ev.pointerId); });
    panel.addEventListener("pointermove", (ev) => {
      if (!d) return;
      if (!d.ghost && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 8) { d.ghost = d.b.cloneNode(true); d.ghost.classList.add("nx-ghost"); document.body.appendChild(d.ghost); }
      if (d.ghost) { d.ghost.style.left = ev.clientX + "px"; d.ghost.style.top = ev.clientY + "px"; }
    });
    const up = (ev) => {
      if (!d) return; const { b, ghost } = d; d = null;
      if (!ghost) return;
      ghost.remove(); b.dataset.dragged = "1";
      const r = canvas.getBoundingClientRect(), pr = panel.getBoundingClientRect();
      const inCanvas = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom && !(ev.clientX > pr.left && ev.clientY > pr.top && ev.clientY < pr.bottom);
      if (inCanvas) { const [x, y] = toWorld(ev.clientX, ev.clientY), ag = b.dataset.kind === "agent"; addFromPanel(b.dataset.kind, b.dataset.type, [x - (ag ? G.AW / 2 : G.SD / 2), y - (ag ? G.AH / 2 : G.SD / 2)]); }
    };
    panel.addEventListener("pointerup", up); panel.addEventListener("pointercancel", up);
    panel.addEventListener("click", (ev) => {
      const b = ev.target.closest(".nx-item"); if (!b) return;
      if (b.dataset.dragged) { delete b.dataset.dragged; return; }
      addFromPanel(b.dataset.kind, b.dataset.type, panelCtx && panelCtx.at && !panelCtx.port ? panelCtx.at : null);
    });
  }

  // ---------------- step views (shared with the logs and node details) ----------------
  function richText(text) { return esc(text).replace(/\[(\d+)\]/g, "<sup>[$1]</sup>"); }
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
      if (!rt) { v.innerHTML = "<h3>5 · Vector search</h3><p class='expl'>No knowledge tool was called in this run, so nothing was retrieved. Try a policy question with the 📚 Knowledge base connected.</p>"; return; }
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
    const light = !!canvasEl.closest(".tone-light");
    const C = light ? { hit: "#0a6dff", top: "#5a6473", dot: "rgba(10,16,28,.22)", ink: "#05070a", q: "#8a5a00", line: "rgba(10,109,255,.8)", weak: "rgba(10,16,28,.25)" } : { hit: "#1fa8ff", top: "#8592a6", dot: "rgba(196,206,220,.35)", ink: "#f4f7fb", q: "#f3dfb4", line: "rgba(31,168,255,.8)", weak: "rgba(130,146,166,.35)" };
    const { ctx, w, h } = L.fit(canvasEl, 4 / 3);
    if (!rt.space) { ctx.fillStyle = "#8592a6"; ctx.fillText("Too few chunks to project", 12, 20); return; }
    const pts = rt.space.pts, q = rt.space.proj(rt.qv);
    const xs = pts.map((p) => p[0]).concat(q[0]), ys = pts.map((p) => p[1]).concat(q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 30;
    const X = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (w - 2 * pad), Y = (y) => pad + ((y - y0) / (y1 - y0 || 1)) * (h - 2 * pad);
    const keptIdx = new Set(rt.kept.map((k) => k.i)), topIdx = new Set(rt.hits.slice(0, rt.k).map((k) => k.i));
    rt.hits.slice(0, rt.k).forEach((hh) => { const p = pts[hh.i]; ctx.strokeStyle = keptIdx.has(hh.i) ? C.line : C.weak; ctx.lineWidth = keptIdx.has(hh.i) ? 2 : 1; ctx.setLineDash(keptIdx.has(hh.i) ? [] : [3, 3]); ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[1])); ctx.lineTo(X(p[0]), Y(p[1])); ctx.stroke(); });
    ctx.setLineDash([]); ctx.font = "600 9.5px Manrope, system-ui"; ctx.textAlign = "center";
    pts.forEach((p, i) => {
      const k = keptIdx.has(i), t = topIdx.has(i);
      ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), k ? 5.5 : 3.5, 0, 7); ctx.fillStyle = k ? C.hit : t ? C.top : C.dot; ctx.fill();
      if (k || t) { ctx.textAlign = "left"; ctx.fillStyle = k ? C.ink : C.top; ctx.fillText(rt.hits.find((hh) => hh.i === i).c.label.slice(0, 26), X(p[0]) + 8, Y(p[1]) + 3 + (i % 2 ? 9 : -3)); }
    });
    ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), 7, 0, 7); ctx.fillStyle = "#d4af6a"; ctx.shadowColor = "#d4af6a"; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
    ctx.textAlign = "right"; ctx.fillStyle = C.q; ctx.fillText("your question", X(q[0]) - 11, Y(q[1]) + 4);
  }


  // ---------------- data panes (input / output) ----------------
  const io = (id) => (cur.io[id] = cur.io[id] || { input: [], output: [], vin: null, vout: null });
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  function cell(v) {
    if (v == null) return '<span class="nul">null</span>';
    if (typeof v === "number") return `<span class="num">${v.toLocaleString("en-IN")}</span>`;
    if (typeof v === "boolean") return `<span class="bool">${v}</span>`;
    if (typeof v === "string") return esc(trunc(v, 220));
    return `<code>${esc(trunc(JSON.stringify(v), 160))}</code>`;
  }
  function tableHTML(data) {
    const cols = [...new Set(data.slice(0, 30).flatMap((r) => Object.keys(r)))];
    return `<div class="nx-tablewrap"><table class="nx-table"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${data.slice(0, 60).map((r) => `<tr>${cols.map((c) => `<td>${cell(r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function jsonHTML(data) {
    const s = esc(JSON.stringify(data, (k, v) => (Array.isArray(v) && v.length > 24 && typeof v[0] === "number" ? `[${v.length} numbers]` : v), 2));
    return `<pre class="nx-json">${s.replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2').replace(/:\s(&quot;.*?&quot;)(,?)$/gm, ': <span class="s">$1</span>$2').replace(/:\s(-?\d[\d.e+-]*)(,?)$/gm, ': <span class="n">$1</span>$2')}</pre>`;
  }
  function ioPane(el, id, side) {
    const d = cur && cur.io[id], data = (d && d[side]) || [], vis = d && d[side === "input" ? "vin" : "vout"];
    let mode = ioView[side]; if (mode === "visual" && !vis) mode = "table";
    const btn = (m, t) => `<button type="button" data-view="${m}" aria-pressed="${mode === m}">${t}</button>`;
    el.innerHTML = `<div class="nx-io-hd"><b>${side === "input" ? "Input" : "Output"}</b>${data.length ? `<span class="cnt">${data.length} item${data.length === 1 ? "" : "s"}</span>` : ""}
      ${data.length || vis ? `<div class="nx-seg" role="group" aria-label="${side} view">${vis ? btn("visual", "Visual") : ""}${btn("table", "Table")}${btn("json", "JSON")}</div>` : ""}</div><div class="nx-io-bd"></div>`;
    const bd = $(".nx-io-bd", el);
    if (!data.length && !vis) {
      bd.innerHTML = side === "input" && id === "trigger"
        ? `<div class="nx-empty"><span>⚡</span><p>This is the trigger, so it has no input.</p><small>It fires when you send a message in the Chat panel.</small></div>`
        : `<div class="nx-empty"><span>${side === "input" ? "⇥" : "⇤"}</span><p>${cur ? "This node didn't run in this execution." : `No ${side} data yet`}</p><small>${cur ? "Its agent didn't need it for that message." : `Execute the workflow to see what this node ${side === "input" ? "receives" : "returns"}.`}</small><button type="button" class="nx-btn" data-io-exec>▶ Execute workflow</button></div>`;
      const b = $("[data-io-exec]", bd); if (b) b.onclick = () => execute();
    } else if (mode === "visual") { const v = document.createElement("div"); v.className = "nx-vis"; bd.appendChild(v); try { vis(v); } catch (e) { console.error(e); v.textContent = "Could not draw this view."; } }
    else bd.innerHTML = mode === "json" ? jsonHTML(data) : tableHTML(data);
    $$("[data-view]", el).forEach((b) => (b.onclick = () => { ioView[side] = b.dataset.view; ioPane(el, id, side); }));
  }

  // ---------------- node details view ----------------
  function kindLabel(id) {
    if (id === "trigger") return "Trigger · chat";
    if (isModelId(id)) return "Chat model · sub-node";
    const n = byId(id); return n.kind === "agent" ? AGENTS[n.type].tag : "Tool · " + E.TOOLS[n.type].short;
  }
  const field = (label, ctl, hint) => `<div class="nx-f"><span class="nx-fl">${label}</span>${ctl}${hint ? `<p class="nx-hint">${hint}</p>` : ""}</div>`;
  const slider = (label, key, min, max, step, val) => `<div class="nx-f"><label class="nx-fl" for="nxs-${key}">${label} <b data-sv="${key}">${val}</b></label><input id="nxs-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${opts[key]}" data-opt="${key}"></div>`;
  const fmtOpt = (k) => (k === "temperature" ? opts.temperature.toFixed(1) : k === "chunk" ? `${opts.chunk} words` : String(opts[k]));
  function paramsHTML(id) {
    if (id === "trigger") {
      return field("Mode", `<div class="nx-ro">Chat on this page</div>`, "Every message you send in the Chat panel starts one execution of this workflow.")
        + field("Try a message", `<div class="nx-try">${PROMPTS.map((p, i) => `<button type="button" data-try="${i}">${esc(p.q)} <small>${p.tag}</small></button>`).join("")}</div>`);
    }
    if (isModelId(id)) {
      const a = ownerOf(id);
      return field("Model", `<div class="nx-ro">Simulated LLM · grounded wording</div>`, "Writes the answer only from retrieved passages and tool results, so every sentence can be traced. <a href=\"#how\" data-close-ndv>Why simulated?</a>")
        + field("System prompt", `<select class="nx-in" data-opt="preset">${Object.entries(E.PRESETS).map(([k, p]) => `<option value="${k}"${k === opts.preset ? " selected" : ""}>${esc(p.label)}</option>`).join("")}</select><pre class="nx-pre" data-preset-text>${esc(E.PRESETS[opts.preset].prompt)}</pre>`)
        + slider("Sampling temperature", "temperature", 0, 2, 0.1, fmtOpt("temperature"))
        + `<p class="nx-hint">Shared by every chat model in this workflow. Above 1.2 the sampler may drift onto weak passages (watch the Reviewer catch it).</p>`
        + `<button type="button" class="nx-btn" data-compare>Compare all system prompts</button>`
        + field("Used by", `<div class="nx-ro">${esc(a.name)}</div>`);
    }
    const n = byId(id), issue = issuesOf(n);
    const alert = issue ? `<div class="nx-alert">⚠ ${esc(issue)}</div>` : "";
    const del = `<div class="nx-f"><button type="button" class="pg-danger" data-del>Delete node</button></div>`;
    if (n.kind === "agent") {
      const outs = graph.edges.filter((e) => e.from === n.id).map((e) => e.to);
      const cands = graph.nodes.filter((x) => x.id !== n.id && x.kind !== "trigger" && (n.type !== "reviewer" || x.kind === "agent"));
      const conn = cands.map((x) => `<label><input type="checkbox" data-conn="${x.id}" ${outs.includes(x.id) ? "checked" : ""} ${!outs.includes(x.id) && !canConnect(n, x) ? "disabled" : ""}> ${x.kind === "tool" ? E.TOOLS[x.type].icon : AGENTS[x.type].icon} ${esc(x.name)}</label>`).join("");
      return alert + field("Name", `<input class="nx-in" id="nx-name" value="${esc(n.name)}" maxlength="24">`)
        + field("What it does", `<p class="nx-desc">${esc(AGENTS[n.type].desc)}</p>`)
        + (n.type === "reviewer"
          ? field("Checks it runs", `<ul class="nx-checks"><li>Every number appears in a source or tool result</li><li>Facts from documents carry citations</li><li>No sentence from a below-threshold passage</li><li>No irreversible action without approval</li></ul>`, "Rule-based, no model call: guardrails are often plain code.")
          : field("System message", `<pre class="nx-pre">${esc(E.PRESETS[opts.preset].prompt + "\n" + E.ROLE_PROMPTS[n.type])}</pre>`, "Tone and temperature live in this agent's Chat Model node."))
        + field(n.type === "reviewer" ? "Reviews for" : "Connected tools and agents", `<div class="nx-conn">${conn || "<p class='nx-hint'>Add nodes to the canvas to connect them.</p>"}</div>`)
        + del;
    }
    const t = E.TOOLS[n.type], users = graph.edges.filter((e) => e.to === n.id).map((e) => byId(e.from).name);
    let extra = "";
    if (n.type === "kb") extra = slider("Top-k passages", "topk", 1, 6, 1, fmtOpt("topk")) + slider("Chunk size", "chunk", 15, 90, 5, fmtOpt("chunk"))
      + field("Documents", `<p class="nx-desc">${E.kbStore.docs.length} documents: ${E.kbStore.docs.map((d) => esc(d.title)).join(" · ")}</p><a href="#kb" class="nx-link" data-close-ndv>Add your own document ↓</a>`);
    if (n.type === "web") extra = slider("Top-k passages", "topk", 1, 6, 1, fmtOpt("topk")) + field("Indexed articles", `<p class="nx-desc">${E.webStore.docs.map((d) => esc(d.title)).join(" · ")}</p>`, "A small offline index, so nothing leaves your browser.");
    if (n.type === "sql") extra = field("Table: sales (64 rows)", `<table class="pg-table"><tr><th>region</th><th>product</th><th>qtr</th><th class="num">₹ lakh</th><th class="num">units</th></tr>${E.SALES.slice(0, 5).map((r) => `<tr><td>${r.region}</td><td>${r.product}</td><td>${r.quarter}</td><td class="num">${r.revenue}</td><td class="num">${r.units.toLocaleString("en-IN")}</td></tr>`).join("")}<tr><td colspan="5">… 59 more rows</td></tr></table>`, "Read-only: the agent writes the SQL, this node runs it.");
    if (n.type === "memory") extra = field("Remembered", `<p class="nx-desc">${E.memory.length ? E.memory.map((m) => "• " + esc(m.text)).join("<br>") : "Nothing yet. Say “Remember that…”."}</p>`);
    if (n.type === "calc") extra = field("Examples", `<p class="nx-desc">“18% GST on ₹56,350”, “(1250 + 980) * 12”, or a share of a total found by SQL.</p>`);
    if (n.type === "email") extra = field("Guardrail", `<div class="nx-ro">Human approval required</div>`, "Every send pauses in the Chat panel for your Approve or Reject. Nothing really leaves this page.");
    return alert + field("Description the agent reads", `<pre class="nx-pre">${esc(JSON.stringify({ name: n.type, description: t.desc }, null, 2))}</pre>`, "Agents decide which tool to call by reading these descriptions.")
      + extra + field("Used by", `<div class="nx-ro">${users.length ? users.map(esc).join(", ") : "No agent yet"}</div>`) + del;
  }
  function openNDV(id) {
    if (!id || (!isModelId(id) && !byId(id))) return;
    ndvNode = id; closePanel(); ndv.hidden = false; renderNDV();
    $("[data-back]", ndv).focus({ preventScroll: true }); L.track("pg_ndv", { id: isModelId(id) ? "model" : (byId(id) || {}).type });
  }
  function closeNDV() {
    if (ndv.hidden) return;
    const id = ndvNode; ndv.hidden = true; ndvNode = null; render();
    const el = nodesEl.querySelector(`[data-id="${CSS.escape(id)}"]`); if (el) el.focus({ preventScroll: true });
  }
  function renderNDV(tab) {
    const id = ndvNode; if (!id) return;
    const mt = tab || ndv.dataset.mtab || "params"; ndv.dataset.mtab = mt;
    ndv.innerHTML = `<div class="nx-ndv-in">
      <header class="nx-ndv-hd"><button type="button" class="nx-back" data-back>← Back to canvas</button>
        <span class="ico">${iconOf(id)}</span><div class="nm"><b id="nx-ndv-title">${esc(nameOf(id))}</b><small>${esc(kindLabel(id))}</small></div>
        <button type="button" class="nx-exec sm" data-exec>▶ Execute workflow</button></header>
      <div class="nx-ndv-tabs" role="tablist">${[["input", "Input"], ["params", "Parameters"], ["output", "Output"]].map(([k, t]) => `<button type="button" role="tab" data-mt="${k}" aria-selected="${mt === k}">${t}</button>`).join("")}</div>
      <div class="nx-ndv-grid" data-mt-show="${mt}">
        <section class="nx-io" data-side="input" aria-label="Input data"></section>
        <section class="nx-params" aria-label="Parameters"><div class="nx-params-hd"><b>Parameters</b></div><div class="nx-params-bd">${paramsHTML(id)}</div></section>
        <section class="nx-io" data-side="output" aria-label="Output data"></section>
      </div></div>`;
    ndv.setAttribute("aria-labelledby", "nx-ndv-title");
    ioPane($('[data-side="input"]', ndv), id, "input"); ioPane($('[data-side="output"]', ndv), id, "output");
    $("[data-back]", ndv).onclick = closeNDV;
    $("[data-exec]", ndv).onclick = () => execute();
    $$("[data-mt]", ndv).forEach((b) => (b.onclick = () => renderNDV(b.dataset.mt)));
    bindParams(id);
  }
  function bindParams(id) {
    const n = byId(id);
    const name = $("#nx-name", ndv);
    if (name) name.addEventListener("input", () => { n.name = name.value.trim() || AGENTS[n.type].name; $("#nx-ndv-title", ndv).textContent = n.name; });
    $$("[data-conn]", ndv).forEach((c) => c.addEventListener("change", () => {
      const t = byId(c.dataset.conn);
      if (c.checked) connect(n, t); else graph.edges = graph.edges.filter((e) => !(e.from === n.id && e.to === t.id));
      const p = $(".nx-params-bd", ndv); p.innerHTML = paramsHTML(id); bindParams(id);
    }));
    $$("[data-opt]", ndv).forEach((inp) => inp.addEventListener("input", () => {
      const k = inp.dataset.opt; opts[k] = k === "preset" ? inp.value : parseFloat(inp.value);
      const o = $(`[data-sv="${k}"]`, ndv); if (o) o.textContent = fmtOpt(k);
      if (k === "preset") $("[data-preset-text]", ndv).textContent = E.PRESETS[opts.preset].prompt;
    }));
    $$("[data-try]", ndv).forEach((b) => (b.onclick = () => { closeNDV(); execute(PROMPTS[+b.dataset.try].q); }));
    $$("[data-close-ndv]", ndv).forEach((a) => a.addEventListener("click", closeNDV));
    const del = $("[data-del]", ndv); if (del) del.onclick = () => { if (running) return; sel = { id }; ndv.hidden = true; ndvNode = null; removeSelected(); };
    const cmp = $("[data-compare]", ndv); if (cmp) cmp.onclick = () => compare(id);
  }
  function compare(id) {
    const out = $('[data-side="output"]', ndv);
    const facts = cur && cur.stage && cur.stage.final ? cur.stage.final.facts : null;
    if (!facts) { out.innerHTML = `<div class="nx-io-hd"><b>Output</b></div><div class="nx-io-bd"><div class="nx-empty"><span>⇤</span><p>Execute the workflow first</p><small>Then compare how each system prompt words the same evidence.</small></div></div>`; return; }
    out.innerHTML = `<div class="nx-io-hd"><b>Output</b><span class="cnt">same evidence · 4 system prompts</span></div><div class="nx-io-bd"><div class="pg-compare">${Object.entries(E.PRESETS).map(([k, p], i) => {
      let s = 99 + i; const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const g = E.generate({ preset: k, temperature: opts.temperature, facts, drift: cur.stage.drift || null, rand });
      return `<article><h4>${esc(p.label)}</h4><p class="sp">“${esc(p.prompt)}”</p><p class="txt">${richText(g.text)}</p></article>`;
    }).join("")}</div></div>`;
    if (innerWidth < 900) renderNDVTab("output");
    L.track("pg_compare");
  }
  function renderNDVTab(t) { ndv.dataset.mtab = t; $(".nx-ndv-grid", ndv).dataset.mtShow = t; $$("[data-mt]", ndv).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mt === t))); }

  // ---------------- chat ----------------
  function chatMsg(cls, html) {
    const intro = $(".nx-intro", chatEl); if (intro && !/sys/.test(cls)) intro.remove();
    const d = document.createElement("div"); d.className = "nx-msg " + cls; d.innerHTML = html;
    chatEl.appendChild(d); chatEl.scrollTop = chatEl.scrollHeight; return d;
  }
  function chatIntro() {
    chatEl.innerHTML = `<div class="nx-msg bot nx-intro"><p>Hi! Send a message to run this workflow. Every step will light up on the canvas and appear in the logs.</p></div>`;
  }
  function approveGate(draft) {
    const em = Object.keys(cur.status).find((id) => cur.status[id] === "running" && byId(id) && byId(id).type === "email");
    if (em) { setSt(em, "waiting"); const lg = cur.logs.find((l) => l.node === em && !l.t1); if (lg) { lg.status = "waiting"; renderLogs(); } }
    const d = chatMsg("gate", `<b>✉️ Approval needed</b><p>The agent wants to send this email:</p><div class="pg-email"><b>To:</b> ${esc(draft.to)}\n<b>Subject:</b> ${esc(draft.subject)}\n\n${esc(draft.body)}</div><div class="acts"><button class="ok" type="button">Approve &amp; send</button><button type="button">Reject</button></div>`);
    const [ok, no] = d.querySelectorAll("button"); ok.focus({ preventScroll: true });
    return new Promise((res) => {
      const done = (v) => { d.querySelector(".acts").outerHTML = `<p class="dec">${v ? "✓ Approved by you" : "✕ Rejected by you"}</p>`; if (em) { setSt(em, "running"); const lg = cur.logs.find((l) => l.node === em && !l.t1); if (lg) lg.status = "running"; } res(v); };
      ok.onclick = () => done(true); no.onclick = () => done(false);
    });
  }

  // ---------------- logs ----------------
  function depthOf(id) {
    const d = new Map(), visit = (n, k) => { if (d.has(n.id) && d.get(n.id) <= k) return; d.set(n.id, k); childAgents(n.id).forEach((c) => visit(c, k + 1)); };
    roots().forEach((r) => visit(r, 0)); return d.get(id) || 0;
  }
  function logStart(node, depth) { const e = { node, depth, status: "running", t0: performance.now(), t1: 0, note: "" }; cur.logs.push(e); renderLogs(); return e; }
  function logEnd(e, status, note) { if (!e) return; e.status = status; e.t1 = performance.now(); e.note = note || ""; renderLogs(); if (!logSel || logSel.auto) { logSel = { i: cur.logs.indexOf(e), auto: true }; renderDetail(); } }
  function renderLogs() {
    const hd = $("[data-logs-meta]", nx);
    if (!cur) { logsEl.innerHTML = `<p class="nx-none">Logs appear here after you execute the workflow.</p>`; hd.textContent = ""; return; }
    const ms = (cur.ms || performance.now() - cur.t0) / 1000;
    hd.innerHTML = cur.state === "running" ? '<span class="nx-pill run">Running</span>' : `<span class="nx-pill ${cur.state === "success" ? "ok" : "bad"}">${cur.state === "success" ? "Success" : cur.state === "error" ? "Error" : "Nothing ran"}</span> in ${ms.toFixed(1)}s`;
    logsEl.innerHTML = cur.logs.map((e, i) => `<button type="button" class="nx-log st-${e.status}${logSel && logSel.i === i ? " on" : ""}" data-log="${i}" style="--d:${e.depth}">
      <span class="ico">${iconOf(e.node)}</span><span class="nm">${esc(nameOf(e.node))}${e.note ? `<small>${esc(trunc(e.note, 90))}</small>` : ""}</span>
      <span class="ms">${e.t1 ? Math.max(1, Math.round(e.t1 - e.t0)) + " ms" : ""}</span><span class="stt" aria-label="${e.status}">${{ running: "", success: "✓", error: "✕", waiting: "⏸", warn: "!" }[e.status] || ""}</span></button>`).join("");
    $$("[data-log]", logsEl).forEach((b) => (b.onclick = () => { logSel = { i: +b.dataset.log, auto: false }; renderLogs(); renderDetail(); pulse(cur.logs[logSel.i].node); if (innerWidth < 900) $("[data-detail]", nx).scrollIntoView({ block: "nearest", behavior: "smooth" }); }));
    const on = $(".nx-log.on", logsEl); if (on && logSel && logSel.auto) on.scrollIntoView({ block: "nearest" });
  }
  let detailSide = "output";
  function renderDetail() {
    const e = cur && logSel && cur.logs[logSel.i];
    if (!e) { detailEl.innerHTML = `<div class="nx-empty"><span>☰</span><p>Pick a step in the logs</p><small>to see exactly what went in and what came out.</small></div>`; return; }
    detailEl.innerHTML = `<div class="nx-det-hd"><span class="ico">${iconOf(e.node)}</span><b>${esc(nameOf(e.node))}</b><span class="nx-pill ${e.status === "success" ? "ok" : e.status === "error" || e.status === "warn" ? "bad" : "run"}">${{ success: "Success", error: "Error", warn: "Flagged", waiting: "Waiting", running: "Running" }[e.status]}</span>
      <div class="nx-seg" role="group" aria-label="Input or output">${["input", "output"].map((s) => `<button type="button" data-side-btn="${s}" aria-pressed="${detailSide === s}">${s === "input" ? "Input" : "Output"}</button>`).join("")}</div>
      <button type="button" class="nx-link" data-open-node>Open node</button></div><div class="nx-io nx-det-io"></div>`;
    ioPane($(".nx-det-io", detailEl), e.node, detailSide);
    $$("[data-side-btn]", detailEl).forEach((b) => (b.onclick = () => { detailSide = b.dataset.sideBtn; renderDetail(); }));
    $("[data-open-node]", detailEl).onclick = () => openNDV(e.node);
  }
  function pulse(id) { const el = nodesEl.querySelector(`[data-id="${CSS.escape(id)}"]`); if (!el) return; el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse"); }

  // ---------------- run ----------------
  const flowOn = (k) => { cur.flow.add(k); drawWires(); };
  const flowOff = (k, ok = true) => { cur.flow.delete(k); if (ok) cur.done.add(k); drawWires(); };
  function incomingKey(id) {
    if (entryAgent() && entryAgent().id === id) return `trigger>${id}`;
    const e = graph.edges.find((x) => x.to === id && byId(x.from) && byId(x.from).kind === "agent");
    return e ? `${e.from}>${id}` : null;
  }
  function engineGraph() { return { nodes: graph.nodes.filter((n) => n.kind !== "trigger").map((n) => ({ id: n.id, kind: n.kind, type: n.type, name: n.name })), edges: graph.edges.map((e) => ({ ...e })) }; }
  function execBtns(on) { $$("[data-exec]", nx).forEach((b) => { b.disabled = on; b.innerHTML = on ? '<span class="spin" aria-hidden="true"></span> Executing…' : "▶ Execute workflow"; }); $("[data-send]", nx).disabled = on; }

  async function execute(text) {
    if (running) return;
    const task = ((text != null ? text : chatIn.value) || "").trim() || (tpl !== "blank" ? PROMPTS[TEMPLATES[tpl].prompt].q : "");
    if (!task) { chatIn.focus(); flash("Type a message in the Chat panel first."); return; }
    if (!entryAgent()) { flash("Add an AI Agent after the trigger first."); openPanel({ from: "trigger", port: "main" }); return; }
    showTab("editor"); if (!ndv.hidden) closeNDV(); closePanel(); $("[data-banner]", nx).hidden = true;
    running = true; runCount++; chatIn.value = "";
    cur = { n: runCount, task, t0: performance.now(), started: new Date(), status: {}, items: {}, io: {}, flow: new Set(), done: new Set(), edgeItems: {}, logs: [], stage: null, ms: 0, state: "running", agentNow: null, agentLog: {}, toolLog: {}, modelT0: {} };
    runs.push(cur); logSel = null; sel = null;
    render(); renderLogs(); renderDetail(); renderExecs(); dockTab("chat");
    chatMsg("user", esc(task)); const typing = chatMsg("bot typing", '<span class="dots" aria-label="Working"><i></i><i></i><i></i></span>');
    execBtns(true); E.kbStore.setChunkWords(opts.chunk); L.track("pg_run", { preset: opts.preset });
    cur.trigLog = logStart("trigger", 0); setSt("trigger", "running");
    await L.sleep(L.reduce ? 0 : 450);
    try {
      const out = await E.run(engineGraph(), task, { ...opts, seed: runCount * 7919 }, {
        emit: (ev) => { if (ev.stage) cur.stage = ev.stage; onEvent(ev); },
        approve: approveGate,
        pause: (ms) => L.sleep(L.reduce ? 0 : ms * 1.15),
      });
      typing.remove();
      cur.state = out && out.result ? "success" : "nothing";
      if (!(out && out.result)) chatMsg("bot", "<p>Nothing ran. See the note above.</p>");
    } catch (err) {
      console.error(err); typing.remove(); cur.state = "error";
      chatMsg("sys err", "Error: " + esc(err.message || String(err)));
      Object.entries(cur.status).forEach(([id, s]) => { if (s === "running") setSt(id, "error"); });
      cur.logs.forEach((l) => { if (!l.t1) { l.status = "error"; l.t1 = performance.now(); } });
    } finally {
      cur.ms = performance.now() - cur.t0; cur.flow.clear(); running = false; execBtns(false);
      render(); renderLogs(); renderExecs();
      if (!logSel && cur.logs.length) logSel = { i: cur.logs.length - 1, auto: true };
      renderDetail();
    }
  }

  function onEvent(ev) {
    const name = (id) => (byId(id) || {}).name || "";
    switch (ev.type) {
      case "stage": {
        const st = ev.stage;
        if (ev.name === "embedding") {
          const t = io("trigger");
          t.output = [{ chatInput: st.prompt.task, sessionId: "lab-" + cur.n, tokens: st.tokens.tokens.length, embedding: st.embedding.vec.slice(0, 6).map((x) => +x.toFixed(4)).concat(["…" + st.embedding.vec.length + " dims"]) }];
          t.vout = (el) => { const a = document.createElement("div"), b = document.createElement("div"); el.append(a, b); RENDER.tokens(a, st); RENDER.embedding(b, st); };
          setSt("trigger", "success"); setItems("trigger", 1);
          logEnd(cur.trigLog, "success", `${st.tokens.tokens.length} tokens → ${st.embedding.vec.length}-number vector`);
        }
        if (ev.name === "augment" && cur.agentNow) {
          const id = cur.agentNow + "::model", snap = st.augment;
          cur.modelT0[id] = performance.now(); setSt(id, "running"); flowOn(`${id}>${cur.agentNow}`);
          const m = io(id); m.input = [{ messages: snap.parts.map(([role, text]) => ({ role, text })), approxTokens: snap.tokens }]; m.vin = (el) => RENDER.augment(el, { augment: snap });
        }
        if (ev.name === "generate") {
          const g = st.generate, a = graph.nodes.find((n) => n.kind === "agent" && n.name === g.agent) || byId(cur.agentNow);
          if (a && hasModel(a)) {
            const id = a.id + "::model", m = io(id);
            if (!cur.modelT0[id]) { cur.modelT0[id] = performance.now(); m.input = [{ step: "merge", note: "Combines the answers from " + childAgents(a.id).filter((x) => x.type === "assistant").map((x) => x.name).join(" and ") }]; }
            m.output.push({ text: g.text, sources: g.sources.map((s) => s.title), notes: g.notes }); m.vout = (el) => RENDER.generate(el, { generate: g });
            setSt(id, "success"); setItems(id, m.output.length); flowOff(`${id}>${a.id}`);
            const lg = { node: id, depth: depthOf(a.id) + 1, status: "success", t0: cur.modelT0[id], t1: performance.now(), note: trunc(g.text, 80) };
            cur.logs.push(lg); delete cur.modelT0[id]; logEnd(lg, "success", lg.note);
          }
        }
        break;
      }
      case "agent": {
        cur.agentNow = ev.node; setSt(ev.node, "running");
        const k = incomingKey(ev.node); if (k) { flowOn(k); cur.edgeItems[k] = 1; }
        io(ev.node).input.push({ chatInput: ev.task });
        cur.agentLog[ev.node] = logStart(ev.node, depthOf(ev.node));
        if (ev.planner) { io(ev.node).plan = ev.subs; chatMsg("sys", `🧭 ${esc(name(ev.node))} split this into ${ev.subs.length} sub-task${ev.subs.length > 1 ? "s" : ""}: ${ev.subs.map((s) => "“" + esc(s) + "”").join(" · ")}`); }
        break;
      }
      case "route": {
        const snap = { route: { agent: name(ev.node), task: ev.task, scores: ev.scores, chosen: ev.chosen, missing: ev.missing } };
        io(ev.node).vout = (el) => RENDER.route(el, snap);
        ev.missing.forEach((m) => chatMsg("sys warn", `⚠ This looks like a job for ${E.TOOLS[m].icon} ${E.TOOLS[m].name}, but ${esc(name(ev.node))} isn't connected to it.`));
        break;
      }
      case "call": {
        if (ev.tool === "review") {
          setSt(ev.to, "running"); const k = `${ev.from}>${ev.to}`; flowOn(k); cur.edgeItems[k] = 1; cur.revKey = k;
          cur.agentLog[ev.to] = logStart(ev.to, depthOf(ev.to));
        } else {
          setSt(ev.to, "running"); flowOn(`${ev.from}>${ev.to}`);
          io(ev.to).input.push({ query: ev.input });
          cur.toolLog[ev.to] = logStart(ev.to, depthOf(ev.from) + 1);
        }
        break;
      }
      case "result": {
        const o = ev.out, id = ev.from, d = io(id);
        if ((ev.tool === "kb" || ev.tool === "web") && cur.stage && cur.stage.retrieval) {
          const snap = cur.stage.retrieval;
          d.output = snap.kept.length ? snap.kept.map((h) => ({ chunk: h.c.label, similarity: +h.s.toFixed(3), text: h.c.text })) : [{ result: o.summary }];
          d.vout = (el) => RENDER.retrieval(el, { retrieval: snap });
        } else if (ev.tool === "sql") {
          d.output = o.rows; d.vout = (el) => { el.innerHTML = `<h3>SQL the agent wrote</h3><div class="pg-sql">${esc(o.sql)}</div>${tableHTML(o.rows)}<ul class="pg-notes"><li>${esc(o.summary)}</li><li>${esc((o.facts[0] || {}).text || "")}</li></ul>`; };
        } else if (ev.tool === "calc") d.output = o.error ? [{ error: o.summary }] : [{ expression: o.expr, result: o.value, sentence: o.facts[0].text }];
        else if (ev.tool === "email") d.output = [{ to: o.draft.to, subject: o.draft.subject, body: o.draft.body, sent: o.sent }];
        else d.output = o.facts.length ? o.facts.map((f) => ({ result: f.text })) : [{ result: o.summary }];
        setSt(id, o.error ? "error" : "success"); setItems(id, d.output.length);
        flowOff(`${ev.to}>${id}`, !o.error); logEnd(cur.toolLog[id], o.error ? "error" : "success", o.summary);
        break;
      }
      case "delegate": flowOn(`${ev.from}>${ev.to}`); break;
      case "answer": {
        const d = io(ev.node); d.output.push({ output: ev.text, sources: ev.sources.map((s) => s.title) });
        setSt(ev.node, "success"); setItems(ev.node, d.output.length);
        const k = incomingKey(ev.node); if (k) flowOff(k);
        logEnd(cur.agentLog[ev.node], "success", ev.text);
        break;
      }
      case "review": {
        const d = io(ev.node); d.input = [{ draft: ev.draft }];
        d.output = [{ verdict: ev.verdict, checks: ev.checks.map((c) => (c.ok ? "✓ " : "✕ ") + c.text) }];
        d.vout = (el) => { el.innerHTML = `<h3>Review · ${esc(ev.verdict)}</h3><ul class="nx-checks big">${ev.checks.map((c) => `<li class="${c.ok ? "ok" : "no"}">${c.ok ? "✓" : "✕"} ${esc(c.text)}</li>`).join("")}</ul>${ev.verdict === "fixed" ? '<p class="pg-notes">The drifted sentence was removed before you saw the answer.</p>' : ""}`; };
        const st = ev.verdict === "flagged" ? "warn" : "success"; setSt(ev.node, st); setItems(ev.node, 1);
        if (cur.revKey) flowOff(cur.revKey);
        logEnd(cur.agentLog[ev.node], st, ev.checks.filter((c) => !c.ok).map((c) => c.text).join("; ") || "All checks passed");
        if (ev.verdict !== "approved") chatMsg("sys warn", `🛡️ ${esc(name(ev.node))} ${ev.verdict === "fixed" ? "removed an off-topic sentence" : "flagged the draft"}: ${esc(ev.checks.filter((c) => !c.ok).map((c) => c.text).join("; "))}`);
        break;
      }
      case "warn": chatMsg("sys warn", "⚠ " + esc(ev.text)); break;
      case "final":
        chatMsg("bot", `<p class="txt">${richText(ev.text)}</p>` + (ev.sources.length ? `<ol class="srcs">${ev.sources.map((s, i) => `<li><b>[${i + 1}]</b> ${esc(s.title)} <span>· similarity ${s.score.toFixed(2)}</span></li>`).join("")}</ol>` : "")
          + `<p class="meta">${esc(E.PRESETS[opts.preset].label)} · T ${opts.temperature.toFixed(1)} · top-k ${opts.topk} · ${Math.round(ev.ms)} ms · ${E.Embedder.mode === "minilm" ? "MiniLM" : "hashed"} embeddings</p>`);
        break;
    }
  }

  // ---------------- executions ----------------
  function renderExecs() {
    $("[data-exec-count]", nx).textContent = runs.length ? runs.length : "";
    const el = $("[data-execs]", nx);
    el.innerHTML = runs.length ? `<table class="nx-table nx-exec-table"><thead><tr><th>#</th><th>Message</th><th>Status</th><th>Started</th><th class="num">Duration</th><th></th></tr></thead><tbody>${runs.slice().reverse().map((r) => `<tr>
      <td>${r.n}</td><td>${esc(trunc(r.task, 70))}</td><td><span class="nx-pill ${r.state === "success" ? "ok" : r.state === "running" ? "run" : "bad"}">${{ success: "Success", running: "Running", error: "Error", nothing: "Nothing ran" }[r.state]}</span></td>
      <td>${r.started.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td><td class="num">${r.ms ? (r.ms / 1000).toFixed(1) + " s" : ""}</td>
      <td><button type="button" class="nx-btn" data-open-run="${r.n}"${r.state === "running" ? " disabled" : ""}>Open</button></td></tr>`).join("")}</tbody></table>`
      : `<div class="nx-empty"><span>⏱</span><p>No executions yet</p><small>Every message you send runs the workflow once and is listed here.</small></div>`;
    $$("[data-open-run]", el).forEach((b) => (b.onclick = () => {
      cur = runs.find((r) => r.n === +b.dataset.openRun); logSel = cur.logs.length ? { i: cur.logs.length - 1, auto: true } : null;
      showTab("editor"); render(); renderLogs(); renderDetail();
      const bn = $("[data-banner]", nx); bn.hidden = false; bn.querySelector("span").textContent = `Viewing execution #${cur.n}: “${trunc(cur.task, 60)}”`;
    }));
  }
  function showTab(t) {
    $$("[data-tab]", nx).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
    $("[data-execs]", nx).hidden = t !== "executions"; canvas.hidden = t === "executions";
    if (t === "editor") requestAnimationFrame(() => apply(false));
  }
  function dockTab(t) { $("[data-dock]", nx).dataset.show = t; $$("[data-dt]", nx).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.dt === t))); }

  // ---------------- init ----------------
  function bindChrome() {
    $$("[data-tab]", nx).forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
    $$("[data-dt]", nx).forEach((b) => (b.onclick = () => dockTab(b.dataset.dt)));
    $("[data-collapse]", nx).onclick = (e) => { const d = $("[data-dock]", nx), c = d.classList.toggle("collapsed"); e.currentTarget.setAttribute("aria-expanded", String(!c)); e.currentTarget.textContent = c ? "▴" : "▾"; setTimeout(() => apply(false), 0); };
    $$("[data-exec]", nx).forEach((b) => (b.onclick = () => execute()));
    $("[data-open-panel]", nx).onclick = () => (panel.hidden ? openPanel(null) : closePanel());
    $$("[data-zoom]", nx).forEach((b) => (b.onclick = () => { const z = b.dataset.zoom; if (z === "fit") fit(); else zoomAt(z === "in" ? 1.2 : 1 / 1.2); }));
    $("[data-tidy]", nx).onclick = () => { if (running) return; layout(); render(); fit(); };
    $("[data-banner] button", nx).onclick = () => { $("[data-banner]", nx).hidden = true; cur = runs[runs.length - 1] || null; logSel = null; render(); renderLogs(); renderDetail(); };
    // templates menu
    const tb = $("[data-templates-btn]", nx), menu = $("[data-templates]", nx);
    menu.innerHTML = Object.entries(TEMPLATES).map(([k, t]) => `<button type="button" role="menuitemradio" aria-checked="${k === tpl}" data-template="${k}"><b>${esc(t.label)}</b><small>${esc(t.hint)}</small></button>`).join("");
    const toggle = (on) => { menu.hidden = !on; tb.setAttribute("aria-expanded", String(on)); if (on) $("button", menu).focus({ preventScroll: true }); };
    tb.onclick = () => toggle(menu.hidden);
    $$("[data-rail-templates]", nx).forEach((b) => (b.onclick = () => toggle(true)));
    menu.addEventListener("click", (e) => { const b = e.target.closest("[data-template]"); if (!b || running) return; toggle(false); loadTemplate(b.dataset.template); });
    document.addEventListener("pointerdown", (e) => { if (!menu.hidden && !e.target.closest(".nx-menu") && !e.target.closest("[data-rail-templates]")) toggle(false); });
    menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { toggle(false); tb.focus(); } });
    $("[data-rail-execs]", nx).onclick = () => showTab("executions");
    $("[data-rail-editor]", nx).onclick = () => showTab("editor");
    // chat form
    $("[data-chat-form]", nx).addEventListener("submit", (e) => { e.preventDefault(); execute(chatIn.value || ""); });
    $("[data-suggest]", nx).innerHTML = PROMPTS.map((p, i) => `<button type="button" class="chip" data-sug="${i}">${esc(p.q)}<small>${p.tag}</small></button>`).join("");
    $$("[data-sug]", nx).forEach((b) => (b.onclick = () => execute(PROMPTS[+b.dataset.sug].q)));
    // keyboard
    nx.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { if (!ndv.hidden) { closeNDV(); e.preventDefault(); return; } if (!panel.hidden) { closePanel(); canvas.focus({ preventScroll: true }); return; } }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); execute(); return; }
      if (e.target.closest("input, textarea, select") || !ndv.hidden) return;
      const onCanvas = e.target === canvas || (e.target.closest && e.target.closest(".nx-node"));
      if (!onCanvas) return;
      if ((e.key === "Delete" || e.key === "Backspace") && e.target === canvas && sel) { e.preventDefault(); removeSelected(); }
      else if (e.key === "1" || e.key === "0") fit();
      else if (e.key === "+" || e.key === "=") zoomAt(1.2);
      else if (e.key === "-") zoomAt(1 / 1.2);
      else if (e.key === "n" || e.key === "N") { e.preventDefault(); openPanel(null); }
    });
    ndv.addEventListener("pointerdown", (e) => { if (e.target === ndv) closeNDV(); });
  }
  function renderDocs() {
    $("[data-docs]").innerHTML = E.kbStore.docs.map((d, i) => `<li class="${d.user ? "user" : ""}"><span>${esc(d.title)} <small>· ${d.text.split(/\s+/).length} words</small></span>${d.user ? `<button type="button" data-rm="${i}" aria-label="Remove ${esc(d.title)}">✕</button>` : ""}</li>`).join("");
    $$("[data-rm]").forEach((b) => (b.onclick = () => { E.kbStore.removeDoc(+b.dataset.rm); renderDocs(); }));
  }
  function init() {
    nx = $("[data-nx]"); if (!nx) return;
    canvas = $("[data-canvas]", nx); world = $("[data-world]", nx); nodesEl = $("[data-nodes]", nx); svg = $("[data-edges]", nx);
    panel = $("[data-panel]", nx); ndv = $("[data-ndv]", nx); chatEl = $("[data-chat]", nx); logsEl = $("[data-logs]", nx); detailEl = $("[data-detail]", nx); chatIn = $("#nx-chat-in");
    bindCanvas(); bindPanel(); bindChrome(); chatIntro(); renderExecs(); dockTab("chat");
    $("[data-adddoc]").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      E.kbStore.addDoc(f.title.value.trim(), f.text.value.trim()); f.reset(); renderDocs();
      chatIn.focus({ preventScroll: true }); flash("Document added. Ask about it in the Chat panel."); L.track("pg_add_doc");
    });
    renderDocs();
    const st = $("[data-model]", nx);
    E.Embedder.on((em) => { st.textContent = em.status; st.className = "status pg-model" + (em.loading ? " is-loading" : em.mode === "hash" ? " is-off" : ""); });
    E.Embedder.load();
    loadTemplate("rag");
    let rt, lastW = canvas.clientWidth; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(canvas.clientWidth - lastW) > 40) { lastW = canvas.clientWidth; fit(false); } }, 150); });
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", init); else init();
})();
