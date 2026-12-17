'use strict';
// Earth "Burse": data cleaning, ranking, honest stale labels, page wiring.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'earth-markets.js'),'utf8'),html=fs.readFileSync(path.join(root,'earth.html'),'utf8');
for(const id of ['ea-mk-open','ea-mk','ea-mk-periods','ea-mk-detail','ea-mk-rows','ea-mk-note'])assert.ok(html.includes('id="'+id+'"'),id);
assert.ok(html.indexOf('earth.js')<html.indexOf('earth-markets.js'),'loads after the globe');
assert.ok(!/fetch\(['"]https?:/.test(src)&&!/innerHTML/.test(src),'own data only, no HTML injection');
const ctx={window:{},document:{readyState:'complete',getElementById:()=>null,addEventListener(){}}};vm.createContext(ctx);vm.runInContext(src,ctx);
const K=ctx.window.ZafaEarthMarkets;
assert.equal(K.clean(null),null);assert.equal(K.clean({markets:[]}),null);
const c=K.clean({expected:3,errors:{BBB:'stale'},markets:[{iso:'AAA',country:'A',name:'IdxA',lat:1,lon:2,close:10,asOf:'2026-12-16','1D':1.5,'1M':-2,'1Y':null,history:[['2026-12-15',9],['2026-12-16',10],['x','bad']]},{iso:'BBB',country:'B',name:'IdxB',lat:3,lon:4,close:5,asOf:'2026-12-01','1D':-.5,'1M':4},{iso:'CCC',country:'C',name:'NoPlace',close:1}]});
assert.equal(c.markets.length,2,'a market without coordinates is dropped');assert.equal(c.markets[1].stale,true);assert.equal(c.latest,'2026-12-16','stale closes do not set the date');assert.equal(c.markets[0].history.length,2);
assert.deepEqual(Array.from(K.ranked(c.markets,'1D'),m=>m.iso),['AAA','BBB']);assert.deepEqual(Array.from(K.ranked(c.markets,'1M'),m=>m.iso),['BBB','AAA']);assert.equal(K.ranked(c.markets,'1Y').length,0,'missing change is not ranked');
assert.equal(K.pct(1.5),'+1,50%');assert.equal(K.pct(-2),'-2,00%');assert.equal(K.pct(null),'—');assert.notEqual(K.col(1),K.col(-1));assert.equal(K.day('2026-12-16'),'16 dec 2026');
const f=path.join(root,'data/world_markets.json');
if(fs.existsSync(f)){const m=K.clean(JSON.parse(fs.readFileSync(f,'utf8')));assert.ok(m&&m.markets.length>=10,'published markets');for(const q of m.markets){assert.ok(Math.abs(q.lat)<=90&&Math.abs(q.lon)<=180);assert.ok(q.close>0)}console.log('earth markets ok: '+m.markets.length+' markets, '+m.markets.filter(q=>q.stale).length+' stale, latest '+m.latest)}
else console.log('earth markets ok (no data file)');
