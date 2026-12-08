/* 04 — Invoice extraction + verification.
   Fields are parsed from the document's text (not hard-coded), located on the page,
   then checked: GSTIN check digit, line arithmetic, totals and tax type. */
(() => {
  const ORIGINAL = {
    vendor: "Kaveri Components Pvt. Ltd.", vaddr: "14 Peenya Industrial Area, Bengaluru 560058", vgst: "29AAGCK4821M1Z4",
    buyer: "Northwind Cloud Pvt. Ltd.", baddr: "7th Floor, Lotus Park, Andheri East, Mumbai 400093", bgst: "27AAICN7310Q1ZX",
    no: "INV-2026-0418", date: "18 Nov 2026", due: "18 Dec 2026",
    items: [["Industrial sensor module NS-40", 12, 2450], ["Shielded cable, 5 m", 40, 380], ["Mounting bracket kit", 25, 210], ["On-site calibration", 1, 6500]],
  };
  const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
  const num = (s) => parseFloat(String(s).replace(/[^\d.-]/g, "")) || 0;
  const GST_CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function gstinValid(g) {
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return false;
    let t = 0;
    for (let i = 0; i < 14; i++) { const v = GST_CH.indexOf(g[i]) * (i % 2 ? 2 : 1); t += Math.floor(v / 36) + (v % 36); }
    return GST_CH[(36 - (t % 36)) % 36] === g[14];
  }
  const parseDate = (s) => { const d = new Date(s.replace(/(\d+) (\w+) (\d{4})/, "$2 $1, $3")); return isNaN(d) ? null : d; };

  NALab.register("docai", (root) => {
    const $ = (s) => root.querySelector(s);
    const inv = $("[data-invoice]"), wrap = $("[data-wrap]"), scan = $("[data-scan]"), jsonEl = $("[data-json]"), checksEl = $("[data-checks]");
    let breakIdx = 0, running = false;

    function render(d) {
      const sub = d.items.reduce((a, [, q, r]) => a + q * r, 0), tax = Math.round(sub * 0.18);
      const e = (v) => `<span contenteditable="true" spellcheck="false">${NALab.esc(v)}</span>`;
      inv.innerHTML = `
        <div class="inv-top">
          <div><h4>${e(d.vendor)}</h4><div class="muted">${e(d.vaddr)}</div><div>GSTIN: ${e(d.vgst)}</div></div>
          <div class="inv-meta"><h4>TAX INVOICE</h4><div>Invoice No: ${e(d.no)}</div><div>Date: ${e(d.date)}</div><div>Due: ${e(d.due)}</div></div>
        </div>
        <div><span class="muted">Bill to</span><br><b>${e(d.buyer)}</b><br><span class="muted">${e(d.baddr)}</span><br>GSTIN: ${e(d.bgst)}</div>
        <table><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
          ${d.items.map(([n, q, r], i) => `<tr data-row="${i}"><td>${e(n)}</td><td>${e(q)}</td><td>${e(inr(r))}</td><td>${e(inr(d.amounts ? d.amounts[i] : q * r))}</td></tr>`).join("")}
        </tbody></table>
        <div class="totals">
          <div><span>Subtotal</span>${e(inr(d.sub ?? sub))}</div>
          <div><span>IGST @ 18%</span>${e(inr(d.tax ?? tax))}</div>
          <div class="grand"><span>Total due</span>${e(inr(d.total ?? sub + tax))}</div>
        </div>`;
      clearBoxes(); jsonEl.textContent = "{ }"; checksEl.innerHTML = "";
    }

    // ---- extraction from the document's text
    function extract() {
      const txt = inv.innerText;
      const grab = (re) => (txt.match(re) || [])[1]?.trim() || null;
      const gstins = [...txt.matchAll(/GSTIN:\s*([0-9A-Z]{10,20})/g)].map((m) => m[1]);
      const lines = txt.split("\n").map((l) => l.trim()).filter(Boolean);
      const items = [...inv.querySelectorAll("tbody tr")].map((tr) => {
        const c = [...tr.cells].map((td) => td.innerText.trim());
        return { description: c[0], quantity: num(c[1]), unit_price: num(c[2]), amount: num(c[3]) };
      });
      const after = (label) => { const i = lines.findIndex((l) => l.startsWith(label)); if (i < 0) return null; const rest = lines[i].slice(label.length).trim(); return rest || lines[i + 1]; };
      return {
        invoice_number: grab(/Invoice No:\s*(.+)/),
        invoice_date: grab(/Date:\s*(.+)/),
        due_date: grab(/Due:\s*(.+)/),
        supplier: { name: lines[0], gstin: gstins[0] || null, state_code: (gstins[0] || "").slice(0, 2) },
        buyer: { name: lines[lines.indexOf("Bill to") + 1], gstin: gstins[1] || null, state_code: (gstins[1] || "").slice(0, 2) },
        line_items: items,
        subtotal: num(after("Subtotal")),
        tax: { type: "IGST", rate: 0.18, amount: num(after("IGST @ 18%")) },
        total: num(after("Total due")),
        currency: "INR",
      };
    }

    function verify(x) {
      const out = [];
      out.push({ ok: gstinValid(x.supplier.gstin || ""), t: `Supplier GSTIN ${x.supplier.gstin} passes check-digit validation`, f: `Supplier GSTIN ${x.supplier.gstin} fails check-digit validation`, box: x.supplier.gstin });
      out.push({ ok: gstinValid(x.buyer.gstin || ""), t: `Buyer GSTIN ${x.buyer.gstin} passes check-digit validation`, f: `Buyer GSTIN ${x.buyer.gstin} fails check-digit validation`, box: x.buyer.gstin });
      x.line_items.forEach((li, i) => {
        const exp = li.quantity * li.unit_price;
        if (Math.abs(exp - li.amount) > 0.5) out.push({ ok: false, f: `Line ${i + 1}: ${li.quantity} × ${inr(li.unit_price)} = ${inr(exp)}, but invoice says ${inr(li.amount)}`, box: inr(li.amount), row: i });
      });
      if (!out.some((c) => c.row != null)) out.push({ ok: true, t: `All ${x.line_items.length} line items: quantity × rate = amount` });
      const sum = x.line_items.reduce((a, l) => a + l.amount, 0);
      out.push({ ok: Math.abs(sum - x.subtotal) < 1, t: `Line items add up to the subtotal (${inr(sum)})`, f: `Line items add up to ${inr(sum)}, but subtotal says ${inr(x.subtotal)}`, box: inr(x.subtotal) });
      const inter = x.supplier.state_code !== x.buyer.state_code;
      out.push({ ok: inter, t: `Inter-state supply (${x.supplier.state_code} → ${x.buyer.state_code}), so IGST is correct`, f: `Same-state supply (${x.supplier.state_code}): expected CGST + SGST, not IGST` });
      const expTax = Math.round(x.subtotal * 0.18);
      out.push({ ok: Math.abs(expTax - x.tax.amount) <= 1, t: `IGST is 18% of the subtotal (${inr(expTax)})`, f: `18% of ${inr(x.subtotal)} is ${inr(expTax)}, but IGST says ${inr(x.tax.amount)}`, box: inr(x.tax.amount) });
      out.push({ ok: Math.abs(x.subtotal + x.tax.amount - x.total) < 1, t: `Subtotal + tax = total (${inr(x.total)})`, f: `Subtotal + tax = ${inr(x.subtotal + x.tax.amount)}, but total due says ${inr(x.total)}`, box: inr(x.total) });
      const d1 = parseDate(x.invoice_date || ""), d2 = parseDate(x.due_date || "");
      out.push({ ok: !!(d1 && d2 && d2 > d1), t: `Due date is ${d1 && d2 ? Math.round((d2 - d1) / 864e5) : "?"} days after the invoice date`, f: `Due date is missing or before the invoice date` });
      return out;
    }

    // ---- locating text on the page
    function clearBoxes() { wrap.querySelectorAll(".bbox").forEach((b) => b.remove()); }
    function boxFor(str, label, bad) {
      if (!str) return;
      const w = document.createTreeWalker(inv, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const i = n.data.indexOf(str);
        if (i < 0) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + str.length);
        const a = r.getBoundingClientRect(), b = wrap.getBoundingClientRect();
        const el = document.createElement("div");
        el.className = "bbox" + (bad ? " bad" : "");
        Object.assign(el.style, { left: a.left - b.left - 3 + "px", top: a.top - b.top - 2 + "px", width: a.width + 6 + "px", height: a.height + 4 + "px" });
        el.innerHTML = `<span>${NALab.esc(label)}</span>`;
        wrap.appendChild(el);
        return el;
      }
    }

    function highlightJSON(o) {
      return NALab.esc(JSON.stringify(o, null, 2))
        .replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2')
        .replace(/:\s(&quot;.*?&quot;)/g, ': <span class="s">$1</span>')
        .replace(/:\s(-?\d+\.?\d*)/g, ': <span class="n">$1</span>')
        .replace(/:\s(true|false|null)/g, ': <span class="b">$1</span>');
    }

    async function run() {
      if (running) return; running = true;
      NALab.track("docai_extract");
      clearBoxes(); checksEl.innerHTML = ""; jsonEl.textContent = "";
      scan.classList.remove("run"); void scan.offsetWidth; scan.classList.add("run");
      await NALab.sleep(NALab.reduce ? 0 : 700);
      const x = extract();
      const fields = [[x.invoice_number, "invoice_number"], [x.invoice_date, "invoice_date"], [x.supplier.gstin, "supplier.gstin"], [x.buyer.gstin, "buyer.gstin"], [inr(x.total), "total"]];
      for (const [v, l] of fields) { boxFor(v, l); await NALab.sleep(NALab.reduce ? 0 : 90); }
      // stream the JSON
      const html = highlightJSON(x);
      if (NALab.reduce) jsonEl.innerHTML = html;
      else {
        const lines = html.split("\n");
        jsonEl.innerHTML = "";
        for (const ln of lines) { jsonEl.insertAdjacentHTML("beforeend", ln + "\n"); jsonEl.scrollTop = jsonEl.scrollHeight; await NALab.sleep(14); }
        jsonEl.scrollTop = 0;
      }
      const checks = verify(x);
      for (const c of checks) {
        const d = document.createElement("div");
        d.className = "check " + (c.ok ? "ok" : "no");
        d.innerHTML = `<i>${c.ok ? "✓" : "✕"}</i><span>${NALab.esc(c.ok ? c.t : c.f)}</span>`;
        checksEl.appendChild(d);
        if (!c.ok && c.box) boxFor(c.box, "check failed", true);
        await NALab.sleep(NALab.reduce ? 0 : 120);
      }
      running = false;
    }

    const BREAKS = [
      (d) => ({ ...d, amounts: d.items.map(([, q, r], i) => (i === 1 ? q * r + 2000 : q * r)) }),
      (d) => ({ ...d, vgst: d.vgst.slice(0, 14) + (d.vgst[14] === "4" ? "7" : "4") }),
      (d) => ({ ...d, total: d.items.reduce((a, [, q, r]) => a + q * r, 0) * 1.18 + 9000 }),
    ];
    $("[data-extract]").onclick = run;
    $("[data-break]").onclick = () => { render(BREAKS[breakIdx++ % BREAKS.length](ORIGINAL)); run(); };
    $("[data-reset]").onclick = () => { render(ORIGINAL); run(); };
    addEventListener("resize", () => clearBoxes());

    render(ORIGINAL);
  });
})();
