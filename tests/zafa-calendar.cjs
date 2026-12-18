'use strict';
// Own calendar: grouping by local day, key filter, past flag, unsafe links dropped, published file shape.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'zafa-calendar.js'),'utf8');
assert.ok(!/innerHTML/.test(src),'no innerHTML');
const ctx={window:{},document:null,Date,Math,String,Object,Array,isFinite,isNaN,parseInt};ctx.window.window=ctx.window;vm.createContext(ctx);vm.runInContext(src,ctx);
const C=ctx.window.ZafaCalendar;assert.ok(C&&C.plan);
const now=Date.parse('2026-12-18T12:00:00Z');
const ev=[{day:'2026-12-18',utc:'2026-12-18T08:00Z',title:'Early',src:'BEA',key:true,url:'https://www.bea.gov/news/schedule'},
 {day:'2026-12-23',utc:'2026-12-23T13:30Z',title:'GDP',src:'BEA',key:true,url:'javascript:alert(1)'},
 {day:'2026-12-23',utc:'2026-12-23T12:00Z',title:'Minor',src:'Census Bureau',key:false,url:''},
 {day:'2026-12-10',utc:'2026-12-10T12:00Z',title:'Old',src:'BEA',key:true},{day:'bad',title:'x',key:true},null];
const k=C.plan(ev,now,false,0);
assert.strictEqual(JSON.stringify(k.map(g=>g.rows.map(r=>r.title))),JSON.stringify([['Early'],['GDP']]));
assert.strictEqual(k[0].rows[0].past,true);assert.strictEqual(k[1].rows[0].past,false);assert.strictEqual(k[1].rows[0].url,'');
const a=C.plan(ev,now,true,0);assert.strictEqual(a[1].rows.map(r=>r.title).join(),'Minor,GDP','sorted by time');
assert.strictEqual(C.plan(ev,now,true,1).length,1);
const f=path.join(root,'data','calendar.json');
if(fs.existsSync(f)){const d=JSON.parse(fs.readFileSync(f,'utf8'));assert.ok(Array.isArray(d.events)&&d.events.length>0,'events');
 for(const e of d.events){assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(e.day)&&typeof e.title==='string'&&e.title,'event shape');assert.ok(e.utc===null||/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/.test(e.utc),'utc shape');assert.ok(['Federal Reserve','BEA','Census Bureau'].includes(e.src),'known source')}
 assert.ok(typeof d.missing==='string'&&/BLS/.test(d.missing),'says what is missing');}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.ok(/id="zafa-calendar"/.test(html)&&/zafa-calendar\.js\?v=\d+/.test(html),'calendar wired into the page');
console.log('zafa calendar ok');
