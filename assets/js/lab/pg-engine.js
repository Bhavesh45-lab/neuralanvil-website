/* Neural Anvil — Agent Playground engine.
   Real: tokenizer + embeddings (MiniLM in the browser, hashed fallback), vector stores,
   cosine search, tool routing, SQL over an in-memory table, a calculator, memory.
   Simulated: the final language-model wording, built only from retrieved evidence and
   tool results so every sentence can be traced. */
(() => {
  "use strict";
  const DIM = 384;
  const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3";
  const MODEL = "Xenova/all-MiniLM-L6-v2";
  const STOP = new Set("a an the is are was were be been of to in on for at by with and or but if then than so do does did i my me we our you your it its this that these those what which who how when where why can could should would will shall may might get got have has had any not no there their them they he she his her as from about into up out over under per much many more most some such please tell give".split(" "));

  // ---------- small maths ----------
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  const norm = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
  const mean = (vs) => norm(vs[0].map((_, i) => vs.reduce((a, v) => a + v[i], 0) / vs.length));
  function h32(str, seed = 0) { let h = 2166136261 ^ seed; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const words = (s) => s.toLowerCase().replace(/['’]s\b/g, "").match(/[a-z0-9₹%]+(?:\.[0-9]+)?/g) || [];
  const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w);
  const splitSents = (s) => s.split(/(?<=[.!?])\s+(?=[A-Z₹])/).map((x) => x.trim()).filter(Boolean);
  const inr = (n, d = 0) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
  function pca2(vecs) {
    const d = vecs[0].length, m = new Array(d).fill(0);
    vecs.forEach((v) => v.forEach((x, i) => (m[i] += x / vecs.length)));
    const X = vecs.map((v) => v.map((x, i) => x - m[i])), comps = [];
    for (let k = 0; k < 2; k++) {
      let w = norm(Array.from({ length: d }, (_, i) => Math.sin(i * 12.9898 + k * 78.233)));
      for (let it = 0; it < 50; it++) {
        const nw = new Array(d).fill(0);
        X.forEach((x) => { const p = dot(x, w); for (let i = 0; i < d; i++) nw[i] += p * x[i]; });
        comps.forEach((c) => { const p = dot(nw, c); for (let i = 0; i < d; i++) nw[i] -= p * c[i]; });
        w = norm(nw);
      }
      comps.push(w);
    }
    const proj = (v) => { const x = v.map((xi, i) => xi - m[i]); return [dot(x, comps[0]), dot(x, comps[1])]; };
    return { proj, pts: vecs.map(proj) };
  }

  // ---------- embedder ----------
  function hashEmbed(text) {
    const v = new Float64Array(DIM), ws = words(text).filter((w) => !STOP.has(w)).map(stem);
    const add = (t, wt) => { const h = h32(t); v[h % DIM] += (h32(t, 7) & 1 ? 1 : -1) * wt; };
    ws.forEach((w, i) => {
      add(w, 1);
      if (i) add(ws[i - 1] + "_" + w, 0.5);
      if (w.length > 3) for (let j = 0; j <= w.length - 3; j++) add("#" + w.substr(j, 3), 0.22);
    });
    return norm(Array.from(v));
  }
  function approxTokens(text) {
    const out = ["[CLS]"];
    (text.match(/[A-Za-z]+|\d+|[^\sA-Za-z\d]/g) || []).forEach((p) => {
      const w = p.toLowerCase();
      if (w.length <= 6) out.push(w);
      else { out.push(w.slice(0, 5)); for (let i = 5; i < w.length; i += 4) out.push("##" + w.slice(i, i + 4)); }
    });
    out.push("[SEP]");
    return { tokens: out, ids: out.map((t) => (t === "[CLS]" ? 101 : t === "[SEP]" ? 102 : 1000 + (h32(t) % 29000))), real: false };
  }

  const Embedder = {
    mode: "hash", ver: 0, status: "Loading MiniLM…", loading: true, extractor: null, subs: [],
    on(fn) { this.subs.push(fn); fn(this); },
    emit() { this.subs.forEach((f) => f(this)); },
    async embed(texts) {
      if (this.mode === "minilm") return (await this.extractor(texts, { pooling: "mean", normalize: true })).tolist();
      return texts.map(hashEmbed);
    },
    tokenize(text) {
      if (this.mode === "minilm") {
        try {
          const tk = this.extractor.tokenizer, ids = Array.from(tk.encode(text), Number);
          const vocab = tk.model && tk.model.vocab;
          const tokens = ids.map((id) => (vocab && vocab[id] != null ? vocab[id] : tk.decode([id])));
          return { tokens, ids, real: true };
        } catch (e) { /* fall through */ }
      }
      return approxTokens(text);
    },
    async load() {
      try {
        const tf = await import(TRANSFORMERS);
        tf.env.allowLocalModels = false;
        const files = {};
        this.extractor = await tf.pipeline("feature-extraction", MODEL, {
          dtype: "q8",
          progress_callback: (p) => {
            if (p.status === "progress" && p.total) {
              files[p.file] = [p.loaded, p.total];
              const [l, t] = Object.values(files).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
              this.status = `Loading MiniLM… ${Math.round((l / t) * 100)}%`; this.emit();
            }
          },
        });
        this.mode = "minilm"; this.ver++; this.loading = false;
        this.status = "MiniLM embeddings · in your browser"; this.emit();
      } catch (e) {
        console.warn("[playground] MiniLM unavailable, using hashed embeddings", e);
        this.loading = false; this.status = "Hashed embeddings (offline mode)"; this.emit();
      }
    },
    get threshold() { return this.mode === "minilm" ? 0.33 : 0.12; },
  };

  // ---------- vector store ----------
  class VectorStore {
    constructor(name, docs, chunkWords = 40) { this.name = name; this.docs = docs; this.chunkWords = chunkWords; this.ver = -1; this.dirty = true; this.chunks = []; }
    setChunkWords(n) { if (n !== this.chunkWords) { this.chunkWords = n; this.dirty = true; } }
    addDoc(title, text) { this.docs.push({ title, text, user: true }); this.dirty = true; }
    removeDoc(i) { this.docs.splice(i, 1); this.dirty = true; }
    rechunk() {
      this.chunks = [];
      this.docs.forEach((d, di) => {
        const sents = splitSents(d.text); let cur = [], n = 0, part = 0;
        const push = () => { part++; this.chunks.push({ doc: di, title: d.title, part, text: cur.join(" "), sents: [...cur] }); cur = []; n = 0; };
        sents.forEach((s) => { const w = s.split(/\s+/).length; if (n + w > this.chunkWords && cur.length) push(); cur.push(s); n += w; });
        if (cur.length) push();
      });
      this.chunks.forEach((c) => { const many = this.chunks.filter((x) => x.doc === c.doc).length > 1; c.label = many ? `${c.title} (part ${c.part})` : c.title; });
    }
    async ensure() {
      if (!this.dirty && this.ver === Embedder.ver) return;
      this.rechunk();
      const vecs = await Embedder.embed(this.chunks.map((c) => c.title + ". " + c.text));
      this.chunks.forEach((c, i) => (c.vec = vecs[i]));
      this.space = this.chunks.length > 2 ? pca2(vecs) : null;
      this.ver = Embedder.ver; this.dirty = false;
    }
    async search(qv) { await this.ensure(); return this.chunks.map((c, i) => ({ c, i, s: dot(qv, c.vec) })).sort((a, b) => b.s - a.s); }
  }

  const HANDBOOK = [
    { title: "Annual leave", text: "Full-time employees receive 24 days of paid annual leave per calendar year, plus 10 public holidays. Up to 8 unused days can be carried over to the next year. Leave requests should be raised in the HR portal at least two weeks in advance." },
    { title: "Sick leave", text: "Employees get 12 days of paid sick leave each year. A medical certificate is required for absences longer than two consecutive days. Sick leave does not carry over." },
    { title: "Refund policy", text: "Monthly plans can be cancelled at any time and the current month is not refunded. Annual plans are refunded in full within 30 days of purchase. After 30 days, unused months on an annual plan are refunded pro rata, minus a 10% processing fee." },
    { title: "Uptime SLA", text: "Northwind guarantees 99.95% monthly uptime for production workloads on Business and Enterprise plans. If we miss the target, customers receive service credits of 10% of the monthly fee for every 0.1% below the guarantee, up to 50%." },
    { title: "Security incidents", text: "If you suspect a security incident, such as a hacked laptop, a phishing email or a leaked password, disconnect the device from the network immediately. Report it to security@northwind.example or the 24/7 security hotline. Do not try to investigate it yourself." },
    { title: "Data residency", text: "Data for customers in India is stored in our Mumbai and Hyderabad regions and never leaves the country unless the customer enables cross-region backup. All data is encrypted at rest with AES-256 and in transit with TLS 1.3." },
    { title: "Remote work", text: "Employees may work remotely up to three days a week with their manager's approval. Everyone on a hybrid or remote arrangement receives a monthly internet allowance of ₹1,500." },
    { title: "Travel and expenses", text: "Business travel must be booked through the travel portal. Hotel stays are reimbursed up to ₹7,000 per night in metro cities and ₹4,500 elsewhere. Receipts must be submitted within 30 days of returning." },
    { title: "Plans and pricing", text: "Northwind offers three plans: Starter at ₹2,000 per month, Business at ₹9,500 per month, and Enterprise with custom pricing. Paying annually saves 20% on Starter and Business." },
    { title: "Learning budget", text: "Every employee has an annual learning budget of ₹40,000 for courses, books and conferences. Unused learning budget does not roll over to the next year." },
  ];
  const WEB = [
    { title: "What are embeddings?", text: "An embedding is a list of numbers that represents the meaning of a piece of text. Texts with similar meanings get vectors that point in similar directions. Similarity is usually measured with cosine similarity, from -1 to 1." },
    { title: "What is a vector database?", text: "A vector database stores embeddings and finds the nearest ones to a query vector very quickly. It uses approximate nearest-neighbour indexes such as HNSW so search stays fast across millions of documents. Examples include pgvector, Qdrant and Pinecone." },
    { title: "Retrieval-augmented generation (RAG)", text: "Retrieval-augmented generation retrieves relevant passages from your own data and adds them to the prompt before the model answers. This grounds the answer in sources and reduces hallucination. The model is asked to cite the passages it used." },
    { title: "AI agents and tool use", text: "An AI agent is a language model in a loop that can decide which tool to call next, read the result, and continue until the task is done. Tools are described to the model with a name, a purpose and the inputs they accept. Frameworks such as LangGraph and CrewAI orchestrate these loops and hand work between agents." },
    { title: "System prompts", text: "A system prompt sets an assistant's role, tone and rules before the user speaks. Changing the system prompt changes how the same facts are presented, how cautious the model is, and whether it refuses when evidence is missing." },
    { title: "Temperature", text: "Temperature controls randomness when a model picks its next token. Low temperature gives focused, repeatable answers. High temperature gives more varied wording but increases the chance of drifting off-topic." },
    { title: "Chunking", text: "Before documents are embedded they are split into chunks. Small chunks give precise matches but can lose context. Large chunks keep context but blur the meaning of the vector." },
    { title: "Fine-tuning versus RAG", text: "Fine-tuning changes a model's weights to teach it a style or task. RAG leaves the model unchanged and supplies fresh facts at query time. Most business assistants use RAG for knowledge and fine-tuning only for behaviour." },
  ];

  // ---------- SQL table ----------
  const REGIONS = ["North", "South", "East", "West"], PRODUCTS = ["Sensor NS-40", "Edge Gateway", "Cloud Plan", "Support Pack"], QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
  const SALES = (() => {
    const rows = [], base = { "Sensor NS-40": 58, "Edge Gateway": 92, "Cloud Plan": 140, "Support Pack": 36 }, price = { "Sensor NS-40": 0.0245, "Edge Gateway": 0.118, "Cloud Plan": 0.95, "Support Pack": 0.06 };
    const rmul = { North: 1.0, South: 1.22, East: 0.84, West: 1.1 }, qmul = { Q1: 0.86, Q2: 0.95, Q3: 1.04, Q4: 1.21 };
    let s = 11;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    REGIONS.forEach((g) => PRODUCTS.forEach((p) => QUARTERS.forEach((q) => {
      const revenue = Math.round(base[p] * rmul[g] * qmul[q] * (0.9 + r() * 0.2) * 10) / 10;
      rows.push({ region: g, product: p, quarter: q, revenue, units: Math.round(revenue / price[p]) });
    })));
    return rows;
  })();

  function planSQL(task) {
    const t = task.toLowerCase(), where = [];
    REGIONS.forEach((r) => { if (new RegExp("\\b" + r.toLowerCase() + "\\b").test(t)) where.push(["region", r]); });
    const q = t.match(/\bq([1-4])\b/); if (q) where.push(["quarter", "Q" + q[1]]);
    PRODUCTS.forEach((p) => { const k = p.toLowerCase().split(" ")[0]; if (new RegExp("\\b" + k).test(t) && !/which product|each product|by product/.test(t)) where.push(["product", p]); });
    const metric = /\bunits?\b|volume|quantity|how many .*sold/.test(t) ? "units" : "revenue";
    let group = null;
    if (/by region|per region|each region|which region/.test(t)) group = "region";
    else if (/by product|per product|each product|which product/.test(t)) group = "product";
    else if (/by quarter|per quarter|each quarter|which quarter|trend/.test(t)) group = "quarter";
    const top = /\b(most|top|best|highest|largest|leading)\b/.test(t), low = /\b(least|lowest|worst|smallest)\b/.test(t);
    if ((top || low) && !group) group = /region/.test(t) ? "region" : /quarter/.test(t) ? "quarter" : "product";
    const share = /share|percent|percentage|proportion/.test(t);
    let sql = `SELECT ${group ? group + ", " : ""}SUM(${metric}) AS total_${metric}\nFROM sales`;
    if (where.length) sql += `\nWHERE ` + where.map(([k, v]) => `${k} = '${v}'`).join(" AND ");
    if (group) sql += `\nGROUP BY ${group}\nORDER BY total_${metric} ${low ? "ASC" : "DESC"}` + (top || low ? "\nLIMIT 1" : "");
    sql += ";";
    const filtered = SALES.filter((row) => where.every(([k, v]) => row[k] === v));
    let rows;
    if (group) {
      const m = new Map(); filtered.forEach((row) => m.set(row[group], (m.get(row[group]) || 0) + row[metric]));
      rows = [...m.entries()].map(([g, v]) => ({ [group]: g, ["total_" + metric]: Math.round(v * 10) / 10 })).sort((a, b) => (low ? 1 : -1) * (a["total_" + metric] - b["total_" + metric]));
      if (top || low) rows = rows.slice(0, 1);
    } else rows = [{ ["total_" + metric]: Math.round(filtered.reduce((a, row) => a + row[metric], 0) * 10) / 10 }];
    const grand = Math.round(SALES.filter((row) => where.every(([k, v]) => k === group || row[k] === v)).reduce((a, row) => a + row[metric], 0) * 10) / 10;
    return { sql, rows, metric, group, where, share, top, low, grand, scanned: filtered.length };
  }
  const fmtMetric = (metric, v) => (metric === "units" ? Number(v).toLocaleString("en-IN") + " units" : inr(v, 1) + " lakh");

  // ---------- calculator (safe shunting-yard) ----------
  function evaluate(expr) {
    const toks = expr.replace(/\s+/g, "").match(/\d+(?:\.\d+)?|[-+*/^()]/g);
    if (!toks || toks.join("") !== expr.replace(/\s+/g, "")) throw new Error("bad expression");
    const out = [], ops = [], prec = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3, "u": 4 };
    let prev = null;
    for (const t of toks) {
      if (/\d/.test(t)) out.push(parseFloat(t));
      else if (t === "(") ops.push(t);
      else if (t === ")") { while (ops.length && ops[ops.length - 1] !== "(") out.push(ops.pop()); ops.pop(); }
      else {
        const op = t === "-" && (prev === null || /[-+*/^(]/.test(prev)) ? "u" : t;
        while (ops.length && ops[ops.length - 1] !== "(" && (prec[ops[ops.length - 1]] > prec[op] || (prec[ops[ops.length - 1]] === prec[op] && op !== "^" && op !== "u"))) out.push(ops.pop());
        ops.push(op);
      }
      prev = t;
    }
    while (ops.length) out.push(ops.pop());
    const st = [];
    out.forEach((x) => {
      if (typeof x === "number") return st.push(x);
      if (x === "u") return st.push(-st.pop());
      const b = st.pop(), a = st.pop();
      st.push(x === "+" ? a + b : x === "-" ? a - b : x === "*" ? a * b : x === "/" ? a / b : Math.pow(a, b));
    });
    if (st.length !== 1 || !isFinite(st[0])) throw new Error("bad expression");
    return st[0];
  }
  function extractExpr(task) {
    const t = task.replace(/[×x](?=\s*\d)/g, "*").replace(/÷/g, "/").replace(/₹|rs\.?/gi, "");
    const pct = t.match(/(\d[\d,]*(?:\.\d+)?)\s*%\s*(?:gst|tax|discount|interest)?\s*(?:of|on)\s*(\d[\d,]*(?:\.\d+)?)/i);
    if (pct) return { expr: `${pct[1].replace(/,/g, "")} / 100 * ${pct[2].replace(/,/g, "")}`, label: `${pct[1]}% of ${pct[2]}` };
    const cands = (t.match(/[\d(][\d,.\s()+\-*/^]*[\d)]/g) || []).map((s) => s.replace(/,(?=\d{2,3}\b)/g, "").trim()).filter((s) => /[-+*/^]/.test(s));
    if (cands.length) { const e = cands.sort((a, b) => b.length - a.length)[0]; return { expr: e, label: e }; }
    return null;
  }

  // ---------- tools ----------
  const kbStore = new VectorStore("Northwind handbook", HANDBOOK.map((d) => ({ ...d })));
  const webStore = new VectorStore("Web (sandboxed)", WEB.map((d) => ({ ...d })), 60);
  const memory = [];

  async function retrieve(store, task, ctx, toolName) {
    const t0 = performance.now();
    const qv = ctx.qvec;
    const hits = await store.search(qv);
    const k = ctx.opts.topk, thr = Embedder.threshold;
    const top = hits.slice(0, k), kept = top.filter((h) => h.s >= thr && h.s >= hits[0].s * (Embedder.mode === "minilm" ? 0.84 : 0.72));
    // pick evidence sentences inside the kept chunks by sentence similarity
    let evidence = [];
    if (kept.length) {
      const sents = kept.flatMap((h) => h.c.sents.map((s) => ({ s, h })));
      const sv = await Embedder.embed(sents.map((x) => x.s));
      sents.forEach((x, i) => (x.sim = dot(qv, sv[i])));
      const best = Math.max(...sents.map((x) => x.sim));
      evidence = sents.filter((x) => x.sim >= best * (Embedder.mode === "minilm" ? 0.82 : 0.6)).sort((a, b) => b.sim - a.sim).slice(0, 3);
    }
    // a weak "drift" candidate the sampler may pick at high temperature
    const below = hits.find((h) => !kept.includes(h));
    const drift = below ? { s: below.c.sents[0], h: below } : null;
    ctx.stage.retrieval = { store: store.name, tool: toolName, hits, k, thr, kept, space: store.space, qv, ms: performance.now() - t0, chunkWords: store.chunkWords, nChunks: store.chunks.length };
    ctx.stage.retrievals.push(ctx.stage.retrieval);
    const facts = evidence.map((x) => ({ text: x.s, src: { title: x.h.c.label, store: store.name, score: x.h.s } }));
    return {
      summary: kept.length ? `${kept.length} of top-${k} passages above threshold ${thr.toFixed(2)}: ` + kept.map((h) => `${h.c.label} (${h.s.toFixed(2)})`).join(", ") : `No passage scored above ${thr.toFixed(2)} (best: ${hits[0].c.label}, ${hits[0].s.toFixed(2)}).`,
      facts, drift: drift && { text: drift.s, src: { title: drift.h.c.label, store: store.name, score: drift.h.s } },
      context: kept.map((h) => ({ title: h.c.label, text: h.c.text })),
    };
  }

  const TOOLS = {
    kb: {
      name: "Knowledge base", short: "Vector DB", icon: "📚", desc: "Searches Northwind's internal handbook (policies, plans, SLAs) with embeddings.",
      intents: ["company policy", "how many days of annual leave", "refund policy for annual plan", "uptime SLA guarantee", "laptop hacked security incident", "travel expense hotel limit", "where is customer data stored", "pricing plans cost", "remote work allowance", "learning budget"],
      rule: /polic|leave|holiday|refund|uptime|sla\b|laptop|hack|phish|security|incident|report (?:a|an|it)|expense|travel|hotel|reimburs|pricing|plan\b|plans|customer data|data (?:stored|kept|residency|location)|remote|work from home|allowance|learning budget|gift|handbook|northwind/i,
      run: (task, ctx) => retrieve(kbStore, task, ctx, "kb"),
    },
    web: {
      name: "Web search", short: "Sandboxed", icon: "🌐", desc: "Searches a small offline index of public articles about AI concepts.",
      intents: ["what is an embedding", "explain vector database", "what is retrieval augmented generation", "how do AI agents use tools", "what does temperature do", "what is a system prompt", "fine-tuning vs RAG", "explain chunking"],
      rule: /\b(embedding|vector database|vector db|rag\b|retrieval.augmented|agent|tool use|temperature|system prompt|chunk|fine.?tun|hallucinat|llm|language model)/i,
      run: (task, ctx) => retrieve(webStore, task, ctx, "web"),
    },
    sql: {
      name: "SQL database", short: "sales table", icon: "🗄️", desc: "Runs read-only SQL on a 64-row sales table (region, product, quarter, revenue, units).",
      intents: ["total sales revenue in a region", "units sold by product", "which product sold the most", "revenue by quarter", "sales trend", "top region by revenue"],
      rule: /\b(sales|revenue|units|sold|q[1-4]|quarter|region|north|south|east|west)\b/i,
      run: async (task, ctx) => {
        const p = planSQL(task);
        const r = p.rows[0], key = "total_" + p.metric;
        let text;
        const scope = p.where.filter(([k]) => k !== p.group).map(([k, v]) => (k === "region" ? `the ${v} region` : k === "quarter" ? v : v)).join(" in ");
        if (p.group && (p.top || p.low)) text = `${r[p.group]} had the ${p.top ? "highest" : "lowest"} ${p.metric === "units" ? "units sold" : "revenue"}${scope ? " in " + scope : ""}: ${fmtMetric(p.metric, r[key])}.`;
        else if (p.group) text = `${p.metric === "units" ? "Units" : "Revenue"} by ${p.group}${scope ? " in " + scope : ""}: ` + p.rows.map((x) => `${x[p.group]} ${fmtMetric(p.metric, x[key])}`).join(", ") + ".";
        else text = `Total ${p.metric === "units" ? "units sold" : "revenue"}${scope ? " in " + scope : ""} was ${fmtMetric(p.metric, r[key])}.`;
        ctx.vars.value = r[key]; ctx.vars.total = p.grand; ctx.vars.metric = p.metric; ctx.vars.label = p.group ? r[p.group] : "";
        ctx.vars.wantShare = p.share;
        return { summary: `${p.rows.length} row(s) from ${p.scanned} matching records`, sql: p.sql, rows: p.rows, facts: [{ text, src: { title: "SQL · sales", tool: true } }] };
      },
    },
    calc: {
      name: "Calculator", short: "exact maths", icon: "🧮", desc: "Evaluates arithmetic exactly, including percentages, so the model never does mental maths.",
      intents: ["calculate 18% of 56350", "what is 1250 times 12", "percentage share", "add these numbers", "how much is the tax"],
      rule: /\d\s*[-+*/x×÷^%]\s*\d|\bpercent|\d\s*%\s*(?:gst|tax|of|on)|\bshare\b|calculate|how much is/i,
      run: async (task, ctx) => {
        let e = extractExpr(task), label;
        if (!e && ctx.vars.value != null && ctx.vars.total) {
          e = { expr: `${ctx.vars.value} / ${ctx.vars.total} * 100`, label: "share of total" };
        }
        if (!e) return { summary: "No arithmetic found in the instruction.", facts: [], error: true };
        let v;
        try { v = evaluate(e.expr); } catch (err) { return { summary: `Could not parse "${e.expr}".`, facts: [], error: true }; }
        const rounded = Math.round(v * 100) / 100;
        label = e.label === "share of total"
          ? `${ctx.vars.label || "That"} is ${rounded.toFixed(1)}% of the total (${fmtMetric(ctx.vars.metric, ctx.vars.value)} of ${fmtMetric(ctx.vars.metric, ctx.vars.total)}).`
          : /%/.test(e.label) ? `${e.label.replace(/(\d[\d,]*)$/, (m) => "₹" + Number(m.replace(/,/g, "")).toLocaleString("en-IN"))} is ${inr(rounded, rounded % 1 ? 2 : 0)}.` : `${e.expr} = ${rounded.toLocaleString("en-IN")}.`;
        return { summary: `${e.expr} = ${rounded}`, expr: e.expr, value: rounded, facts: [{ text: label, src: { title: "Calculator", tool: true } }] };
      },
    },
    email: {
      name: "Email", short: "needs approval", icon: "✉️", desc: "Drafts an email from the agent's findings. Sending always waits for a human to approve.",
      intents: ["email this to the team", "send a summary to finance", "notify support by email", "draft an email"],
      rule: /\b(?:e-?mail|send|forward|mail)\s+(?:(?:it|this|that|them|me|us|him|her|a|an|the)\b|[\w.+-]+@)|\bnotify\b/i,
      run: async (task, ctx) => {
        const t = task.toLowerCase();
        const to = (task.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [])[0] || (/support/.test(t) ? "support@northwind.example" : /finance/.test(t) ? "finance@northwind.example" : /\bhr\b|people team/.test(t) ? "hr@northwind.example" : /sales/.test(t) ? "sales@northwind.example" : "team@northwind.example");
        const known = (ctx.carry || []).concat(ctx.facts);
        const body = known.length ? known.map((f) => "• " + f.text).join("\n") : "(No findings yet. The agent had nothing to summarise.)";
        const draft = { to, subject: "Summary: " + task.replace(/\s*(and|then)?\s*(e-?mail|send|notify).*$/i, "").slice(0, 60), body };
        const ok = await ctx.approve(draft);
        return { summary: ok ? `Sent to ${to} (sandbox, nothing really leaves this page).` : `Held as a draft. You rejected sending.`, draft, sent: ok, facts: [{ text: ok ? `I emailed this summary to ${to} after you approved it.` : `I drafted an email to ${to} but didn't send it, because you rejected it.`, src: { title: "Email", tool: true }, action: true }] };
      },
    },
    memory: {
      name: "Memory", short: "remembers you", icon: "🧠", desc: "Stores facts you tell it and recalls them later in the session.",
      intents: ["remember that my team is", "what is my name", "which team am I on", "what did I tell you", "recall my preference"],
      rule: /\bremember\b|\bmy (?:name|team|role|manager|preference)\b|\bwhich team am i\b|what did i (?:tell|say)|who am i/i,
      run: async (task, ctx) => {
        const m = task.match(/remember (?:that )?(.+)/i);
        if (m) {
          const fact = m[1].replace(/[.!]+$/, "").replace(/\bmy\b/gi, "your").replace(/\bI am\b|\bI'm\b/gi, "you are").replace(/\bI\b/g, "you");
          memory.push({ text: fact, vec: (await Embedder.embed([fact]))[0] });
          return { summary: `Stored: "${fact}" (${memory.length} item(s) in memory)`, facts: [{ text: `Got it. I'll remember that ${fact}.`, src: { title: "Memory", tool: true } }] };
        }
        if (!memory.length) return { summary: "Memory is empty.", facts: [{ text: "You haven't told me anything to remember yet. Try “Remember that my team is Platform Engineering”.", src: { title: "Memory", tool: true } }] };
        const scored = memory.map((x) => ({ x, s: dot(ctx.qvec, x.vec) })).sort((a, b) => b.s - a.s);
        return { summary: `Best memory match ${scored[0].s.toFixed(2)}: "${scored[0].x.text}"`, facts: [{ text: `You told me earlier that ${scored[0].x.text}.`, src: { title: "Memory", tool: true } }] };
      },
    },
  };
  const ORDER = ["memory", "kb", "web", "sql", "calc", "email"];

  let intentVecs = null, intentVer = -1;
  async function ensureIntents() {
    if (intentVecs && intentVer === Embedder.ver) return;
    intentVecs = {};
    for (const [k, t] of Object.entries(TOOLS)) intentVecs[k] = mean(await Embedder.embed([t.desc, ...t.intents]));
    intentVer = Embedder.ver;
  }
  async function route(task, qvec, connected) {
    await ensureIntents();
    const all = Object.keys(TOOLS).map((k) => {
      const sem = dot(qvec, intentVecs[k]), rule = TOOLS[k].rule.test(task) ? 0.45 : 0;
      return { tool: k, sem, rule, score: Math.min(1, Math.max(0, sem) + rule) };
    }).sort((a, b) => b.score - a.score);
    const usable = all.filter((x) => connected.includes(x.tool));
    const best = usable[0] ? usable[0].score : 0;
    let chosen = usable.filter((x) => x.score >= 0.45 && x.score >= best - 0.35 && (x.tool !== "email" || x.rule)).slice(0, 3).map((x) => x.tool);
    // "share of total" after a SQL lookup needs the calculator too
    if (chosen.includes("sql") && connected.includes("calc") && /share|percent|proportion/i.test(task) && !chosen.includes("calc")) chosen.push("calc");
    const fallback = usable.find((x) => x.tool !== "email" || x.rule);
    if (!chosen.length && fallback && fallback.score >= 0.3) chosen = [fallback.tool];
    chosen.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const missing = all.filter((x) => x.score >= 0.45 && !connected.includes(x.tool) && (x.tool !== "email" || x.rule)).map((x) => x.tool);
    all.forEach((x) => (x.chosen = chosen.includes(x.tool)));
    return { scores: all, chosen, missing };
  }

  // ---------- system prompts & simulated generation ----------
  const PRESETS = {
    concise: { label: "Concise", prompt: "You are a helpful assistant. Answer in at most two sentences. Cite sources as [n]." },
    detailed: { label: "Detailed analyst", prompt: "You are a thorough analyst. Explain the answer as short bullet points, show where each fact came from, and finish with a list of sources." },
    strict: { label: "Strictly grounded", prompt: "Answer ONLY from the provided context and tool results. Every claim must cite a source. If the answer is not in the context, say you don't know. Never guess." },
    friendly: { label: "Friendly", prompt: "You are a warm, upbeat assistant. Be conversational and encouraging, keep it short, and still cite sources as [n]." },
  };
  const ROLE_PROMPTS = {
    assistant: "Use the tools you are connected to. Think step by step: decide which tool fits, call it, read the result, then answer.",
    planner: "Break the user's request into sub-tasks. Hand each sub-task to the teammate whose tools fit it best, then combine their answers.",
    reviewer: "Check the draft answer before it reaches the user: every fact must come from a cited source or a tool result, and nothing irreversible may happen without approval.",
  };

  function softPick(options, T, rand) {
    // options: [{v, logit}] → sample with softmax(logit / T)
    const z = options.map((o) => o.logit / Math.max(0.05, T)), m = Math.max(...z), e = z.map((x) => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0);
    let r = rand(), acc = 0;
    for (let i = 0; i < options.length; i++) { acc += e[i] / s; if (r <= acc) return { pick: options[i].v, probs: options.map((o, j) => ({ v: o.v, p: e[j] / s })) }; }
    return { pick: options[0].v, probs: options.map((o, j) => ({ v: o.v, p: e[j] / s })) };
  }

  function generate({ preset, temperature, facts, drift, rand }) {
    const notes = [];
    let use = facts.slice();
    // high temperature: the sampler may wander onto a weakly related passage
    if (drift && temperature >= 1.2 && preset !== "strict") {
      const d = softPick([{ v: false, logit: 1.4 }, { v: true, logit: 0.3 }], temperature, rand);
      notes.push(`Temperature ${temperature.toFixed(1)}: ${Math.round(d.probs[1].p * 100)}% chance to wander onto a below-threshold passage${d.pick ? ", and it did" : ""}.`);
      if (d.pick) use.push({ ...drift, drifted: true });
    }
    // number the cited sources
    const srcs = [];
    const cite = (f) => {
      if (!f.src || f.src.tool) return "";
      let n = srcs.findIndex((s) => s.title === f.src.title) + 1;
      if (!n) { srcs.push(f.src); n = srcs.length; }
      return `[${n}]`;
    };
    if (!use.length) {
      const text = preset === "strict" ? "I don't know. Nothing in the connected sources or tools answers this, and I'm not allowed to guess."
        : preset === "friendly" ? "Hmm, I couldn't find that in anything I'm connected to, so I'd rather not make it up! Could you connect a tool or knowledge source that covers it?"
          : preset === "detailed" ? "• None of the connected tools returned relevant evidence.\n• An ungrounded model would answer anyway, which is how hallucinations happen.\n• Connect a matching tool or add a document to the knowledge base."
            : "I couldn't find this in the connected sources or tools, so I won't guess.";
      return { text, sources: [], notes: notes.concat(["No evidence: answer refuses instead of inventing facts."]) };
    }
    const line = (f) => `${f.text}${cite(f) ? " " + cite(f) : ""}${f.drifted ? " (drifted)" : ""}`;
    let text;
    if (preset === "concise") { const act = use.filter((f) => f.action); text = use.filter((f) => !f.action).slice(0, 2).concat(act).map(line).join(" "); }
    else if (preset === "detailed") text = "Here's what I found:\n" + use.map((f) => "• " + line(f) + (f.src && f.src.tool ? ` (via ${f.src.title})` : "")).join("\n");
    else if (preset === "strict") {
      const grounded = use.filter((f) => f.src);
      text = grounded.map(line).join(" ");
      notes.push("Strict mode: only sentences with a source or tool result are allowed.");
    } else {
      const open = softPick([{ v: "Great question!", logit: 1.2 }, { v: "Happy to help!", logit: 1.0 }, { v: "Sure thing.", logit: 0.7 }, { v: "Ooh, good one.", logit: 0.1 }], temperature, rand);
      const close = softPick([{ v: "Anything else I can dig into?", logit: 1 }, { v: "Hope that helps!", logit: 0.9 }, { v: "Want me to go deeper?", logit: 0.4 }], temperature, rand);
      notes.push(`Opening sampled at T=${temperature.toFixed(1)}: ` + open.probs.map((p) => `“${p.v}” ${Math.round(p.p * 100)}%`).join(", "));
      text = `${open.pick} ${use.slice(0, 3).map(line).join(" ")} ${close.pick}`;
    }
    if (preset === "concise" && use.filter((f) => !f.action).length > 2) notes.push(`Concise mode kept 2 of ${use.filter((f) => !f.action).length} facts (actions are always reported).`);
    return { text, sources: srcs, notes };
  }

  function buildPrompt({ preset, role, task, context, toolResults }) {
    const parts = [["system", `${PRESETS[preset].prompt}\n${ROLE_PROMPTS[role]}`]];
    if (context.length) parts.push(["context", context.map((c, i) => `[${i + 1}] ${c.title}\n${c.text}`).join("\n\n")]);
    if (toolResults.length) parts.push(["tools", toolResults.join("\n")]);
    parts.push(["user", task]);
    return parts;
  }

  // ---------- orchestration ----------
  function splitTask(task) {
    const parts = task.split(/\s*(?:;|\band then\b|\bthen\b|\band also\b|,\s*and\b|\band\b(?=\s+(?:email|send|notify|tell|calculate|explain|find|check|what|how|show|list)))\s*/i).map((s) => s.trim()).filter((s) => s.length > 3);
    return parts.length ? parts : [task];
  }

  async function run(graph, task, opts, hooks) {
    const emit = hooks.emit, rand = mulberry(opts.seed || 1);
    const agents = graph.nodes.filter((n) => n.kind === "agent");
    const childrenOf = (id) => graph.edges.filter((e) => e.from === id).map((e) => graph.nodes.find((n) => n.id === e.to)).filter(Boolean);
    const incoming = new Set(graph.edges.map((e) => e.to));
    const roots = agents.filter((a) => !incoming.has(a.id));
    if (!agents.length) { emit({ type: "warn", text: "Add an agent to the canvas first." }); return null; }
    if (!roots.length) { emit({ type: "warn", text: "Every agent has an incoming connection, so there's no entry point. Remove a loop." }); return null; }
    if (roots.length > 1) emit({ type: "warn", text: `${roots.length} agents have no incoming connection; starting with “${roots[0].name}”.` });

    const stage = { retrievals: [], retrieval: null };
    const t0 = performance.now();
    const qtok = Embedder.tokenize(task);
    const qvec = (await Embedder.embed([task]))[0];
    stage.prompt = { task, preset: opts.preset, temperature: opts.temperature, topk: opts.topk };
    stage.tokens = qtok; stage.embedding = { vec: qvec, ms: performance.now() - t0, mode: Embedder.mode };
    emit({ type: "stage", name: "prompt", stage }); emit({ type: "stage", name: "tokens", stage }); emit({ type: "stage", name: "embedding", stage });

    async function runAssistant(agent, subtask, carry = [], shared = {}) {
      emit({ type: "agent", node: agent.id, task: subtask, text: `${agent.name} is working on: “${subtask}”` });
      const tools = childrenOf(agent.id).filter((n) => n.kind === "tool");
      const reviewers = childrenOf(agent.id).filter((n) => n.kind === "agent" && n.type === "reviewer");
      const sv = subtask === task ? qvec : (await Embedder.embed([subtask]))[0];
      const r = await route(subtask, sv, tools.map((t) => t.type));
      stage.route = { agent: agent.name, ...r, task: subtask };
      emit({ type: "route", node: agent.id, task: subtask, ...r, tools });
      emit({ type: "stage", name: "route", stage });
      r.missing.forEach((m) => emit({ type: "warn", text: `This looks like a job for ${TOOLS[m].icon} ${TOOLS[m].name}, but ${agent.name} isn't connected to it. Drag a connection to add it.` }));
      const ctx = { qvec: sv, opts, vars: shared, facts: [], carry, stage, approve: hooks.approve };
      let drift = null; const context = [], toolResults = [];
      for (const type of r.chosen) {
        const node = tools.find((t) => t.type === type);
        emit({ type: "call", from: agent.id, to: node.id, tool: type, input: subtask });
        await hooks.pause(380);
        const out = await TOOLS[type].run(subtask, ctx);
        ctx.facts.push(...out.facts);
        if (out.drift && !drift) drift = stage.drift = out.drift;
        if (out.context) context.push(...out.context);
        if (type !== "kb" && type !== "web") toolResults.push(`${TOOLS[type].name}: ${out.sql ? out.sql.replace(/\n/g, " ") + " → " : ""}${out.facts.map((f) => f.text).join(" ") || out.summary}`);
        emit({ type: "result", from: node.id, to: agent.id, tool: type, out });
        if (type === "kb" || type === "web") emit({ type: "stage", name: "retrieval", stage });
        await hooks.pause(260);
      }
      stage.augment = { parts: buildPrompt({ preset: opts.preset, role: agent.type, task: subtask, context, toolResults }) };
      const full = stage.augment.parts.map((p) => p[1]).join("\n");
      stage.augment.tokens = Embedder.tokenize(full).tokens.length;
      emit({ type: "stage", name: "augment", stage });
      const g = generate({ preset: opts.preset, temperature: opts.temperature, facts: ctx.facts, drift, rand });
      stage.generate = { ...g, agent: agent.name };
      emit({ type: "stage", name: "generate", stage });
      emit({ type: "answer", node: agent.id, text: g.text, sources: g.sources });
      let result = { text: g.text, sources: g.sources, facts: ctx.facts };
      for (const rv of reviewers) result = await runReviewer(rv, agent, result);
      return result;
    }

    async function runReviewer(rv, author, draft) {
      emit({ type: "call", from: author.id, to: rv.id, tool: "review", input: "draft answer" });
      await hooks.pause(300);
      const checks = [];
      const srcFacts = draft.facts.filter((f) => f.src && !f.src.tool);
      const nums = (draft.text.replace(/\[\d+\]/g, "").match(/₹?\d[\d,.]*%?/g) || []);
      const unsupported = nums.filter((n) => !draft.facts.some((f) => f.text.includes(n.replace(/[.,]$/, ""))));
      checks.push({ ok: !unsupported.length, text: unsupported.length ? `Numbers not found in any source: ${unsupported.join(", ")}` : `All ${nums.length} numbers trace back to a source or tool` });
      const hasCites = !srcFacts.length || /\[\d+\]/.test(draft.text);
      checks.push({ ok: hasCites, text: hasCites ? (srcFacts.length ? "Retrieved facts are cited" : "No retrieved facts needed citing") : "Facts from documents are missing citations" });
      const drifted = /\(drifted\)/.test(draft.text);
      checks.push({ ok: !drifted, text: drifted ? "Contains a sentence from a below-threshold passage (off-topic drift)" : "No off-topic content" });
      const unsentOk = !/emailed/.test(draft.text) || /after you approved/.test(draft.text);
      checks.push({ ok: unsentOk, text: "No irreversible action without human approval" });
      let text = draft.text;
      if (drifted) text = text.split(/(?<=[.!?\]])\s+/).filter((s) => !/\(drifted\)/.test(s)).join(" ").replace(/\s*\(drifted\)/g, "");
      const ok = checks.every((c) => c.ok) || (drifted && checks.filter((c) => !c.ok).length === 1);
      emit({ type: "review", node: rv.id, draft: draft.text, checks, verdict: checks.every((c) => c.ok) ? "approved" : drifted && ok ? "fixed" : "flagged" });
      return { ...draft, text };
    }

    async function runPlanner(agent) {
      const team = childrenOf(agent.id).filter((n) => n.kind === "agent" && n.type === "assistant");
      const reviewers = childrenOf(agent.id).filter((n) => n.kind === "agent" && n.type === "reviewer");
      if (!team.length) {
        emit({ type: "warn", text: `${agent.name} has no teammates to delegate to, so it will work alone with its own tools.` });
        return runAssistant({ ...agent, type: "assistant" }, task);
      }
      const subs = splitTask(task);
      emit({ type: "agent", node: agent.id, task, planner: true, subs, text: `${agent.name} split the request into ${subs.length} sub-task${subs.length > 1 ? "s" : ""}: ` + subs.map((s) => `“${s}”`).join(" · ") });
      const parts = [], shared = {}; let carry = [];
      for (const s of subs) {
        const sv = (await Embedder.embed([s]))[0];
        let best = null;
        for (const m of team) {
          const r = await route(s, sv, childrenOf(m.id).filter((n) => n.kind === "tool").map((t) => t.type));
          const sc = r.scores.filter((x) => childrenOf(m.id).some((t) => t.type === x.tool)).reduce((a, x) => Math.max(a, x.score), 0);
          if (!best || sc > best.sc) best = { m, sc };
        }
        emit({ type: "delegate", from: agent.id, to: best.m.id, text: `Delegated “${s}” → ${best.m.name} (tool match ${best.sc.toFixed(2)})` });
        await hooks.pause(300);
        const res = await runAssistant(best.m, s, carry, shared);
        carry = carry.concat(res.facts);
        parts.push(res);
      }
      const facts = parts.flatMap((p) => p.facts);
      const g = generate({ preset: opts.preset, temperature: Math.min(opts.temperature, 1.1), facts, drift: null, rand });
      stage.generate = { ...g, agent: agent.name, notes: [`${agent.name} merged ${parts.length} teammate answer(s).`].concat(g.notes) };
      emit({ type: "stage", name: "generate", stage });
      let result = { text: g.text, sources: g.sources, facts };
      emit({ type: "answer", node: agent.id, text: g.text, sources: g.sources });
      for (const rv of reviewers) result = await runReviewer(rv, agent, result);
      return result;
    }
    const root = roots[0];
    const result = root.type === "planner" ? await runPlanner(root) : root.type === "reviewer" ? (emit({ type: "warn", text: "A reviewer can't start a task. Connect it after an assistant or planner." }), null) : await runAssistant(root, task);
    if (result) { stage.final = result; emit({ type: "final", ...result, ms: performance.now() - t0 }); }
    return { result, stage };
  }
  function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  window.PGEngine = { Embedder, TOOLS, PRESETS, ROLE_PROMPTS, kbStore, webStore, SALES, memory, run, generate, route, evaluate, extractExpr, planSQL, dot };
})();
