'use strict';
// Earth agents: rule-based findings on real data, honest "nothing found", query routing, no storage or external calls.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const srcE=fs.readFileSync(path.join(root,'earth.js'),'utf8'),srcA=fs.readFileSync(path.join(root,'earth-agents.js'),'utf8');
const html=fs.readFileSync(path.join(root,'earth.html'),'utf8');
const noop=()=>{};
const doc={readyState:'loading',hidden:false,getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:noop,createElement:()=>({})};
const win={document:doc,addEventListener:noop,matchMedia:()=>({matches:true}),location:{hash:'',pathname:'/earth.html',search:''},history:{replaceState:noop}};
win.window=win;
const ctx=vm.createContext({window:win,document:doc,setTimeout,clearTimeout,setInterval,clearInterval,Date,Math,JSON,Array,Object,String,Number,Float32Array,Uint16Array,Uint8Array,Set,Promise,isFinite,parseInt,encodeURIComponent,decodeURIComponent,performance});
vm.runInContext(srcE,ctx);vm.runInContext(srcA,ctx);
const E=win.ZafaEarth,A=win.ZafaAgents;assert.ok(E&&A,'modules load');
assert.equal(A.AGENTS.length,6,'six agents');

// synthetic data
// 48 hourly points ending 2026-12-17T16:00Z; f(hoursBeforeEnd) gives the value, the newest hour is `lastV` (a partial report)
const EH=(f,lastV)=>Array.from({length:48},(_,i)=>{const back=47-i;return [new Date(Date.UTC(2026,11,17,16)-back*36e5).toISOString(),back===0?lastV:back<24?f(back):50000*(f(back)===30000?.6:1)]});
const ep=Date.UTC(2026,11,17,0,0,0);
const hist=Array.from({length:28},(_,i)=>['2026-11-'+String(10+i).padStart(2,'0'),100]);hist.push(['2026-12-13',40]);
const intel={feeds:{
 chokepoints:{items:[{name:'Strait of Hormuz',value:40,change7d:-35,asOf:'2026-12-13',tankers:10,containers:5,cargo:25,history:hist},{name:'Suez Canal',value:60,change7d:2,asOf:'2026-12-13',tankers:9,containers:20,cargo:31,history:hist.slice(0,-1).concat([['2026-12-13',100]])}]},
 orbit:{asOf:'2026-12-17T12:00:00Z',points:[[25,7,600,'2026-12-17T11:00:00Z'],[25.5,7.5,300,'2026-12-17T10:00:00Z'],[51,26,80,'2026-12-17T09:00:00Z'],[1,1,5,'bad']]},
 regional_energy:{items:[{id:'TEX',name:'Texas (ERCOT)',value:50000,change24h:-18,asOf:'2026-12-17T16:00:00Z',history:EH(d=>d<4?41000:50000,30000)},{id:'CAL',name:'California',value:9000,change24h:-70,asOf:'2026-12-17T16:00:00Z',history:EH(()=>30000,9000)},{id:'ZZZ',name:'Nowhere',value:1,change24h:50}]},
 weather:{asOf:'2026-12-17',items:[{name:'Flood Warning',count:22},{name:'Storm Warning',count:14}]},
 volcurve:{asOf:'2026-12-16',items:[{name:'VIX',value:26},{name:'VIX3M',value:24}]}}};
const mob={feeds:{aircraft:{asOf:'2026-12-17T16:53:00Z',points:[[26,44.5,1,5000,90,'Bucharest'],[26,44.6,1,35000,90,'Bucharest'],[0,51,1,30000,0,'London']]},ships:{points:[]}}};
const n=40,weeks=Array.from({length:n},(_,i)=>'w'+i);
const pos={weeks,asOf:'2026-12-14',groups:{tff:{spec:'Leveraged Funds'}},contracts:[{sym:'NQ',name:'Nasdaq-100',report:'tff',oi:Array(n).fill(1000),specLong:Array.from({length:n},(_,i)=>400+i*5),specShort:Array(n).fill(400)},{sym:'KC',name:'Cafea',report:'tff',oi:Array(n).fill(1000),specLong:Array(n).fill(400),specShort:Array(n).fill(400)},{sym:'BAD',name:'Bad',report:'tff',oi:[1],specLong:[1],specShort:[1]}]};
E.ingest({sats:[['ISS (ZARYA)',25544,'Stații',ep,51.63,113.39,0.0007,138.05,222.1,15.499,0.0001],['STARLINK-1',44713,'Starlink',ep,53,10,0.0001,0,0,15.06,0]]},mob,intel);

