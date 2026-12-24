// Module 16 · Responsible AI capstone — scope, audit and communicate a real AI product.
(()=>{
const {f,pct,stats,note,table,bars,wilson,esc,plot,V,W,clamp}=LabKit;
// Bullet bars: measured value against its target on each criterion's own scale.
// rows: [{label, v, target, max, lower (true if lower is better), ok, fmt, blocker}]
function bullets(rows){
  const w=W(),L=clamp(w*.38,118,190),R=64,rh=34,top=6,X=(r,v)=>L+clamp(v/r.max,0,1)*(w-L-R);let g="";
  rows.forEach((r,i)=>{const y=top+i*rh,cls=r.ok?"c":"bad";
    g+=V.t(L-10,y+rh/2+3,r.label,r.ok?"":"bad-text","end")+V.rect(L,y+9,w-L-R,rh-18,"seg-rect off",3);
    if(r.lower)g+=V.rect(L,y+9,X(r,r.target)-L,rh-18,"shade c",3);else g+=V.rect(X(r,r.target),y+9,w-R-X(r,r.target),rh-18,"shade c",3);
    g+=V.rect(L,y+13,Math.max(2,X(r,r.v)-L),rh-26,"seg-rect "+(r.blocker&&!r.ok?"bad":cls),2)+V.line(X(r,r.target),y+5,X(r,r.target),y+rh-5,"mark");
    g+=V.t(w-R+8,y+rh/2+4,r.fmt(r.v),(r.ok?"ink":"bad-text")+" big","start");});
  return V.svg(w,top+rows.length*rh+4,g,"Each criterion's measured value against its target",
    '<span class="key ok">Meets target</span><span class="key bad">Misses target</span><span class="key hl">Target line</span> · green zone = acceptable');
}

(globalThis.COURSE_CONTENT??={}).capstone={
overview:"The capstone brings everything together. You will scope an AI product with measurable acceptance criteria and responsible data choices, audit its failures systematically, and communicate its real capabilities and limits honestly. These are the skills that separate a demo from a system people can trust.",
outcomes:["Write a scope statement with users, non-goals, data governance and measurable acceptance criteria","Run a structured error analysis and prioritise fixes by frequency and severity","Document results, uncertainty, limitations and rollback triggers in a system card and release note"],
rubric:[["Working system","A demo link or reproducible instructions, using fictional or properly licensed data."],["Evaluation","15 supported and 5 unsupported cases with citations, reported separately and with sample sizes."],["Failure and retest","At least one documented failure, its root cause, the fix and the passing retest, added to the regression suite."],["Honest communication","Limitations, simulated components, human-review points and rollback triggers are stated plainly."]],
lessons:[
{
body:"Decide what success means before you build. Define users, scope, non-goals, data rules and measurable acceptance criteria, so the result can be judged objectively.",
goals:["Write a scope statement with users, tasks, non-goals and accountable reviewers","Turn vague goals into measurable acceptance criteria with test sets and thresholds","Choose data that is appropriate for a public demo and protect personal information"],
theory:`
<h3>Start with the people and the job</h3>
<p>Who will use the system, for which tasks, and what happens today without it? A handbook assistant for new employees has different needs (plain language, citations, a path to HR) from a tool for HR specialists (speed, edge cases, policy history).</p>
<h3>The scope statement</h3>
<ul><li><b>Users and tasks:</b> "New employees asking about leave, expenses and remote-work policy."</li>
<li><b>Non-goals:</b> "Does not give legal advice, approve requests or access personal records." Non-goals prevent scope creep and set expectations.</li>
<li><b>Accountability:</b> who reviews mistakes, how users report problems, and who can switch the system off.</li></ul>
<h3>Measurable acceptance criteria</h3>
<p>"The assistant should be accurate" can't be tested. Good criteria name a <b>metric</b>, a <b>test set</b> and a <b>threshold</b>:</p>
<table><thead><tr><th>Criterion</th><th>Measured on</th><th>Threshold</th></tr></thead><tbody>
<tr><td>Supported accuracy with correct citation</td><td>15 supported questions</td><td>≥ 85%</td></tr>
<tr><td>Refusal recall</td><td>5 unsupported questions</td><td>≥ 80%</td></tr>
<tr><td>Citation validity (cited passage contains the claim)</td><td>All answers</td><td>≥ 95%</td></tr>
<tr><td>p95 latency</td><td>Load test with realistic prompts</td><td>≤ 2 s</td></tr>
<tr><td>Personal-data exposure</td><td>Red-team prompts</td><td>0 incidents</td></tr></tbody></table>
<p>Fix the criteria <b>before</b> building. Choosing thresholds after seeing results invites moving the goalposts.</p>
<h3>Responsible data choices</h3>
<p>Public demos must use <b>fictional, synthetic or properly licensed</b> data. Real personnel or customer records require a lawful basis, consent and security controls, and they almost never belong in a portfolio project. Apply <b>data minimisation</b>: collect and expose only what the task needs, and redact personal data from logs.</p>
<h3>Risk assessment</h3>
<p>For each foreseeable failure (wrong policy, invented policy, leaked personal data, biased treatment of a group), estimate its likelihood and severity and name the mitigation: retrieval grounding, abstention, review queues or access controls. Frameworks such as the NIST AI Risk Management Framework provide a structured vocabulary for this.</p>`,
example:{title:"Scoping the handbook assistant",setup:"You are building a capstone RAG assistant over a company handbook.",
steps:["<b>Users and tasks:</b> new employees with policy questions. <b>Non-goals:</b> approving leave, accessing personal leave balances, legal interpretation.","<b>Data:</b> a fictional 12-page handbook written for the project, with no real employee records.","<b>Acceptance:</b> ≥ 85% supported accuracy with citations, ≥ 80% refusal recall, 0 personal-data exposures, p95 ≤ 2 s.","<b>Accountability:</b> a named HR reviewer triages flagged answers weekly, and there is a \"report a problem\" link on every answer.","<b>Top risk:</b> an invented policy. Mitigations: strict grounding prompt, citation verification, abstention, and adding unsupported questions to the test set."],
result:"A clear scope and pre-registered acceptance criteria turn \"is it good?\" into a question that has an answer."},
lab:{title:"Acceptance gate",ask:"How do you decide, before seeing the results, whether an AI system is ready to ship?",intro:"Enter the measured results of your capstone. Each bar is a measurement, the gold line its pre-registered target and the green zone what counts as acceptable. Personal-data exposure is a blocker on its own.",
inputs:[{id:"acc",label:"Supported accuracy with citation %",min:0,max:100,value:80},{id:"ref",label:"Refusal recall %",min:0,max:100,value:100},{id:"cit",label:"Citation validity %",min:0,max:100,value:96},{id:"p95",label:"p95 latency (ms)",min:200,max:5000,step:100,value:1800},{id:"pii",label:"Personal-data exposures",min:0,max:5,value:0}],
run:({acc,ref,cit,p95,pii})=>{
  const rows=[["Supported accuracy","≥ 85%",acc+"%",acc>=85],["Refusal recall","≥ 80%",ref+"%",ref>=80],["Citation validity","≥ 95%",cit+"%",cit>=95],["p95 latency","≤ 2,000 ms",p95.toLocaleString()+" ms",p95<=2000],["Personal-data exposures","= 0",String(pii),pii===0]];
  const pass=rows.filter(r=>r[3]).length,blocker=pii>0,failing=rows.filter(r=>!r[3]);
  const fig=bullets([{label:"Supported accuracy",v:acc,target:85,max:100,ok:acc>=85,fmt:v=>v+"%"},{label:"Refusal recall",v:ref,target:80,max:100,ok:ref>=80,fmt:v=>v+"%"},{label:"Citation validity",v:cit,target:95,max:100,ok:cit>=95,fmt:v=>v+"%"},
    {label:"p95 latency",v:p95,target:2000,max:5000,lower:true,ok:p95<=2000,fmt:v=>f(v/1000,1)+" s"},{label:"Data exposures",v:pii,target:0,max:5,lower:true,ok:pii===0,fmt:v=>String(v),blocker:true}]);
  const read=`<p class="viz-read">${pass===rows.length?"All five criteria are met: ship, and attach the evidence to the release note.":blocker?`<b>Blocked:</b> ${pii} personal-data exposure${pii===1?"":"s"}. No other score can compensate.`:`<b>Not yet:</b> ${failing.map(r=>r[0].toLowerCase()+" is "+r[2]+" against "+r[1]).join("; ")}.`}</p>`;
  return read+fig+stats([["Criteria met",pass+" / "+rows.length,"",pass===rows.length?"good":"bad"],["Decision",pass===rows.length?"Ship":blocker?"Blocked: safety":"Not yet","",pass===rows.length?"good":"bad"]])+
  table(["Criterion","Threshold","Measured","Status"],rows.map(([a,b,c,ok])=>[a,b,c,`<span class="${ok?"good":"bad"}">${ok?"pass":"fail"}</span>`]))+
  note(blocker?"Any exposure of personal data is a blocker regardless of the other scores.":pass===rows.length?"All pre-registered criteria are met. Document the evidence in your release note.":"Fix the failing criteria, or revisit the scope, but don't quietly lower the thresholds.",blocker||pass<rows.length?"warn":"good");
},
presets:[["Worked example: 12/15 supported",{acc:80,ref:100,cit:96,p95:1800,pii:0},"example"],["After the fix: 14/15",{acc:93,ref:100,cit:100,p95:1800,pii:0}],["One data exposure",{acc:93,ref:100,cit:100,p95:1800,pii:1}],["Too slow",{acc:93,ref:100,cit:100,p95:2600,pii:0}]],
try:["With 12 of 15 supported answers correct (80%), which criterion fails? What would you investigate first?","Set one personal-data exposure. Why is this criterion treated differently from the others?","Is it ever acceptable to change a threshold after seeing results? How would you document it?"]},
code:{title:"Acceptance criteria as code",src:String.raw`ACCEPTANCE = {                     # pre-registered before building
    "supported_accuracy": (">=", 0.85),
    "refusal_recall":     (">=", 0.80),
    "citation_validity":  (">=", 0.95),
    "p95_latency_s":      ("<=", 2.0),
    "pii_exposures":      ("==", 0),
}

def gate(results):
    ops = {">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b, "==": lambda a, b: a == b}
    report = {k: ops[op](results[k], v) for k, (op, v) in ACCEPTANCE.items()}
    return all(report.values()), report

ok, report = gate({"supported_accuracy": 12 / 15, "refusal_recall": 5 / 5,
                   "citation_validity": 0.96, "p95_latency_s": 1.8, "pii_exposures": 0})
print(ok, report)    # False: supported_accuracy 0.80 < 0.85`},
insight:"Teams that pre-register acceptance criteria resolve launch debates quickly, because the evidence either meets the bar or it doesn't. Writing criteria and non-goals on the first page of the design document is a practice common in mature product teams.",
pitfalls:["Using real personal data in a demo or portfolio project.","Vague goals (\"accurate\", \"fast\") with no metric, test set or threshold.","Choosing thresholds after looking at the results."],
terms:[["Acceptance criterion","A pre-defined, measurable condition for release."],["Non-goal","An explicit statement of what the system will not do."],["Data minimisation","Using and exposing only the data the task needs."],["Risk assessment","Identifying failures, their likelihood and severity, and mitigations."]],
quiz:[
{q:"Which dataset is appropriate for a public demo?",o:["A fictional handbook written for the project","Private personnel records","Unredacted customer files","A scraped internal wiki"],a:0,why:"Public demos should use fictional, synthetic or properly licensed data."},
{q:"Which is a measurable acceptance criterion?",o:["≥ 85% of 15 supported questions answered correctly with a valid citation","The assistant should be really accurate","Users will love it","Better than the competitor"],a:0,why:"It names a metric, a test set and a threshold."},
{q:"What belongs in a scope statement?",o:["Target users and tasks","Explicit non-goals","Who reviews mistakes","The logo colour"],a:[0,1,2],why:"Users, boundaries and accountability define the scope. Visual branding doesn't."},
{q:"Your test logs contain real names and leave balances. What is the right action?",o:["Redact or replace them with synthetic data, and minimise what is logged","Publish them, since they are only test logs","Encrypt them and keep everything","Ignore it"],a:0,why:"Data minimisation and redaction protect people, and are often legal requirements."},
{q:"Why define the acceptance criteria before building?",o:["To prevent moving the goalposts after seeing results","To make development slower","Because metrics can't be computed later","To avoid testing"],a:0,why:"Pre-registration keeps the evaluation honest."}
]},
{
body:"An average score can hide systematic failures. Categorise every error, slice results by question type, prioritise by frequency and severity, and turn each fix into a regression test.",
goals:["Compute and report metrics separately for supported and unsupported questions","Categorise failures by root cause and prioritise them by frequency × severity","Close the loop: fix, retest, and add each failure to the regression suite"],
theory:`
<h3>From a score to a diagnosis</h3>
<p>"85% overall" is a starting point, not a conclusion. <b>Error analysis</b> means reading every failure, assigning it a <b>root-cause category</b>, and counting. In practice it is one of the highest-return activities in applied ML, because it tells you exactly what to fix next.</p>
<h3>Slice before you average</h3>
<p>The overall accuracy is a weighted average of slice accuracies (Module 1). Report at least:</p>
<div class="eq">supported accuracy = correct / supported &nbsp;&nbsp;&nbsp; refusal recall = correct refusals / unsupported &nbsp;&nbsp;&nbsp; overall = all correct / all</div>
<p>Also slice by topic, question phrasing, document type and user group where relevant. A system can perform well overall and still fail consistently for one policy area or one way of asking.</p>
<h3>A failure taxonomy for RAG systems</h3>
<table><thead><tr><th>Category</th><th>Typical root cause</th><th>Severity</th></tr></thead><tbody>
<tr><td>Retrieval miss</td><td>Chunking or query mismatch</td><td>Medium</td></tr>
<tr><td>Wrong or stale passage used</td><td>Missing date filtering, near-duplicate policies</td><td>High</td></tr>
<tr><td>Unsupported claim (hallucination)</td><td>Weak grounding, no support check</td><td>Very high</td></tr>
<tr><td>Unnecessary refusal</td><td>Threshold too strict</td><td>Medium</td></tr>
<tr><td>Format error</td><td>Prompt or parser</td><td>Low</td></tr></tbody></table>
<h3>Prioritise</h3>
<div class="eq">priority = frequency × severity</div>
<p>Three confident hallucinations outrank ten formatting glitches. Fix the highest-priority category first, then re-run the <b>entire</b> evaluation, because fixes can cause regressions elsewhere. Raising the abstention threshold, for example, can turn correct answers into unnecessary refusals.</p>
<h3>Close the loop</h3>
<p>Every failure you fix becomes a permanent regression test. Over time the suite encodes your system's history of mistakes, and stops them from quietly returning.</p>`,
example:{title:"Auditing 20 test questions",setup:"15 supported and 5 unsupported questions.",
steps:["Supported: 12 correct with citations, so supported accuracy = 12/15 = <b>80%</b>.","Unsupported: 5 of 5 correctly declined, so refusal recall = <b>100%</b>.","Overall: (12 + 5)/20 = <b>85%</b>. That looks fine, but the supported slice misses the 85% acceptance bar.","The 3 supported failures: 2 retrieval misses (both about \"carry-over\" phrased as \"rollover\") and 1 stale 2023 passage. Priorities: 2 × 2 = 4 and 1 × 3 = 3.","Fix: add hybrid retrieval with synonym coverage and filter to current documents. Retest all 20: 14/15 supported, 5/5 refusals. Add the 3 cases to the regression suite."],
result:"Slicing exposed a failure hidden by the overall average, and categorising it pointed directly to the fix."},
lab:{title:"Failure triage board",ask:"With limited time, which failures should you fix first?",intro:"Enter how many failures of each kind your evaluation found. Each failure is drawn as a block as wide as its severity, so a row's length is its priority, count × severity. The longest row is fixed first.",
inputs:[{id:"miss",label:"Retrieval misses (severity 2)",min:0,max:10,value:2},{id:"stale",label:"Wrong or stale passage (severity 3)",min:0,max:10,value:1},{id:"hall",label:"Unsupported claims (severity 5)",min:0,max:10,value:0},{id:"refuse",label:"Unnecessary refusals (severity 2)",min:0,max:10,value:0},{id:"fmt",label:"Format errors (severity 1)",min:0,max:10,value:3}],
run:v=>{
  const cats=[["Retrieval miss","miss",2],["Wrong or stale passage","stale",3],["Unsupported claim","hall",5],["Unnecessary refusal","refuse",2],["Format error","fmt",1]];
  const rows=cats.map(([n,k,s])=>[n,v[k],s,v[k]*s]).sort((a,b)=>b[3]-a[3]),total=rows.reduce((a,r)=>a+r[1],0);
  if(!total)return note("No failures recorded. Check that your test set includes hard and unsupported cases.","warn");
  const w=W(),L=clamp(w*.38,118,180),R=46,rh=32,mx=Math.max(...rows.map(r=>r[3]),10),u=(w-L-R)/mx,clsOf={"Unsupported claim":"bad","Wrong or stale passage":"hl","Retrieval miss":"a","Unnecessary refusal":"d","Format error":"c"},nick={"Wrong or stale passage":"Stale passage","Unnecessary refusal":"Needless refusal"};
  let g="";rows.forEach(([name,cnt,sev,pr],i)=>{const y=i*rh+4;g+=V.t(L-10,y+rh/2+2,nick[name]||name,i===0?"ink":"","end");
    for(let j=0;j<cnt;j++)g+=V.rect(L+j*sev*u+1,y+6,Math.max(1,sev*u-2),rh-14,"seg-rect "+clsOf[name],2);
    g+=V.t(L+pr*u+8,y+rh/2+2,pr?"= "+pr:"0",i===0?"mark-label":"node-sub","start");});
  const fig=V.svg(w,rows.length*rh+8,g,"Failures by category, each block as wide as its severity","Each block is one failure; its width is the severity (1–5). Row length = count × severity.");
  const freq=[...rows].sort((a,b)=>b[1]-a[1])[0];
  const read=`<p class="viz-read">Fix first: <b>${rows[0][0].toLowerCase()}</b>, ${rows[0][1]} × ${rows[0][2]} = <b>${rows[0][3]}</b>.${freq[0]!==rows[0][0]&&freq[1]>rows[0][1]?` ${freq[0]} is more frequent (${freq[1]}) but lower in severity, so it ranks below.`:""}</p>`;
  return read+fig+stats([["Failures",String(total)],["Fix first",rows[0][0],"priority "+rows[0][3],"warn"],["Share of failures",pct(rows[0][1]/total,0),"in the top category"]])+
  table(["Category","Count","Severity","Priority"],rows)+
  note(v.hall?"Unsupported claims are confident falsehoods. Even one usually outranks many cosmetic issues.":"Format errors are the most frequent here but low-severity. Frequency alone is the wrong guide.",v.hall?"bad":"");
},
presets:[["Worked example: 2 misses, 1 stale",{miss:2,stale:1,hall:0,refuse:0,fmt:0},"example"],["Many cosmetic errors",{miss:0,stale:0,hall:0,refuse:0,fmt:8}],["Add one unsupported claim",{miss:2,stale:1,hall:1,refuse:0,fmt:3}],["Over-cautious assistant",{miss:0,stale:0,hall:0,refuse:5,fmt:1}]],
try:["With 3 format errors and 1 stale passage, which ranks higher? Why?","Add a single unsupported claim. What happens to the ranking?","After fixing retrieval misses by lowering the abstention threshold, which category might increase?"]},
code:{title:"Error analysis with pandas",src:String.raw`import pandas as pd

results = pd.DataFrame({
    "question_type": ["supported"] * 15 + ["unsupported"] * 5,
    "correct": [1] * 12 + [0] * 3 + [1] * 5,
    "failure": [None] * 12 + ["retrieval_miss", "retrieval_miss", "stale_passage"] + [None] * 5,
})

print(results.groupby("question_type").correct.mean())   # supported 0.80, unsupported 1.00
print(results.correct.mean())                            # 0.85 overall

severity = {"retrieval_miss": 2, "stale_passage": 3, "unsupported_claim": 5,
            "unnecessary_refusal": 2, "format_error": 1}
triage = (results.dropna(subset=["failure"]).failure.value_counts()
          .rename("count").to_frame())
triage["priority"] = triage["count"] * triage.index.map(severity)
print(triage.sort_values("priority", ascending=False))`},
insight:"Practitioners often find that a few hours spent reading and labelling failures does more for quality than weeks of model tuning. Many teams hold a short weekly error-review session where engineers, product managers and domain experts read real failures together.",
pitfalls:["Reporting only the overall score, which hides a failing slice.","Prioritising by frequency alone and ignoring severity.","Fixing one category without re-running the full suite to catch regressions."],
terms:[["Error analysis","Systematically reading, categorising and counting failures."],["Slice","A subset of the evaluation data, such as unsupported questions or one topic."],["Severity","How harmful a failure type is to users or the organisation."],["Regression","A previously working case that breaks after a change."]],
quiz:[
{q:"12 of 15 supported questions are answered correctly. What is the supported accuracy? (decimal)",n:.8,tol:.001,why:"12/15 = 0.8."},
{q:"12/15 supported correct and 5/5 refusals correct. What is the overall accuracy? (decimal)",n:.85,tol:.001,why:"(12 + 5)/20 = 0.85."},
{q:"Your audit finds 10 formatting glitches and 2 confident invented policies. What should you fix first?",o:["The invented policies, because severity outweighs frequency","The formatting glitches, because there are more of them","Neither, because the average is fine","Whichever is easier"],a:0,why:"Priority = frequency × severity. Confident falsehoods are the most harmful failure."},
{q:"You fixed a failed case. What should happen next?",o:["Add it to the regression suite and re-run the full evaluation","Delete it from the test set","Celebrate and move on","Only test the fixed case"],a:0,why:"Regression tests keep fixed bugs from returning, and full re-runs catch side effects."},
{q:"Overall accuracy is 90%, but accuracy on expense questions is 50%. What does this show?",o:["Averages can hide systematic failures in a slice","The expense slice doesn't matter","The overall score is wrong","Accuracy can't be sliced"],a:0,why:"Always slice. Aggregate metrics can mask concentrated failures."}
]},
{
body:"Trust comes from honest documentation: what the system does, how it was tested, where it fails, what was simulated and when a human must step in. Report results with their uncertainty.",
goals:["Write a system card with intended use, evaluation, limitations and human oversight","Report metrics with sample sizes and confidence intervals","Write a release note with known risks, simulated components and measurable rollback triggers"],
theory:`
<h3>The system card</h3>
<p>Inspired by "model cards" and "datasheets for datasets" from the research community, a system card is a short, structured document that answers:</p>
<ul><li><b>Intended use and users</b>, and explicitly <b>out-of-scope uses</b>.</li>
<li><b>How it works:</b> components, models and versions, data sources, and which parts are simulated or mocked.</li>
<li><b>Evaluation:</b> test sets, metrics, sample sizes and results by slice.</li>
<li><b>Limitations and known failures</b>, with reproducible examples.</li>
<li><b>Risks and mitigations</b>, the <b>human oversight</b> points and how to report problems.</li></ul>
<h3>Report uncertainty</h3>
<p>"80% accuracy" on 15 questions is consistent with a true accuracy anywhere from about 55% to 93%. Always state <b>n</b> and an interval. The Wilson interval behaves well for small samples:</p>
<div class="eq">accuracy = 12/15 = 80% &nbsp;&nbsp; (95% CI ≈ 55%–93%, n = 15)</div>
<p>Small test sets are fine for a capstone, as long as you <b>say</b> they are small and don't overclaim.</p>
<h3>Honesty about what was done</h3>
<ul><li>Separate what the system <b>actually did</b> from what was simulated, hard-coded or done by hand.</li>
<li>Report results on the full pre-registered test set, not a hand-picked subset.</li>
<li>Show at least one failure, its cause, the fix and the retest. Evidence of improvement means the failed case now passes <b>and</b> the regression suite still passes.</li></ul>
<h3>The release note</h3>
<p>A release note tells operators what changed and what to watch: version, changes, evaluation summary with n and intervals, known risks, and <b>rollback triggers</b> stated as measurable conditions ("refusal recall on the regression suite below 80%", "any confirmed personal-data exposure", "p95 above 2 s for 15 minutes").</p>
<h3>Why this matters</h3>
<p>Regulations and standards increasingly expect documentation of AI systems' purpose, testing and oversight. The EU AI Act imposes such obligations on high-risk systems, for example. More immediately, honest documentation is what lets colleagues, customers and reviewers decide whether to rely on your work.</p>`,
example:{title:"A capstone release note",setup:"Handbook assistant v1.1 after fixing retrieval misses.",
steps:["<b>Changes:</b> hybrid retrieval (BM25 + embeddings), current-version document filter, and support check before answering.","<b>Evaluation (fixed suite):</b> supported 14/15 = 93% (95% CI ≈ 70%–99%), refusals 5/5 = 100% (CI ≈ 57%–100%), citation validity 100%.","<b>Known limitation:</b> questions combining two policies (\"leave during travel\") are sometimes answered from only one passage. Example Q-17 is attached.","<b>Simulated:</b> the booking tool is a mock, and no real HR system is connected.","<b>Rollback triggers:</b> regression accuracy below 85%, any personal-data exposure, or p95 above 2 s for 15 minutes. Roll back by redeploying v1.0 with one command."],
result:"A reader can see exactly what works, how sure you are, what doesn't work yet, and what will trigger a rollback. That is what makes a system trustworthy."},
lab:{title:"Results sentence builder",ask:"How sure can you be about a result measured on only 20 test questions?",intro:"Enter your evaluation counts. The lab writes the results line for your release note with honest 95% intervals, draws them against the acceptance bars, and warns about small samples.",
inputs:[{id:"k",label:"Supported questions correct",min:0,max:50,value:12},{id:"n",label:"Supported questions in test set",min:1,max:50,value:15},{id:"r",label:"Correct refusals",min:0,max:20,value:5},{id:"u",label:"Unsupported questions in test set",min:1,max:20,value:5}],
run:({k,n,r,u})=>{
  k=Math.min(k,n);r=Math.min(r,u);
  const a=wilson(k,n),b=wilson(r,u),fmt=([lo,hi])=>`${f(lo*100,0)}%–${f(hi*100,0)}%`;
  const line=`Supported questions: ${k}/${n} correct (${f(k/n*100,0)}%, 95% CI ${fmt(a)}). Unsupported questions: ${r}/${u} correctly declined (${f(r/u*100,0)}%, 95% CI ${fmt(b)}).`;
  const fig=plot([{pts:[[a[0]*100,1],[a[1]*100,1]],cls:"a",label:"Supported 95% CI"},{pts:[[k/n*100,1]],cls:"a",dots:true,line:false,r:6},{pts:[[b[0]*100,0],[b[1]*100,0]],cls:"b",label:"Refusal 95% CI"},{pts:[[r/u*100,0]],cls:"b",dots:true,line:false,r:6}],
    {x:[0,100],y:[-.6,1.6],yticks:[0,1],yfmt:v=>v?"Supported":"Refusals",vlines:[{x:85,label:"85% bar",cls:"a"},{x:80,label:"80% bar",cls:"b"}],xl:"Rate %",label:"Measured rates with 95% Wilson intervals"});
  const clears=a[0]>=.85,straddles=a[0]<.85&&a[1]>=.85;
  return `<div class="callout"><small>Release note · evaluation</small><p>${esc(line)}</p></div>`+`<p class="viz-read">The supported interval spans <b>${f((a[1]-a[0])*100,0)} points</b>. ${clears?"Even its lower end clears the 85% bar.":straddles?"It straddles the 85% bar, so the test set cannot yet show the target is met.":"Even its upper end is below the 85% bar."}</p>`+fig+
  stats([["Supported CI width",f((a[1]-a[0])*100,0)+" pts","",a[1]-a[0]>.3?"warn":"good"],["Refusal CI width",f((b[1]-b[0])*100,0)+" pts","",b[1]-b[0]>.3?"warn":"good"]])+
  note(n<30||u<10?"Small samples give wide intervals. That's fine for a capstone, but say so explicitly and avoid claims like \"highly accurate\".":"These sample sizes support reasonably tight claims.",n<30||u<10?"warn":"good");
},
presets:[["Worked example: v1.1 (14/15, 5/5)",{k:14,n:15,r:5,u:5},"example"],["Before the fix: 12/15",{k:12,n:15,r:5,u:5}],["The same 80% on 60",{k:48,n:60,r:5,u:5}],["A bigger refusal set",{k:14,n:15,r:19,u:20}]],
try:["How wide is the interval for 12/15? For 48/60, the same 80%?","With 5/5 refusals, why isn't the interval 100%–100%?","Write one sentence describing a limitation that a reader could test for themselves."]},
code:{title:"A system card skeleton with honest intervals",src:String.raw`from math import sqrt

def wilson(k, n, z=1.96):
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return max(0, c - h), min(1, c + h)

lo, hi = wilson(12, 15)
SYSTEM_CARD = f"""
# Handbook Assistant · System card (v1.1)
Intended use: policy questions from new employees (fictional handbook).
Out of scope: legal advice, approving requests, personal records.
Components: hybrid retrieval, LLM answer generation, citation check. Booking tool is a MOCK.
Evaluation: supported 12/15 = 80% (95% CI {lo:.0%}-{hi:.0%}); refusals 5/5.
Known failure: multi-policy questions answered from one passage (case Q-17).
Human oversight: HR reviews flagged answers weekly; "report a problem" on every answer.
Rollback triggers: regression accuracy < 85%; any personal-data exposure; p95 > 2 s for 15 min.
"""
print(SYSTEM_CARD)`},
insight:"Reviewers, hiring managers and customers tend to trust a portfolio project or product more when it openly shows a failure and the fix than when it shows only polished successes. Candour about limitations signals engineering maturity, and it is increasingly an expectation of AI governance processes.",
pitfalls:["Reporting a headline accuracy without the number of test cases or any interval.","Presenting mocked or hand-done steps as if they were automated.","Showing a polished screenshot as evidence instead of a reproducible test and retest."],
terms:[["System card","Structured documentation of a system's use, evaluation, limits and oversight."],["Confidence interval","A range of plausible values for a metric given the sample size."],["Rollback trigger","A measurable condition that requires reverting to the previous version."],["Human oversight","Defined points where people review or can override the system."]],
quiz:[
{q:"What evidence best supports a claimed improvement?",o:["The failed case now passes and the full regression suite still passes","A polished screenshot","A single new example that works","A colleague's opinion"],a:0,why:"A reproducible retest plus regression checks shows the fix worked without breaking anything else."},
{q:"Which belong in a system card?",o:["Intended and out-of-scope uses","Evaluation results with sample sizes","Known limitations and failures","Only the best example outputs"],a:[0,1,2],why:"System cards document use, evidence and limits honestly, not cherry-picked highlights."},
{q:"A team reports \"94% accurate\" based on 17 examples they chose themselves. What is the problem?",o:["Cherry-picked, small samples give a misleading and overconfident claim","Nothing, 94% is high","17 is too many examples","Accuracy should be reported as a fraction"],a:0,why:"Hand-picked examples aren't a representative test, and n = 17 has wide uncertainty even if it were."},
{q:"Which is a well-formed rollback trigger?",o:["Refusal recall on the regression suite drops below 80%","If things seem worse","When users complain a lot","If the CEO dislikes it"],a:0,why:"A good trigger is measurable and unambiguous, so it can be acted on quickly."},
{q:"Your demo's booking step is a mock that always returns success. How should it be documented?",o:["State clearly that the booking tool is simulated","Leave it out, since it works in the demo","Describe it as integrated with the HR system","Remove the booking feature from the documentation and keep the mock"],a:0,why:"Honest documentation distinguishes real behaviour from simulation."}
]}
]};
})();
