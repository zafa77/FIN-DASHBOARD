(()=>{
'use strict';
const $=id=>document.getElementById(id),root=$('overview');if(!root)return;
const pages={overview:['overview','bias-center','economic-calendar'],'quant-monitor':['quant-monitor'],heatmap:['heatmap','contributie'],macro:['macro'],cftc:['cftc'],'zafa-intelligence':['zafa-intelligence'],instalare:['instalare']};
const names={overview:'Overview','quant-monitor':'Quant Monitor',heatmap:'Market & Sectors',macro:'Macro & Risk',cftc:'Institutional Flow','zafa-intelligence':'Global Intelligence',instalare:'Data & Settings'};
const links=[...document.querySelectorAll('[data-zt-page]')];let current='';
function route(scroll=true){
 const raw=location.hash.slice(1);const target=document.getElementById(raw);
 // Dragon Dynasty home: empty hash, #acasa or any landing anchor (#dy-*) shows the cinematic home instead of a workspace.
 const home=$('dy-home'),wrap=document.querySelector('.wrap'),isHome=!!home&&(!raw||raw==='acasa'||raw.startsWith('dy-')||(target&&home.contains(target)));
 if(home){home.hidden=!isHome;if(wrap)wrap.hidden=isHome}
 if(isHome){document.body.dataset.ztWorkspace='home';for(const a of links){if(a.dataset.ztPage==='home')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}if(scroll&&current!=='home'&&raw!=='acasa'&&!raw.startsWith('dy-')&&typeof window.scrollTo==='function')window.scrollTo(0,0);if(scroll&&raw==='acasa'&&typeof window.scrollTo==='function')window.scrollTo(0,0);current='home';window.requestAnimationFrame?.(()=>window.dispatchEvent(new Event('resize')));return}
 const workspace=raw==='np-earth-map'||(target&&$('np-earth-map')?.contains(target))?'earth':raw==='np-world'||(target&&$('np-world')?.contains(target))?'world':null;
 const page=workspace?'zafa-intelligence':Object.keys(pages).find(p=>pages[p].includes(raw)||pages[p].some(id=>target&&$(id)?.contains(target)))||'overview';
 const activePage=workspace||page;document.body.dataset.ztWorkspace=activePage;
 for(const [p,ids] of Object.entries(pages))for(const id of ids){const el=$(id);if(el){el.hidden=p!==page;el.classList.add('zt-screen')}}
 for(const a of links){if(a.dataset.ztPage===activePage)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 $('zt-page-title').textContent=workspace==='earth'?'Earth Intelligence':workspace==='world'?'Dragon Atlas':names[page];const changed=current!==activePage;current=activePage;
 if(scroll&&changed&&typeof window.scrollTo==='function')window.scrollTo(0,0);
 if(raw==='economic-calendar')$('economic-calendar')?.querySelector('details')?.setAttribute('open','');
 if(scroll&&raw&&raw!==page&&!workspace&&target&&typeof target.scrollIntoView==='function')target.scrollIntoView({block:'start'});
 // Existing SVG/canvas charts and TradingView widgets may need resize after a hidden workspace is shown.
 window.requestAnimationFrame?.(()=>window.dispatchEvent(new Event('resize')));
}
window.addEventListener('hashchange',()=>route());route(false);
const num=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('ro-RO',{maximumFractionDigits:d,minimumFractionDigits:0}):'—';
const date=t=>typeof t==='string'?t.replace('T',' ').slice(0,16):'—';
const age=t=>typeof t==='string'?(Date.now()-Date.parse(t))/3600000:Infinity;
const fresh=(t,h)=>Number.isFinite(age(t))&&age(t)>=-0.1&&age(t)<=h;
/* The Capital.com check runs hourly 12-22 UTC on weekdays only: allow the overnight gap, and the weekend gap until Monday's first run. */
const cfdLimit=(now=new Date())=>{const d=now.getUTCDay(),h=now.getUTCHours();return d===6||d===0||(d===1&&h<14)?26+48:26};
const make=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!==undefined)e.textContent=t;return e};
function spark(svg,vals,color='#91b8e4'){
 if(!svg)return;svg.replaceChildren();let v=vals.filter(Number.isFinite);if(v.length<2)return;v=v.slice(-60);const lo=Math.min(...v),hi=Math.max(...v),span=hi-lo||1,w=180,h=34;
 const pts=v.map((x,i)=>[i*w/(v.length-1),h-3-(x-lo)/span*(h-6)]);
 const ns='http://www.w3.org/2000/svg',area=document.createElementNS(ns,'path'),line=document.createElementNS(ns,'polyline');area.setAttribute('d','M0 '+h+' L'+pts.map(x=>x.join(' ')).join(' L')+' L'+w+' '+h+' Z');area.setAttribute('fill',color);area.setAttribute('opacity','.09');line.setAttribute('points',pts.map(x=>x.join(',')).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke',color);line.setAttribute('stroke-width','1.4');line.setAttribute('vector-effect','non-scaling-stroke');svg.append(area,line)
}
function kpi(id,value,meta,status,values=[]){const e=$('zt-'+id);e.dataset.state=status;e.querySelector('strong').textContent=value;e.querySelector('small').textContent=meta;e.querySelector('.zt-status-dot').dataset.state=status;spark(e.querySelector('svg'),values,status==='warn'?'#e5b467':'#91b8e4')}
// The private session state is available in every workspace, without exposing the token.
const accessLink=make('a','zt-action zt-access-link','Acces CFD');accessLink.id='zt-cfd-access';
const accessDot=make('i','zt-status-dot');const accessLabel=make('span','','Acces CFD');accessLink.replaceChildren(accessDot,accessLabel);
const topActions=document.querySelector('.zt-top-actions');topActions?.prepend(accessLink);
const quotePanel=make('article','zt-panel zt-cfd-overview');quotePanel.id='zt-cfd-overview';
const quoteHead=make('div','zt-panel-head');quoteHead.append(make('h2','','Nasdaq · Capital.com DEMO'),make('small','','M5 închis · preț median bid/ask'));
const quoteGrid=make('div','zt-cfd-grid');
const quoteCells={};
for(const [id,title] of [['close','Ultimul close'],['change','Impuls 30 min'],['range','Range NY'],['regime','Regim experimental']]){
 const cell=make('div','zt-cfd-cell'),val=make('strong','','—'),desc=make('small','','Date indisponibile');
 cell.append(make('span','',title),val,desc);quoteGrid.append(cell);quoteCells[id]={val,desc}
}
const quoteFoot=make('div','zt-cfd-footer'),quoteInfo=make('span','','Conectează feedul numeric privat.'),quoteLink=make('a','zt-action','Quant Monitor');quoteFoot.append(quoteInfo,quoteLink);quotePanel.append(quoteHead,quoteGrid,quoteFoot);
root.querySelector('.zt-overview-grid')?.after(quotePanel);
function privateQuote(){
 const feed=window.ZafaCFD,c=feed?.status?.(),q=feed?.get?.(),quant=q?.quant,payload=feed?.chartData?.(),bars=payload?.bars||[],last=bars.at(-1),minutes=last?(Date.now()-last[0]-300000)/60000:Infinity;
 const current=!!last&&c?.connected&&payload.marketStatus==='TRADEABLE'&&minutes>=0&&minutes<=7;
 const ready=!!c?.privateMode&&!!c.connected&&!!last;
 accessLink.href=c?.privateMode?'#cfd-private-setup':'./private.html#quant-monitor';quoteLink.href=c?.privateMode?'#quant-monitor':'./private.html#quant-monitor';
 accessDot.dataset.state=current?'ok':c?.busy?'loading':'warn';
 accessLabel.textContent=!c?.privateMode?'Terminal privat':c?.busy?'CFD · verificare':current?'CFD · recent':ready?'CFD · conectat':c?.error?'CFD · eroare':'Conectează CFD';
 for(const item of Object.values(quoteCells)){item.val.textContent='—';item.desc.textContent='Date indisponibile';item.val.dataset.state='warn'}
 quoteGrid.hidden=!c?.privateMode;
 if(!ready){quoteInfo.textContent=!c?.privateMode?'Deschide terminalul privat pentru date numerice CFD.':c?.error?'Conexiune indisponibilă · '+c.error:'Introdu ACCESS_TOKEN o singură dată în sesiunea curentă.';return}
 quoteCells.close.val.textContent=num(last[4],2);quoteCells.close.desc.textContent='Bară '+date(new Date(last[0]+300000).toISOString())+' UTC';quoteCells.close.val.dataset.state=current?'ok':'warn';
 const tail=bars.slice(-7),continuous=tail.length===7&&tail.every((b,i)=>!i||b[0]-tail[i-1][0]===300000);
 if(current&&continuous){const delta=100*(last[4]/tail[0][4]-1);quoteCells.change.val.textContent=(delta>0?'+':'')+num(delta,2)+'%';quoteCells.change.desc.textContent='6 intervale M5 consecutive';quoteCells.change.val.dataset.state='ok'}
 const rth=quant?.sessions?.rth,checkpoint=rth?.path?.at(-1),checkpointAge=rth?(Date.now()-Date.parse(rth.dataAsOf))/60000:Infinity;
 if(current&&checkpoint&&checkpointAge>=0&&checkpointAge<=7){quoteCells.range.val.textContent=num(checkpoint[2],2)+'%';quoteCells.range.desc.textContent='De la 09:30 NY · checkpoint recent';quoteCells.range.val.dataset.state='ok'}
 else if(checkpoint){quoteCells.range.desc.textContent='Sesiune încheiată / checkpoint vechi'}
 const m=q?.momentum;if(current&&m){quoteCells.regime.val.textContent=m.regime==='trend directional'?'Trend':m.regime==='range / choppy'?'Range':'Tranziție';quoteCells.regime.desc.textContent='Efficiency ratio '+num(m.efficiency,2)+' · reguli nevalidate';quoteCells.regime.val.dataset.state='ok'}
 else quoteCells.regime.desc.textContent='Disponibil în sesiunea NY cu ≥13 bare consecutive';
 quoteInfo.textContent=(current?'Date recente':'Date vechi sau piață închisă')+' · '+Math.max(0,Math.round(minutes))+' min · '+payload.marketStatus+' · fără cotații publice';
}
let snapshot={},busy=false;
const get=async name=>{try{const r=await fetch('./data/'+name+'?v='+Date.now(),{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});return r.ok?await r.json():null}catch{return null}};
function healthRows(rows,target){if(!target)return;target.replaceChildren();for(const r of rows){const row=make('div','zt-health-row');const left=make('div');const dot=make('i','zt-status-dot');dot.dataset.state=r.state;left.append(dot,document.createTextNode(' '));left.append(make('b','',r.name),make('small','',r.info));const right=make('span','',r.label);row.append(left,right);target.append(row)}}
function cfdState(){const c=window.ZafaCFD?.status?.(),q=window.ZafaCFD?.get?.().quant,minutes=q?.providerAsOf?age(q.providerAsOf)*60:Infinity;
 if(!c?.privateMode){const verified=c?.health?.connected&&fresh(c.health.checkedAt,cfdLimit());return {name:'Capital.com CFD',state:verified?'ok':'warn',label:verified?'API verificat · privat':c?.health?'Verificare veche / eroare':'Status neconfirmat',info:c?.health?'GitHub · '+date(c.health.checkedAt)+' UTC · fără prețuri publice':'Feed numeric privat, separat de TradingView'}}
 return {name:'Capital.com CFD',state:c?.connected&&q?.marketStatus==='TRADEABLE'&&minutes>=0&&minutes<=7?'ok':'warn',label:c?.error?'Eroare conexiune':!c?.configured?'Necesită token':!c?.connected?'Verificare / indisponibil':q?.marketStatus!=='TRADEABLE'?'Piață închisă / neconfirmată':minutes>7?'Date vechi':'Date recente',info:q?.providerAsOf?'Bară '+date(q.providerAsOf)+' UTC':'Feed numeric privat, separat de TradingView'}}
function drawHealth(){
 const {alt,report,macro,vix,cot}=snapshot;const feeds=alt?.feeds||{},errors=alt?.errors||{};
 const source=(id,name,max)=>{const f=feeds[id],ok=f&&fresh(f.asOf,max)&&!errors[id];return {name,state:ok?'ok':'warn',label:ok?'Date disponibile':errors[id]?(f&&fresh(f.asOf,max*6)?'Date păstrate · ultima actualizare a eșuat':'Indisponibil / eroare'):'Date lipsă / vechi',info:f?date(f.asOf)+' · '+(id==='orbit'?'VIIRS NOAA-20':id==='energy'?'US48 orar':'ultima observație'):'Fără observație validă'}};
 const ai=report?.agents?.filter(a=>a.mode==='llm_selected'&&a.status==='ready').length||0,reportOK=fresh(report?.generatedAt,4);
 const rows=[source('orbit','NASA FIRMS',8),source('energy','EIA',12),{name:'Groq AI',state:ai&&reportOK?'ok':'warn',label:ai&&reportOK?ai+' agenți AI':'Neconfirmat',info:report?.generatedAt?date(report.generatedAt)+' UTC · '+(report.model||'reguli'):'Raport indisponibil'},cfdState(),
 {name:'Macro oficial',state:macro&&Object.keys(macro.warnings||{}).length===0?'ok':'warn',label:macro?Object.keys(macro.warnings||{}).length?'Actualizare parțială':'Colectat':'Indisponibil',info:macro?.updatedAt?date(macro.updatedAt)+' UTC':'BLS / Fed / FRED'},
 source('maritime','IMF PortWatch',336),source('official','Fed Watch',3),source('weather','NOAA / NWS',3),source('news','GDELT',3),source('shortvolume','FINRA',168),source('passengers','TSA',240),source('contracts','USAspending',1080),
 {name:'Cboe VIX',state:fresh(vix?.asOf,144)?'ok':'warn',label:fresh(vix?.asOf,144)?'Închidere disponibilă':'Date vechi / lipsă',info:date(vix?.asOf)}, {name:'CFTC',state:fresh(cot?.asOf,360)?'ok':'warn',label:fresh(cot?.asOf,360)?'Raport disponibil':'Date vechi / lipsă',info:date(cot?.asOf)}, {name:'TradingView',state:'warn',label:'Afișare externă',info:'Widget; latența depinde de broker, fără acces numeric'}];
 privateQuote();healthRows(rows.slice(0,5),$('zt-health'));healthRows(rows,$('zt-health-full'));$('zt-quant-short').textContent=rows[3].label+' · '+rows[3].info;
}
function reportView(report){
 const valid=fresh(report?.generatedAt,4),agents=Array.isArray(report?.agents)?report.agents:[],ai=agents.filter(a=>a.status==='ready'&&a.mode==='llm_selected').length;
 kpi('ai',valid?num(ai,0)+' / '+num(agents.length,0):'—',valid?num(ai,0)+' module cu AI din '+num(agents.length,0)+' · '+(report.supervisor?.ready??'—')+' au date · '+date(report.generatedAt)+' UTC':'Raport vechi / indisponibil',valid&&ai?'ok':'warn');
 $('zt-context').textContent=valid?report.supervisor?.summary||'Context indisponibil':'Raport vechi sau indisponibil';
 $('zt-context-meta').textContent=valid?(report.supervisor?.ready??'—')+' din '+agents.length+' module au date ('+ai+' cu AI) · '+date(report.generatedAt)+' UTC · fără semnal de execuție':'Nu se afișează concluzii curente din date expirate.';
 const fac=$('zt-context-factors');fac.replaceChildren();if(valid){for(const [dir,items] of [['positive',report.supervisor?.positive],['negative',report.supervisor?.negative]])for(const value of (items||[]).slice(0,3)){const row=make('div','zt-factor');row.dataset.direction=dir;row.append(make('i'),make('span','',value));fac.append(row)}if(!fac.children.length)fac.append(make('div','zt-factor','Fără factori direcționali confirmați.'));}
 const list=$('zt-agent-status');if(list){list.replaceChildren();for(const a of agents){const row=make('div','zt-agent-state'),dot=make('i','zt-status-dot');dot.dataset.state=valid&&a.status==='ready'?'ok':'warn';row.append(dot,make('span','',a.name),make('small','',valid&&a.status==='ready'?(a.mode==='llm_selected'?'AI':'Rules'):'Lipsă'));row.title=valid&&a.status==='ready'?'Ultima analiză publicată, nu agent activ continuu':'Date vechi sau insuficiente';list.append(row)}}
 matrix(report?.correlations||[]);
}
function matrix(rows){
 const el=$('zt-correlation-matrix');if(!el)return;el.replaceChildren();rows=rows.filter(c=>Number.isFinite(c.r)&&Math.abs(c.r)<=1&&c.n>=20);if(!rows.length){el.append(make('p','','Istoric comun insuficient.'));return}
 const names=[...new Set(rows.flatMap(r=>[r.a,r.b]))],short=n=>n==='Nasdaq-100 cash index'?'NDX cash':n==='DXY indicativ'?'DXY*':n;
 const table=make('table','zt-matrix'),thead=make('thead'),tr=make('tr');tr.append(make('th','','Pearson'));for(const n of names)tr.append(make('th','',short(n)));thead.append(tr);table.append(thead);const body=make('tbody');
 for(const a of names){const row=make('tr');row.append(make('th','',short(a)));for(const b of names){const c=rows.find(x=>x.a===a&&x.b===b||x.a===b&&x.b===a),value=a===b?1:c?.r;const cell=make('td','',Number.isFinite(value)?(value>0?'+':value<0?'−':'')+Math.abs(value).toFixed(2).replace('.',','):'—');if(Number.isFinite(value)){cell.style.background=value<0?'rgba(207,87,104,'+(.12+.65*Math.abs(value))+')':'rgba(72,155,140,'+(.12+.65*Math.abs(value))+')';cell.tabIndex=0;cell.title=c?'n='+c.n+' · '+c.start+' → '+c.end+' · '+c.sources.join(' / '):'Identitate';cell.setAttribute('aria-label',short(a)+' / '+short(b)+' '+cell.textContent+' '+cell.title)}row.append(cell)}body.append(row)}table.append(body);el.append(table);
}
function altView(alt){
 const el=$('zt-alt-intelligence');if(!el)return;el.replaceChildren();const fs=alt?.feeds||{},errors=alt?.errors||{};
 const specs=[
 ['orbit','Satellite thermal',8,f=>num(f.value,0),'detecții VIIRS / 24h',f=>num(f.frpMW,0)+' MW FRP cumulat · nu producție'],
 ['energy','US grid demand',12,f=>num(f.value/1000,1)+' GWh','cerere raportată în ora observată',()=> 'EIA-930 · US48'],
 ['maritime','Maritime trade',336,f=>num(f.value,0),'escale portuare raportate',f=>num(f.tankerCalls,0)+' escale petroliere · '+num(f.reportedPorts,0)+' porturi'],
 ['volcurve','Volatility curve',168,f=>num(f.value,2)+' pts','VIX3M minus VIX',()=> 'Cboe · maturități implicite'],
 ['passengers','US aviation activity',240,f=>num(f.value,0),'verificări TSA / zi',()=> 'Nu reprezintă avioane în timp real'],
 ['contracts','Federal contracts',1080,f=>num(f.value,0),'acțiuni în eșantionul top 100',f=>num(f.totalSampleUSD/1e9,2)+' mld. USD · eșantion, nu total'],
 ['weather','Weather risk',3,f=>num(f.value,0),'alerte severe / extreme active',()=> 'NOAA · SUA'],
 ['official','Fed watch',3,f=>num(f.value,0),'comunicate în ultimele 24h',f=>'Ultimul: '+date(f.latestPublication)],
 ['attention','Public attention',96,f=>num(f.items?.[0]?.ratio,2)+'×','față de mediana ultimelor 14 zile',f=>f.items?.[0]?.name||'Wikimedia']
 ];
 for(const [id,title,h,format,unit,desc] of specs){const f=fs[id],ok=f&&fresh(f.asOf,h)&&!errors[id];const card=make('article','zt-alt-card'),heading=make('div','zt-panel-head');heading.append(make('h3','',title));const dot=make('i','zt-status-dot');dot.dataset.state=ok?'ok':'warn';heading.append(dot);card.append(heading,make('strong','',f?format(f):'—'),make('small','',unit),make('p','',f?desc(f):'Sursă indisponibilă'),make('small','',(ok?'Observație: ':'Neconfirmat / vechi: ')+date(f?.asOf)));
 if(f?.history?.length){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 180 34');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');spark(svg,f.history.map(x=>x[1]));card.append(svg)}
 if(Array.isArray(f?.items)&&f.items.length){const d=make('details'),sum=make('summary','','Detalii sursă');d.append(sum);for(const item of f.items.slice(0,8)){const r=make('div','zt-alt-detail');let value=Number.isFinite(item.amountUSD)?num(item.amountUSD/1e6,1)+' mil. USD':Number.isFinite(item.ratio)?num(item.ratio,2)+'×':Number.isFinite(item.value)?num(item.value,2):Number.isFinite(item.count)?num(item.count,0):date(item.date);r.append(make('span','',item.name||item.title||'—'),make('span','',value));d.append(r)}card.append(d)}
 el.append(card)}
}
function draw(){
 const {vix,breadth,macro,report,alt}=snapshot,obs=vix?.observations||[],last=obs.at(-1),vok=fresh(last?.date,144);
 kpi('vix',num(last?.close,2),'Închidere Cboe · '+date(last?.date),vok?'ok':'warn',obs.map(x=>x.close));
 const br=Number.isFinite(breadth?.advances)&&breadth.covered>=95?100*breadth.advances/breadth.covered:NaN;const bok=Number.isFinite(br)&&fresh(breadth?.asOf,144);
 kpi('breadth',Number.isFinite(br)?num(br,1)+'%':'—',breadth?.asOf?num(breadth.advances,0)+' / '+num(breadth.covered,0)+' în creștere · '+date(breadth.asOf):'Închidere indisponibilă',bok?'ok':'warn');
 const y=macro?.fed,yok=fresh(y?.asOf,480)&&!macro?.warnings?.fed;kpi('yield',Number.isFinite(y?.upper)?num(y.upper,2)+'%':'—','Fed · '+date(y?.asOf)+(yok?'':' · neconfirmat'),yok?'ok':'warn',(y?.changes2y||[]).map(r=>r.upper));
 reportView(report);altView(alt);drawHealth();const ok=fresh(report?.generatedAt,13)&&fresh(alt?.checkedAt,9);/* agents run every 6 h; intelligence commits arrive 1-7 h apart */$('zt-overview-dot').dataset.state=ok?'ok':'warn';$('zt-overview-status').textContent=ok?'Raport publicat · '+date(report.generatedAt)+' UTC':'Verificare parțială / date expirate';
}
async function refresh(){if(busy)return;busy=true;$('zt-overview-dot').dataset.state='loading';$('zt-overview-status').textContent='Se verifică sursele publicate';try{const [alt,report,macro,vix,breadth,cot,sectors,weights]=await Promise.all(['intelligence.json','agent_report.json','macro_indicators.json','vix_30d.json','ndx_breadth.json','cot_tff.json','sector_performance.json','sector_weights.json'].map(get));snapshot={alt,report,macro,vix,breadth,cot,sectors,weights};draw();window.dispatchEvent(new CustomEvent('zafa-terminal-data',{detail:snapshot}))}finally{busy=false}}
function clock(){const str=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date());$('zt-ny-clock').textContent='NY '+str}
clock();setInterval(clock,1000);$('zt-refresh').addEventListener('click',()=>{refresh();document.querySelector('.zgi-refresh')?.click();document.querySelector('.za-agent-refresh')?.click();window.ZafaCFD?.refresh?.(true)});window.addEventListener('zafa-cfd-update',drawHealth);refresh();setInterval(()=>{if(!document.hidden)refresh()},300000);privateQuote();setInterval(()=>{if(!document.hidden)privateQuote()},15000);
})();
