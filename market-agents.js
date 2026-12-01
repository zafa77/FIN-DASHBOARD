(()=>{
'use strict';
const root=document.getElementById('zafa-agents');if(!root)return;
const $=s=>root.querySelector(s),text=(p,tag,v)=>{const e=document.createElement(tag);e.textContent=v;p.append(e);return e};
let busy=false;
async function refresh(){if(busy)return;busy=true;try{
 const r=await fetch('./data/agent_report.json?v='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('Raport indisponibil');
 const j=await r.json();if(j.version!==1||!Array.isArray(j.agents)||!j.supervisor)throw Error('Raport invalid');
 const stamp=Date.parse(j.generatedAt),age=(Date.now()-stamp)/3600000;
 const stale=!Number.isFinite(age)||age<0||age>4;
 $('.za-report-title').textContent=stale?'Raport vechi · fără concluzie curentă':j.supervisor.summary;
 $('.za-report-meta').textContent=(j.mode==='hybrid'?'AI + reguli validate':'Reguli automate · LLM neactivat sau indisponibil')+' · '+j.supervisor.ready+'/'+j.supervisor.total+' module disponibile · '+j.generatedAt;
 $('.za-report-execution').textContent=j.supervisor.execution;
 const grid=$('.za-agent-grid');grid.replaceChildren();
 for(const a of j.agents){
  const card=text(grid,'article','');card.className='zgi-card';card.style.setProperty('--agent','#789fc1');
  text(card,'h4',a.name);text(card,'small',a.status==='ready'&&!stale?(a.mode==='llm_selected'?'AI · selecție verificată':'Analiză prin reguli'):'Date insuficiente / raport vechi');
  for(const f of a.facts||[]){const e=text(card,'p',f.label+': '+Number(f.value).toLocaleString('ro-RO')+' '+f.unit+' · '+f.asOf+' · '+f.source+(f.usable?'':' · neutilizat'));if(!f.usable)e.style.opacity='.6'}
  if(!stale)for(const n of a.notes||[])text(card,'p',n.text);
 }
 }catch(e){$('.za-report-title').textContent='Raport indisponibil';$('.za-report-meta').textContent='Nu afișăm o concluzie fără date validate.';$('.za-agent-grid').replaceChildren();}finally{busy=false}}
$('.za-agent-refresh').addEventListener('click',refresh);refresh();setInterval(()=>{if(!document.hidden)refresh()},300000);
})();
