/* ZAFA Puls. Public attention (Wikipedia daily views) and official announcements, from data/pulse.json.
   Every topic is compared only with its own previous 28 days. One selected topic and one day drive all panels.
   Nothing is estimated: a day without data is drawn empty. */
(function(W,D){'use strict';
var BASE=28,SPAN=90,MON=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
var reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
var S={topics:[],days:[],sel:null,day:0,group:'Toate',src:'all',official:null,timer:null,hover:null};
function $(id){return D.getElementById(id)}
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function num(v,d){return typeof v==='number'&&isFinite(v)?v.toLocaleString('ro-RO',{minimumFractionDigits:d||0,maximumFractionDigits:d||0}):'—'}
function day(v){if(typeof v!=='string'||v.length<10)return '—';var m=+v.slice(5,7);return m>=1&&m<=12?(+v.slice(8,10))+' '+MON[m-1]+' '+v.slice(0,4):'—'}
function median(a){if(!a.length)return null;var s=a.slice().sort(function(x,y){return x-y}),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2}
function mult(r){return r==null?'—':'×'+num(r,2)}
function tone(r){return r==null?'':r>=1.15?'hot':r<=.87?'cold':''}
/* ratio of day i to the median of the previous 28 days; null when there is not enough history */
function ratios(views){
 var out=[],out7=[];
 for(var i=0;i<views.length;i++){
  var v=views[i],prior=[],j;
  for(j=Math.max(0,i-BASE);j<i;j++)if(views[j]!=null)prior.push(views[j]);
  var b=prior.length>=14?median(prior):null;
  out.push(v!=null&&b>0?v/b:null);
  var wk=[],bf=[];
  for(j=Math.max(0,i-6);j<=i;j++)if(views[j]!=null)wk.push(views[j]);
  for(j=Math.max(0,i-6-BASE);j<i-6;j++)if(views[j]!=null)bf.push(views[j]);
  var b7=bf.length>=14?median(bf):null;
  out7.push(wk.length>=4&&b7>0?wk.reduce(function(a,c){return a+c},0)/wk.length/b7:null);
 }
 return {r:out,r7:out7};
}
/* Below this many views a day (median of the last 28 days) a ratio is mostly noise: the topic stays on the map but out of the rankings. */
var FLOOR=300;
function baseline(views){var v=views.filter(function(q){return q!=null}).slice(-28);return v.length?median(v):null}
function model(j){
 var a=j&&j.sections&&j.sections.attention;if(!a||!Array.isArray(a.topics)||!Array.isArray(a.days)||!a.topics.length)return null;
 var topics=a.topics.filter(function(t){return t&&Array.isArray(t.views)&&t.views.length===a.days.length&&typeof t.label==='string'}).map(function(t){
  var q=ratios(t.views),b=baseline(t.views);return {id:t.id,group:t.group,label:t.label,article:t.article,views:t.views,r:q.r,r7:q.r7,base:b,low:b==null||b<FLOOR};
 });
 if(!topics.length)return null;
 var last=0;topics.forEach(function(t){for(var i=t.views.length-1;i>=0;i--)if(t.views[i]!=null){if(i>last)last=i;break}});
 return {topics:topics,days:a.days,last:last,asOf:a.asOf,source:a.source,licence:a.licence,missing:a.missing||[]};
}
/* gold above normal, blue below; log scale, clamped at 3x */
function colour(r,alpha){
 if(r==null)return 'rgba(255,255,255,.03)';
 var k=Math.max(-1,Math.min(1,Math.log(r)/Math.log(3))),a=(alpha==null?1:alpha)*(.12+.88*Math.abs(k));
 return k>=0?'rgba(241,193,90,'+a.toFixed(3)+')':'rgba(95,155,225,'+a.toFixed(3)+')';
}
function fit(cv,h){
 var w=cv.parentNode.clientWidth||600,dpr=Math.min(W.devicePixelRatio||1,2);
 cv.style.height=h+'px';cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
 var x=cv.getContext('2d');if(!x)return null;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);return {x:x,w:w,h:h};
}
function shown(){return S.topics.filter(function(t){return S.group==='Toate'||t.group===S.group})}
function order(list){var g=[];list.forEach(function(t){if(g.indexOf(t.group)<0)g.push(t.group)});return list.slice().sort(function(a,b){return g.indexOf(a.group)-g.indexOf(b.group)||(b.r[S.day]||0)-(a.r[S.day]||0)})}
function topic(id){for(var i=0;i<S.topics.length;i++)if(S.topics[i].id===id)return S.topics[i];return null}

/* ---------- panels ---------- */
var HEAT={rows:[],x0:0,cw:0,rh:0,start:0};
function heat(){
 var cv=$('pu-heat'),rows=order(shown()),rh=rows.length>30?13:17,LW=W.innerWidth<640?108:168,top=18,f=fit(cv,top+rows.length*rh+6);if(!f)return;
 var x=f.x,start=Math.max(0,S.days.length-SPAN),n=S.days.length-start,cw=(f.w-LW-4)/n;
 HEAT={rows:rows,x0:LW,cw:cw,rh:rh,start:start,top:top};
 x.font='10px "JetBrains Mono",Consolas,monospace';x.fillStyle='#6f807a';x.textBaseline='alphabetic';
 for(var d=start;d<S.days.length;d++){var dd=S.days[d];if(dd.slice(8)==='01'){x.fillText(MON[+dd.slice(5,7)-1],LW+(d-start)*cw,11)}}
 var prev=null;
 rows.forEach(function(t,i){
  var y=top+i*rh;
  if(t.group!==prev){prev=t.group;x.fillStyle='rgba(216,178,116,.35)';x.fillRect(0,y-.5,f.w,1)}
  x.font=(t.id===S.sel?'600 ':'')+'11px system-ui,sans-serif';x.fillStyle=t.id===S.sel?'#f1d59d':t.id===S.hover?'#f2ecdc':'#a9b8b1';x.textBaseline='middle';
  var lab=t.label;while(lab.length>3&&x.measureText(lab).width>LW-10)lab=lab.slice(0,-2);if(lab!==t.label)lab+='…';
  x.fillText(lab,2,y+rh/2);
  for(var d=start;d<S.days.length;d++){x.fillStyle=colour(t.r[d]);x.fillRect(LW+(d-start)*cw,y+1,Math.max(1,cw-.6),rh-2)}
  if(t.id===S.sel){x.strokeStyle='#f1d59d';x.lineWidth=1;x.strokeRect(LW-.5,y+.5,n*cw,rh-1)}
 });
 if(S.day>=start){x.strokeStyle='rgba(242,236,220,.85)';x.lineWidth=1;x.strokeRect(LW+(S.day-start)*cw-.5,top-.5,Math.max(2,cw),rows.length*rh+1)}
}
function heatAt(e){
 var r=$('pu-heat').getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,i=Math.floor((py-HEAT.top)/HEAT.rh);
 var t=HEAT.rows[i];if(!t)return null;var d=px<HEAT.x0?null:HEAT.start+Math.min(S.days.length-HEAT.start-1,Math.max(0,Math.floor((px-HEAT.x0)/HEAT.cw)));
 return {t:t,d:d};
}
function detail(){
 var t=topic(S.sel),h=$('pu-detail-head'),facts=$('pu-facts');h.replaceChildren();facts.replaceChildren();
 if(W.ZafaLinks)W.ZafaLinks.fill($('pu-links'),'topic',t?t.id:'');
 if(!t){h.append(el('small','','Niciun subiect'));return}
 var r=t.r[S.day],v=t.views[S.day];
 h.append(el('small','',t.group+' · subiect selectat'),el('h2','',t.label),el('div','big '+tone(r),mult(r)));
 var sub=el('div','sub',day(S.days[S.day])+' · '+(v==null?'fără date în această zi':num(v)+' vizualizări')+' · ');
 var a=el('a','pu-wiki','articolul pe Wikipedia ↗');a.href='https://en.wikipedia.org/wiki/'+encodeURIComponent(t.article);a.target='_blank';a.rel='noopener noreferrer';sub.append(a);h.append(sub);
 var known=t.views.filter(function(x){return x!=null}),below=v==null?null:known.filter(function(x){return x<v}).length,peak=-1,pi=-1;
 t.r.forEach(function(x,i){if(x!=null&&x>peak){peak=x;pi=i}});
 [['Față de normal',mult(r),tone(r)],['Ultimele 7 zile',mult(t.r7[S.day]),tone(t.r7[S.day])],['Mai sus decât',below==null||known.length<60?'—':num(100*below/known.length)+'% din zile',''],['Vârful din 180 zile',pi<0?'—':mult(peak)+' · '+day(S.days[pi]).replace(/ \d{4}$/,''),'']].forEach(function(q){
  var d=el('div','',q[0]),b=el('b',q[2],q[1]);d.append(b);facts.append(d)});
 var f=fit($('pu-line'),190);if(!f)return;var x=f.x,L=44,R=8,T=10,B=22,n=S.days.length,max=Math.max.apply(null,known.concat([1]));
 var X=function(i){return L+i*(f.w-L-R)/(n-1)},Y=function(val){return T+(1-val/max)*(f.h-T-B)};
 x.font='10px "JetBrains Mono",Consolas,monospace';x.fillStyle='#6f807a';x.strokeStyle='rgba(255,255,255,.07)';x.lineWidth=1;
 [0,.5,1].forEach(function(k){var yy=Y(max*k);x.beginPath();x.moveTo(L,yy);x.lineTo(f.w-R,yy);x.stroke();x.textAlign='right';x.textBaseline='middle';x.fillText(max*k>=1000?num(max*k/1000,1)+'k':num(max*k),L-6,yy)});
 x.textAlign='center';x.textBaseline='alphabetic';for(var i=0;i<n;i++)if(S.days[i].slice(8)==='01')x.fillText(MON[+S.days[i].slice(5,7)-1],X(i),f.h-6);
 x.strokeStyle='rgba(169,184,177,.55)';x.setLineDash([3,4]);x.beginPath();var st=false;
 for(i=0;i<n;i++){var b=t.r[i]!=null&&t.views[i]!=null?t.views[i]/t.r[i]:null;if(b==null){st=false;continue}if(st)x.lineTo(X(i),Y(b));else{x.moveTo(X(i),Y(b));st=true}}x.stroke();x.setLineDash([]);
 x.strokeStyle='#f1c15a';x.lineWidth=1.6;x.beginPath();st=false;
 for(i=0;i<n;i++){if(t.views[i]==null){st=false;continue}if(st)x.lineTo(X(i),Y(t.views[i]));else{x.moveTo(X(i),Y(t.views[i]));st=true}}x.stroke();
 x.strokeStyle='rgba(242,236,220,.7)';x.lineWidth=1;x.beginPath();x.moveTo(X(S.day),T);x.lineTo(X(S.day),f.h-B);x.stroke();
 if(v!=null){x.fillStyle='#f2ecdc';x.beginPath();x.arc(X(S.day),Y(v),3.2,0,7);x.fill()}
 LINE={L:L,R:R,w:f.w,n:n};
}
var LINE=null,DOTS=[];
function scatter(){
 var f=fit($('pu-scatter'),300);if(!f)return;var x=f.x,L=40,R=12,T=12,B=28,lim=Math.log(3);
 var X=function(r){return L+(Math.max(-lim,Math.min(lim,Math.log(r)))+lim)/(2*lim)*(f.w-L-R)},Y=function(r){return T+(1-(Math.max(-lim,Math.min(lim,Math.log(r)))+lim)/(2*lim))*(f.h-T-B)};
 x.fillStyle='rgba(241,193,90,.05)';x.fillRect(X(1),T,f.w-R-X(1),Y(1)-T);
 x.strokeStyle='rgba(255,255,255,.08)';x.font='10px "JetBrains Mono",Consolas,monospace';x.fillStyle='#6f807a';
 [1/3,.5,1,2,3].forEach(function(k){x.beginPath();x.moveTo(X(k),T);x.lineTo(X(k),f.h-B);x.stroke();x.beginPath();x.moveTo(L,Y(k));x.lineTo(f.w-R,Y(k));x.stroke();
  var s='×'+(k<1?num(k,2):num(k));x.textAlign='center';x.textBaseline='alphabetic';x.fillText(s,X(k),f.h-10);x.textAlign='right';x.textBaseline='middle';x.fillText(s,L-5,Y(k))});
 DOTS=[];
 shown().forEach(function(t){var a=t.r[S.day],b=t.r7[S.day],v=t.views[S.day];if(a==null||b==null||v==null)return;
  var px=X(a),py=Y(b),rad=Math.max(3,Math.min(16,Math.sqrt(v)/9)),on=t.id===S.sel,hv=t.id===S.hover;
  x.fillStyle=colour(a,on||hv?1:.75);x.beginPath();x.arc(px,py,rad,0,7);x.fill();
  x.strokeStyle=on?'#f2ecdc':hv?'#f1d59d':'rgba(255,255,255,.18)';x.lineWidth=on?1.6:1;x.stroke();
  if(on||hv||a>=1.5||a<=.6){x.fillStyle=on?'#f2ecdc':'#a9b8b1';x.font='10.5px system-ui,sans-serif';x.textAlign=px>f.w-110?'right':'left';x.textBaseline='middle';x.fillText(t.label,px+(px>f.w-110?-rad-4:rad+4),py)}
  DOTS.push({t:t,x:px,y:py,r:rad})});
}
function bars(){
 var host=$('pu-bars');host.replaceChildren();$('pu-rank-title').textContent='Clasamentul zilei · '+day(S.days[S.day]);
 var list=shown().filter(function(t){return t.r[S.day]!=null}).sort(function(a,b){return (a.low-b.low)||b.r[S.day]-a.r[S.day]});
 if(!list.length){host.append(el('p','ps-empty','Fără date pentru această zi.'));return}
 var lim=Math.log(3);
 list.forEach(function(t){var r=t.r[S.day],k=Math.max(-1,Math.min(1,Math.log(r)/lim)),b=el('button','pu-bar'+(t.low?' low':''));b.type='button';if(t.low)b.title='Volum mic: sub '+FLOOR+' de vizualizări pe zi, raportul e nesigur';b.setAttribute('aria-pressed',String(t.id===S.sel));
  var i=el('i'),bb=el('b');bb.style.background=colour(r);bb.style.left=(k>=0?50:50+k*50)+'%';bb.style.width=Math.max(.6,Math.abs(k)*50)+'%';i.append(bb);
  b.append(el('span','',t.label),i,el('em',t.low?'':tone(r),t.low?'volum mic':mult(r)));b.addEventListener('click',function(){select(t.id)});
  b.addEventListener('mouseenter',function(){S.hover=t.id;heat();scatter()});onLeave(b,function(){S.hover=null;heat();scatter()});host.append(b)});
}
function heroes(){
 var host=$('pu-heroes');host.replaceChildren();
 S.topics.filter(function(t){return !t.low&&t.r[S.day]!=null}).sort(function(a,b){return b.r[S.day]-a.r[S.day]}).slice(0,6).forEach(function(t){
  var b=el('button','ps-hero');b.type='button';b.setAttribute('aria-pressed',String(t.id===S.sel));
  var cv=el('canvas');b.append(el('small','',t.group),el('strong','',t.label),el('div','v '+tone(t.r[S.day]),mult(t.r[S.day])),cv,el('div','p',num(t.views[S.day])+' vizualizări · 7 zile '+mult(t.r7[S.day])));
  b.addEventListener('click',function(){select(t.id)});host.append(b);
  var w=cv.clientWidth||150,dpr=Math.min(W.devicePixelRatio||1,2);cv.width=w*dpr;cv.height=34*dpr;var x=cv.getContext('2d');if(!x)return;x.setTransform(dpr,0,0,dpr,0,0);
  var a=Math.max(0,S.day-59),vals=t.views.slice(a,S.day+1),mx=Math.max.apply(null,vals.filter(function(q){return q!=null}).concat([1]));
  x.strokeStyle='#f1c15a';x.lineWidth=1.3;x.beginPath();var st=false;vals.forEach(function(q,i){if(q==null){st=false;return}var px=i*w/(vals.length-1||1),py=31-q/mx*28;if(st)x.lineTo(px,py);else{x.moveTo(px,py);st=true}});x.stroke()});
}
function tape(){
 var run=$('pu-tape-run');run.replaceChildren();var L=S.last;
 var list=S.topics.filter(function(t){return !t.low&&t.r[L]!=null&&(t.r[L]>=1.3||t.r[L]<=.75)}).sort(function(a,b){return Math.abs(Math.log(b.r[L]))-Math.abs(Math.log(a.r[L]))});
 if(!list.length){run.append(el('span','','Niciun subiect departe de normal în ultima zi.'));return}
 for(var k=0;k<2;k++)list.forEach(function(t){var b=el('button');b.type='button';b.append(D.createTextNode(t.label+' '),el('span',t.r[L]>=1?'up':'dn',mult(t.r[L])));b.addEventListener('click',function(){select(t.id)});run.append(b)});
}
function news(){
 var o=S.official,chips=$('pu-off-chips'),list=$('pu-news');chips.replaceChildren();list.replaceChildren();
 if(!o||!Array.isArray(o.items)||!o.items.length){list.append(el('li','ps-empty','Anunțurile oficiale sunt indisponibile acum.'));return}
 var names={all:'Toate'};(o.sources||[]).forEach(function(s){names[s.id]=s.name});
 Object.keys(names).forEach(function(id){var b=el('button','ps-btn',names[id]);b.type='button';b.setAttribute('aria-pressed',String(S.src===id));b.addEventListener('click',function(){S.src=id;news()});chips.append(b)});
 o.items.filter(function(i){return S.src==='all'||i.src===S.src}).slice(0,40).forEach(function(i){
  if(typeof i.link!=='string'||i.link.indexOf('https://')!==0)return;
  var li=el('li'),a=el('a','',i.title),t=el('time','',day(i.date)+(typeof i.date==='string'&&i.date.length>=16?', '+i.date.slice(11,16)+' UTC':''));
  a.href=i.link;a.target='_blank';a.rel='noopener noreferrer';t.dateTime=i.date;li.append(el('span','pu-src',(names[i.src]||i.src).slice(0,7)),a,t);list.append(li)});
 var miss=Object.keys(o.feedErrors||{});$('pu-off-sub').textContent='Ultimele comunicate, direct de la instituții: doar titlul, data și linkul către pagina lor.'+(miss.length?' Indisponibile acum: '+miss.map(function(m){return m.toUpperCase()}).join(', ')+'.':'');
}
function groups(){
 var host=$('pu-groups');host.replaceChildren();var g=['Toate'];S.topics.forEach(function(t){if(g.indexOf(t.group)<0)g.push(t.group)});
 g.forEach(function(name){var b=el('button','ps-btn',name);b.type='button';b.setAttribute('aria-pressed',String(S.group===name));b.addEventListener('click',function(){S.group=name;groups();draw()});host.append(b)});
}
/* 3D relief: topic x day x ratio to its own normal (log scale, clamped at 3x both ways) */
var SURF=null;
function reliefStart(){return Math.max(0,S.last-SPAN+1)}
function relief(){
 var cv=$('pu-surf');if(!cv||!W.ZafaSurface)return;
 if(!SURF)SURF=W.ZafaSurface.create(cv,{yaw:-.5,pitch:.6,z:.7,base:.58,color:W.ZafaSurface.heat,
  rows:function(){return S.last-reliefStart()+1},cols:function(){return order(shown()).length},
  val:function(k,j){var t=order(shown())[j],r=t?t.r[reliefStart()+k]:null;return r==null?null:r<=0?-1:Math.max(-1,Math.min(1,Math.log(r)/Math.log(3)))},
  range:function(){return [-1,1]},sig:function(){return S.group+'|'+S.day},
  cursor:function(){var L=order(shown()),j=-1;L.forEach(function(t,i){if(t.id===S.sel)j=i});return {k:S.day-reliefStart(),j:j}},
  mark:function(k,j){var t=order(shown())[j],d=reliefStart()+k;return t?t.label+' · '+mult(t.r[d])+' · '+day(S.days[d]):''},
  colTicks:function(){var L=order(shown()),by={},out=[];L.forEach(function(t,i){(by[t.group]=by[t.group]||[]).push(i)});Object.keys(by).forEach(function(g){var a=by[g];out.push({j:a[a.length>>1],text:g})});return L.length>10?out:L.map(function(t,i){return {j:i,text:t.label.slice(0,12)}})},
  rowTicks:function(){var n=S.last-reliefStart();return [0,n>>1,n].map(function(k){var v=S.days[reliefStart()+k];return {k:k,text:typeof v==='string'?(+v.slice(8,10))+' '+MON[+v.slice(5,7)-1]:''}})},
  note:function(){return '÷3 – ×3 față de normal · sus = mai citit'},
  pick:function(k,j){var t=order(shown())[j];if(t){stop();S.day=reliefStart()+k;select(t.id)}}});
 SURF.draw();
}
function draw(){
 $('pu-range').value=String(S.day);$('pu-day').textContent=day(S.days[S.day]);
 heroes();heat();detail();scatter();bars();relief();
}
/* pointer events: mouse and touch alike; on touch the tooltip stays after the finger lifts */
function onPoint(n,fn){n.addEventListener('pointermove',fn);n.addEventListener('pointerdown',fn)}
function onLeave(n,fn){n.addEventListener('pointerleave',function(e){if(e.pointerType!=='touch')fn(e)})}
function select(id){if(!topic(id))return;S.sel=id;var t=topic(id);if(S.group!=='Toate'&&t.group!==S.group){S.group='Toate';groups()}draw()}
function setDay(i){S.day=Math.max(0,Math.min(S.last,i));draw()}
function stop(){if(S.timer){W.clearInterval(S.timer);S.timer=null}var p=$('pu-play');p.textContent='▶ Redă';p.setAttribute('aria-pressed','false')}
function tip(e,html){var t=$('pu-tip');if(!html){t.hidden=true;return}t.replaceChildren.apply(t,html);t.hidden=false;t.style.left=Math.min(W.innerWidth-290,e.clientX+14)+'px';t.style.top=(e.clientY+14)+'px'}
function wire(){
 var hc=$('pu-heat');
 onPoint(hc,function(e){var h=heatAt(e);var id=h?h.t.id:null;if(id!==S.hover){S.hover=id;heat();scatter()}
  if(h&&h.d!=null)tip(e,[el('b','',h.t.label),el('div','',day(S.days[h.d])),el('div','',h.t.views[h.d]==null?'fără date':num(h.t.views[h.d])+' vizualizări · '+mult(h.t.r[h.d])+' față de normal')]);else tip(e,null)});
 onLeave(hc,function(e){S.hover=null;tip(e,null);heat();scatter()});
 hc.addEventListener('click',function(e){var h=heatAt(e);if(!h)return;stop();S.sel=h.t.id;if(h.d!=null)S.day=Math.min(S.last,h.d);draw()});
 var sc=$('pu-scatter'),near=function(e){var r=sc.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,best=null,bd=1e9;DOTS.forEach(function(d){var q=Math.hypot(d.x-px,d.y-py);if(q<d.r+6&&q<bd){bd=q;best=d}});return best};
 onPoint(sc,function(e){var d=near(e),id=d?d.t.id:null;if(id!==S.hover){S.hover=id;heat();scatter()}tip(e,d?[el('b','',d.t.label),el('div','','zi '+mult(d.t.r[S.day])+' · 7 zile '+mult(d.t.r7[S.day])),el('div','',num(d.t.views[S.day])+' vizualizări')]:null)});
 onLeave(sc,function(e){S.hover=null;tip(e,null);heat();scatter()});
 sc.addEventListener('click',function(e){var d=near(e);if(d)select(d.t.id)});
 var ln=$('pu-line'),at=function(e){if(!LINE)return null;var r=ln.getBoundingClientRect();return Math.round((e.clientX-r.left-LINE.L)/(LINE.w-LINE.L-LINE.R)*(LINE.n-1))};
 ln.addEventListener('click',function(e){var i=at(e);if(i!=null){stop();setDay(i)}});
 $('pu-range').addEventListener('input',function(e){stop();setDay(+e.target.value)});
 $('pu-last').addEventListener('click',function(){stop();setDay(S.last)});
 $('pu-play').addEventListener('click',function(){
  if(S.timer){stop();return}var p=$('pu-play');p.textContent='❚❚ Pauză';p.setAttribute('aria-pressed','true');
  if(S.day>=S.last)S.day=Math.max(0,S.last-SPAN+1);
  S.timer=W.setInterval(function(){if(D.hidden)return;if(S.day>=S.last){stop();return}setDay(S.day+1)},reduce?600:180)});
 D.addEventListener('keydown',function(e){if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;if(e.key==='ArrowLeft'){stop();setDay(S.day-1)}if(e.key==='ArrowRight'){stop();setDay(S.day+1)}});
 var rz;W.addEventListener('resize',function(){W.clearTimeout(rz);rz=W.setTimeout(draw,150)});
}
function sky(){
 var cv=$('ps-sky');if(!cv||!cv.getContext)return;var x=cv.getContext('2d');if(!x)return;
 function paint(){var w=W.innerWidth,h=W.innerHeight,dpr=Math.min(W.devicePixelRatio||1,2);cv.width=w*dpr;cv.height=h*dpr;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  for(var i=0;i<Math.round(w*h/5200);i++){var s=(i*9301+49297)%233280/233280,t=(i*4447+1301)%100000/100000,u=(i*7919+17)%1000/1000;x.fillStyle='rgba(242,236,220,'+(.2+u*.5).toFixed(3)+')';x.beginPath();x.arc(s*w,t*h,.3+u*1.1,0,7);x.fill()}}
 paint();W.addEventListener('resize',paint);
}
function fail(msg){var l=$('pu-live');if(l){l.classList.add('stale');l.querySelector('span').textContent=msg}}
function boot(){
 if(!$('pu-heat'))return;sky();
 W.fetch('./data/pulse.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(j){
  var m=model(j);S.official=j.sections&&j.sections.official;news();
  if(!m){fail('Datele de atenție sunt indisponibile');return}
  S.topics=m.topics;S.days=m.days;S.last=m.last;S.day=m.last;
  var top=m.topics.filter(function(t){return t.r[m.last]!=null&&!t.low}).sort(function(a,b){return b.r[m.last]-a.r[m.last]})[0];S.sel=(top||m.topics[0]).id;
  var want='';try{want=decodeURIComponent((W.location&&W.location.hash||'').slice(1))}catch(e){}if(want&&m.topics.some(function(t){return t.id===want}))S.sel=want;if(W.addEventListener)W.addEventListener('hashchange',function(){var w='';try{w=decodeURIComponent((W.location.hash||'').slice(1))}catch(e){}if(w)select(w)});
  var rg=$('pu-range');rg.max=String(m.last);rg.min=String(Math.max(0,m.days.length-SPAN));
  $('pu-live').querySelector('span').textContent='Wikipedia până la '+day(m.asOf)+(j.errors&&j.errors.attention?' · ultima actualizare a eșuat':'');
  var chips=$('pu-chips');chips.replaceChildren();[['subiecte',m.topics.length],['zile',m.days.length],['anunțuri',S.official&&S.official.items?S.official.items.length:0]].forEach(function(c){var s=el('span','ps-chip',c[0]+' ');s.append(el('b','',String(c[1])));chips.append(s)});
  var foot=$('pu-foot');foot.replaceChildren();
  [['Atenția: vizualizări zilnice ale articolelor din Wikipedia în engleză (Wikimedia pageviews API, date CC0), ultimele '+m.days.length+' de zile. Fiecare subiect e comparat cu mediana celor 28 de zile dinainte. Subiectele cu sub '+FLOOR+' de vizualizări pe zi rămân pe hartă, dar nu intră în clasament, carduri și bandă: la volum mic raportul e zgomot. Vizualizările arată interesul cititorilor, nu sentimentul și nu fluxuri de bani.'],
   ['Anunțuri: fluxurile publice de presă ale Federal Reserve, BCE, SEC și EIA. Afișăm doar titlul, data și linkul către pagina instituției.'],
   ['Datele se actualizează automat de câteva ori pe zi; Wikipedia publică o zi completă cu aproximativ o zi întârziere. Doar informativ, nu este consultanță de investiții.']].forEach(function(p){foot.append(el('p','',p[0]))});
  var p=el('p',''),a=el('a','','Toate sursele, cu licențe și date ↗');a.href='./sources.html';p.append(a);foot.append(p);
  groups();tape();wire();draw();
 }).catch(function(){fail('Datele nu au putut fi încărcate')});
}
W.ZafaPulse={FLOOR:FLOOR,baseline:baseline,ratios:ratios,median:median,model:model,colour:colour,day:day,tone:tone};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})(window,document);
