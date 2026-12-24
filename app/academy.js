"use strict";
const cfg=window.ACADEMY, main=document.querySelector("main"), nav=document.querySelector("nav");
const key="neural-anvil:guest:1", site=new URL(cfg.publicSite,location.href).href;
const esc=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const go=(hash,label,cls="")=>`<a class="${cls}" href="#${hash}">${esc(label)}</a>`;
const button=(action,label,cls="secondary")=>`<button type="button" class="${cls}" data-action="${action}">${esc(label)}</button>`;
const publicLink=path=>{
  const url=new URL(path,site);
  if(url.protocol==="file:"&&url.pathname.endsWith("/"))url.pathname+="index.html";
  return url.href;
};
const link=(path,label)=>`<a href="${publicLink(path)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const head=(label,title)=>`<small>${esc(label)}</small><h1>${esc(title)}</h1>`;
const target=b=>(b.project?"project/":"lesson/")+b.id;
const dateLabel=d=>new Date(d+"T12:00").toLocaleDateString("en",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
let s=fresh(), db,user,teacher=false,version=0,forum=[],reviews=[],awards=[],stats=[],timer,busy=false,ready=false;
function notice(msg){
  const el=document.querySelector("#status");
  el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.textContent="",6000);
}
function guest(){
  try{return {...fresh(),...JSON.parse(localStorage.getItem(key))};}catch{return fresh();}
}
function result({data,error}){if(error)throw error;return data;}
async function save(){
  if(user){
    version=result(await db.rpc("save_plan",{payload:s,expected:version}));
  }else localStorage.setItem(key,JSON.stringify(s));
}
async function change(fn,msg){
  const old=structuredClone(s);
  try{await fn();await save();}catch(e){s=old;throw e;}
  if(msg)notice(msg);
}
function navigate(path){
  if(location.hash==="#"+path)render();else location.hash=path;
}
async function run(fn){
  if(!ready)return;
  if(busy)return notice("Saving your last change. Please retry shortly.");
  busy=true;
  try{await fn();}catch(e){
    console.error(e);
    notice(e.message?.includes("stale")?"A newer plan exists. Reload before editing.":"Could not complete this action. Check your connection or storage, then retry. "+(e.message||""));
  }finally{busy=false;}
}
function activity(b){
  const done=complete(s,b);
  return go(target(b),(done?"✓  ":b.project?"◇  ":"→  ")+b.name+"  ·  "+(done?"Completed":b.minutes+" min"),"row"+(done?" done":""));
}
const icons={
  catalog:"M4 4h16v16H4z M8 9h8M8 13h8M8 17h4",
  dashboard:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  roadmap:"M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15",
  schedule:"M4 5h16v16H4z M4 10h16 M8 3v4m8-4v4 M8 14h2m4 0h2m-8 3h2",
  extended:"M5 3h15v18H5z M9 3v18 M3 7h3m-3 5h3m-3 5h3 M12 8h5",
  checks:"M9 5H5v16h14V5h-4 M9 3h6v4H9z M9 14l2 2 5-5",
  projects:"M3 5h7l2 3h9v12H3z M3 11h18",
  library:"M6 3h12v18l-6-4-6 4z",
  mentor:"M11 3q0 8 8 9-8 1-8 9-1-8-9-9 8-1 9-9z M19 2v6m-3-3h6",
  community:"M3 4h18v13H10l-5 4v-4H3z M7 9h10m-10 4h6",
  certificates:"M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M8 14l-1 8 5-3 5 3-1-8",
  courses:"M4 4h16v16H4z M8 9h8M8 13h8M8 17h4",
  account:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2",
  arrow:"M5 12h14m-6-6 6 6-6 6",lesson:"M4 4h6l2 2 2-2h6v15h-6l-2 2-2-2H4z M12 6v15",
  theme:"M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 3v18 M15 5v14m3-11v8",
  lab:"M8 3h8m-6 0v7L3 21h18l-7-11V3 M7 15h10"
};
function icon(id){
  return `<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="${icons[id]||icons.account}"/></svg>`;
}
const artwork='<canvas class="orbit" aria-hidden="true"></canvas>';
const pad2=n=>String(n).padStart(2,"0");
const firstSentence=t=>(String(t||"").match(/^.*?[.!?](?=\s|$)/)||[t||""])[0];
// The two long-form articles on the public site, shown beside the module they extend.
const longform=[{href:"learn/vectors-and-similarity/",title:"Vectors, dot products and similarity",unit:"vectors",min:12},{href:"learn/attention-from-scratch/",title:"Attention from scratch",unit:"language",min:15}];
// Open course page: every module in teaching order. Nothing to set up; progress is kept in this browser.
function courses(){
  const list=blocks(s),done=list.filter(b=>complete(s,b)).length,next=recommendation(s);
  const started=done>0||Object.keys(s.attempts).length>0||Object.keys(s.explored||{}).length>0;
  const nLessons=lessons.length,nQuiz=lessons.reduce((n,l)=>n+(l.quiz?.length||0),0),start=started&&next?next:list[0];
  return `<section class="spotlight courses-hero">${artwork}<div><small>Neural Anvil Academy · Free and open</small>
  <h1>Learn AI step by step</h1>
  <p>${catalog.length} modules in one sequence, from your first Python program to deploying and evaluating AI systems. Every lesson opens directly: a real problem, an interactive experiment, the theory and mathematics, a worked example, Python code and a graded quiz. No sign-up needed.</p>
  <div class="launch">${go(target(start),started&&next?"Continue · "+start.name+" →":"Start with Module 01 →","primary")}
  <span>${nLessons} lessons · ${catalog.length} projects · ${nQuiz} quiz questions</span></div>
  ${started?`<p class="seq-progress">${done} of ${list.length} steps completed in this browser.</p>`:""}</div></section>
  ${reviewQueue()}
  <ol class="course-seq">${catalog.map((m,i)=>{
    const items=blocks(s).filter(b=>b.unit===m.id),n=items.filter(b=>complete(s,b)).length,extra=longform.filter(x=>x.unit===m.id);
    return `<li class="card module-card" id="module-${m.id}"><div class="module-head"><span class="module-no">${pad2(i+1)}</span>
    <div><h2>${esc(m.title)}</h2><p>${firstSentence(m.overview||m.lessons[0].body)}</p></div>${n?`<em class="module-done">${n}/${items.length}</em>`:""}</div>
    <ol class="module-steps">${m.lessons.map((l,k)=>`<li><a class="${complete(s,l)?"done":""}" href="#lesson/${l.id}"><span>${complete(s,l)?"✓":i+1+"."+(k+1)}</span>${esc(l.name)}<em>${l.minutes} min</em></a></li>`).join("")}
    <li><a class="project ${s.projects[m.id]?"done":""}" href="#project/${m.id}"><span>${s.projects[m.id]?"✓":"◇"}</span>Project · ${esc(m.project)}<em>60 min</em></a></li>
    ${extra.map(x=>`<li><a class="read" href="${publicLink(x.href)}" target="_blank" rel="noopener"><span>↗</span>Long read · ${esc(x.title)}<em>${x.min} min</em></a></li>`).join("")}</ol></li>`;}).join("")}</ol>
  <section class="card"><small>Also available</small><h2>Keep practising</h2>
  <p>${go("extended","45-week practice guide")} · ${go("checks","All quizzes")} · ${link("learn/","Long-form lessons")} · ${link("lab/","The Lab")} · ${link("education/videos/","Video lessons")}</p></section>`;
}
// Previous / next step in the full course sequence (lessons, then the module project).
function seqNav(id,where){
  const list=blocks(s),i=list.findIndex(b=>b.id===id);if(i<0)return "";
  const prev=list[i-1],next=list[i+1];
  return `<div class="seq-nav ${where}" role="navigation" aria-label="Course sequence">${prev?`<a href="#${target(prev)}" rel="prev"><small>← Previous</small><b>${esc(prev.name)}</b></a>`:`<a href="#courses"><small>← All courses</small><b>Course overview</b></a>`}
  <span>Step ${i+1} of ${list.length}</span>
  ${next?`<a href="#${target(next)}" rel="next"><small>Next →</small><b>${esc(next.name)}</b></a>`:`<a href="#courses"><small>Finished →</small><b>Course overview</b></a>`}</div>`;
}
// Lessons whose last quiz attempt left questions to revisit, with the part of the lesson to study.
function reviewQueue(){
  const due=route(s).flatMap(m=>m.lessons).filter(l=>{const a=s.attempts[l.id];return a?.last&&l.quiz&&a.lastScore<l.quiz.length;})
    .sort((x,y)=>(s.done[x.id]?1:0)-(s.done[y.id]?1:0)||(s.attempts[y.id].misses||0)-(s.attempts[x.id].misses||0)).slice(0,5);
  if(!due.length)return "";
  return `<section class="panel review-queue"><div class="section-title"><h2>Revise next</h2>${go("checks","All assessments →")}</div>
  <p>Targeted from your last quiz answers.</p>${due.map(l=>{const a=s.attempts[l.id],first=missed(l,a)[0];
    return `<div class="review-row"><a href="#lesson/${l.id}">${esc(l.name)}</a><span>${s.done[l.id]?"Passed":"Not passed yet"} · last ${a.lastScore}/${l.quiz.length}</span>${first?`<em>Revisit ${esc(first.r.label)}</em>`:""}</div>`;}).join("")}</section>`;
}
function overview(m){
  return (m.overview?`<p>${m.overview}</p>`:"")+(m.outcomes?`<ul class="outcomes">${m.outcomes.map(o=>`<li>${o}</li>`).join("")}</ul>`:"")+
    `<p class="brief"><b>Project · ${esc(m.project)}.</b> ${m.brief}</p>`;
}
function notebook(m){
  return `<a class="row" download href="practice/${m.id}.ipynb">Download Python notebook ↓</a>`;
}
function extended(){
  let week=0;
  return head("Extended practice","45-week engineering guide")+
    '<p>This optional guide covers all 16 modules. Open each notebook in Jupyter with Python 3, run the example and try the challenge. No extra Python packages are needed.</p>'+
    catalog.map(m=>`<section class="card"><h2>${m.title}</h2>
    ${weeklyGuide[m.id].map(w=>`<p><strong>Week ${++week}</strong> · ${w}</p>`).join("")}
    ${notebook(m)}${go("lesson/"+m.lessons[0].id,"Begin module","row")}${go("project/"+m.id,"Project · "+m.project,"row")}</section>`).join("");
}
function resources(m){
  return `<p>${m.resource?link(m.resource,m.resource.startsWith("lab")?"Open Lab":m.resource.startsWith("education")?"Watch video":"Read full lesson"):""}
  ${m.id==="vectors"?link("learn/vectors-and-similarity/","Read full lesson"):""}
  ${m.id==="rag"?link("education/videos/?v=F3EwERJoHbQ","RAG video"):""}</p>`;
}
// ---------- Quizzes ----------
// Question shapes: {q, o:[...], a:index} single choice · {q, o, a:[indices]} select all · {q, n:number, tol} numeric.
// Optional: code (shown as a listing), unit (shown after a numeric field), why (explanation).
const qtype=q=>Array.isArray(q.a)?"multi":"n" in q?"num":"mc";
const passMark=qs=>Math.ceil(qs.length*.8);
function parseNum(v){
  const t=String(v??"").trim().replace(/[−–]/g,"-").replace(/[,\s%]/g,"");
  if(/^-?[\d.]+\/-?[\d.]+$/.test(t)){const [a,b]=t.split("/").map(Number);return a/b;}
  return t===""?NaN:Number(t);
}
function grade(q,r){
  const t=qtype(q);
  if(t==="num"){const x=parseNum(r);return Number.isFinite(x)&&Math.abs(x-q.n)<=(q.tol??0)+1e-9;}
  if(t==="multi")return [...(r||[])].map(Number).sort().join()===[...q.a].sort().join();
  return r!==undefined&&r!==""&&Number(r)===q.a;
}
function shuffled(n,seed){
  const a=[...Array(n).keys()];let x=seed;
  for(let i=n-1;i>0;i--){x=(x*9301+49297)%233280;const j=Math.floor(x/233280*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
const seedOf=str=>[...str].reduce((h,c)=>(h*31+c.charCodeAt(0))%233280,7);
// ---------- Targeted feedback ----------
// Each question is matched to the lesson part that teaches it (a theory section, a worked-example step,
// the experiment or the code), so a wrong answer can point to exactly what to revisit.
const stopWords=new Set("the a an of to in is are and or for on with by at as be this that it its from what which how why when does do if your you we can will than then there their into one two each not no all any more most less only same use used using get gives give".split(" "));
const words=t=>(String(t).replace(/<[^>]+>/g," ").toLowerCase().match(/[a-z0-9\u00c0-\u024f\u0370-\u03ff]+/g)||[])
  .map(w=>w.length>4?w.replace(/(ing|ed|es|s)$/,""):w).filter(w=>w.length>1&&!stopWords.has(w));
const sectionCache=new Map();
function sections(l){
  if(sectionCache.has(l.id))return sectionCache.get(l.id);
  const out=[];
  if(l.theory){
    const parts=l.theory.split(/<h3[^>]*>/);
    if(parts[0].replace(/<[^>]+>/g,"").trim())out.push({id:"theory",label:"Theory",text:parts[0]});
    parts.slice(1).forEach((p,k)=>{const title=p.split("</h3>")[0].replace(/<[^>]+>/g,"").trim();out.push({id:"theory-"+(k+1),label:"Theory · "+title,text:p});});
  }
  l.example?.steps.forEach((st,k)=>out.push({id:"step-"+(k+1),label:"Worked example · step "+(k+1),text:(k?"":l.example.setup+" ")+st,step:true}));
  if(l.lab)out.push({id:"lab",label:"Experiment · "+l.lab.title.replace(/<[^>]+>/g,""),text:[l.lab.title,l.lab.intro,...(l.lab.try||[])].join(" ")});
  if(l.code)out.push({id:"code",label:"Code · "+(l.code.title||"In Python"),text:(l.code.title||"")+" "+(l.code.note||"")+" "+(l.code.src.match(/#.*/g)||[]).join(" ")});
  for(const sct of out)sct.words=new Set(words(sct.text));
  sectionCache.set(l.id,out);return out;
}
function locate(q,l){
  const secs=sections(l);if(!secs.length)return {id:"lesson",label:"the lesson"};
  if(q.see)return secs.find(x=>x.id===q.see)||secs[0];
  const df=w=>secs.filter(x=>x.words.has(w)).length,num=qtype(q)==="num";
  const qw=[...new Set(words(q.q+" "+(q.why||"")+" "+(qtype(q)==="mc"?q.o[q.a]:"")))];
  let best=secs[0],top=0;
  for(const sct of secs){
    let sc=qw.reduce((n,w)=>n+(sct.words.has(w)?Math.log(1+secs.length/df(w)):0),0);
    if(num&&sct.step)sc*=1.25;
    if(sc>top){top=sc;best=sct;}
  }
  return best;
}
const seeLink=(r,l)=>`<a class="see" href="#lesson/${l.id}" data-jump="${r.id}">${esc(r.label)}</a>`;
function question(q,i,l,resp,graded,reveal){
  const t=qtype(q),name="q"+i,ok=graded?grade(q,resp):null,ref=graded&&!ok?locate(q,l):null;
  let body;
  if(t==="num")body=`<label class="num">Your answer<span><input name="${name}" inputmode="decimal" autocomplete="off" required value="${esc(resp??"")}">${q.unit?`<em>${q.unit}</em>`:""}</span></label>`;
  else body=shuffled(q.o.length,seedOf(l.id+i)).map(j=>{
    const picked=t==="multi"?(resp||[]).map(Number).includes(j):resp!==undefined&&resp!==""&&Number(resp)===j;
    const right=t==="multi"?q.a.includes(j):q.a===j;
    return `<label class="option${reveal&&graded&&right?" right":""}${graded&&picked&&!right&&reveal?" wrong":""}"><input type="${t==="multi"?"checkbox":"radio"}" name="${name}" value="${j}" ${t==="mc"?"required":""} ${picked?"checked":""}><span>${q.o[j]}</span></label>`;
  }).join("");
  const answer=t==="num"?` Answer: <b>${q.n}${q.unit?" "+q.unit:""}</b>.`:"";
  const fb=ok===null?"":ok?`<p class="fb ok"><b>Correct.</b> ${q.why||""}</p>`:
    reveal?`<p class="fb no"><b>Not quite.</b>${answer} ${q.why||""} <span class="fb-see">Review: ${seeLink(ref,l)}</span></p>`:
    `<p class="fb no"><b>Not quite.</b> Hint: revisit ${seeLink(ref,l)}, then try again.${t==="num"?" Check the units and rounding asked for.":t==="multi"?" More than one option may be correct.":""}</p>`;
  return `<fieldset class="q${ok===null?"":ok?" is-ok":" is-no"}"><legend><span>${i+1}</span><div>${q.q}</div></legend>
  ${q.code?`<pre class="code small"><code>${highlight(q.code)}</code></pre>`:""}${t==="multi"?'<p class="hint">Select all that apply.</p>':""}${body}${fb}</fieldset>`;
}
function check(l){
  const qs=l.quiz||[];if(!qs.length)return "";
  const a=s.attempts[l.id],graded=!!a?.last,passed=!!s.done[l.id],reveal=passed||a?.misses>=2,need=passMark(qs);
  return `<form class="card quiz" data-quiz="${l.id}"><div class="quiz-head"><div><small>Knowledge check</small><h2>${esc(l.name)}</h2>
  <p>${qs.length} questions · pass with ${need} correct. Numeric answers accept decimals or fractions.</p></div>
  ${graded?`<div class="score ${a.lastScore>=need?"ok":""}"><b>${a.lastScore}/${qs.length}</b><span>${a.lastScore>=need?"Passed":"Last attempt"}</span></div>`:""}</div>
  ${graded?revision(l,a):""}
  ${qs.map((q,i)=>question(q,i,l,a?.last?.[i],graded,reveal)).join("")}
  <div class="quiz-foot"><button>${graded?"Submit again":"Submit answers"}</button>
  ${graded&&!passed&&!reveal?"<span>Explanations unlock after a pass or two attempts.</span>":""}
  ${a?.misses>=2&&!passed?go("community/"+l.id,"Ask for help"):""}</div></form>`;
}
// Group the missed questions of the last attempt by the lesson part that teaches them.
function missed(l,a){
  const plan=new Map();
  (l.quiz||[]).forEach((q,i)=>{if(grade(q,a?.last?.[i]))return;const r=locate(q,l);if(!plan.has(r.id))plan.set(r.id,{r,qs:[]});plan.get(r.id).qs.push(i+1);});
  return [...plan.values()];
}
function revision(l,a){
  const plan=missed(l,a);if(!plan.length)return "";
  return `<div class="revise"><b>Revision plan</b><p>Revisit these parts of the lesson, then submit again.</p><ul>${plan.map(({r,qs})=>
    `<li>${seeLink(r,l)}<span>Question${qs.length>1?"s":""} ${qs.join(", ")}</span></li>`).join("")}</ul></div>`;
}
// Let long displayed equations wrap at top-level relations (=, ≈, ⇒) instead of scrolling sideways.
function wrapEq(html){
  return html.replace(/<div class="eq">([\s\S]*?)<\/div>/g,(all,body)=>{
    const cut=body.search(/<small/),core=cut<0?body:body.slice(0,cut),tail=cut<0?"":body.slice(cut);
    const groups=[[""]];let depth=0,paren=0;
    for(const tk of core.split(/(<[^>]+>)/)){
      let g=groups.at(-1);
      if(tk.startsWith("<")){if(tk.startsWith("</"))depth--;else if(!/\/>$|^<br/i.test(tk))depth++;g[g.length-1]+=tk;continue;}
      let j=0;
      while(j<tk.length){
        const rest=tk.slice(j);
        if(depth===0&&paren<=0){
          const sep=rest.match(/^\s*(?:&nbsp;|\u00a0){2,}\s*/);
          if(sep){groups.push([""]);g=groups.at(-1);j+=sep[0].length;continue;}
          const rel=rest.match(/^(?: |&nbsp;|\u00a0)(?:=|≈|⇒|≤|≥)(?: |&nbsp;|\u00a0)/);
          if(rel&&g[g.length-1].trim()){g.push(rel[0]);j+=rel[0].length;continue;}
        }
        const ch=tk[j];if("([{".includes(ch))paren++;if(")]}".includes(ch))paren--;
        g[g.length-1]+=ch;j++;
      }
    }
    const inner=groups.filter(g=>g.join("").trim()).map(g=>`<span class="eqg">${g.filter(p=>p.trim()).map(p=>`<span class="eqp${p.replace(/<[^>]+>|&nbsp;/g," ").trim().length>34?" long":""}">${p}</span>`).join("")}</span>`).join("");
    return `<div class="eq">${inner}${tail}</div>`;
  });
}
// Minimal Python highlighting for lesson listings (input is escaped first).
function highlight(src){
  const kw=/\b(def|return|for|in|if|elif|else|import|from|as|while|None|True|False|lambda|and|or|not|is|with|class|try|except|raise|assert|yield|print|len|range|sum|min|max|sorted)\b/g;
  return src.split("\n").map(line=>{
    const i=line.search(/(^|\s)#/),codePart=i<0?line:line.slice(0,i),comment=i<0?"":line.slice(i);
    return esc(codePart).replace(kw,'<b class="k">$1</b>').replace(/\b(\d+\.?\d*)\b/g,'<i class="n">$1</i>')+(comment?`<i class="c">${esc(comment)}</i>`:"");
  }).join("\n");
}
// ---------- Lesson page ----------
const lessonArt={
  "start-1":{src:"bakery.png",alt:"Three fresh loaves in a blue bakery box"},
  "start-2":{src:"baseline.png",alt:"Desk calendar with two seasonal curves and a pencil"},
  "start-3":{src:"structural-break.png",alt:"A magnifying glass over a sudden jump in a bar chart"},
  "python-1":{src:"illustrations/python-1.png",alt:"A calculator with blue and orange keys"},
  "python-2":{src:"illustrations/python-2.png",alt:"A funnel letting one ball through from a mixed handful"},
  "python-3":{src:"illustrations/python-3.png",alt:"A small machine that takes in a cube and returns a ball"},
  "data-1":{src:"illustrations/data-1.png",alt:"A grid of tiles with one column highlighted in blue"},
  "data-2":{src:"illustrations/data-2.png",alt:"A jigsaw with its missing piece lifted above the gap"},
  "data-3":{src:"illustrations/data-3.png",alt:"A clear panel with points rising in a line and one outlier"},
  "vectors-1":{src:"illustrations/vectors-1.png",alt:"A set square with a pencil resting on its edge"},
  "vectors-2":{src:"illustrations/vectors-2.png",alt:"A compass with its needle pointing north-east"},
  "vectors-3":{src:"illustrations/vectors-3.png",alt:"A square grid and a sheared copy of it"}
};
function study(l){
  const m=unit(l.unit),i=m.lessons.indexOf(l),mi=catalog.indexOf(m);
  const parts=[["problem","Problem"],l.lab&&["lab","Explore"],l.theory&&["theory","Theory"],l.example&&["example","Worked example"],l.code&&["code","Code"],["practice","Practice"],l.quiz&&["quiz","Quiz"]].filter(Boolean);
  const ex=l.example,c=l.code,ask=l.lab?.ask||l.problem,done={lab:!!s.explored?.[l.id],quiz:!!s.done[l.id]};
  const exPreset=l.lab?.presets?.findIndex(p=>p[2]==="example")??-1;
  let h3=0;
  const headedTheory=l.theory?.replace(/<h3(?=[\s>])/g,()=>`<h3 id="theory-${++h3}"`);
  // Illustrated lessons use native wrapping to preserve the spacing between equation groups.
  const art=lessonArt[l.id];
  let theory=art ? headedTheory : headedTheory&&wrapEq(headedTheory);
  if(l.id==="start-2"){
    // Wrap the three baseline metrics as whole expressions on small screens.
    theory=theory.replace(/<div class="eq">([^<]+)<\/div>/g,(_,line)=>
      '<div class="eq">'+line.split(/(?:&nbsp;){2,}/).map(part=>
        `<span class="metric-expression">${part.trim()}</span>`).join(" ")+"</div>");
  }
  const toc=`<div class="toc" aria-label="Lesson sections">${parts.map(([h,t],n)=>`<button type="button" data-jump="${h}" class="${done[h]?"done":""}"><span>${done[h]?"✓":n+1}</span>${t}</button>`).join("")}</div>`;
  const goals=l.goals?`<h3>By the end of this lesson you can</h3><ul class="goals">${l.goals.map(g=>`<li>${g}</li>`).join("")}</ul>`:"";
  const opening=art ? `
    <section id="problem" class="illustrated-brief">
      <details class="brief-details">
        <summary>Lesson overview and goals</summary>
        <div class="brief-text"><div><small>Real-world problem</small><p class="summary">${l.body}</p></div>
          <div>${goals}</div>
        </div>
        <div class="lab-head"><small>Visual intuition · Hands-on experiment</small><p>${l.lab.intro}</p></div>
      </details>
    </section>` : `
  <section class="card lead" id="problem"><small>Real-world problem</small><p class="summary">${l.body}</p>
  ${goals}</section>`;
  // Blog-style page: dark title banner, then a sticky left column and a light reading column.
  const hero=`<header class="lesson-hero"><div class="lh-in"><div class="lh-text">
    <a class="lh-back" href="#courses">All courses</a>
    <span class="lh-eyebrow">Module ${pad2(mi+1)} · ${esc(m.title)}</span>
    <h1>${esc(l.name)}</h1>
    ${ask?`<p class="lh-lede">${ask}</p>`:""}
    <div class="lh-meta"><span>Lesson ${i+1} of ${m.lessons.length}</span><span>${l.minutes} min</span>${art&&l.lab?.title?`<span>${l.lab.title}</span>`:""}</div>
  </div>${art?`<img class="lh-art" src="${art.src}" width="1280" height="1280" fetchpriority="high" alt="${art.alt}">`:""}</div></header>`;
  const side=`<aside class="lesson-side" aria-label="Lesson navigation">
    <small>In this module</small>
    <ol class="ls-mod">${m.lessons.map((x,k)=>`<li><a href="#lesson/${x.id}"${x.id===l.id?' aria-current="page"':""} class="${complete(s,x)?"done":""}">${esc(x.name)}</a></li>`).join("")}<li><a href="#project/${m.id}">◇ ${esc(m.project)}</a></li></ol>
    <small>On this page</small>
    ${toc}
  </aside>`;
  return hero+side+opening+`
  ${LabKit.view(l,!!art)}
  <div class="grid lesson"><article>
  ${theory?`<section class="card reading" id="theory"><small>Theory and mathematics</small>${theory}</section>`:""}
  ${ex?`<section class="card example" id="example"><small>Worked example</small><h2>${ex.title}</h2>${ex.setup?`<p>${ex.setup}</p>`:""}
    <ol class="steps">${ex.steps.map((x,k)=>`<li id="step-${k+1}">${x}</li>`).join("")}</ol>${ex.result?`<div class="result"><b>Takeaway</b><p>${ex.result}</p></div>`:""}
    ${l.lab?`<p class="example-link"><button type="button" class="secondary" data-load="${exPreset}">${exPreset>=0?"Load this example into the experiment ↑":"Check it in the experiment ↑"}</button></p>`:""}</section>`:""}
  ${c?`<section class="card code-card" id="code"><div class="code-head"><div><small>Code it</small><h2>${c.title||"In Python"}</h2></div>${button("copy","Copy code")}</div>
    <pre class="code"><code>${highlight(c.src)}</code></pre>${c.note?`<p>${c.note}</p>`:""}${notebook(m)}</section>`:""}
  ${l.insight||l.pitfalls?`<section class="card insight">${l.insight?`<div class="callout"><small>Industry insight</small><p>${l.insight}</p></div>`:""}
    ${l.pitfalls?`<h3>Common mistakes</h3><ul class="pitfalls">${l.pitfalls.map(p=>`<li>${p}</li>`).join("")}</ul>`:""}</section>`:""}
  <section class="card" id="practice"><small>Practice</small><h2>Try it yourself</h2><p>${l.task}</p>${resources(m)}
  <label>Practice and notes<textarea id="note" maxlength="6000" placeholder="Write your reasoning, code or observations…">${esc(s.notes[l.id])}</textarea></label>
  ${button("note","Save notes")} ${button("bookmark",s.saved.includes(l.id)?"Remove bookmark":"Bookmark")}</section>
  <div id="quiz">${check(l)}</div>
  ${l.terms?`<section class="card terms"><small>Key terms</small><dl>${l.terms.map(([t,d])=>`<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl></section>`:""}
  <section class="card support"><small>Study support</small><div class="support-links">${go("mentor/"+l.id,"Study guide","row")}${go("community/"+l.id,"Ask a question","row")}${link("insights/","Glossary")}</div></section>
  ${seqNav(l.id,"bottom")}
  </article></div>`;
}
function project(m){
  const review=reviews.find(r=>r.owner===user?.id&&r.module===m.id);
  return head(`Module ${pad2(catalog.indexOf(m)+1)} · ${m.title} · Project`,m.project)+seqNav(m.id,"top")+`<div class="grid"><section class="card"><small>Project brief · 60 min</small><p>${m.brief}</p>${resources(m)}
  <h3>Submission checklist</h3><ul><li>Explain the problem and the method.</li><li>Include a reproducible example and result.</li><li>Describe a failure, its cause and a possible fix.</li></ul>
  ${m.rubric?`<h3>Assessment rubric</h3><div class="lab-scroll"><table class="rubric"><thead><tr><th>Criterion</th><th>What excellent work shows</th></tr></thead><tbody>${m.rubric.map(([k,v])=>`<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</tbody></table></div>`:""}
  <h3>Project checklist</h3><p>Save each 15-minute stage to update your plan.</p>${notebook(m)}
  ${["Plan your inputs and expected result","Build a first version","Test a failure case","Reflect and submit below"].map((stage,i)=>{
    const n=s.milestones[m.id]||0;
    return s.projects[m.id]||n>i?'<div class="row done">✓ '+stage+'</div>':i===n&&i<3?button("milestone","Complete · "+stage):'<div class="row">'+stage+'</div>';
  }).join("")}
  <form id="project"><label>Your report or project link<textarea maxlength="10000" name="work" required minlength="20">${esc(s.drafts[m.id]??review?.work??s.projects[m.id]?.work)}</textarea></label>
  ${review?.status==="Approved"?"<strong>Approved · Submission locked</strong>":button("draft","Save draft")+" <button>"+(user?"Submit for review":"Finish locally")+"</button>"}</form>
  <p>${user?"An instructor can read submitted work.":"Guest projects stay in this browser. Instructor review requires a connected account."} Use fictional data only.</p>
  </section>${seqNav(m.id,"bottom")}
  <aside><section class="card"><small>Preparation</small>${m.lessons.map(activity).join("")}</section>
  <section class="card"><small>Project status</small><h3>${esc(review?.status||(s.projects[m.id]?"Recorded":"In progress"))}</h3><p>${esc(review?.feedback)}</p></section></aside></div>`;
}
function account(){
  return head("Preferences","My account")+`<section class="card"><h2>${user?esc(user.email):"Guest workspace"}</h2>
  ${user?`<p>Your progress is saved to your account. Guest work stays separate on this device.</p>
  ${localStorage.getItem(key)?button("claim","Copy guest progress to my plan"):""}${button("logout","Sign out")}`:
  `<p>All courses are open without an account. Your quiz results, notes and projects are stored in this browser. Clearing site data removes it. Export your work before switching devices.</p>
  ${db?`<p>Sign in to sync across devices. Your cloud profile starts separately.</p>${button("google","Continue with Google")}
  <form id="login"><label>Email<input name="email" type="email" required></label><button>Email me a sign-in link</button></form>`:"<p>Cloud sign-in is unavailable on this copy. You can use all self-study activities as a guest.</p>"}`}
  </section><section class="card"><h2>Your data</h2>${button("theme","Switch reading theme")} ${button("export","Download my work")} ${!user?button("reset","Clear guest work"):""}
  <p>${link("privacy/","Privacy and deletion requests")}</p></section>`;
}
function support(id){
  const l=lesson(id)||lesson(recommendation(s)?.id)||route(s)[0].lessons[0];
  return head("Study guide",l.name)+`<section class="card"><h2>Review the idea</h2><p>${l.body}</p>
  ${l.goals?`<h3>Goals</h3><ul class="goals">${l.goals.map(g=>`<li>${g}</li>`).join("")}</ul>`:""}
  ${l.example?.result?`<h3>Key takeaway</h3><p>${l.example.result}</p>`:""}
  ${l.terms?`<h3>Key terms</h3><dl class="terms">${l.terms.map(([t,d])=>`<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl>`:""}
  <h3>Practise</h3><p>${l.task}</p>${resources(unit(l.unit))}${go("lesson/"+l.id,"Return to check →")}
  ${cfg.mentor&&user?`<form id="mentor" data-id="${l.id}"><label>Ask the AI tutor<textarea name="question" required maxlength="800"></textarea></label>
  <p>Your question and this lesson will be sent to ${esc(cfg.provider||"the AI provider")}. Avoid personal details. Verify the answer.</p><button>Ask tutor</button></form><p id="reply"></p>`:
  `<p>This guide uses the course text. ${go("community/"+l.id,"Ask an instructor")}</p>`}</section>`;
}
function community(id){
  const l=lesson(id);
  return head("Discussion","Community")+`<section class="card"><h2>${esc(l?.name||"Ask a question")}</h2>
  <p>Describe what you tried and what surprised you. Leave out personal information.</p>
  ${user?`<form id="post"><label>Post type<select name="kind"><option>Question</option><option>Project showcase</option>${teacher?"<option>Announcement</option>":""}</select></label>
  <textarea aria-label="Message" name="message" required maxlength="1200"></textarea>
  <label><input type="checkbox" required>Share with signed-in learners after review</label><button>Send for moderation</button></form>`:go("account","Discussion access")}
  <p><a href="mailto:academy@neuralanvilai.com?subject=${encodeURIComponent(l?.name||"Academy question")}">Email the instructor ↗</a></p></section>`+
  forum.map(f=>`<section class="card"><small>${esc(f.kind)} · ${esc(f.topic)} · ${f.visible?"Published":"Pending"}</small>
  <p>${esc(f.body)}</p><strong>${esc(f.reply)}</strong>
  ${teacher?button("publish:"+f.id,"Reply and publish"):""}${teacher||f.owner===user?.id?button("remove:"+f.id,"Remove"):""}</section>`).join("");
}
function instructor(){
  return head("Instructor","Review desk")+`<section class="card"><h2>Learning activity</h2><p>${stats.length} student${stats.length===1?"":"s"} · ${reviews.length} submission${reviews.length===1?"":"s"}</p>
  ${stats.map(x=>`<p>${esc(x.learner)} · ${esc(x.goal)} · ${x.completed} checks · ${x.missed} to review</p>`).join("")}
  ${go("community","Moderate discussions and announcements →")}</section>`+
  reviews.map(r=>`<section class="card"><small>${esc(r.owner.slice(0,8))} · ${esc(r.status)}</small>
  <h3>${esc(unit(r.module)?.project)}</h3><p>${esc(r.work)}</p><p>${esc(r.feedback)}</p>
  ${button("approve:"+r.id,"Approve")} ${button("revise:"+r.id,"Request revision")}</section>`).join("");
}
function certificates(){
  return head("Instructor reviewed","Certificates")+`<p>Complete all 16 projects and receive instructor approval for the full engineering program. Practice scores alone do not qualify.</p>`+
  awards.filter(a=>a.owner===user?.id).map(a=>`<section class="card"><small>Neural Anvil Academy</small><h2>AI engineering</h2><p>All 16 projects approved · ${esc(a.issued.slice(0,10))}</p><p>Record ${esc(a.id)}</p>${button("print","Print certificate")}</section>`).join("")+
  (user?"":go("account","About formal reviews"));
}
function render(){
  const [page,id]=location.hash.slice(1).split("/");
  const menu=[["Learn","courses","All courses"],["","extended","Weekly guide"],["","checks","Quizzes"],["","projects","Projects"],["Tools","library","Notes & saved"],["","mentor","Study guide"],["","community","Community"],["","certificates","Certificates"],["Settings","account","Account"]];
  if(teacher)menu.push(["","instructor","Instructor"]);
  // Old personal-plan links (dashboard, setup, roadmap, catalog, schedule, placement) now open the course list.
  const view=!page||["dashboard","setup","roadmap","catalog","schedule","placement"].includes(page)?"courses":page;
  document.querySelector("#home").href=publicLink("");
  document.querySelectorAll("[data-site]").forEach(a=>a.href=publicLink(a.dataset.site));
  document.querySelector("#site-home").href=publicLink("");
  document.querySelector("#lab-home").href=publicLink("lab/");
  document.querySelector("#academy-home").href=publicLink("education/");
  document.querySelector("#institute-home").href=publicLink("institute/");
  document.body.dataset.view=view;
  document.body.classList.remove("new-user");
  document.querySelector("#account").innerHTML=`<button type="button" data-action="theme" aria-label="Switch theme">${icon("theme")}</button><span>${user?"Signed in":"Progress saved in this browser"}</span>${go("account",user?"Account":db?"Sign in":"Your data")}`;
  nav.innerHTML='<button class="menu-toggle" type="button" aria-expanded="false">Learning menu ▾</button>'+menu.map(([group,path,name])=>(group?`<small>${group}</small>`:"")+`<a href="#${path}" ${view===path?'aria-current="page"':""}>${icon(path)}${name}</a>`).join("");
  const pages={
    courses,account,extended,
    lesson:()=>lesson(id)?study(lesson(id)):courses(),project:()=>unit(id)?project(unit(id)):courses(),
    projects:()=>head("Portfolio","Projects")+route(s).map(m=>`<section class="card"><small>${s.projects[m.id]?"Recorded":s.drafts[m.id]?"Draft":"Project"}</small><h2>${go("project/"+m.id,m.project)}</h2><p>${m.brief}</p></section>`).join(""),
    library:()=>head("Private collection","Notes & bookmarks")+`<section class="card">${lessons.filter(l=>s.saved.includes(l.id)||s.notes[l.id]).map(l=>activity(l)+`<p style="white-space:pre-wrap">${esc(s.notes[l.id])}</p>`).join("")||"Save notes or bookmark a lesson to see it here."}</section>`,
    checks:()=>head("Practice","Quizzes")+route(s).map(m=>`<section class="card"><h3>${m.title}</h3>${m.lessons.map(l=>activity(l)+(s.attempts[l.id]?`<small>Best ${s.attempts[l.id].best??s.attempts[l.id].correct}/${l.quiz?.length||1} · ${s.attempts[l.id].count} attempt${s.attempts[l.id].count===1?"":"s"}</small>`:"")).join("")}</section>`).join(""),
    mentor:()=>support(id),community:()=>community(id),instructor:teacher?instructor:account,certificates
  };
  main.innerHTML=(Object.hasOwn(pages,view)?pages[view]:courses)();
  document.title=main.querySelector("h1").textContent+" · Neural Anvil";
  Orbit.mount(main.querySelector(".orbit"));LabKit.run(main,lesson);main.focus({preventScroll:true});window.scrollTo(0,0);
}

async function refresh(){
  if(!user)return;
  reviews=result(await db.from("academy_projects").select("*").order("updated",{ascending:false}));
  for(const row of reviews.filter(r=>r.owner===user.id)){
    s.projects[row.module]={work:row.work,date:row.updated.slice(0,10)};
  }
  forum=result(await db.from("academy_posts").select("*").order("created",{ascending:false}));
  awards=result(await db.from("academy_awards").select("*"));
  if(teacher)stats=result(await db.rpc("academy_stats"));
}
async function init(){
  document.documentElement.classList.toggle("dark",localStorage.getItem("academy-theme")!=="light");
  if(cfg.url&&cfg.publishableKey){
    const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    db=createClient(cfg.url,cfg.publishableKey,{auth:{flowType:"pkce"}});
    user=result(await db.auth.getSession()).session?.user;
    if(user){
      const plan=result(await db.from("academy_plans").select("payload,revision").maybeSingle());
      s={...fresh(),...plan?.payload};version=plan?.revision||0;
      teacher=result(await db.rpc("academy_teacher"));
      await refresh();
      db.auth.onAuthStateChange((event,session)=>{if(!session||session.user.id!==user.id){main.replaceChildren();location.reload();}});
    }
  }
  if(!user){
    s=guest();
    db?.auth.onAuthStateChange((_event,session)=>{if(session?.user)location.reload();});
  }
  ready=true;
  render();
}
const routeId=()=>location.hash.split("/")[1];
async function submit(form){
  const data=new FormData(form),id=routeId();
  const get=k=>String(data.get(k)||"").trim();
  if(form.dataset.quiz){
    const l=lesson(form.dataset.quiz),qs=l.quiz;
    const resp=qs.map((q,i)=>qtype(q)==="multi"?data.getAll("q"+i).map(String):String(data.get("q"+i)??""));
    const score=qs.filter((q,i)=>grade(q,resp[i])).length,ok=score>=passMark(qs);
    const note=document.querySelector("#note")?.value;
    await change(()=>{
      const a=s.attempts[l.id]??={count:0,correct:0,misses:0};
      a.count++;a.misses=ok?0:a.misses+1;
      a.asked=(a.asked||0)+qs.length;a.right=(a.right||0)+score;
      a.last=resp;a.lastScore=score;a.best=Math.max(a.best||0,score);
      if(note!==undefined)s.notes[l.id]=note;
      if(ok){
        a.correct++;
        if(!s.done[l.id])credit(s,l.minutes);
        s.done[l.id]=dateKey(new Date());s.resume="";
      }else s.resume=l.id;
    });
    render();
    main.querySelector('[data-quiz="'+l.id+'"]').scrollIntoView({block:"start"});
    notice(ok?`${score}/${qs.length} · Passed · Progress saved`:`${score}/${qs.length} · You need ${passMark(qs)} to pass. Review the marked questions.`);
  }else if(form.id==="project"){
    if(get("work").length<20)return notice("Describe your result in at least 20 characters.");
    if(!unit(id).lessons.every(l=>s.done[l.id]))return notice("Complete the three preparation checks first.");
    const work=get("work");
    if(user)result(await db.rpc("hand_in",{module_id:id,report:work}));
    await change(()=>{if(!s.projects[id])credit(s,60-15*(s.milestones[id]||0));s.projects[id]={work,date:dateKey(new Date())};delete s.drafts[id];},"Project recorded");
    await refresh();render();
  }else if(form.id==="login"){
    result(await db.auth.signInWithOtp({email:get("email"),options:{emailRedirectTo:location.origin+location.pathname}}));
    notice("Check your email. Open the link in this browser.");
  }else if(form.id==="post"){
    result(await db.from("academy_posts").insert({kind:get("kind"),body:get("message"),topic:lesson(id)?.name||"General"}));
    await refresh();render();
  }else if(form.id==="mentor"){
    const reply=document.querySelector("#reply");reply.textContent="Looking up your lesson…";
    try{reply.textContent=result(await db.functions.invoke("academy-mentor",{body:{question:get("question"),lesson:form.dataset.id}})).answer;}
    catch(e){reply.textContent="Tutor unavailable. Use the study guide above or ask an instructor.";throw e;}
  }
}
async function action(name){
  const id=routeId(),[type,record]=name.split(":");
  if(type==="claim"&&user){
    if(!confirm("Only continue if this device’s guest work belongs to you. Copy missing checks, notes, bookmarks and project drafts? Existing account entries will be kept."))return;
    const g=guest();
    await change(()=>{
      for(const k of ["notes","done","attempts","drafts","explored"])s[k]={...g[k],...s[k]};
      for(const [module,p] of Object.entries(g.projects))if(!s.projects[module])s.drafts[module]??=p.work;
      s.saved=[...new Set([...s.saved,...g.saved])];
    },"Guest work copied. Submit drafts separately for review.");
    navigate("courses");return;
  }else if(type==="theme"){
    localStorage.setItem("academy-theme",document.documentElement.classList.toggle("dark")?"dark":"light");return;
  }else if(type==="bookmark"){
    await change(()=>{s.saved=s.saved.includes(id)?s.saved.filter(v=>v!==id):[...s.saved,id];s.notes[id]=document.querySelector("#note").value;},"Bookmarks updated");
  }else if(type==="note"){
    return change(()=>{s.notes[id]=document.querySelector("#note").value;s.resume=id;},"Notes saved");
  }else if(type==="milestone"){
    await change(()=>{
      s.drafts[id]=document.querySelector("[name=work]").value;
      s.milestones[id]=(s.milestones[id]||0)+1;
      credit(s,15);
    },"Stage and draft saved");
  }else if(type==="draft"){
    return change(()=>{s.drafts[id]=document.querySelector("[name=work]").value;},"Draft saved");
  }else if(type==="reset"){
    if(!user&&confirm("Delete the progress, notes and drafts saved in this browser?")){localStorage.removeItem(key);s=fresh();navigate("courses");}return;
  }else if(type==="export"){
    const a=document.createElement("a");a.download="neural-anvil.json";
    a.href=URL.createObjectURL(new Blob([JSON.stringify({plan:s,reviews:reviews.filter(r=>r.owner===user?.id),awards:awards.filter(r=>r.owner===user?.id)},null,2)],{type:"application/json"}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;
  }else if(type==="copy"){
    await navigator.clipboard.writeText(lesson(id).code.src);return notice("Code copied");
  }else if(type==="print")return window.print();
  else if(type==="google")return result(await db.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}}));
  else if(type==="logout"){result(await db.auth.signOut());location.reload();return;}
  else if(type==="remove"){
    if(!confirm("Remove this post?"))return;
    result(await db.from("academy_posts").delete().eq("id",record));
  }else if(type==="publish"){
    const reply=prompt("Instructor response (optional)");if(reply===null)return;
    result(await db.rpc("publish_post",{post_id:record,response:reply}));
  }else if(["approve","revise"].includes(type)){
    const feedback=prompt("Give specific feedback on evidence, method and failure analysis.");if(!feedback?.trim())return;
    result(await db.rpc("review_project",{submission:record,accepted:type==="approve",comments:feedback}));
  }
  await refresh();render();
}
document.addEventListener("click",e=>{
  if(e.target.matches(".menu-toggle")){
    e.target.setAttribute("aria-expanded",String(e.target.getAttribute("aria-expanded")!=="true"));return;
  }
  const load=e.target.closest("[data-load]");
  if(load){const n=Number(load.dataset.load);if(n>=0)LabKit.apply(main,n);focusPart("lab");return;}
  const jump=e.target.closest("[data-jump]");
  if(jump&&document.getElementById(jump.dataset.jump)){e.preventDefault();focusPart(jump.dataset.jump);return;}
  const b=e.target.closest("[data-action]");if(b)run(()=>action(b.dataset.action));
});
document.addEventListener("submit",e=>{e.preventDefault();run(()=>submit(e.target));});
// Scroll to a lesson part and briefly highlight it.
function focusPart(id){
  const el=document.getElementById(id);if(!el)return;
  const smooth=!matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({behavior:smooth?"smooth":"auto",block:id.startsWith("step-")?"center":"start"});
  el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");
}
// Record that the learner has used a lesson's experiment (shown in the lesson contents and on the course page).
function explore(id){
  if(!ready||s.explored?.[id])return;
  s.explored={...s.explored,[id]:dateKey(new Date())};
  main.querySelector('.toc [data-jump="lab"]')?.classList.add("done");
  const n=main.querySelector('.toc [data-jump="lab"] span');if(n)n.textContent="✓";
  if(busy)return;busy=true;save().catch(console.error).finally(()=>busy=false);
}
document.addEventListener("input",e=>{const lab=e.target.closest("[data-lab]");if(lab){LabKit.run(main,lesson);explore(lab.dataset.lab);}});
window.addEventListener("storage",e=>{
  if(!user&&e.key===key&&ready){
    s=guest();
    if(!document.querySelector("textarea:focus"))render();
    else notice("Another tab changed your plan. Save your draft before leaving.");
  }
});
window.addEventListener("hashchange",()=>{
  if(!ready)return;
  render();
  if(location.hash.startsWith("#lesson/")&&lesson(routeId())&&!s.done[routeId()]&&s.resume!==routeId()){
    const id=routeId();run(()=>change(()=>{s.resume=id;}));
  }
});
init().catch(e=>{console.error(e);main.innerHTML='<p>Could not load your workspace. Check your connection and browser storage.</p><a href="">Retry</a>';});
