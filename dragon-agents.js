/* ZAFA Dragon Agents Observatory
 * Original scene: a tilted dotted world, each research agent a pearl guarded by a small orbiting dragon,
 * beams descend to where that agent's data really comes from (FIRMS detections, chokepoints, AIS, ADS-B, US agencies).
 * Status, facts and timestamps come from data/agent_report.json, data/intelligence.json and data/mobility.json.
 * Motion is decorative; an agent without a validated report is drawn dim with a dashed beam and labelled "Fără raport valid", or "Sursă indisponibilă" when its source gave no facts at all.
 * Selecting a pearl drives the existing Agent Trace panel (neural-pulse.js) by activating its accessible node.
 */
(()=>{
'use strict';
const W=typeof window!=='undefined'?window:null;if(!W||typeof document==='undefined')return;
const panel=document.getElementById('np-agents');if(!panel)return;
const reduce=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches,DPR=Math.min(W.devicePixelRatio||1,2),TAU=Math.PI*2;
const isNum=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const fmt=(v,d=0)=>isNum(v)?v.toLocaleString('ro-RO',{maximumFractionDigits:d}):'—';
const stamp=t=>typeof t==='string'?t.replace('T',' ').slice(0,16):'—';
const ageH=t=>{const x=Date.parse(t);return isNum(x)?(Date.now()-x)/3600000:Infinity};
// Where each agent's evidence is published or observed (agency HQ or observation network), lon/lat.
const HOME={macro:[-77.04,38.89],position:[-87.63,41.88],market:[-74.01,40.71],risk:[-87.64,41.88],attention:[-122.42,37.77],news:[-0.12,51.5],weather:[-97.5,35.5],orbit:null,official:[-77.04,38.89],energy:[-97.7,31],maritime:null,volcurve:[-87.64,41.88],shortvolume:[-74.01,40.71],passengers:[-84.43,33.64],contracts:[-77.04,38.89]};
const HUE={macro:[241,213,157],position:[115,219,179],market:[241,213,157],risk:[240,131,128],attention:[200,170,255],news:[180,190,210],weather:[140,200,240],orbit:[255,150,70],official:[241,213,157],energy:[255,206,120],maritime:[112,214,240],volcurve:[240,131,128],shortvolume:[200,170,255],passengers:[229,212,154],contracts:[150,220,190]};
const GLYPH={macro:'帝',position:'忍',market:'市',risk:'險',attention:'眼',news:'聞',weather:'雨',orbit:'星',official:'官',energy:'電',maritime:'船',volcurve:'波',shortvolume:'影',passengers:'旅',contracts:'約'};
const CHOKE={'Suez Canal':[32.35,30.5],'Panama Canal':[-79.7,9.1],'Strait of Hormuz':[56.4,26.6],'Malacca Strait':[101.2,2.5],'Bab el-Mandeb Strait':[43.3,12.6],'Gibraltar Strait':[-5.6,35.95],'Bosporus Strait':[29.05,41.1],'Taiwan Strait':[119.5,24.3],'Dover Strait':[1.45,51],'Cape of Good Hope':[18.5,-34.4],'Korea Strait':[129.2,34.4],'Luzon Strait':[121,20.5]};
const rgba=(c,a)=>'rgba('+c[0]+','+c[1]+','+c[2]+','+clamp(a,0,1).toFixed(3)+')';

const split=panel.querySelector('.np-split'),stage=panel.querySelector('.np-chart-stage');if(!split||!stage)return;
const host=el('div','dg-observatory');const cv=el('canvas','dg-canvas');cv.setAttribute('role','img');cv.setAttribute('aria-label','Observator agenți: fiecare perlă este un agent de cercetare, razele coboară spre sursele lui de date.');
const tip=el('div','dg-tip');tip.hidden=true;const strip=el('div','dg-strip');const live=el('p','dg-live');live.setAttribute('role','status');
host.append(cv,tip,live,strip);split.insertBefore(host,stage);stage.classList.add('dg-sr');panel.classList.add('dg-enabled');

let report=null,alt=null,mob=null,dots=[],agents=[],hover=null,selected=null,t0=performance.now(),tilt=.92,yaw=0,targetYaw=0,visible=true,lastPulse=0;
const get=async u=>{try{const r=await fetch(u,{cache:'no-store'});return r.ok?await r.json():null}catch{return null}};

function landDots(geo){
 const polys=[];for(const f of geo?.features||[]){const g=f.geometry;if(!g)continue;const ps=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];for(const p of ps){const r=p[0];if(!r)continue;let a=180,b=-180,c=90,d=-90;for(const [x,y] of r){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y)}polys.push({r,a,b,c,d})}}
 const inside=(x,y,r)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)k=!k}return k};
 const out=[];for(let lat=-56;lat<=78;lat+=2.2)for(let lon=-178;lon<=178;lon+=2.2){if(polys.some(p=>lon>=p.a&&lon<=p.b&&lat>=p.c&&lat<=p.d&&inside(lon,lat,p.r)))out.push([lon,lat])}
 return out;
}
function targetsFor(a){
 const id=a.id,out=[];
 if(id==='orbit'){const pts=(alt?.feeds?.orbit?.points||[]).filter(p=>isNum(p[0])&&isNum(p[1])).slice().sort((x,y)=>(y[2]||0)-(x[2]||0)).slice(0,14);for(const p of pts)out.push([p[0],p[1]])}
 else if(id==='maritime'){for(const it of alt?.feeds?.chokepoints?.items||[]){const ll=CHOKE[it.name];if(ll)out.push(ll)}if(!out.length)out.push([32.35,30.5])}
 else if(id==='passengers'){out.push(HOME.passengers);for(const p of (mob?.feeds?.aircraft?.points||[]).slice(0,10))if(isNum(p[0]))out.push([p[0],p[1]])}
 else if(HOME[id])out.push(HOME[id]);
 return out.length?out:[[0,20]];
}
function build(){
 const list=report?.agents||[],ok=ageH(report?.generatedAt)<=4;
 agents=list.map((a,i)=>({id:a.id,name:a.name.replace(' Agent','').replace('Government Contracts','Gov contracts'),full:a.name,ready:ok&&a.status==='ready',mode:a.mode,facts:a.facts||[],notes:a.notes||[],i,n:list.length,targets:targetsFor(a),hue:HUE[a.id]||[241,213,157],glyph:GLYPH[a.id]||'龍',phase:i*1.7,x:0,y:0,r:0,flow:[]}));
 if(!selected||!agents.some(a=>a.id===selected))selected=(agents.find(a=>a.ready)||agents[0])?.id||null;
 renderStrip();
}
// ---------------------------------------------------------------- bottom strip: real figures with dates
function spark(c,vals,col){const ctx=c.getContext?.('2d');if(!ctx||vals.length<2)return;const w=c.width=120*DPR,h=c.height=26*DPR;ctx.scale(DPR,DPR);const lo=Math.min(...vals),hi=Math.max(...vals),X=i=>i/(vals.length-1)*118+1,Y=v=>24-(v-lo)/(hi-lo||1)*22;ctx.strokeStyle=col;ctx.lineWidth=1.1;ctx.beginPath();vals.forEach((v,i)=>i?ctx.lineTo(X(i),Y(v)):ctx.moveTo(X(i),Y(v)));ctx.stroke();ctx.fillStyle=col;ctx.beginPath();ctx.arc(X(vals.length-1),Y(vals.at(-1)),2,0,TAU);ctx.fill()}
function renderStrip(){
 strip.replaceChildren();const f=alt?.feeds||{},m=mob?.feeds||{},ready=agents.filter(a=>a.ready).length;
 const items=[
  ['Nave',m.ships?.observed,'poziții AIS · '+stamp(m.ships?.asOf),null,'#70d6f0'],
  ['Din orbită',f.orbit?.value,'detecții termice 24 h · '+stamp(f.orbit?.asOf),null,'#ff9b6c'],
  ['Avioane',m.aircraft?.observed,'ADS-B în hub-uri · '+stamp(m.aircraft?.asOf),null,'#e5d49a'],
  ['Energie SUA',f.energy?.value,'MWh/oră · '+stamp(f.energy?.asOf),(f.energy?.history||[]).map(x=>x[1]),'#ffce78'],
  ['Comerț maritim',f.maritime?.value,'escale port · '+stamp(f.maritime?.asOf),(f.maritime?.history||[]).map(x=>x[1]),'#73dbb3'],
  ['Pasageri',f.passengers?.value,'verificări TSA · '+stamp(f.passengers?.asOf),(f.passengers?.history||[]).map(x=>x[1]),'#f1d59d'],
  ['Alerte meteo',f.weather?.value,'NWS active · '+stamp(f.weather?.asOf),null,'#8cc8f0'],
  ['Agenți activi',agents.length?ready:null,agents.length?ready+' din '+agents.length+' · raport '+stamp(report?.generatedAt):'raport indisponibil',null,'#f1d59d']
 ];
 for(const [name,v,meta,hist,col] of items){const cell=el('div','dg-stat');cell.append(el('small','',name),el('b','',isNum(v)?fmt(v):'—'),el('span','',isNum(v)?meta:'indisponibil'));const vals=(hist||[]).filter(isNum).slice(-48);if(vals.length>1){const c=el('canvas','dg-spark');spark(c,vals,col);cell.append(c)}else{const i=el('i','dg-dot');i.style.setProperty('--c',col);cell.append(i)}strip.append(cell)}
}
// ---------------------------------------------------------------- projection: tilted plane with perspective
let Wd=0,Hd=0;
function proj(lon,lat,h=0){
 const s=Math.min(Wd*.47,Hd*1.15),cx=Wd/2,cy=Hd*.71;
 const x0=lon/180*s,z0=-lat/90*s*.5,ca=Math.cos(yaw),sa=Math.sin(yaw),x=x0*ca-z0*sa,z=x0*sa+z0*ca;
 const yp=z*Math.cos(tilt),depth=z*Math.sin(tilt),f=900/(900+depth);
 return [cx+x*f,cy+yp*f-h*f,f];
}
function pearlPos(a,t){
 // pearls float on an arc above the plane; stable layout, gentle bob
 // three staggered rows above the map, evenly spread so labels never collide
 const rows=Wd<700?5:3,cols=Math.ceil(a.n/rows),row=a.i%rows,col=Math.floor(a.i/rows),pad=Math.max(60,Wd*.07);
 const u=(col+row/rows)/Math.max(1,cols-1+(rows-1)/rows),x=pad+u*(Wd-pad-Math.min(190,Wd*.3)),y=Hd*(.08+row*(Wd<700?.075:.115));
 return [x,y+(reduce?0:Math.sin(t*.0009+a.phase)*5)];
}
function fit(){const r=cv.getBoundingClientRect();Wd=Math.max(1,r.width);Hd=Math.max(1,r.height);const w=Math.round(Wd*DPR),h=Math.round(Hd*DPR);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}const ctx=cv.getContext?.('2d');if(ctx)ctx.setTransform(DPR,0,0,DPR,0,0);return ctx}
function drawDragon(ctx,cx,cy,rx,ry,rot,t,col,speed,scale){
 // a small serpentine dragon chasing its tail around the pearl's orbit
 const N=18,head=(t*.0011*speed)%TAU,pts=[];for(let k=0;k<N;k++){const a=head-k*.13,x=Math.cos(a)*rx,y=Math.sin(a)*ry,xr=x*Math.cos(rot)-y*Math.sin(rot),yr=x*Math.sin(rot)+y*Math.cos(rot);pts.push([cx+xr,cy+yr,Math.sin(a)])}
 for(let k=N-1;k>=0;k--){const [x,y,z]=pts[k],w=(k===0?3.2:2.4*(1-k/N)+.5)*scale;ctx.fillStyle=rgba(col,(z>0?.95:.45)*(1-k/(N*1.2)));ctx.beginPath();ctx.arc(x,y,w,0,TAU);ctx.fill();if(k%3===1&&k<N-3){ctx.fillStyle=rgba([214,86,80],z>0?.8:.35);ctx.fillRect(x-.6,y-w-1.4,1.2,1.4)}}
 const [hx,hy]=pts[0],[nx,ny]=pts[1],ang=Math.atan2(hy-ny,hx-nx);ctx.strokeStyle=rgba(col,.8);ctx.lineWidth=.7;for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(hx,hy);ctx.quadraticCurveTo(hx+Math.cos(ang+s*.9)*7*scale,hy+Math.sin(ang+s*.9)*7*scale,hx+Math.cos(ang+s*.4)*12*scale,hy+Math.sin(ang+s*.4)*12*scale+s*2);ctx.stroke()}
 ctx.fillStyle='rgba(255,90,70,.95)';ctx.fillRect(hx-.8,hy-.8,1.6,1.6);
}
function draw(t){
 const ctx=fit();if(!ctx||!agents.length&&!dots.length){if(ctx){ctx.clearRect(0,0,Wd,Hd);ctx.fillStyle='rgba(242,236,220,.6)';ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillText(report===null?'Raportul agenților nu a putut fi citit.':'Se încarcă agenții…',Wd/2,Hd/2)}return}
 const T=reduce?0:t-t0;yaw=lerp(yaw,targetYaw,.05);ctx.clearRect(0,0,Wd,Hd);
 // grid on the plane
 ctx.strokeStyle='rgba(216,178,116,.07)';ctx.lineWidth=1;for(let lon=-180;lon<=180;lon+=30){ctx.beginPath();for(let lat=-60;lat<=80;lat+=10){const [x,y]=proj(lon,lat);lat===-60?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke()}
 for(let lat=-60;lat<=80;lat+=20){ctx.beginPath();for(let lon=-180;lon<=180;lon+=10){const [x,y]=proj(lon,lat);lon===-180?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke()}
 // dotted land
 for(const [lon,lat] of dots){const [x,y,f]=proj(lon,lat),tw=reduce?.5:.4+.25*Math.sin(T*.002+lon*.3+lat*.2);ctx.fillStyle=rgba([226,222,206],(.22+.38*tw)*f);ctx.fillRect(x,y,1.5*f,1.5*f)}
 // live ground layers: ships and aircraft as faint particles (real positions)
 ctx.globalCompositeOperation='lighter';
 for(const p of (mob?.feeds?.ships?.points||[]).slice(0,1500)){if(!isNum(p[0]))continue;const [x,y,f]=proj(p[0],p[1]);ctx.fillStyle='rgba(112,214,240,.5)';ctx.fillRect(x,y,1.3*f,1.3*f)}
 for(const p of (mob?.feeds?.aircraft?.points||[]).slice(0,1200)){if(!isNum(p[0]))continue;const [x,y,f]=proj(p[0],p[1],6);ctx.fillStyle='rgba(229,212,154,.45)';ctx.fillRect(x,y,1.2*f,1.2*f)}
 for(const p of (alt?.feeds?.orbit?.points||[]).slice(0,500)){if(!isNum(p[0]))continue;const [x,y,f]=proj(p[0],p[1]);ctx.fillStyle='rgba(255,150,70,.35)';ctx.fillRect(x,y,1.4*f,1.4*f)}
 // beams + flowing evidence particles
 const sel=selected,hov=hover;
 for(const a of agents){
  const [px,py]=pearlPos(a,t);a.x=px;a.y=py;const focus=a.id===sel||a.id===hov,dim=sel&&!focus?.45:1;
  for(let k=0;k<a.targets.length;k++){const [lon,lat]=a.targets[k],[gx,gy,f]=proj(lon,lat);const mx=lerp(px,gx,.5)+(gx-px)*.08,my=lerp(py,gy,.62);
   ctx.setLineDash(a.ready?[]:[3,5]);ctx.strokeStyle=rgba(a.hue,(a.ready?(focus?.5:.14):.12)*dim*(k?.7:1));ctx.lineWidth=focus?1.2:.8;ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(mx,my,gx,gy);ctx.stroke();ctx.setLineDash([]);
   if(k<6){const ringR=(focus?9:6)*f,ph=reduce?.5:((T*.0006+a.phase+k*.21)%1);ctx.strokeStyle=rgba(a.hue,(a.ready?.55:.2)*(1-ph)*dim);ctx.beginPath();ctx.ellipse(gx,gy,ringR+ph*14*f,(ringR+ph*14*f)*.38,0,0,TAU);ctx.stroke()}
   if(a.ready&&!reduce){const nP=focus?5:2;for(let q=0;q<nP;q++){const u=((T*.00028*(focus?1.8:1)+q/nP+k*.13+a.phase)%1),x=(1-u)*(1-u)*gx+2*(1-u)*u*mx+u*u*px,y=(1-u)*(1-u)*gy+2*(1-u)*u*my+u*u*py;const g=ctx.createRadialGradient(x,y,0,x,y,5);g.addColorStop(0,rgba(a.hue,.95*dim));g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(x-5,y-5,10,10)}}}
 }
 // pearls with orbiting dragons
 for(const a of agents){
  const focus=a.id===sel||a.id===hov,dim=sel&&!focus?.55:1,R=(focus?11:8.5)*(a.ready?1:.8);a.r=R+16;
  const g=ctx.createRadialGradient(a.x,a.y,0,a.x,a.y,R*3.2);g.addColorStop(0,rgba([255,248,228],(a.ready?.95:.4)*dim));g.addColorStop(.25,rgba(a.hue,(a.ready?.55:.18)*dim));g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(a.x,a.y,R*3.2,0,TAU);ctx.fill();
  ctx.strokeStyle=rgba(a.hue,.35*dim);ctx.lineWidth=.8;for(const [rx,ry,rot] of [[R*2.6,R*.8,-.25],[R*2.1,R*.65,.5]]){ctx.beginPath();ctx.ellipse(a.x,a.y,rx,ry,rot,0,TAU);ctx.stroke()}
  if(a.ready)drawDragon(ctx,a.x,a.y,R*2.6,R*.8,-.25,reduce?2000:t,a.hue,focus?2.2:1,focus?1.15:.85);
  else{ctx.fillStyle=rgba([170,160,140],.6);ctx.beginPath();ctx.arc(a.x+R*2.6*Math.cos(1),a.y+R*.8*Math.sin(1),1.5,0,TAU);ctx.fill()}
 }
 ctx.globalCompositeOperation='source-over';
 // labels
 for(const a of agents){const focus=a.id===sel||a.id===hov,left=false;ctx.textAlign=left?'right':'left';const lx=a.x+(left?-1:1)*(a.r+4);
  ctx.font='9px system-ui';ctx.fillStyle=rgba([216,178,116],focus?.95:.6);ctx.fillText('AGENT '+String(a.i+1).padStart(2,'0')+' · '+a.glyph,lx,a.y-4);
  ctx.font=(focus?'600 14px ':'600 12.5px ')+'Georgia,serif';ctx.fillStyle=focus?'#fff1d0':a.ready?'#ece4cf':'#8f9a94';ctx.fillText(a.name,lx,a.y+11);
  ctx.font='9.5px system-ui';ctx.fillStyle=a.ready?'rgba(115,219,179,.85)':'rgba(240,131,128,.85)';ctx.fillText(a.ready?(a.mode==='llm_selected'?'AI · activ':'Reguli · activ'):(a.facts.length?'Fără raport valid':'Sursă indisponibilă'),lx,a.y+24)}
 // live line: cycles through real facts, like a feed being read
 if(!reduce&&t-lastPulse>2600){lastPulse=t;const ready=agents.filter(a=>a.ready&&a.facts.length);if(ready.length){const a=ready[Math.floor(t/2600)%ready.length],f=a.facts[Math.floor(t/7800)%a.facts.length];live.textContent='● '+a.full+' · '+f.label+' '+fmt(f.value,2)+' '+(f.unit||'')+' · '+stamp(f.asOf)+' · '+f.source}}
}
function pick(e){const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null,bd=1e9;for(const a of agents){const d=Math.hypot(a.x-x,a.y-y);if(d<Math.max(26,a.r)&&d<bd){bd=d;best=a}}return best}
function showTip(a,e){if(!a){tip.hidden=true;return}const r=host.getBoundingClientRect();tip.replaceChildren(el('small','',a.ready?'AGENT ACTIV':'DATE LIPSĂ'),el('b','',a.full));const f=a.facts[0];tip.append(el('span','',f?f.label+': '+fmt(f.value,2)+' '+(f.unit||'')+' · '+stamp(f.asOf):'Fără fapte validate.'));tip.append(el('em','','Click pentru detalii · '+a.targets.length+' '+(a.targets.length===1?'sursă':'locații')+' pe hartă'));tip.hidden=false;tip.style.left=clamp(e.clientX-r.left+16,8,r.width-250)+'px';tip.style.top=clamp(e.clientY-r.top+14,8,r.height-110)+'px'}
function select(a){if(!a)return;selected=a.id;const node=[...stage.querySelectorAll('.np-agent-node')].find(g=>g.getAttribute('aria-label')===a.full);node?.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
cv.addEventListener('pointermove',e=>{const a=pick(e);hover=a?.id||null;cv.style.cursor=a?'pointer':'grab';showTip(a,e);const r=cv.getBoundingClientRect();targetYaw=((e.clientX-r.left)/r.width-.5)*.12});
cv.addEventListener('pointerleave',()=>{hover=null;tip.hidden=true;targetYaw=0});
cv.addEventListener('click',e=>select(pick(e)));
stage.addEventListener('click',e=>{const g=e.target.closest?.('.np-agent-node');const a=g&&agents.find(x=>x.full===g.getAttribute('aria-label'));if(a)selected=a.id},true);
if(typeof IntersectionObserver==='function')new IntersectionObserver(es=>{for(const x of es)visible=x.isIntersecting}).observe(host);
function loop(t){if(visible&&!document.hidden&&!panel.closest('[hidden]'))draw(t);if(!reduce)requestAnimationFrame(loop)}
async function load(){
 [report,alt,mob]=await Promise.all([get('./data/agent_report.json?v='+Date.now()),get('./data/intelligence.json?v='+Date.now()),get('./data/mobility.json?v='+Date.now())]);
 build();
 const geo=await get('./assets/geo/ne_110m_admin_0_countries.geojson');if(geo){dots=landDots(geo)}
 if(reduce){draw(0);W.addEventListener('resize',()=>draw(0))}
}
load();if(!reduce)requestAnimationFrame(loop);
setInterval(()=>{if(!document.hidden)Promise.all([get('./data/agent_report.json?v='+Date.now()),get('./data/mobility.json?v='+Date.now())]).then(([r,m])=>{if(r)report=r;if(m)mob=m;build()})},5*60*1000);
W.ZafaDragonAgents={get agents(){return agents},targetsFor,landDots,build};
})();
