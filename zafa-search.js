/* ZAFA global search (Ctrl+K) on every page: pages, CFTC markets, coins, central banks, rates, topics, exchanges, straits, sources.
   The index is data/search.json (scripts/build_search_index.py). Built with DOM nodes and classes only (strict CSP). */
(function(W,D){'use strict';
var KIND={page:'Pagină',panel:'Panou',cftc:'Poziționare CFTC',coin:'Crypto',bank:'Bancă centrală',rate:'Dobânzi',fx:'Curs valutar',auction:'Licitație',contract:'Contract federal',topic:'Puls',market:'Bursă',choke:'Strâmtoare',source:'Sursă'};
var ORDER=['page','panel','cftc','market','bank','rate','auction','fx','coin','topic','choke','contract','source'];
var EXTRA=[['Orderflow','https://zafa77.github.io/ZAFA-ORDERFLOW-TERMINAL/terminal.html','Terminalul de tranzacționare ZAFA'],['ISS pe orbită','./earth.html#sat=25544','Stația Spațială Internațională, pe Earth 3D']];
function norm(x){return String(x==null?'':x).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()}
/* English and everyday words for things the index names in Romanian or by ticker */
var ALIAS={gold:['aur'],oil:['petrol','wti','brent'],crude:['petrol'],gas:['gaz'],yield:['randament'],yields:['randament'],rate:['dobanzi','rata'],rates:['dobanzi','rates'],debt:['datorie'],inflation:['inflatie'],unemployment:['somaj'],wheat:['grau'],corn:['porumb'],silver:['argint'],copper:['cupru'],sugar:['zahar'],coffee:['cafea'],cotton:['bumbac'],stocks:['actiuni','burse'],bonds:['titluri','obligatiuni'],dollar:['dolar'],fed:['federal reserve','fomc'],bnr:['romania'],ecb:['bce'],bce:['zona euro'],ships:['nave'],fires:['incendii'],earthquake:['cutremur'],satellites:['sateliti'],sources:['surse'],settings:['setari'],news:['puls'],bitcoin:['btc'],ethereum:['eth'],auction:['licitatie'],auctions:['licitatii'],spending:['contracte'],world:['lume'],markets:['piete'],bursa:['burse']};
function pages(){
 var out=[],nav=W.ZafaNav&&W.ZafaNav.items||[];
 Array.prototype.forEach.call(nav,function(i){if(i.h)out.push(['page',i.t,'',i.h]);else Array.prototype.forEach.call(i.g,function(r){out.push(['page',r[0],r[2],r[1]])})});
 EXTRA.forEach(function(e){out.push(['page',e[0],e[2],e[1]])});return out;
}
function prep(items){return items.map(function(it){return {k:it[0],l:it[1],s:it[2]||'',h:it[3],n:norm(it[1]),a:norm(it[1]+' '+(it[2]||'')+' '+(KIND[it[0]]||''))}})}
function search(list,q,max){
 var words=norm(q).split(/\s+/).filter(Boolean);
 if(!words.length)return list.filter(function(x){return x.k==='page'}).slice(0,max||30);
 var first=words[0],hits=[];
 list.forEach(function(x,i){
  for(var w=0;w<words.length;w++)if(x.a.indexOf(words[w])<0&&!(ALIAS[words[w]]||[]).some(function(al){return x.a.indexOf(al)>=0}))return;
  var at=x.n.indexOf(first);if(at<0)(ALIAS[first]||[]).some(function(al){at=x.n.indexOf(al);return at>=0});var sc=at===0?0:(at>0&&/[\s\/·(-]/.test(x.n.charAt(at-1)))?1:at>0?2:3;
  hits.push({x:x,sc:sc*100+ORDER.indexOf(x.k)*2+(x.n===norm(q)?-50:0),i:i});
 });
 hits.sort(function(a,b){return a.sc-b.sc||a.i-b.i});
 return hits.slice(0,max||30).map(function(h){return h.x});
}
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var dlg,input,box,note,LIST=null,loading=false,failed=false;
function go(x){
 close();var u;try{u=new URL(x.h,W.location.href)}catch(e){return}
 var home=!!D.querySelector('.dy-nav'),toHome=u.origin===W.location.origin&&/(^|\/)(index\.html)?$/.test(u.pathname);
 if(home&&toHome){if(u.hash)W.location.hash=u.hash;return}
 if(u.origin===W.location.origin&&u.pathname===W.location.pathname){if(u.hash)W.location.hash=u.hash;if(!W.ZafaLinks)W.location.reload();return}   // terminals with zafa-links follow the hash themselves
 W.location.href=u.href;
}
function render(){
 if(!box)return;box.replaceChildren();
 var base=LIST||prep(pages()),res=search(base,input.value,30);
 res.forEach(function(x){var b=el('button','zs-row');b.type='button';var t=el('span','zs-t');t.append(el('b','',x.l));if(x.s)t.append(el('small','',x.s));b.append(t,el('em','zs-k zs-k-'+x.k,KIND[x.k]||''));b.addEventListener('click',function(){go(x)});box.append(b)});
 if(!res.length)box.append(el('p','zs-empty',loading?'Se încarcă indexul…':'Niciun rezultat pentru „'+input.value+'”.'));
 note.textContent=failed?'Indexul complet nu s-a putut încărca: caut doar în pagini.':loading?'Se încarcă indexul…':LIST?(LIST.length+' intrări: pagini, piețe, monede, bănci centrale, subiecte, burse, strâmtori, surse. ↑ ↓ alege · Enter deschide · Esc închide'):'';
}
function load(){
 if(LIST||loading||!W.fetch)return;loading=true;
 W.fetch('./data/search.json').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(j){
  if(!j||!Array.isArray(j.items))throw new Error('shape');LIST=prep(pages().concat(j.items.filter(function(i){return Array.isArray(i)&&i.length>3&&typeof i[1]==='string'&&/^\.\/[a-z-]+\.html(#[^\s]*)?$/.test(i[3])})));
 }).catch(function(){failed=true}).then(function(){loading=false;render()});
}
function build(){
 dlg=el('dialog','zs');dlg.setAttribute('aria-label','Caută în ZAFA');
 var head=el('div','zs-head');input=el('input','zs-in');input.type='search';input.placeholder='Caută: aur, BNR, Bitcoin, Hormuz, inflație, Nikkei…';input.setAttribute('aria-label','Caută în ZAFA');input.autocomplete='off';input.spellcheck=false;
 var x=el('button','zs-x','Esc');x.type='button';x.addEventListener('click',close);head.append(el('span','zs-ico','⌕'),input,x);
 box=el('div','zs-rows');note=el('p','zs-note');dlg.append(head,box,note);D.body.append(dlg);
 input.addEventListener('input',render);
 dlg.addEventListener('click',function(e){if(e.target===dlg)close()});
 dlg.addEventListener('keydown',function(e){
  var rows=[].slice.call(box.querySelectorAll('.zs-row')),i=rows.indexOf(D.activeElement);
  if(e.key==='ArrowDown'){e.preventDefault();(rows[i+1]||rows[0]||input).focus()}
  else if(e.key==='ArrowUp'){e.preventDefault();(i>0?rows[i-1]:input).focus()}
  else if(e.key==='Enter'&&D.activeElement===input){e.preventDefault();if(rows[0])rows[0].click()}
 });
}
function open(){
 if(!D.body)return;if(!dlg)build();load();input.value='';render();
 if(dlg.open){input.focus();return}
 if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');input.focus();
}
function close(){if(!dlg)return;if(typeof dlg.close==='function'&&dlg.open)dlg.close();else dlg.removeAttribute('open')}
function button(){var b=el('button','zs-open');b.type='button';b.title='Caută în tot site-ul (Ctrl+K)';b.append(el('span','','⌕ Caută'),el('kbd','','Ctrl K'));b.addEventListener('click',function(e){e.stopPropagation();open()});return b}
function mount(){
 if(D.querySelector('.zs-open'))return;
 var zn=D.querySelector('.zn');if(zn){zn.insertBefore(button(),zn.firstChild);return}
 var dy=D.querySelector('.dy-shell-top .dy-nav');if(dy){var hid=dy.querySelector('span[hidden]');dy.insertBefore(button(),hid||null)}
}
W.ZafaSearch={open:open,close:close,search:search,prep:prep,norm:norm,pages:pages,kinds:KIND};
if(D.addEventListener){
 D.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&!e.altKey&&String(e.key).toLowerCase()==='k'){e.preventDefault();open()}});
 if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',mount);else mount();
}
})(window,document);
