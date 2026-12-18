/* 3D relief panels for the older market tabs, drawn with the shared ZafaSurface module from files the site already publishes.
   Dragon Command: 23 stock indices x ~3 months x change since the first day. Imperial Macro: annual inflation, country x month. */
(function(W,D){
'use strict';
var MON=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function num(v,d,sign){if(v==null||!isFinite(v))return '—';var s=Math.abs(v).toFixed(d).replace('.',',');return (v>0?(sign?'+':''):v<0?'−':'')+s}
function dl(iso){var p=String(iso).split('-');return p.length<3?String(iso):(+p[2])+' '+MON[+p[1]-1]+' '+p[0]}
function ml(ym){var p=String(ym).split('-');return MON[+p[1]-1]+' '+p[0]}
/* indices: one row per trading day of the first market, every market filled forward, value = % change since its first close */
function worldModel(j){
 var L=j&&Array.isArray(j.markets)?j.markets.filter(function(m){return m&&Array.isArray(m.history)&&m.history.length>=10}):[];if(L.length<3)return null;
 var days=L[0].history.map(function(h){return h[0]}),newest=L.reduce(function(a,m){return m.asOf>a?m.asOf:a},'');
 var cols=L.map(function(m){var by={};m.history.forEach(function(h){by[h[0]]=h[1]});var base=null,last=null,v=days.map(function(d){if(by[d]!=null)last=by[d];if(last==null)return null;if(base==null)base=last;return (last/base-1)*100});
  return {iso:m.iso,name:m.country,index:m.name,v:v,total:v[v.length-1],stale:m.asOf<newest,asOf:m.asOf}});
 cols.sort(function(a,b){return (b.total==null?-1e9:b.total)-(a.total==null?-1e9:a.total)});
 /* height scale: the 97th percentile of the moves, so one runaway market does not flatten the rest (it is clipped at the top instead) */
 var all=[];cols.forEach(function(c){c.v.forEach(function(x){if(x!=null)all.push(Math.abs(x))})});all.sort(function(a,b){return a-b});
 var lim=Math.max(4,Math.min(30,Math.ceil(all[Math.floor((all.length-1)*.97)]||4)));
 return {days:days,cols:cols,lim:lim};
}
function inflModel(j){var I=j&&j.sections&&j.sections.inflation;if(!I||!Array.isArray(I.months)||!Array.isArray(I.rows)||I.rows.length<3)return null;
 return {months:I.months,rows:I.rows.filter(function(r){return r&&Array.isArray(r.values)&&r.values.length===I.months.length}),asOf:I.asOf,source:I.source}}
function panel(id,kicker,title,sub,href,linkText,aria){
 var s=el('section','np-panel zd-relief');s.id=id;var h=el('header','np-head'),a=el('div');a.append(el('span','np-kicker',kicker),el('h2','',title),el('p','',sub));h.append(a);
 if(href){var l=el('a','np-link',linkText);l.href=href;h.append(l)}s.append(h);
 var cv=el('canvas','zs-canvas');cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label',aria);s.append(cv);var note=el('p','zd-note');s.append(note);
 return {root:s,canvas:cv,note:note};
}
function mountWorld(anchor,M){
 var P=panel('zd-world','ZAFA / 3D','Relieful burselor · 3 luni','Stânga–dreapta cele '+M.cols.length+' de piețe, de la cea mai mare creștere la cea mai mare scădere; în adâncime zilele; în sus schimbarea față de prima zi. Trage ca să rotești, clic ca să alegi o piață și o zi.','./earth.html#burse='+M.cols[0].iso,'Burse pe glob ↗','Suprafața 3D a burselor: piață, zi, schimbare procentuală. Săgețile rotesc.');
 anchor.insertAdjacentElement('afterend',P.root);
 var S={j:Math.max(0,M.cols.map(function(c){return c.iso}).indexOf('USA')),k:M.days.length-1};
 var stale=M.cols.filter(function(c){return c.stale}).length;
 P.note.textContent='Închideri zilnice din fișierul publicat al site-ului, nu prețuri în timp real.'+(stale?' '+stale+' piețe au ultima închidere mai veche decât restul; linia lor rămâne plată după acea zi.':'');
 var surf=W.ZafaSurface.create(P.canvas,{yaw:-.5,pitch:.58,z:.9,base:.6,color:W.ZafaSurface.div,
  rows:function(){return M.days.length},cols:function(){return M.cols.length},
  val:function(k,j){var v=M.cols[j].v[k];return v==null?null:Math.max(-M.lim,Math.min(M.lim,v))},
  range:function(){return [-M.lim,M.lim]},cursor:function(){return S},
  mark:function(k,j){var c=M.cols[j];return c.name+' · '+num(c.v[k],1,true)+'% · '+dl(M.days[k])+(c.stale?' · închidere veche':'')},
  colTicks:function(){var st=Math.max(1,Math.ceil(M.cols.length/10));return M.cols.map(function(c,i){return {j:i,text:c.iso}}).filter(function(t,i){return i%st===0||i===S.j})},
  rowTicks:function(){var n=M.days.length-1;return [0,n>>1,n].map(function(k){return {k:k,text:dl(M.days[k]).replace(/ \d{4}$/,'')}})},
  note:function(lo,hi){return num(lo,0,true)+'% – '+num(hi,0,true)+'% față de '+dl(M.days[0])+' (plafonat)'},
  pick:function(k,j){S={k:k,j:j};surf.draw()}});
 keep(P.canvas,surf);
}
function mountInfl(anchor,I){
 var P=panel('zd-infl','ZAFA / 3D','Relieful inflației · '+I.months.length+' de luni','Stânga–dreapta țările, în adâncime lunile, în sus inflația anuală. Se vede valul care a trecut prin toate țările și cine a rămas sus. Trage ca să rotești, clic ca să alegi țara și luna.','./rates.html#rt-infl','Deschide Rates ↗','Suprafața 3D a inflației: țară, lună, inflație anuală. Săgețile rotesc.');
 anchor.insertAdjacentElement('afterend',P.root);
 var S={j:Math.max(0,I.rows.map(function(r){return r.code}).indexOf('RO')),k:I.months.length-1};
 P.note.textContent='Sursa: '+(I.source||'Eurostat, BLS, ONS')+'. Înălțimea e plafonată la 10%, ca valorile foarte mari să nu turtească restul.';
 var surf=W.ZafaSurface.create(P.canvas,{yaw:-.55,pitch:.56,base:.6,
  rows:function(){return I.months.length},cols:function(){return I.rows.length},
  val:function(k,j){var v=I.rows[j].values[k];return v==null?null:Math.max(-1,Math.min(10,v))},
  range:function(){return [-1,10]},cursor:function(){return S},
  mark:function(k,j){var r=I.rows[j];return r.name+' · '+num(r.values[k],1)+'% · '+ml(I.months[k])},
  colTicks:function(){var st=Math.max(1,Math.ceil(I.rows.length/9));return I.rows.map(function(r,i){return {j:i,text:r.code}}).filter(function(t,i){return i%st===0||i===S.j})},
  rowTicks:function(){var n=I.months.length-1;return [0,n>>1,n].map(function(k){return {k:k,text:I.months[k]}})},
  note:function(){return 'inflație anuală −1% – 10% · sus = mai mare'},
  pick:function(k,j){S={k:k,j:j};surf.draw()}});
 keep(P.canvas,surf);
}
/* the tabs are hidden until opened, so draw again whenever the canvas gets a size */
function keep(cv,surf){
 surf.draw();if(typeof W.ResizeObserver==='function')new W.ResizeObserver(function(){surf.draw()}).observe(cv);
 if(W.addEventListener){W.addEventListener('hashchange',function(){W.setTimeout(function(){surf.draw()},80)});W.addEventListener('resize',function(){surf.draw()})}
 if(W.ZafaDepth)W.ZafaDepth.scan();
}
function waitFor(sel,fn,n){var a=D.querySelector(sel);if(a){fn(a);return}if((n||0)<30)W.setTimeout(function(){waitFor(sel,fn,(n||0)+1)},300)}
function get(url){return W.fetch(url,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
function boot(){
 if(typeof W.fetch!=='function'||!W.ZafaSurface)return;
 waitFor('#np-market-core',function(a){get('./data/world_markets.json').then(function(j){var M=worldModel(j);if(M)mountWorld(a,M)}).catch(function(){})});
 waitFor('#macro #np-macro',function(a){
  var done=false;function go(){if(done)return;done=true;get('./data/rates.json').then(function(j){var I=inflModel(j);if(I)mountInfl(a,I)}).catch(function(){})}
  /* rates.json is large: fetch it only when the Macro tab is actually on screen */
  if(typeof W.IntersectionObserver==='function'){var io=new W.IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){io.disconnect();go()}});io.observe(a)}else go();
 });
}
W.ZafaRelief={worldModel:worldModel,inflModel:inflModel};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})(window,document);
