'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="cfd-feed-status"></div><input id="cfd-gateway-url"><input id="cfd-gateway-token"><button id="cfd-connect"></button><button id="cfd-disconnect"></button>',{url:'https://zafa77.github.io/FIN-DASHBOARD/',runScripts:'outside-only'});
dom.window.setInterval=()=>0;
dom.window.eval(fs.readFileSync('cfd-feed.js','utf8'));
const c=dom.window.ZafaCFD;
assert.ok(c);
const start=Date.parse('2026-11-25T14:30:00Z');
const rows=Array.from({length:15},(_,i)=>[start+i*300000,20000+i*8,20012+i*8,19998+i*8,20010+i*8]);
const now=start+15*300000+30000;
const s=c.session(rows,'rth',now);
assert.equal(s.path.length,16);
assert.ok(s.path.at(-1)[1]>0);
const momentum=c.momentum(rows,now);
assert.equal(momentum.instrument,'CAPITALCOM:NAS100');
assert.equal(momentum.regime,'trend directional');
assert.equal(c.momentum(rows,now+10*60000),null);
const g=rows.filter((_,i)=>i!==5);
assert.equal(c.session(g,'rth',now).path.length,6);
assert.equal(c.momentum(g,now),null);
assert.throws(()=>c.validate({instrument:'NQ=F',bars:rows}));
assert.throws(()=>c.validate({instrument:'CAPITALCOM:NAS100',bars:[rows[0],rows[0]]}));
assert.ok(c.validate({instrument:'CAPITALCOM:NAS100',bars:rows}));
dom.window.close();
(async()=>{
 const worker=(await import('../cfd-gateway/worker.mjs')).default;
 const env={ACCESS_TOKEN:'mock-secret',CAP_API_KEY:'fake',CAP_IDENTIFIER:'fake',CAP_API_PASSWORD:'fake'};
 assert.equal((await worker.fetch(new Request('https://example.test/snapshot'),env)).status,401);
 let logins=0;
 const old=global.fetch;
 global.fetch=async (url,options)=>{
  if(url.endsWith('/session')){logins++;return new Response('{}',{headers:{CST:'mock','X-SECURITY-TOKEN':'mock'}})}
  if(url.includes('/prices/'))return Response.json({prices:rows.map(r=>({snapshotTimeUTC:new Date(r[0]).toISOString().slice(0,-1),openPrice:{bid:r[1]-1,ask:r[1]+1},highPrice:{bid:r[2]-1,ask:r[2]+1},lowPrice:{bid:r[3]-1,ask:r[3]+1},closePrice:{bid:r[4]-1,ask:r[4]+1}}))});
  if(url.includes('/markets/'))return Response.json({instrument:{name:'US 100 Cash',type:'INDICES'},snapshot:{marketStatus:'TRADEABLE'}});
  throw Error('Unexpected request');
 };
 try{
 const response=await worker.fetch(new Request('https://example.test/snapshot',{headers:{Authorization:'Bearer mock-secret'}}),env);
 assert.equal(response.status,200);
 const snapshot=await response.json();assert.equal(snapshot.instrument,'CAPITALCOM:NAS100');assert.equal(snapshot.bars.length,15);assert.equal(logins,1);
 }finally{global.fetch=old}
 console.log('CFD browser and gateway mock tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
