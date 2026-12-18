/* ZAFA Earth agents: six rule-based agents read the public data already loaded on the page, fly from București to
   where the evidence is, scan it and report a finding with source and time. No AI service, no invented numbers. */
(function(){
'use strict';
const W=window,D=document;
const HQ={lat:44.43,lon:26.10,name:'București'};
const AGENTS=[
 {id:'mar',name:'Maritim',color:'#70d6f0',what:'strâmtori și tranzite',kw:['maritim','nava','nave','ship','strait','stramtoare','stramtori','canal','tranzit','petrolier','container','port']},
 {id:'orb',name:'Orbital',color:'#ffd27a',what:'sateliți și treceri',kw:['satelit','sateliti','orbita','orbital','iss','starlink','oneweb','gps','galileo','spatiu','space','statie']},
 {id:'ter',name:'Termic',color:'#ff6a3d',what:'incendii NASA și cutremure USGS',kw:['incendiu','incendii','foc','fire','fires','termic','firms','ardere','flacara']},
 {id:'aer',name:'Aerian',color:'#f5a3d0',what:'avioane ADS-B',kw:['avion','avioane','zbor','zboruri','aeroport','aerian','aircraft','plane','flight']},
 {id:'pos',name:'Poziționare',color:'#73dbb3',what:'speculatori CFTC',kw:['cftc','cot','pozitionare','positioning','speculatori','futures','fonduri','hedge']},
 {id:'mac',name:'Macro SUA',color:'#7fc8ff',what:'energie, alerte, TSA, VIX',kw:['energie','energy','curent','consum','eia','vreme','alerta','alerte','noaa','tsa','pasageri','vix','volatilitate','sua','usa']}
];
const AG={};AGENTS.forEach(a=>AG[a.id]=a);
const CME={lat:41.88,lon:-87.63,name:'CME Chicago'},ICE={lat:40.71,lon:-74.01,name:'ICE New York'};
const ICE_SYMS=['KC','SB','CC','CT'];
const EIA={CAL:[36.8,-119.4],CAR:[35.5,-79.5],CENT:[39.0,-98.0],FLA:[28.0,-81.7],MIDA:[40.0,-77.0],MIDW:[41.8,-89.5],NE:[42.4,-71.5],NW:[45.5,-120.5],NY:[42.9,-75.5],SE:[33.0,-84.5],SW:[34.0,-111.0],TEN:[35.8,-86.5],TEX:[31.0,-99.0]};
const HUBS={London:[51.47,-0.45],Frankfurt:[50.04,8.56],'New York':[40.64,-73.78],Paris:[49.01,2.55],Amsterdam:[52.31,4.76],Madrid:[40.49,-3.57],Rome:[41.8,12.25],Bucharest:[44.57,26.08],Istanbul:[41.26,28.74],Chicago:[41.98,-87.9],'Los Angeles':[33.94,-118.41],Atlanta:[33.64,-84.43],Dallas:[32.9,-97.04],Tokyo:[35.55,139.78],Singapore:[1.36,103.99]};
const MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];

/* ---------- helpers ---------- */
const pad=n=>String(n).padStart(2,'0');
function num(v,d){if(v==null||!isFinite(v))return '—';return Math.abs(v).toFixed(d||0).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.').replace(/^/,v<0?'−':'')}
/* The newest EIA-930 hours are often only partly reported. Compare an hour that is at least 3 hours older than the newest one with the same hour a day before. */
function settled(r){const h=Array.isArray(r&&r.history)?r.history:[];if(h.length<30)return null;const last=Date.parse(h[h.length-1][0]);let i=h.length-1;while(i>=0&&last-Date.parse(h[i][0])<3*36e5)i--;if(i<0)return null;const t=Date.parse(h[i][0]),v=h[i][1];let p=null;for(let k=i-1;k>=0;k--){const d=t-Date.parse(h[k][0]);if(d===864e5){p=h[k][1];break}if(d>864e5)break}if(!isFinite(v)||!isFinite(p)||!p)return null;return {t:t,v:v,ch:100*(v/p-1)}}
function sgn(v,d){return v==null||!isFinite(v)?'—':(v>0?'+':'')+num(v,d)}
function day(s){const d=new Date(String(s).length<=10?s+'T00:00:00Z':s);return isNaN(d)?String(s):d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]}
function hm(ms){const d=new Date(ms);return pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+' UTC'}
function fold(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ș|ş/g,'s').replace(/ț|ţ/g,'t')}
function stats(a){const v=a.filter(x=>isFinite(x));if(v.length<2)return null;const m=v.reduce((s,x)=>s+x,0)/v.length,sd=Math.sqrt(v.reduce((s,x)=>s+(x-m)*(x-m),0)/(v.length-1));return {mean:m,sd:sd,min:Math.min.apply(null,v),max:Math.max.apply(null,v),n:v.length}}
function region(lat,lon){
 const B=[['Golful Persic',23,32,46,57],['Orientul Mijlociu',12,38,34,63],['Sahel',10,18,-18,40],['Africa de Vest',4,10,-18,10],['Africa Centrală',-6,10,10,32],['Africa de Est',-12,12,32,52],['Africa de Sud',-35,-6,10,42],['Africa de Nord',18,37,-18,34],['Europa',36,72,-12,45],['Rusia și Siberia',45,78,45,180],['Asia Centrală',35,55,45,90],['India',6,35,68,92],['Asia de Sud-Est',-11,22,92,141],['China',20,45,92,125],['Japonia și Coreea',30,46,125,146],['Australia',-45,-10,112,155],['America de Sud',-56,13,-82,-34],['America Centrală',7,23,-118,-60],['Canada și Alaska',50,72,-170,-52],['SUA',24,50,-125,-66]];
 for(const b of B)if(lat>=b[1]&&lat<=b[2]&&lon>=b[3]&&lon<=b[4])return b[0];
 return lat>60?'Arctica':lat<-60?'Antarctica':'ocean / altă zonă';
}
function F(agent,o){return Object.assign({agent:agent,score:20,far:false,tags:[]},o)}

