/* 03 — A tool-using agent: plan → act → observe, with error recovery and a human approval gate. */
(() => {
  const TASKS = [
    {
      name: "Why did checkout errors spike?",
      tools: ["Logs", "SQL", "Docs", "Calculator", "Deploy", "Slack"],
      steps: [
        { k: "think", x: "Start with the error-rate timeline for the checkout service, then look for what changed just before it." },
        { k: "call", tool: "Logs", x: 'logs.query(service="checkout", window="6h", group_by="status")', ms: 640 },
        { k: "obs", x: "Error rate rose from 0.4% to 7.9% at 14:02 IST. 92% of failures are HTTP 502 from payments-gateway." },
        { k: "call", tool: "SQL", x: "SELECT id, service, version, deployed_at FROM deploys WHERE deployed_at > '13:30' ORDER BY deployed_at;", ms: 900 },
        { k: "err", tool: "SQL", x: "TimeoutError: read replica lag 48s, query cancelled after 5s." },
        { k: "think", x: "The replica is lagging. Retry on the primary's read-only endpoint with a narrower window." },
        { k: "call", tool: "SQL", x: "-- retry on primary-ro, window 13:45–14:05", ms: 420 },
        { k: "obs", x: "Deploy #8812: payments-gateway v4.12.0 at 14:00 IST, two minutes before the spike." },
        { k: "call", tool: "Docs", x: 'docs.search("payments-gateway v4.12.0 changelog")', ms: 520 },
        { k: "obs", x: "v4.12.0 lowered the upstream connection pool from 50 to 10." },
        { k: "call", tool: "Calculator", x: "peak_rps × p95_latency = 380 × 0.18 s", ms: 180 },
        { k: "obs", x: "≈ 68 concurrent connections needed. The pool of 10 is exhausted at peak, which explains the 502s." },
        { k: "gate", x: "Roll back payments-gateway to v4.11.3 in production?",
          yes: [
            { k: "call", tool: "Deploy", x: 'deploy.rollback(service="payments-gateway", to="v4.11.3")', ms: 1100 },
            { k: "obs", x: "Rollback complete at 14:41. Error rate back to 0.3% within 3 minutes." },
            { k: "call", tool: "Slack", x: 'slack.post("#incidents", summary)', ms: 300 },
            { k: "final", x: "Root cause: deploy #8812 cut the payments-gateway connection pool from 50 to 10, below the ~68 needed at peak. Rolled back to v4.11.3 with your approval; errors are back to 0.3%. Suggested follow-up: load-test pool sizes before release." },
          ],
          no: [
            { k: "think", x: "Rollback declined. Keep production as is and hand the on-call engineer a clear recommendation." },
            { k: "call", tool: "Slack", x: 'slack.post("#incidents", recommendation, mention="@oncall")', ms: 300 },
            { k: "final", x: "Root cause: deploy #8812 cut the payments-gateway connection pool from 50 to 10, below the ~68 needed at peak. No changes made. I've posted a recommendation to #incidents: raise the pool to 80 or roll back to v4.11.3." },
          ] },
      ],
    },
    {
      name: "Reconcile October vendor invoices",
      tools: ["SQL", "Calculator", "Doc AI", "CRM", "Payments", "Email"],
      steps: [
        { k: "think", x: "Pull October's invoices and bank payments, match them, then explain anything left over." },
        { k: "call", tool: "SQL", x: "SELECT * FROM ap_invoices WHERE month = '2026-10';", ms: 520 },
        { k: "obs", x: "142 invoices totalling ₹38,62,400 from 31 vendors." },
        { k: "call", tool: "SQL", x: "SELECT * FROM bank_txns WHERE month = '2026-10' AND type = 'debit';", ms: 480 },
        { k: "obs", x: "139 outgoing payments totalling ₹37,94,100." },
        { k: "call", tool: "Calculator", x: "match(invoices, payments, keys=[vendor, amount ±₹1, date ±5d])", ms: 350 },
        { k: "obs", x: "136 pairs matched. 6 invoices and 3 payments left over, a net gap of ₹68,300." },
        { k: "call", tool: "Doc AI", x: "extract(unmatched_invoices.pdf)", ms: 900 },
        { k: "obs", x: "3 are duplicates of invoices already paid (same number, rescanned). 2 were paid early, in September. 1 is genuinely unpaid: Asha Logistics, ₹84,200, due 5 Nov." },
        { k: "call", tool: "Email", x: 'email.lookup(vendor="Asha Logistics")', ms: 260 },
        { k: "err", tool: "Email", x: "NotFound: no billing contact on file for vendor_id=V-2291." },
        { k: "think", x: "Contact missing in the email directory. Check the CRM instead." },
        { k: "call", tool: "CRM", x: 'crm.contacts(account="Asha Logistics", role="billing")', ms: 380 },
        { k: "obs", x: "Billing contact: R. Menon, accounts@asha-logistics.example" },
        { k: "gate", x: "Schedule payment of ₹84,200 to Asha Logistics today?",
          yes: [
            { k: "call", tool: "Payments", x: 'payments.schedule(vendor="V-2291", amount=84200, date="today")', ms: 700 },
            { k: "obs", x: "Payment PAY-55120 scheduled. Remittance advice queued." },
            { k: "final", x: "October reconciled: 136 matched, 3 duplicate scans voided, 2 already paid in September. The one real gap, ₹84,200 to Asha Logistics, is now scheduled (PAY-55120) with your approval." },
          ],
          no: [
            { k: "final", x: "October reconciled: 136 matched, 3 duplicate scans voided, 2 already paid in September. One real gap remains: ₹84,200 owed to Asha Logistics (billing: R. Menon). Payment not scheduled, as requested." },
          ] },
      ],
    },
    {
      name: "Plan a 3-city client visit under ₹60,000",
      tools: ["Calendar", "Flights", "Hotels", "Calculator", "Email"],
      steps: [
        { k: "think", x: "Find a week when all three clients are free, then price flights and hotels against the ₹60,000 budget." },
        { k: "call", tool: "Calendar", x: 'calendar.free(["Pune client", "Bengaluru client", "Hyderabad client"], next=21d)', ms: 520 },
        { k: "obs", x: "Common window: Tue 15 – Thu 17 Dec. Pune Tue, Bengaluru Wed, Hyderabad Thu." },
        { k: "call", tool: "Flights", x: 'flights.search(route=["BOM→PNQ", "PNQ→BLR", "BLR→HYD", "HYD→BOM"])', ms: 800 },
        { k: "err", tool: "Flights", x: "429 Too Many Requests: rate limit, retry after 2s." },
        { k: "think", x: "Rate limited. Back off for 2 seconds, then batch the legs into one request." },
        { k: "call", tool: "Flights", x: "flights.search(batch=true) -- after backoff", ms: 700 },
        { k: "obs", x: "Mumbai to Pune is faster by road (3h). Cheapest flights: PNQ→BLR ₹4,850 · BLR→HYD ₹3,900 · HYD→BOM ₹4,400." },
        { k: "call", tool: "Hotels", x: 'hotels.search(cities=["Pune", "Bengaluru", "Hyderabad"], near="client office", max=7000)', ms: 650 },
        { k: "obs", x: "Pune ₹5,200 · Bengaluru ₹6,800 · Hyderabad ₹5,900, all within 2 km of the office." },
        { k: "call", tool: "Calculator", x: "cab 2,800 + flights 13,150 + hotels 17,900 + per diem 3×2,500", ms: 160 },
        { k: "obs", x: "Total ₹41,350, which is ₹18,650 under budget." },
        { k: "gate", x: "Send calendar invites and the itinerary to all three clients?",
          yes: [
            { k: "call", tool: "Email", x: "email.send(3 invites + itinerary.pdf)", ms: 450 },
            { k: "final", x: "Trip booked for 15–17 Dec: Pune, Bengaluru, Hyderabad. Total ₹41,350 (₹18,650 under budget). Invites sent with your approval; all three clients have the itinerary." },
          ],
          no: [
            { k: "final", x: "Draft plan for 15–17 Dec: Pune, Bengaluru, Hyderabad, total ₹41,350 (₹18,650 under budget). Nothing sent. The invites are saved as drafts for you to review." },
          ] },
      ],
    },
  ];

  NALab.register("agent", (root) => {
    const $ = (s) => root.querySelector(s);
    const svg = $("[data-graph]"), trace = $("[data-trace]"), status = $("[data-status]");
    const tasksEl = $("[data-tasks]"), runBtn = $("[data-run]"), speedBtn = $("[data-speed]");
    const NS = "http://www.w3.org/2000/svg";
    let task = 0, speed = 1, runId = 0, nodes = {};
    const kpi = { steps: 0, calls: 0, errs: 0, gates: 0 };
    const setK = () => Object.entries(kpi).forEach(([k, v]) => ($(`[data-kpi="${k}"]`).textContent = v));

    TASKS.forEach((t, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = t.name; b.setAttribute("aria-pressed", String(i === 0));
      b.onclick = () => { if (runBtn.disabled) return; task = i; tasksEl.querySelectorAll(".chip").forEach((c, j) => c.setAttribute("aria-pressed", String(j === i))); graph(); reset(); };
      tasksEl.appendChild(b);
    });
    speedBtn.onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; speedBtn.textContent = `Speed ${speed}×`; };

    function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent && parent.appendChild(e); return e; }
    function graph() {
      svg.innerHTML = `<defs><radialGradient id="coreGrad"><stop offset="0" stop-color="#2bb0ff"/><stop offset="1" stop-color="#0a3f8c"/></radialGradient></defs>`;
      const tools = TASKS[task].tools, cx = 180, cy = 180, R = 128;
      nodes = {};
      const edges = el("g", {}, svg), packets = el("g", {}, svg);
      tools.forEach((name, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / tools.length;
        const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
        const edge = el("path", { class: "edge", d: `M${cx} ${cy} L${x.toFixed(1)} ${y.toFixed(1)}` }, edges);
        const g = el("g", { class: "tool" }, svg);
        el("circle", { cx: x, cy: y, r: 30 }, g);
        const tx = el("text", { x, y: y + 4 }, g); tx.textContent = name;
        nodes[name] = { x, y, edge, g };
      });
      const core = el("g", { class: "core" }, svg);
      el("circle", { cx, cy, r: 42 }, core);
      const t1 = el("text", { x: cx, y: cy - 2 }, core); t1.textContent = "Agent";
      const t2 = el("text", { x: cx, y: cy + 14, style: "font-size:9px;font-weight:400;opacity:.8" }, core); t2.textContent = "planner";
      nodes.__packets = packets; nodes.__c = [cx, cy];
    }

    function pulse(name, back) {
      const n = nodes[name]; if (!n) return Promise.resolve();
      const [cx, cy] = nodes.__c, dot = el("circle", { class: "packet", r: 5 }, nodes.__packets);
      const dur = 520 / speed, t0 = performance.now();
      return new Promise((res) => {
        const step = (now) => {
          const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const [a, b] = back ? [[n.x, n.y], [cx, cy]] : [[cx, cy], [n.x, n.y]];
          dot.setAttribute("cx", a[0] + (b[0] - a[0]) * e); dot.setAttribute("cy", a[1] + (b[1] - a[1]) * e);
          if (k < 1 && !NALab.reduce) requestAnimationFrame(step); else { dot.remove(); res(); }
        };
        requestAnimationFrame(step);
      });
    }
    const hot = (name, on, err) => { const n = nodes[name]; if (!n) return; n.edge.classList.toggle("hot", on); n.g.classList.toggle("hot", on && !err); n.g.classList.toggle("err", !!err); };

    function log(cls, label, html) {
      const d = document.createElement("div");
      d.className = "ev " + cls;
      d.innerHTML = `<span class="k">${label}</span>${html}`;
      trace.appendChild(d);
      trace.scrollTop = trace.scrollHeight;
      return d;
    }
    const wait = (ms) => NALab.sleep(NALab.reduce ? 0 : ms / speed);
    function reset() {
      runId++; trace.innerHTML = '<div class="empty">Pick a task and press Run.</div>';
      Object.keys(kpi).forEach((k) => (kpi[k] = 0)); setK();
      status.className = "status is-off"; status.textContent = "Idle"; runBtn.disabled = false;
    }

    async function play(steps, id) {
      for (const s of steps) {
        if (id !== runId) return;
        if (s.k !== "obs") { kpi.steps++; setK(); }
        if (s.k === "think") { log("think", "thought", NALab.esc(s.x)); await wait(900); }
        else if (s.k === "call") {
          kpi.calls++; setK();
          hot(s.tool, true);
          log("tool", `call · ${s.tool}`, NALab.esc(s.x));
          await pulse(s.tool); await wait(s.ms);
        } else if (s.k === "obs") {
          const last = [...steps].slice(0, steps.indexOf(s)).reverse().find((x) => x.tool);
          if (last) await pulse(last.tool, true);
          log("obs", "observation", NALab.esc(s.x));
          if (last) hot(last.tool, false);
          await wait(700);
        } else if (s.k === "err") {
          hot(s.tool, true, true);
          log("err", `error · ${s.tool}`, NALab.esc(s.x));
          kpi.errs++; setK();
          await wait(900); hot(s.tool, false);
        } else if (s.k === "gate") {
          kpi.gates++; setK();
          status.className = "status is-loading"; status.textContent = "Waiting for approval";
          const d = log("gate", "approval required", `${NALab.esc(s.x)}<div class="acts"><button class="ok" type="button">Approve</button><button type="button">Reject</button></div>`);
          const [ok, no] = d.querySelectorAll("button");
          ok.focus({ preventScroll: true });
          const yes = await new Promise((r) => { ok.onclick = () => r(true); no.onclick = () => r(false); });
          if (id !== runId) return;
          d.querySelector(".acts").outerHTML = `<div style="margin-top:.4rem;font-weight:600">${yes ? "✓ Approved by you" : "✕ Rejected by you"}</div>`;
          NALab.track("agent_gate", { approved: yes });
          status.className = "status is-loading"; status.textContent = "Running";
          await play(yes ? s.yes : s.no, id);
          return;
        } else if (s.k === "final") {
          log("final", "result", NALab.esc(s.x));
        }
      }
    }

    runBtn.onclick = async () => {
      reset(); const id = runId;
      trace.innerHTML = ""; runBtn.disabled = true;
      status.className = "status is-loading"; status.textContent = "Running";
      NALab.track("agent_run", { task: TASKS[task].name });
      log("think", "task", `<b>${NALab.esc(TASKS[task].name)}</b>`);
      await play(TASKS[task].steps, id);
      if (id !== runId) return;
      runBtn.disabled = false; runBtn.textContent = "Run again";
      status.className = "status"; status.textContent = "Done";
    };

    graph();
  });
})();
