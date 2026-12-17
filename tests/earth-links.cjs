'use strict';
// Earth "Legături": topic map, each measurement against its own history, honest missing data, safe page code.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const srcL=fs.readFileSync(path.join(root,'earth-links.js'),'utf8'),html=fs.readFileSync(path.join(root,'earth.html'),'utf8');
const noop=()=>{};
const doc={readyState:'loading',addEventListener:noop,getElementById:()=>null,querySelectorAll:()=>[]};
const win={document:doc,addEventListener:noop,location:{href:''}};win.window=win;
vm.runInNewContext(srcL,{window:win,document:doc,Date,Math,JSON,Array,Object,String,Number,isFinite,performance});
const L=win.ZafaLinks;assert.ok(L,'module loads');

// z-score needs enough history
assert.equal(L.zOf(5,[1,2,3]),null,'short history gives no z');
assert.ok(Math.abs(L.zOf(10,[0,2,0,2,0,2,0,2,0,2,0,2]).z-(9/Math.sqrt(12/11)))<1e-9);

const flat=Array.from({length:28},(_,i)=>['2026-11-'+String(10+i).padStart(2,'0'),100+(i%2?4:-4)]);
const intel={feeds:{
 chokepoints:{items:[{name:'Strait of Hormuz',value:40,change7d:-35,asOf:'2026-12-13',history:flat.concat([['2026-12-13',40]])},{name:'Kerch Strait',value:0,change7d:50,asOf:'2026-12-13',history:Array.from({length:20},(_,i)=>['d'+i,i%3])}]},
 volcurve:{asOf:'2026-12-16',items:[{name:'VIX',value:26},{name:'VIX3M',value:24},{name:'OVX',value:38.9}]},
 energy:{asOf:'2026-12-17T16:00:00Z',history:Array.from({length:48},(_,i)=>['h'+i,i===47?600000:500000])},
 passengers:{history:Array.from({length:90},(_,i)=>['2026-09-'+i,2e6+(i%7)*1e4+i*137])},
 weather:{asOf:'x',items:[{name:'Winter Storm Warning',count:30},{name:'Flood Warning',count:5}]},
 orbit:{asOf:'x',points:[[51,27,100,'t'],[10,10,50,'t']]}}};
const n=40,pos={weeks:Array(n).fill('w'),asOf:'2026-12-14',contracts:[{sym:'CL',name:'Petrol WTI',group:'Energie',oi:Array(n).fill(1000),specLong:Array.from({length:n},(_,i)=>600-i*5),specShort:Array(n).fill(400)},{sym:'LE',name:'Vite vii',group:'Agricole',oi:Array(n).fill(1000),specLong:Array(n).fill(500),specShort:Array(n).fill(400)}]};
const ctx={intel:intel,pos:pos,choke:[{name:'Strait of Hormuz',lat:26.55,lon:56.4}]};

const hz=L.measure('choke:Strait of Hormuz',ctx);
assert.ok(hz.far,'Hormuz collapse is far from normal');assert.ok(hz.stat.v<-2);assert.equal(hz.lat,26.55);
const kr=L.measure('choke:Kerch Strait',ctx);assert.ok(!kr.far,'low traffic never flagged');assert.match(kr.sub,/trafic mic/);
const cl=L.measure('pos:CL',ctx);assert.equal(cl.stat.v,0);assert.ok(cl.far,'3-year low is far');assert.match(cl.link,/positioning\.html#CL/);
const vix=L.measure('vol:VIX',ctx);assert.ok(vix.far,'inverted VIX curve flagged');assert.ok(!L.measure('vol:OVX',ctx).far,'no history, no flag');
const us=L.measure('energy:US48',ctx);assert.ok(us.far,'+20% vs same hour flagged');
assert.ok(L.measure('alerts:winter',ctx).far);assert.match(L.measure('thermal:gulf',ctx).value,/^1 detecții/);
assert.ok(L.measure('tsa',ctx).stat,'TSA compared with same weekday');
assert.equal(L.measure('choke:Nowhere',ctx),null,'unknown measurement is not invented');
assert.equal(L.measure('pos:ZZZ',ctx),null);

// topics
const B=L.build(L.TOPICS.find(t=>t.id==='oil'),ctx);
assert.ok(B.rows.length>=5&&B.missing.length>0,'oil topic builds, missing items listed');
assert.equal(B.far,B.rows.filter(r=>r.far).length);
assert.equal(L.topicFor('choke:Strait of Hormuz',ctx).id,'oil');
assert.equal(L.topicFor('pos:LE',ctx).id,'agri','contract outside the map goes to its group topic');
assert.equal(L.topicFor('choke:Kerch Strait',ctx).id,'agri');
const B2=L.build(L.topicFor('pos:LE',ctx),ctx,'pos:LE');assert.equal(B2.rows[0].key,'pos:LE','subject included first');
const keys=new Set();L.TOPICS.forEach(t=>{assert.ok(t.keys.length>=4&&t.why&&isFinite(t.lat));t.keys.forEach(k=>keys.add(k))});

// every key used by the topics resolves against the published data
const realIntel=JSON.parse(fs.readFileSync(path.join(root,'data/intelligence.json'),'utf8')),realPos=JSON.parse(fs.readFileSync(path.join(root,'data/positioning.json'),'utf8'));
const realChoke=realIntel.feeds.chokepoints.items.map(i=>({name:i.name,lat:0,lon:0}));
const bad=[...keys].filter(k=>!L.measure(k,{intel:realIntel,pos:realPos,choke:realChoke}));
assert.deepEqual(bad,[],'all topic measurements exist in published data: '+bad.join(','));

// page safety
assert.ok(/<script src="\.\/earth-links\.js\?v=\d+"><\/script>/.test(html));
assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|eval\(|new Function/.test(srcL));
assert.ok(!/setAttribute\('style'|\.innerHTML=[^;]*style=/.test(srcL),'no inline style attributes (CSP)');
console.log('earth links ok: '+L.TOPICS.length+' topics, '+keys.size+' measurements resolve in published data');
