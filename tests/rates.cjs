'use strict';
// Rates terminal: page safety, model maths on synthetic data, and the published data file's shape.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'rates.html'),'utf8'),src=fs.readFileSync(path.join(root,'rates.js'),'utf8');

// Page safety: strict CSP, no inline script or style, no external origins.
assert.match(html,/default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'/,'strict CSP');
assert.ok(!/<script>(?!<\/script>)|<script(?![^>]*src=)[^>]*>/.test(html),'no inline script');
assert.ok(!/\sstyle="/.test(html),'no inline style attributes');
assert.ok(!/https?:\/\//.test(src.replace(/\/\*[\s\S]*?\*\//g,'')),'no external URL in page script');
assert.ok(!/innerHTML\s*=\s*[^;]*R\.errors/.test(src),'technical error text is never put in the page');

// Model maths.
const ctx={window:{},document:{readyState:'complete',getElementById:()=>null,addEventListener(){} }};
ctx.window.matchMedia=()=>({matches:true});ctx.window.fetch=()=>new Promise(()=>{});ctx.window.addEventListener=()=>{};
vm.createContext(ctx);vm.runInContext(src.replace("if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();",''),ctx);
const Z=ctx.window.ZafaRates;assert.ok(Z,'module exported');
const s=Z.series(['2026-01-01','2026-01-02','2026-01-05'],[1,null,3]);
assert.equal(s.t.length,2,'null values dropped');
assert.equal(Z.valAt(s,Date.UTC(2026,0,3)),1,'value at a date = last value on or before it');
assert.equal(Z.valAt(s,Date.UTC(2025,11,31)),null,'no value before the first date');
const dates=['2026-01-01','2026-01-02','2026-01-05'];
const raw={sections:{curve:{tenors:['2Y','10Y'],dates,values:[[4,4.5],[4.1,4.4],[4.2,4.1]],real:{tenors:['10Y'],dates,values:[[2],[2.1],[2.2]]},effr:{dates,values:[4.3,4.3,4.3]}},
 policy:{banks:[{code:'RO',country:'România',bank:'BNR',rate:6.5,asOf:'2026-01-05',changes:[],history:{dates,values:[6.5,6.5,6.5]}}]}},errors:{}};
const m=Z.model(raw);
assert.ok(m,'model built');
assert.deepEqual(Array.from(m.spread.v).map(v=>+v.toFixed(2)),[0.5,0.3,-0.1],'10Y-2Y spread computed per day');
assert.equal(m.banks[0].code,'RO');
assert.equal(Z.model({sections:{}}),null,'no curve means no model');
assert.equal(Z.inflColor(null),'rgba(255,255,255,.03)','missing inflation drawn empty');

// Published data (written by scripts/update_rates.py).
const f=path.join(root,'data/rates.json');
if(fs.existsSync(f)){
 const d=JSON.parse(fs.readFileSync(f,'utf8')),S=d.sections;
 assert.ok(S.curve&&S.curve.dates.length>200,'curve has history');
 S.curve.values.forEach(r=>{assert.equal(r.length,S.curve.tenors.length);r.forEach(v=>{if(v!=null)assert.ok(v>-2&&v<25,'yield in a sane range')})});
 assert.ok(S.curve.dates.every((x,i,a)=>i===0||a[i-1]<x),'curve dates strictly increasing');
 if(S.policy){assert.ok(S.policy.banks.length>=20,'policy rates for many banks');S.policy.banks.forEach(b=>{assert.ok(b.rate>-2&&b.rate<200);assert.equal(b.history.dates.length,b.history.values.length)})}
 if(S.inflation){S.inflation.rows.forEach(r=>assert.equal(r.values.length,S.inflation.months.length,'inflation row aligned to months'))}
 if(S.fx){S.fx.currencies.forEach(c=>{assert.equal(c.dates.length,c.values.length);c.values.forEach(v=>assert.ok(v>0))})}
 if(S.energy){S.energy.items.forEach(e=>assert.equal(e.dates.length,e.values.length))}
 Object.values(S).forEach(v=>{assert.ok(v.source&&v.licence&&v.asOf,'every section names its source, licence and date')});
 assert.ok(!/api_key=/.test(fs.readFileSync(f,'utf8')),'no API key in published data');
}
{const Z=(typeof R!=='undefined'&&R.mapXY?R:null)||Object.values(globalThis).find(o=>o&&o.mapXY)||null;const src=require('fs').readFileSync(require('path').join(__dirname,'..','rates.js'),'utf8');assert(/id="rt-map"/.test(require('fs').readFileSync(require('path').join(__dirname,'..','rates.html'),'utf8')),'map canvas');assert(/assets\/geo\/ne_110m_admin_0_countries\.geojson/.test(src)&&!/https?:\/\/[^'"]*geojson/.test(src),'map uses the local country file');}
{const mk=(c,v)=>({code:c,country:c,bank:c,h:{t:[Date.UTC(2026,0,1)],v:[v]}});
 const m={banks:[mk('US',4),mk('XM',2),mk('GB',5),mk('RO',6.5)],infl:{months:['2026-09','2026-10','2026-11'],rows:[
  {code:'EU',name:'UE',values:[3,3,3]},{code:'US',name:'SUA',values:[3,3.5,null]},{code:'UK',name:'UK',values:[4,4,6]},{code:'DE',name:'Germania',values:[1,1,1.5]},
  {code:'RO',name:'Romania',values:[7,7,6.7]},{code:'ZZ',name:'Fara banca',values:[1,1,1]},{code:'FR',name:'Franta',values:[null,null,null]}]}};
 const rr=Z.realRates(m,Date.UTC(2026,11,10));const by=Object.fromEntries(rr.map(r=>[r.code,r]));
 assert.ok(!by.EU&&!by.ZZ&&!by.FR,'no bank or no inflation: left out, never estimated');
 assert.ok(Math.abs(by.US.real-0.5)<1e-9&&by.US.month==='2026-10','a missing month falls back to the previous one and says which');
 assert.ok(Math.abs(by.DE.real-0.5)<1e-9&&by.DE.bank==='XM','euro countries use the ECB rate with their own inflation');
 assert.ok(Math.abs(by.UK.real+1)<1e-9&&by.UK.bank==='GB');assert.ok(Math.abs(by.RO.real+0.2)<1e-9);
 assert.strictEqual(rr.map(r=>r.code).join(),[...rr].sort((a,b)=>b.real-a.real).map(r=>r.code).join(),'sorted by real rate');
 assert.strictEqual(Z.realRates(m,Date.UTC(2025,0,1)).length,0,'before the first month: nothing');
 const live=Z.realRates(Z.model(JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','rates.json'),'utf8'))),Date.now());
 assert.ok(live.length>=20&&live.every(r=>Number.isFinite(r.real)),'published data gives real rates');
 assert.ok(/id="rt-real"/.test(fs.readFileSync(path.join(__dirname,'..','rates.html'),'utf8')));}
console.log('rates ok');
