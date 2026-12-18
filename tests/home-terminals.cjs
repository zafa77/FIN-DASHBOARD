'use strict';
// Home page terminal cards: figures come only from data/sources.json highlights; missing values leave the card without a figure.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'home-terminals.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(!/https?:\/\//.test(src.replace(/\/\*[\s\S]*?\*\//g,'').replace("'http://www.w3.org/2000/svg'",'')),'no external request');   // the SVG namespace is a name, not an address that is fetched
const ctx={window:{fetch:()=>new Promise(()=>{})},document:{readyState:'complete',querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(src,ctx);
const H=ctx.window.ZafaHomeTerminals;
assert.strictEqual(H.fmt(4.84,'pct2'),'4,84%');assert.strictEqual(H.fmt(-0.96,'signed1'),'-1,0%');
assert.equal(H.day('2026-12-14'),'14 dec 2026');assert.equal(H.day('2026-13-01'),'');assert.equal(H.day(null),'');
const L=H.lines({earth:{satellites:12775,quakes:437,maxMag:5.7,fires:45348},positioning:{markets:44,weeks:155,asOf:'2026-12-14'},rates:{us10y:4.84,us2y:4.67,eurron:5.3492,asOf:'2026-12-15'},crypto:{btc:46190.88,btc24h:6.1,fng:8,asOf:'2026-12-17T19:23:01+00:00'},sources:{count:32,fresh:28,dated:28}});
assert.match(L.earth[0],/12\.775 sateliți/);assert.match(L.earth[1],/437 cutremure/);assert.match(L.earth[1],/M5,7/);
assert.match(L.positioning[1],/14 dec 2026/);
assert.equal(L.rates[0],'SUA 10 ani 4,84%');assert.match(L.rates[1],/EUR\/RON 5,3492/);
assert.match(L.crypto[0],/^BTC 46\.191 \$$/);assert.match(L.crypto[1],/\+6,1% în 24 h/);
assert.equal(L.sources[1],'28 din 28 la zi');
const E=H.lines({rates:{us10y:null},crypto:{},earth:{quakes:3}});
assert.equal(E.rates,undefined,'no figure without a real value');assert.equal(E.crypto,undefined);assert.equal(E.earth,undefined);assert.equal(E.sources,undefined);
const N=H.lines({crypto:{btc:100,btc24h:-2.5}});assert.match(N.crypto[1],/^-2,5% în 24 h$/);
for(const k of ['earth','positioning','rates','crypto','sources'])assert.ok(html.includes('data-term="'+k+'"'),'home card '+k);
assert.ok(html.includes('./home-terminals.js'),'script wired');assert.ok(html.includes('href="./sources.html"'),'Surse linked from home');
const f=path.join(root,'data/sources.json');
if(fs.existsSync(f)){const d=JSON.parse(fs.readFileSync(f,'utf8'));assert.ok(d.highlights&&typeof d.highlights==='object','register carries highlights');const R=H.lines(d.highlights);assert.ok(R.sources,'sources card has a figure')}
console.log('home terminals ok');
{const d=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','sources.json'),'utf8')),E=d.highlights.extremes;
 assert.ok(Array.isArray(E),'register carries the extremes list (it may be empty)');
 E.forEach(e=>{assert.ok(e.label&&e.text&&/^\d{4}-\d{2}-\d{2}$/.test(e.asOf),'every extreme has a label, text and date');assert.ok(/^\.\/[a-z]+\.html(#[\w@-]+)?$/.test(e.href),'safe link: '+e.href)});
 const P=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','positioning.json'),'utf8')),syms=new Set(P.contracts.map(c=>c.sym));
 E.filter(e=>e.kind==='cftc').forEach(e=>{assert.ok(syms.has(e.href.split('#')[1]),'extreme points at a real market');assert.ok(/p(\d+)$/.test(e.text)&&(+RegExp.$1>=95||+RegExp.$1<=5),'only the top or bottom 5%')});
 const js=fs.readFileSync(path.join(__dirname,'..','home-terminals.js'),'utf8');assert.ok(/dy-extremes/.test(js)&&/id="dy-extremes"/.test(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));}
