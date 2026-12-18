/* Home page: one real figure on each terminal card, read from data/sources.json (highlights).
   A figure that is missing leaves the card with its description only. */
(function(W,D){'use strict';
var MON=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
function n(v,d){return typeof v==='number'&&isFinite(v)?v.toLocaleString('ro-RO',{minimumFractionDigits:d||0,maximumFractionDigits:d||0}):null}
function day(v){if(typeof v!=='string'||v.length<10)return '';var m=+v.slice(5,7);return m>=1&&m<=12?(+v.slice(8,10))+' '+MON[m-1]+' '+v.slice(0,4):''}
function join(a){return a.filter(Boolean).join(' · ')}
function lines(h){
 var o={},e=h.earth,p=h.positioning,r=h.rates,c=h.crypto,s=h.sources,f=h.fiscal,u=h.pulse;
 if(e&&n(e.satellites))o.earth=[n(e.satellites)+' sateliți',join([n(e.quakes)&&n(e.quakes)+' cutremure în 7 zile'+(n(e.maxMag,1)?', maxim M'+n(e.maxMag,1):''),n(e.fires)&&n(e.fires)+' detecții termice în 24 h'])];
 if(p&&n(p.markets))o.positioning=[n(p.markets)+' piețe',join([n(p.weeks)&&n(p.weeks)+' săptămâni de istoric',day(p.asOf)&&'raportul din '+day(p.asOf)])];
 if(r&&n(r.us10y,2))o.rates=['SUA 10 ani '+n(r.us10y,2)+'%',join([n(r.us2y,2)&&'2 ani '+n(r.us2y,2)+'%',n(r.eurron,4)&&'EUR/RON '+n(r.eurron,4),day(r.asOf)])];
 if(c&&n(c.btc))o.crypto=['BTC '+n(c.btc)+' $',join([n(c.btc24h,1)&&(c.btc24h>0?'+':'')+n(c.btc24h,1)+'% în 24 h',n(c.fng)&&'Fear & Greed '+n(c.fng),day(c.asOf)])];
 if(f&&n(f.debt,2))o.fiscal=['Datoria SUA '+n(f.debt,2)+' tril. $',join([n(f.tga)&&'contul Trezoreriei '+n(f.tga)+' mld. $',day(f.asOf)])];
 if(u&&u.topic&&n(u.ratio,2))o.pulse=[String(u.topic).slice(0,40)+' ×'+n(u.ratio,2),join([n(u.topics)&&n(u.topics)+' subiecte urmărite','față de normalul lui',day(u.asOf)])];
 if(s&&n(s.count))o.sources=[n(s.count)+' surse',n(s.fresh)&&n(s.dated)?n(s.fresh)+' din '+n(s.dated)+' la zi':''];
 return o;
}
function fill(o){
 [].forEach.call(D.querySelectorAll('.dy-term[data-term]'),function(a){
  var L=o[a.getAttribute('data-term')];if(!L)return;
  var v=a.querySelector('[data-v]'),s=a.querySelector('[data-s]');
  if(v&&L[0]){v.textContent=L[0];v.hidden=false}
  if(s&&L[1]){s.textContent=L[1];s.hidden=false}
 });
}
var NS='http://www.w3.org/2000/svg';
function fmt(v,f){return f==='pct2'?n(v,2)+'%':f==='n4'?n(v,4):f==='usd0'?n(v)+' $':f==='tril2'?n(v,2)+' tril. $':f==='signed1'?(v>0?'+':'')+n(v,1)+'%':n(v)}
function spark(s){
 var w=120,h=30,lo=Math.min.apply(null,s),hi=Math.max.apply(null,s),sp=hi-lo||1,pts=s.map(function(v,i){return (i/(s.length-1)*w).toFixed(1)+','+(h-2-(v-lo)/sp*(h-4)).toFixed(1)}).join(' ');
 var g=D.createElementNS(NS,'svg');g.setAttribute('viewBox','0 0 '+w+' '+h);g.setAttribute('preserveAspectRatio','none');g.setAttribute('aria-hidden','true');
 var p=D.createElementNS(NS,'polyline');p.setAttribute('points',pts);p.setAttribute('fill','none');p.setAttribute('stroke',s[s.length-1]>=s[0]?'#73dbb3':'#e0645f');p.setAttribute('stroke-width','1.4');p.setAttribute('vector-effect','non-scaling-stroke');g.appendChild(p);return g;
}
function board(B){
 var box=D.getElementById('dy-board');if(!box||!Array.isArray(B))return;box.textContent='';
 B.forEach(function(b){
  if(!b||typeof b.value!=='number'||!/^\.\/[a-z]+\.html(#[\w@-]+)?$/.test(b.href||''))return;
  var a=D.createElement('a');a.className='dy-fig';a.href=b.href;
  var k=D.createElement('small');k.textContent=b.label;var v=D.createElement('strong');v.textContent=fmt(b.value,b.fmt);
  a.appendChild(k);a.appendChild(v);if(Array.isArray(b.series)&&b.series.length>=10)a.appendChild(spark(b.series));
  var d=D.createElement('span');d.textContent=join([b.note,day(b.asOf)]);a.appendChild(d);box.appendChild(a);
 });
 box.hidden=!box.children.length;
}
function extremes(E){
 var box=D.getElementById('dy-extremes');if(!box||!Array.isArray(E))return;box.textContent='';
 var ok=E.filter(function(e){return e&&typeof e.label==='string'&&typeof e.text==='string'&&/^\.\/[a-z]+\.html(#[\w@-]+)?$/.test(e.href||'')}).slice(0,6);
 if(ok.length){var h=D.createElement('b');h.textContent='Extreme azi';box.appendChild(h)}
 ok.forEach(function(e){var a=D.createElement('a');a.href=e.href;a.title=join([e.label,e.text,day(e.asOf)]);var s=D.createElement('strong');s.textContent=e.label;var t=D.createElement('span');t.textContent=e.text;a.appendChild(s);a.appendChild(t);box.appendChild(a)});
 box.hidden=!ok.length;
}
function boot(){
 if(!D.querySelector('.dy-term'))return;
 W.fetch('./data/sources.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&j.highlights){fill(lines(j.highlights));board(j.highlights.board);extremes(j.highlights.extremes)}}).catch(function(){});
}
W.ZafaHomeTerminals={lines:lines,day:day,fmt:fmt};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})(window,document);
