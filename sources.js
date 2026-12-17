/* ZAFA Surse: one register of every data source, read from data/sources.json (built by
   scripts/update_sources_status.py from the published data files). No external requests. */
(function(W,D){'use strict';
var S={group:'',com:'',q:''},R=null;
var COM={yes:['Permis','so-yes','Uz comercial permis, cel mult cu atribuire'],cond:['Cu condiții','so-cond','Uz comercial permis cu condițiile din notă'],no:['Doar necomercial','so-no','Doar uz personal sau necomercial'],own:['Cont propriu','so-own','Contul proprietarului; datele nu se publică']};
var STATE={ok:['La zi','so-ok'],late:['Întârziat','so-late'],kept:['Se păstrează ultimele date','so-late'],missing:['Indisponibil','so-miss'],static:['Conținut fix','so-fix']};
var MON=['ianuarie','februarie','martie','aprilie','mai','iunie','iulie','august','septembrie','octombrie','noiembrie','decembrie'];
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fold(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}
function stamp(v){
 if(typeof v!=='string'||!v)return null;
 if(v.length===7)return {t:Date.UTC(+v.slice(0,4),+v.slice(5,7)-1,1),kind:'month'};
 if(v.length===10)return {t:Date.UTC(+v.slice(0,4),+v.slice(5,7)-1,+v.slice(8,10)),kind:'day'};
 var t=Date.parse(v);return isFinite(t)?{t:t,kind:'time'}:null;
}
function when(v){
 var s=stamp(v);if(!s)return '—';var d=new Date(s.t);
 if(s.kind==='month')return MON[d.getUTCMonth()]+' '+d.getUTCFullYear();
 var day=d.getUTCDate()+' '+MON[d.getUTCMonth()].slice(0,3)+' '+d.getUTCFullYear();
 return s.kind==='day'?day:day+', '+('0'+d.getUTCHours()).slice(-2)+':'+('0'+d.getUTCMinutes()).slice(-2)+' UTC';
}
function age(v,now){
 var s=stamp(v);if(!s||s.kind==='month')return '';var h=(now-s.t)/36e5;
 if(h<0)return '';if(s.kind==='day'){var dd=Math.floor(h/24);return dd<=0?'azi':dd===1?'ieri':'acum '+dd+' zile'}
 if(h<1)return 'acum '+Math.max(1,Math.round(h*60))+' min';if(h<48)return 'acum '+Math.round(h)+' h';return 'acum '+Math.round(h/24)+' zile';
}
/* The register stores the state at build time; lateness is re-checked against the visitor's clock. */
function stateOf(r,now){
 if(r.state==='ok'&&r.maxAgeHours){var s=stamp(r.asOf);if(s&&(now-s.t)/36e5>r.maxAgeHours)return 'late'}
 return STATE[r.state]?r.state:'missing';
}
function model(raw,now){
 if(!raw||!Array.isArray(raw.sources)||!raw.sources.length)return null;
 var rows=raw.sources.map(function(r){var o={};for(var k in r)o[k]=r[k];o.live=stateOf(r,now);o.hay=fold([r.name,r.what,r.licence,r.note,(r.pages||[]).join(' '),r.group].join(' '));return o});
 var groups=[];rows.forEach(function(r){if(groups.indexOf(r.group)<0)groups.push(r.group)});
 var c={yes:0,cond:0,no:0,own:0},st={ok:0,late:0,kept:0,missing:0,static:0};
 rows.forEach(function(r){c[r.commercial]=(c[r.commercial]||0)+1;st[r.live]=(st[r.live]||0)+1});
 return {rows:rows,groups:groups,com:c,state:st,waiting:raw.waiting||[],builtAt:raw.builtAt,reviewed:raw.reviewed};
}
function filtered(){
 var q=fold(S.q.trim());
 return R.rows.filter(function(r){return (!S.group||r.group===S.group)&&(!S.com||r.commercial===S.com)&&(!q||r.hay.indexOf(q)>=0)});
}
function heroes(){
 var n=R.rows.length,live=R.rows.filter(function(r){return r.file}).length;
 var H=[['REGISTRU','Surse folosite',n,R.groups.length+' domenii'],
  ['UZ COMERCIAL','Permis',R.com.yes,'cel mult cu atribuire','up'],
  ['UZ COMERCIAL','Cu condiții',R.com.cond,'vezi nota fiecărei surse'],
  ['UZ COMERCIAL','Doar necomercial',R.com.no,'rămân cât timp site-ul e personal','dn'],
  ['PROSPEȚIME','La zi',R.state.ok+' din '+live,(R.state.late+R.state.kept)+' întârziate · '+R.state.missing+' indisponibile',(R.state.late+R.state.kept+R.state.missing)?'':'up']];
 D.getElementById('so-heroes').innerHTML=H.map(function(h){return '<article class="ps-hero"><p class="k">'+esc(h[0])+'</p><h3>'+esc(h[1])+'</h3><p class="v '+(h[4]||'')+'">'+esc(h[2])+'</p><p class="s">'+esc(h[3])+'</p></article>'}).join('');
}
function groupsBar(){
 var el=D.getElementById('so-groups');
 el.innerHTML='<span>Domeniu</span><button type="button" class="ps-btn" data-g="" aria-pressed="true">Toate</button>'+R.groups.map(function(g){return '<button type="button" class="ps-btn" data-g="'+esc(g)+'" aria-pressed="false">'+esc(g)+'</button>'}).join('');
}
function list(now){
 var L=filtered(),el=D.getElementById('so-list');
 if(!L.length){el.innerHTML='<p class="ps-empty">Nicio sursă nu se potrivește filtrului.</p>';return}
 var html='';
 R.groups.forEach(function(g){
  var rows=L.filter(function(r){return r.group===g});if(!rows.length)return;
  html+='<article class="ps-panel so-group"><h2>'+esc(g)+' <span>'+rows.length+'</span></h2><div class="so-rows">'+rows.map(function(r){
   var c=COM[r.commercial]||COM.no,s=STATE[r.live],a=age(r.asOf,now);
   return '<div class="so-row"><div class="so-name"><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.name)+'</a><p>'+esc(r.what)+'</p><p class="so-pages">'+(r.pages||[]).map(function(p){return '<span>'+esc(p)+'</span>'}).join('')+'</p></div>'
    +'<div class="so-lic"><span class="so-badge '+c[1]+'" title="'+esc(c[2])+'">'+esc(c[0])+'</span><p>'+esc(r.licence)+'</p>'+(r.note?'<p class="so-note">'+esc(r.note)+'</p>':'')+'</div>'
    +'<div class="so-date"><span class="so-badge '+s[1]+'">'+esc(s[0])+'</span>'+(r.file?'<p class="so-when">'+esc(when(r.asOf))+'</p>'+(a?'<p class="so-age">'+esc(a)+'</p>':''):'<p class="so-age">nu are dată de actualizare</p>')+'</div></div>';
  }).join('')+'</div></article>';
 });
 el.innerHTML=html;
}
function waiting(){
 D.getElementById('so-wait').innerHTML=R.waiting.length?R.waiting.map(function(w){return '<div class="so-row so-row-wait"><div class="so-name"><b>'+esc(w.name)+'</b><p>'+esc(w.what)+'</p></div><div class="so-lic"><p>'+esc(w.licence)+'</p></div><div class="so-date"><p class="so-note">'+esc(w.need)+'</p></div></div>'}).join(''):'<p class="ps-empty">Nimic în așteptare.</p>';
}
function chrome(now){
 var l=D.getElementById('so-live');l.querySelector('span').textContent='Registru verificat '+(age(R.builtAt,now)||when(R.builtAt));
 D.getElementById('so-chips').innerHTML='<span class="ps-chip">Surse <b>'+R.rows.length+'</b></span><span class="ps-chip">La zi <b>'+R.state.ok+'</b></span>';
 D.getElementById('so-foot').innerHTML='<p>Coloana „uz comercial” este citirea termenilor publici ai fiecărui furnizor, făcută la '+esc(when(R.reviewed))+'. Nu este consultanță juridică; înainte de un produs comercial, termenii se verifică din nou la sursă.</p><p>„La zi” compară data din fișierul publicat cu ritmul normal al sursei. Registrul se reface automat din fișierele de date, ultima dată la '+esc(when(R.builtAt))+'.</p>';
}
function press(box,attr,val){[].forEach.call(box.querySelectorAll('button'),function(b){b.setAttribute('aria-pressed',String(b.getAttribute(attr)===val))})}
function bind(){
 D.getElementById('so-groups').addEventListener('click',function(e){var b=e.target.closest('button[data-g]');if(!b)return;S.group=b.getAttribute('data-g');press(this,'data-g',S.group);list(Date.now())});
 D.getElementById('so-com').addEventListener('click',function(e){var b=e.target.closest('button[data-com]');if(!b)return;S.com=b.getAttribute('data-com');press(this,'data-com',S.com);list(Date.now())});
 D.getElementById('so-q').addEventListener('input',function(e){S.q=e.target.value;list(Date.now())});
}
function sky(){
 var cv=D.getElementById('ps-sky');if(!cv||!cv.getContext)return;var r=cv.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1),w=Math.max(10,Math.round(r.width)),h=Math.max(10,Math.round(r.height));
 cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);var x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
 for(var i=0;i<Math.round(w*h/5200);i++){var s=(i*9301+49297)%233280/233280,t=(i*4447+1301)%100000/100000,u=(i*7919+17)%1000/1000;x.fillStyle='rgba(242,236,220,'+(.2+u*.5).toFixed(2)+')';x.beginPath();x.arc(s*w,t*h,.3+u,0,7);x.fill()}
}
function fail(msg){var l=D.getElementById('so-live');l.classList.add('stale');l.querySelector('span').textContent=msg;D.getElementById('so-list').innerHTML='<p class="ps-empty">'+esc(msg)+'</p>'}
function boot(){
 sky();W.addEventListener('resize',sky);
 W.fetch('./data/sources.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(raw){
  var now=Date.now();R=model(raw,now);if(!R){fail('Registrul surselor este indisponibil acum.');return}
  heroes();groupsBar();list(now);waiting();chrome(now);bind();
 }).catch(function(){fail('Registrul surselor este indisponibil acum.')});
}
W.ZafaSources={model:model,stamp:stamp,when:when,age:age,stateOf:stateOf};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})(window,document);