// maritime: far-from-normal drop detected, lowest in window, coordinates only from the known table
const mar=A.rules.maritime(intel);
assert.equal(mar.length,2);
const hz=mar.find(f=>f.place==='Strait of Hormuz');
assert.ok(hz.far,'Hormuz -35% flagged far from normal');assert.match(hz.text,/Cel mai scăzut nivel/);assert.match(hz.title,/−35,0%/);
assert.ok(hz.score>mar.find(f=>f.place==='Suez Canal').score,'bigger move ranks higher');
assert.deepEqual(JSON.parse(JSON.stringify(hz.target)),{type:'choke',key:'Strait of Hormuz'});

// thermal: clusters by area, invalid points dropped, gulf flares caveat
const th=A.rules.thermal(intel);
assert.equal(th.length,2,'two clusters');assert.match(th[0].text,/^2 detecții/);assert.match(th[0].title,/Africa Centrală/);
assert.match(th[1].text,/flăcări de gaz/,'gulf caveat');

// positioning: percentile and extreme flag, malformed contract skipped, ICE softs located in New York
const P=A.rules.positioning(pos);
assert.equal(P.length,2);const nq=P.find(f=>f.title.includes('NQ'));
assert.match(nq.title,/percentila 100/);assert.ok(nq.far);assert.equal(nq.place,'CME Chicago');
assert.equal(P.find(f=>f.title.includes('KC')).place,'ICE New York');

// macro: unknown region ignored, inverted VIX curve flagged
const M=A.rules.macro(intel);
assert.ok(M.some(f=>/Texas/.test(f.title)&&f.far));assert.ok(!M.some(f=>/California/.test(f.title)&&f.far),'a partly reported newest hour raises no alarm');{const q=A.settled({history:EH(()=>30000,9000)});assert.ok(q&&Math.abs(q.ch)<1e-9&&q.v===30000,'settled hour ignores the newest three');assert.equal(A.settled({history:[]}),null)}assert.ok(!M.some(f=>/Nowhere/.test(f.title)));
assert.ok(M.some(f=>/curbă inversată/.test(f.title)&&f.far));

// aerial and orbital
const AE=A.rules.aerial(mob);assert.equal(AE[0].place,'Bucharest');assert.match(AE[0].text,/1 sub 10\.000 ft/);
E.state.sim=ep;const O=A.rules.orbital(E);assert.ok(O.some(f=>/^ISS/.test(f.title)),'ISS finding');

// routing questions to agents
const L=A.all({E:E,intel:intel,mob:mob,pos:pos});
const q=s=>A.match(s,L,{E:E}).map(f=>f.agent);
assert.equal(q('Hormuz')[0],'mar');assert.equal(q('strâmtoarea hormuz')[0],'mar');
assert.equal(q('NQ')[0],'pos');assert.equal(q('nasdaq')[0],'pos');
assert.equal(q('incendii')[0],'ter');assert.equal(q('Texas')[0],'mac');assert.equal(q('vix')[0],'mac');
assert.equal(q('starlink-1')[0],'orb','satellite name search');
assert.equal(q('qwertyuiop').length,0,'nothing found is reported as nothing');
assert.ok(A.top(L).length>=5,'one top finding per agent');
assert.equal(A.region(44,26),'Europa');

// page safety
assert.ok(/<script src="\.\/earth-agents\.js\?v=\d+"><\/script>/.test(html),'agents script included');
assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB/.test(srcA),'no storage');
assert.ok(!/https?:\/\//.test(srcA.replace(/\/\*[\s\S]*?\*\//g,'')),'no external URLs in agents');
assert.ok(!/eval\(|new Function/.test(srcA),'no dynamic code');
console.log('earth agents ok: '+L.length+' findings from synthetic data');
