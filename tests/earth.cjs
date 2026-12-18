'use strict';
// Earth terminal: orbit propagation, Sun position, honest data handling, strict CSP, no storage, published data shape.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'earth.js'),'utf8');
const html=fs.readFileSync(path.join(root,'earth.html'),'utf8');
function load(){
 const noop=()=>{};
 const doc={readyState:'loading',hidden:false,getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:noop,createElement:()=>({})};
 const win={document:doc,addEventListener:noop,matchMedia:()=>({matches:true}),location:{hash:'',pathname:'/earth.html',search:''},history:{replaceState:noop}};
 win.window=win;
 vm.runInNewContext(src,{window:win,document:doc,setTimeout,clearTimeout,Date,Math,JSON,Array,Object,String,Number,Float32Array,Uint16Array,Uint8Array,Set,Promise,isFinite,parseInt,encodeURIComponent,decodeURIComponent});
 return win.ZafaEarth;
}
const E=load();
assert.ok(E,'module exposes ZafaEarth');
const DEG=Math.PI/180;

// ISS-like orbit: altitude, speed and period in the right range
const ep=Date.UTC(2026,11,17,0,0,0);
const iss=E.elements(['ISS (ZARYA)',25544,'Stații',ep,51.63,113.39,0.0007,138.05,222.1,15.499,0.0001]);
assert.ok(iss,'valid elements accepted');
assert.ok(Math.abs(iss.period-92.9)<0.3,'ISS period ~92.9 min, got '+iss.period);
for(const t of [ep,ep+3600e3,ep+86400e3]){
 const s=E.satState(iss,t);
 assert.ok(s.alt>395&&s.alt<440,'ISS altitude 395-440 km, got '+s.alt);
 assert.ok(s.speed>7.6&&s.speed<7.72,'ISS speed ~7.66 km/s, got '+s.speed);
 assert.ok(Math.abs(s.lat)<=51.7,'latitude never exceeds inclination');
}
// RAAN regresses for a prograde orbit (J2), ~ -5 deg/day for ISS
assert.ok(iss.raanDot*86400/DEG<-4.5&&iss.raanDot*86400/DEG>-5.5,'J2 nodal regression ~ -5 deg/day');
// geostationary: ~35786 km, stays near the equator and near its longitude
const geo=E.elements(['GEO TEST',1,'Geostaționari',ep,0.02,80,0.0002,0,0,1.00273791,0]);
const g0=E.satState(geo,ep),g1=E.satState(geo,ep+6*3600e3);
assert.ok(Math.abs(g0.alt-35786)<30,'GEO altitude ~35786 km, got '+g0.alt);
assert.ok(Math.abs(g0.lat)<0.1&&Math.abs(((g1.lon-g0.lon+540)%360)-180)<0.5,'GEO keeps its longitude');
// invalid elements are rejected, never guessed
assert.equal(E.elements(['X',2,'Altele',ep,50,0,1.2,0,0,15,0]),null,'eccentricity >= 0.95 rejected');
assert.equal(E.elements(['X',3,'Altele',ep,50,0,0.001,0,0,0,0]),null,'zero mean motion rejected');
assert.equal(E.elements(null),null);
assert.equal(E.elements(['X',4,'Necunoscut',ep,50,0,0.001,0,0,15,0]).group,'Altele','unknown group mapped to Altele');

// Sun: solstices and equinox
const s1=E.subsolar(Date.UTC(2026,11,21,12,0,0));assert.ok(Math.abs(s1.lat+23.44)<0.1,'December solstice ~ -23.44');assert.ok(Math.abs(s1.lon)<2,'noon UTC sun near Greenwich');
const s2=E.subsolar(Date.UTC(2026,5,21,0,0,0));assert.ok(Math.abs(s2.lat-23.44)<0.1,'June solstice ~ +23.44');assert.ok(Math.abs(Math.abs(s2.lon)-180)<3,'midnight UTC sun near date line');
assert.ok(Math.abs(E.subsolar(Date.UTC(2026,2,20,12,0,0)).lat)<0.5,'March equinox near equator');
// GMST at J2000.0 = 280.46 deg
assert.ok(Math.abs(E.gmst(Date.UTC(2000,0,1,12,0,0))/DEG-280.46)<0.01,'GMST at J2000');

// pass prediction: overhead orbit gives a pass, observer elevation in range
const p=E.nextPass(iss,ep,E.OBS,10);
assert.ok(p&&p.maxEl>=10&&p.maxEl<=90&&(!p.los||p.los>p.aos),'ISS passes over Bucharest within 24 h');

// data ingestion: bad points dropped, chokepoints need known coordinates
E.ingest({sats:[['A',10,'Meteo',ep,98.7,10,0.001,0,0,14.2,0],['B',11,'Meteo',ep,98.7,10,2,0,0,14.2,0]]},
 {feeds:{ships:{points:[[20,60,1797500000,10,90],['x',60,1,0,0]]},aircraft:{points:[[26,44,1797500000,35000,90,'OTP']]}}},
 {feeds:{orbit:{points:[[10,10,50,'2026-12-17T01:00:00Z'],[10,10,50,'not a date']]},chokepoints:{items:[{name:'Suez Canal',value:60,change7d:-3,asOf:'2026-12-10'},{name:'Nowhere Strait',value:1,change7d:0}]}}});
