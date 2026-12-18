/* ZAFA Dragon Pulse · Evidence Matrix
 * Deterministic, documented rules over already-published ZAFA datasets (no extra requests).
 * Methodology: docs/DRAGON-PULSE.md. Not a forecast, not a trading signal, no 0-100 score.
 */
(function(){
'use strict';
const HOUR=3600000;
const PILLARS=[
 {id:'vol',name:'Volatilitate',glyph:'波',href:'#macro'},
 {id:'breadth',name:'Lățime piață',glyph:'廣',href:'#macro'},
 {id:'sectors',name:'Lideri sectoriali',glyph:'玉',href:'#heatmap'},
 {id:'positioning',name:'Poziționare',glyph:'忍',href:'#cftc'},
 {id:'macro',name:'Macro & politică',glyph:'帝',href:'#macro'},
 {id:'dollar',name:'Dolar indicativ',glyph:'銀',href:'#macro'}
];
const isNum=Number.isFinite;
// Date-only stamps are end-of-day observations; treat them as 21:00 UTC (after US close) for ageing.
function stamp(t){if(typeof t!=='string'||!t)return NaN;if(/^\d{4}-\d{2}$/.test(t)){const [y,m]=t.split('-').map(Number);return Date.UTC(y,m,0,23,59)}if(/^\d{4}-\d{2}-\d{2}$/.test(t))return Date.parse(t+'T21:00:00Z');return Date.parse(t)}
function ageHours(t,now){const s=stamp(t);return isNum(s)?(now-s)/HOUR:Infinity}
function classify(v,lo,hi,invert){ // value below lo / above hi
 if(!isNum(v))return 'missing';if(v>hi)return invert?'adverse':'supportive';if(v<lo)return invert?'supportive':'adverse';return 'neutral'}
const pct=(a,b)=>isNum(a)&&isNum(b)&&b!==0?100*(a/b-1):NaN;
const mean=a=>{const v=a.filter(isNum);return v.length?v.reduce((s,x)=>s+x,0)/v.length:NaN};
const fmt=(v,d=1,suf='')=>isNum(v)?v.toLocaleString('ro-RO',{maximumFractionDigits:d,minimumFractionDigits:d})+suf:'—';
const signed=(v,d=1,suf='')=>isNum(v)?(v>0?'+':'')+fmt(v,d,suf):'—';

function evaluate(snapshot,nowMs){
 const now=isNum(nowMs)?nowMs:Date.now(),s=snapshot||{},items=[];
 const add=(o)=>{const age=ageHours(o.asOf,now),fresh=isNum(age)&&age>=-24&&age<=o.maxAgeH;const direction=!isNum(o.value)?'missing':!fresh?'stale':o.direction;items.push(Object.assign({},o,{ageH:age,fresh:fresh&&isNum(o.value),direction}))};
 // --- Volatility (Cboe) ---
 const obs=(s.vix?.observations||[]).filter(r=>isNum(r?.close)&&typeof r.date==='string'),last=obs.at(-1);
 add({id:'vix-level',pillar:'vol',title:'Nivel VIX',value:last?.close,display:fmt(last?.close,2),asOf:last?.date,maxAgeH:120,source:'Cboe · închidere zilnică',
  rule:'< 16 favorabil · 16–22 neutru · > 22 advers',thresholds:[16,22],direction:classify(last?.close,16,22,true)});
 const prev5=obs.length>=6?obs.at(-6):null,vix5=pct(last?.close,prev5?.close);
 add({id:'vix-5d',pillar:'vol',title:'VIX · variație 5 ședințe',value:vix5,display:signed(vix5,1,'%'),asOf:last?.date,maxAgeH:120,source:'Cboe · '+(prev5?prev5.date+' → '+last.date:'istoric insuficient'),
  rule:'scădere > 10% favorabil · creștere > 10% advers',thresholds:[-10,10],direction:classify(vix5,-10,10,true)});
 const vc=s.alt?.feeds?.volcurve,vcItems=vc?.items||[],v3=vcItems.find(x=>x.name==='VIX3M')?.value,v1=vcItems.find(x=>x.name==='VIX')?.value,term=isNum(v3)&&isNum(v1)?v3-v1:NaN;
 add({id:'vix-term',pillar:'vol',title:'Structură la termen VIX3M − VIX',value:term,display:signed(term,2,' pts'),asOf:vc?.asOf,maxAgeH:168,source:'Cboe · VIX / VIX3M',
  rule:'> +0,5 contango favorabil · < −0,5 backwardation advers',thresholds:[-0.5,0.5],direction:classify(term,-0.5,0.5,false)});
 // --- Breadth (Nasdaq-100 EOD) ---
 const b=s.breadth,okCov=isNum(b?.covered)&&b.covered>=95,adv=okCov&&isNum(b.advances)?100*b.advances/b.covered:NaN,a50=okCov?b.above50Pct:NaN;
 add({id:'breadth-adv',pillar:'breadth',title:'NDX componente în creștere',value:adv,display:fmt(adv,0,'%'),asOf:b?.asOf,maxAgeH:120,source:'EOD · '+(okCov?b.advances+'/'+b.covered+' componente':'acoperire < 95'),
  rule:'> 60% favorabil · < 40% advers',thresholds:[40,60],direction:classify(adv,40,60,false)});
 add({id:'breadth-50',pillar:'breadth',title:'NDX peste media 50 zile',value:a50,display:fmt(a50,0,'%'),asOf:b?.asOf,maxAgeH:120,source:'EOD · tendință de participare',
  rule:'> 60% favorabil · < 40% advers',thresholds:[40,60],direction:classify(a50,40,60,false)});
 // --- Sector leadership (SPDR NAV, weights) ---
 const sec=s.sectors?.sectors||{},w=s.weights?.weights||{},keys=Object.keys(sec).filter(k=>isNum(sec[k]?.['1M']));
 const wsum=keys.reduce((t,k)=>t+(isNum(w[k])?w[k]:0),0),capRet=wsum>50?keys.reduce((t,k)=>t+(isNum(w[k])?w[k]*sec[k]['1M']:0),0)/wsum:NaN;
 const techRel=isNum(sec.XLK?.['1M'])&&isNum(capRet)?sec.XLK['1M']-capRet:NaN;
 add({id:'tech-rel',pillar:'sectors',title:'Tehnologie vs. SPX ponderat · 1M',value:techRel,display:signed(techRel,2,' pp'),asOf:s.sectors?.asOf,maxAgeH:120,source:'SPDR NAV XLK vs. medie ponderată 11 sectoare',
  rule:'> +1 pp favorabil Nasdaq · < −1 pp advers',thresholds:[-1,1],direction:classify(techRel,-1,1,false)});
 const def=mean(['XLP','XLU','XLV'].map(k=>sec[k]?.['1M'])),cyc=mean(['XLY','XLK','XLI','XLF'].map(k=>sec[k]?.['1M'])),rot=isNum(def)&&isNum(cyc)?cyc-def:NaN;
 add({id:'cyc-def',pillar:'sectors',title:'Ciclice − defensive · 1M',value:rot,display:signed(rot,2,' pp'),asOf:s.sectors?.asOf,maxAgeH:120,source:'XLY·XLK·XLI·XLF vs. XLP·XLU·XLV (medie simplă)',
  rule:'> +1,5 pp favorabil · < −1,5 pp rotație defensivă',thresholds:[-1.5,1.5],direction:classify(rot,-1.5,1.5,false)});
 // --- CFTC TFF (weekly positioning, not flows) ---
 const nq=(s.cot?.markets?.NQ?.observations||[]).filter(o=>typeof o?.date==='string'),cur=nq.at(-1),pr=nq.at(-2);
 for(const [id,key,label] of [['cot-lev','leveragedFunds','Leveraged Funds'],['cot-am','assetManagers','Asset Managers']]){
  const c=cur?.[key]?.netPctOI,p=pr?.[key]?.netPctOI,d=isNum(c)&&isNum(p)?c-p:NaN;
  const long3=(s.pos3?.[key]||[]).filter(isNum),hist=long3.length>=52?long3:nq.map(o=>o?.[key]?.netPctOI).filter(isNum),rank=isNum(c)&&hist.length>=8?100*hist.filter(x=>x<=c).length/hist.length:NaN;
  add({id,pillar:'positioning',title:'NQ '+label+' · net %OI săpt.',value:d,display:signed(d,1,' pp'),asOf:cur?.date,maxAgeH:24*12,source:'CFTC TFF · net '+fmt(c,1,'% OI')+(isNum(rank)?' · percentilă '+fmt(rank,0)+' din '+hist.length+' rapoarte'+(long3.length>=52?' (3 ani, ca în Positioning)':' (istoric scurt)'):''),
   rule:'creștere > 2 pp favorabil · scădere > 2 pp advers (poziționare săptămânală, nu flux)',thresholds:[-2,2],direction:classify(d,-2,2,false),extra:{net:c,rank,n:hist.length}});
 }
 // --- Macro: inflation and policy ---
 const cpi=s.macro?.cpi;
 add({id:'cpi-trend',pillar:'macro',title:'Inflație CPI a/a · direcție',value:cpi?.deltaPp,display:isNum(cpi?.yoy)?fmt(cpi.yoy,2,'%')+' ('+signed(cpi.deltaPp,2,' pp')+')':'—',asOf:cpi?.asOf,maxAgeH:24*80,source:'BLS · CPI-U NSA · '+(cpi?.asOf||'—'),
  rule:'scădere > 0,1 pp favorabil · creștere > 0,1 pp advers',thresholds:[-0.1,0.1],direction:classify(cpi?.deltaPp,-0.1,0.1,true)});
 const fed=s.macro?.fed,prevUp=fed?.previousRange?.upper,lastChange=fed?.lastPolicyChange,move=isNum(fed?.upper)&&isNum(prevUp)?fed.upper-prevUp:NaN,recent=ageHours(lastChange,now)<=24*365;
 add({id:'fed-move',pillar:'macro',title:'Fed · ultima modificare a țintei',value:move,display:isNum(move)?signed(move*100,0,' bp')+' · '+(lastChange||'—'):'—',asOf:fed?.asOf,maxAgeH:24*20,source:'NY Fed · interval țintă '+(isNum(fed?.lower)?fmt(fed.lower,2)+'–'+fmt(fed.upper,2)+'%':'—'),
  rule:'reducere în ultimele 12 luni favorabil · majorare advers · altfel neutru',thresholds:[0,0],direction:!isNum(move)?'missing':!recent||move===0?'neutral':move<0?'supportive':'adverse'});
 // --- Dollar (indicative ECB reconstruction, not ICE DXY) ---
 const dxy=s.macro?.dxy;
 add({id:'dxy-5d',pillar:'dollar',title:'DXY indicativ · 5 zile',value:dxy?.fiveDayPts,display:isNum(dxy?.value)?fmt(dxy.value,2)+' ('+signed(dxy.fiveDayPts,2,' pts')+')':'—',asOf:dxy?.asOf,maxAgeH:120,source:'ECB · formulă coș ICE · indicativ, nu oficial',
  rule:'scădere > 1 pt favorabil · creștere > 1 pt advers',thresholds:[-1,1],direction:classify(dxy?.fiveDayPts,-1,1,true)});

 const counts={supportive:0,adverse:0,neutral:0,stale:0,missing:0};for(const i of items)counts[i.direction]++;
 const freshN=items.filter(i=>i.fresh).length,coverage=items.length?freshN/items.length:0,S=counts.supportive,A=counts.adverse;
 let regime='mixed',label='Context mixt';
 if(coverage<0.5){regime='insufficient';label='Acoperire insuficientă'}
 else if(S-A>=3&&S>=2*A){regime='risk-on';label='Predominant favorabil riscului'}
 else if(A-S>=3&&A>=2*S){regime='risk-off';label='Predominant defensiv'}
 // Watch list: fresh numeric items within 20% of a threshold band edge.
 const watch=[];for(const i of items){if(!i.fresh||!Array.isArray(i.thresholds)||i.thresholds[0]===i.thresholds[1])continue;const [lo,hi]=i.thresholds,span=Math.max(Math.abs(hi-lo),1e-9);const near=Math.abs(i.value-lo)<=Math.abs(i.value-hi)?lo:hi,dist=Math.abs(i.value-near);if(dist/span<=0.2)watch.push({id:i.id,title:i.title,text:i.title+' '+i.display+' · la '+fmt(dist,2)+' de pragul '+fmt(near,near%1?1:0)+' (regulă: '+i.rule+')'})}
 const next=nextCftcRelease(now);watch.push({id:'cftc-next',title:'Raport CFTC',text:'Următorul raport CFTC TFF: de regulă vineri 15:30 New York · '+next});
 const pillars=PILLARS.map(p=>{const its=items.filter(i=>i.pillar===p.id);return Object.assign({},p,{items:its,supportive:its.filter(i=>i.direction==='supportive').length,adverse:its.filter(i=>i.direction==='adverse').length})});
 const supervisor=s.report?.supervisor,reportFresh=ageHours(s.report?.generatedAt,now)<=4;
 return {generatedAt:new Date(now).toISOString(),items,pillars,counts,coverage,freshN,regime,label,watch,
  crossCheck:reportFresh&&supervisor?{summary:supervisor.summary||'',positive:(supervisor.positive||[]).length,negative:(supervisor.negative||[]).length}:null};
}
function nextCftcRelease(now){
 // Next Friday in America/New_York; holiday shifts are not modelled (stated in UI).
 const fmtD=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 for(let d=0;d<8;d++){const t=now+d*86400000,parts=Object.fromEntries(fmtD.formatToParts(new Date(t)).map(p=>[p.type,p.value]));if(parts.weekday==='Fri'&&(d>0||Number(parts.hour)*60+Number(parts.minute)<15*60+30))return parts.year+'-'+parts.month+'-'+parts.day}
 return '—';
}

// ---------------- Rendering ----------------
if(typeof document==='undefined'){if(typeof module!=='undefined')module.exports={evaluate,nextCftcRelease,PILLARS};return}
const root=document.getElementById('overview');
if(typeof window!=='undefined')window.ZafaDragonPulse={evaluate};
if(!root)return;
const NS='http://www.w3.org/2000/svg';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const sv=(tag,attrs)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);return e};
const DIR_LABEL={supportive:'Favorabil',adverse:'Advers',neutral:'Neutru',stale:'Vechi',missing:'Lipsă'};
const panel=el('article','zt-panel dp-board');panel.id='dp-board';panel.setAttribute('aria-labelledby','dp-title');
const head=el('div','zt-panel-head'),h2=el('h2','','Dragon Pulse · Evidence Matrix');h2.id='dp-title';
const headMeta=el('small','dp-meta','Se așteaptă datele publicate');head.append(h2,headMeta);
const body=el('div','dp-body');
const ringWrap=el('div','dp-ring-wrap'),ring=sv('svg',{viewBox:'0 0 240 240',class:'dp-ring',role:'group','aria-label':'Inelul pilonilor Dragon Pulse'});ringWrap.append(ring);
const legend=el('div','dp-legend');legend.setAttribute('role','toolbar');legend.setAttribute('aria-label','Piloni');
const center=el('div','dp-center');const verdict=el('strong','dp-verdict','—'),tally=el('div','dp-tally'),coverage=el('small','dp-coverage','');center.append(verdict,tally,coverage);ringWrap.append(center);
const side=el('div','dp-side');
const filters=el('div','dp-filters');filters.setAttribute('role','toolbar');filters.setAttribute('aria-label','Filtrează dovezile');
const list=el('div','dp-list');list.setAttribute('role','list');
const lower=el('div','dp-lower'),watchBox=el('div','dp-watch'),gapBox=el('div','dp-gaps'),cross=el('p','dp-cross','');
lower.append(watchBox,gapBox);
side.append(filters,list);
const foot=el('p','dp-foot','Reguli deterministe, praguri publice în docs/DRAGON-PULSE.md · fiecare observație are aceeași greutate · nu este prognoză, probabilitate sau semnal de tranzacționare.');
const ringCol=el('div','dp-ring-col');ringCol.append(ringWrap,legend);body.append(ringCol,side);panel.append(head,body,lower,cross,foot);
const anchor=root.querySelector('.zt-overview-lower');if(anchor)anchor.before(panel);else root.append(panel);
let state={filter:'all',pillar:null,result:null};
const FILTERS=[['all','Toate'],['supportive','Favorabile'],['adverse','Adverse'],['neutral','Neutre'],['gaps','Lipsă / vechi']];
for(const [id,label] of FILTERS){const b=el('button','dp-filter',label);b.type='button';b.dataset.filter=id;b.setAttribute('aria-pressed',String(id==='all'));b.addEventListener('click',()=>{state.filter=id;state.pillar=null;render()});filters.append(b)}
function arc(cx,cy,r0,r1,a0,a1){const p=(r,a)=>[cx+r*Math.cos(a),cy+r*Math.sin(a)],L=a1-a0>Math.PI?1:0,[x0,y0]=p(r1,a0),[x1,y1]=p(r1,a1),[x2,y2]=p(r0,a1),[x3,y3]=p(r0,a0);return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r1} ${r1} 0 ${L} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r0} ${r0} 0 ${L} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`}
function drawRing(res){
 ring.replaceChildren();const cx=120,cy=120,gap=0.05,per=(2*Math.PI)/res.pillars.length;
 ring.append(sv('circle',{cx,cy,r:112,class:'dp-ring-halo'}),sv('circle',{cx,cy,r:66,class:'dp-ring-core'}));
 res.pillars.forEach((p,pi)=>{
  const a0=-Math.PI/2+pi*per+gap/2,a1=a0+per-gap,g=sv('g',{class:'dp-pillar','data-pillar':p.id,tabindex:'0',role:'button','aria-pressed':String(state.pillar===p.id),
   'aria-label':p.name+': '+p.supportive+' favorabile, '+p.adverse+' adverse din '+p.items.length});
  const n=Math.max(p.items.length,1),seg=(a1-a0)/n;
  p.items.forEach((it,k)=>{const path=sv('path',{d:arc(cx,cy,78,104,a0+k*seg+0.012,a0+(k+1)*seg-0.012),class:'dp-seg','data-dir':it.direction});const t=sv('title',{});t.textContent=it.title+' · '+DIR_LABEL[it.direction]+' · '+it.display;path.append(t);g.append(path)});
  const mid=(a0+a1)/2,lx=cx+92*Math.cos(mid),ly=cy+92*Math.sin(mid);const glyph=sv('text',{x:lx.toFixed(1),y:(ly+4).toFixed(1),class:'dp-glyph','text-anchor':'middle','aria-hidden':'true'});glyph.textContent=p.glyph;g.append(glyph);
  g.addEventListener('click',()=>{state.pillar=state.pillar===p.id?null:p.id;state.filter='all';render()});
  g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.dispatchEvent(new Event('click'))}});
  ring.append(g);
 });
}
function row(it){
 const r=el('div','dp-row');r.setAttribute('role','listitem');r.dataset.dir=it.direction;r.dataset.id=it.id;
 const pil=PILLARS.find(p=>p.id===it.pillar);
 const left=el('div','dp-row-main');const tag=el('span','dp-chip',DIR_LABEL[it.direction]);tag.dataset.dir=it.direction;
 left.append(tag,el('b','',it.title),el('small','',it.rule));
 const right=el('div','dp-row-val');right.append(el('strong','',it.display),el('small','',(it.asOf||'fără dată')+(it.fresh?'':' · neconfirmat')));
 const src=el('small','dp-row-src',it.source);
 const link=el('a','dp-drill',pil?pil.name+' ↗':'Detalii ↗');link.href=pil?.href||'#overview';
 r.append(left,right,src,link);return r;
}
function render(){
 const res=state.result;if(!res)return;
 for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.filter===state.filter&&!state.pillar));
 drawRing(res);
 legend.replaceChildren(...res.pillars.map(p=>{const b=el('button','dp-legend-item');b.type='button';b.dataset.pillar=p.id;b.setAttribute('aria-pressed',String(state.pillar===p.id));
  const sum=el('span','dp-legend-sum');const up=el('b','dp-up',String(p.supportive)),dn=el('b','dp-dn',String(p.adverse));sum.append(up,document.createTextNode(' fav · '),dn,document.createTextNode(' adv'));
  b.append(el('span','dp-legend-glyph',p.glyph),el('span','dp-legend-name',p.name),sum);b.title=p.supportive+' favorabile / '+p.adverse+' adverse din '+p.items.length;
  b.addEventListener('click',()=>{state.pillar=state.pillar===p.id?null:p.id;state.filter='all';render()});return b}));
 panel.toggleAttribute('data-has-pillar',!!state.pillar);verdict.textContent=res.label;verdict.dataset.regime=res.regime;panel.dataset.regime=res.regime;
 tally.replaceChildren();for(const k of ['supportive','adverse','neutral']){const t=el('span','dp-count');t.dataset.dir=k;t.append(el('b','',String(res.counts[k])),document.createTextNode(' '+DIR_LABEL[k].toLowerCase()));tally.append(t)}
 coverage.textContent='Acoperire '+res.freshN+'/'+res.items.length+' observații valide';
 let shown=res.items;if(state.pillar)shown=shown.filter(i=>i.pillar===state.pillar);else if(state.filter==='gaps')shown=shown.filter(i=>!i.fresh);else if(state.filter!=='all')shown=shown.filter(i=>i.direction===state.filter);
 list.replaceChildren(...(shown.length?shown.map(row):[el('p','dp-empty','Nicio observație în acest filtru.')]));
 watchBox.replaceChildren(el('h3','','De monitorizat'),...res.watch.slice(0,4).map(w=>el('p','',w.text)));
 const gaps=res.items.filter(i=>!i.fresh);gapBox.replaceChildren(el('h3','','Ce lipsește'),...(gaps.length?gaps.map(g=>el('p','',g.title+' · '+(g.direction==='stale'?'observație veche ('+(g.asOf||'—')+')':'fără date valide'))):[el('p','','Toate cele '+res.items.length+' observații sunt în fereastra de prospețime.')]));
 cross.textContent=res.crossCheck?'Verificare încrucișată agenți (necontorizată, aceleași date): '+res.crossCheck.summary+' · '+res.crossCheck.positive+' factori favorabili / '+res.crossCheck.negative+' adverși.':'Raportul agenților este vechi sau indisponibil · nu este folosit.';
 const sess=[['lățime',state.detail?.breadth?.asOf],['VIX',state.detail?.vix?.asOf],['sectoare',state.detail?.sectors?.asOf]].filter(x=>typeof x[1]==='string').map(x=>x[0]+' '+x[1].slice(0,10).split('-').reverse().join('.'));
 headMeta.textContent='Evaluat '+(function(s){var p=String(s||'').slice(0,10).split('-'),M=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];return p.length===3&&M[+p[1]-1]?(+p[2])+' '+M[+p[1]-1]+' '+p[0]:String(s||'—')})(res.generatedAt)+', '+res.generatedAt.slice(11,16)+' UTC, din fișierele publicate'+(sess.length?' · ședința folosită: '+sess.join(', '):'');
}
/* Three years of weekly CFTC history (the Positioning file), loaded once, so the percentile here matches the Positioning page. */
 let pos3=null;const net=(a,b,oi)=>a.map((v,i)=>isNum(v)&&isNum(b[i])&&oi[i]>0?100*(v-b[i])/oi[i]:NaN);
 const run=()=>{if(!state.detail)return;state.result=evaluate({...state.detail,pos3});render()};
 if(typeof fetch==='function')fetch('./data/positioning.json').then(r=>r.ok?r.json():null).then(p=>{const c=(p?.contracts||[]).find(x=>x.sym==='NQ');if(c){pos3={leveragedFunds:net(c.specLong,c.specShort,c.oi),assetManagers:net(c.otherLong,c.otherShort,c.oi)};run()}}).catch(()=>{});
 window.addEventListener('zafa-terminal-data',e=>{state.detail=e.detail||{};run()});
})();
