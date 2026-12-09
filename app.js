const services = ['claude','codex'];
let live = {}, demo = false, offline = false;
const countdown = sec => {
  const d=Math.floor(sec/86400);
  return (d ? d+'д ' : '')+[Math.floor(sec/3600)%24,Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
};
const units = services.map((key,i)=>{
  const el=document.querySelector('template').content.firstElementChild.cloneNode(true);
  document.querySelector('#rig').append(el);
  const q=s=>el.querySelector(s);
  const name=i?'Codex':'Claude';
  q('.name').textContent=name;
  const summary=document.createElement('div');
  summary.className='quota-summary';q('.meter').after(summary);
  q('.vessel').setAttribute('aria-label','Показать лимиты '+name);
  const toggle=()=>{
    q('section').hidden=!q('section').hidden;
    for(const btn of [q('.vessel'),q('.detail')]) btn.setAttribute('aria-expanded',String(!q('section').hidden));
  };
  q('.vessel').onclick=q('.detail').onclick=toggle;
  q('input').value=i?74:98;
  q('input').oninput=()=>{if(q('input').value==='100')u.demoStart=Date.now()/1000;render();};
  const u={key,el,q,used:null,cool:false,progress:0};return u;
});
let demoReset;
function weeklyCoolingEnd(u,quota,week,now){
  const key='joint-cooldown-'+u.key;
  if(u.weekEnd===undefined){
    try{u.weekEnd=Number(localStorage.getItem(key))||0;}catch{u.weekEnd=0;}
  }
  let end=u.weekEnd;
  if(end<=now || (week && (week.used<100 || week.reset!==end)))end=0;
  if(quota?.used>=100 && week?.used>=100 && week.reset>quota.reset)end=week.reset;
  if(end!==u.weekEnd){
    u.weekEnd=end;
    try{if(end)localStorage.setItem(key,String(end));else localStorage.removeItem(key);}catch{}
  }
  return end;
}
document.querySelector('#mode').onclick=e=>{
  demo=!demo;for(const u of units)u.demoStart=Date.now()/1000; demoReset=Math.floor(Date.now()/1000)+4725;
  e.target.textContent=demo?'Демо · Вернуться к данным':'Проверить индикацию';
  e.target.setAttribute('aria-pressed',String(demo));render();
};
function render(){
  const now=Math.floor(Date.now()/1000);
  for(const u of units){
    const {q,el,key}=u;
    const snap=live[key]||{};
    if(demo && +q('input').value===100 && now>=u.demoStart+24)q('input').value=0;
    const quota=demo
      ? {label:'5 ч',used:+q('input').value,reset:+q('input').value===100?Math.ceil(u.demoStart+24):demoReset}
      : snap.windows?.find(w=>w.label==='5 ч' && w.reset>now);
    const week=demo?null:snap.windows?.find(w=>['7 дней','7 дн.'].includes(w.label) && w.reset>now);
    const weekEnd=demo?0:weeklyCoolingEnd(u,quota,week,now);
    const fiveEnd=quota?.used>=100?quota.reset:0;
    const reset=Math.max(weekEnd,fiveEnd);
    u.used=quota?.used??null;
    u.cool=reset>now;
    if(u.cool){
      let start=u.demoStart;
      if(!demo){
        const storageKey='cooldown-start-'+key;
        if(u.liveReset!==reset){
          let saved;
          try{saved=JSON.parse(localStorage.getItem(storageKey));}catch{}
          u.liveStart=saved?.reset===reset && Number.isFinite(saved.start)?saved.start:now;
          u.liveReset=reset;
          try{localStorage.setItem(storageKey,JSON.stringify({reset,start:u.liveStart}));}catch{}
        }
        start=u.liveStart;
      }
      u.progress=Math.max(0,Math.min(1,(now-start)/Math.max(1,reset-start)));
    }
    const tone=u.cool?'#83dbed':u.used===null?'#9ca9a7':u.used>=95?'#ff604f':u.used>=85?'#ff8b53':'#dda96b';
    el.style.setProperty('--accent',tone);
    el.dataset.state=u.cool?'cool':u.used===null?'idle':u.used>=85?'hot':'active';
    q('.vessel').style.setProperty('--power',String((u.used??0)/100));
    q('.phase').textContent=u.cool?'Охлаждение':u.used===null?'Нет показаний':u.used>=95?'Критический нагрев':u.used>=85?'Перегрев':u.used>=70?'Нагрев':'В работе';
    q('strong').textContent=u.cool?countdown(reset-now):u.used===null?'—':Math.floor(u.used)+'%';
    q('small').textContent=u.cool?'до сброса · '+(weekEnd>fiveEnd?'7 дней':'5 ч'):u.used===null?'нет данных за 5 ч':'расход · 5 ч';
    q('.meter i').style.width=Math.min(100,Math.max(0,u.used||0))+'%';
    const windows=[quota,week].filter(Boolean);
    const caption=w=>(w===week?'7 дней':'5 ч')+' · '+Math.floor(w.used)+'%';
    q('.quota-summary').textContent=windows.map(w=>caption(w)+' · сброс через '+countdown(Math.max(0,w.reset-now))).join('\n');
    q('.stamp').textContent=demo?'Демонстрация':offline?'Связь потеряна':snap.time?'Данные от '+new Date(snap.time).toLocaleString('ru',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Ожидание данных';
    q('label').hidden=!demo;
    q('section').textContent=windows.map(w=>caption(w)+' · сброс '+new Date(w.reset*1000).toLocaleString('ru',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})).join('\n') || 'Ожидаются данные о лимитах.';
    q('section').style.whiteSpace='pre-line';
  }
}
async function poll(){try{const r=await fetch('/status');if(!r.ok)throw Error();live=await r.json();offline=false;}catch{offline=true;}render();}
poll();setInterval(poll,10000);setInterval(render,1000);
startCorona(units);
