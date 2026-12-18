/* ZAFA Jade Galaxy · S&P 500 sectors as jade stones on value orbits.
 * Orbit radius = the sector's return for the chosen horizon (1D, 2W, 1M) on a labelled scale:
 * inside the gold 0% ring = negative (crimson zone), outside = positive (jade zone).
 * Stone size = SPDR weight, colour = sign of the return, intensity = magnitude.
 * Data: data/sector_performance.json (SPDR NAV) and data/sector_weights.json, shown with their dates.
 */
(()=>{
'use strict';
const W=typeof window!=='undefined'?window:null;if(!W||typeof document==='undefined')return;
const reduce=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches,DPR=Math.min(W.devicePixelRatio||1,2),TAU=Math.PI*2,isNum=Number.isFinite;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),JADE=[115,219,179],CRIM=[226,92,88];
const rgba=(c,a)=>'rgba('+c[0]+','+c[1]+','+c[2]+','+clamp(a,0,1).toFixed(3)+')';
const NAMES={XLK:'Tehnologie',XLF:'Financiar',XLV:'Sănătate',XLY:'Consum discreționar',XLC:'Comunicații',XLI:'Industrie',XLP:'Consum de bază',XLE:'Energie',XLU:'Utilități',XLRE:'Imobiliare',XLB:'Materiale'};
const PERIODS={'1D':'1 zi','2W':'2 săptămâni','1M':'1 lună'};
const fmt=(v,d=2)=>isNum(v)?(v>0?'+':'')+v.toLocaleString('ro-RO',{maximumFractionDigits:d,minimumFractionDigits:d})+'%':'—';
const nice=x=>{const p=Math.pow(10,Math.floor(Math.log10(x))),m=x/p;return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p};

/* Shared renderer, also used by the home emblem. Returns hit targets. */
function render(ctx,w,h,t,o){
 const sec=o.sectors?.sectors||{},wt=o.weights?.weights||{},period=o.period||'1M';
 const keys=Object.keys(sec).filter(k=>isNum(sec[k]?.[period]));
 ctx.clearRect(0,0,w,h);
 if(!keys.length){ctx.fillStyle='rgba(242,236,220,.55)';ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillText(o.sectors===null?'Date sectoriale indisponibile':'Se încarcă sectoarele…',w/2,h/2);return []}
 const cx=w/2,cy=h*.5,maxR=Math.min(w*.46,h*.98),r0=maxR*.16,tilt=.44,rot=-.16,M=Math.max(.5,...keys.map(k=>Math.abs(sec[k][period])))*1.08;
 const R=v=>r0+(v+M)/(2*M)*(maxR-r0),k0=o.intro===undefined?1:o.intro;
 const P=(r,a)=>{const x=Math.cos(a)*r,y=Math.sin(a)*r*tilt;return [cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)]};
 // value zones
 const zone=(r1,r2,col)=>{ctx.save();ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(1,tilt);const g=ctx.createRadialGradient(0,0,r1,0,0,r2);g.addColorStop(0,rgba(col,0));g.addColorStop(.5,rgba(col,.055));g.addColorStop(1,rgba(col,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r2,0,TAU);ctx.arc(0,0,r1,0,TAU,true);ctx.fill();ctx.restore()};
 zone(r0,R(0),CRIM);zone(R(0),maxR,JADE);
 // scale rings
 const step=nice(M/2.2);ctx.font='10px system-ui';ctx.textAlign='left';
 for(let v=-Math.floor(M/step)*step;v<=M+1e-9;v+=step){const r=R(v),z=Math.abs(v)<1e-9;ctx.save();ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(1,tilt);ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.restore();ctx.strokeStyle=z?'rgba(241,213,157,.55)':'rgba(216,178,116,.13)';ctx.lineWidth=z?1.3:1;ctx.setLineDash(z?[5,6]:[]);ctx.stroke();ctx.setLineDash([]);const [lx,ly]=P(r,-1.2);ctx.fillStyle=z?'rgba(241,213,157,.9)':'rgba(216,178,116,.5)';ctx.fillText((v>0?'+':'')+v.toLocaleString('ro-RO',{maximumFractionDigits:2})+'%',lx+4,ly-3)}
 // sun
 const sun=ctx.createRadialGradient(cx,cy,0,cx,cy,r0*.9);sun.addColorStop(0,'rgba(255,240,205,.75)');sun.addColorStop(.4,'rgba(241,213,157,.25)');sun.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=sun;ctx.beginPath();ctx.arc(cx,cy,r0*.9,0,TAU);ctx.fill();
 ctx.fillStyle='rgba(241,213,157,.85)';ctx.font='600 '+Math.round(clamp(r0*.28,10,16))+'px Georgia,serif';ctx.textAlign='center';ctx.fillText('S&P 500',cx,cy+4);
 // stones
 const order=keys.slice().sort((a,b)=>(wt[b]||0)-(wt[a]||0));
 const orbs=order.map((k,i)=>{const v=sec[k][period],r=R(v)*(.25+.75*k0),speed=.00005*Math.pow(r0/Math.max(r,1),.5)*3,a=i*2.399+(reduce||o.still?0:t*speed);const [x,y]=P(r,a);const ww=isNum(wt[k])?wt[k]:3,size=clamp(maxR*(.022+.05*Math.sqrt(ww/35)),5,40);return {k,v,r,a,x,y,z:Math.sin(a),size}}).sort((a,b)=>a.z-b.z);
 const hl=o.hover||o.selected;
 if(hl){const h0=orbs.find(x=>x.k===hl);if(h0){ctx.save();ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(1,tilt);ctx.beginPath();ctx.arc(0,0,h0.r,0,TAU);ctx.restore();ctx.strokeStyle=rgba(h0.v>=0?JADE:CRIM,.7);ctx.lineWidth=1.6;ctx.stroke()}}
 for(const s of orbs){const col=s.v>=0?JADE:CRIM,mix=clamp(Math.abs(s.v)/M,.2,1),act=s.k===o.hover||s.k===o.selected,size=s.size*(act?1.18:1)*(.85+.15*(s.z+1)/2);
  if(act){const glow=ctx.createRadialGradient(s.x,s.y,size*.6,s.x,s.y,size*2.4);glow.addColorStop(0,rgba(col,.4));glow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(s.x,s.y,size*2.4,0,TAU);ctx.fill()}
  const g=ctx.createRadialGradient(s.x-size*.35,s.y-size*.38,size*.08,s.x,s.y,size);g.addColorStop(0,'rgba(240,252,244,.92)');g.addColorStop(.32,rgba(col,.5+.45*mix));g.addColorStop(1,'rgba(6,16,14,.96)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(s.x,s.y,size,0,TAU);ctx.fill()}
 // labels with collision avoidance: biggest first, others shown on hover
 const placed=[];for(const s of orbs.slice().sort((a,b)=>b.size-a.size)){const act=s.k===o.hover||s.k===o.selected,lx=s.x,ly=s.y+s.size+13,box=[lx-26,ly-11,lx+26,ly+15];
  const clash=placed.some(b=>!(box[2]<b[0]||box[0]>b[2]||box[3]<b[1]||box[1]>b[3]))||orbs.some(q=>q!==s&&Math.hypot(q.x-lx,q.y-ly)<q.size+4&&q.z>s.z);
  if(clash&&!act)continue;placed.push(box);
  ctx.textAlign='center';ctx.font='600 11px system-ui';ctx.fillStyle=act?'#fff3d6':'rgba(242,236,220,.9)';ctx.fillText(s.k,lx,ly);ctx.font='10px system-ui';ctx.fillStyle=s.v>=0?'#8be6c2':'#ff9e9a';ctx.fillText(fmt(s.v,1),lx,ly+12)}
 return orbs;
}
W.ZafaJadeGalaxy={render,NAMES};

// ---------------------------------------------------------------- Jade Markets workspace
const section=document.getElementById('heatmap');if(!section)return;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const wrap=el('div','jg-wrap');wrap.id='jade-galaxy';
const head=el('div','jg-head'),title=el('div','jg-title');title.append(el('p','jg-kicker','玉 · JADE GALAXY'),el('h3','','Sectoarele pe orbita randamentului'),el('p','jg-sub','Distanța față de soare este randamentul: în interiorul inelului auriu 0% = scădere, în afara lui = creștere. Mărimea pietrei = ponderea în S&P 500.'));
const tabs=el('div','jg-tabs');tabs.setAttribute('role','tablist');
// Linked selection: sector, horizon and hover are shared with the rotation map, the weights and the table.
let linkHover=null;const emit=d=>{try{W.dispatchEvent(new W.CustomEvent('zafa-link',{detail:Object.assign({topic:'sector',src:'jade'},d)}))}catch{}};
let period='1M',hover=null,selected=null,data={sectors:undefined,weights:undefined},hits=[],intro=0,start=null;
for(const [p,lab] of [['1D','D · 1 zi'],['2W','W · 2 săpt.'],['1M','M · 1 lună']]){const b=el('button','jg-tab',lab);b.type='button';b.dataset.period=p;b.setAttribute('role','tab');b.addEventListener('click',()=>{period=p;start=null;sync();emit({period})});tabs.append(b)}
head.append(title,tabs);
const body=el('div','jg-body'),cv=el('canvas','jg-canvas');cv.setAttribute('role','img');cv.tabIndex=0;
const side=el('aside','jg-side');const list=el('ol','jg-list');const detail=el('div','jg-detail');side.append(detail,list);
const tip=el('div','jg-tip');tip.hidden=true;
body.append(cv,side,tip);const foot=el('p','jg-foot');
const toggle=el('button','jg-table-toggle','Vezi tabelul detaliat');toggle.type='button';
wrap.append(head,body,foot,toggle);
const anchor=section.querySelector('.zl-note')||section.querySelector('.section-head');if(anchor)anchor.after(wrap);else section.prepend(wrap);
const table=document.getElementById('sector-momentum');if(table){table.classList.add('jg-collapsed');toggle.setAttribute('aria-expanded','false');toggle.addEventListener('click',()=>{const open=table.classList.toggle('jg-collapsed')===false;toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'Ascunde tabelul':'Vezi tabelul detaliat'})}else toggle.hidden=true;
function sync(){
 tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.period===period)));
 const sec=data.sectors?.sectors||{},wt=data.weights?.weights||{},keys=Object.keys(sec).filter(k=>isNum(sec[k]?.[period])).sort((a,b)=>sec[b][period]-sec[a][period]);
 cv.setAttribute('aria-label','Galaxia sectoarelor, '+PERIODS[period]+': '+keys.map(k=>k+' '+fmt(sec[k][period],1)).join(', '));
 if(!selected||!sec[selected])selected=keys[0]||null;
 list.replaceChildren();for(const k of keys){const li=el('li','jg-row');li.dataset.k=k;li.tabIndex=0;const v=sec[k][period];li.append(el('b','',k),el('span','',NAMES[k]||''),el('em',v>=0?'up':'dn',fmt(v,2)));li.addEventListener('mouseenter',()=>{hover=k;emit({hover:k})});li.addEventListener('mouseleave',()=>{hover=null;emit({hover:null})});li.addEventListener('click',()=>{selected=k;sync();emit({k})});li.addEventListener('keydown',e=>{if(e.key==='Enter'){selected=k;sync();emit({k})}});if(k===linkHover)li.classList.add('lk');if(k===selected)li.classList.add('on');list.append(li)}
 if(!selected||!sec[selected])selected=keys[0]||null;
 detail.replaceChildren();if(selected){const s=sec[selected];detail.append(el('small','',selected+' · '+(NAMES[selected]||'')));const big=el('strong',(s[period]>=0?'up':'dn'),fmt(s[period],2));detail.append(big,el('span','',PERIODS[period]));const g=el('div','jg-trio');for(const p of ['1D','2W','1M']){const c=el('div','');c.append(el('small','',p),el('b',isNum(s[p])?(s[p]>=0?'up':'dn'):'',fmt(s[p],2)));g.append(c)}detail.append(g,el('span','jg-weight','Pondere S&P 500: '+(isNum(wt[selected])?wt[selected].toLocaleString('ro-RO',{maximumFractionDigits:2})+'%':'—')))}
 foot.textContent=data.sectors?'SPDR NAV la '+(function(s){var p=String(s||'').slice(0,10).split('-'),M=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];return p.length===3&&M[+p[1]-1]?(+p[2])+' '+M[+p[1]-1]+' '+p[0]:String(s||'—')})(data.sectors.asOf)+' · ponderi '+(function(s){var p=String(s||'').slice(0,10).split('-'),M=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];return p.length===3&&M[+p[1]-1]?(+p[2])+' '+M[+p[1]-1]+' '+p[0]:String(s||'—')})(data.weights?.asOf)+' · '+keys.length+' sectoare · închideri zilnice, nu cotații live':data.sectors===null?'Date sectoriale indisponibile.':'Se încarcă…';
}
function fit(){const r=cv.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);if(cv.width!==Math.round(w*DPR)||cv.height!==Math.round(h*DPR)){cv.width=Math.round(w*DPR);cv.height=Math.round(h*DPR)}const ctx=cv.getContext?.('2d');if(ctx)ctx.setTransform(DPR,0,0,DPR,0,0);return ctx?{ctx,w,h}:null}
function frame(t){
 if(!section.hidden&&!section.closest('[hidden]')){const f=fit();if(f){if(start===null)start=t;intro=reduce?1:1-Math.pow(1-clamp((t-start)/900,0,1),3);hits=render(f.ctx,f.w,f.h,t,{...data,period,hover:hover||linkHover,selected,intro})}}
 if(!reduce)requestAnimationFrame(frame);
}
const pick=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null;for(const s of hits){if(Math.hypot(s.x-x,s.y-y)<=Math.max(s.size,10)+3)best=s}return best};
cv.addEventListener('pointermove',e=>{const s=pick(e),hk=s?.k||null;if(hk!==hover)emit({hover:hk});hover=hk;cv.style.cursor=s?'pointer':'default';if(s){const r=body.getBoundingClientRect(),sec=data.sectors.sectors[s.k];tip.replaceChildren(el('b','',s.k+' · '+(NAMES[s.k]||'')),el('span',s.v>=0?'up':'dn',PERIODS[period]+': '+fmt(s.v,2)),el('small','','1D '+fmt(sec['1D'],2)+' · 2W '+fmt(sec['2W'],2)+' · 1M '+fmt(sec['1M'],2)));tip.hidden=false;tip.style.left=clamp(e.clientX-r.left+14,6,r.width-220)+'px';tip.style.top=clamp(e.clientY-r.top+12,6,r.height-80)+'px'}else tip.hidden=true});
cv.addEventListener('pointerleave',()=>{if(hover)emit({hover:null});hover=null;tip.hidden=true});
cv.addEventListener('click',e=>{const s=pick(e);if(s){selected=s.k;sync();emit({k:s.k})}});
cv.addEventListener('keydown',e=>{const ks=['1D','2W','1M'];if(e.key==='ArrowRight'||e.key==='ArrowLeft'){period=ks[(ks.indexOf(period)+(e.key==='ArrowRight'?1:2))%3];start=null;sync();emit({period})}});
W.addEventListener('zafa-link',e=>{const d=e.detail;if(!d||d.topic!=='sector'||d.src==='jade')return;if('hover' in d){linkHover=d.hover||null;list.querySelectorAll('.jg-row').forEach(li=>li.classList.toggle('lk',li.dataset.k===linkHover))}let ch=false;if(d.period&&PERIODS[d.period]&&d.period!==period){period=d.period;start=null;ch=true}if(d.k&&d.k!==selected&&data.sectors?.sectors?.[d.k]){selected=d.k;ch=true}if(ch){sync();if(reduce)frame(0)}});
const get=async u=>{try{const r=await fetch(u,{cache:'no-store'});return r.ok?await r.json():null}catch{return null}};
Promise.all([get('./data/sector_performance.json?v='+Date.now()),get('./data/sector_weights.json?v='+Date.now())]).then(([s,w])=>{data={sectors:s,weights:w};sync();if(selected)emit({k:selected,period});if(reduce)frame(0)});
sync();if(!reduce)requestAnimationFrame(frame);
W.ZafaJadeGalaxy.workspace={get period(){return period},set period(p){period=p;sync()},get selected(){return selected},sync};
})();
