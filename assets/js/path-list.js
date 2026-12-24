document.querySelector("#academy-paths").innerHTML=Object.entries(paths).map(([name,ids])=>{
  const modules=ids.split(" ").map(id=>catalog.find(m=>m.id===id));
  return `<a class="track" href="../app/${location.protocol==="file:"?"index.html":""}?path=${encodeURIComponent(name)}#setup"><h3>${name}</h3>
    <span>${modules.length*3} lessons · ${modules.length} projects</span>
    <p>${modules.slice(0,3).map(m=>m.title).join(" · ")} … ${modules.at(-1).title}</p><strong>Plan this path →</strong></a>`;
}).join("");