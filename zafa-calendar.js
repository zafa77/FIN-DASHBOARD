/* ZAFA own economic calendar: official US release schedules from data/calendar.json (Federal Reserve, BEA, Census).
   Schedules only - no forecasts, no results. Times are shown in the visitor's own time zone. */
(function(W,D){
'use strict';
var S={all:false,more:false,data:null};
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function dayKey(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
/* The local calendar day and clock time of an event; events with no published time keep their source day. */
function local(e){
 if(!e.utc)return {day:e.day,time:'',t:Date.parse(e.day+'T23:59:00Z')};
 var d=new Date(e.utc);if(isNaN(d))return {day:e.day,time:'',t:NaN};
 return {day:dayKey(d),time:('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2),t:d.getTime()};
}
function dayLabel(k,todayK){
 var p=k.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]),t=todayK.split('-'),t0=new Date(+t[0],+t[1]-1,+t[2]),n=Math.round((d-t0)/864e5);
 var s=d.toLocaleDateString('ro-RO',{weekday:'long',day:'numeric',month:'long'});
 return (n===0?'Azi · ':n===1?'Mâine · ':n===-1?'Ieri · ':'')+s;
}
/* Pure: which events to show, grouped by local day. */
function plan(events,now,all,limitDays){
 var todayK=dayKey(new Date(now)),groups=[],by={};
 (events||[]).forEach(function(e){
  if(!e||typeof e.title!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(e.day||''))return;if(!all&&!e.key)return;
  var l=local(e);if(l.day<todayK)return;
  if(!by[l.day]){by[l.day]={day:l.day,label:dayLabel(l.day,todayK),rows:[]};groups.push(by[l.day])}
  by[l.day].rows.push({time:l.time,title:e.title,src:String(e.src||''),kind:String(e.kind||''),key:!!e.key,past:isFinite(l.t)&&l.t<now,url:/^https:\/\/[\w.-]+\//.test(e.url||'')?e.url:''});
 });
 groups.sort(function(a,b){return a.day<b.day?-1:1});
 groups.forEach(function(g){g.rows.sort(function(a,b){return (a.time||'99')<(b.time||'99')?-1:(a.time||'99')>(b.time||'99')?1:0})});
 return limitDays?groups.slice(0,limitDays):groups;
}
function render(){
 var box=D.getElementById('zafa-calendar');if(!box||!S.data)return;var now=Date.now(),all=plan(S.data.events,now,S.all,0),g=S.more?all:all.slice(0,6);
 box.textContent='';
 var head=el('div','zc-head');var tt=el('div');tt.append(el('h2','',"Calendar oficial · SUA"),el('p','','Programul publicărilor de la Federal Reserve, BEA și Census. Orele sunt în fusul tău orar.'));
 var seg=el('div','zc-seg');[['Importante',false],['Toate',true]].forEach(function(o){var b=el('button','',o[0]);b.type='button';b.setAttribute('aria-pressed',String(S.all===o[1]));b.addEventListener('click',function(){S.all=o[1];render()});seg.append(b)});
 head.append(tt,seg);box.append(head);
 if(!g.length)box.append(el('p','zc-empty','Nicio publicare programată în datele curente.'));
 g.forEach(function(d){var sec=el('section','zc-day');sec.append(el('h3','',d.label));var ul=el('ul');
  d.rows.forEach(function(r){var li=el('li',(r.key?'key':'')+(r.past?' past':''));li.append(el('time','',r.time||'—'),el('span','zc-src',r.src));
   var t=r.url?el('a','',r.title):el('span','',r.title);if(r.url){t.href=r.url;t.target='_blank';t.rel='noopener noreferrer'}li.append(t);ul.append(li)});
  sec.append(ul);box.append(sec)});
 if(all.length>6){var mb=el('button','zc-more',S.more?'Arată mai puțin':'Arată toate cele '+all.length+' zile');mb.type='button';mb.addEventListener('click',function(){S.more=!S.more;render()});box.append(mb)}
 var errs=Object.keys(S.data.errors||{});
 box.append(el('p','zc-note','Doar programul oficial, fără prognoze și fără rezultate. '+(S.data.missing||'')+(errs.length?' Surse care nu au răspuns la ultima verificare: '+errs.join(', ')+'.':'')+' Verificat: '+String(S.data.checkedAt||'').slice(0,16).replace('T',' ')+' UTC.'));
 box.hidden=false;
}
/* The Investing.com table is requested only when its panel is opened. */
function lazyFrame(){var d=D.querySelector('#economic-calendar details.economic-calendar-details');if(!d)return;function go(){if(!d.open)return;var f=d.querySelector('iframe[data-src]');if(f){f.src=f.getAttribute('data-src');f.removeAttribute('data-src')}}d.addEventListener('toggle',go);go()}
function boot(){
 lazyFrame();
 if(!D.getElementById('zafa-calendar')||!W.fetch)return;
 W.fetch('./data/calendar.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(j){if(j&&Array.isArray(j.events)){S.data=j;render()}}).catch(function(){});
}
W.ZafaCalendar={plan:plan,local:local,dayKey:dayKey};
if(D&&D.addEventListener){if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot()}
})(typeof window!=='undefined'?window:globalThis,typeof document!=='undefined'?document:null);
