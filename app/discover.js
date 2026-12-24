// Site-wide search uses only the public curriculum. No history or profile data.
(() => {
  const workspace = document.querySelector(".crumbs");
  const host = workspace || document.querySelector(".nav-cta");
  if (!host) return;
  const site = workspace ? new URL(window.ACADEMY.publicSite,location.href)
                         : new URL("../",document.currentScript.src);
  const glass = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 5.5 5.5"/></svg>';
  const trigger=document.createElement("button");
  trigger.className="find-trigger";
  trigger.type="button";
  trigger.setAttribute("aria-label","Search Neural Anvil");
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.setAttribute("aria-keyshortcuts","Control+k Meta+k");
  trigger.innerHTML=glass+'<span>Search</span><kbd>' + (/Mac|iPhone|iPad/.test(navigator.platform)?"⌘ K":"Ctrl K")+'</kbd>';
  if(workspace)host.append(trigger);else host.prepend(trigger);

  const dialog=document.createElement("dialog");
  dialog.className="finder";
  dialog.setAttribute("aria-label","Search Neural Anvil");
  dialog.innerHTML='<div class="find-head">'+glass+
    '<input type="search" placeholder="Search Neural Anvil" aria-label="Search lessons, labs and pages" autocomplete="off" autofocus>'+
    '<button type="button" aria-label="Close search">Esc</button></div>'+
    '<div class="find-summary" role="status"></div><div class="find-results"></div>'+
    '<div class="find-help"><span>↑ ↓ &nbsp; Navigate</span><span>↵ &nbsp; Open</span></div>';
  document.body.appendChild(dialog);
  const input=dialog.querySelector("input"),results=dialog.querySelector(".find-results");
  const labs=[
    ["Handbook assistant","rag","retrieval augmented generation documents search citations"],
    ["Token sampling","sampling","temperature top-k language models"],
    ["AI agent walkthrough","agent","tools automation"],
    ["Invoice auditor","docai","document AI extraction"],
    ["Production line inspection","vision","computer vision industry defects"],
    ["Demand forecasting","forecast","time series predictions"]
  ];
  const entries=[
    ["Academy","Courses and My Learning","app/","dashboard study plan progress"],
    ["Courses","Course catalog","app/#catalog","modules syllabus"],
    ["Lab","Agent Playground","lab/playground/","tools agent"],
    ["Library","AI glossary","insights/#glossary","insights definitions terms"],
    ["Institute","Workshops for teams","education/#corporate","training business"],
    ["Academy","Videos","education/videos/","youtube"],
    ["Academy","Blog","blog/","articles research"],
    ["Courses","45-week engineering guide","app/#extended","notebooks python"],
    ["Academy","Explore learning paths","education/#tracks","education"],
    ["Institute","About Neural Anvil","institute/","business model team"],
    ["Institute","Engineering services","about/#services","capabilities pilots"],
    ["Institute","Contact us","contact/","enquiries email"],
    ["Lab","All interactive demos","lab/","experiments"],
    ...labs.map(([name,id,terms])=>["Lab",name,"lab/#"+id,terms]),
    ...catalog.flatMap(m=>[
      ...m.lessons.map(l=>["Lesson",l.name,"app/#lesson/"+l.id,m.title+" "+l.body]),
      ["Project",m.project,"app/#project/"+m.id,m.title+" "+m.brief]
    ])
  ];
  const counts={paths:Object.keys(paths).length,lessons:catalog.reduce((n,m)=>n+m.lessons.length,0),projects:catalog.length,labs:labs.length};
  for(const el of document.querySelectorAll(".academy-index [data-count]"))el.textContent=counts[el.dataset.count];
  function url(path){
    const app=path.startsWith("app/");
    const u=app?new URL(path.slice(4)||"./",workspace?new URL(location.pathname,location.href):window.naAcademyHost||new URL("app/",site)):new URL(path,site);
    if(u.protocol==="file:"&&u.pathname.endsWith("/"))u.pathname+="index.html";
    return u.href;
  }
  const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const index=entries.map(([kind,name,path,terms])=>({
    kind,name,path,title:normalize(name),text:normalize([kind,name,terms].join(" "))
  }));
  let active=0;
  function highlight(i){
    if(!results.children.length)return;
    results.children[active]?.removeAttribute("data-current");
    active=(i+results.children.length)%results.children.length;
    const row=results.children[active];
    row.dataset.current="";
    row.scrollIntoView({block:"nearest"});
  }
  function render(){
    const q=normalize(input.value);
    const words=q.split(" ");
    const rank=e=>e.title===q?3:e.title.startsWith(q)?2:e.title.includes(q)?1:0;
    const hits=q?index.filter(e=>words.every(w=>e.text.includes(w))).sort((a,b)=>rank(b)-rank(a)):index.slice(0,5);
    dialog.querySelector(".find-summary").textContent=q?hits.length+" result"+(hits.length===1?"":"s"):"Quick links";
    results.replaceChildren();
    for(const hit of hits){
      const a=document.createElement("a");
      a.href=url(hit.path);
      a.innerHTML='<span></span><strong></strong><i aria-hidden="true">↗</i>';
      a.firstElementChild.textContent=hit.kind;
      a.querySelector("strong").textContent=hit.name;
      a.addEventListener("click",()=>dialog.close());
      a.addEventListener("focus",()=>highlight(Array.prototype.indexOf.call(results.children,a)));
      results.append(a);
    }
    if(!hits.length)results.textContent="Try a topic such as “vectors”, “attention” or “forecasting”.";
    results.scrollTop=0;
    highlight(0);
  }
  function open(){
    if(document.documentElement.classList.contains("menu-open"))document.querySelector(".menu-btn")?.click();
    input.value="";
    dialog.showModal();
    input.focus();
    render();
  }
  trigger.addEventListener("click",open);
  dialog.querySelector("button").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  input.addEventListener("input",render);
  input.addEventListener("keydown",e=>{
    if(e.isComposing)return;
    if(e.key==="Escape"){e.preventDefault();dialog.close();return;}
    if(e.key==="Enter"){e.preventDefault();results.children[active]?.click();}
    if(e.key==="ArrowUp"||e.key==="ArrowDown"){
      e.preventDefault();highlight(active+(e.key==="ArrowUp"?-1:1));
    }
  });
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!e.altKey){
      e.preventDefault();if(!dialog.open)open();else input.focus();
    }
  });
})();
