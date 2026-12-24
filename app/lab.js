"use strict";
// Hands-on experiments. A lesson declares
//   lab: {title, ask, intro, inputs, presets, run, try}
// inputs: range {id,label,min,max,step,value,play?,when?} · select {options} · text {text} · textarea {area} · toggles {toggles:[labels], value:"1010"}
//   play: true adds Play / step buttons · when: {otherId:value|[values]} disables the control unless the condition holds.
// presets: [[label, {id:value}, "example"?]] — one-click scenarios; "example" links the worked example to the experiment.
// run(values) returns HTML built with the helpers below; it re-runs on every input change and on resize.
// Figures are drawn at the real width of the output column (LabKit.W()), so text stays legible on phones.
const LabKit=(()=>{
  const esc=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  const f=(n,d=2)=>{
    if(typeof n!=="number"||!Number.isFinite(n))return "—";
    const r=Number(n.toFixed(d));
    return (r<0?"−":"")+Math.abs(r).toLocaleString("en",{maximumFractionDigits:d});
  };
  const pct=(n,d=1)=>f(n*100,d)+"%";
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const mean=xs=>xs.length?sum(xs)/xs.length:NaN;
  const softmax=(zs,T=1)=>{const m=Math.max(...zs.map(z=>z/T)),e=zs.map(z=>Math.exp(z/T-m)),t=sum(e);return e.map(x=>x/t);};
  // Normal distribution helpers (Abramowitz–Stegun erf, Acklam inverse).
  const erf=x=>{const s=Math.sign(x);x=Math.abs(x);const t=1/(1+.3275911*x);
    return s*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x));};
  const cdf=(x,m=0,sd=1)=>.5*(1+erf((x-m)/(sd*Math.SQRT2)));
  const pdf=(x,m=0,sd=1)=>Math.exp(-.5*((x-m)/sd)**2)/(sd*Math.sqrt(2*Math.PI));
  function invNorm(p){
    if(p<=0)return -Infinity;if(p>=1)return Infinity;
    const a=[-39.6968302866538,220.946098424521,-275.928510446969,138.357751867269,-30.6647980661472,2.50662827745924],
      b=[-54.4760987982241,161.585836858041,-155.698979859887,66.8013118877197,-13.2806815528857],
      c=[-.00778489400243029,-.322396458041136,-2.40075827716184,-2.54973253934373,4.37466414146497,2.93816398269878],
      d=[.00778469570904146,.32246712907004,2.445134137143,3.75440866190742],lo=.02425;
    let q,r;
    if(p<lo){q=Math.sqrt(-2*Math.log(p));return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}
    if(p>1-lo){q=Math.sqrt(-2*Math.log(1-p));return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}
    q=p-.5;r=q*q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  }
  // Wilson score interval for a proportion.
  function wilson(k,n,z=1.96){
    if(!n)return [0,1];
    const p=k/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
    return [Math.max(0,c-h),Math.min(1,c+h)];
  }

  // Round tick values: steps of 1, 2, 2.5 or 5 × 10^k inside [a, b].
  function nice(a,b,n=4){
    const span=b-a;if(!(span>0))return {ts:[a],d:0};
    const raw=span/n,p=10**Math.floor(Math.log10(raw)),m=raw/p,step=(m<1.5?1:m<2.25?2:m<3.5?2.5:m<7.5?5:10)*p;
    const ts=[];for(let t=Math.ceil(a/step-1e-9)*step;t<=b+step*1e-9;t+=step)ts.push(Math.abs(t)<step*1e-9?0:t);
    const d=Math.max(0,-Math.floor(Math.log10(step)+1e-9)+(Math.abs(step/p-2.5)<1e-9?1:0));
    return {ts,d};
  }
  // Width of the output column for the current render (set by run()).
  let cw=560,limits={};
  const W=()=>cw;
  const r1=n=>Math.round(n*10)/10;
  // Text width estimate for label placement (12px UI font).
  const tw=(s,px=12)=>String(s).replace(/<[^>]+>/g,"").length*px*.56+6;

  // ---------- output blocks ----------
  const stats=items=>`<div class="lab-stats">${items.filter(Boolean).map(([k,v,note,cls])=>
    `<div class="${cls||""}"><span>${k}</span><b>${v}</b>${note?`<em>${note}</em>`:""}</div>`).join("")}</div>`;
  const note=(html,cls="")=>`<p class="lab-note ${cls}">${html}</p>`;
  function bars(rows,{max,digits=2,fmt,hot}={}){
    const m=max??Math.max(1e-9,...rows.map(r=>Math.abs(r[1])));
    return `<div class="lab-bars">${rows.map(([k,v,cls],i)=>
      `<div class="${cls||""}${hot===i?" hot":""}"><span>${k}</span><i><s style="width:${clamp(Math.abs(v)/m*100,0,100)}%"></s></i><b>${fmt?fmt(v):f(v,digits)}</b></div>`).join("")}</div>`;
  }
  const table=(head,rows,cls="")=>`<div class="lab-scroll" tabindex="0"><table class="lab-table ${cls}"><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  // Heatmap grid. cells: 2D array of numbers in [0,1] (or null for blocked). hlRow highlights one row.
  function grid(cells,{rows,cols,text,hlRow}={}){
    return `<div class="lab-scroll" tabindex="0"><table class="lab-grid">${cols?`<tr><th></th>${cols.map(c=>`<th>${c}</th>`).join("")}</tr>`:""}
    ${cells.map((r,i)=>`<tr${hlRow===i?' class="hl"':""}>${rows?`<th>${rows[i]}</th>`:""}${r.map((v,j)=>v===null?'<td class="off">·</td>':
      `<td style="--a:${clamp(v,0,1)}">${text?text(v,i,j):""}</td>`).join("")}</tr>`).join("")}</table></div>`;
  }
  // Place labels at x positions in rows so they never overlap. Returns row index per label.
  function lanes(items,width){
    const ends=[],out=[];
    items.map((it,i)=>[it,i]).sort((a,b)=>a[0].x-b[0].x).forEach(([it,i])=>{
      const w=tw(it.label),x0=it.x-(it.anchor==="end"?w:0);
      let row=ends.findIndex(e=>e<x0-4);if(row<0){row=ends.length;ends.push(0);}
      ends[row]=x0+w;out[i]=row;
    });
    return out;
  }
  // Line / scatter plot.
  // series: [{pts:[[x,y]...], cls:"a|b|c|d|hl", dots, line(default true), label, dash, area, r, hollow, shape:"diamond"}]
  // options: x, y (domains) · xticks [values] · xfmt(v) · vlines [{x,label,cls}] · hlines [{y,label,cls}] · bands [{a,b,cls,label}] · segs [[x,y0,y1,cls]] · tags [{x,y,label,cls}] · xl · label
  function plot(series,o={}){
    const Wd=clamp(cw,280,620),H=Math.round(clamp(Wd*.5,190,270));
    const all=series.flatMap(s=>s.pts).filter(p=>Number.isFinite(p[1]));
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
    const [x0,x1]=o.x||[Math.min(...xs),Math.max(...xs)];
    let [y0,y1]=o.y||[Math.min(...ys),Math.max(...ys)];
    if(y0===y1){y0-=1;y1+=1;}
    const vl=(o.vlines||[]).filter(v=>Number.isFinite(v.x));
    const L=44,R=14,B=30;
    const S0=x=>L+(clamp(x,x0,x1)-x0)/((x1-x0)||1)*(Wd-L-R);
    const labelled=vl.filter(v=>v.label).map(v=>{const px=S0(v.x),end=px+tw(v.label)>Wd-4;return {x:end?px-4:px+4,anchor:end?"end":"start",label:v.label,v};});
    const rowsOf=lanes(labelled,Wd),nRows=labelled.length?Math.max(...rowsOf)+1:0;
    const T=12+nRows*14;
    const sx=S0,sy=y=>T+(1-(clamp(y,y0,y1)-y0)/((y1-y0)||1))*(H-T-B);
    let g=`<svg class="lab-plot" viewBox="0 0 ${Wd} ${H}" width="${Wd}" height="${H}" role="img" aria-label="${esc(o.label||"Chart")}">`;
    for(const b of o.bands||[])g+=`<rect class="band ${b.cls||""}" x="${r1(sx(b.a))}" y="${T}" width="${r1(Math.max(0,sx(b.b)-sx(b.a)))}" height="${H-T-B}"/>${b.label?`<text class="band-label" x="${r1((sx(b.a)+sx(b.b))/2)}" y="${H-B-6}" text-anchor="middle">${esc(b.label)}</text>`:""}`;
    const ny=nice(y0,y1,4),nx=nice(x0,x1,Wd<380?3:5);
    for(const t of o.yticks||ny.ts)g+=`<line class="gridline" x1="${L}" x2="${Wd-R}" y1="${r1(sy(t))}" y2="${r1(sy(t))}"/><text x="${L-6}" y="${r1(sy(t)+4)}" text-anchor="end">${o.yfmt?esc(o.yfmt(t)):f(t,ny.d)}</text>`;
    for(const t of o.xticks||nx.ts)g+=`<text x="${r1(sx(t))}" y="${H-10}" text-anchor="middle">${o.xfmt?esc(o.xfmt(t)):f(t,nx.d)}</text>`;
    if(y0<0&&y1>0)g+=`<line class="axis" x1="${L}" x2="${Wd-R}" y1="${r1(sy(0))}" y2="${r1(sy(0))}"/>`;
    for(const h of o.hlines||[])if(Number.isFinite(h.y))g+=`<line class="mark ${h.cls||""}" x1="${L}" x2="${Wd-R}" y1="${r1(sy(h.y))}" y2="${r1(sy(h.y))}"/>${h.label?`<text class="mark-label ${h.cls||""}" x="${Wd-R-4}" y="${r1(sy(h.y)-5)}" text-anchor="end">${esc(h.label)}</text>`:""}`;
    for(const v of vl)g+=`<line class="mark ${v.cls||""}" x1="${r1(sx(v.x))}" x2="${r1(sx(v.x))}" y1="${T-4}" y2="${H-B}"/>`;
    labelled.forEach((l,i)=>{g+=`<text class="mark-label ${l.v.cls||""}" x="${r1(l.x)}" y="${10+rowsOf[i]*14}" text-anchor="${l.anchor}">${esc(l.label)}</text>`;});
    for(const [x,a,b,cls] of o.segs||[])if([a,b].every(Number.isFinite))g+=`<line class="seg ${cls||"b"}" x1="${r1(sx(x))}" x2="${r1(sx(x))}" y1="${r1(sy(a))}" y2="${r1(sy(b))}"/>`;
    for(const s of series){
      const pts=s.pts.filter(p=>Number.isFinite(p[1]));if(!pts.length)continue;
      if(s.area)g+=`<path class="area ${s.cls||"a"}" d="M${r1(sx(pts[0][0]))},${r1(sy(Math.max(y0,0)))}${pts.map(p=>`L${r1(sx(p[0]))},${r1(sy(p[1]))}`).join("")}L${r1(sx(pts.at(-1)[0]))},${r1(sy(Math.max(y0,0)))}Z"/>`;
      if(s.line!==false&&!s.areaOnly&&pts.length>1)g+=`<polyline class="series ${s.cls||"a"}${s.dash?" dash":""}${s.thin?" thin":""}" points="${pts.map(p=>r1(sx(p[0]))+","+r1(sy(p[1]))).join(" ")}"/>`;
      if(s.dots)g+=pts.map(p=>{const x=r1(sx(p[0])),y=r1(sy(p[1])),r=s.r||3.4;
        return s.shape==="diamond"?`<polygon class="dot ${s.cls||"a"}" points="${x},${y-r-1} ${x+r+1},${y} ${x},${y+r+1} ${x-r-1},${y}"/>`:
        `<circle class="dot ${s.cls||"a"}${s.hollow?" hollow":""}" cx="${x}" cy="${y}" r="${r}"/>`;}).join("");
    }
    for(const t of o.tags||[])if(Number.isFinite(t.y))g+=`<text class="tag ${t.cls||""}" x="${r1(sx(t.x))}" y="${r1(sy(t.y)-9)}" text-anchor="middle">${esc(t.label)}</text>`;
    g+="</svg>";
    const legend=series.filter(s=>s.label).map(s=>`<span class="${s.cls||"a"}${s.area&&s.areaOnly?" fillkey":""}">${esc(s.label)}</span>`).join("");
    return `<figure class="lab-figure">${g}${legend||o.xl?`<figcaption>${legend}${o.xl?`<em>${esc(o.xl)}</em>`:""}</figcaption>`:""}</figure>`;
  }
  // Coordinate plane. items: {v:[x,y], from, cls, label, dash} | {poly, cls} | {line:[[x,y],[x,y]], cls, dash} | {pt, cls, label}
  //   | {arc:{r, a0, a1}, cls, label} (degrees, counter-clockwise from a0 to a1) | {text:[x,y], label, cls}
  function plane(items,{r=6,size,title,cap,center=[0,0]}={}){
    size=size||clamp(cw,240,330);
    const s=size/(2*r),c=size/2,X=x=>r1(c+(x-center[0])*s),Y=y=>r1(c-(y-center[1])*s),step=r<=8?1:Math.ceil(r/6);
    let g=`<svg class="lab-plane" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(title||"Coordinate plane")}">`;
    for(let i=Math.ceil((center[0]-r)/step)*step;i<=center[0]+r;i+=step)g+=`<line class="gridline" x1="${X(i)}" x2="${X(i)}" y1="0" y2="${size}"/>`;
    for(let i=Math.ceil((center[1]-r)/step)*step;i<=center[1]+r;i+=step)g+=`<line class="gridline" y1="${Y(i)}" y2="${Y(i)}" x1="0" x2="${size}"/>`;
    g+=`<line class="axis" x1="0" x2="${size}" y1="${Y(0)}" y2="${Y(0)}"/><line class="axis" y1="0" y2="${size}" x1="${X(0)}" x2="${X(0)}"/>`;
    for(const it of items){
      const cls=it.cls||"a";
      if(it.poly)g+=`<polygon class="poly ${cls}" points="${it.poly.map(p=>X(p[0])+","+Y(p[1])).join(" ")}"/>`;
      if(it.line){const [[a,b],[d,e]]=it.line;g+=`<line class="series ${cls}${it.dash?" dash":""}${it.thin?" thin":""}" x1="${X(a)}" y1="${Y(b)}" x2="${X(d)}" y2="${Y(e)}"/>`;}
      if(it.arc){const {r:ar,a0,a1}=it.arc,R=ar*s,p=a=>[X(0)+R*Math.cos(a*Math.PI/180),Y(0)-R*Math.sin(a*Math.PI/180)],[sx0,sy0]=p(a0),[sx1,sy1]=p(a1),large=((a1-a0)%360+360)%360>180?1:0;
        g+=`<path class="arc ${cls}" d="M${r1(sx0)},${r1(sy0)} A${r1(R)},${r1(R)} 0 ${large} 0 ${r1(sx1)},${r1(sy1)}"/>`;
        if(it.label){const m=(a0+(((a1-a0)%360+360)%360)/2)*Math.PI/180;g+=`<text class="lbl ${cls}" x="${r1(X(0)+(R+14)*Math.cos(m))}" y="${r1(Y(0)-(R+14)*Math.sin(m)+4)}" text-anchor="middle">${esc(it.label)}</text>`;}}
      if(it.pt)g+=`<circle class="dot ${cls}${it.hollow?" hollow":""}" cx="${X(it.pt[0])}" cy="${Y(it.pt[1])}" r="${it.r||5}"/>`;
      if(it.v){
        const [fx,fy]=it.from||[0,0],tx=fx+it.v[0],ty=fy+it.v[1];
        const ang=Math.atan2(Y(ty)-Y(fy),X(tx)-X(fx)),h=9;
        const head=[[X(tx),Y(ty)],[X(tx)-h*Math.cos(ang-.4),Y(ty)-h*Math.sin(ang-.4)],[X(tx)-h*Math.cos(ang+.4),Y(ty)-h*Math.sin(ang+.4)]];
        if(Math.hypot(...it.v)>1e-9)g+=`<line class="vec ${cls}${it.dash?" dash":""}" x1="${X(fx)}" y1="${Y(fy)}" x2="${X(tx)}" y2="${Y(ty)}"/><polygon class="head ${cls}" points="${head.map(p=>p.map(r1).join(",")).join(" ")}"/>`;
      }
      if(it.text)g+=`<text class="lbl ${cls}" x="${X(it.text[0])}" y="${Y(it.text[1])}" text-anchor="middle">${esc(it.label)}</text>`;
      const at=it.v?[(it.from||[0,0])[0]+it.v[0],(it.from||[0,0])[1]+it.v[1]]:it.pt;
      if(it.label&&at&&!it.text)g+=`<text class="lbl ${cls}" x="${X(at[0])+7}" y="${Y(at[1])-7}">${esc(it.label)}</text>`;
    }
    return `<figure class="lab-figure square">${g}${cap?`<figcaption class="plane-cap">${cap}</figcaption>`:""}</figure>`;
  }

  // ---------- diagram primitives (SVG at real pixel size) ----------
  const V={
    scale:(d0,d1,a,b)=>x=>a+(x-d0)/((d1-d0)||1)*(b-a),
    svg(w,h,body,alt,cap=""){return `<figure class="viz"><svg viewBox="0 0 ${r1(w)} ${r1(h)}" width="${r1(w)}" height="${r1(h)}" role="img" aria-label="${esc(alt)}">${body}</svg>${cap?`<figcaption>${cap}</figcaption>`:""}</figure>`;},
    t:(x,y,s,cls="",a="middle")=>`<text x="${r1(x)}" y="${r1(y)}" text-anchor="${a}" class="${cls}">${s}</text>`,
    line:(x1,y1,x2,y2,cls="")=>`<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${cls}"/>`,
    rect:(x,y,w,h,cls="",rx=7)=>`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0,w))}" height="${r1(Math.max(0,h))}" rx="${rx}" class="${cls}"/>`,
    dot:(x,y,r,cls="")=>`<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" class="${cls}"/>`,
    path:(d,cls="",sw)=>`<path d="${d}" class="${cls}"${sw?` style="stroke-width:${r1(sw)}px"`:""}/>`,
    arrow(x1,y1,x2,y2,cls="",h=8){
      const a=Math.atan2(y2-y1,x2-x1),p=[[x2,y2],[x2-h*Math.cos(a-.45),y2-h*Math.sin(a-.45)],[x2-h*Math.cos(a+.45),y2-h*Math.sin(a+.45)]];
      return V.line(x1,y1,x2-h*.6*Math.cos(a),y2-h*.6*Math.sin(a),"arrow "+cls)+`<polygon class="arrowhead ${cls}" points="${p.map(q=>q.map(r1).join(",")).join(" ")}"/>`;
    },
    // Curved connector between two points (horizontal tangents).
    curve:(x1,y1,x2,y2)=>{const m=(x1+x2)/2;return `M${r1(x1)},${r1(y1)} C${r1(m)},${r1(y1)} ${r1(m)},${r1(y2)} ${r1(x2)},${r1(y2)}`;},
    // A labelled box: two lines of text.
    box(x,y,w,h,label,sub,cls=""){
      return V.rect(x,y,w,h,"node "+cls)+V.t(x+w/2,y+(sub?h/2-3:h/2+4),label,"node-label "+cls)+(sub?V.t(x+w/2,y+h/2+13,sub,"node-sub"):"");
    },
    // Horizontal number line with ticks.
    axis(S,y,a,b,{n=5,fmt=v=>f(v,1),step}={}){
      let g=V.line(S(a),y,S(b),y,"axisline");
      const ts=step?Array.from({length:Math.floor((b-a)/step+1e-9)+1},(_,i)=>a+i*step):Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
      for(const t of ts)g+=V.line(S(t),y,S(t),y+5,"axisline")+V.t(S(t),y+18,fmt(t),"tick");
      return g;
    },
    // Dot strip on one axis with stacked points, vertical marks and shaded ranges.
    // items: [{x, cls, hollow, cross, title}] · marks: [{x,label,cls}] · shade: [{a,b,cls,label}]
    strip(items,{x:[x0,x1],marks=[],shade=[],fmt=v=>f(v,1),alt="Dot plot",n=5,step,r=6,cap=""}={}){
      const w=cw,L=18,R=18,S=V.scale(x0,x1,L,w-R);
      const lab=marks.filter(m=>m.label).map(m=>{const px=S(clamp(m.x,x0,x1)),end=px+tw(m.label)>w-2;return {x:end?px-4:px+4,anchor:end?"end":"start",label:m.label,m};});
      const rows=lanes(lab,w),nr=lab.length?Math.max(...rows)+1:0,top=8+nr*15;
      const lv=[],placed=[];
      for(const it of [...items].sort((a,b)=>a.x-b.x)){
        const px=S(clamp(it.x,x0,x1));let k=0;
        while(placed.some(p=>p.k===k&&Math.abs(p.px-px)<2*r+1))k++;
        placed.push({px,k,it});lv.push(k);
      }
      const levels=Math.max(1,...lv.map(k=>k+1)),base=top+levels*(2*r+3)+8,h=base+28;
      let g="";
      for(const s of shade)g+=V.rect(S(clamp(s.a,x0,x1)),top-2,S(clamp(s.b,x0,x1))-S(clamp(s.a,x0,x1)),base-top+2,"shade "+(s.cls||""),3)+(s.label?V.t((S(clamp(s.a,x0,x1))+S(clamp(s.b,x0,x1)))/2,top+10,s.label,"shade-label"):"");
      g+=V.axis(S,base,x0,x1,{n,fmt,step});
      for(const m of marks)g+=V.line(S(clamp(m.x,x0,x1)),top-4,S(clamp(m.x,x0,x1)),base,"mark "+(m.cls||""));
      lab.forEach((l,i)=>{g+=V.t(l.x,10+rows[i]*15,esc(l.label),"mark-label "+(l.m.cls||""),l.anchor);});
      for(const p of placed){const y=base-r-3-p.k*(2*r+3);
        g+=p.it.cross?`<g class="cross ${p.it.cls||""}">${V.line(p.px-r,y-r,p.px+r,y+r)}${V.line(p.px-r,y+r,p.px+r,y-r)}</g>`:V.dot(p.px,y,r,"pt "+(p.it.cls||"a")+(p.it.hollow?" hollow":""));
        if(p.it.title)g+=`<title>${esc(p.it.title)}</title>`;}
      return V.svg(w,h,g,alt,cap);
    },
    // Weighted links between a left column and a right column of boxes.
    // left/right: [{label, sub, cls}] · edges: [{i, j, w (0..1), cls, label}]
    links(left,right,edges,{alt="Diagram",lw,rw,heads=[],rowH=46,gap=12,mid}={}){
      const w=cw;lw=lw||clamp(w*.3,96,180);rw=rw||clamp(w*.3,96,180);
      const n=Math.max(left.length,right.length),top=heads.length?22:4,h=top+n*rowH+(n-1)*gap+6;
      const yOf=(k,len)=>top+(n-len)*(rowH+gap)/2+k*(rowH+gap);
      let g=heads.length?V.t(lw/2,14,heads[0],"head")+V.t(w-rw/2,14,heads[1],"head")+(heads[2]?V.t(w/2,14,heads[2],"head"):""):"";
      for(const e of edges){
        const y1=yOf(e.i,left.length)+rowH/2,y2=yOf(e.j,right.length)+rowH/2,sw=1.2+12*clamp(e.w??.3,0,1);
        g+=`<path d="${V.curve(lw,y1,w-rw,y2)}" class="link ${e.cls||"a"}" style="stroke-width:${r1(sw)}px;opacity:${Math.round((.35+.65*clamp(e.w??.3,0,1))*100)/100}"/>`;
        if(e.label)g+=V.t(mid?mid:(lw+w-rw)/2,(y1+y2)/2-6,e.label,"link-label "+(e.cls||""));
      }
      left.forEach((b,k)=>g+=V.box(0,yOf(k,left.length),lw,rowH,b.label,b.sub,b.cls||""));
      right.forEach((b,k)=>g+=V.box(w-rw,yOf(k,right.length),rw,rowH,b.label,b.sub,b.cls||""));
      return V.svg(w,h,g,alt);
    },
    // Sequential flow of stages; horizontal when wide enough, vertical on narrow screens.
    // stages: [{label, sub, cls}] — cls: ok | bad | warn | off | hl
    flow(stages,{alt="Flow",bw=128}={}){
      const w=cw,n=stages.length,gap=26;
      if(w>=n*(bw+gap)-gap){
        const bwid=(w-(n-1)*gap)/n,h=64;let g="";
        stages.forEach((s,i)=>{const x=i*(bwid+gap);g+=V.box(x,6,bwid,52,s.label,s.sub,s.cls||"");if(i<n-1)g+=V.arrow(x+bwid+3,32,x+bwid+gap-2,32,stages[i+1].cls==="off"?"off":"");});
        return V.svg(w,h,g,alt);
      }
      const bh=46,vg=18;let g="";
      stages.forEach((s,i)=>{const y=i*(bh+vg);g+=V.box(0,y,w,bh,s.label,s.sub,s.cls||"");if(i<n-1)g+=V.arrow(w/2,y+bh+2,w/2,y+bh+vg-2,stages[i+1].cls==="off"?"off":"");});
      return V.svg(w,n*(bh+vg)-vg+2,g,alt);
    },
    // Row of cells (list elements, tokens, a signal). cells: [{label, sub, cls}] · bracket: [i0,i1,label,cls]
    // When the row cannot fit at the minimum cell size, a window around the highlighted cells is shown with "…" at the cut ends.
    cells(cells,{alt="Sequence",size,brackets=[],title,above=[],focus}={}){
      const w=cw,n=cells.length,pad=4,min=22,fit=Math.max(3,Math.floor((w+pad)/(min+pad)));
      let s=0,e=n;
      if(!size&&n>fit){const m=fit-2,hl=cells.map((c,i)=>/\bhl\b/.test(c.cls||"")?i:-1).filter(i=>i>=0);
        const fc=focus??(hl.length?(hl[0]+hl.at(-1))/2:0);
        s=clamp(Math.round(fc-(m-1)/2),0,n-m);e=s+m;
        if(s===1){s=0;}if(e===n-1){e=n;}}
      const lead=s>0?1:0,slots=lead+(e-s)+(e<n?1:0);
      const cs=size||clamp((w-4)/slots-4,min,54),total=slots*(cs+pad)-pad,x0=Math.max(0,(w-total)/2),X=i=>x0+(lead+i-s)*(cs+pad);
      const hasSub=cells.some(c=>c.sub!==undefined);
      const top=(title?20:0)+(above.length?18:0),h=top+cs+(hasSub?20:4)+(brackets.length?26:0);
      let g=title?V.t(x0,13,title,"head","start"):"";
      if(lead)g+=V.t(x0+cs/2,top+cs/2+4.5,"…","cell-label off");
      if(e<n)g+=V.t(X(e)+cs/2,top+cs/2+4.5,"…","cell-label off");
      cells.forEach((c,i)=>{if(i<s||i>=e)return;const x=X(i);
        g+=V.rect(x,top,cs,cs,"cell "+(c.cls||""),6)+V.t(x+cs/2,top+cs/2+4.5,c.label,"cell-label "+(c.cls||""));
        if(c.sub!==undefined)g+=V.t(x+cs/2,top+cs+15,c.sub,"node-sub");});
      for(const [i,lab] of above)if(i>=s&&i<e)g+=V.t(X(i)+cs/2,top-6,lab,"tag");
      for(let [a,b,lab,cls] of brackets){if(b<s||a>=e)continue;a=Math.max(a,s);b=Math.min(b,e-1);
        const xa=X(a),xb=X(b)+cs,y=top+cs+(hasSub?22:8);
        g+=V.path(`M${r1(xa)},${r1(y)} v6 H${r1(xb)} v-6`,"bracket "+(cls||""))+V.t(clamp((xa+xb)/2,tw(lab,11)/2+2,w-tw(lab,11)/2-2),y+19,lab,"tag "+(cls||""));}
      return V.svg(w,h,g,alt);
    },
    // Left-to-right tree. node: {label, sub, cls, kids:[{w (0..1 edge weight), edge (label), ecls, ...node}]}
    tree(root,{alt="Tree diagram",bh=46,gap=10,bw}={}){
      const w=cw,depth=n=>n.kids?.length?1+Math.max(...n.kids.map(depth)):0,D=depth(root),levels=D+1;
      bw=bw||clamp((w-(levels-1)*40)/levels,84,180);const gx=levels>1?(w-levels*bw)/(levels-1):0;
      let leaf=0;const nodes=[];
      const place=(n,l)=>{const x=l*(bw+gx);let y;
        if(n.kids?.length){const ys=n.kids.map(k=>place(k,l+1));y=(ys[0]+ys.at(-1))/2;}else{y=leaf*(bh+gap)+bh/2;leaf++;}
        nodes.push({n,x,y});n._x=x;n._y=y;return y;};
      place(root,0);
      let g="";
      for(const {n} of nodes)for(const k of n.kids||[]){const sw=1.4+14*clamp(k.w??.3,0,1);
        g+=`<path d="${V.curve(n._x+bw,n._y,k._x,k._y)}" class="link ${k.ecls||k.cls||"a"}" style="stroke-width:${r1(sw)}px;opacity:.75"/>`;
        if(k.edge)g+=V.t((n._x+bw+k._x)/2,(n._y+k._y)/2-8,k.edge,"link-label "+(k.ecls||""));}
      for(const {n,x,y} of nodes)g+=V.box(x,y-bh/2,bw,bh,n.label,n.sub,n.cls||"");
      return V.svg(w,leaf*(bh+gap)-gap+2,g,alt);
    },
    // Compact vertical columns. vals: [{v, label, cls}] · ref: [{v,label,cls}] horizontal reference lines.
    columns(vals,{alt="Column chart",fmt=v=>f(v,1),max,h=150,ref=[],showAll}={}){
      const w=cw,n=vals.length,L=6,gap=n>16?2:4,bw=(w-L*2-(n-1)*gap)/n,top=ref.length?28:18,base=top+h;
      const m=max??Math.max(1e-9,...vals.map(x=>Math.abs(x.v)),...ref.map(r=>r.v));
      const Y=v=>base-clamp(Math.abs(v)/m,0,1)*h,every=showAll?1:Math.ceil(tw("00",11)/(bw+gap));
      let g="";
      for(const r of ref)g+=V.line(L,Y(r.v),w-L,Y(r.v),"mark "+(r.cls||""))+V.line(w-L-tw(r.label)-22,9,w-L-tw(r.label)-6,9,"mark "+(r.cls||""))+V.t(w-L,13,esc(r.label),"mark-label "+(r.cls||""),"end");
      vals.forEach((x,i)=>{const X=L+i*(bw+gap);g+=V.rect(X,Y(x.v),bw,base-Y(x.v),"seg-rect "+(x.cls||"a"),Math.min(4,bw/3));
        if(x.cls==="hl"||x.cls==="b"||bw>=28)g+=V.t(X+bw/2,Y(x.v)-5,fmt(x.v),x.cls==="hl"?"hl-text":"ink");
        if(i%every===0||x.cls==="hl")g+=V.t(X+bw/2,base+15,esc(x.label??i+1),x.cls==="hl"?"hl-text":"tick");});
      g+=V.line(L,base,w-L,base,"axisline");
      return V.svg(w,base+22,g,alt);
    },
    // Horizontal stacked bar of shares. parts: [{v, cls, label}] · marks: [{x (0..1), label, cls}]
    stack(parts,{alt="Shares",marks=[],h=34,title}={}){
      const w=cw,tot=sum(parts.map(p=>p.v))||1,top=title?20:0;let x=0,g=title?V.t(0,13,title,"head","start"):"";
      for(const p of parts){const pw=p.v/tot*w;g+=V.rect(x,top,pw,h,"seg-rect "+(p.cls||"a"),0);if(p.label&&pw>tw(p.label,11))g+=V.t(x+pw/2,top+h/2+4,p.label,"seg-label");x+=pw;}
      for(const m of marks)g+=V.line(m.x*w,top-4,m.x*w,top+h+4,"mark "+(m.cls||""))+V.t(clamp(m.x*w,30,w-30),top+h+17,esc(m.label),"mark-label "+(m.cls||""));
      return V.svg(w,top+h+(marks.length?22:2),g,alt);
    }
  };

  // ---------- rendering ----------
  const isOn=(x,vals)=>!x.when||Object.entries(x.when).every(([k,v])=>[v].flat().map(String).includes(String(vals[k])));
  function field(x){
    const id="lab-"+x.id;
    if(x.options)return `<label for="${id}" class="${x.wide?"wide":""}" data-field="${x.id}"><span class="lab-name">${x.label}</span><select id="${id}" data-in="${x.id}">${x.options.map(o=>{
      const [val,txt]=Array.isArray(o)?o:[o,o];return `<option value="${esc(val)}" ${String(val)===String(x.value)?"selected":""}>${esc(txt)}</option>`;}).join("")}</select>${x.when?`<em class="when"></em>`:""}</label>`;
    if(x.toggles)return `<fieldset class="wide toggles" data-in="${x.id}" data-field="${x.id}"><legend class="lab-name">${x.label}</legend><div>${x.toggles.map((t,i)=>
      `<label><input type="checkbox" ${x.value[i]==="1"?"checked":""}><span>${t}</span></label>`).join("")}</div></fieldset>`;
    if("area" in x)return `<label class="wide" for="${id}" data-field="${x.id}"><span class="lab-name">${x.label}</span><textarea id="${id}" data-in="${x.id}" rows="${x.rows||4}" spellcheck="false">${esc(x.area)}</textarea></label>`;
    if("text" in x)return `<label class="wide" for="${id}" data-field="${x.id}"><span class="lab-name">${x.label}</span><input id="${id}" data-in="${x.id}" type="text" value="${esc(x.text)}" autocomplete="off" spellcheck="false"></label>`;
    return `<label for="${id}" class="${x.play?"wide play":""}" data-field="${x.id}"><span class="lab-row"><span class="lab-name">${x.label}</span><output>${f(x.value,4)}</output></span>
      <span class="lab-range"><input id="${id}" data-in="${x.id}" type="range" min="${x.min}" max="${x.max}" step="${x.step??1}" value="${x.value}">${x.play?
      `<button type="button" class="lab-step" data-step="-1" aria-label="Step back">‹</button><button type="button" class="lab-step" data-step="1" aria-label="Step forward">›</button><button type="button" class="lab-play" data-play="${x.id}" aria-pressed="false">▶ Play</button>`:""}</span>${x.when?`<em class="when"></em>`:""}</label>`;
  }
  const initial=x=>x.toggles?x.value:"area" in x?x.area:"text" in x?x.text:x.value;
  function view(l,illustrated=false){
    const x=l.lab;if(!x)return "";
    const ranges=x.inputs.filter(i=>!i.options&&!i.toggles&&!("text" in i)&&!("area" in i)&&!i.play).length;
    const resultClass={"start-1":"bakery-result","start-2":"baseline-result","start-3":"break-result"}[l.id]||"reading-result";
    return `<section class="card lab studio" id="lab" data-lab="${l.id}"${illustrated?" data-illustrated":""}>${illustrated?"":`<div class="lab-head"><div><small>Visual intuition · Hands-on experiment</small><h2>${x.title}</h2>
    ${x.intro?`<p>${x.intro}</p>`:""}</div></div>`}
    <div class="lab-body">${illustrated?`<div class="lesson-result ${resultClass}" role="status"></div>`:""}<div class="lab-out" aria-live="polite"></div>
    <div class="lab-more"></div>
    <form class="lab-controls${ranges>=5?" two":""}" onsubmit="return false" aria-label="Experiment controls"><div class="lab-ctl-head"><b>Change the inputs</b><button type="button" class="lab-reset" data-reset>↺ Reset</button></div>
    ${x.inputs.map(field).join("")}
    ${x.presets?.length?`<div class="lab-presets"><span>Try a scenario</span><div>${x.presets.map(([label],i)=>`<button type="button" data-preset="${i}" aria-pressed="false">${label}</button>`).join("")}</div></div>`:""}</form></div>
    ${x.try?`<div class="lab-try"><b>Predict, then test</b><p>Write down what you expect before you change anything. Then change one input at a time and check the result.</p><ol>${x.try.map(t=>`<li>${t}</li>`).join("")}</ol></div>`:""}</section>`;
  }
  function read(el,l){
    const v={};
    for(const input of el.querySelectorAll("[data-in]")){
      const k=input.dataset.in,spec=l.lab.inputs.find(x=>x.id===k);
      if(input.tagName==="FIELDSET"){v[k]=[...input.querySelectorAll("input")].map(c=>c.checked?"1":"0").join("");continue;}
      v[k]=input.type==="range"||typeof spec?.value==="number"?Number(input.value):input.value;
    }
    return v;
  }
  function set(el,l,vals){
    for(const [k,val] of Object.entries(vals)){
      const input=el.querySelector(`[data-in="${k}"]`);if(!input)continue;
      if(input.tagName==="FIELDSET")[...input.querySelectorAll("input")].forEach((c,i)=>c.checked=String(val)[i]==="1");
      else input.value=val;
    }
  }
  let lastFind=null,timer=null;
  function stop(){clearInterval(timer);timer=null;document.querySelectorAll(".lab-play[aria-pressed=true]").forEach(b=>{b.setAttribute("aria-pressed","false");b.textContent="▶ Play";});}
  // Presentation only. Keep the author's numbers and graph coordinates.
  function presentBreak(banner,tmp,v){
    const comparison=tmp.querySelector(".lab-stats");
    const chart=tmp.querySelector(".lab-figure"),bars=tmp.querySelector(".lab-bars");
    if(!comparison||!chart||!bars)return;
    // Reuse the lesson's own values, including conditional ratio and warning styles.
    banner.append(comparison);
    const heading=document.createElement("h3");
    const shift=document.createElement("span");
    shift.textContent=v.shift===0?"No shift":"Shift "+(v.shift>0?"+":"")+f(v.shift,0);
    heading.append("Demand and forecast",shift);
    chart.prepend(heading);
    // A late break leaves too little room to label the shaded interval inside the plot.
    const label=chart.querySelector(".band-label"),caption=chart.querySelector("figcaption");
    if(label&&caption){
      const key=document.createElement("span");
      key.className="break-key";
      key.textContent=label.textContent;
      caption.insertBefore(key,caption.querySelector("em"));
      label.remove();
    }
    const measure=document.createElement("h3");
    measure.textContent="Mean absolute error";
    bars.before(measure);
  }
  function presentBaseline(banner,tmp,v){
    const readout=tmp.querySelector(".viz-read"),error=readout?.querySelector("b");
    const chart=tmp.querySelector(".lab-figure"),bars=tmp.querySelector(".viz");
    if(!error||!chart||!bars)return;
    const heading=document.createElement("strong");
    heading.append("Absolute error ",error.cloneNode(true));
    readout.prepend(heading);
    banner.append(readout);
    const title=document.createElement("h3");
    const selected=document.createElement("span");
    selected.textContent="Month "+v.sel;
    title.textContent="Demand and forecast";
    chart.prepend(title);
    const barTitle=document.createElement("h3");
    barTitle.append("Absolute error by month",selected);
    bars.prepend(barTitle);
    // The two series start at months 1 and 13 respectively.
    chart.querySelectorAll(".dot.a")[v.sel-1]?.classList.add("inspected");
    chart.querySelectorAll(".dot.b")[v.sel-13]?.classList.add("inspected");
  }
  function presentBakery(banner,tmp,v){
    const readout=tmp.querySelector(".viz-read"),qty=readout?.querySelector("b");
    if(!qty)return;
    const first=document.createElement("strong");
    first.append(readout.firstChild,qty);
    const rest=readout.firstChild;
    if(rest?.nodeType===Node.TEXT_NODE)rest.textContent=rest.textContent.replace(/^: e/,"E");
    readout.prepend(first);
    banner.append(readout);
    tmp.querySelectorAll(".lab-figure").forEach((fig,index)=>{
      const title=document.createElement("h3");
      title.textContent=index?"Expected cost":"Demand forecast";
      if(!index){
        const badge=document.createElement("span");
        badge.textContent=pct(v.cu/(v.cu+v.co),0)+" of days covered";
        title.append(badge);
      }
      fig.prepend(title);
      // Keep the text to opposite sides of the markers when the two values are close.
      const marks=fig.querySelectorAll(".mark"),labels=fig.querySelectorAll(".mark-label");
      if(marks.length!==2||labels.length!==2)return;
      const xs=Array.from(marks,m=>Number(m.getAttribute("x1")));
      const w=fig.querySelector("svg").viewBox.baseVal.width;
      const left=xs[0]<xs[1]?0:1;
      if(xs[left]<80||xs[1-left]>w-80)return;
      labels.forEach((label,i)=>{
        const dx=i===left?-1:1;
        const guide=document.createElementNS("http://www.w3.org/2000/svg","path");
        const top=Number(marks[i].getAttribute("y1"));
        guide.setAttribute("d",`M${xs[i]+dx*14} 17 Q${xs[i]} 17 ${xs[i]} ${top}`);
        guide.setAttribute("class","marker-guide");
        guide.setAttribute("stroke",i===0?"var(--b)":"var(--muted)");
        label.before(guide);
        label.setAttribute("x",xs[i]+dx*14);
        label.setAttribute("text-anchor",i===left?"end":"start");
        label.setAttribute("y","14");
      });
    });
  }
  function run(root,find){
    const el=root.querySelector("[data-lab]");if(!el)return;
    lastFind=find||lastFind;
    const l=lastFind(el.dataset.lab);if(!l?.lab)return;
    const out=el.querySelector(".lab-out"),v=read(el,l);
    for(const x of l.lab.inputs){
      const wrap=el.querySelector(`[data-field="${x.id}"]`),input=el.querySelector(`[data-in="${x.id}"]`);
      if(x.when&&wrap){const on=isOn(x,v);input.disabled=!on;wrap.classList.toggle("is-off",!on);
        wrap.querySelector(".when").textContent=on?"":"Only used when "+Object.entries(x.when).map(([k,val])=>{const s=l.lab.inputs.find(i=>i.id===k);const o=s?.options?.find(o=>String(Array.isArray(o)?o[0]:o)===String([val].flat()[0]));return (Array.isArray(o)?o[1]:o)||val;}).join(", ")+" is chosen";}
      if(input?.type==="range")wrap.querySelector("output").textContent=f(Number(input.value),4);
    }
    // Highlight a preset that matches the current values.
    el.querySelectorAll("[data-preset]").forEach(b=>{const p=l.lab.presets[b.dataset.preset][1];b.setAttribute("aria-pressed",String(Object.entries(p).every(([k,val])=>String(v[k])===String(val))));});
    cw=Math.max(260,Math.floor(out.clientWidth||560));limits={};
    let html;
    try{html=l.lab.run(v);if(typeof html!=="string")throw new Error("the experiment returned no output");}
    catch(e){console.error(e);html=note("This combination can’t be computed. "+esc(e.message),"warn");}
    // Keep the lead diagram (and its one-line reading) next to the controls; detail goes below on phones.
    const tmp=document.createElement("div");tmp.innerHTML=html;
    const banner=el.querySelector(".lesson-result");
    if(banner){
      banner.replaceChildren();
      el.querySelectorAll('input[type="range"]').forEach(input=>{
        const span=Number(input.max)-Number(input.min);
        input.style.setProperty("--fill",100*(Number(input.value)-Number(input.min))/span+"%");
      });
      if(l.id==="start-1")presentBakery(banner,tmp,v);
      if(l.id==="start-2")presentBaseline(banner,tmp,v);
      if(l.id==="start-3")presentBreak(banner,tmp,v);
      // Other illustrated lessons lead with the lab's one-line reading, or its warning when the inputs fail.
      if(banner.classList.contains("reading-result")&&tmp.firstElementChild?.matches(".viz-read,.lab-note"))banner.append(tmp.firstElementChild);
    }
    const kids=[...tmp.children],k=kids.findIndex(x=>x.matches(".lab-figure,.viz,.viz-pair"));
    const more=el.querySelector(".lab-more");more.replaceChildren();
    if(k>=0&&k<kids.length-1)more.append(...kids.slice(k+1));
    out.replaceChildren(...tmp.childNodes);
    for(const [k,max] of Object.entries(limits)){const input=el.querySelector(`[data-in="${k}"]`);if(input){input.max=max;if(Number(input.value)>max){input.value=max;}}}
  }
  // Two diagrams side by side when there is room (each drawn at its real half width), stacked otherwise.
  function pair(fa,fb){
    const full=cw,two=full>=560;if(two)cw=Math.floor((full-14)/2);
    let A,B;try{A=fa();B=fb();}finally{cw=full;}
    return `<div class="viz-pair${two?"":" stack"}">${A}${B}</div>`;
  }
  // Let a lab cap a stepper at the length of its data (for example, the number of list items).
  const limit=(id,max)=>{limits[id]=max;};
  function apply(root,i){
    const el=root.querySelector("[data-lab]");if(!el||!lastFind)return;
    const l=lastFind(el.dataset.lab),p=l?.lab?.presets?.[i];if(!p)return;
    stop();set(el,l,p[1]);el.querySelector(".lab-controls").dispatchEvent(new Event("input",{bubbles:true}));
  }
  function reset(root){
    const el=root.querySelector("[data-lab]");if(!el||!lastFind)return;
    const l=lastFind(el.dataset.lab);stop();
    set(el,l,Object.fromEntries(l.lab.inputs.map(x=>[x.id,initial(x)])));
    el.querySelector(".lab-controls").dispatchEvent(new Event("input",{bubbles:true}));
  }
  function nudge(input,dir){
    const st=Number(input.step)||1,min=Number(input.min),max=Number(input.max),v=Number(input.value);
    const next=clamp(Math.round((v+dir*st)/st)*st,min,max);
    if(next===v)return false;input.value=next;input.dispatchEvent(new Event("input",{bubbles:true}));return true;
  }
  document.addEventListener("click",e=>{
    const lab=e.target.closest("[data-lab]");if(!lab)return;
    const p=e.target.closest("[data-preset]"),r=e.target.closest("[data-reset]"),pl=e.target.closest("[data-play]"),st=e.target.closest("[data-step]");
    if(p)apply(document,Number(p.dataset.preset));
    else if(r)reset(document);
    else if(st){stop();nudge(st.parentElement.querySelector("input"),Number(st.dataset.step));}
    else if(pl){
      const on=pl.getAttribute("aria-pressed")==="true";stop();if(on)return;
      const input=lab.querySelector(`[data-in="${pl.dataset.play}"]`);
      if(Number(input.value)>=Number(input.max)){input.value=input.min;input.dispatchEvent(new Event("input",{bubbles:true}));}
      pl.setAttribute("aria-pressed","true");pl.textContent="❚❚ Pause";
      const slow=matchMedia("(prefers-reduced-motion: reduce)").matches;
      timer=setInterval(()=>{if(!input.isConnected||!nudge(input,1))stop();},slow?1100:700);
    }
  });
  document.addEventListener("input",e=>{if(e.isTrusted&&e.target.closest("[data-lab]"))stop();},true);
  let rs;addEventListener("resize",()=>{clearTimeout(rs);rs=setTimeout(()=>{if(lastFind)run(document);},150);});
  return {esc,f,pct,clamp,sum,mean,softmax,erf,cdf,pdf,invNorm,wilson,stats,note,bars,table,grid,plot,plane,V,W,pair,limit,view,run,apply,reset,stop};
})();
