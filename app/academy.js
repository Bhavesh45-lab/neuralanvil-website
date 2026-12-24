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
function onboarding(){
  const p=s.profile?{...s.profile}:{name:"",goal:"AI engineering",days:[1,2,3,4,5],minutes:30,level:"Beginner"};
  const wanted=new URLSearchParams(location.search).get("path");
  if(Object.hasOwn(paths,wanted))p.goal=wanted;
  const options=(arr,sel)=>arr.map(v=>`<option ${v===sel?"selected":""}>${esc(v)}</option>`).join("");
  return head("Academy / Courses",s.profile?"Adjust your plan":"My Learning")+`
  <div class="grid"><form id="setup" class="card">
  <label>First name or nickname<input name="name" maxlength="40" placeholder="Learner" value="${esc(p.name)}"></label>
  <label>Learning path<select name="goal">${options(Object.keys(paths),p.goal)}</select></label>
  <label>Experience<select name="level">${options(["Beginner","Some Python","Experienced"],p.level)}</select></label>
  <fieldset><legend>Study days</legend><div class="days">${days.map((d,i)=>`<label><input type="checkbox" name="day" value="${i}" ${p.days.includes(i)?"checked":""}>${d}</label>`).join("")}</div></fieldset>
  <label>Minutes per study day<select name="minutes">${options([15,30,45,60,90,120],p.minutes)}</select></label>
  <label>Target date (optional)<input type="date" name="date" value="${esc(p.date)}"></label>
  <button>${s.profile?"Update my plan":"Create my plan"} →</button></form>
  <aside><section class="feature">${artwork}<small>Your path</small><h2 id="preview"></h2><p id="pathlist"></p></section>
  <section class="card"><h3>Learn at your pace</h3><p>Each short lesson includes a check. Every module ends with a project. Miss a day? Remaining work moves to your next study day.</p>
  ${user?"Your plan syncs with your account.":"Guest progress stays in this browser. "+go("account","Account options")}</section></aside></div>`;
}
function preview(){
  const form=document.querySelector("#setup");if(!form)return;
  const ids=paths[form.goal.value].split(" ");
  document.querySelector("#preview").textContent=ids.length*3+" lessons · "+ids.length+" projects";
  document.querySelector("#pathlist").textContent=ids.map(id=>unit(id).title).join("  →  ");
}
function activity(b){
  const done=complete(s,b);
  return go(target(b),(done?"✓  ":b.project?"◇  ":"→  ")+b.name+"  ·  "+(done?"Completed":b.minutes+" min"),"row"+(done?" done":""));
}
function agenda(limit){
  const rows=schedule(s);
  if(!rows.length)return "<p>All blocks complete. Review your portfolio.</p>";
  const end=rows.at(-1).date;
  return `<p>Estimated finish · ${dateLabel(end)}${s.profile.date&&s.profile.date<end?" · Beyond your target. Add a study day or increase session length.":""}</p>`+
  rows.slice(0,limit).map(r=>`<div class="day"><strong>${r.date===dateKey(new Date())?"Today":dateLabel(r.date)}</strong>
  <div>${r.items.map(b=>go(target(b),b.name+(b.stage?" · "+b.stage:"")+" · "+b.minutes+" min","row")).join("")}</div></div>`).join("");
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
  setup:"M3 7h7m4 0h7M3 17h3m4 0h11 M14 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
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
function upcoming(rows){
  return rows.slice(0,4).map(({date,items})=>{
    const d=new Date(date+"T12:00");
    const day=date===dateKey(new Date())?"Today":d.toLocaleDateString("en",{weekday:"short"});
    return `<div class="session"><time datetime="${date}"><b>${day}</b>${d.toLocaleDateString("en",{month:"short",day:"numeric"})}</time>
    <div>${items.map(item=>`<a href="#${target(item)}">${icon(item.project?"projects":"lesson")}
    <span>${esc(item.name)}${item.stage?" · "+item.stage:""}</span><em>${item.minutes} min</em>${icon("arrow")}</a>`).join("")}</div></div>`;
  }).join("");
}
function dashboard(){
  const list=blocks(s),finished=list.filter(b=>complete(s,b)),n=finished.length,pct=Math.round(n/list.length*100);
  const b=recommendation(s),m=b&&unit(b.unit),rows=schedule(s);
  const checks=list.map(i=>s.attempts[i.id]).filter(Boolean),tries=checks.reduce((n,a)=>n+a.count,0);
  const correct=checks.reduce((n,a)=>n+a.correct,0);
  const title=s.profile.name?(n?"Welcome back, ":"Welcome, ")+s.profile.name:"My Learning";
  const projects=finished.filter(x=>x.project).length;
  const moduleNo=b?String(route(s).indexOf(m)+1).padStart(2,"0"):"";
  return `<div class="dash-title"><div><small>${esc(s.profile.goal)}</small><h1>${esc(title)}</h1></div>
    <span>${icon("schedule")}${new Date().toLocaleDateString("en",{weekday:"long",day:"numeric",month:"short"})}</span></div>
  <div class="overview">
    <section class="spotlight">${artwork}<div>
    <small>${b?"Module "+moduleNo+"　/　"+m.title:"Path complete"}</small>
    <h2>${b?b.name:"You finished your study plan"}</h2>
    <p>${b?esc(b.why):"Revisit your projects and choose a new path."}</p>
    <div class="launch">${b?go(target(b),s.resume===b.id?"Resume →":b.project?"Start project →":"Study now →","primary"):go("projects","My portfolio","primary")}
    ${b?`<span>${icon("clock")}${b.minutes-(b.project?(s.milestones[b.id]||0)*15:0)} min</span>`:""}</div></div></section>
    <section class="panel progress-card"><div class="section-title"><h2>Path progress</h2>${go("roadmap","Roadmap →")}</div>
    <div class="progress-data"><div class="ring" style="--progress:${pct}%"><b>${pct}%</b></div><div>
    <p><b>${n-projects}</b> / ${list.length-route(s).length} lessons</p><p><b>${projects}</b> / ${route(s).length} projects</p></div></div>
    <a href="#checks" class="accuracy">${icon("checks")}<span>Quiz accuracy</span><b>${tries?Math.round(correct/tries*100)+"%":"No attempts"}</b></a></section>
    <section class="panel sessions"><div class="section-title"><h2>Upcoming sessions</h2>${go("schedule","Full plan →")}</div>
    ${rows.length?upcoming(rows):"<p>All activities complete.</p>"}</section>
    <aside>${b?`<section class="panel project-card"><div class="section-title"><small>${icon("projects")} Next project</small></div><h2>${m.project}</h2><p>${m.brief}</p>${go("project/"+m.id,"View project →")}</section>`:""}
    <a href="${publicLink("lab/")}" class="panel quick">${icon("lab")} Explore the Lab ${icon("arrow")}</a>
    ${s.profile.level!=="Beginner"?go("placement","Try placement checks →","panel quick"):""}</aside>
  </div>`;
}
function roadmap(){
  const next=recommendation(s);
  return head("Curriculum","Your roadmap")+`<p>Follow the recommended order or open any block to practise. ${go("setup","Change path")}</p>`+
  route(s).map((m,i)=>{
    const items=blocks(s).filter(b=>b.unit===m.id),n=items.filter(b=>complete(s,b)).length;
    return `<details class="card" ${next?.unit===m.id?"open":""}><summary>${String(i+1).padStart(2,"0")}　${m.title} · ${n}/4 ${next?.unit===m.id?" · Up next":""}</summary>
    <p>${m.brief}</p>${items.map(activity).join("")}</details>`;
  }).join("");
}
function notebook(m){
  return `<a class="row" download href="practice/${m.id}.ipynb">Download Python notebook ↓</a>`;
}
function extended(){
  let week=0;
  return head("Extended practice","45-week engineering guide")+
    '<p>This optional guide covers all 16 modules. Use the separate daily planner for your chosen path. Open each notebook in Jupyter with Python 3, run the example and try the challenge. No extra Python packages are needed.</p>'+
    catalog.map(m=>`<section class="card"><h2>${m.title}</h2>
    ${weeklyGuide[m.id].map(w=>`<p><strong>Week ${++week}</strong> · ${w}</p>`).join("")}
    ${notebook(m)}${go("lesson/"+m.lessons[0].id,"Begin module","row")}${go("project/"+m.id,"Project · "+m.project,"row")}</section>`).join("");
}
function resources(m){
  return `<p>${m.resource?link(m.resource,m.resource.startsWith("lab")?"Open Lab":m.resource.startsWith("education")?"Watch video":"Read full lesson"):""}
  ${m.id==="vectors"?link("learn/vectors-and-similarity/","Read full lesson"):""}
  ${m.id==="rag"?link("education/videos/?v=F3EwERJoHbQ","RAG video"):""}</p>`;
}
function visual(){
  return `<figure><svg viewBox="0 0 300 150" aria-label="Two unit vectors"><g stroke="#a5b7ce" stroke-dasharray="3 4"><path d="M15 130H285M150 0V150"/></g>
  <path stroke="#79869f" stroke-width="5" d="M150 130h115"/><g id="arrow" stroke="#1686ff" stroke-width="5"><path d="M150 130h115m-11 -8 11 8-11 8"/></g></svg>
  <label>Angle <input type="range" id="angle" min="0" max="180" value="60"><output></output></label></figure>`;
}
function angle(){
  const a=document.querySelector("#angle");if(!a)return;
  document.querySelector("#arrow").setAttribute("transform","rotate(-"+a.value+" 150 130)");
  document.querySelector("output").textContent=a.value+"° · cosine "+Math.cos(a.value*Math.PI/180).toFixed(3);
}
function check(l){
  const a=s.attempts[l.id];
  const opts=[...l.options];
  for(let i=2;i>0;i--){let j=Math.floor(Math.random()*(i+1));[opts[i],opts[j]]=[opts[j],opts[i]];}
  return `<form class="card" data-quiz="${l.id}"><small>Knowledge check</small><h3>${l.question}</h3>
  ${opts.map(o=>`<label class="option"><input type="radio" name="answer" required value="${esc(o)}">${esc(o)}</label>`).join("")}
  <button>Check answer</button>
  ${a?`<p role="status">${a.misses?"Try again. "+l.body:"Correct. "+l.body}</p>`:""}
  ${a?.misses>=2?go("community/"+l.id,"Ask for help"):""}</form>`;
}
function study(l){
  const m=unit(l.unit),next=recommendation(s);
  return head(m.title+" · 15 min",l.name)+(!s.profile?go("setup","Create a personalized plan →"):"")+`<div class="grid"><article>
  <section class="card reading"><p>${l.body}</p>${l.id==="vectors-2"?visual():""}<h3>Try it</h3><p>${l.task}</p>${resources(m)}
  <label>Practice and notes<textarea id="note" maxlength="6000" placeholder="Write your reasoning, code or observations…">${esc(s.notes[l.id])}</textarea></label>
  ${button("note","Save notes")} ${button("bookmark",s.saved.includes(l.id)?"Remove bookmark":"Bookmark")}</section>
  ${check(l)}
  ${s.done[l.id]?go(next?target(next):"projects",next?"Next · "+next.name+" →":"View projects","primary"):""}
  </article><aside><section class="card"><small>In this module</small>${m.lessons.map(activity).join("")}${go("project/"+m.id,"◇ "+m.project,"row")}</section>
  <section class="card"><h3>Study support</h3>${go("mentor/"+l.id,"Study guide","row")}${go("community/"+l.id,"Ask a question","row")}${link("insights/","Glossary")}</section></aside></div>`;
}
function project(m){
  const review=reviews.find(r=>r.owner===user?.id&&r.module===m.id);
  return head(m.title,m.project)+`<div class="grid"><section class="card"><small>Project brief · 60 min</small><p>${m.brief}</p>${resources(m)}
  <h3>Submission checklist</h3><ul><li>Explain the problem and the method.</li><li>Include a reproducible example and result.</li><li>Describe a failure, its cause and a possible fix.</li></ul>
  <h3>Project checklist</h3><p>Save each 15-minute stage to update your plan.</p>${notebook(m)}
  ${["Plan your inputs and expected result","Build a first version","Test a failure case","Reflect and submit below"].map((stage,i)=>{
    const n=s.milestones[m.id]||0;
    return s.projects[m.id]||n>i?'<div class="row done">✓ '+stage+'</div>':i===n&&i<3?button("milestone","Complete · "+stage):'<div class="row">'+stage+'</div>';
  }).join("")}
  <form id="project"><label>Your report or project link<textarea maxlength="10000" name="work" required minlength="20">${esc(s.drafts[m.id]??review?.work??s.projects[m.id]?.work)}</textarea></label>
  ${review?.status==="Approved"?"<strong>Approved · Submission locked</strong>":button("draft","Save draft")+" <button>"+(user?"Submit for review":"Finish locally")+"</button>"}</form>
  <p>${user?"An instructor can read submitted work.":"Guest projects stay in this browser. Instructor review requires a connected account."} Use fictional data only.</p>
  ${s.projects[m.id]?go("dashboard","Continue learning →","primary"):""}</section>
  <aside><section class="card"><small>Preparation</small>${m.lessons.map(activity).join("")}</section>
  <section class="card"><small>Project status</small><h3>${esc(review?.status||(s.projects[m.id]?"Recorded":"In progress"))}</h3><p>${esc(review?.feedback)}</p></section></aside></div>`;
}
function account(){
  return head("Preferences","My account")+`<section class="card"><h2>${user?esc(user.email):"Guest workspace"}</h2>
  ${user?`<p>Your study plan is saved to your account. Guest work stays separate on this device.</p>
  ${localStorage.getItem(key)?button("claim","Copy guest progress to my plan"):""}${button("logout","Sign out")}`:
  `<p>Guest activity is stored in this browser. Clearing site data removes it. Export your work before switching devices.</p>
  ${db?`<p>Sign in to sync across devices. Your cloud profile starts separately.</p>${button("google","Continue with Google")}
  <form id="login"><label>Email<input name="email" type="email" required></label><button>Email me a sign-in link</button></form>`:"<p>Cloud sign-in is unavailable on this copy. You can use all self-study activities as a guest.</p>"}`}
  </section><section class="card"><h2>Your data</h2>${button("theme","Switch reading theme")} ${button("export","Download my work")} ${!user?button("reset","Clear guest work"):""}
  <p>${link("privacy/","Privacy and deletion requests")}</p></section>`;
}
function support(id){
  const l=lesson(id)||lesson(recommendation(s)?.id)||route(s)[0].lessons[0];
  return head("Study guide",l.name)+`<section class="card"><h2>Review the idea</h2><p>${l.body}</p>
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
  const menu=[["Courses","dashboard","My Learning"],["","catalog","Course catalog"],["","roadmap","Roadmap"],["","schedule","Study plan"],["","extended","Weekly guide"],["","checks","Assessments"],["","projects","Projects"],["Tools","library","Notes & saved"],["","mentor","Study guide"],["","community","Community"],["","certificates","Certificates"],["Settings","setup","Edit plan"],["","account","Account"]];
  if(teacher)menu.push(["","instructor","Instructor"]);
  const view=(!s.profile&&!["account","community","instructor","lesson","catalog","extended","project"].includes(page))?"setup":page||"dashboard";
  document.querySelector("#home").href=publicLink("");
  document.querySelectorAll("[data-site]").forEach(a=>a.href=publicLink(a.dataset.site));
  document.querySelector("#site-home").href=publicLink("");
  document.querySelector("#lab-home").href=publicLink("lab/");
  document.querySelector("#academy-home").href=publicLink("education/");
  document.querySelector("#institute-home").href=publicLink("institute/");
  document.body.dataset.view=view;
  document.body.classList.toggle("new-user",!s.profile&&!teacher);
  document.querySelector("#account").innerHTML=`<button type="button" data-action="theme" aria-label="Switch theme">${icon("theme")}</button><span>${user?"Signed in":"Guest"}</span>${go("account",user?"Account":db?"Sign in":"Local profile")}`;
  nav.innerHTML='<button class="menu-toggle" type="button" aria-expanded="false">Learning menu ▾</button>'+menu.map(([group,path,name])=>(group?`<small>${group}</small>`:"")+`<a href="#${path}" ${view===path?'aria-current="page"':""}>${icon(path)}${name}</a>`).join("");
  if(!s.profile&&!teacher)nav.innerHTML=go("setup","My Learning")+go("catalog","Course catalog")+go("lesson/start-1","Try a lesson");
  const pages={
    setup:onboarding,dashboard,roadmap,account,extended,
    catalog:()=>head("Academy / Courses","Course catalog")+`<p>Explore 16 modules. ${go("extended","45-week guide")} · ${link("learn/","Long-form lessons")}</p>`+catalog.map(m=>`<details class="card"><summary>${m.title}</summary><p>${m.brief}</p>${m.lessons.map(activity).join("")}${notebook(m)}</details>`).join(""),
    schedule:()=>head("Automatically rescheduled","Study plan")+go("setup","Change availability")+" · "+go("extended","45-week engineering guide")+`<section class="card">${agenda()}</section>`,
    lesson:()=>lesson(id)?study(lesson(id)):roadmap(),project:()=>unit(id)?project(unit(id)):roadmap(),
    projects:()=>head("Portfolio","Projects")+route(s).map(m=>`<section class="card"><small>${s.projects[m.id]?"Recorded":s.drafts[m.id]?"Draft":"Project"}</small><h2>${go("project/"+m.id,m.project)}</h2><p>${m.brief}</p></section>`).join(""),
    library:()=>head("Private collection","Notes & bookmarks")+`<section class="card">${lessons.filter(l=>s.saved.includes(l.id)||s.notes[l.id]).map(l=>activity(l)+`<p style="white-space:pre-wrap">${esc(s.notes[l.id])}</p>`).join("")||"Save notes or bookmark a lesson to see it here."}</section>`,
    checks:()=>head("Practice","Assessments")+go("placement","Placement checks")+route(s).map(m=>`<section class="card"><h3>${m.title}</h3>${m.lessons.map(l=>activity(l)+(s.attempts[l.id]?`<small>${s.attempts[l.id].correct} correct / ${s.attempts[l.id].count} tries</small>`:"")).join("")}</section>`).join(""),
    placement:()=>head("Optional","Test your starting skills")+"<p>Pass an individual check to receive credit for that lesson. Projects still require your own work.</p>"+route(s).slice(0,4).map(m=>`<h2>${m.title}</h2>`+m.lessons.map(check).join("")).join(""),
    mentor:()=>support(id),community:()=>community(id),instructor:teacher?instructor:account,certificates
  };
  main.innerHTML=(Object.hasOwn(pages,view)?pages[view]:s.profile?dashboard:onboarding)();
  document.title=main.querySelector("h1").textContent+" · Neural Anvil";
  Orbit.mount(main.querySelector(".orbit"));preview();angle();main.focus({preventScroll:true});window.scrollTo(0,0);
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
  if(form.id==="setup"){
    const studyDays=data.getAll("day").map(Number);
    if(!studyDays.length)return notice("Choose at least one study day.");
    const first=!s.profile;
    await change(()=>{s.profile={name:get("name"),goal:get("goal"),level:get("level"),minutes:Number(get("minutes")),days:studyDays,date:get("date")};});
    if(location.search)history.replaceState(null,"",new URL(location.href.split("?")[0]).href+location.hash);

    const dest=first&&s.profile.level!=="Beginner"?"placement":"dashboard";
    if(location.hash.startsWith("#lesson/")&&first)render();else navigate(dest);
  }else if(form.dataset.quiz){
    const l=lesson(form.dataset.quiz),ok=get("answer")===l.answer;
    const note=document.querySelector("#note")?.value;
    await change(()=>{
      const a=s.attempts[l.id]??={count:0,correct:0,misses:0};
      a.count++;a.misses=ok?0:a.misses+1;
      if(note!==undefined)s.notes[l.id]=note;
      if(ok){
        a.correct++;
        if(!s.done[l.id])credit(s,l.minutes);
        s.done[l.id]=dateKey(new Date());s.resume="";
      }else s.resume=l.id;
    });
    render();
    main.querySelector('[data-quiz="'+l.id+'"]').scrollIntoView({block:"center"});
    notice(ok?"Correct · Progress saved":"Review the example and try again.");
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
      s.profile??=g.profile;
      for(const k of ["notes","done","attempts","drafts"])s[k]={...g[k],...s[k]};
      for(const [module,p] of Object.entries(g.projects))if(!s.projects[module])s.drafts[module]??=p.work;
      s.saved=[...new Set([...s.saved,...g.saved])];
    },"Guest work copied. Submit drafts separately for review.");
    navigate("dashboard");return;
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
    if(!user&&confirm("Delete this browser’s guest profile, notes and progress?")){localStorage.removeItem(key);s=fresh();navigate("setup");}return;
  }else if(type==="export"){
    const a=document.createElement("a");a.download="neural-anvil.json";
    a.href=URL.createObjectURL(new Blob([JSON.stringify({plan:s,reviews:reviews.filter(r=>r.owner===user?.id),awards:awards.filter(r=>r.owner===user?.id)},null,2)],{type:"application/json"}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;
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
  const b=e.target.closest("[data-action]");if(b)run(()=>action(b.dataset.action));
});
document.addEventListener("submit",e=>{e.preventDefault();run(()=>submit(e.target));});
document.addEventListener("input",()=>{preview();angle();});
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
  if(location.hash.startsWith("#lesson/")&&lesson(routeId())&&s.profile&&!s.done[routeId()]){
    const id=routeId();run(()=>change(()=>{s.resume=id;}));
  }
});
init().catch(e=>{console.error(e);main.innerHTML='<p>Could not load your workspace. Check your connection and browser storage.</p><a href="">Retry</a>';});
