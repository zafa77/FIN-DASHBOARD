'use strict';
// Fiscal terminal: model, comparisons, published data shape and sanity, CSP-clean page.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const W={location:{hash:''}},D={readyState:'loading',addEventListener(){},getElementById(){return null}};
vm.runInNewContext(read('fiscal.js'),{window:W,document:D,Date,Math});
const F=W.ZafaFiscal;assert(F&&F.model,'ZafaFiscal exported');
assert.strictEqual(F.lineOf('TIPS','10Y'),'TIPS 10Y');assert.strictEqual(F.lineOf('Note','10Y'),'10Y');assert.strictEqual(F.lineOf('FRN','2Y'),'FRN');
assert.strictEqual(F.num(2.5,2,true),'+2,50');assert.strictEqual(F.num(null,1),'—');assert.strictEqual(F.num(-1.25,1),'−1,3');
const L=[2.4,2.6,2.5,3.0].map((b,i)=>({btc:b,ind:60+i}));const v=F.versus(L,3,6);
assert(Math.abs(v.btc-2.5)<1e-9&&Math.abs(v.dBtc-.5)<1e-9&&v.n===3&&Math.abs(v.dInd-2)<1e-9,'latest vs average of previous');
assert.strictEqual(F.versus(L,0,6),null,'no comparison for the first auction');
const s={t:[0,10,20,30].map(d=>d*864e5),v:[1,2,3,5]};assert.strictEqual(F.change(s,20),3);assert.strictEqual(F.change(s,99),null);
assert.strictEqual(F.model(null),null);assert.strictEqual(F.model({sections:{}}),null);
// published data
const raw=JSON.parse(read('data/fiscal.json')),m=F.model(raw);assert(m,'published data builds a model');
assert(m.auc.length>=200,'auctions present');
for(const a of m.auc){assert(a.btc>=1&&a.btc<=20,'bid-to-cover sane '+a.btc);assert(a.acc>0&&a.ten>=a.acc*.99,'tendered covers accepted');if(a.rate!=null)assert(a.rate>-2&&a.rate<25,'rate sane');
 if(a.ind!=null&&a.dea!=null){const t=a.ind+(a.dir||0)+a.dea;assert(t>80&&t<=100.5,'buyer shares add up: '+t)}}
for(let i=1;i<m.auc.length;i++)assert(m.auc[i].t>=m.auc[i-1].t,'auctions sorted');
for(const l of ['13W','2Y','10Y','30Y'])assert(m.lines[l]&&m.lines[l].length>=10,'line '+l);
assert(m.debt.v.length>=200&&m.debt.v.every(x=>x>20&&x<80),'debt in trillions');
assert(m.cash.v.every(x=>x>1&&x<3000),'TGA in billions');
for(let i=1;i<m.debt.t.length;i++)assert(m.debt.t[i]>m.debt.t[i-1],'debt dates ascending');
const c=raw.sections.contracts;assert(c.agencies.length>=5&&c.recipients.length>=10&&c.months.length>=12);
for(const r of c.recipients){assert(typeof r[0]==='string'&&r[1]>0)}for(let i=1;i<c.recipients.length;i++)assert(c.recipients[i][1]<=c.recipients[i-1][1],'ranked');
for(const r of c.months)assert(/^\d{4}-\d{2}$/.test(r[0])&&isFinite(r[1]));
for(const k of ['auctions','debt','cash','contracts']){const x=raw.sections[k];assert(x.source&&x.licence&&/^\d{4}-\d{2}-\d{2}$/.test(x.asOf),k+' has source, licence, date')}
const html=read('fiscal.html');assert(/Content-Security-Policy/.test(html)&&!/style=|<style|onclick=/.test(html.replace(/<link[^>]*>|<meta[^>]*>/g,'')),'CSP-clean page');
assert(!/innerHTML/.test(read('fiscal.js')),'no innerHTML');
for(const id of ['fi-auc','fi-buy','fi-debt','fi-cash','fi-months','fi-bars','fi-rows','fi-facts','fi-lines','fi-heroes','fi-foot','fi-tip','fi-find','fi-by'])assert(html.includes('id="'+id+'"'),'element '+id);
if(raw.sections.liquidity){const q=m.liq;assert(q&&q.soma&&q.rrp&&q.sofr,'liquidity has three series');assert(q.soma.v.every(x=>x>1&&x<15),'SOMA in trillions');assert(q.rrp.v.every(x=>x>=0&&x<4000),'RRP in billions');assert(q.sofr.v.every(x=>x>-1&&x<25),'SOFR in percent');for(const k of ['soma','rrp','sofr'])for(let i=1;i<q[k].t.length;i++)assert(q[k].t[i]>q[k].t[i-1],k+' dates ascending')}
for(const id of ['fi-soma','fi-rrp','fi-sofr'])assert(html.includes('id="'+id+'"'),id+' canvas');
assert(F.model({sections:{liquidity:{soma:{dates:['2026-01-01'],values:[1,2]}}}})===null,'broken liquidity is dropped');
// net liquidity = SOMA (trillions) - TGA - RRP (billions), one point per SOMA week, stale daily values skipped
{const D=864e5,s={t:[10*D,17*D,24*D,60*D],v:[6,6.1,6.2,6.3]},c={t:[9*D,16*D,24*D],v:[800,700,900]},r={t:[10*D,17*D,23*D],v:[100,50,20]};
 const n=F.netLiq(s,c,r);assert.deepStrictEqual(Array.from(n.t),[10*D,17*D,24*D],'the week with stale daily data is skipped');
 assert(Math.abs(n.v[0]-5.1)<1e-9&&Math.abs(n.v[1]-5.35)<1e-9&&Math.abs(n.v[2]-5.28)<1e-9);
 assert.strictEqual(F.netLiq(s,null,r),null);assert.strictEqual(F.netLiq({t:[10*D],v:[6]},c,r),null,'one point is not a series');
 assert(m.liq&&m.liq.net&&m.liq.net.t.length>50,'published data yields a net liquidity series');
 const last=m.liq.net.v[m.liq.net.v.length-1];assert(last>3&&last<9,'level is in trillions');}
// stale auctions: the page leads with series that are current
{const day=864e5,last=m.auc[m.auc.length-1].t;assert.strictEqual(F.aucStale(m,last+5*day),false,'5 days old is not stale');assert.strictEqual(F.aucStale(m,last+(F.STALE_DAYS+1)*day),true,'older than the limit is stale');assert.strictEqual(F.aucStale({},last),false,'no auctions is not stale');
 const fr=F.fresh(m);assert(fr.length>=2,'fresh series exist');for(const f of fr){assert(Number.isFinite(f.v)&&Number.isFinite(f.d),f.name+' has value and change');assert(html.includes('id="'+f.key+'"'),f.key+' canvas exists')}
 assert(html.includes('id="fi-archive-note"'),'archive note placeholder');assert(/fi-archive\{grid-template-areas:"note note" "debt cash" "liq liq" "auc one"/.test(require('fs').readFileSync(require('path').join(__dirname,'..','fiscal.css'),'utf8')),'archive order puts current data first')}
console.log('fiscal ok: '+m.auc.length+' auctions to '+raw.sections.auctions.asOf+', debt to '+raw.sections.debt.asOf+', '+c.recipients.length+' recipients');
