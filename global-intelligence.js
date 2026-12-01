(()=>{
'use strict';
const root=document.getElementById('zafa-intelligence');if(!root)return;
const defs=[
 {id:'news',label:'NEWS RADAR',source:'GDELT / Fed RSS',color:'#67d5f7',x:170,y:90},
 {id:'attention',label:'ATTENTION',source:'Wikimedia',color:'#d7a2fa',x:830,y:90},
 {id:'macro',label:'MACRO',source:'BLS / Fed / Treasury',color:'#e4c57c',x:120,y:310},
 {id:'position',label:'POSITIONING',source:'CFTC',color:'#8dacee',x:880,y:310},
 {id:'risk',label:'VOLATILITY',source:'Cboe',color:'#f18d99',x:285,y:475},
 {id:'sectors',label:'SECTOR FLOW',source:'State Street NAV',color:'#72d9ba',x:715,y:475},
 {id:'weather',label:'WEATHER',source:'NOAA / NWS',color:'#91d9ff',x:500,y:65},
 {id:'energy',label:'ENERGY',source:'EIA',color:'#e4d590',x:340,y:75},
 {id:'maritime',label:'MARITIME',source:'IMF PortWatch',color:'#77d5cc',x:660,y:75},
 {id:'orbit',label:'ORBIT',source:'NASA FIRMS',color:'#ffad72',x:500,y:505}
];
const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1000 570');svg.setAttribute('aria-label','Rețea interactivă de colectoare; selectează un nod pentru informații');
const node=(tag,attrs,parent=svg)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e};
const label=(t,x,y,fill,size,parent=svg)=>{const e=node('text',{x,y,fill,'font-size':size,'text-anchor':'middle','font-family':'system-ui, sans-serif'},parent);e.textContent=t;return e};
const bg=node('g',{opacity:'.45'});
for(let i=0;i<140;i++){const x=(i*173.37)%1000,y=(i*97.71)%570;node('circle',{cx:x,cy:y,r:i%7===0?1.2:.55,fill:'#a6bad1',opacity:.25+(i%5)*.11},bg)}
const globe=node('g',{class:'zgi-globe'});
node('ellipse',{cx:500,cy:280,rx:310,ry:168,fill:'#10212c','fill-opacity':'.35',stroke:'#39546c','stroke-width':'.9'},globe);
for(let i=-2;i<=2;i++){node('ellipse',{cx:500,cy:280,rx:310-65*Math.abs(i),ry:168,fill:'none',stroke:'#244051','stroke-width':'.6'},globe);if(i)node('line',{x1:500-310*Math.sqrt(1-(i/3)**2),x2:500+310*Math.sqrt(1-(i/3)**2),y1:280+i*56,y2:280+i*56,stroke:'#244051','stroke-width':'.6'},globe)}
const map=node('g',{fill:'#304959','fill-opacity':'.55',stroke:'#527182','stroke-width':'.65'},globe);
function project(p){return [500+p[0]*310/180,280-p[1]*168/90]}
function drawGeom(g){if(!g)return;const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];for(const poly of polys){let d='';for(const ring of poly){d+=ring.map((p,i)=>{const [x,y]=project(p);return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}).join(' ')+'Z '}if(d)node('path',{d},map)}}
fetch('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_land.geojson',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(j=>{for(const f of j.features||[])drawGeom(f.geometry)}).catch(()=>{});
const events=node('g',{'data-map-layer':'seismic'},globe);
const eventsUrl='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
async function refreshEvents(){
 const status=root.querySelector('.zgi-geodata');if(!status)return;
 try{
  const r=await fetch(eventsUrl,{cache:'no-store'});if(!r.ok)throw Error('USGS unavailable');const j=await r.json();
  if(!Array.isArray(j.features)||!Number.isFinite(j.metadata?.generated)||Date.now()-j.metadata.generated>3600000||j.metadata.generated>Date.now()+60000)throw Error('USGS data old');
  const points=j.features.filter(f=>f.geometry?.type==='Point'&&Array.isArray(f.geometry.coordinates)&&f.geometry.coordinates.length>=2&&f.geometry.coordinates.slice(0,2).every(Number.isFinite)&&Math.abs(f.geometry.coordinates[0])<=180&&Math.abs(f.geometry.coordinates[1])<=90&&Number.isFinite(f.properties?.mag)&&f.properties.mag>=4.5&&Number.isFinite(f.properties.time)&&f.properties.time<=Date.now()&&Date.now()-f.properties.time<=86400000);
  events.replaceChildren();
  for(const f of points.slice(0,150)){const [x,y]=project(f.geometry.coordinates),p=node('circle',{cx:x,cy:y,r:Math.min(5,1.8+(f.properties.mag-4.5)*.8),fill:'#f2ab78','fill-opacity':'.85',stroke:'#f9e1c4','stroke-width':'.5'},events);const t=node('title',{},p);t.textContent='M '+f.properties.mag+' · '+String(f.properties.place||'')+' · '+new Date(f.properties.time).toISOString();}
  status.textContent='USGS · '+points.length+' cutremure M≥4,5 în ultimele 24h · puncte geografice reale · actualizat '+new Date(j.metadata.generated).toLocaleTimeString('ro-RO',{timeZone:'Europe/Bucharest',hour:'2-digit',minute:'2-digit'})+' RO · context fizic, fără vot de trading.';
 }catch{events.replaceChildren();status.textContent='USGS · date indisponibile sau expirate; nu se afișează puncte simulate.'}
}
const liveNodes={};
const tooltip=root.querySelector('.zgi-tooltip');let pinned=null;
function inspect(d){if(!tooltip)return;tooltip.hidden=false;tooltip.querySelector('strong').textContent=d.label+' · '+d.source;tooltip.querySelector('p').textContent=d.card?d.card.querySelector('strong').textContent+' — '+d.card.querySelector('p').textContent:'Se verifică sursa';tooltip.querySelector('small').textContent=d.card?.querySelector('small')?.textContent||'';}
function hide(){if(tooltip&&!pinned)tooltip.hidden=true;}
const thermal=node('g',{'data-map-layer':'thermal'},globe);
let layer='all';const layers=[...root.querySelectorAll('[data-zt-layer]')];for(const b of layers)b.addEventListener('click',()=>{layer=b.dataset.ztLayer;for(const x of layers)x.setAttribute('aria-pressed',String(x===b));events.style.display=layer==='thermal'?'none':'';thermal.style.display=layer==='seismic'?'none':''});

for(const [i,d] of defs.entries()){
 const group=node('g',{'data-agent':d.id,class:'zgi-node',tabindex:'0',role:'button','aria-label':d.label+' · '+d.source});
 const path='M '+d.x+' '+d.y+' Q '+((d.x+500)/2)+' '+(d.y<280?d.y+155:d.y-155)+' 500 280';
 node('path',{d:path,stroke:d.color,'stroke-width':'1.1',opacity:'.25',fill:'none'},group);
 const dot=node('circle',{r:3,fill:d.color,class:'zgi-packet'},group);
 node('animateMotion',{dur:(3.5+i*.32)+'s',begin:(i*.2)+'s',repeatCount:'indefinite',path},dot);
 const orb=node('g',{class:'zgi-orb'},group);
 node('circle',{cx:d.x,cy:d.y,r:29,fill:'#111f30',stroke:d.color,'stroke-opacity':'.6'},orb);
 for(let k=0;k<3;k++)node('ellipse',{cx:d.x,cy:d.y,rx:41,ry:12+k*4,transform:'rotate('+(k*60-25)+' '+d.x+' '+d.y+')',fill:'none',stroke:d.color,'stroke-width':'.7','stroke-opacity':'.52'},orb);
 node('circle',{cx:d.x,cy:d.y,r:34,fill:'none',stroke:d.color,'stroke-opacity':'.4',class:'zgi-ring'},group);
 node('circle',{cx:d.x,cy:d.y,r:7,fill:d.color,class:'zgi-orb-core'},group);
 group.addEventListener('pointerenter',()=>inspect(d));group.addEventListener('pointerleave',hide);group.addEventListener('focus',()=>inspect(d));group.addEventListener('blur',hide);const toggle=()=>{pinned=pinned===d.id?null:d.id;if(pinned)inspect(d);else hide();};group.addEventListener('click',toggle);group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}if(e.key==='Escape'){pinned=null;hide()}});
 label(d.label,d.x,d.y-43,'#cbd9e6',13,group);label(d.source,d.x,d.y+50,'#8298ad',11,group);
 liveNodes[d.id]=group;
}
node('circle',{cx:500,cy:280,r:46,fill:'#101e2b',stroke:'#d6e5f4','stroke-width':'1.2'},svg);node('circle',{cx:500,cy:280,r:54,fill:'none',stroke:'#90b9db','stroke-dasharray':'4 7',class:'zgi-core'},svg);
label('ZAFA',500,277,'#ecf6ff',18);label('INTELLIGENCE',500,296,'#9bb2c6',9);
const visual=root.querySelector('.zgi-visual');visual.append(svg);
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
if(!reduced){visual.addEventListener('pointermove',e=>{const r=visual.getBoundingClientRect();if(r.width&&r.height){visual.style.setProperty('--tilt-x',((e.clientY-r.top)/r.height-.5)*-8+'deg');visual.style.setProperty('--tilt-y',((e.clientX-r.left)/r.width-.5)*12+'deg')}});visual.addEventListener('pointerleave',()=>{visual.style.setProperty('--tilt-x','0deg');visual.style.setProperty('--tilt-y','0deg')});}