/* ---------- rules ---------- */
function maritime(intel){
 const ck=intel&&intel.feeds&&intel.feeds.chokepoints,out=[];if(!ck||!Array.isArray(ck.items))return out;
 const C=(W.ZafaEarth&&W.ZafaEarth.data&&W.ZafaEarth.data.choke)||[];
 ck.items.forEach(k=>{
  const pos=C.find(c=>c.name===k.name);if(!pos||!isFinite(k.value))return;
  const h=(k.history||[]).map(r=>+r[1]),st=stats(h.slice(0,-1)),z=st&&st.sd>0?(k.value-st.mean)/st.sd:null;
  const isMin=st&&k.value<=st.min,isMax=st&&k.value>=st.max;
  const short=k.name.replace(/ (Strait|Canal|Channel|Passage)$/,'').replace(/^Strait of /,'');
  let txt=num(k.value,0)+' tranzite pe '+day(k.asOf)+' ('+num(k.tankers,0)+' petroliere, '+num(k.containers,0)+' portcontainere). Media pe 7 zile: '+sgn(k.change7d,1)+'% față de săptămâna anterioară.';
  if(st)txt+=' Media ultimelor '+st.n+' zile: '+num(st.mean,0)+'.';
  const partial=st&&st.mean>=8&&k.value<st.mean*.25;
  if(partial)txt+=' Valoarea din ultima zi e foarte mică față de medie: PortWatch poate avea ziua incompletă, așa că tratează cifra cu prudență.';
  else if(isMin)txt+=' Cel mai scăzut nivel din ultimele '+(st.n+1)+' zile.';else if(isMax)txt+=' Cel mai ridicat nivel din ultimele '+(st.n+1)+' zile.';
  const thin=!st||st.mean<8,vol=thin?.25:Math.min(1,st.mean/30);if(thin)txt+=' Trafic foarte mic: procentele sar mult de la o zi la alta.';
  const far=!thin&&!partial&&((z!=null&&Math.abs(z)>=2)||Math.abs(k.change7d)>=25);
  out.push(F('mar',{title:short+': '+sgn(k.change7d,1)+'% în 7 zile',text:txt,lat:pos.lat,lon:pos.lon,place:k.name,src:'IMF PortWatch',asOf:k.asOf,
   score:Math.min(100,(Math.abs(k.change7d||0)*1.3+(z!=null?Math.min(4,Math.abs(z))*12:0)+(isMin||isMax?15:0))*vol+Math.min(15,k.value/10)),far:far,target:{type:'choke',key:k.name},links:'choke:'+k.name,tags:[fold(k.name),fold(short)]}));
 });
 return out;
}
function seismic(E){
 const Q=E&&E.data&&E.data.quakes||[],meta=E&&E.data&&E.data.quakesMeta,out=[];if(!Q.length)return out;
 const n5=Q.filter(q=>q.mag>=5).length;
 Q.slice().sort((a,b)=>b.mag-a.mag||b.t-a.t).slice(0,6).forEach((q,r)=>{
  let txt='Cutremur de magnitudine '+num(q.mag,1)+' la '+num(q.dep,0)+' km adâncime, '+day(new Date(q.t).toISOString())+' la '+hm(q.t)+'. În ultimele 7 zile USGS a înregistrat '+num(Q.length,0)+' cutremure de 2,5+, din care '+num(n5,0)+' de 5+.';
  if(q.tsunami)txt+=' USGS a marcat evenimentul pentru informare tsunami; verifică avertizările oficiale.';
  if(q.alert&&q.alert!=='green')txt+=' Alertă PAGER '+({yellow:'galbenă',orange:'portocalie',red:'roșie'}[q.alert]||q.alert)+' pentru impact estimat.';
  out.push(F('ter',{title:'Seism M'+num(q.mag,1)+' · '+(q.place||region(q.lat,q.lon)),text:txt,lat:q.lat,lon:q.lon,place:q.place||region(q.lat,q.lon),src:'USGS Earthquake Hazards Program',asOf:meta&&meta.asOf,score:Math.max(8,Math.round(q.mag*11)-r*4),far:q.mag>=6.5||(q.alert&&q.alert!=='green'),target:{type:'quake',key:q.id},ownTags:true,tags:[fold(q.place),'cutremur','cutremure','seism','seismic','earthquake','quake','usgs','tsunami']}))});
 return out;
}
function thermal(intel,E){
 const fi=intel&&intel.feeds&&intel.feeds.orbit,out=[];
 const FS=E&&E.data&&E.data.fires&&E.data.fires.length?E.data.fires:null,meta=E&&E.data&&E.data.firesMeta||fi;
 let rows;
 if(FS)rows=FS.map((f,i)=>({lon:f.lon,lat:f.lat,n:f.n||1,frp:f.sum||f.frp,max:f.frp,t:f.t,i:i}));
 else if(fi&&Array.isArray(fi.points))rows=fi.points.map((p,i)=>({lon:+p[0],lat:+p[1],n:1,frp:+p[2],max:+p[2],t:Date.parse(p[3]),i:i}));
 else return out;
 const cells={};
 rows.forEach(r=>{if(!isFinite(r.lon)||!isFinite(r.lat)||!isFinite(r.frp)||!isFinite(r.t))return;
  const k=Math.floor(r.lat/4)+':'+Math.floor(r.lon/4),c=cells[k]||(cells[k]={n:0,frp:0,la:0,lo:0,max:0,maxI:r.i,maxT:r.t,last:0});
  c.n+=r.n;c.frp+=r.frp;c.la+=r.lat*r.frp;c.lo+=r.lon*r.frp;if(r.max>c.max){c.max=r.max;c.maxI=r.i;c.maxT=r.t}c.last=Math.max(c.last,r.t)});
 const L=Object.values(cells).filter(c=>c.frp>0).sort((a,b)=>b.frp-a.frp),tot=L.reduce((s,c)=>s+c.frp,0)||1,all=meta&&meta.value;
 L.slice(0,8).forEach((c,r)=>{const lat=c.la/c.frp,lon=c.lo/c.frp,reg=region(lat,lon),gulf=reg==='Golful Persic'||reg==='Orientul Mijlociu';
  let txt=num(c.n,0)+' detecții termice în 24 h, cu putere radiativă totală de '+num(c.frp,0)+' MW ('+num(100*c.frp/tot,0)+'% din puterea tuturor '+(all?num(all,0)+' ':'')+'detecțiilor publicate). Cea mai puternică: '+num(c.max,0)+' MW la '+hm(c.maxT)+'.';
  if(gulf)txt+=' Zonă cu multe flăcări de gaz la sonde: o parte pot fi surse industriale, nu incendii.';
  out.push(F('ter',{title:'Focar termic · '+reg+' ('+num(Math.abs(lat),0)+'°'+(lat>=0?'N':'S')+', '+num(Math.abs(lon),0)+'°'+(lon>=0?'E':'V')+')',text:txt,lat:lat,lon:lon,place:reg,src:'NASA FIRMS VIIRS NOAA-20',asOf:meta&&meta.asOf||fi.asOf,score:Math.max(10,70-r*8),far:r===0&&c.frp/tot>.25,links:gulf?'thermal:gulf':null,target:{type:'fire',key:c.maxI},tags:[fold(reg)]}))});
 return out;
}
function orbital(E){
 const out=[];if(!E||!E.data||!E.data.sats.length)return out;
 const now=E.state.sim,S=E.data.sats;let up=0,upStar=0,low=null;
 S.forEach(s=>{const st=E.satState(s,now),el=E.elevation(st.x,HQ);if(el>0){up++;if(s.group==='Starlink')upStar++}});
 out.push(F('orb',{title:num(up,0)+' sateliți deasupra Bucureștiului acum',text:'La '+hm(now)+' sunt '+num(up,0)+' sateliți deasupra orizontului Bucureștiului, din care '+num(upStar,0)+' Starlink. Calcul din elementele orbitale publice pentru '+num(S.length,0)+' sateliți.',lat:HQ.lat,lon:HQ.lon,place:'București',src:E.data.satRaw?E.data.satRaw.source:'elemente orbitale publice',asOf:E.data.satRaw?E.data.satRaw.updatedAt:null,score:35,tags:['bucuresti','deasupra','cer']}));
 const iss=S.find(s=>s.norad===25544);if(iss){const st=E.satState(iss,now),p=E.nextPass(iss,now,HQ,10);
  out.push(F('orb',{title:'ISS: '+(p?'trece peste București la '+hm(p.aos):'nicio trecere vizibilă în 24 h'),text:'Stația Spațială Internațională este acum la '+num(st.alt,0)+' km, deasupra '+region(st.lat,st.lon)+' ('+num(st.lat,1)+'°, '+num(st.lon,1)+'°), cu '+num(st.speed,2)+' km/s.'+(p?' Următoarea trecere peste 10°: '+hm(p.aos)+', maxim '+num(p.maxEl,0)+'°'+(p.los?', '+Math.round((p.los-p.aos)/6e4)+' min':'')+'.':''),lat:st.lat,lon:st.lon,place:'ISS',src:'CelesTrak / NORAD',asOf:new Date(iss.ep).toISOString(),score:45,target:{type:'sat',key:25544},tags:['iss','zarya','statia spatiala']}))}
 const cnt={};S.forEach(s=>cnt[s.group]=(cnt[s.group]||0)+1);
 if(cnt.Starlink)out.push(F('orb',{title:'Starlink: '+num(cnt.Starlink,0)+' sateliți urmăriți',text:'Starlink are '+num(cnt.Starlink,0)+' din cei '+num(S.length,0)+' sateliți din setul public ('+num(100*cnt.Starlink/S.length,0)+'%). OneWeb: '+num(cnt.OneWeb||0,0)+'. Geostaționari: '+num(cnt['Geostaționari']||0,0)+'.',lat:HQ.lat,lon:HQ.lon,place:'orbită joasă',src:E.data.satRaw?E.data.satRaw.source:'',asOf:E.data.satRaw?E.data.satRaw.updatedAt:null,score:22,tags:['starlink','oneweb','constelatie']}));
 return out;
}
function orbitalFor(E,q){
 if(!E||!E.data)return [];const Q=q.toUpperCase().trim();if(Q.length<3)return [];
 const S=E.data.sats,hits=S.filter(s=>s.name.toUpperCase().includes(Q)||String(s.norad)===Q).slice(0,3);
 return hits.map(s=>{const st=E.satState(s,E.state.sim),p=E.nextPass(s,E.state.sim,HQ,10);
  return F('orb',{title:s.name+': '+num(st.alt,0)+' km',text:s.group+', NORAD '+s.norad+'. Acum deasupra '+region(st.lat,st.lon)+', perioadă '+num(s.period,1)+' min, înclinație '+num(s.inc*180/Math.PI,1)+'°.'+(p?' Trece peste București la '+hm(p.aos)+', maxim '+num(p.maxEl,0)+'°.':' Nicio trecere peste 10° în 24 h.'),lat:st.lat,lon:st.lon,place:s.name,src:'elemente orbitale publice',asOf:new Date(s.ep).toISOString(),score:50,target:{type:'sat',key:s.norad},tags:[fold(s.name)]})});
}
function aerial(mob){
 const ac=mob&&mob.feeds&&mob.feeds.aircraft,out=[];if(!ac||!Array.isArray(ac.points)||!ac.points.length)return out;
 const by={};ac.points.forEach(p=>{const r=p[5];if(!r)return;(by[r]||(by[r]=[])).push(p)});
 const L=Object.keys(by).filter(k=>HUBS[k]).sort((a,b)=>by[b].length-by[a].length),t=Date.parse(ac.asOf);
 L.forEach((k,i)=>{const pts=by[k],alts=pts.map(p=>+p[3]).filter(isFinite).sort((a,b)=>a-b),med=alts.length?alts[Math.floor(alts.length/2)]:null,low=alts.filter(a=>a<10000).length;
  out.push(F('aer',{title:k+': '+pts.length+' avioane în eșantion',text:'Instantaneu ADS-B la '+(isFinite(t)?hm(t):'—')+': '+pts.length+' avioane în jurul '+k+' ('+low+' sub 10.000 ft, adică în apropiere sau aterizare). Altitudine mediană: '+num(med,0)+' ft. Eșantion din '+L.length+' aeroporturi, nu trafic global.',lat:HUBS[k][0],lon:HUBS[k][1],place:k,src:'adsb.lol (ODbL)',asOf:ac.asOf,score:i===0?30:12,tags:[fold(k)]}))});
 return out;
}
function positioning(P){
 const out=[];if(!P||!Array.isArray(P.weeks)||!Array.isArray(P.contracts))return out;const n=P.weeks.length;
 P.contracts.forEach(c=>{
  if(!Array.isArray(c.oi)||c.oi.length!==n)return;
  const pct=c.oi.map((oi,i)=>oi>0&&isFinite(c.specLong[i])&&isFinite(c.specShort[i])?100*(c.specLong[i]-c.specShort[i])/oi:null);
  const last=pct[n-1],win=pct.slice(Math.max(0,n-156)).filter(v=>v!=null);if(last==null||win.length<26)return;
  const le=win.filter(v=>v<=last).length,p=Math.round(100*(le-1)/(win.length-1)),chg=pct[n-2]!=null?last-pct[n-2]:null;
  const g=P.groups&&P.groups[c.report],spec=g&&g.spec||'speculatori',ex=ICE_SYMS.indexOf(c.sym)>=0?ICE:CME;
  const word=p>=90?'aproape de cel mai long nivel din ultimii 3 ani':p<=10?'aproape de cel mai short nivel din ultimii 3 ani':p>=70?'mai long decât de obicei în ultimii 3 ani':p<=30?'mai short decât de obicei în ultimii 3 ani':'în zona obișnuită a ultimilor 3 ani';
  out.push(F('pos',{title:c.name+' ('+c.sym+'): percentila '+p,text:spec+' au poziție netă de '+sgn(last,1)+'% din open interest, '+word+'. Schimbare față de săptămâna anterioară: '+sgn(chg,1)+' pp. Raport CFTC din '+day(P.asOf)+'.',lat:ex.lat,lon:ex.lon,place:ex.name,src:'CFTC Commitments of Traders',asOf:P.asOf,
   score:Math.max(Math.abs(p-50)*1.4,chg!=null?Math.abs(chg)*6:0),far:p>=95||p<=5,tags:[fold(c.sym),fold(c.name)],link:'./positioning.html#'+c.sym,links:'pos:'+c.sym}));
 });
 return out;
}
function macro(intel){
 const f=intel&&intel.feeds,out=[];if(!f)return out;
 const re=f.regional_energy;if(re&&Array.isArray(re.items))re.items.forEach(r=>{const c=EIA[r.id],q=settled(r);if(!c||!q)return;
  out.push(F('mac',{title:'Consum electric '+r.name+': '+sgn(q.ch,1)+'% în 24 h',text:'Cerere raportată '+num(q.v,0)+' MW la '+hm(q.t)+', '+sgn(q.ch,1)+'% față de aceeași oră cu o zi înainte (EIA-930). Ultimele 3 ore nu sunt folosite: sunt adesea raportate parțial.',lat:c[0],lon:c[1],place:r.name,src:'EIA-930',asOf:new Date(q.t).toISOString(),score:Math.min(60,Math.abs(q.ch)*4),far:Math.abs(q.ch)>=15,links:'region:'+r.id,tags:[fold(r.name),fold(r.id)]}))});
 const w=f.weather;if(w&&Array.isArray(w.items)&&w.items.length){const tot=w.items.reduce((s,i)=>s+(+i.count||0),0);
  out.push(F('mac',{title:tot+' alerte meteo severe active în SUA',text:'NOAA/NWS: '+w.items.slice(0,3).map(i=>i.name+' '+i.count).join(', ')+'.',lat:39,lon:-98,place:'SUA',src:'NOAA / NWS',asOf:w.asOf,score:Math.min(40,tot/3),tags:['alerte','vreme','noaa']}))}
 const t=f.passengers;if(t&&Array.isArray(t.history)&&t.history.length>14){const h=t.history,last=h[h.length-1],st=stats(h.slice(-29,-1).map(r=>+r[1]));
  if(st)out.push(F('mac',{title:'TSA: '+num(last[1]/1e6,2)+' mil. pasageri pe '+day(last[0]),text:'Controale de securitate în aeroporturile SUA: '+num(last[1],0)+', '+sgn(100*(last[1]-st.mean)/st.mean,1)+'% față de media ultimelor 4 săptămâni.',lat:38.9,lon:-77.04,place:'Washington',src:'TSA',asOf:last[0],score:15,tags:['tsa','pasageri','aeroporturi']}))}
 const v=f.volcurve;if(v&&Array.isArray(v.items)){const g=n=>(v.items.find(i=>i.name===n)||{}).value,vix=g('VIX'),v3=g('VIX3M');
  if(isFinite(vix))out.push(F('mac',{title:'VIX '+num(vix,2)+(isFinite(v3)?(vix>v3?' · curbă inversată':' · curbă normală'):''),text:'Închideri Cboe din '+day(v.asOf)+': '+v.items.map(i=>i.name+' '+num(i.value,2)).join(', ')+'.'+(isFinite(v3)&&vix>v3?' VIX peste VIX3M: piața plătește mai mult protecția pe termen scurt (stres).':''),lat:41.88,lon:-87.63,place:'Cboe Chicago',src:'Cboe',asOf:v.asOf,score:isFinite(v3)&&vix>v3?55:25,far:isFinite(v3)&&vix>v3,links:'vol:VIX',tags:['vix','volatilitate','cboe']}))}
 return out;
}
function all(ctx){
 const L=[].concat(maritime(ctx.intel),thermal(ctx.intel,ctx.E),seismic(ctx.E),orbital(ctx.E),aerial(ctx.mob),positioning(ctx.pos),macro(ctx.intel));
 L.forEach((f,i)=>{f.id=f.agent+':'+f.title;f.tags=f.tags.concat(f.ownTags?[]:AG[f.agent].kw,[fold(f.place||'')])});return L;
}
function match(q,L,ctx){
 const Q=fold(q).trim();if(!Q)return [];
 const toks=Q.split(/[\s,.;:!?]+/).filter(t=>t.length>=2);
 const score=f=>{let s=0;const T=fold(f.title+' '+(f.place||''));toks.forEach(t=>{if(f.tags.some(g=>g===t))s+=3;else if(t.length>=3&&(f.tags.some(g=>g.startsWith(t)||(g.length>=4&&g.includes(t)))||T.includes(t)))s+=2});return s};
 let R=L.map(f=>({f:f,s:score(f)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||b.f.score-a.f.score).map(x=>x.f);
 if(ctx&&ctx.E&&!R.length){const o=orbitalFor(ctx.E,q);if(o.length)R=o}
 const per={};return R.filter(f=>{per[f.agent]=(per[f.agent]||0)+1;return per[f.agent]<=3}).slice(0,6);
}
function top(L){const best={};L.forEach(f=>{if(!best[f.agent]||f.score>best[f.agent].score)best[f.agent]=f});return AGENTS.map(a=>best[a.id]).filter(Boolean)}

const api={settled:settled,ctx:()=>CTX,AGENTS:AGENTS,HQ:HQ,rules:{maritime:maritime,thermal:thermal,orbital:orbital,orbitalFor:orbitalFor,aerial:aerial,positioning:positioning,macro:macro},all:all,match:match,top:top,region:region,fold:fold};
W.ZafaAgents=api;

/* ---------- flight and UI ---------- */
const reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
const DEG=Math.PI/180;
const $=id=>D.getElementById(id);
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function vec(lat,lon,r){const f=lat*DEG,l=lon*DEG;return [r*Math.cos(f)*Math.cos(l),r*Math.sin(f),-r*Math.cos(f)*Math.sin(l)]}
function slerp(a,b,t){const A=vec(a.lat,a.lon,1),B=vec(b.lat,b.lon,1),d=Math.max(-1,Math.min(1,A[0]*B[0]+A[1]*B[1]+A[2]*B[2])),w=Math.acos(d);if(w<1e-4)return {v:A,w:0};
 const s=Math.sin(w),k1=Math.sin((1-t)*w)/s,k2=Math.sin(t*w)/s;return {v:[A[0]*k1+B[0]*k2,A[1]*k1+B[1]*k2,A[2]*k1+B[2]*k2],w:w}}
const RUN={};let E=null,CTX=null,FINDINGS=[],feed=[],patrolIdx=0,patrolTimer=null,lastQuery=0;
function agentState(id){return RUN[id]||(RUN[id]={id:id,phase:'idle',queue:[],from:HQ,to:HQ,t0:0,dur:0,trail:[],cur:HQ,ang:Math.random()*6.28})}
function status(a){const s=agentState(a.id);return s.phase==='fly'?'zboară spre '+(s.task.place||'țintă'):s.phase==='scan'?'scanează '+(s.task.place||''):s.phase==='home'?'revine la bază':'în bază · '+a.what}
function dispatch(f,quick){
 const s=agentState(f.agent);s.queue.push(f);if(s.phase==='idle'||s.phase==='home')next(s,quick);
}
function next(s,quick){
 const f=s.queue.shift();if(!f){s.phase='home';s.from=s.cur;s.to=HQ;s.t0=performance.now();s.dur=reduce?0:1600;return}
 s.task=f;s.phase='fly';s.from=s.cur||HQ;s.to={lat:f.lat,lon:f.lon};const w=slerp(s.from,s.to,0).w||0;s.t0=performance.now();s.dur=reduce||quick?0:900+w*1500;roster();
}
function tick(now){
 AGENTS.forEach(a=>{const s=agentState(a.id),t=s.dur?Math.min(1,(now-s.t0)/s.dur):1;
  if(s.phase==='fly'||s.phase==='home'){const e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,g=slerp(s.from,s.to,e),h=1+.02+Math.sin(Math.PI*e)*Math.min(.22,.05+g.w*.12);
   s.pos=[g.v[0]*h,g.v[1]*h,g.v[2]*h];const r=Math.hypot(g.v[0],g.v[1],g.v[2])||1;s.cur={lat:Math.asin(g.v[1]/r)/DEG,lon:Math.atan2(-g.v[2],g.v[0])/DEG};
   if(t>=1){if(s.phase==='fly'){s.phase='scan';s.t0=now;s.dur=reduce?0:1400;roster()}else{s.phase='idle';s.trail=[];roster()}}}
  else if(s.phase==='scan'){s.pos=vec(s.to.lat,s.to.lon,1.02);if(t>=1){report(s.task,a);s.phase='done';next(s)}}
  else{s.ang+=.012;const o={lat:HQ.lat+Math.sin(s.ang+a.id.length)*1.6,lon:HQ.lon+Math.cos(s.ang*1.1+a.id.charCodeAt(0))*2.2};s.pos=vec(o.lat,o.lon,1.025+.006*Math.sin(s.ang*3));s.cur=o}
  if(!reduce&&s.pos){s.trail.push(s.pos);if(s.trail.length>(s.phase==='fly'||s.phase==='home'?46:10))s.trail.shift()}
 });
}
function rgba(hex,a){const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a.toFixed(3)+')'}
function draw(x){
 if(!E||!enabled)return;const now=performance.now();tick(now);
 AGENTS.forEach(a=>{const s=agentState(a.id);
  for(let i=1;i<s.trail.length;i++){const p0=E.screen(s.trail[i-1]),p1=E.screen(s.trail[i]);if(!p0||!p1)continue;x.strokeStyle=rgba(a.color,.05+.6*i/s.trail.length);x.lineWidth=1+2*i/s.trail.length;x.beginPath();x.moveTo(p0.x,p0.y);x.lineTo(p1.x,p1.y);x.stroke()}
  if(s.phase==='scan'&&s.task){const p=E.screen(vec(s.task.lat,s.task.lon,1.002));if(p){const k=((now-s.t0)/700)%1;[k,(k+.5)%1].forEach(q=>{x.strokeStyle=rgba(a.color,.85*(1-q));x.lineWidth=1.5;x.beginPath();x.arc(p.x,p.y,6+q*34,0,Math.PI*2);x.stroke()});
   x.strokeStyle=rgba(a.color,.5);x.setLineDash([2,3]);x.beginPath();x.moveTo(p.x-40,p.y);x.lineTo(p.x+40,p.y);x.moveTo(p.x,p.y-40);x.lineTo(p.x,p.y+40);x.stroke();x.setLineDash([])}}
  const p=s.pos&&E.screen(s.pos);if(!p)return;
  const g=x.createRadialGradient(p.x,p.y,0,p.x,p.y,12);g.addColorStop(0,rgba(a.color,1));g.addColorStop(.3,rgba(a.color,.55));g.addColorStop(1,rgba(a.color,0));x.fillStyle=g;x.beginPath();x.arc(p.x,p.y,12,0,Math.PI*2);x.fill();
  x.fillStyle='#fff';x.beginPath();x.arc(p.x,p.y,2.2,0,Math.PI*2);x.fill();
  if(s.phase!=='idle'){x.font='600 11px Inter,system-ui,sans-serif';x.fillStyle=rgba(a.color,.95);x.fillText(a.name+(s.phase==='scan'?' · scanează':''),p.x+10,p.y-10)}
 });
}
function roster(){const el=$('ea-agents');if(!el)return;el.querySelectorAll('[data-agent]').forEach(r=>{const a=AG[r.getAttribute('data-agent')],s=agentState(a.id);r.querySelector('small').textContent=status(a);r.classList.toggle('busy',s.phase!=='idle')})}
function report(f,a){
 feed.unshift({f:f,at:Date.now()});if(feed.length>40)feed.pop();renderFeed();
}
function renderFeed(){
 const el=$('ea-feed');if(!el)return;el.innerHTML='';
 if(!feed.length){el.innerHTML='<li class="ea-more">Agenții sunt în drum spre surse…</li>';return}
 feed.forEach(({f,at})=>{const a=AG[f.agent],li=D.createElement('li'),b=D.createElement('button');b.type='button';b.className='ea-card';
  b.innerHTML='<span class="ea-card-h"><i></i>'+esc(a.name)+' · '+esc(hm(at))+(f.far?'<b>departe de normal</b>':'')+'</span><strong>'+esc(f.title)+'</strong><span class="ea-card-t">'+esc(f.text)+'</span><small>Sursa: '+esc(f.src)+(f.asOf?' · '+esc(day(f.asOf)):'')+'</small>';
  b.querySelector('i').style.background=a.color;b.addEventListener('click',()=>focus(f));li.appendChild(b);
  if(f.links){const l=D.createElement('button');l.type='button';l.className='ea-card-link';l.setAttribute('data-links',f.links);l.textContent='Legături →';li.appendChild(l)}
  if(f.link){const l=D.createElement('a');l.href=f.link;l.className='ea-card-link';l.textContent='Deschide în Positioning ↗';li.appendChild(l)}
  el.appendChild(li)});
}
function focus(f){if(!E)return;if(f.target&&E.focusKey(f.target.type,f.target.key))return;E.flyTo(f.lat,f.lon,2.2);E.hideHero()}
function ask(q){
 const out=$('ea-ask-out');lastQuery=Date.now();if(!q.trim())return;
 const R=match(q,FINDINGS,CTX);
 if(!R.length){if(out)out.textContent='Niciun agent nu a găsit „'+q.trim()+'” în datele publice încărcate (strâmtori, sateliți, incendii, aeroporturi, piețe CFTC, regiuni EIA). Nu inventăm răspunsuri.';return}
 if(out)out.textContent=R.length+' '+(R.length===1?'agent pleacă':'misiuni pornite')+': '+R.map(f=>AG[f.agent].name+' → '+(f.place||'')).join(' · ');
 R.forEach(f=>dispatch(f));const f0=R[0];E.flyTo(f0.lat,f0.lon,Math.max(2.4,E.cam?Math.min(E.cam.dist,3.4):3));E.hideHero();
}
function patrol(){
 if(Date.now()-lastQuery<45000||D.hidden)return;
 const ranked=FINDINGS.slice().sort((a,b)=>b.score-a.score),seen=new Set(feed.map(x=>x.f.id));
 const f=ranked.find(x=>!seen.has(x.id))||ranked[patrolIdx++%Math.max(1,ranked.length)];if(f)dispatch(f);
}
let enabled=true;
function ui(){
 const host=$('ea-pane-agents');if(!host)return;
 const r=$('ea-agents');if(r){r.innerHTML='';AGENTS.forEach(a=>{const li=D.createElement('li');li.setAttribute('data-agent',a.id);li.innerHTML='<i></i><span>'+esc(a.name)+'<small></small></span>';li.querySelector('i').style.background=a.color;r.appendChild(li)});roster()}
 const fm=$('ea-ask');if(fm)fm.addEventListener('submit',e=>{e.preventDefault();const i=$('ea-ask-q');ask(i?i.value:'')});
 D.querySelectorAll('[data-ask]').forEach(b=>b.addEventListener('click',()=>{const i=$('ea-ask-q');if(i)i.value=b.getAttribute('data-ask');ask(b.getAttribute('data-ask'))}));
 const tg=$('ea-agents-toggle');if(tg)tg.addEventListener('click',()=>{enabled=!enabled;tg.setAttribute('aria-pressed',enabled?'true':'false');tg.textContent=enabled?'Agenți vizibili':'Agenți ascunși'});
 renderFeed();
}
function getJSON(u){return W.fetch?W.fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null)}
function boot(){
 if(!W.ZafaEarth||!D.getElementById)return;
 ui();
 getJSON('./data/positioning.json').then(pos=>{W.ZafaEarth.onReady(e=>{if(E)return;E=e;
  CTX={E:E,intel:E.data.intel,mob:E.data.mob,pos:pos};FINDINGS=all(CTX);
  try{D.dispatchEvent(new CustomEvent('zafa:ctx'))}catch(e){}
  E.onOverlay(draw);
  const T=top(FINDINGS);T.forEach((f,i)=>setTimeout(()=>dispatch(f),reduce?0:900+i*650));setTimeout(()=>{if(E.hideHero)E.hideHero()},reduce?3000:6500);   // the title would sit under the agents' labels
  patrolTimer=setInterval(patrol,reduce?60000:16000);
  setInterval(()=>{const o=FINDINGS.filter(f=>f.agent!=='orb');FINDINGS=o.concat(orbital(E))},60000);
 })});
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
