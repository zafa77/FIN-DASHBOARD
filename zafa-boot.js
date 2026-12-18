/* ZAFA boot. Loaded first on the home page.
   1. One download per data file: many panels ask for the same JSON; the answer is shared for
      4 minutes (the files change at most every 15). Each caller still gets its own Response.
   2. TradingView widgets start only when they come near the screen. */
(function(W,D){'use strict';
try{if(W.location.hash==='#settings')W.history.replaceState(null,'','#instalare')}catch(e){}   // old name of the settings page
var TTL=240000,C=new Map();
function key(u){
 try{var x=new URL(u,W.location.href);
  if(!/\.(geo)?json$/.test(x.pathname))return null;
  if(x.origin===W.location.origin)return (x.pathname.indexOf('/data/')>=0||x.pathname.indexOf('/assets/geo/')>=0)?x.origin+x.pathname:null;
  return (x.host==='cdn.jsdelivr.net'||x.host==='earthquake.usgs.gov')?x.href:null;
 }catch(e){return null}
}
function shared(raw){
 return function(input,init){
  var url=typeof input==='string'?input:(input&&input.url)||'';
  var method=((init&&init.method)||(input&&input.method)||'GET').toUpperCase();
  var k=method==='GET'&&!(init&&(init.body||init.headers||init.credentials))&&typeof input==='string'?key(url):null;
  if(!k)return raw(input,init);
  var now=Date.now(),e=C.get(k);
  if(!e||now-e.t>TTL){
   e={t:now,p:raw(url,{cache:'no-store'})};C.set(k,e);
   e.p.then(function(r){if(!r.ok&&C.get(k)===e)C.delete(k)},function(){if(C.get(k)===e)C.delete(k)});
  }
  var out=e.p.then(function(r){return r.clone()});
  var sig=init&&init.signal;
  if(!sig)return out;
  return new Promise(function(res,rej){
   function stop(){rej(sig.reason||new DOMException('Aborted','AbortError'))}
   if(sig.aborted)return stop();
   sig.addEventListener('abort',stop,{once:true});out.then(res,rej);
  });
 };
}
if(W.fetch&&!W.__zafaShared){W.__zafaShared=true;W.fetch=shared(W.fetch.bind(W))}

function startWidget(s){
 if(!s.parentNode||s.getAttribute('data-tv-started'))return;s.setAttribute('data-tv-started','1');
 var n=D.createElement('script');n.type='text/javascript';n.async=true;n.src=s.getAttribute('data-tv-src');n.text=s.textContent;
 s.parentNode.replaceChild(n,s);
}
function widgets(){
 var L=D.querySelectorAll('script[data-tv-src]');if(!L.length)return;
 if(!('IntersectionObserver' in W)){[].forEach.call(L,startWidget);return}
 var io=new IntersectionObserver(function(es){es.forEach(function(en){if(!en.isIntersecting)return;io.unobserve(en.target);var s=en.target.querySelector('script[data-tv-src]');if(s)startWidget(s)})},{rootMargin:'500px 0px'});
 [].forEach.call(L,function(s){io.observe(s.parentNode)});
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',widgets);else widgets();
W.ZafaBoot={key:key,shared:shared,ttl:TTL};
/* Ninja Flow now lives in Positioning; Dragon Atlas and the old Earth map now live in Earth 3D. Old public links go there; the private terminal keeps them. */
function moved(){
 if(!D.querySelector||!W.location||!W.location.replace||D.querySelector('meta[name="zafa-private-mode"]'))return;
 var to={'#np-world':'./earth.html#burse','#np-earth-map':'./earth.html','#cftc':'./positioning.html'}[W.location.hash];if(to)W.location.replace(to);
}
moved();if(W.addEventListener)W.addEventListener('hashchange',moved);
W.ZafaBoot.moved=moved;
/* Top menu groups: open on click (hover also opens on desktop via CSS); Escape, outside click or picking a link closes. */
function menus(){
 var groups=[].slice.call(D.querySelectorAll('.dy-grp'));if(!groups.length)return;
 function close(except){groups.forEach(function(g){if(g!==except){g.classList.remove('open');var b=g.querySelector('.dy-grp-btn');if(b)b.setAttribute('aria-expanded','false')}})}
 groups.forEach(function(g){var b=g.querySelector('.dy-grp-btn');if(!b)return;
  b.addEventListener('click',function(e){e.stopPropagation();var on=!g.classList.contains('open');close(g);g.classList.toggle('open',on);b.setAttribute('aria-expanded',String(on))});
  g.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a'))close()})});
 D.addEventListener('click',function(){close()});
 D.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',menus);else menus();
})(window,document);
