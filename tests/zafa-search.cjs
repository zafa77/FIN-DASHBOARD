'use strict';
// Global search: ranking, index shape, every link resolves to a real page and a real item in the published data.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),json=f=>JSON.parse(read(f));
const W={location:{pathname:'/x/rates.html',href:'https://h/x/rates.html'}},D={readyState:'loading',addEventListener(){},querySelector(){return null}};
vm.runInNewContext(read('zafa-nav.js'),{window:W,document:D});
vm.runInNewContext(read('zafa-search.js'),{window:W,document:D,URL});
const S=W.ZafaSearch;assert(S&&S.search&&S.prep,'ZafaSearch exported');
const idx=json('data/search.json');assert(Array.isArray(idx.items)&&idx.items.length>=200,'index has items');
const kinds=new Set(Object.keys(S.kinds));
for(const it of idx.items){assert(Array.isArray(it)&&it.length===4,'item shape');assert(kinds.has(it[0]),'known kind '+it[0]);assert(typeof it[1]==='string'&&it[1].length,'label');
 assert(/^\.\/[a-z-]+\.html(#[^\s]*)?$/.test(it[3]),'same-site link '+it[3]);assert(fs.existsSync(path.join(root,it[3].slice(2).split('#')[0])),'page exists '+it[3])}
const list=S.prep(Array.from(S.pages()).concat(idx.items)),top=(q,n)=>Array.from(S.search(list,q,n||5));
assert(top('',40).every(x=>x.k==='page')&&top('',40).length>=13,'empty query lists the pages');
assert.strictEqual(top('positioning')[0].k,'page');assert.strictEqual(top('rates')[0].l,'Rates');
assert(top('bitcoin').some(x=>x.k==='coin'&&x.h==='./crypto.html#BTC'),'bitcoin finds the coin');
assert(top('inflatie').some(x=>x.k==='topic'),'diacritics are ignored (inflatie -> Inflație)');
assert(top('romania',8).some(x=>x.k==='bank'),'country finds its central bank');
assert(top('hormuz').some(x=>x.k==='choke'),'strait found');
assert(top('nikkei').some(x=>x.k==='market'&&/#burse=/.test(x.h)),'exchange found with a deep link');
assert(top('nasdaq',8).some(x=>x.k==='cftc'),'CFTC market found');
assert.strictEqual(top('zzzqqq').length,0,'no false matches');
assert(top('fed rez',8).length===0||top('federal reserve')[0].k==='bank','multi-word query');
// deep links point at things that exist in the data the pages read
const pos=new Set(json('data/positioning.json').contracts.map(c=>c.sym)),banks=new Set(json('data/rates.json').sections.policy.banks.map(b=>b.code)),tenors=new Set(json('data/rates.json').sections.curve.tenors),
 topics=new Set(json('data/pulse.json').sections.attention.topics.map(t=>t.id)),mk=new Set(json('data/world_markets.json').markets.map(m=>m.iso)),ch=new Set(json('data/intelligence.json').feeds.chokepoints.items.map(k=>k.name)),
 coins=new Set(json('data/crypto.json').sections.coins.rows.map(r=>String(r[1])));
let coinOk=0,coinN=0;
for(const it of idx.items){const h=decodeURIComponent((it[3].split('#')[1]||''));
 if(it[0]==='cftc')assert(pos.has(h),'cftc '+h);
 if(it[0]==='bank')assert(banks.has(h.split('@')[1])&&tenors.has(h.split('@')[0]),'bank '+h);
 if(it[0]==='rate')assert(tenors.has(h),'tenor '+h);
 if(it[0]==='topic')assert(topics.has(h),'topic '+h);
 if(it[0]==='market')assert(mk.has(h.split('=')[1]),'market '+h);
 if(it[0]==='choke')assert(ch.has(h.split('=')[1]),'strait '+h);
 if(it[0]==='coin'){coinN++;if(coins.has(h))coinOk++}}
assert(coinN>=50&&coinOk/coinN>=.8,'most coins resolve (the top 100 changes between index builds): '+coinOk+'/'+coinN);
const pages=['index.html','positioning.html','rates.html','crypto.html','pulse.html','sources.html','earth.html','fiscal.html'];
for(const p of pages){const s=read(p);assert(/zafa-search\.js\?v=\d+/.test(s)&&/zafa-search\.css\?v=\d+/.test(s),p+' loads the search');assert(s.indexOf('zafa-nav.js')<s.indexOf('zafa-search.js'),p+' loads the menu first')}
assert(!/innerHTML|\.style\.|setAttribute\('style'/.test(read('zafa-search.js')),'search builds with DOM nodes and classes only');
assert(/window\.ZafaSearch/.test(read('dragon-terminal.js')),'old palette hands over to the global search');
console.log('zafa search ok: '+idx.items.length+' items, '+pages.length+' pages');
// English words find Romanian entries
for(const [q,re] of [['gold',/aur/i],['oil',/petrol|WTI|Brent/i],['yield',/randament/i],['debt',/datorie/i],['settings',/Set/i]]){const r=top(q,8);assert.ok(r.length&&r.some(x=>re.test(x.l+' '+x.s)),q+' finds '+re)}
console.log('search synonyms ok');
// the site's own panels and metrics are findable, and their anchors exist in the page
for(const q of ['tga','brent','xlk','dxy','cpi','breakeven','lichiditate','cutremur','calendar','sofr','vix']){assert.ok(top(q,8).some(x=>x.k==='panel'),q+' finds a panel')}
for(const it of idx.items)if(it[0]==='panel'){const [f,h]=it[3].replace('./','').split('#');assert.ok(fs.existsSync(f),f);if(h&&/^(fi|rt)-/.test(h))assert.ok(read(f).includes('id="'+h+'"'),it[3])}
console.log('search panels ok');
