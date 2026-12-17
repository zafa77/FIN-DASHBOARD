'use strict';
// Surse page: strict CSP, date handling, freshness re-check and the shape of the published register.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'sources.html'),'utf8'),src=fs.readFileSync(path.join(root,'sources.js'),'utf8');
assert.match(html,/default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'/,'strict CSP');
assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html),'no inline script');
assert.ok(!/\sstyle="/.test(html),'no inline style attributes');
assert.ok(!/https?:\/\//.test(src.replace(/\/\*[\s\S]*?\*\//g,'')),'page script makes no external request');
const ctx={window:{fetch:()=>new Promise(()=>{}),addEventListener(){}},document:{readyState:'complete',getElementById:()=>null,addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(src.replace("if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();",''),ctx);
const Z=ctx.window.ZafaSources,now=Date.UTC(2026,11,17,12);
assert.equal(Z.when('2026-11'),'noiembrie 2026');
assert.equal(Z.when('2026-12-14'),'14 dec 2026');
assert.equal(Z.when('2026-12-17T09:05:00+00:00'),'17 dec 2026, 09:05 UTC');
assert.equal(Z.when(null),'—');
assert.equal(Z.age('2026-12-17T11:30:00Z',now),'acum 30 min');
assert.equal(Z.age('2026-12-16',now),'ieri');
assert.equal(Z.age('2026-11',now),'','a month has no age');
assert.equal(Z.stateOf({state:'ok',asOf:'2026-12-10T00:00:00Z',maxAgeHours:24},now),'late','old data is late even if the register said ok');
assert.equal(Z.stateOf({state:'ok',asOf:'2026-12-17T10:00:00Z',maxAgeHours:24},now),'ok');
assert.equal(Z.stateOf({state:'kept',asOf:'2026-12-17T10:00:00Z',maxAgeHours:24},now),'kept');
assert.equal(Z.stateOf({state:'weird'},now),'missing');
assert.equal(Z.model({sources:[]},now),null);
const m=Z.model({sources:[{id:'a',group:'G',name:'N',what:'w',pages:['P'],licence:'l',commercial:'yes',note:'',url:'u',file:'f.json',asOf:'2026-12-17',state:'ok',maxAgeHours:48},{id:'b',group:'G',name:'M',what:'w',pages:[],licence:'l',commercial:'no',note:'',url:'u',file:null,asOf:null,state:'static'}]},now);
assert.equal(m.com.yes,1);assert.equal(m.com.no,1);assert.equal(m.state.ok,1);assert.equal(m.state.static,1);
const f=path.join(root,'data/sources.json');
if(fs.existsSync(f)){
 const d=JSON.parse(fs.readFileSync(f,'utf8'));assert.ok(d.sources.length>=25,'register lists the sources');assert.match(d.reviewed,/^\d{4}-\d{2}-\d{2}$/);
 const ids=new Set();
 d.sources.forEach(r=>{assert.ok(!ids.has(r.id),'unique id '+r.id);ids.add(r.id);
  ['group','name','what','licence','url'].forEach(k=>assert.ok(typeof r[k]==='string'&&r[k],r.id+' has '+k));
  assert.ok(['yes','cond','no','own'].includes(r.commercial),r.id+' commercial');assert.ok(['ok','late','kept','missing','static'].includes(r.state),r.id+' state');
  assert.match(r.url,/^https:\/\//,r.id+' links over https');assert.ok(Array.isArray(r.pages)&&r.pages.length,r.id+' names a page');
  if(r.file)assert.ok(fs.existsSync(path.join(root,'data',r.file)),r.id+' points at a published file');
  if(r.commercial!=='yes'&&r.commercial!=='own'&&r.id!=='ssga'&&r.id!=='cboe'&&r.id!=='portwatch'&&r.id!=='defillama')assert.ok(r.note,r.id+' explains its condition')});
}
console.log('sources ok');
