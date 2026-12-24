const lessons=catalog.flatMap(m=>m.lessons);
const unit=id=>catalog.find(m=>m.id===id);
const lesson=id=>lessons.find(l=>l.id===id);
const fresh=()=>({profile:null,done:{},attempts:{},notes:{},saved:[],drafts:{},projects:{},resume:"",minutes:{},milestones:{}});
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function route(s){
  return paths[s.profile?.goal || "AI engineering"].split(" ").map(unit);
}
function blocks(s){
  return route(s).flatMap(m=>[...m.lessons,{id:m.id,unit:m.id,name:m.project,project:true,minutes:60}]);
}
function complete(s,b){
  return b.project ? !!s.projects[b.id] : !!s.done[b.id];
}
function recommendation(s){
  const pending=blocks(s).filter(b=>!complete(s,b));
  const first=pending[0];
  if(!first)return null;
  const resume=pending.find(b=>b.id===s.resume && b.unit===first.unit);
  const review=pending.find(b=>b.unit===first.unit && s.attempts[b.id]?.misses);
  const next=review || resume || first;
  const why=review?"Review the example and retry the check you missed.":resume?"Finish the activity you started.":next.project?"Put your three checks to work in a project.":"Practise this skill for your next project, “"+unit(next.unit).project+"”.";
  return {...next,why};
}
// Pack 15-minute exercises and project milestones into the next available days.
// Credits already logged today count against today's capacity.
function schedule(s,today=new Date()){
  const {days,minutes}=s.profile;
  if(!days.some(i=>Number.isInteger(i)&&i>=0&&i<=6) || ![15,30,45,60,90,120].includes(minutes))throw Error("Choose a study day and at least 15 minutes.");
  const next=recommendation(s);
  if(!next)return [];
  const queue=[next,...blocks(s).filter(b=>b.id!==next.id&&!complete(s,b))];
  const rows=[],d=new Date(today);
  let left=0;
  for(const b of queue){
    let remaining=b.minutes-(b.project?(s.milestones[b.id]||0)*15:0);
    while(remaining){
      while(!left){
        if(rows.length)d.setDate(d.getDate()+1);
        while(!days.includes(d.getDay()))d.setDate(d.getDate()+1);
        const date=dateKey(d);
        left=Math.max(0,minutes-(s.minutes[date]||0));
        rows.push({date,items:[]});
      }
      const n=Math.min(left,remaining,b.project?15:remaining);
      const stage=["Plan","Build","Test","Reflect"][(b.minutes-remaining)/15];
      rows.at(-1).items.push({...b,stage:b.project?stage:"",minutes:n});
      remaining-=n;
      left-=n;
    }
  }
  return rows.filter(r=>r.items.length);
}
function credit(s,n){
  const k=dateKey(new Date());
  s.minutes[k]=(s.minutes[k]||0)+n;
}
