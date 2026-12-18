'use strict';
// "Vezi și": every link points at an item that exists in the published data; every terminal follows hash changes.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),J=f=>JSON.parse(read('data/'+f));
const W={},D={createElement(){return {appendChild(){},set textContent(v){}}}};vm.runInNewContext(read('zafa-links.js'),{window:W,document:D});
const L=W.ZafaLinks;assert(L&&L.related);
const syms=new Set(J('positioning.json').contracts.map(c=>c.sym)),tenors=new Set(J('rates.json').sections.curve.tenors),topics=new Set(J('pulse.json').sections.attention.topics.map(t=>t.id));
const lines=new Set(J('fiscal.json').sections.auctions.rows.map(r=>r[2])),coins=new Set(J('crypto.json').sections.coins.rows.map(r=>r[1]));
let n=0;
function check(kind,key){for(const [label,href] of Array.from(L.related(kind,key))){n++;assert(/^\.\/[a-z]+\.html(#.+)?$/.test(href),href);const [page,h]=href.slice(2).split('#');if(!h)continue;
 const set={'positioning.html':syms,'rates.html':tenors,'pulse.html':topics,'fiscal.html':lines,'crypto.html':coins}[page];assert(set&&set.has(decodeURIComponent(h)),kind+' '+key+' -> '+href+' ('+label+') does not exist in data')}}
for(const t of tenors)check('tenor',t);for(const l of lines)check('line',l);for(const s of syms)check('cftc',s);for(const t of topics)check('topic',t);for(const c of ['BTC','ETH','SOL'])check('coin',c);
assert(L.related('tenor','10Y').length>=2&&L.related('cftc','ZN').length>=2&&L.related('line','10Y').length>=2,'the 10-year is linked across Rates, Fiscal and Positioning');
assert.strictEqual(L.related('cftc','ZC').length,0,'no link is invented where there is none');
for(const f of ['positioning','rates','crypto','pulse','fiscal']){assert(/hashchange/.test(read(f+'.js')),f+'.js follows hash changes');const h=read(f+'.html');assert(h.includes('zafa-links.js')&&/class="zl"/.test(h),f+'.html has the links row');assert(h.indexOf('zafa-links.js')<h.indexOf('zafa-search.js'),'links load before search')}
console.log('zafa links ok: '+n+' links resolve in published data');