assert.equal(E.data.sats.length,1,'invalid satellite dropped');
assert.equal(E.data.ships.length,1,'invalid ship dropped');
assert.equal(E.data.planes.length,1);
assert.equal(E.data.fires.length,1,'fire without valid time dropped');
assert.equal(E.data.choke.length,1,'chokepoint without coordinates not placed');

// page safety: strict CSP, no inline code, no storage, no external URLs
assert.match(html,/Content-Security-Policy[^>]*default-src 'self'; script-src 'self'; style-src 'self'/,'strict CSP');
assert.ok(!/<script>(?!\s*<\/script>)|<script(?![^>]*src=)[^>]*>[^<]/.test(html),'no inline scripts');
assert.ok(!/\sstyle="/.test(html)&&!/\son[a-z]+="/.test(html),'no inline styles or handlers');
assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB/.test(src),'no storage');
const urls=(src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/<a href="https:\/\/earthquake\.usgs\.gov\/earthquakes\/eventpage\//g,'').match(/https?:\/\/[^'"\s/]+/g)||[]);
assert.ok(/<a href="https:\/\/earthquake\.usgs\.gov\/earthquakes\/eventpage\/'\+encodeURIComponent/.test(src),'USGS appears only as a link the user can open');
assert.deepEqual([...new Set(urls)].sort(),['https://gibs.earthdata.nasa.gov','https://tiles.maps.eox.at'],'only NASA GIBS and EOX Sentinel-2 imagery are requested from outside');
assert.match(src,/LAYERS=s2cloudless'/,'city zoom uses the CC BY 4.0 2016 layer');
assert.match(src,/EOX[^']*CC BY 4\.0/,'Sentinel-2 credit shown');
assert.match(html,/img-src 'self' data: https:\/\/gibs\.earthdata\.nasa\.gov https:\/\/tiles\.maps\.eox\.at;/,'CSP allows only GIBS and EOX images');
assert.ok(!/connect-src[^;]*https?:/.test(html),'no external data connections');
for(const f of ['assets/earth/day.jpg','assets/earth/night.jpg'])assert.ok(fs.statSync(path.join(root,f)).size>100000,f+' present');

// published data shape
const d=JSON.parse(fs.readFileSync(path.join(root,'data/satellites.json'),'utf8'));
assert.ok(Array.isArray(d.fields)&&d.fields.length===11,'fields documented');
assert.ok(d.source&&d.updatedAt&&Array.isArray(d.sats)&&d.sats.length>=200,'enough satellites published');
const parsed=d.sats.map(E.elements).filter(Boolean);
assert.ok(parsed.length/d.sats.length>0.98,'published elements parse');
const bad=parsed.filter(s=>{const a=E.satState(s,s.ep).alt;return !(s.perigee>100&&a>=s.perigee-5&&a<=s.apogee+5&&s.apogee<500000)});
assert.equal(bad.length,0,'all published satellites at a plausible altitude');
// Fire grid (written by scripts/update_intelligence.py): every detection counted once, cells well formed.
if(fs.existsSync(path.join(root,'data/fires.json'))){
 const fg=JSON.parse(fs.readFileSync(path.join(root,'data/fires.json'),'utf8'));
 assert.ok(Array.isArray(fg.cells)&&fg.cells.length>0,'fire grid has cells');
 assert.equal(fg.cells.reduce((s,c)=>s+c[2],0),fg.detections,'fire grid counts every detection exactly once');
 fg.cells.forEach(c=>{assert.ok(c[0]>=-180&&c[0]<=180&&c[1]>=-90&&c[1]<=90&&c[2]>0&&c[3]>=c[4]&&!isNaN(Date.parse(c[5])),'fire cell well formed')});
}
if(fs.existsSync(path.join(root,'data/quakes.json'))){
 const q=JSON.parse(fs.readFileSync(path.join(root,'data/quakes.json'),'utf8'));
 assert.ok(q.source&&q.licence&&q.asOf,'quake file names source, licence and date');
 assert.equal(q.events.length,q.count,'quake count matches events');
 q.events.forEach(e=>{assert.ok(e[0]>=-180&&e[0]<=180&&e[1]>=-90&&e[1]<=90&&e[3]>=2&&e[3]<10&&!isNaN(Date.parse(e[4])),'quake event well formed')});
}
const ejs=fs.readFileSync(path.join(root,'earth.js'),'utf8');
assert.ok(/getJSON\('\.\/data\/quakes\.json'\)/.test(ejs),'earth loads the local quake file, never USGS directly');
{const c=JSON.parse(fs.readFileSync(path.join(root,'data/satellites_core.json'),'utf8'));assert.ok(c.partial===true&&c.total===d.sats.length,'core file points at the full set');assert.ok(c.sats.length>=200&&c.sats.length<d.sats.length&&c.sats.every(s=>s[2]!=='Starlink'&&s[2]!=='OneWeb'),'core file leaves out the large constellations');assert.ok(c.sats.some(s=>s[1]===25544),'ISS is in the core file');const js=fs.readFileSync(path.join(root,'earth.js'),'utf8');assert.ok(/satellites_core\.json/.test(js)&&/function upgradeSats/.test(js),'page loads the core file first');}
console.log('earth ok: '+d.sats.length+' satellites from '+d.source+', updated '+d.updatedAt);
