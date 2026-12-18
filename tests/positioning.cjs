'use strict';
// Positioning terminal: percentile math, weekly changes, honest missing data, strict CSP, no storage, published data shape.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'positioning.js'),'utf8');
const html=fs.readFileSync(path.join(root,'positioning.html'),'utf8');

function load(){
 const noop=()=>{};
 const doc={readyState:'complete',hidden:false,getElementById:()=>null,querySelectorAll:()=>[],addEventListener:noop,createElement:()=>({})};
 const win={document:doc,addEventListener:noop,matchMedia:()=>({matches:true}),location:{hash:''},setTimeout,clearTimeout,setInterval,clearInterval,Date,Math,JSON};
 win.window=win;
 vm.runInNewContext(src,{window:win,document:doc,setTimeout,clearTimeout,setInterval,clearInterval,Date,Math,JSON,Array,Object,String,Number,isFinite,encodeURIComponent,decodeURIComponent});
 return win.ZafaPositioning;
}
const P=load();
assert.ok(P,'module exposes ZafaPositioning');

// percentile: rank of the latest value inside its own window, null before 26 weeks
const n=40,weeks=Array.from({length:n},(_,i)=>'2026-'+String(1+Math.floor(i/4)).padStart(2,'0')+'-'+String(1+(i%4)*7).padStart(2,'0'));
const mk=(sym,group,netFn)=>({sym,name:sym+' name',group,report:'tff',oi:Array(n).fill(1000),specLong:Array.from({length:n},(_,i)=>500+netFn(i)),specShort:Array(n).fill(500),otherLong:Array(n).fill(300),otherShort:Array(n).fill(200)});
const raw={weeks,asOf:weeks[n-1],groups:{tff:{spec:'Leveraged Funds',other:'Asset Managers'}},contracts:[mk('UP','Indici',i=>i*5),mk('DN','Metale',i=>-i*5),mk('BAD','Valute',i=>0)]};
raw.contracts[2].oi=raw.contracts[2].oi.slice(0,10); // wrong length: must be dropped, never guessed
const M=P.model(raw);
assert.equal(M.contracts.length,2,'malformed contract dropped');
const up=M.contracts.find(c=>c.sym==='UP'),dn=M.contracts.find(c=>c.sym==='DN');
assert.equal(up.pr[n-1],100,'steadily rising net ends at percentile 100');
assert.equal(dn.pr[n-1],0,'steadily falling net ends at percentile 0');
assert.equal(up.pr[10],null,'fewer than 26 weeks gives no percentile');
assert.ok(Math.abs(up.pct[n-1]-19.5)<1e-9,'net % OI = (long-short)/OI');
assert.ok(Math.abs(P.chg(up,n-1,1)-0.5)<1e-9,'weekly change in pp');
assert.ok(Math.abs(P.chg(up,n-1,4)-2)<1e-9,'4-week change in pp');
assert.equal(P.chg(up,2,4),null,'no change before enough history');
assert.equal(M.contracts[0].group,'Indici','sorted by group order');
assert.match(P.pword(95),/extrem long/);assert.match(P.pword(100,-5.5),/mai pu.in short/);assert.match(P.pword(0,2.3),/mai pu.in long/);assert.match(P.pword(95,3),/extrem long/);assert.match(P.pword(5),/extrem short/);assert.match(P.pword(null),/insuficient/);
assert.equal(P.num(-1.5,1,true),'−1,5');assert.equal(P.num(2,1,true),'+2,0');
assert.equal(P.model({weeks:[],contracts:[]}),null,'empty data is not rendered');
assert.equal(P.model(null),null);

// state: selection and week cursor clamp to the data
P.start(raw);
P.select('DN',999);assert.equal(P.state.sel,'DN');assert.equal(P.state.week,n-1);
// per-category table (moved from Ninja Flow): long, short, net and changes for both groups
{const R=P.groupRows(up,n-1);assert.equal(R.length,2);assert.equal(R[0].name,'Leveraged Funds');assert.equal(R[1].name,'Asset Managers');
 assert.deepEqual([R[0].long,R[0].short,R[0].dLong,R[0].dShort,R[0].net,R[0].dNet1,R[0].dNet4],[695,500,5,0,195,5,20]);
 assert.deepEqual([R[1].net,R[1].dNet1,R[1].dNet4],[100,0,0]);
 const R0=P.groupRows(up,0);assert.equal(R0[0].dLong,null,'no change before a previous week exists');assert.equal(R0[0].dNet4,null);assert.equal(P.groupRows(up,2)[0].dNet4,null);}
P.setWeek(-5);assert.equal(P.state.week,0);
P.select('NOPE');assert.equal(P.state.sel,'DN','unknown symbol ignored');
P.setGroup('Indici');assert.equal(P.state.sel,'UP','group filter moves selection into the group');
P.select('DN');assert.equal(P.state.group,'Toate','selecting outside the filter clears it');

// page: strict CSP, own data only, no storage, source and disclaimer visible
const csp=(html.match(/Content-Security-Policy" content="([^"]+)"/)||[])[1]||'';
assert.match(csp,/script-src 'self';/);assert.match(csp,/connect-src 'self';/);assert.match(csp,/frame-src 'none'/);
assert.doesNotMatch(html,/<script>(?!<\/script>)/,'no inline script');
assert.doesNotMatch(html,/ style="/,'no inline style attributes (CSP)');
assert.doesNotMatch(src,/localStorage|sessionStorage|document\.cookie/,'no storage');
assert.doesNotMatch(src,/https?:\/\//,'no external requests');
assert.match(html,/CFTC Commitments of Traders/);assert.match(html,/Nu este o recomandare de investiții/);

// published data file: shape and freshness rules
const pub=JSON.parse(fs.readFileSync(path.join(root,'data','positioning.json'),'utf8'));
assert.ok(pub.contracts.length>=20,'at least 20 contracts');
assert.equal(pub.asOf,pub.weeks[pub.weeks.length-1]);
pub.contracts.forEach(c=>{['oi','specLong','specShort','otherLong','otherShort'].forEach(k=>assert.equal(c[k].length,pub.weeks.length,c.sym+' '+k+' aligned to weeks'))});
const PM=P.model(pub);assert.equal(PM.contracts.length,pub.contracts.length,'every published contract renders');
console.log('positioning ok:',PM.contracts.length,'contracts,',pub.weeks.length,'weeks, as of',pub.asOf);
