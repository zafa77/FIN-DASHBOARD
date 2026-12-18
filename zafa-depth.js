/* ZAFA depth: pointer tilt for the graph stages and a rise-in for cards. Decoration only; no data, no network. */
(function(W,D){
'use strict';
var reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
function tilt(el){
 if(!el||el._zd||!el.addEventListener)return;el._zd=1;
 el.addEventListener('pointermove',function(e){
  if(e.pointerType==='touch')return;var s=el.firstElementChild;if(!s)return;var r=el.getBoundingClientRect();if(!r.width||!r.height)return;
  var x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.classList.add('zd-live');
  s.style.transform='rotateX('+(-y*10).toFixed(2)+'deg) rotateY('+(x*12).toFixed(2)+'deg) scale(1.015)';
  el.style.setProperty('--zd-x',((x+.5)*100).toFixed(1)+'%');el.style.setProperty('--zd-y',((y+.5)*100).toFixed(1)+'%');
 });
 el.addEventListener('pointerleave',function(){var s=el.firstElementChild;if(s)s.style.transform='';el.classList.remove('zd-live')});
}
var io=null;
function rise(n){
 if(!io||!n||n._zr)return;n._zr=1;var r=n.getBoundingClientRect?n.getBoundingClientRect():null;
 if(r&&r.height&&r.top<(W.innerHeight||800))return;   /* already on screen: leave it alone */
 n.classList.add('zd-rise');io.observe(n);
}
var SEL='#overview .card,#overview .np-panel,#quant-monitor .np-quant-cell,#quant-monitor .zq-panel,#macro .card,#macro .np-panel,#macro .np-macro-factor,.zd-relief';
function scan(){
 if(reduce)return;
 [].forEach.call(D.querySelectorAll('.np-stage,.np-chart-stage'),tilt);
 if(io)[].forEach.call(D.querySelectorAll(SEL),rise);
}
function boot(){
 if(reduce)return;
 if(typeof W.IntersectionObserver==='function')io=new W.IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('zd-in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
 scan();var n=0,t=W.setInterval(function(){scan();if(++n>12)W.clearInterval(t)},700);
 if(W.addEventListener)W.addEventListener('hashchange',function(){W.setTimeout(scan,60)});
}
W.ZafaDepth={scan:scan,tilt:tilt};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})(window,document);
