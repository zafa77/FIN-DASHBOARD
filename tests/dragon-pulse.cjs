'use strict';
// Dragon Pulse Evidence Matrix: deterministic rules, stale/missing handling and DOM rendering.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dp=require('../dragon-pulse.js');
const NOW=Date.parse('2026-12-03T18:00:00Z');
let BASE=NOW;const day=n=>new Date(BASE-n*86400000).toISOString().slice(0,10);
const fixture=()=>({
 vix:{observations:[30,29,28,27,26,25,14].map((c,i)=>({date:day(7-i),close:c}))},
 alt:{feeds:{volcurve:{asOf:day(1),items:[{name:'VIX',value:14},{name:'VIX3M',value:17}]}}},
 breadth:{asOf:day(1),covered:100,advances:70,above50Pct:65},
 sectors:{asOf:day(1),sectors:{XLK:{'1M':6},XLY:{'1M':4},XLI:{'1M':3},XLF:{'1M':3},XLP:{'1M':-1},XLU:{'1M':-2},XLV:{'1M':0},XLE:{'1M':1},XLB:{'1M':1},XLC:{'1M':2},XLRE:{'1M':0}}},
 weights:{weights:{XLK:35,XLY:10,XLI:8,XLF:13,XLP:5,XLU:2,XLV:10,XLE:4,XLB:2,XLC:9,XLRE:2}},
 cot:{markets:{NQ:{observations:Array.from({length:10},(_,i)=>({date:day(70-i*7),leveragedFunds:{netPctOI:-10+i},assetManagers:{netPctOI:20}})).concat([{date:day(5),leveragedFunds:{netPctOI:5},assetManagers:{netPctOI:20.5}}])}}},
 macro:{cpi:{asOf:'2026-10',yoy:2.5,deltaPp:-0.3},fed:{asOf:day(1),lower:3.5,upper:3.75,previousRange:{upper:4.0},lastPolicyChange:day(60)},dxy:{asOf:day(0),value:100,fiveDayPts:-1.5}},
 report:{generatedAt:new Date(BASE-3600000).toISOString(),supervisor:{summary:'Test',positive:['a'],negative:[]}}
});
// 1) Favourable fixture → risk-on with full coverage.
let r=dp.evaluate(fixture(),NOW);
const by=id=>r.items.find(i=>i.id===id);
assert.equal(r.items.length,12);
assert.equal(r.freshN,12,'all fixture observations are fresh');
assert.equal(by('vix-level').direction,'supportive');
assert.equal(by('vix-5d').direction,'supportive');
assert.ok(Math.abs(by('vix-5d').value-(100*(14/29-1)))<1e-9,'5-session change uses the close 5 sessions earlier');
assert.equal(by('vix-term').direction,'supportive');
assert.equal(by('breadth-adv').direction,'supportive');
assert.equal(by('tech-rel').direction,'supportive');
assert.equal(by('cyc-def').direction,'supportive');
assert.equal(by('cot-lev').direction,'supportive');
assert.equal(by('cot-am').direction,'neutral','0.5pp change is inside the ±2pp band');
assert.equal(by('cpi-trend').direction,'supportive');
assert.equal(by('fed-move').direction,'supportive');
assert.equal(by('dxy-5d').direction,'supportive');
assert.equal(r.regime,'risk-on');
assert.ok(r.crossCheck&&r.crossCheck.positive===1,'fresh agent report is shown as uncounted cross-check');
assert.ok(!('score' in r),'no composite 0-100 score is produced');
// 2) Adverse mirror → risk-off.
const bad=fixture();bad.vix.observations=[12,13,14,15,16,25].map((c,i)=>({date:day(6-i),close:c}));bad.alt.feeds.volcurve.items=[{name:'VIX',value:25},{name:'VIX3M',value:22}];
bad.breadth.advances=20;bad.breadth.above50Pct=30;bad.sectors.sectors.XLK['1M']=-6;bad.sectors.sectors.XLU['1M']=5;bad.sectors.sectors.XLP['1M']=5;
bad.macro.cpi.deltaPp=0.4;bad.macro.fed.previousRange.upper=3.5;bad.macro.dxy.fiveDayPts=2;
r=dp.evaluate(bad,NOW);assert.equal(r.regime,'risk-off');
// 3) Stale and missing data never count as evidence.
const stale=fixture();stale.vix.observations=stale.vix.observations.map(o=>({...o,date:'2026-10-01'}));delete stale.breadth;stale.macro.dxy.fiveDayPts=null;
r=dp.evaluate(stale,NOW);
assert.equal(r.items.find(i=>i.id==='vix-level').direction,'stale');
assert.equal(r.items.find(i=>i.id==='breadth-adv').direction,'missing');
assert.equal(r.items.find(i=>i.id==='dxy-5d').direction,'missing');
assert.ok(r.freshN<12);
// 4) Insufficient coverage gate.
r=dp.evaluate({},NOW);assert.equal(r.regime,'insufficient');assert.equal(r.freshN,0);assert.equal(r.crossCheck,null);
// 5) Stale agent report is not used.
const oldReport=fixture();oldReport.report.generatedAt='2026-11-01T00:00:00Z';assert.equal(dp.evaluate(oldReport,NOW).crossCheck,null);
// 6) Fed hike older than 12 months is neutral.
const oldHike=fixture();oldHike.macro.fed.previousRange.upper=3.5;oldHike.macro.fed.lastPolicyChange='2025-01-01';assert.equal(dp.evaluate(oldHike,NOW).items.find(i=>i.id==='fed-move').direction,'neutral');
// 7) CFTC release date is a Friday in New York.
assert.equal(dp.nextCftcRelease(Date.parse('2026-12-03T18:00:00Z')),'2026-12-04');
assert.equal(dp.nextCftcRelease(Date.parse('2026-12-04T21:00:00Z')),'2026-12-11','after 15:30 ET Friday → next week');
// 8) DOM: private dashboard renders, filters and pillar drill-down work, nothing persisted.
const dom=new JSDOM(fs.readFileSync('private.html','utf8'),{url:'https://zafa77.github.io/FIN-DASHBOARD/private.html#overview',runScripts:'outside-only'});
BASE=Date.now();const w=dom.window,d=w.document;w.eval(fs.readFileSync('dragon-pulse.js','utf8'));
const board=d.getElementById('dp-board');assert.ok(board,'board injected');
assert.ok(board.nextElementSibling.classList.contains('zt-overview-lower'),'board sits above the agent brief');
w.dispatchEvent(new w.CustomEvent('zafa-terminal-data',{detail:fixture()}));
assert.equal(d.querySelectorAll('.dp-row').length,12);
assert.equal(d.querySelectorAll('.dp-pillar').length,6);
assert.equal(d.querySelectorAll('.dp-seg').length,12);
assert.equal(d.querySelectorAll('.dp-legend-item').length,6);d.querySelector('.dp-legend-item[data-pillar="vol"]').click();assert.equal(d.querySelectorAll('.dp-row').length,3);assert.equal(d.querySelector('.dp-legend-item[data-pillar="vol"]').getAttribute('aria-pressed'),'true');d.querySelector('.dp-filter[data-filter="all"]').click();assert.equal(d.querySelectorAll('.dp-row').length,12);
assert.ok(d.querySelector('.dp-coverage').textContent.includes('/12'));
d.querySelector('.dp-filter[data-filter="adverse"]').click();
assert.ok([...d.querySelectorAll('.dp-row')].every(x=>x.dataset.dir==='adverse')||d.querySelector('.dp-empty'));
d.querySelector('.dp-pillar[data-pillar="positioning"]').dispatchEvent(new w.Event('click'));
assert.equal(d.querySelectorAll('.dp-row').length,2);
assert.ok(board.hasAttribute('data-has-pillar'));
assert.equal(d.querySelector('.dp-pillar[data-pillar="positioning"]').getAttribute('aria-pressed'),'true');
assert.ok([...d.querySelectorAll('.dp-drill')].every(a=>a.getAttribute('href')==='#cftc'));
// XSS: source strings are rendered as text.
const evil=fixture();evil.report.supervisor.summary='<img src=x onerror=alert(1)>';w.dispatchEvent(new w.CustomEvent('zafa-terminal-data',{detail:evil}));
assert.equal(d.querySelector('.dp-cross img'),null);
assert.equal(w.localStorage.length,0);assert.equal(w.sessionStorage.length,0);
w.close();
console.log('Dragon Pulse: rules, risk-on/off, stale/missing gating, CFTC calendar, DOM filters, drill-down and XSS passed');
// three-year history, when present, replaces the 26-report one for the percentile
{const f=fixture();f.pos3={leveragedFunds:Array.from({length:155},(_,i)=>i/10-8),assetManagers:Array.from({length:155},(_,i)=>i/10)};const r3=dp.evaluate(f,NOW),it=r3.items.find(i=>i.id==='cot-lev');assert.equal(it.extra.n,155,'uses 155 weekly reports');assert.ok(/3 ani/.test(it.source))}
console.log('dragon pulse 3y percentile ok');
