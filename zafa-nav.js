/* ZAFA shared top menu for the standalone terminal pages (Positioning, Rates, Crypto, Puls, Surse, Earth).
   Same groups and order as the home page menu; tests/zafa-nav.cjs keeps the two in step. */
(function(W,D){'use strict';
var ITEMS=[
 {t:'Acasă',h:'./index.html#acasa'},
 {t:'Piețe',g:[['Dragon Command','./index.html#overview','Imaginea de ansamblu a pieței'],['Shadow Quant','./index.html#quant-monitor','Nasdaq: sesiuni, lățime, impuls'],['Jade Markets','./index.html#heatmap','Sectoarele S&P 500'],['Imperial Macro','./index.html#macro','Volatilitate, dobânzi, inflație'],['Positioning','./positioning.html','Fondurile pe 44 de piețe (CFTC)'],['Rates','./rates.html','Curbe, bănci centrale, cursuri'],['Fiscal','./fiscal.html','Licitații, datorie și contracte SUA'],['Crypto','./crypto.html','Top 100 și Fear & Greed']]},
 {t:'Lume',g:[['Earth 3D','./earth.html','Glob: sateliți, nave, incendii, burse'],['Puls','./pulse.html','Ce citește lumea, ce anunță instituțiile'],['Silk Road Intel','./index.html#zafa-intelligence','Semnale alternative și agenți']]},
 {t:'Surse',h:'./sources.html'},
 {t:'Setări',h:'./index.html#instalare'}
];
function file(h){var m=/([a-z-]+\.html)(?:[#?]|$)/.exec(h);return m?m[1]:''}
function here(){var p=(W.location&&W.location.pathname||'').split('/').pop();return p||'index.html'}
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function build(page){
 var nav=el('nav','zn');nav.setAttribute('aria-label','Secțiuni ZAFA');
 var burger=el('button','zn-burger','Meniu');burger.type='button';burger.setAttribute('aria-expanded','false');
 var list=el('div','zn-list');nav.append(burger,list);
 function cur(h){return h.indexOf('#')<0&&file(h)===page}
 ITEMS.forEach(function(it){
  if(it.h){var a=el('a','zn-a',it.t);a.href=it.h;if(cur(it.h))a.setAttribute('aria-current','page');list.append(a);return}
  var g=el('div','zn-grp'),b=el('button','zn-btn',it.t),m=el('div','zn-menu');b.type='button';b.setAttribute('aria-expanded','false');b.setAttribute('aria-haspopup','true');
  it.g.forEach(function(r){var a=el('a'),n=el('b','',r[0]);a.href=r[1];a.append(n,el('small','',r[2]));if(cur(r[1])){a.setAttribute('aria-current','page');g.classList.add('cur')}m.append(a)});
  g.append(b,m);list.append(g);
 });
 return nav;
}
function wire(nav){
 var groups=[].slice.call(nav.querySelectorAll('.zn-grp')),burger=nav.querySelector('.zn-burger');
 function close(except){groups.forEach(function(g){if(g!==except){g.classList.remove('open');g.querySelector('.zn-btn').setAttribute('aria-expanded','false')}})}
 function shut(){close();nav.classList.remove('open');burger.setAttribute('aria-expanded','false')}
 groups.forEach(function(g){var b=g.querySelector('.zn-btn');b.addEventListener('click',function(e){e.stopPropagation();var on=!g.classList.contains('open');close(g);g.classList.toggle('open',on);b.setAttribute('aria-expanded',String(on))})});
 burger.addEventListener('click',function(e){e.stopPropagation();var on=!nav.classList.contains('open');nav.classList.toggle('open',on);burger.setAttribute('aria-expanded',String(on))});
 nav.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a'))shut();else e.stopPropagation()});
 D.addEventListener('click',shut);
 D.addEventListener('keydown',function(e){if(e.key==='Escape')shut()});
}
function mount(){
 var top=D.querySelector('.ps-top,.ea-top');if(!top||top.querySelector('.zn'))return;
 var nav=build(here());if(top.classList.contains('ea-top'))nav.classList.add('zn-tight');
 var back=top.querySelector('.ps-back,.ea-back');if(back)back.replaceWith(nav);else top.append(nav);wire(nav);
}
W.ZafaNav={items:ITEMS,build:build,file:file};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',mount);else mount();
/* A link to a panel (#fi-cash, #rt-energy): the panels get their height only after the data is drawn, so scroll again then. */
function toPanel(){var h=(W.location&&W.location.hash||'').slice(1);if(!/^(fi|rt|cr|pu|ps)-[a-z-]+$/.test(h))return;var e=D.getElementById(h);if(e&&e.scrollIntoView){var p=e.closest?e.closest('section,article,.ps-panel')||e:e;p.scrollIntoView({block:'start'})}}
if(W.addEventListener&&W.setTimeout)W.addEventListener('load',function(){W.setTimeout(toPanel,900);W.setTimeout(toPanel,2500)});
})(window,document);
