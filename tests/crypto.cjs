'use strict';
// Crypto terminal: page safety, treemap maths, Fear & Greed zones and the published data file's shape.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'crypto.html'),'utf8'),src=fs.readFileSync(path.join(root,'crypto.js'),'utf8');
assert.match(html,/default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'/,'strict CSP');
assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html),'no inline script');
assert.ok(!/\sstyle="/.test(html),'no inline style attributes');
assert.ok(!/https?:\/\//.test(src.replace(/\/\*[\s\S]*?\*\//g,'')),'no external URL in page script');
assert.ok(/alternative\.me/.test(html),'Fear & Greed attribution next to the data');
const ctx={window:{matchMedia:()=>({matches:true}),fetch:()=>new Promise(()=>{}),addEventListener(){}},document:{readyState:'complete',getElementById:()=>null,addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(src.replace("if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();",''),ctx);
const Z=ctx.window.ZafaCrypto;
const rects=Z.squarify([50,25,15,10],0,0,200,100);
assert.equal(rects.length,4,'one rectangle per coin');
const area=rects.reduce((s,r)=>s+r.w*r.h,0);assert.ok(Math.abs(area-20000)<1e-6,'treemap fills the panel exactly');
rects.forEach((r,i)=>assert.ok(Math.abs(r.w*r.h-[50,25,15,10][i]/100*20000)<1e-6,'area proportional to weight'));
assert.equal(Z.zone(8)[3],'Frică extremă');assert.equal(Z.zone(50)[3],'Neutru');assert.equal(Z.zone(100)[3],'Lăcomie extremă');
assert.equal(Z.model({sections:{}}),null,'no coins means no model');
const f=path.join(root,'data/crypto.json');
if(fs.existsSync(f)){
 const d=JSON.parse(fs.readFileSync(f,'utf8')),S=d.sections;
 if(S.history){const m2=Z.model(d);for(const h of S.history.items){assert(['BTC','ETH'].includes(h.sym),'history only for BTC/ETH');assert(h.dates.length===h.values.length&&h.dates.length>=200,'a year of daily points');assert(h.values.every(v=>v>0),'positive prices');assert(m2.hist[h.sym],'model exposes '+h.sym+' history');for(let i=1;i<h.dates.length;i++)assert(h.dates[i]>h.dates[i-1],'history dates ascending')}}
 assert.deepStrictEqual(Object.keys(Z.model({sections:{coins:S.coins,history:{items:[{sym:'X',dates:['2026-01-01'],values:[1,2]}]}}}).hist),[],'broken history is dropped');
 if(S.coins){assert.ok(S.coins.rows.length>=50,'top list has coins');S.coins.rows.forEach(r=>{assert.equal(r.length,S.coins.fields.length);assert.ok(r[3]>0&&r[7]>0,'price and market cap positive')});
  assert.ok(new Set(S.coins.rows.map(r=>r[1])).size>=S.coins.rows.length-2,'symbols nearly unique')}
 if(S.fng){assert.equal(S.fng.dates.length,S.fng.values.length);assert.ok(S.fng.values.every(v=>v>=0&&v<=100));assert.ok(S.fng.dates.every((x,i,a)=>i===0||a[i-1]<x),'dates increasing')}
 Object.values(S).forEach(v=>assert.ok(v.source&&v.licence&&v.asOf,'every section names source, licence and date'));
 const days=(d.snapshots||[]).map(s=>s.date);assert.equal(new Set(days).size,days.length,'one snapshot per day');
}
console.log('crypto ok');
