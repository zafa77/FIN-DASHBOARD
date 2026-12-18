/* ZAFA Earth "Legături": one subject opens every related measurement already on the page, each compared with its
   own history, and marks what is far from normal. Static topic map, no AI service, no invented numbers. */
(function(){
'use strict';
const W=window,D=document;
const GROUPS={pos:['Poziționare CFTC','#73dbb3'],choke:['Strâmtori','#70d6f0'],vol:['Volatilitate','#c9a2ff'],energy:['Energie SUA','#7fc8ff'],region:['Energie SUA','#7fc8ff'],thermal:['Termic','#ff6a3d'],alerts:['Vreme SUA','#9ff0c8'],tsa:['Pasageri','#f5a3d0'],ports:['Porturi','#70d6f0']};
const PLACES={'CME':[41.88,-87.63],'ICE':[40.71,-74.01],'CBOE':[41.88,-87.63],'US':[39,-98],'TSA':[38.9,-77.04]};
const ICE_SYMS=['KC','SB','CC','CT'];
const EIA={CAL:[36.8,-119.4],CAR:[35.5,-79.5],CENT:[39.0,-98.0],FLA:[28.0,-81.7],MIDA:[40.0,-77.0],MIDW:[41.8,-89.5],NE:[42.4,-71.5],NW:[45.5,-120.5],NY:[42.9,-75.5],SE:[33.0,-84.5],SW:[34.0,-111.0],TEN:[35.8,-86.5],TEX:[31.0,-99.0]};
const GULF=[23,32,46,57];
const TOPICS=[
 {id:'oil',name:'Petrol și energie',lat:26.5,lon:56.4,keys:['pos:CL','pos:RB','pos:HO','choke:Strait of Hormuz','choke:Bab el-Mandeb Strait','choke:Suez Canal','choke:Malacca Strait','vol:OVX','thermal:gulf','energy:US48'],
  why:'Petrolul din Golf iese prin Hormuz; spre Europa trece prin Bab el-Mandeb și Suez, spre Asia prin Malacca. OVX este volatilitatea așteptată a petrolului.'},
 {id:'gas',name:'Gaz natural',lat:30,lon:-40,keys:['pos:NG','choke:Strait of Hormuz','alerts:winter','energy:US48','region:NE','region:TEX','region:MIDW'],
  why:'LNG-ul din Qatar iese prin Hormuz; frigul din SUA (alerte de iarnă, consum electric) mută cererea de gaz.'},
 {id:'eq',name:'Acțiuni SUA',lat:40.7,lon:-74,keys:['pos:ES','pos:NQ','pos:RTY','pos:YM','pos:VX','vol:VIX','vol:VIX9D','vol:VVIX','tsa'],
  why:'Poziția speculatorilor pe indici și VIX, curba de volatilitate și un indicator real de activitate (pasagerii TSA).'},
 {id:'rates',name:'Dobânzi și dolar',lat:38.9,lon:-77,keys:['pos:ZT','pos:ZN','pos:ZB','pos:SR3','pos:ZQ','pos:6E','pos:6J','pos:6B','vol:VIX'],
  why:'Curba dobânzilor SUA (2, 10, 30 de ani, SOFR, Fed Funds) și principalele valute față de dolar.'},
 {id:'metals',name:'Aur și metale',lat:51.5,lon:-0.1,keys:['pos:GC','pos:SI','pos:HG','pos:PL','pos:PA','pos:6J','vol:VIX'],
  why:'Metale prețioase și industriale; yenul și VIX ca termometre de aversiune la risc.'},
 {id:'agri',name:'Agricole și Marea Neagră',lat:44,lon:33,keys:['pos:ZW','pos:ZC','pos:ZS','choke:Bosporus Strait','choke:Kerch Strait','choke:Panama Canal','pos:KC','pos:SB','pos:CC'],
  why:'Cerealele din Marea Neagră trec prin Kerci și Bosfor; cerealele americane spre Asia trec prin Canalul Panama.'},
 {id:'trade',name:'Comerț maritim global',lat:10,lon:60,keys:['ports','choke:Suez Canal','choke:Panama Canal','choke:Malacca Strait','choke:Taiwan Strait','choke:Gibraltar Strait','choke:Cape of Good Hope','choke:Bab el-Mandeb Strait','pos:HG'],
  why:'Volumul total din porturile raportate și marile treceri ale lumii; cuprul ca barometru al cererii industriale.'},
 {id:'crypto',name:'Crypto',lat:41.88,lon:-87.63,keys:['pos:BTC','pos:ETH','pos:NQ','vol:VIX'],
  why:'Futures CME pe Bitcoin și Ether, comparate cu Nasdaq-100 și VIX.'}
];
const GROUP_TOPIC={'Indici':'eq','Dobânzi':'rates','Valute':'rates','Crypto':'crypto','Energie':'oil','Metale':'metals','Agricole':'agri'};
const MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];

/* ---------- helpers ---------- */
const pad=n=>String(n).padStart(2,'0');
function num(v,d){if(v==null||!isFinite(v))return '—';return Math.abs(v).toFixed(d||0).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.').replace(/^/,v<0?'−':'')}
function sgn(v,d){return v==null||!isFinite(v)?'—':(v>0?'+':'')+num(v,d)}
function day(s){if(!s)return '';const d=new Date(String(s).length<=10?s+'T00:00:00Z':s);return isNaN(d)?String(s):d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+(String(s).length>10?' '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+' UTC':'')}
function zOf(last,prev){const v=prev.filter(x=>x!=null&&isFinite(x));if(v.length<10)return null;const m=v.reduce((s,x)=>s+x,0)/v.length,sd=Math.sqrt(v.reduce((s,x)=>s+(x-m)*(x-m),0)/(v.length-1));return sd>0?{z:(last-m)/sd,mean:m,n:v.length}:null}
function M(o){return Object.assign({far:false,series:null,stat:null,lat:null,lon:null},o)}

/* ---------- measurements ---------- */
function measure(key,ctx){
 const [kind,arg]=key.split(':'),f=ctx.intel&&ctx.intel.feeds||{},G=GROUPS[kind]||['Altele','#9aaba4'];
 const base={key:key,group:G[0],color:G[1]};
 if(kind==='choke'){
  const k=f.chokepoints&&(f.chokepoints.items||[]).find(i=>i.name===arg);if(!k||!isFinite(k.value))return null;
  const h=(k.history||[]).map(r=>+r[1]),st=zOf(k.value,h.slice(0,-1)),thin=!st||st.mean<8,partial=st&&st.mean>=8&&k.value<st.mean*.25;
  const C=(ctx.choke||[]).find(c=>c.name===arg);
  return M(Object.assign(base,{label:arg.replace(/ (Strait|Canal|Channel|Passage)$/,'').replace(/^Strait of /,''),value:num(k.value,0)+' tranzite',sub:sgn(k.change7d,1)+'% în 7 zile'+(st?' · z '+sgn(st.z,1):'')+(partial?' · zi posibil incompletă':thin?' · trafic mic':''),
   series:h,stat:st?{kind:'z',v:st.z}:null,far:!thin&&!partial&&((st&&Math.abs(st.z)>=2)||Math.abs(k.change7d)>=25),src:'IMF PortWatch',asOf:k.asOf,lat:C?C.lat:null,lon:C?C.lon:null,focus:{type:'choke',key:arg}}));
 }
 if(kind==='pos'){
  const P=ctx.pos;if(!P||!Array.isArray(P.contracts))return null;const c=P.contracts.find(x=>x.sym===arg),n=P.weeks.length;if(!c||!Array.isArray(c.oi)||c.oi.length!==n)return null;
  const pct=c.oi.map((oi,i)=>oi>0&&isFinite(c.specLong[i])&&isFinite(c.specShort[i])?100*(c.specLong[i]-c.specShort[i])/oi:null),last=pct[n-1];
  const win=pct.slice(Math.max(0,n-156)).filter(v=>v!=null);if(last==null||win.length<26)return null;
  const p=Math.round(100*(win.filter(v=>v<=last).length-1)/(win.length-1)),chg=pct[n-2]!=null?last-pct[n-2]:null,ex=ICE_SYMS.indexOf(arg)>=0?PLACES.ICE:PLACES.CME;
  return M(Object.assign(base,{label:c.name+' ('+c.sym+')',value:sgn(last,1)+'% din OI',sub:'percentila '+p+' pe 3 ani · '+sgn(chg,1)+' pp/săpt',series:pct.slice(-52),stat:{kind:'pct',v:p},far:p>=95||p<=5,src:'CFTC COT',asOf:P.asOf,lat:ex[0],lon:ex[1],link:'./positioning.html#'+c.sym,group2:c.group}));
 }
 if(kind==='vol'){
  const v=f.volcurve;if(!v||!Array.isArray(v.items))return null;const g=n=>{const i=v.items.find(x=>x.name===n);return i?+i.value:null},val=g(arg);if(val==null)return null;
  let far=false,sub='închidere Cboe, fără istoric pe pagină';
  if(arg==='VIX'||arg==='VIX9D'){const v3=g('VIX3M');if(v3!=null){far=val>v3;sub=(far?'peste':'sub')+' VIX3M ('+num(v3,2)+'): curbă '+(far?'inversată, semn de stres':'normală')}}
  if(arg==='VVIX'){far=val>=120;sub='volatilitatea lui VIX'+(far?', ridicată':'')}
  return M(Object.assign(base,{label:arg,value:num(val,2),sub:sub,far:far,src:'Cboe',asOf:v.asOf,lat:PLACES.CBOE[0],lon:PLACES.CBOE[1]}));
 }
 if(kind==='energy'){
  const e=f.energy;if(!e||!Array.isArray(e.history)||e.history.length<25)return null;const h=e.history.map(r=>+r[1]),last=h[h.length-1],prev=h[h.length-25],ch=prev>0?100*(last-prev)/prev:null;
  return M(Object.assign(base,{label:'Consum electric SUA (48 state)',value:num(last/1000,0)+' GW',sub:sgn(ch,1)+'% față de ieri, aceeași oră',series:h,far:ch!=null&&Math.abs(ch)>=12,src:'EIA-930',asOf:e.asOf,lat:PLACES.US[0],lon:PLACES.US[1]}));
 }
 if(kind==='region'){
  const r=f.regional_energy&&(f.regional_energy.items||[]).find(i=>i.id===arg);if(!r||!isFinite(r.value))return null;const q=W.ZafaAgents&&W.ZafaAgents.settled?W.ZafaAgents.settled(r):null;
  const h=(r.history||[]).map(x=>+x[1]),same=[];for(let k=24;k<h.length;k+=24)same.push(h[h.length-1-k]);const st=zOf(h[h.length-1],same);
  return M(Object.assign(base,{label:'Consum electric '+r.name,value:num(r.value/1000,1)+' GW',sub:(q?sgn(q.ch,1)+'% în 24 h (oră completă)':'schimbare indisponibilă')+(st?' · z '+sgn(st.z,1)+' vs. aceeași oră, '+st.n+' zile':''),series:h.slice(-168),stat:st?{kind:'z',v:st.z}:null,
   far:(st&&Math.abs(st.z)>=2)||(q?Math.abs(q.ch)>=15:false),src:'EIA-930',asOf:r.asOf,lat:EIA[arg]?EIA[arg][0]:null,lon:EIA[arg]?EIA[arg][1]:null}));
 }
 if(kind==='thermal'){
  const o=f.orbit;if(!o||!Array.isArray(o.points))return null;let n=0,frp=0;o.points.forEach(p=>{const lat=+p[1],lon=+p[0];if(lat>=GULF[0]&&lat<=GULF[1]&&lon>=GULF[2]&&lon<=GULF[3]&&isFinite(+p[2])){n++;frp+=+p[2]}});
  return M(Object.assign(base,{label:'Anomalii termice în Golful Persic',value:num(n,0)+' detecții',sub:num(frp,0)+' MW în 24 h · mai ales flăcări de gaz la sonde',src:'NASA FIRMS',asOf:o.asOf,lat:27,lon:51}));
 }
 if(kind==='alerts'){
  const w=f.weather;if(!w||!Array.isArray(w.items))return null;const L=w.items.filter(i=>/winter|freez|ice|cold|blizzard/i.test(i.name)),n=L.reduce((s,i)=>s+(+i.count||0),0);
  return M(Object.assign(base,{label:'Alerte de iarnă NOAA',value:n+' active',sub:L.length?L.map(i=>i.name+' '+i.count).join(', '):'nicio alertă de iarnă activă',far:n>=25,src:'NOAA / NWS',asOf:w.asOf,lat:PLACES.US[0],lon:PLACES.US[1]}));
 }
 if(kind==='tsa'){
  const t=f.passengers;if(!t||!Array.isArray(t.history)||t.history.length<15)return null;const h=t.history.map(r=>+r[1]),last=h[h.length-1],wk=[];for(let k=7;k<h.length;k+=7)wk.push(h[h.length-1-k]);const st=zOf(last,wk);
  return M(Object.assign(base,{label:'Pasageri TSA',value:num(last/1e6,2)+' mil.',sub:st?'z '+sgn(st.z,1)+' vs. aceeași zi a săptămânii, '+st.n+' săpt.':'istoric scurt',series:h,stat:st?{kind:'z',v:st.z}:null,far:!!(st&&Math.abs(st.z)>=2),src:'TSA',asOf:t.history[t.history.length-1][0],lat:PLACES.TSA[0],lon:PLACES.TSA[1]}));
 }
 if(kind==='ports'){
  const m=f.maritime;if(!m||!Array.isArray(m.history)||m.history.length<15)return null;const h=m.history.map(r=>+r[1]),last=h[h.length-1],st=zOf(last,h.slice(0,-1));
  return M(Object.assign(base,{label:'Escale în porturile raportate',value:num(last,0)+' / zi',sub:st?'z '+sgn(st.z,1)+' vs. '+st.n+' zile':'',series:h,stat:st?{kind:'z',v:st.z}:null,far:!!(st&&Math.abs(st.z)>=2),src:'IMF PortWatch',asOf:m.asOf}));
 }
 return null;
}
function topicFor(key,ctx){
 let t=TOPICS.find(x=>x.keys.indexOf(key)>=0);if(t)return t;
 const [kind,arg]=key.split(':');
 if(kind==='pos'&&ctx&&ctx.pos){const c=(ctx.pos.contracts||[]).find(x=>x.sym===arg);if(c&&GROUP_TOPIC[c.group])return TOPICS.find(x=>x.id===GROUP_TOPIC[c.group])}
 if(kind==='choke')return TOPICS.find(x=>x.id==='trade');
 if(kind==='region')return TOPICS.find(x=>x.id==='gas');
 return TOPICS[0];
}
function build(topic,ctx,extra){
 const keys=topic.keys.slice();if(extra&&keys.indexOf(extra)<0)keys.unshift(extra);
 const rows=keys.map(k=>measure(k,ctx)),ok=rows.filter(Boolean),missing=keys.filter((k,i)=>!rows[i]);
 return {topic:topic,rows:ok,missing:missing,far:ok.filter(r=>r.far).length,focus:extra||null};
}

const api={TOPICS:TOPICS,measure:measure,topicFor:topicFor,build:build,zOf:zOf};
W.ZafaLinks=api;

/* ---------- UI ---------- */
const $=id=>D.getElementById(id);
const SVG='http://www.w3.org/2000/svg';
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
let E=null,CTX=null,CUR=null,hoverKey=null,t0=0;
function svgEl(t,a){const e=D.createElementNS(SVG,t);Object.keys(a||{}).forEach(k=>e.setAttribute(k,a[k]));return e}
function graph(B){
 const host=$('ea-links-graph');if(!host)return;host.innerHTML='';
 const W0=440,H0=250,cx=W0/2,cy=H0/2,R=Math.min(W0,H0)/2-34,s=svgEl('svg',{viewBox:'0 0 '+W0+' '+H0,role:'img','aria-label':'Graful legăturilor pentru '+B.topic.name});
 const n=B.rows.length;
 B.rows.forEach((r,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(1,n),x=cx+Math.cos(a)*R*1.12,y=cy+Math.sin(a)*R;r._x=x;r._y=y});
 B.rows.forEach(r=>s.appendChild(svgEl('line',{x1:cx,y1:cy,x2:r._x,y2:r._y,stroke:r.far?'#d8b274':r.color,'stroke-opacity':r.far?.9:.35,'stroke-width':r.far?1.6:1,'stroke-dasharray':r.far?'':'3 3','data-k':r.key})));
 const c=svgEl('g',{});c.appendChild(svgEl('circle',{cx:cx,cy:cy,r:30,fill:'#0b1412',stroke:'#d8b274','stroke-width':1.2}));
 const words=B.topic.name.split(' ');const l1=words.slice(0,Math.ceil(words.length/2)).join(' '),l2=words.slice(Math.ceil(words.length/2)).join(' ');
 [[l1,-3],[l2,10]].forEach(([t,dy])=>{if(!t)return;const tx=svgEl('text',{x:cx,y:cy+dy,'text-anchor':'middle',fill:'#f1d59d','font-size':9.5,'font-family':'Inter,system-ui,sans-serif'});tx.textContent=t;c.appendChild(tx)});s.appendChild(c);
 B.rows.forEach(r=>{const g=svgEl('g',{'data-k':r.key,class:'ea-ln-node',tabindex:'0',role:'button','aria-label':r.label+': '+r.value+(r.far?', departe de normal':'')});
  if(r.far)g.appendChild(svgEl('circle',{cx:r._x,cy:r._y,r:11,fill:'none',stroke:'#d8b274','stroke-width':1.2,class:'ea-ln-pulse'}));
  g.appendChild(svgEl('circle',{cx:r._x,cy:r._y,r:6.5,fill:r.color,'fill-opacity':.9,stroke:'#020405','stroke-width':1.5}));
  const left=r._x<cx-6,tx=svgEl('text',{x:r._x+(left?-10:10),y:r._y+3.5,'text-anchor':left?'end':'start',fill:r.far?'#f1d59d':'#c9d3cf','font-size':9,'font-family':'Inter,system-ui,sans-serif'});
  const lab=r.label.length>19?r.label.slice(0,18)+'…':r.label;tx.textContent=lab;g.appendChild(tx);
  g.addEventListener('mouseenter',()=>hi(r.key));g.addEventListener('mouseleave',()=>hi(null));g.addEventListener('click',()=>go(r));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(r)}});s.appendChild(g)});
 host.appendChild(s);
}
function spark(cv,r){
 const v=(r.series||[]).filter(x=>x!=null&&isFinite(x));const w=64,h=24,dpr=Math.min(2,W.devicePixelRatio||1);cv.width=w*dpr;cv.height=h*dpr;const x=cv.getContext&&cv.getContext('2d');if(!x)return;x.setTransform(dpr,0,0,dpr,0,0);
 if(v.length<2){x.fillStyle='#6d7d77';x.font='9px Consolas,monospace';x.fillText('fără istoric',4,15);return}
 const lo=Math.min.apply(null,v),hi=Math.max.apply(null,v),X=i=>2+(w-4)*i/(v.length-1),Y=y=>h-3-(h-6)*(y-lo)/Math.max(1e-9,hi-lo);
 x.strokeStyle=r.far?'#f1d59d':r.color;x.lineWidth=1.2;x.beginPath();v.forEach((y,i)=>i?x.lineTo(X(i),Y(y)):x.moveTo(X(i),Y(y)));x.stroke();x.fillStyle=x.strokeStyle;x.beginPath();x.arc(X(v.length-1),Y(v[v.length-1]),2,0,Math.PI*2);x.fill();
}
function meter(r){
 if(!r.stat)return '';let p;if(r.stat.kind==='pct')p=r.stat.v;else p=Math.max(0,Math.min(100,50+r.stat.v*16.67));
 return '<span class="ea-ln-meter" aria-hidden="true"><i class="ea-ln-mark m'+Math.round(p/5)*5+'"></i></span>';
}
function rows(B){
 const el=$('ea-links-rows');if(!el)return;el.innerHTML='';
 B.rows.slice().sort((a,b)=>(b.far-a.far)||(b.key===B.focus)-(a.key===B.focus)).forEach(r=>{const li=D.createElement('li'),b=D.createElement('button');b.type='button';b.className='ea-ln-row'+(r.far?' far':'')+(r.key===B.focus?' focus':'');b.setAttribute('data-k',r.key);
  b.innerHTML='<span class="ea-ln-l"><i></i><span>'+esc(r.label)+'<small>'+esc(r.group)+' · '+esc(r.src)+(r.asOf?' · '+esc(day(r.asOf)):'')+'</small></span></span><span class="ea-ln-v"><b>'+esc(r.value)+'</b><small>'+esc(r.sub)+'</small>'+meter(r)+'</span><canvas aria-hidden="true"></canvas>'+(r.far?'<em>departe de normal</em>':'');
  b.querySelector('i').style.background=r.color;b.addEventListener('mouseenter',()=>hi(r.key));b.addEventListener('mouseleave',()=>hi(null));b.addEventListener('click',()=>go(r));li.appendChild(b);el.appendChild(li);spark(b.querySelector('canvas'),r)});
 if(B.missing.length){const li=D.createElement('li');li.className='ea-more';li.textContent='Indisponibile acum: '+B.missing.map(k=>k.split(':')[1]||k).join(', ')+'. Nu le estimăm.';el.appendChild(li)}
}
function hi(k){hoverKey=k;D.querySelectorAll('#ea-links [data-k]').forEach(e=>e.classList.toggle('hi',!!k&&e.getAttribute('data-k')===k))}
function go(r){if(!E)return;if(r.focus&&E.focusKey(r.focus.type,r.focus.key))return;if(r.link&&!r.lat){W.location.href=r.link;return}if(r.lat!=null){E.flyTo(r.lat,r.lon,2.6);E.hideHero()}}
function chips(){const el=$('ea-links-topics');if(!el)return;el.innerHTML='';TOPICS.forEach(t=>{const b=D.createElement('button');b.type='button';b.className='ea-cat';b.textContent=t.name;b.setAttribute('aria-pressed',CUR&&CUR.topic.id===t.id?'true':'false');b.addEventListener('click',()=>open(t.id));el.appendChild(b)})}
function open(arg,extra){
 if(!CTX)return;let t=TOPICS.find(x=>x.id===arg);if(!t&&arg)t=topicFor(arg,CTX),extra=arg;t=t||TOPICS[0];
 CUR=build(t,CTX,extra||null);t0=performance.now();
 const p=$('ea-links');if(p)p.hidden=false;const tb=$('ea-links-open');if(tb)tb.setAttribute('aria-expanded','true');
 const h=$('ea-links-title');if(h)h.textContent=t.name;
 const s=$('ea-links-sum');if(s)s.textContent=CUR.far+' din '+CUR.rows.length+' măsurători sunt departe de normal.';
 const w=$('ea-links-why');if(w)w.textContent=t.why;
 chips();graph(CUR);rows(CUR);
 if(E){E.flyTo(t.lat,t.lon,3.2);E.hideHero()}
}
function close(){const p=$('ea-links');if(p)p.hidden=true;CUR=null;const tb=$('ea-links-open');if(tb)tb.setAttribute('aria-expanded','false')}
function vec(lat,lon,r){const f=lat*Math.PI/180,l=lon*Math.PI/180;return [r*Math.cos(f)*Math.cos(l),r*Math.sin(f),-r*Math.cos(f)*Math.sin(l)]}
function arc(x,a,b,col,alpha,width,dash,prog){
 const A=vec(a[0],a[1],1),B=vec(b[0],b[1],1),d=Math.acos(Math.max(-1,Math.min(1,A[0]*B[0]+A[1]*B[1]+A[2]*B[2])));if(d<1e-3)return;
 const N=40,s=Math.sin(d),end=Math.max(1,Math.round(N*prog));let pen=false;x.strokeStyle=col;x.globalAlpha=alpha;x.lineWidth=width;x.setLineDash(dash?[4,4]:[]);x.beginPath();
 for(let i=0;i<=end;i++){const t=i/N,k1=Math.sin((1-t)*d)/s,k2=Math.sin(t*d)/s,h=1.004+Math.sin(Math.PI*t)*Math.min(.18,.03+d*.09),v=[(A[0]*k1+B[0]*k2)*h,(A[1]*k1+B[1]*k2)*h,(A[2]*k1+B[2]*k2)*h],p=E.screen(v);
  if(!p){pen=false;continue}if(!pen){x.moveTo(p.x,p.y);pen=true}else x.lineTo(p.x,p.y)}
 x.stroke();x.setLineDash([]);x.globalAlpha=1;
}
function overlay(x){
 if(!CUR||!E)return;const t=CUR.topic,prog=Math.min(1,(performance.now()-t0)/900),seen={};
 CUR.rows.forEach(r=>{if(r.lat==null)return;const k=r.lat.toFixed(1)+','+r.lon.toFixed(1),hi=hoverKey===r.key;
  arc(x,[t.lat,t.lon],[r.lat,r.lon],r.far?'#f1d59d':r.color,hi?1:r.far?.95:.7,hi?2.4:r.far?2:1.4,!r.far,prog);
  if(seen[k])return;seen[k]=1;const p=E.screen(vec(r.lat,r.lon,1.004));if(p&&prog>=1){x.fillStyle=r.far?'#f1d59d':r.color;x.beginPath();x.arc(p.x,p.y,hi?5:3.5,0,Math.PI*2);x.fill()}});
 const c=E.screen(vec(t.lat,t.lon,1.004));if(c){x.strokeStyle='#f1d59d';x.lineWidth=1.4;x.beginPath();x.arc(c.x,c.y,7+2*Math.sin(performance.now()/300),0,Math.PI*2);x.stroke();x.fillStyle='#f1d59d';x.font='600 11px Inter,system-ui,sans-serif';x.fillText(t.name,c.x+12,c.y-8)}
}
function wire(){
 const o=$('ea-links-open');if(o)o.addEventListener('click',()=>{if(CUR)close();else open('oil')});
 const c=$('ea-links-close');if(c)c.addEventListener('click',close);
 D.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-links]');if(!b)return;e.preventDefault();open(b.getAttribute('data-links'))});
 D.addEventListener('keydown',e=>{if(e.key==='Escape'&&CUR&&!(e.target&&e.target.tagName==='INPUT'))close()});
}
function boot(){
 if(!W.ZafaEarth||!D.getElementById)return;wire();
 const start=ctx=>{if(CTX)return;E=W.ZafaEarth;CTX={intel:ctx.intel,pos:ctx.pos,choke:E.data.choke};E.onOverlay(overlay);const t=$('ea-links-open');if(t)t.disabled=false};
 const tryCtx=()=>{const A=W.ZafaAgents,c=A&&A.ctx&&A.ctx();if(c){start(c);return true}return false};
 if(!tryCtx())D.addEventListener('zafa:ctx',tryCtx);
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
