// Module 15 · Deployment and MLOps — contracts, latency, and monitoring after launch.
(()=>{
const {f,pct,stats,plot,note,table,bars,esc,V,W}=LabKit;
const inv=o=>JSON.stringify({invoice_id:"INV-2041",currency:"INR",amount:"1,200.50",issued:"2026-11-30",source_ref:"scan-88#p1",...o},null,2);
const short=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n-1)+"…":s;};
const nearest=(xs,p)=>xs[Math.max(1,Math.ceil(p/100*xs.length))-1];
const lat=[120,135,140,150,155,160,170,175,180,190,200,210,230,250,280,320,400,650,1200,2400];

(globalThis.COURSE_CONTENT??={}).deploy={
overview:"A model creates value only once it runs reliably for real users. This module covers the engineering around the model: explicit input and output contracts, latency measured with percentiles, and the monitoring, regression testing and rollback plans that keep a system healthy after launch.",
outcomes:["Define and validate API contracts, with clear errors and versioning","Measure latency with percentiles, reason about tail amplification and use Little's law","Monitor drift with PSI, run regression suites and plan canary releases and rollbacks"],
rubric:[["Contract","Defines the input schema with types, required fields, units and error responses."],["Performance","States a latency target as a percentile and shows how it was measured."],["Regression set","Lists a fixed set of test cases with expected outputs that runs before every release."],["Rollback","Defines measurable rollback triggers and the steps to revert."]],
lessons:[
{
body:"An interface contract says exactly what a service accepts and returns. Validate at the boundary, return actionable errors, and version changes so clients never break silently.",
goals:["Specify request and response schemas with types, units, constraints and required fields","Return clear validation errors with appropriate HTTP status codes","Evolve contracts safely with versioning and backward compatibility"],
theory:`
<h3>Why contracts?</h3>
<p>A model inside a service is used by other software: web apps, batch jobs, other teams. They need to know precisely what to send and what they will get back. An explicit <b>contract</b> (OpenAPI, JSON Schema or Pydantic models) turns that knowledge into something machines can check.</p>
<h3>What a contract specifies</h3>
<ul><li><b>Fields and types:</b> <code>amount</code> is a number, not the string "1,200.50".</li>
<li><b>Required versus optional</b> fields, with explicit nullability.</li>
<li><b>Constraints:</b> ranges (amount &gt; 0), enums (currency ∈ {INR, USD, EUR, GBP}) and formats (ISO dates, ID patterns).</li>
<li><b>Units and semantics:</b> amounts in major units or minor units? Timestamps in UTC? Ambiguous units cause some of the most expensive bugs.</li>
<li><b>Outputs:</b> the response schema, including confidence scores and the source reference behind each extracted value.</li></ul>
<h3>Validate at the boundary, fail clearly</h3>
<p>Reject invalid input <b>before</b> it reaches the model, with a response the caller can act on. Conventionally that is HTTP <b>400</b> or <b>422</b> with a list of field-level errors. Never "guess" a missing amount or return a silent success. Reserve <b>500</b> for genuine server faults: a 500 for bad input misleads callers into retrying.</p>
<div class="eq">{"error": "validation_failed", "details": [{"field": "currency", "message": "must be one of INR, USD, EUR, GBP"}]}</div>
<h3>Evolving the contract</h3>
<ul><li><b>Backward-compatible</b> changes are safe: adding an optional field, or accepting a new enum value on input.</li>
<li><b>Breaking</b> changes need a new version (<code>/v2/</code>) and a deprecation period: renaming or removing fields, changing types or units, making optional fields required.</li>
<li><b>Contract tests</b> in CI check that the service still accepts and returns what its clients expect.</li></ul>`,
example:{title:"An invoice extraction contract",setup:"A client posts extracted invoice data for booking into the accounts system.",
steps:["Request schema: invoice_id (pattern INV-dddd), currency (enum), amount (number &gt; 0, major units), issued (YYYY-MM-DD), source_ref (string, the page or scan the value came from).","Request with <code>\"amount\": \"1,200.50\"</code>: reject with 422, \"amount must be a number, e.g. 1200.50\".","Request missing <code>currency</code>: reject with 422, \"currency is required\". Do not assume INR.","A valid request returns 200 with the normalised record and the model version used, so every booking is traceable.","Renaming <code>amount</code> to <code>total</code> later is a breaking change. Publish /v2 and keep /v1 for the deprecation window."],
result:"Contracts make failures loud, specific and early. Most production incidents in ML services are integration failures that a contract would have caught."},
lab:{title:"Contract validator",ask:"How does a service stop bad data before it reaches the accounts system?",intro:"Edit the JSON request. Each field is linked to the contract rule it must satisfy; red links are the rules it breaks. The response is exactly what the API would return.",
inputs:[{id:"body",label:"POST /v1/invoices",area:'{\n  "invoice_id": "INV-2041",\n  "currency": "INR",\n  "amount": "1,200.50",\n  "issued": "2026-11-30",\n  "source_ref": "scan-88#p1"\n}',rows:8}],
run:({body})=>{
  let data;try{data=JSON.parse(body);}catch(e){return stats([["HTTP status","400","malformed JSON","bad"]])+note("Body is not valid JSON: "+esc(e.message),"bad");}
  const errs=[],req=["invoice_id","currency","amount","issued","source_ref"];
  if(typeof data!=="object"||Array.isArray(data)||data===null)return stats([["HTTP status","422","","bad"]])+note("Body must be a JSON object.","bad");
  for(const k of req)if(!(k in data)||data[k]===null)errs.push([k,"is required"]);
  if("invoice_id" in data&&!/^INV-\d{4}$/.test(String(data.invoice_id)))errs.push(["invoice_id","must match INV-dddd, e.g. INV-2041"]);
  if("currency" in data&&!["INR","USD","EUR","GBP"].includes(data.currency))errs.push(["currency","must be one of INR, USD, EUR, GBP"]);
  if("amount" in data&&(typeof data.amount!=="number"||!(data.amount>0)))errs.push(["amount",typeof data.amount==="number"?"must be greater than 0":"must be a number in major units, e.g. 1200.50 (got "+JSON.stringify(data.amount)+")"]);
  if("issued" in data&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(data.issued))||isNaN(new Date(data.issued))))errs.push(["issued","must be an ISO date YYYY-MM-DD"]);
  for(const k of Object.keys(data))if(!req.includes(k))errs.push([k,"is not part of the contract (unknown field)"]);
  const resp=errs.length?{error:"validation_failed",details:errs.map(([field,message])=>({field,message}))}:{status:"accepted",invoice:data,model_version:"extractor-2026.11"};
  const rules=[["Required","5 fields present"],["invoice_id","INV-dddd"],["currency","INR · USD · EUR · GBP"],["amount","number > 0"],["issued","YYYY-MM-DD"],["Known fields","no extras"]];
  const fields=[...new Set([...req,...Object.keys(data)])].slice(0,8),bad=(k,re)=>errs.some(([fk,m])=>fk===k&&re.test(m));
  const edges=[];fields.forEach((k,i)=>{
    if(req.includes(k))edges.push({i,j:0,w:bad(k,/required/)?.8:.25,cls:bad(k,/required/)?"bad":"c"});
    const j=rules.findIndex(r=>r[0]===k);if(j>0&&k in data&&data[k]!==null)edges.push({i,j,w:bad(k,/^(?!is required)/)?.8:.25,cls:bad(k,/^(?!is required)/)?"bad":"c"});
    if(!req.includes(k))edges.push({i,j:5,w:.8,cls:"bad"});});
  const left=fields.map(k=>({label:k,sub:!(k in data)||data[k]===null?"missing":short(JSON.stringify(data[k]),18),cls:errs.some(([fk])=>fk===k)?"bad":"ok"}));
  const right=rules.map(([r,sub],j)=>({label:r,sub,cls:edges.some(e=>e.j===j&&e.cls==="bad")?"bad":"ok"}));
  const read=`<p class="viz-read">${errs.length?`Response <b>422</b>: ${errs.length} rule${errs.length===1?"":"s"} broken. First: <b>${esc(errs[0][0])}</b> ${esc(errs[0][1])}.`:"Response <b>200</b>: every field satisfies its rule, and the reply records the model version so each booking is traceable."}</p>`;
  return read+V.links(left,right,edges,{alt:"Request fields linked to the contract rules they must satisfy",heads:["Request fields","Contract rules"],rowH:38,gap:6})+stats([["HTTP status",errs.length?"422":"200",errs.length?"Unprocessable Entity":"OK",errs.length?"bad":"good"],["Errors",String(errs.length)]])+
  `<pre class="code small"><code>${esc(JSON.stringify(resp,null,2))}</code></pre>`;
},
presets:[["Worked example: amount as text",{body:inv({})},"example"],["A valid request",{body:inv({amount:1200.5})}],["Missing currency",{body:inv({amount:1200.5,currency:undefined})}],["An unknown field",{body:inv({amount:1200.5,total:1200.5})}],["Bad ID and date",{body:inv({amount:1200.5,invoice_id:"2041",issued:"30/11/2026"})}]],
try:["Fix the amount so the request is accepted.","Delete the currency line. What does the error say, and why is that better than defaulting to INR?","Add a field \"total\": 1200.5. Should unknown fields be rejected or ignored? What are the trade-offs?"]},
code:{title:"A FastAPI endpoint with a Pydantic contract",src:String.raw`from datetime import date
from typing import Literal
from fastapi import FastAPI
from pydantic import BaseModel, Field, ConfigDict

class Invoice(BaseModel):
    model_config = ConfigDict(extra="forbid")          # reject unknown fields
    invoice_id: str = Field(pattern=r"^INV-\d{4}$")
    currency: Literal["INR", "USD", "EUR", "GBP"]
    amount: float = Field(gt=0, description="Major units, e.g. 1200.50")
    issued: date
    source_ref: str

class Accepted(BaseModel):
    status: Literal["accepted"]
    invoice: Invoice
    model_version: str

app = FastAPI()

@app.post("/v1/invoices", response_model=Accepted)
def create(invoice: Invoice):                          # invalid input -> 422 automatically
    store(invoice)
    return Accepted(status="accepted", invoice=invoice, model_version="extractor-2026.11")`},
insight:"Mature ML platforms record the model version, input schema version and source reference for every prediction. When an auditor or customer asks \"why was this invoice booked at this amount?\", the team can answer in minutes. That traceability usually starts with a well-defined contract.",
pitfalls:["Accepting loosely typed input (\"1,200.50\" as a string) and parsing it differently in different places.","Returning 500 or a silent success for invalid input.","Renaming or retyping response fields without a new version."],
terms:[["Contract","A machine-checkable specification of inputs and outputs."],["HTTP 422","Unprocessable Entity: well-formed but invalid input."],["Breaking change","A change that can make existing clients fail."],["Contract test","An automated test that an interface still matches what clients expect."]],
quiz:[
{q:"What should a missing required field cause?",o:["A clear validation error","A guessed value","A silent success","A server crash"],a:0,why:"Fail loudly and specifically so the caller can fix the request."},
{q:"Which HTTP status best fits a well-formed JSON request with an invalid currency value?",o:["422 Unprocessable Entity","200 OK","500 Internal Server Error","301 Moved Permanently"],a:0,why:"422 (or 400) signals a client input problem. 500 wrongly suggests a server fault."},
{q:"You need to rename the response field <code>amount</code> to <code>total</code>. What is the safe approach?",o:["Release a new API version and deprecate the old one over time","Rename it in place; clients will adapt","Return both names randomly","Remove the field"],a:0,why:"Renaming breaks existing clients. Version and deprecate instead."},
{q:"Which belong in an API contract?",o:["Field types","Which fields are required","Units, such as the currency and major or minor units","The training dataset"],a:[0,1,2],why:"Types, requirements and units define the interface. Training data is an internal detail."},
{q:"A client sends <code>\"amount\": \"1,200.50\"</code> (a string). What is the best behaviour?",o:["Reject it with a message stating the expected numeric format","Guess that it means 1200.50","Treat it as 0","Strip all punctuation and accept 120050"],a:0,why:"Explicit rejection avoids silent misinterpretation. The last option would book a value 100× too high."}
]},
{
body:"Averages hide slow requests. Describe latency with percentiles, understand why tails dominate when calls fan out, and size capacity with Little's law.",
goals:["Compute nearest-rank percentiles and explain why p95/p99 matter more than the mean","Quantify tail amplification in fan-out architectures","Use Little's law and SLOs to reason about capacity and error budgets"],
theory:`
<h3>Latency is a distribution</h3>
<p>Response times are typically <b>right-skewed</b>: most requests are fast and a long tail is slow (cold caches, garbage collection, long prompts, retries). The mean is pulled up by the tail, yet it still tells you nothing about how bad the slow experiences are. Report <b>percentiles</b>:</p>
<div class="eq">nearest-rank p-th percentile = value at rank ⌈ p/100 × n ⌉ of the sorted data</div>
<p>p50 (median) describes the typical request. <b>p95</b> means 95% of requests finish within that time. <b>p99</b> captures the experience of your unluckiest 1 in 100 users, often your heaviest and most valuable ones.</p>
<h3>Tail amplification</h3>
<p>If a page or agent step makes <i>n</i> independent calls and each is slow with probability <i>p</i>, then:</p>
<div class="eq">P(at least one slow call) = 1 − (1 − p)ⁿ</div>
<p>With p = 1% and n = 100 parallel calls, 1 − 0.99¹⁰⁰ ≈ 63% of requests hit at least one slow call. Fan-out turns a rare per-call tail into a common user experience. RAG pipelines and agents (retrieve → rerank → generate → tool call) compound latency in exactly this way.</p>
<h3>Little's law</h3>
<div class="eq">L = λ × W<small>L = requests in the system at once, λ = arrival rate, W = average time in the system</small></div>
<p>At 50 requests/second with an average of 0.4 s each, about 20 requests are in flight at any moment. That number sizes worker pools, GPU batch slots and connection limits.</p>
<h3>LLM-specific latency</h3>
<p>For streamed generation, measure <b>time to first token</b> (perceived responsiveness) separately from <b>tokens per second</b> (reading speed) and total time. Long prompts mostly increase time to first token, and long outputs mostly increase total time.</p>
<h3>SLOs and error budgets</h3>
<p>A <b>service-level objective</b> such as "99% of requests complete in under 800 ms, measured over 30 days" leaves an <b>error budget</b> of 1% slow requests. Spending the budget too fast is a signal to slow releases and fix reliability.</p>`,
example:{title:"Reading a latency report",setup:"Twenty measured response times, in ms, sorted: 120, 135, 140, 150, 155, 160, 170, 175, 180, 190, 200, 210, 230, 250, 280, 320, 400, 650, 1200, 2400.",
steps:["Mean = 7,715/20 ≈ <b>386 ms</b>. That looks acceptable, but two values are above 1 s.","p50: rank ⌈0.5 × 20⌉ = 10, so <b>190 ms</b>.","p95: rank ⌈0.95 × 20⌉ = 19, so <b>1,200 ms</b>. One request in twenty waits over a second.","An agent step making 10 calls, each with a 1% chance of being slow: 1 − 0.99¹⁰ ≈ <b>9.6%</b> of steps are slow.","Capacity: at 50 rps and 0.4 s mean, L = 50 × 0.4 = <b>20</b> concurrent requests to provision for."],
result:"Set targets on percentiles, budget latency across every call in a chain, and size capacity with Little's law instead of intuition."},
lab:{title:"Latency percentiles and fan-out",ask:"Why do users complain about speed when the average response time looks fine?",intro:"Twenty measured response times on a log scale. Move the percentile to see which request it lands on, then see how fan-out amplifies rare slow calls and how arrival rate and duration set concurrency.",
inputs:[{id:"pc",label:"Percentile of the sample",min:50,max:100,value:95},{id:"p",label:"Per-call slow probability %",min:.1,max:10,step:.1,value:1},{id:"n",label:"Calls per request (fan-out)",min:1,max:200,value:10},{id:"rps",label:"Arrival rate λ (requests/s)",min:1,max:500,value:50},{id:"w",label:"Mean time in system W (s)",min:.05,max:5,step:.05,value:.4}],
run:({pc,p,n,rps,w})=>{
  const rank=Math.max(1,Math.ceil(pc/100*lat.length)),val=lat[rank-1],mean=lat.reduce((a,b)=>a+b,0)/lat.length,q=p/100,pa=1-(1-q)**n;
  const lg=Math.log10,fmt=v=>{const x=10**v;return x>=1000?f(x/1000,1)+" s":Math.round(x)+" ms";};
  const fig=V.strip(lat.map((v,i)=>({x:lg(v),cls:i+1===rank?"hl":i+1>rank?"bad":"a",title:"#"+(i+1)+": "+v+" ms"})),{x:[2,3.5],step:.5,fmt,r:7,
    marks:[{x:lg(nearest(lat,50)),label:"p50",cls:"c"},{x:lg(mean),label:"mean",cls:"b"},{x:lg(val),label:"p"+pc+" = "+val+" ms"}],shade:[{a:lg(val),b:3.5,cls:"bad"}],alt:"Measured latencies on a log scale with percentiles",
    cap:`Log scale. <span class="key">Within p${pc}</span><span class="key bad">Slower tail</span>`});
  const read=`<p class="viz-read">${pc}% of requests finish within <b>${val} ms</b> (rank ${rank} of 20). The mean, ${f(mean,0)} ms, sits far above the median ${nearest(lat,50)} ms because two very slow requests drag it up. With ${n} call${n===1?"":"s"} per request, <b>${pct(pa)}</b> of requests hit at least one slow call.</p>`;
  return read+fig+stats([["p"+pc+" (nearest rank)",val+" ms","rank "+rank+" of 20"],["Mean",f(mean,0)+" ms","hides the tail"],["P(slow request)",pct(pa),`1 − (1 − ${f(q,3)})^${n}`,pa>.2?"bad":pa>.05?"warn":"good"],["Concurrency L = λW",f(rps*w,1),"requests in flight"]])+
  plot([{pts:Array.from({length:101},(_,i)=>{const k=1+i*2;return [k,(1-(1-q)**k)*100];}),cls:"a",label:"P(at least one slow call) %"}],{x:[1,201],y:[0,100],vlines:[{x:n,label:"n = "+n,cls:"hl"}],hlines:[{y:50,label:"half of requests",cls:"b"}],xl:"Calls per request",label:"Fan-out turns rare slow calls into common slow requests"});
},
presets:[["Worked example: p95, 10 calls",{pc:95,p:1,n:10,rps:50,w:.4},"example"],["Median",{pc:50}],["p99",{pc:99}],["Fan-out of 100 calls",{p:1,n:100}],["Double the traffic",{rps:100,w:.4}]],
try:["Compare p50, p90 and p99 with the mean. Which best represents a frustrated user?","With a 1% slow rate, how many fan-out calls make more than half of requests slow?","Double the arrival rate at the same W. How many more workers do you need?"]},
code:{title:"Percentiles, fan-out and Little's law",src:String.raw`import math
import numpy as np

lat_ms = np.array([120, 135, 140, 150, 155, 160, 170, 175, 180, 190,
                   200, 210, 230, 250, 280, 320, 400, 650, 1200, 2400])

def nearest_rank(xs, p):
    xs = np.sort(xs)
    return xs[math.ceil(p / 100 * len(xs)) - 1]

print(lat_ms.mean().round(), nearest_rank(lat_ms, 50), nearest_rank(lat_ms, 95))
# 386.0 190 1200
print(np.percentile(lat_ms, 95, method="inverted_cdf"))   # same as nearest rank

fan_out = lambda p, n: 1 - (1 - p) ** n
print(round(fan_out(0.01, 10), 4), round(fan_out(0.01, 100), 3))   # 0.0956 0.634

littles_law = lambda rate, wait: rate * wait
print(littles_law(50, 0.4))                                       # 20.0`},
insight:"Large-scale web companies have long reported that tail latency, not the average, drives user-perceived slowness in fan-out systems, and they use techniques such as hedged requests (send a backup request if the first is slow) to cut it. For LLM products, streaming the first tokens quickly often matters more to users than total generation time.",
pitfalls:["Reporting mean latency only.","Averaging percentiles across servers or time windows. Percentiles must be computed from the combined data.","Load-testing with unrealistically short prompts or tiny payloads."],
terms:[["p95 latency","The time within which 95% of requests complete."],["Tail amplification","Rare per-call delays becoming common when calls fan out."],["Little's law","L = λW, relating concurrency, arrival rate and time in system."],["SLO / error budget","A reliability target and the allowed shortfall against it."]],
quiz:[
{q:"Which metric best describes the slow tail of response times?",o:["95th percentile","Minimum","Number of users","Mean"],a:0,why:"The p95 directly reports how slow the slowest 5% of requests are."},
{q:"With 20 sorted response times, which rank is the nearest-rank 95th percentile?",n:19,why:"⌈0.95 × 20⌉ = 19."},
{q:"Each of 10 independent calls is slow with probability 1%. What is the probability that at least one is slow? (decimal, ±0.002)",n:.0956,tol:.002,why:"1 − 0.99¹⁰ ≈ 0.0956."},
{q:"A service receives 50 requests per second and each spends 0.4 s in the system on average. How many requests are in flight on average?",n:20,why:"Little's law: L = 50 × 0.4 = 20."},
{q:"The SLO is \"99% of requests under 800 ms over 30 days\". What is the error budget?",o:["1% of requests may exceed 800 ms","99% of requests may be slow","800 ms per request","30 days of downtime"],a:0,why:"The budget is the allowed shortfall: 100% − 99% = 1%."}
]},
{
body:"Validation scores describe the past. After launch, watch for input drift, keep a fixed regression suite, release gradually and define rollback triggers before you need them.",
goals:["Monitor input, output, quality and system metrics, including when labels arrive late","Compute the population stability index (PSI) and interpret drift levels","Run regression suites, canary releases and rollbacks with predefined triggers"],
theory:`
<h3>What to monitor</h3>
<table><thead><tr><th>Layer</th><th>Examples</th></tr></thead><tbody>
<tr><td><b>System</b></td><td>Latency percentiles, error rate, throughput, cost per request</td></tr>
<tr><td><b>Inputs</b> (data drift)</td><td>Feature distributions, missing-value rates, new categories, document formats</td></tr>
<tr><td><b>Outputs</b></td><td>Prediction distribution, refusal rate, average confidence, output length</td></tr>
<tr><td><b>Quality</b></td><td>Accuracy against labels, user feedback, human review samples</td></tr></tbody></table>
<p>True labels often arrive late: a loan defaults months later, and an invoice error is found at audit. Input and output drift are <b>early-warning proxies</b> while you wait.</p>
<h3>Population stability index</h3>
<p>PSI compares the distribution of a variable in production (actual share <i>aᵢ</i> per bin) with a reference such as the training data (expected share <i>eᵢ</i>):</p>
<div class="eq">PSI = Σᵢ (aᵢ − eᵢ) · ln(aᵢ / eᵢ)</div>
<p>A common rule of thumb: PSI &lt; 0.1 means little change, 0.1–0.25 a moderate shift worth investigating, and &gt; 0.25 a significant shift. These are conventions, not laws, so calibrate them on your own history. Each term is non-negative, and bins with zero share need a small floor to avoid ln 0.</p>
<h3>Regression testing</h3>
<p>Keep a <b>fixed, versioned set</b> of test cases (typical inputs, known hard cases and every past production failure) with expected outputs. Run it on every model, prompt or code change, and block the release if key metrics drop. Because the set never changes, score differences reflect the system, not the sample.</p>
<h3>Releasing safely</h3>
<ul><li><b>Shadow mode:</b> the new version runs on live traffic, but its outputs are only logged and compared.</li>
<li><b>Canary release:</b> send 1–5% of traffic to the new version, compare metrics, then ramp up.</li>
<li><b>Rollback triggers</b>, decided in advance and measurable: for example "p95 latency above 1.5 s for 10 minutes", "error rate above 2%" or "regression-suite accuracy below 95%". Keep the previous version deployable at all times.</li></ul>
<h3>Feedback loops</h3>
<p>A deployed model can change the data it later learns from. A recommender shapes what users click, and a fraud model changes fraudsters' behaviour. Keep some randomised or held-out traffic, so you can still measure what would have happened without the model.</p>`,
example:{title:"Detecting a new invoice format",setup:"A supplier switches to a new invoice template. We monitor the distribution of extraction confidence across four bins.",
steps:["Training reference shares: [0.25, 0.25, 0.25, 0.25]. This week's shares: [0.10, 0.20, 0.30, 0.40], so confidence has shifted.","Bin terms: (0.10 − 0.25)·ln(0.4) = 0.137, (0.20 − 0.25)·ln(0.8) = 0.011, (0.30 − 0.25)·ln(1.2) = 0.009 and (0.40 − 0.25)·ln(1.6) = 0.071.","PSI ≈ <b>0.228</b>, a moderate shift. Investigate before accuracy labels arrive.","Run the fixed regression suite plus 20 new-format invoices: field accuracy drops from 96% to 81% on the new format.","Action: route the new format to human review (a predefined trigger), add examples to the training and regression sets, and canary the retrained model at 5% before a full rollout."],
result:"Monitoring turns silent decay into a visible, actionable signal. The response is planned in advance: review routing, regression tests, canary and rollback."},
lab:{title:"Drift monitor (PSI)",ask:"How can you tell a model's inputs have changed before accuracy drops?",intro:"The training reference is uniform across four confidence bins. Set this week's production distribution: each pair of bars compares expected with actual, and the bin adding the most to PSI is highlighted.",
inputs:[1,2,3,4].map(i=>({id:"a"+i,label:"Production weight, bin "+i,min:1,max:100,value:[10,20,30,40][i-1]})),
run:v=>{
  const raw=[1,2,3,4].map(i=>v["a"+i]),tot=raw.reduce((a,b)=>a+b,0),a=raw.map(x=>x/tot),e=.25;
  const terms=a.map(x=>(x-e)*Math.log(x/e)),psi=terms.reduce((s,x)=>s+x,0);
  const level=psi<.1?["Stable","good"]:psi<.25?["Moderate shift: investigate","warn"]:["Significant shift: act","bad"];
  const topI=terms.indexOf(Math.max(...terms)),w=W(),H=150,top=18,gw=w/4,bw=Math.min(46,gw*.32),mx=Math.max(.5,...a),Y=x=>top+H-x/mx*H;
  let g="";
  a.forEach((x,i)=>{const cx=gw*i+gw/2;
    if(i===topI)g+=V.rect(gw*i+4,4,gw-8,H+top+36,"shade",8);
    g+=V.rect(cx-bw-2,Y(e),bw,top+H-Y(e),"seg-rect off",3)+V.rect(cx+2,Y(x),bw,top+H-Y(x),"seg-rect "+(i===topI?"hl":"b"),3);
    g+=V.t(cx-bw/2-2,Y(e)-5,"0.25","tick")+V.t(cx+2+bw/2,Y(x)-5,f(x,2),"tick")+V.t(cx,top+H+16,"bin "+(i+1),"node-label")+V.t(cx,top+H+31,"+"+f(terms[i],3),i===topI?"mark-label":"node-sub");});
  g+=V.line(0,top+H,w,top+H,"axisline");
  const fig=V.svg(w,top+H+40,g,"Expected and actual share in each bin, with each bin's PSI term",
    `<span class="key off">Expected (training)</span><span class="key b">Actual (this week)</span><span class="key hl">Largest contributor</span> · under each bin: its term (a − e)·ln(a/e)`);
  const read=`<p class="viz-read">PSI = ${terms.map(t=>f(t,3)).join(" + ")} = <b>${f(psi,3)}</b>: ${level[0].toLowerCase()}. Bin ${topI+1} moved from 0.25 to ${f(a[topI],2)} and contributes the most.</p>`;
  const gauge=V.strip([{x:Math.min(psi,.5),cls:"hl"}],{x:[0,.5],step:.1,fmt:v=>f(v,1),r:8,shade:[{a:0,b:.1,cls:"c",label:"stable"},{a:.1,b:.25,label:"investigate"},{a:.25,b:.5,cls:"bad",label:"act"}],alt:"PSI on the usual action scale"});
  return read+fig+gauge+stats([["PSI",f(psi,3),level[0],level[1]],["Largest contributor","bin "+(terms.indexOf(Math.max(...terms))+1)]])+
  table(["Bin","Expected","Actual","(a − e)·ln(a/e)"],a.map((x,i)=>[i+1,"0.25",f(x,3),f(terms[i],4)]))+
  note("Every term is ≥ 0. Shifts in either direction add to PSI, and small bins that grow or shrink a lot contribute the most.");
},
presets:[["Worked example (10, 20, 30, 40)",{a1:10,a2:20,a3:30,a4:40},"example"],["No drift",{a1:25,a2:25,a3:25,a4:25}],["Mild shift",{a1:20,a2:25,a3:25,a4:30}],["One bin collapses",{a1:2,a2:33,a3:33,a4:32}]],
try:["Set all four weights equal. What is the PSI?","Recreate the lesson's example (10, 20, 30, 40). Do you get about 0.228?","Find a distribution with PSI just above 0.25. What would you check first in a real system?"]},
code:{title:"PSI and a release gate",src:String.raw`import numpy as np

def psi(expected, actual, eps=1e-6):
    e = np.clip(np.asarray(expected, float), eps, None)
    a = np.clip(np.asarray(actual, float), eps, None)
    e, a = e / e.sum(), a / a.sum()
    return float(np.sum((a - e) * np.log(a / e)))

print(round(psi([.25, .25, .25, .25], [.10, .20, .30, .40]), 3))   # 0.228

ROLLBACK_TRIGGERS = {
    "p95_latency_s": 1.5,          # sustained 10 minutes
    "error_rate": 0.02,
    "regression_accuracy": 0.95,   # minimum on the fixed suite
}

def release_gate(metrics):
    failures = [k for k, limit in ROLLBACK_TRIGGERS.items()
                if (metrics[k] < limit if k == "regression_accuracy" else metrics[k] > limit)]
    return ("rollback", failures) if failures else ("promote", [])

print(release_gate({"p95_latency_s": 0.9, "error_rate": 0.004, "regression_accuracy": 0.97}))`},
insight:"Teams that run ML well treat a model release like any software release: automated regression gates, gradual rollout and a one-command rollback. They also write the rollback triggers before launch, because deciding them during an incident, under pressure and with ambiguous data, leads to slow and contested decisions.",
pitfalls:["Monitoring only system health, so the model can be fast, available and wrong.","Changing the regression set between releases, which makes scores incomparable.","Having no predefined rollback trigger, so degradation lingers while people debate."],
terms:[["Data drift","A change in the input distribution compared with the training data."],["PSI","Σ(a − e)ln(a/e), a measure of distribution shift between two samples."],["Canary release","Exposing a new version to a small share of traffic first."],["Regression suite","A fixed set of tests run before every release."]],
quiz:[
{q:"What helps detect a regression between model versions?",o:["Repeating the same fixed test set","Deleting earlier results","Measuring training loss alone","Testing on new random samples each time"],a:0,why:"A fixed suite makes scores comparable across versions."},
{q:"One PSI bin has expected share 0.5 and actual share 0.5. What is its contribution?",n:0,why:"(0.5 − 0.5)·ln(1) = 0."},
{q:"A feature's PSI this week is 0.3. Under the common rule of thumb, what does this indicate?",o:["A significant shift: investigate and consider action","No change","A minor fluctuation to ignore","The model is more accurate"],a:0,why:"PSI above 0.25 is conventionally treated as a significant distribution shift."},
{q:"What is a canary release?",o:["Sending a small percentage of traffic to the new version first and comparing metrics","Releasing to all users at once","Testing only on synthetic data","Running the model offline only"],a:0,why:"Canaries limit the blast radius while gathering real evidence."},
{q:"Ground-truth labels arrive six weeks after prediction. What can you monitor in the meantime?",o:["Input and output distributions, and human review samples","Nothing until the labels arrive","Only the training loss","The number of developers"],a:0,why:"Drift and review samples are early-warning proxies while quality labels lag."}
]}
]};
})();
