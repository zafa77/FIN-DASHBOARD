'use strict';
// Home page boot: shared data downloads and lazy TradingView widgets.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'zafa-boot.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(!/<script[^>]*\ssrc="https:\/\/s3\.tradingview\.com/.test(html),'no TradingView script starts on page load');
assert.equal((html.match(/<script type="application\/json" data-tv-src="https:\/\/s3\.tradingview\.com\/external-embedding\/[a-z-]+\.js">/g)||[]).length,16,'16 widgets wait for the viewport');
assert.ok(html.indexOf('zafa-boot.js')<html.indexOf('cfd-feed.js'),'boot loads before the panels');
(async()=>{
 let calls=[];
 const mk=()=>({ok:true,clone(){return {ok:true,json:async()=>({a:1})}}});
 const W={location:{href:'https://zafa77.github.io/FIN-DASHBOARD/index.html',origin:'https://zafa77.github.io'},fetch:(u,i)=>{calls.push([u,i]);return Promise.resolve(mk())},URL,DOMException,Promise};
 const D={readyState:'complete',querySelectorAll:()=>[],addEventListener(){}};
 const ctx={window:W,document:D,URL,Date,Map,Promise,DOMException};vm.createContext(ctx);vm.runInContext(src,ctx);
 const B=W.ZafaBoot;
 assert.equal(B.key('./data/intelligence.json?v=123'),'https://zafa77.github.io/FIN-DASHBOARD/data/intelligence.json');
 assert.equal(B.key('./private/cfd'),null);assert.equal(B.key('https://fapi.binance.com/x.json'),null);
 assert.ok(B.key('https://cdn.jsdelivr.net/gh/a/b.geojson'));
 const a=await W.fetch('./data/x.json?v=1'),b=await W.fetch('./data/x.json?v=2',{cache:'no-store'});
 assert.equal(calls.length,1,'two panels, one download');assert.notEqual(a,b,'each caller gets its own response');
 await W.fetch('./data/y.json',{headers:{A:'b'}});await W.fetch('./data/y.json',{headers:{A:'b'}});
 assert.equal(calls.length,3,'requests with headers are never shared');
 await W.fetch('./data/x.json',{method:'POST'});assert.equal(calls.length,4,'only GET is shared');
 const ac=new AbortController();ac.abort();
 await assert.rejects(W.fetch('./data/x.json',{signal:ac.signal}),'an aborted caller is rejected');
 const c=await W.fetch('./data/x.json');assert.ok(c.ok,'other callers are not affected by that abort');
 // a failed download is not kept
 calls=[];W2fail:{
  const W2={location:W.location,fetch:()=>{calls.push(1);return Promise.reject(new Error('net'))}};
  const c2={window:W2,document:D,URL,Date,Map,Promise,DOMException};vm.createContext(c2);vm.runInContext(src,c2);
  await assert.rejects(W2.fetch('./data/z.json'));await new Promise(r=>setTimeout(r,5));await assert.rejects(W2.fetch('./data/z.json'));
  assert.equal(calls.length,2,'a failed download is retried by the next caller');
 }
 console.log('zafa boot ok');
})().catch(e=>{console.error(e);process.exit(1)});

// Old public addresses of Dragon Atlas / Earth map go to Earth 3D; the private terminal keeps them.
{
 const run=(hash,priv)=>{const out=[];const W3={location:{href:'https://zafa77.github.io/FIN-DASHBOARD/index.html',origin:'https://zafa77.github.io',hash,replace:u=>out.push(u)},fetch:()=>Promise.resolve({ok:true,clone(){return this}}),addEventListener(){}};
  const D3={readyState:'complete',querySelectorAll:()=>[],querySelector:s=>priv&&/zafa-private-mode/.test(s)?{}:null,addEventListener(){}};const c3={window:W3,document:D3,URL,Date,Map,Promise,DOMException};vm.createContext(c3);vm.runInContext(src,c3);return out};
 assert.deepEqual(run('#np-world',false),['./earth.html#burse']);assert.deepEqual(run('#np-earth-map',false),['./earth.html']);
 assert.deepEqual(run('#cftc',false),['./positioning.html']);assert.deepEqual(run('#cftc',true),[]);assert.deepEqual(run('#overview',false),[]);assert.deepEqual(run('#np-world',true),[],'private terminal keeps its own map');
 console.log('moved pages ok');
}
