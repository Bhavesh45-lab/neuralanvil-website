// The open course sequence: every module in teaching order, each linking straight to its first lesson.
(()=>{
  const app="../app/"+(location.protocol==="file:"?"index.html":"");
  const esc=v=>String(v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  document.querySelector("#academy-paths").innerHTML=catalog.map((m,i)=>`<a class="track" href="${app}#lesson/${m.lessons[0].id}">
    <header><h3>${String(i+1).padStart(2,"0")} · ${esc(m.title)}</h3><span class="lvl">3 lessons · project</span></header>
    <ol>${m.lessons.map(l=>`<li>${esc(l.name)}</li>`).join("")}</ol>
    <strong>Start module →</strong></a>`).join("");
})();
