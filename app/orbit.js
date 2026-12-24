// Project a bundle of thin strands around a three-lobed space curve.
// Bake the detailed glow once per size, then move just the light pulses.
const Orbit = (() => {
  let dispose=()=>{};
  function mount(canvas){
    dispose();
    if(!canvas)return;
    const ctx=canvas.getContext("2d"), still=matchMedia("(prefers-reduced-motion: reduce)");
    const tau=2*Math.PI, cos=Math.cos,sin=Math.sin;
    const base=document.createElement("canvas"), ink=base.getContext("2d");
    let size=0, frame=0, visible=false;
    function project(t,a,r){
      const w=2*t+.36, v=3*t+.62;
      const radius=108+42*cos(v)+r*cos(a+t*3);
      const x=radius*cos(w), y=radius*sin(w), z=48*sin(v)+r*sin(a+t*3);
      const depth=y*.44+z*.9, scale=530/(530-depth);
      return [205+x*scale,205+(y*.9-z*.44)*scale,depth];
    }
    function glow(c,x,y,r,color,power){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,"rgba("+color+","+power+")");
      g.addColorStop(1,"rgba("+color+",0)");
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    function bake(){
      size=Math.min(1600,Math.ceil(canvas.clientWidth*Math.min(3,Math.max(1.5,devicePixelRatio))));
      if(!size)return;
      canvas.width=canvas.height=base.width=base.height=size;
      ink.setTransform(size/410,0,0,size/410,0,0);
      ink.globalCompositeOperation="lighter";
      let seed=482;
      function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
      glow(ink,204,200,193,"4,66,177",.39);
      for(let i=0;i<360;i++){
        const x=random()*410,y=random()*410,r=random()**4*1.5+.35;
        ink.fillStyle="rgba(132,210,255,"+(random()*.67+.11)+")";
        ink.fillRect(x,y,r,r);
      }
      for(let i=0;i<94;i++){
        const a=tau*i/94,r=18+9*sin(5*a)+random()*2;
        for(let j=0;j<460;j++){
          const t=tau*j/460;
          const [x,y,z]=project(t,a,r);
          const d=(z+115)/230, shine=(.55+.45*cos(a*2+t*6))**2;
          if(i%6===0){
            const [u,v]=project(t+tau/460,a,r);
            ink.beginPath();ink.moveTo(x,y);ink.lineTo(u,v);
            ink.strokeStyle="rgba(25,147,255,"+(.05+.36*d)+")";
            ink.lineWidth=.55;ink.stroke();
          }
          if(j%2!==0)continue;
          const dot=.45+d*.7+shine*.28;
          ink.fillStyle="rgba("+Math.round(12+shine*95)+","+Math.round(106+shine*95)+",255,"+(.13+d*.55)+")";
          ink.fillRect(x,y,dot,dot);
          if(random()>.955){
            const k=30*random();
            ink.fillRect(x+k*(random()-.5),y+k*(random()-.5),.95,.95);
          }
          if(i%10===0&&j%8===0)glow(ink,x,y,14,"0,89,255",.08);
        }
      }
      paint(0);
    }
    function paint(time){
      if(!size)return;
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size);
      ctx.drawImage(base,0,0);
      ctx.setTransform(size/410,0,0,size/410,0,0);
      ctx.globalCompositeOperation="lighter";
      for(let i=0;i<12;i++){
        const a=tau*i/12,t=time*.00024+i*2.4;
        const [x,y,z]=project(t,a,18+9*sin(a*5));
        glow(ctx,x,y,14,"37,144,255",.52);
        glow(ctx,x,y,4,"110,222,255",.99);
        ctx.fillStyle="white";ctx.beginPath();ctx.arc(x,y,1.2+z/160,0,tau);ctx.fill();
      }
      ctx.globalCompositeOperation="source-over";
    }
    let last=0;
    function tick(t){
      if(t-last>30){paint(t);last=t;}
      frame=requestAnimationFrame(tick);
    }
    function update(){
      cancelAnimationFrame(frame);
      if(visible&&!still.matches&&!document.hidden)frame=requestAnimationFrame(tick);
      else paint(0);
    }
    const ro=new ResizeObserver(bake),io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;update();});
    ro.observe(canvas);io.observe(canvas);
    still.addEventListener("change",update);document.addEventListener("visibilitychange",update);
    dispose=()=>{cancelAnimationFrame(frame);ro.disconnect();io.disconnect();still.removeEventListener("change",update);document.removeEventListener("visibilitychange",update);dispose=()=>{};};
  }
  return {mount};
})();
