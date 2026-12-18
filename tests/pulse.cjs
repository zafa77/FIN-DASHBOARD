'use strict';
// Puls page: strict CSP, the ratio maths (own 28-day median), honest gaps, and the shape of the published file.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'pulse.html'),'utf8'),src=fs.readFileSync(path.join(root,'pulse.js'),'utf8');
assert.match(html,/default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'/,'strict CSP');
assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html),'no inline script');assert.ok(!/\sstyle="/.test(html),'no inline style');
assert.ok(!/fetch\(['"]https?:/.test(src),'page reads only its own data file');
const ctx={window:{fetch:()=>new Promise(()=>{}),addEventListener(){}},document:{readyState:'complete',getElementById:()=>null,addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(src,ctx);
const P=ctx.window.ZafaPulse;
assert.equal(P.median([3,1,2]),2);assert.equal(P.median([1,2,3,4]),2.5);assert.equal(P.median([]),null);
const flat=Array.from({length:40},()=>100);flat[39]=250;
let q=P.ratios(flat);assert.equal(q.r[39],2.5,'spike is 2.5x its own median');assert.equal(q.r[5],null,'no ratio without 14 prior days');assert.equal(q.r[20],1);
assert.ok(q.r7[39]>1&&q.r7[39]<1.3,'one spike barely moves the 7-day ratio');
const gaps=flat.slice();gaps[39]=null;q=P.ratios(gaps);assert.equal(q.r[39],null,'a missing day stays empty');
assert.equal(P.tone(1.5),'hot');assert.equal(P.tone(.5),'cold');assert.equal(P.tone(1),'');assert.equal(P.tone(null),'');
assert.match(P.colour(3),/^rgba\(241,193,90,1\.000\)$/);assert.match(P.colour(1/3),/^rgba\(95,155,225,1\.000\)$/);assert.match(P.colour(null),/255,255,255/);
assert.equal(P.day('2026-12-16'),'16 dec 2026');assert.equal(P.day(''),'—');
assert.equal(P.baseline([null,10,20,30]),20);assert.equal(P.baseline([]),null);assert.equal(P.model({}),null);assert.equal(P.model({sections:{attention:{topics:[],days:[]}}}),null);
const m=P.model({sections:{attention:{asOf:'2026-01-02',days:['2026-01-01','2026-01-02'],topics:[{id:'a',group:'G',label:'A',article:'A',views:[1,2]},{id:'bad',group:'G',label:'B',article:'B',views:[1]}]}}});
assert.equal(m.topics.length,1,'a topic with the wrong length is dropped');assert.equal(m.last,1);
const f=path.join(root,'data/pulse.json');
if(fs.existsSync(f)){
 const d=JSON.parse(fs.readFileSync(f,'utf8')),a=d.sections.attention,M=P.model(d);
 {const low=M.topics.filter(x=>x.low),big=M.topics.filter(x=>!x.low);assert(big.length>=10,'most topics pass the volume floor');for(const x of low)assert(x.base==null||x.base<P.FLOOR,'low topic is under the floor');for(const x of big)assert(x.base>=P.FLOOR,'ranked topic is over the floor');console.log('pulse floor: '+low.length+' thin topics out of '+M.topics.length)}
 assert.ok(M&&M.topics.length>=20,'published topics');assert.equal(a.days.length,180);
 for(const t of a.topics){assert.equal(t.views.length,a.days.length);assert.ok(t.views.every(v=>v===null||(Number.isInteger(v)&&v>=0)),'views are counts');assert.match(t.article,/^[^\s<>"]+$/)}
 const o=d.sections.official;
 if(o)for(const i of o.items){assert.match(i.link,/^https:\/\/www\.(federalreserve\.gov|ecb\.europa\.eu|sec\.gov|eia\.gov)\//,'link on the publisher site');assert.ok(i.title&&i.title.length<=220);assert.ok(!/[<>]/.test(i.title),'plain text title')}
 console.log('pulse ok: '+M.topics.length+' topics, '+(o?o.items.length:0)+' official items, as of '+a.asOf);
}else console.log('pulse ok (no data file)');
// Boot smoke on a stub DOM: the page script must run every panel and every handler on the published data without throwing.
(async()=>{
 const f2=path.join(root,'data/pulse.json');if(!fs.existsSync(f2))return;
 const noop=()=>{},ctx2d=new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:20}):(k in t?t[k]:noop),set:(t,k,v)=>{t[k]=v;return true}});
 const made=[];
 const mk=tag=>{const e={tagName:String(tag).toUpperCase(),style:{},children:[],listeners:{},attrs:{},hidden:false,textContent:'',className:'',value:'0',clientWidth:300,
  classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},parentNode:{clientWidth:900},
  append(...c){e.children.push(...c)},replaceChildren(...c){e.children=c},setAttribute(k,v){e.attrs[k]=v},getAttribute(k){return e.attrs[k]},
  addEventListener(t,fn){(e.listeners[t]=e.listeners[t]||[]).push(fn)},querySelector(){return mk('span')},
  getBoundingClientRect(){return {left:0,top:0,width:900,height:600}},getContext(){return ctx2d}};made.push(e);return e};
 const byId={},doc={readyState:'complete',hidden:false,getElementById:id=>byId[id]||(byId[id]=mk('div')),createElement:mk,createTextNode:t=>({text:t}),addEventListener:noop};
 const win={innerWidth:1400,innerHeight:800,devicePixelRatio:1,addEventListener:noop,setTimeout,clearTimeout,setInterval:()=>1,clearInterval:noop,
  fetch:async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(f2,'utf8'))})};
 const c2={window:win,document:doc,Math,JSON,Promise,String,Number,Object,Array,isFinite,encodeURIComponent,Error};
 vm.createContext(c2);vm.runInContext(src,c2);
 await new Promise(r=>setTimeout(r,60));
 assert.ok(byId['pu-heroes'].children.length===6,'six hero cards');
 assert.ok(byId['pu-bars'].children.length>=20,'ranking rows');
 assert.ok(byId['pu-news'].children.length>=5,'official items listed');
 assert.ok(byId['pu-groups'].children.length>=5,'group filters');
 const ev={clientX:400,clientY:120,target:{tagName:'CANVAS',value:'170'},key:'ArrowLeft'};
 for(const id of ['pu-heat','pu-scatter','pu-line','pu-range','pu-last','pu-play'])for(const [t,fns] of Object.entries(byId[id].listeners))for(const fn of fns)fn(ev);
 for(const e of made.slice())for(const fn of (e.listeners.click||[]).slice(0,1))fn(ev);
 console.log('pulse boot smoke ok: '+made.length+' nodes');
})().catch(e=>{console.error(e);process.exit(1)});
