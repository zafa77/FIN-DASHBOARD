/* ZAFA Earth "Burse": the world's stock indices on the globe (moved here from the old Dragon Atlas page).
   Daily closes from data/world_markets.json; a market whose close is old is labelled, never refreshed by guess. */
(function(){
'use strict';
const W=window,D=document,PER=['1D','1M','1Y'],PN={'1D':'ultima ședință','1M':'o lună','1Y':'un an'},GAIN={'1D':1.3,'1M':.4,'1Y':.14};
const MON=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
let E=null,M=null,per='1D',sel=null,hover=null,isOpen=false;
const $=id=>D.getElementById(id);
function el(t,c,x){const e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function num(v,d){return typeof v==='number'&&isFinite(v)?v.toLocaleString('ro-RO',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'}
function pct(v){return typeof v==='number'&&isFinite(v)?(v>0?'+':'')+num(v,2)+'%':'—'}
function col(v){return typeof v!=='number'||!isFinite(v)?'#8a9692':v>=0?'#73dbb3':'#ff7a6b'}
function day(v){if(typeof v!=='string'||v.length<10)return '—';const m=+v.slice(5,7);return m>=1&&m<=12?(+v.slice(8,10))+' '+MON[m-1]+' '+v.slice(0,4):'—'}
function clean(j){
 if(!j||!Array.isArray(j.markets))return null;
 const stale=j.errors&&typeof j.errors==='object'?Object.keys(j.errors):[];
 const ms=j.markets.filter(m=>m&&typeof m.name==='string'&&typeof m.country==='string'&&isFinite(m.lat)&&isFinite(m.lon)&&isFinite(m.close)).map(m=>({iso:String(m.iso||''),country:m.country,name:m.name,lat:+m.lat,lon:+m.lon,close:+m.close,asOf:m.asOf,'1D':m['1D'],'1M':m['1M'],'1Y':m['1Y'],bases:m.bases||{},
  history:Array.isArray(m.history)?m.history.filter(h=>Array.isArray(h)&&isFinite(h[1])):[],stale:stale.indexOf(String(m.iso))>=0}));
 if(!ms.length)return null;
 const latest=ms.filter(m=>!m.stale&&typeof m.asOf==='string').map(m=>m.asOf).sort().pop()||null;
 return {markets:ms,latest:latest,expected:isFinite(j.expected)?+j.expected:null,source:typeof j.source==='string'?j.source:''};
}
function ranked(ms,p){return ms.filter(m=>typeof m[p]==='number'&&isFinite(m[p])).sort((a,b)=>b[p]-a[p])}
function spark(cv,m){
 const w=cv.clientWidth||380,h=90,dpr=Math.min(W.devicePixelRatio||1,2);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const x=cv.getContext('2d');if(!x)return;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
 const H=m.history;if(H.length<2)return;const v=H.map(q=>+q[1]),lo=Math.min.apply(null,v),hi=Math.max.apply(null,v),X=i=>4+i*(w-8)/(v.length-1),Y=q=>8+(1-(q-lo)/((hi-lo)||1))*(h-26);
 x.strokeStyle=col(v[v.length-1]-v[0]);x.lineWidth=1.6;x.beginPath();v.forEach((q,i)=>{if(i)x.lineTo(X(i),Y(q));else x.moveTo(X(i),Y(q))});x.stroke();
 x.fillStyle='#6f807a';x.font='10px "JetBrains Mono",Consolas,monospace';x.textBaseline='alphabetic';x.textAlign='left';x.fillText(day(H[0][0]),4,h-3);x.textAlign='right';x.fillText(day(H[H.length-1][0]),w-4,h-3);
}
function detail(){
 const host=$('ea-mk-detail');if(!host)return;host.replaceChildren();const m=sel;if(!m)return;
 host.append(el('p','ea-d-kicker',m.country+(m.stale?' · închidere veche':'')),el('h3','ea-mk-name',m.name));
 const big=el('div','ea-big',num(m.close,2));host.append(big);
 const g=el('div','ea-mk-per');PER.forEach(p=>{const c=el('div',p===per?'on':''),b=el('b','',pct(m[p]));b.style.color=col(m[p]);c.append(el('small','',PN[p]),b);g.append(c)});host.append(g);
 const cv=el('canvas','ea-mk-spark');cv.setAttribute('role','img');cv.setAttribute('aria-label','Închiderile zilnice din ultimele luni');host.append(cv);
 host.append(el('p','ea-d-note','Închidere din '+day(m.asOf)+(m.bases&&m.bases[per]?' · comparată cu '+day(m.bases[per]):'')+' · în unitățile indicelui local.'+(m.stale?' Sursa nu a dat o închidere nouă pentru această piață; cifra rămâne cea veche, nu o estimăm.':'')));
 spark(cv,m);
}
function render(){
 if(!M)return;
 const R=ranked(M.markets,per),up=R.filter(m=>m[per]>0).length;
 const pb=$('ea-mk-periods');if(pb){pb.replaceChildren();PER.forEach(p=>{const b=el('button','ea-cat',p);b.type='button';b.setAttribute('aria-pressed',String(p===per));b.title=PN[p];b.addEventListener('click',()=>{per=p;render()});pb.append(b)})}
 const s=$('ea-mk-sum');if(s)s.textContent=up+' din '+R.length+' indici au crescut ('+PN[per]+').';
 const list=$('ea-mk-rows');if(list){list.replaceChildren();const max=Math.max.apply(null,R.map(m=>Math.abs(m[per])).concat([.01]));
  R.forEach(m=>{const li=el('li'),b=el('button','ea-mk-row'+(sel===m?' on':''));b.type='button';const l=el('span','ea-mk-l');l.append(el('b','',m.country),el('small','',m.name+(m.stale?' · veche':'')));
   const bar=el('i'),fill=el('u');fill.style.width=(Math.abs(m[per])/max*50)+'%';fill.style.background=col(m[per]);if(m[per]>=0)fill.style.left='50%';else fill.style.right='50%';bar.append(fill);
   const v=el('em','',pct(m[per]));v.style.color=col(m[per]);b.append(l,bar,v);
   b.addEventListener('click',()=>pick(m,true));b.addEventListener('mouseenter',()=>{hover=m});b.addEventListener('mouseleave',()=>{hover=null});li.append(b);list.append(li)})}
 const n=$('ea-mk-note');if(n){const old=M.markets.filter(m=>m.stale).map(m=>m.country);
  n.textContent='Sursa: Yahoo Finance, închideri zilnice (nu în timp real), doar pentru uz personal. Ultima închidere: '+day(M.latest)+'.'+(M.expected&&M.expected>M.markets.length?' Lipsesc '+(M.expected-M.markets.length)+' piețe din '+M.expected+'.':'')+(old.length?' Cu închidere veche: '+old.join(', ')+'.':'')}
 detail();
}
function pick(m,fly){sel=m;render();if(fly&&E){E.flyTo(m.lat,m.lon,2.4);E.hideHero()}}
function open(){
 if(!M)return;isOpen=true;const lc=$('ea-links-close');if(lc&&$('ea-links')&&!$('ea-links').hidden)lc.click();
 const p=$('ea-mk');if(p)p.hidden=false;const b=$('ea-mk-open');if(b)b.setAttribute('aria-expanded','true');
 if(!sel)sel=ranked(M.markets,per)[0]||M.markets[0];render();if(E)E.hideHero();
}
function close(){isOpen=false;const p=$('ea-mk');if(p)p.hidden=true;const b=$('ea-mk-open');if(b)b.setAttribute('aria-expanded','false')}
function overlay(x){
 if(!isOpen||!M||!E)return;x.textBaseline='middle';
 M.markets.forEach(m=>{const v=m[per];if(typeof v!=='number'||!isFinite(v))return;const p=E.screen(E.toV(m.lat,m.lon,1.004));if(!p)return;
  const on=m===sel,hv=m===hover,r=3+Math.min(7,Math.abs(v)*GAIN[per]);
  x.globalAlpha=m.stale?.45:.9;x.fillStyle=col(v);x.beginPath();x.arc(p.x,p.y,r,0,Math.PI*2);x.fill();x.globalAlpha=1;
  if(on||hv){x.strokeStyle='#f2ecdc';x.lineWidth=1.5;x.beginPath();x.arc(p.x,p.y,r+3,0,Math.PI*2);x.stroke();
   const t=m.name+'  '+pct(v);x.font='600 11.5px Inter,system-ui,sans-serif';const tw=x.measureText(t).width;x.fillStyle='rgba(5,10,11,.82)';x.fillRect(p.x+r+6,p.y-10,tw+12,20);x.fillStyle='#f2ecdc';x.textAlign='left';x.fillText(t,p.x+r+12,p.y)}});
}
function boot(){
 if(!W.ZafaEarth||!$('ea-mk-open'))return;E=W.ZafaEarth;
 $('ea-mk-open').addEventListener('click',()=>{if(isOpen)close();else open()});
 const c=$('ea-mk-close');if(c)c.addEventListener('click',close);
 D.addEventListener('click',e=>{const t=e.target&&e.target.closest&&e.target.closest('#ea-links-open,[data-links]');if(t&&isOpen)close()});
 D.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen&&!(e.target&&e.target.tagName==='INPUT'))close()});
 W.fetch('./data/world_markets.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{
  M=clean(j);const b=$('ea-mk-open');if(!M){if(b)b.title='Datele burselor sunt indisponibile acum';return}
  if(b)b.disabled=false;E.onOverlay(overlay);const hs=W.location.hash||'';if(hs==='#burse'||hs.indexOf('#burse=')===0){const iso=decodeURIComponent(hs.split('=')[1]||''),mm=iso&&M.markets.find(m=>m.iso===iso);if(mm)sel=mm;open();if(mm)pick(mm,true)}
 }).catch(()=>{});
}
W.ZafaEarthMarkets={clean:clean,ranked:ranked,pct:pct,col:col,day:day};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