const cards=root.querySelector('.zgi-cards');
for(const d of defs){const card=document.createElement('article');card.className='zgi-card';card.style.setProperty('--agent',d.color);card.innerHTML='<div class="zgi-card-title"></div><strong>—</strong><small>Se verifică sursa</small><p></p>';card.querySelector('.zgi-card-title').textContent=d.label;cards.append(card);d.card=card;card.tabIndex=0;card.addEventListener('pointerenter',()=>inspect(d));card.addEventListener('pointerleave',hide);card.addEventListener('focus',()=>inspect(d));card.addEventListener('blur',hide)}
const n=(x,d=1)=>Number.isFinite(x)?x.toLocaleString('ro-RO',{maximumFractionDigits:d}):'—';
const age=d=>{const t=Date.parse(d);return Number.isFinite(t)?(Date.now()-t)/3600000:Infinity};
function update(id,value,asOf,detail,maxHours,error){
 const d=defs.find(x=>x.id===id),h=age(asOf),valid=Number.isFinite(h)&&h>=-24&&h<=maxHours&&value!=='—'&&!error;
 d.card.querySelector('strong').textContent=value;d.card.querySelector('small').textContent=asOf?(valid?'Date disponibile · ':'Date vechi / sursă indisponibilă · ')+asOf.replace('T',' ').slice(0,16):'Date indisponibile';
 d.card.querySelector('p').textContent=detail;
 d.card.dataset.state=valid?'ready':'missing';liveNodes[id].classList.toggle('zgi-active',valid);liveNodes[id].classList.remove('zgi-checking');if(pinned===id)inspect(d);
}
let busy=false;
async function get(path){try{const r=await fetch('./data/'+path+'?v='+Date.now(),{cache:'no-store'});return r.ok?await r.json():null}catch{return null}}
async function refresh(){if(busy)return;busy=true;for(const g of Object.values(liveNodes))g.classList.add('zgi-checking');try{
 const [alt,macro,cot,vix,sectors]=await Promise.all(['intelligence.json','macro_indicators.json','cot_tff.json','vix_30d.json','sector_performance.json'].map(get));
 const news=alt?.feeds?.news,a=alt?.feeds?.attention,top=a?.items?.[0],fed=macro?.fed,c=cot?.markets?.NQ?.observations?.at(-1),v=vix?.observations?.at(-1),s=sectors?.sectors?.XLK;
 const official=alt?.feeds?.official,weather=alt?.feeds?.weather,orbit=alt?.feeds?.orbit,energy=alt?.feeds?.energy,maritime=alt?.feeds?.maritime;
 update('energy',energy&&Number.isFinite(energy.value)?n(energy.value/1000,1)+' GWh':'—',energy?.asOf,'Cerere orară raportată US48; necesită cheia gratuită EIA.',12,alt?.errors?.energy);
 update('maritime',maritime&&Number.isFinite(maritime.value)?n(maritime.value,0):'—',maritime?.asOf,maritime?'Escale în '+n(maritime.reportedPorts,0)+' porturi raportate; '+n(maritime.tankerCalls,0)+' escale petroliere. Nu AIS live.':'Trafic portuar agregat IMF; nu AIS live.',336,alt?.errors?.maritime);
 if(news&&Number.isFinite(news.value)&&!alt?.errors?.news&&age(news.asOf)<=3)update('news',n(news.value,3)+'%',news.asOf,'Ponderea știrilor GDELT; nu sentiment.',3,false);
 else update('news',official&&Number.isFinite(official.value)?n(official.value,0):'—',official?.asOf,'Comunicate Fed în 24h; ultimul: '+(official?.latestPublication||'—'),3,alt?.errors?.official);
 update('weather',weather&&Number.isFinite(weather.value)?n(weather.value,0):'—',weather?.asOf,'Alerte Severe / Extreme active în SUA; nu estimare de pierderi.',3,alt?.errors?.weather);
 update('orbit',orbit&&Number.isFinite(orbit.value)?n(orbit.value,0):'—',orbit?.asOf,orbit?'VIIRS NOAA-20 · nominal/high · 24h; '+n(orbit.frpMW,0)+' MW FRP cumulat, nu producție.':'Necesită cheia gratuită NASA FIRMS.',8,alt?.errors?.orbit);
 thermal.replaceChildren();if(orbit&&age(orbit.asOf)<=8&&!alt?.errors?.orbit)for(const p of (orbit.points||[]).slice(0,500)){if(!Array.isArray(p)||!p.slice(0,3).every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90)continue;const [x,y]=project(p);const mark=node('circle',{cx:x,cy:y,r:Math.min(4,0.7+Math.sqrt(Math.max(0,p[2]))*.11),fill:'#ffad72',opacity:'.75',class:'zt-thermal-point'},thermal);const tip=node('title',{},mark);tip.textContent='NASA VIIRS · '+p[2]+' MW FRP · '+p[1]+'°, '+p[0]+'° · '+(p[3]||'—');}

 update('attention',top&&Number.isFinite(top.ratio)?n(top.ratio,2)+'×':'—',top?.date,top?top.name+' · față de mediana ultimelor 14 zile':'Vizualizări Wikipedia, nu flux de capital.',96,alt?.errors?.attention);
 update('macro',fed&&Number.isFinite(fed.lower)&&Number.isFinite(fed.upper)?n(fed.lower,2)+'–'+n(fed.upper,2)+'%':'—',fed?.asOf,'Interval Fed; CPI '+(Number.isFinite(macro?.cpi?.yoy)?n(macro.cpi.yoy,2)+'% ('+macro.cpi.asOf+')':'—'),240,macro?.warnings?.fed);
 update('position',c&&Number.isFinite(c.leveragedFunds?.net)?n(c.leveragedFunds.net,0):'—',c?.date,'Poziție netă fonduri cu levier NQ; raport săptămânal.',360,false);
 update('risk',v&&Number.isFinite(v.close)?n(v.close,2):'—',v?.date,'VIX oficial, ultima închidere.',144,false);
 update('sectors',s&&Number.isFinite(s['1D'])?n(s['1D'],2)+'%':'—',sectors?.asOf,'XLK, variația NAV în ultima ședință; nu volum de tranzacții.',144,false);
 (root.querySelector('.zgi-network-status')||root.querySelector('.zgi-updated')).textContent='Verificare browser '+new Date().toLocaleTimeString('ro-RO',{timeZone:'Europe/Bucharest',hour:'2-digit',minute:'2-digit'})+' RO · orbitele sunt ilustrative; impulsul albastru = verificare efectivă în browser, nu evenimente noi în timp real.';
 }finally{busy=false;for(const g of Object.values(liveNodes))g.classList.remove('zgi-checking')}}
root.querySelector('.zgi-refresh').addEventListener('click',()=>{refresh();refreshEvents()});refresh();refreshEvents();setInterval(()=>{if(!document.hidden){refresh();refreshEvents()}},5*60000);
if(matchMedia('(prefers-reduced-motion: reduce)').matches&&svg.pauseAnimations)svg.pauseAnimations();
})();
