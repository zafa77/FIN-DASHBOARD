/* ZAFA Ninja Dojo · CFTC Traders in Financial Futures, played as two clans under the moon.
 * Jade clan = Asset Managers, crimson clan = Leveraged Funds. Each ninja stands on a katana whose height is the
 * clan's net position as % of open interest for the selected weekly report (above the line = net long, below = net short).
 * Drag the shuriken along the timeline (or use ← →, or Play) to move through the real reports; click the dojo to throw a
 * shuriken at the clan that moved most that week. Weekly positioning, not order flow. Data: data/cot_tff.json.
 */
(()=>{
'use strict';
const W=typeof window!=='undefined'?window:null;if(!W||typeof document==='undefined')return;
const section=document.getElementById('cftc');if(!section)return;
const reduce=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches,DPR=Math.min(W.devicePixelRatio||1,2),TAU=Math.PI*2,isNum=Number.isFinite;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,JADE=[115,219,179],CRIM=[226,92,88],GOLD=[241,213,157];
const rgba=(c,a)=>'rgba('+c[0]+','+c[1]+','+c[2]+','+clamp(a,0,1).toFixed(3)+')';
const pct=(v,d=1)=>isNum(v)?(v>0?'+':'')+v.toLocaleString('ro-RO',{maximumFractionDigits:d,minimumFractionDigits:d})+'%':'—';
const pp=v=>isNum(v)?(v>0?'+':'')+v.toLocaleString('ro-RO',{maximumFractionDigits:1,minimumFractionDigits:1})+' pp':'—';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const CLANS=[['assetManagers','Clanul Jad','Asset Managers',JADE],['leveragedFunds','Clanul Purpuriu','Leveraged Funds',CRIM]];

const wrap=el('div','nd-wrap');wrap.id='ninja-dojo';
const head=el('div','nd-head'),title=el('div','');title.append(el('p','nd-kicker','忍 · NINJA DOJO'),el('h3','','Duelul clanurilor CFTC'),el('p','nd-sub','Fiecare ninja stă pe o katana: înălțimea = poziția netă ca % din open interest. Deasupra liniei = net long, dedesubt = net short.'));
const ctrl=el('div','nd-ctrl');const mk=el('div','nd-markets');const play=el('button','nd-play','▶ Antrenament');play.type='button';ctrl.append(mk,play);head.append(title,ctrl);
const cv=el('canvas','nd-canvas');cv.tabIndex=0;cv.setAttribute('role','img');
const read=el('div','nd-read');read.setAttribute('role','status');
const foot=el('p','nd-foot');
wrap.append(head,cv,read,foot);
const anchor=section.querySelector('.zl-note')||section.querySelector('.section-head');if(anchor)anchor.after(wrap);else section.prepend(wrap);

// Linked selection: market (NQ/ES) and report date are shared with the other CFTC panels on the page.
let quiet=false;const emit=d=>{if(quiet)return;try{W.dispatchEvent(new W.CustomEvent('zafa-link',{detail:Object.assign({topic:'cot',src:'dojo'},d)}))}catch{}};
let cot=undefined,market='NQ',idx=-1,shown=-1,anim=1,playing=false,lastStep=0,drag=false,shurikens=[],slashes=[],smoke=[],Wd=0,Hd=0,spin=0;
const rows=()=>(cot?.markets?.[market]?.observations||[]).filter(o=>isNum(o?.assetManagers?.netPctOI)&&isNum(o?.leveragedFunds?.netPctOI));
function setIdx(i,puff=true){const r=rows();if(!r.length)return;const n=clamp(i,0,r.length-1);if(n!==idx){if(puff&&idx>=0)for(let k=0;k<2;k++)smoke.push({x:Wd*(k?.72:.28),y:Hd*.45,t:performance.now()});shown=idx<0?n:idx;idx=n;anim=0;readout();emit({date:r[n].date})}}
function readout(){
 const r=rows(),c=r[idx],p=r[idx-1];read.replaceChildren();if(!c){read.textContent=cot===null?'Raport CFTC indisponibil.':'Se încarcă rapoartele CFTC…';return}
 for(const [key,clan,who,col] of CLANS){const box=el('div','nd-clan');box.style.setProperty('--c','rgb('+col.join(',')+')');const v=c[key].netPctOI,d=p?v-p[key].netPctOI:null;box.append(el('small','',clan+' · '+who),el('b','',pct(v)),el('span','',(v>=0?'net long':'net short')+' · '+(d===null?'primul raport din serie':pp(d)+' față de săptămâna anterioară')),el('em','','long '+(c[key].long||0).toLocaleString('ro-RO')+' · short '+(c[key].short||0).toLocaleString('ro-RO')+' contracte'));read.append(box)}
 const name=cot.markets[market].name||market;foot.textContent='CFTC TFF · '+name+' · raport din '+c.date+' ('+(idx+1)+'/'+r.length+') · open interest '+(c.openInterest||0).toLocaleString('ro-RO')+' · poziționare săptămânală, nu flux de ordine';
 cv.setAttribute('aria-label','Dojo CFTC '+market+' '+c.date+': Asset Managers '+pct(c.assetManagers.netPctOI)+', Leveraged Funds '+pct(c.leveragedFunds.netPctOI)+'. Săgeți stânga/dreapta pentru alte rapoarte.');
}
function markets(){mk.replaceChildren();for(const k of Object.keys(cot?.markets||{})){const b=el('button','nd-mk',k);b.type='button';b.setAttribute('aria-pressed',String(k===market));b.title=cot.markets[k].name||k;b.addEventListener('click',()=>{market=k;idx=-1;emit({market:k});setIdx(rows().length-1,false);markets()});mk.append(b)}}
// ---------------------------------------------------------------- drawing helpers (original silhouettes)
function bamboo(ctx,x,h,s,t){ctx.strokeStyle='rgba(20,34,30,.9)';ctx.lineWidth=s;let y=Hd;ctx.beginPath();ctx.moveTo(x,y);const sway=reduce?0:Math.sin(t*.0006+x)*6;ctx.quadraticCurveTo(x+sway*.5,Hd-h/2,x+sway,Hd-h);ctx.stroke();for(let k=1;k<6;k++){const yy=Hd-h*k/6,xx=x+sway*k/6;ctx.fillStyle='rgba(30,52,44,.9)';ctx.fillRect(xx-s*.7,yy,s*1.4,1.5);if(k%2){ctx.beginPath();ctx.moveTo(xx,yy);ctx.quadraticCurveTo(xx+18,yy-10,xx+34,yy-4);ctx.quadraticCurveTo(xx+18,yy-4,xx,yy);ctx.fill()}}}
function ninja(ctx,x,y,s,col,face,t,hang){
 // y = feet position; hang = hanging under the blade (net short)
 ctx.save();ctx.translate(x,y);if(hang)ctx.scale(1,-1);
 const bob=reduce?0:Math.sin(t*.004)*s*.03;ctx.translate(0,bob);
 // scarf in clan colour
 ctx.strokeStyle=rgba(col,.9);ctx.lineWidth=s*.07;ctx.beginPath();const sx=-face*s*.08,sy=-s*1.02;ctx.moveTo(sx,sy);for(let k=1;k<=6;k++){const u=k/6;ctx.lineTo(sx-face*u*s*.75,sy+u*s*.1+(reduce?0:Math.sin(t*.008+k)*s*.06*u))}ctx.stroke();
 ctx.shadowColor=rgba(col,.7);ctx.shadowBlur=reduce?0:14;ctx.fillStyle='#0b1311';ctx.strokeStyle=rgba(col,.85);ctx.lineWidth=1.4;
 // legs (stance)
 ctx.beginPath();ctx.moveTo(-s*.08,-s*.42);ctx.lineTo(-s*.26,0);ctx.lineTo(-s*.16,0);ctx.lineTo(0,-s*.34);ctx.lineTo(s*.16,0);ctx.lineTo(s*.27,0);ctx.lineTo(s*.09,-s*.42);ctx.closePath();ctx.fill();ctx.stroke();
 // torso
 ctx.beginPath();ctx.moveTo(-s*.2,-s*.9);ctx.lineTo(s*.2,-s*.9);ctx.lineTo(s*.12,-s*.4);ctx.lineTo(-s*.12,-s*.4);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle=rgba(col,.9);ctx.fillRect(-s*.13,-s*.5,s*.26,s*.05);ctx.fillStyle='#0b1311';
 // arm raised with a small blade
 ctx.beginPath();ctx.moveTo(face*s*.16,-s*.86);ctx.lineTo(face*s*.42,-s*1.12);ctx.lineWidth=s*.08;ctx.strokeStyle=rgba(col,.55);ctx.stroke();ctx.strokeStyle='rgba(235,240,245,.85)';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(face*s*.42,-s*1.12);ctx.lineTo(face*s*.62,-s*1.5);ctx.stroke();
 ctx.strokeStyle=rgba(col,.55);ctx.lineWidth=s*.08;ctx.beginPath();ctx.moveTo(-face*s*.16,-s*.86);ctx.lineTo(-face*s*.3,-s*.6);ctx.stroke();
 // head with mask slit
 ctx.fillStyle='#0b1311';ctx.strokeStyle=rgba(col,.85);ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,-s*1.05,s*.15,0,TAU);ctx.fill();ctx.stroke();
 ctx.fillStyle='rgba(255,236,200,.95)';ctx.fillRect(face>0?-s*.02:-s*.12,-s*1.08,s*.14,s*.035);
 ctx.restore();
}
function star(ctx,x,y,r,a,col){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=rgba(col,.95);ctx.beginPath();for(let k=0;k<8;k++){const rr=k%2?r*.32:r,aa=k*TAU/8;ctx.lineTo(Math.cos(aa)*rr,Math.sin(aa)*rr)}ctx.closePath();ctx.fill();ctx.fillStyle='#050807';ctx.beginPath();ctx.arc(0,0,r*.18,0,TAU);ctx.fill();ctx.restore()}
function fit(){const r=cv.getBoundingClientRect();Wd=Math.max(1,r.width);Hd=Math.max(1,r.height);const w=Math.round(Wd*DPR),h=Math.round(Hd*DPR);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}const ctx=cv.getContext?.('2d');if(ctx)ctx.setTransform(DPR,0,0,DPR,0,0);return ctx}
const geo=()=>{const narrow=Wd<600,s=narrow?clamp(Hd*.09,32,48):clamp(Hd*.13,40,78),lab=narrow?52:0,base=Hd*.46,tl=Hd*.88,padX=Math.max(narrow?24:40,Wd*.06),amp=Math.max(30,Math.min(Hd*.32,base-s*1.6-10-lab,tl-46-base-s*1.6-lab));return {top:base-amp,base,tl,padX,amp,s,narrow}};
function draw(t){
 const ctx=fit();if(!ctx)return;ctx.clearRect(0,0,Wd,Hd);const r=rows(),G=geo();
 // moon, mist, bamboo
 const mx=Wd*.5,my=Hd*.3,mr=Math.min(Wd,Hd)*.2;const moon=ctx.createRadialGradient(mx,my,mr*.2,mx,my,mr*1.9);moon.addColorStop(0,'rgba(242,232,205,.16)');moon.addColorStop(.5,'rgba(242,232,205,.05)');moon.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=moon;ctx.beginPath();ctx.arc(mx,my,mr*1.9,0,TAU);ctx.fill();ctx.fillStyle='rgba(242,232,205,.07)';ctx.beginPath();ctx.arc(mx,my,mr,0,TAU);ctx.fill();
 for(const [x,h,s] of [[Wd*.02,Hd*.95,5],[Wd*.05,Hd*.7,3.5],[Wd*.95,Hd*.9,5],[Wd*.98,Hd*.62,3.5],[Wd*.92,Hd*.55,3]])bamboo(ctx,x,h,s,t);
 if(!r.length){ctx.fillStyle='rgba(242,236,220,.6)';ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillText(cot===null?'Raport CFTC indisponibil':'Se încarcă rapoartele…',Wd/2,Hd/2);return}
 const mxAbs=Math.max(5,...r.flatMap(o=>CLANS.map(c=>Math.abs(o[c[0]].netPctOI))))*1.1,Y=v=>G.base-v/mxAbs*G.amp;
 anim=reduce?1:Math.min(1,anim+.06);const c=r[idx],p=r[shown]||c,e=1-Math.pow(1-anim,3);
 // zero line (the dojo floor)
 ctx.strokeStyle='rgba(241,213,157,.4)';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(G.padX,G.base);ctx.lineTo(Wd-G.padX,G.base);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='rgba(241,213,157,.75)';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText('0% · neutru',G.padX,G.base-6);ctx.fillText('net long ↑',G.padX,G.top+6);ctx.fillText('net short ↓',G.padX,G.base+G.amp-4);
 CLANS.forEach(([key,clan,who,col],i)=>{
  const x=Wd*(i?.68:.32),v=lerp(p[key].netPctOI,c[key].netPctOI,e),y=Y(v),hang=v<0;
  // history trail of this clan: faint shuriken for every report
  r.forEach((o,j)=>{const hx=x+(j-idx)*Math.min(14,Wd*.012)*(i?1:-1)*-1,hy=Y(o[key].netPctOI);if(Math.abs(hx-x)>Wd*.17)return;star(ctx,hx,hy,j===idx?0:2.4,j*.5,j<idx?[...col.map(q=>q*.7)]:col)});
  // katana blade from floor to value
  const grd=ctx.createLinearGradient(x,G.base,x,y);grd.addColorStop(0,'rgba(220,226,232,.15)');grd.addColorStop(1,'rgba(240,244,248,.95)');ctx.strokeStyle=grd;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,G.base);ctx.lineTo(x,y);ctx.stroke();
  ctx.strokeStyle=rgba(col,.9);ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x-9,G.base);ctx.lineTo(x+9,G.base);ctx.stroke();
  const s=G.s;ninja(ctx,x,y,s,col,i?-1:1,t+i*900,hang);
  // value badge beside the ninja, on the outer side
  const side=i?1:-1,lx=G.narrow?x:x+side*(s*.75+8),ly=G.narrow?(hang?y+s*1.6+22:y-s*1.6-36):(hang?y+s*.75:y-s*.75);ctx.textAlign=G.narrow?'center':i?'left':'right';ctx.font='600 '+Math.round(clamp(Hd*.055,18,28))+'px Georgia,serif';ctx.fillStyle=rgba(col,1);ctx.fillText(pct(c[key].netPctOI),lx,ly);
  ctx.font='10px system-ui';ctx.fillStyle='rgba(242,236,220,.75)';ctx.fillText(clan.toUpperCase(),lx,ly+16);ctx.fillStyle='rgba(242,236,220,.5)';ctx.fillText(who,lx,ly+29);
 });
 // timeline with draggable shuriken
 const x0=G.padX,x1=Wd-G.padX,X=j=>x0+(x1-x0)*j/Math.max(1,r.length-1);
 ctx.strokeStyle='rgba(216,178,116,.3)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x0,G.tl);ctx.lineTo(x1,G.tl);ctx.stroke();
 r.forEach((o,j)=>{const a=o.assetManagers.netPctOI,l=o.leveragedFunds.netPctOI;ctx.fillStyle=rgba(JADE,.6);ctx.fillRect(X(j)-2.5,G.tl-3-Math.abs(a)/mxAbs*22,2,Math.abs(a)/mxAbs*22);ctx.fillStyle=rgba(CRIM,.6);ctx.fillRect(X(j)+.5,G.tl-3-Math.abs(l)/mxAbs*22,2,Math.abs(l)/mxAbs*22)});
 ctx.fillStyle='rgba(242,236,220,.55)';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText(r[0].date,x0,G.tl+18);ctx.textAlign='right';ctx.fillText(r.at(-1).date,x1,G.tl+18);
 spin+=reduce?0:(drag||playing?.25:.02);star(ctx,X(idx),G.tl,11,spin,GOLD);ctx.textAlign='center';ctx.fillStyle='#f1d59d';ctx.font='600 11px system-ui';ctx.fillText(c.date,X(idx),G.tl-34);
 // thrown shuriken, slashes, smoke
 const now=performance.now();
 shurikens=shurikens.filter(s=>{const u=(now-s.t)/450;if(u>=1){slashes.push({x:s.tx,y:s.ty,t:now,text:s.text,col:s.col});return false}const x=lerp(s.x,s.tx,u),y=lerp(s.y,s.ty,u)-Math.sin(u*Math.PI)*40;star(ctx,x,y,8,u*20,s.col);return true});
 slashes=slashes.filter(s=>{const u=(now-s.t)/1400;if(u>=1)return false;ctx.strokeStyle=rgba([255,250,240],(1-u));ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x-40,s.y-26);ctx.lineTo(s.x+40,s.y+26);ctx.stroke();ctx.strokeStyle=rgba(s.col,(1-u)*.8);ctx.beginPath();ctx.moveTo(s.x-36,s.y-20);ctx.lineTo(s.x+44,s.y+28);ctx.stroke();ctx.fillStyle=rgba(s.col,1-u);ctx.font='600 15px Georgia,serif';ctx.textAlign='center';ctx.fillText(s.text,s.x,s.y-34-u*16);return true});
 smoke=smoke.filter(s=>{const u=(now-s.t)/700;if(u>=1)return false;for(let k=0;k<9;k++){const a=k/9*TAU,rr=10+u*46;const g=ctx.createRadialGradient(s.x+Math.cos(a)*rr,s.y+Math.sin(a)*rr*.5,0,s.x+Math.cos(a)*rr,s.y+Math.sin(a)*rr*.5,18);g.addColorStop(0,'rgba(200,200,190,'+(.14*(1-u)).toFixed(3)+')');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(s.x+Math.cos(a)*rr-18,s.y+Math.sin(a)*rr*.5-18,36,36)}return true});
 if(playing&&now-lastStep>950){lastStep=now;setIdx(idx>=r.length-1?0:idx+1)}
}
function throwAt(px,py){const r=rows(),c=r[idx],p=r[idx-1];if(!c)return;let best=0,bi=0;CLANS.forEach(([k],i)=>{const d=p?Math.abs(c[k].netPctOI-p[k].netPctOI):Math.abs(c[k].netPctOI);if(d>best){best=d;bi=i}});const [key,clan,,col]=CLANS[bi],G=geo(),mxAbs=Math.max(5,...r.flatMap(o=>CLANS.map(q=>Math.abs(o[q[0]].netPctOI))))*1.1;const tx=Wd*(bi?.68:.32),ty=G.base-c[key].netPctOI/mxAbs*G.amp-30;const d=p?c[key].netPctOI-p[key].netPctOI:null;shurikens.push({x:px,y:py,tx,ty,t:performance.now(),col,text:clan+': '+(d===null?pct(c[key].netPctOI):pp(d))})}
const tlHit=e=>{const r=cv.getBoundingClientRect(),y=e.clientY-r.top;return Math.abs(y-geo().tl)<30};
const tlIdx=e=>{const r=cv.getBoundingClientRect(),G=geo(),n=rows().length;return Math.round(clamp((e.clientX-r.left-G.padX)/(Wd-2*G.padX),0,1)*(n-1))};
cv.addEventListener('pointerdown',e=>{if(tlHit(e)){drag=true;playing=false;play.textContent='▶ Antrenament';cv.setPointerCapture?.(e.pointerId);setIdx(tlIdx(e))}else{const r=cv.getBoundingClientRect();throwAt(e.clientX-r.left,e.clientY-r.top)}});
cv.addEventListener('pointermove',e=>{if(drag)setIdx(tlIdx(e));else cv.style.cursor=tlHit(e)?'ew-resize':'crosshair'});
const stop=()=>{drag=false};cv.addEventListener('pointerup',stop);cv.addEventListener('pointercancel',stop);
cv.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();setIdx(idx-1)}if(e.key==='ArrowRight'){e.preventDefault();setIdx(idx+1)}if(e.key===' '){e.preventDefault();play.click()}});
play.addEventListener('click',()=>{playing=!playing;play.textContent=playing?'❚❚ Pauză':'▶ Antrenament';if(playing&&idx>=rows().length-1)setIdx(0)});
function loop(t){if(!section.hidden&&!section.closest('[hidden]'))draw(t);if(!reduce)requestAnimationFrame(loop)}
(async()=>{try{const r=await fetch('./data/cot_tff.json?v='+Date.now(),{cache:'no-store'});cot=r.ok?await r.json():null}catch{cot=null}markets();setIdx(rows().length-1,false);if(!rows().length)readout();if(reduce)draw(0)})();
readout();if(!reduce)requestAnimationFrame(loop);
W.addEventListener('zafa-link',e=>{const d=e.detail;if(!d||d.topic!=='cot'||d.src==='dojo')return;if(!cot){if(d.market==='NQ'||d.market==='ES')market=d.market;return}quiet=true;try{if(d.market&&cot.markets?.[d.market]&&d.market!==market){market=d.market;idx=-1;setIdx(rows().length-1,false);markets()}if(d.date){const i=rows().findIndex(o=>o.date===d.date);if(i>=0)setIdx(i,false)}}finally{quiet=false}});
W.ZafaNinjaDojo={get index(){return idx},setIdx,get market(){return market},rows,throwAt};
})();
