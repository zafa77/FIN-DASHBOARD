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
  assert.equal(options.redirect,'manual');
  if(url.endsWith('/session')&&options.method==='DELETE')return new Response(null,{status:204});
  if(url.endsWith('/session')){logins++;return new Response('{}',{headers:{CST:'mock','X-SECURITY-TOKEN':'mock'}})}
  if(url.includes('/markets?'))return Response.json({markets:[{epic:'NQ-FUTURE',instrumentName:'Nasdaq 100 Future',instrumentType:'INDICES',expiry:'DEC'},{epic:'US100',instrumentName:'US Tech 100',instrumentType:'INDICES',expiry:'-'}]});
  if(url.includes('/prices/'))return Response.json({prices:rows.map(r=>({snapshotTimeUTC:new Date(r[0]).toISOString().slice(0,-1),openPrice:{bid:r[1]-1,ask:r[1]+1},highPrice:{bid:r[2]-1,ask:r[2]+1},lowPrice:{bid:r[3]-1,ask:r[3]+1},closePrice:{bid:r[4]-1,ask:r[4]+1}}))});
  if(url.includes('/markets/'))return Response.json({instrument:{name:'US 100 Cash',type:'INDICES'},snapshot:{marketStatus:'TRADEABLE'}});
  throw Error('Unexpected request');
 };
 try{
 const response=await worker.fetch(new Request('https://example.test/snapshot',{headers:{Authorization:'Bearer mock-secret'}}),env);
 assert.equal(response.status,200);
 const snapshot=await response.json();assert.equal(snapshot.instrument,'CAPITALCOM:NAS100');assert.equal(snapshot.bars.length,15);assert.equal(snapshot.epic,'US100');assert.equal(snapshot.status,'Connected');assert.equal(logins,1);
 assert.equal((await worker.fetch(new Request('https://example.test/'),env)).status,200);
 const other=(await import('../cfd-gateway/worker.mjs?redirect-test')).default;
 global.fetch=async()=>new Response(null,{status:302,headers:{Location:'https://example.invalid/'}});
 const redirected=await other.fetch(new Request('https://example.test/snapshot',{headers:{Authorization:'Bearer mock-secret'}}),env);
 assert.equal(redirected.status,502);assert.equal((await redirected.json()).diagnostic,'Unexpected redirect');
 }finally{global.fetch=old}
 console.log('CFD browser and gateway mock tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});

;(async()=>{
 const html='<meta name="zafa-private-mode" content="local"><div id="cfd-feed-status"></div><article id="zq-private-chart" hidden><select id="zq-private-range"><option value="36">3h</option></select><p id="zq-private-meta"></p><div id="zq-private-plot"></div><p id="zq-private-hover"></p></article><div id="zq-tv-chart"></div>';
 const d=new JSDOM(html,{url:'http://127.0.0.1:8765/#quant-monitor',runScripts:'outside-only'});
 const w=d.window;w.setInterval=()=>0;
 const t=Math.floor(Date.now()/300000)*300000-15*300000;
 const bars=Array.from({length:15},(_,i)=>[t+i*300000,20000+i,20004+i,19998+i,20002+i]);
 let calls=0;
 w.fetch=async (url,opts)=>{assert.equal(url,'/private/cfd');assert.equal(opts.headers['X-Zafa-Local'],'1');calls++;return {ok:true,json:async()=>({instrument:'CAPITALCOM:NAS100',bars,marketStatus:'TRADEABLE'})}};
 w.eval(fs.readFileSync('cfd-feed.js','utf8'));
 w.eval(fs.readFileSync('private-cfd-chart.js','utf8'));
 for(let i=0;i<30&&!w.ZafaCFD.status().connected;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(w.ZafaCFD.status().localMode,true);
 assert.equal(w.ZafaCFD.status().connected,true);
 assert.equal(calls,1);
 assert.equal(w.document.getElementById('zq-tv-chart').hidden,true);
 assert.equal(w.document.querySelectorAll('#zq-private-plot svg rect').length,15);
 const svg=w.document.querySelector('#zq-private-plot svg');svg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft'}));
 assert.ok(w.document.getElementById('zq-private-hover').textContent.includes('OHLC')===false);
 d.window.close();
 const p=new JSDOM('<div id="cfd-feed-status"></div>',{url:'https://zafa77.github.io/FIN-DASHBOARD/',runScripts:'outside-only'});
 p.window.setInterval=()=>0;p.window.fetch=async url=>{assert.ok(url.includes('cfd_connection.json'));return {ok:true,json:async()=>({version:1,delivery:'private_only',connected:true,checkedAt:new Date().toISOString()})}};
 p.window.eval(fs.readFileSync('cfd-feed.js','utf8'));
 for(let i=0;i<30&&!p.window.ZafaCFD.status().health;i++)await new Promise(r=>setTimeout(r,5));
 assert.ok(p.window.ZafaCFD.status().health.connected);
 assert.equal(p.window.ZafaCFD.chartData(),null);
 assert.equal(p.window.ZafaCFD.get().quant,null);
 p.window.close();console.log('Public/private CFD separation and native chart tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});

;(async()=>{
 const html=fs.readFileSync('private.html','utf8');
 const d=new JSDOM(html,{url:'https://zafa77.github.io/FIN-DASHBOARD/private.html#quant-monitor',runScripts:'outside-only'});
 const w=d.window,doc=w.document;w.setInterval=()=>0;
 const t=Math.floor(Date.now()/300000)*300000-15*300000;
 const bars=Array.from({length:15},(_,i)=>[t+i*300000,20000+i,20004+i,19998+i,20002+i]);
 let calls=0,reject=false,hold=null;
 w.fetch=async (url,opts)=>{
  calls++;assert.equal(url,'https://zafa-cfd-gateway.andreizamfirescu2502.workers.dev/snapshot');
  assert.equal(opts.headers.Authorization,'Bearer mock-private-token');
  assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
  if(hold)await hold;
  return reject?{ok:false,status:401,json:async()=>({error:'Unauthorized'})}:{ok:true,json:async()=>({instrument:'CAPITALCOM:NAS100',bars,marketStatus:'TRADEABLE'})};
 };
 assert.equal(doc.querySelectorAll('script[src^="https:"]').length,0);
 assert.equal(doc.querySelectorAll('iframe').length,0);
 assert.ok(doc.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes("form-action 'none'"));
 w.eval(fs.readFileSync('cfd-feed.js','utf8'));w.eval(fs.readFileSync('private-cfd-chart.js','utf8'));
 const feed=w.ZafaCFD,submit=()=>{doc.getElementById('cfd-gateway-token').value='mock-private-token';doc.getElementById('cfd-auth').dispatchEvent(new w.Event('submit',{cancelable:true}))};
 assert.equal(feed.status().remoteMode,true);assert.equal(calls,0);
 submit();for(let i=0;i<30&&!feed.status().connected;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(feed.status().connected,true);assert.equal(calls,1);assert.equal(feed.chartData().bars.length,15);
 assert.equal(doc.getElementById('cfd-gateway-token').value,'');
 assert.equal(w.localStorage.length,0);assert.equal(w.sessionStorage.length,0);
 assert.equal(doc.querySelectorAll('#zq-private-plot svg rect').length,15);
 await feed.refresh();assert.equal(calls,1);
 reject=true;await feed.refresh(true);
 assert.equal(feed.status().connected,false);assert.equal(feed.status().configured,false);assert.equal(feed.chartData(),null);
 reject=false;let release;hold=new Promise(r=>{release=r});submit();
 doc.getElementById('cfd-disconnect').click();release();
 for(let i=0;i<30&&feed.status().busy;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(feed.status().connected,false);assert.equal(feed.chartData(),null);assert.equal(feed.get().quant,null);
 d.window.close();console.log('Cloudflare online authentication, rate limiting, disconnect, token isolation and native chart tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});

;(async()=>{
 const html=fs.readFileSync('private.html','utf8'),code=fs.readFileSync('cfd-feed.js','utf8'),key='zafa.private.cfd.access.v1';
 const t=Math.floor(Date.now()/300000)*300000-600000;
 const bars=[[t,100,103,99,102],[t+300000,102,105,101,104]];
 let calls=0;
 function page(saved=null,invalid=false){
  const d=new JSDOM(html,{url:'https://zafa77.github.io/FIN-DASHBOARD/private.html',runScripts:'outside-only'});
  const w=d.window;w.setInterval=()=>0;if(saved)w.localStorage.setItem(key,saved);
  w.fetch=async (url,opts)=>{calls++;assert.equal(opts.headers.Authorization,'Bearer mock-remember-token');return invalid?{ok:false,status:401,json:async()=>({error:'Unauthorized'})}:{ok:true,json:async()=>({instrument:'CAPITALCOM:NAS100',bars,marketStatus:'TRADEABLE'})}};
  w.eval(code);return d;
 }
 const wait=async d=>{for(let i=0;i<60&&d.window.ZafaCFD.status().busy;i++)await new Promise(r=>setTimeout(r,5))};
 const a=page(),w=a.window,doc=w.document;assert.equal(calls,0);
 doc.getElementById('cfd-remember').checked=true;doc.getElementById('cfd-gateway-token').value='mock-remember-token';
 doc.getElementById('cfd-auth').dispatchEvent(new w.Event('submit',{cancelable:true}));await wait(a);
 assert.equal(w.ZafaCFD.status().connected,true);const saved=w.localStorage.getItem(key);assert.equal(JSON.parse(saved).token,'mock-remember-token');assert.equal(w.ZafaCFD.status().remembered,true);
 w.dispatchEvent(new w.Event('pagehide'));assert.equal(w.localStorage.getItem(key),saved);assert.equal(w.ZafaCFD.status().connected,false);a.window.close();
 const b=page(saved);await wait(b);assert.equal(b.window.ZafaCFD.status().connected,true);assert.equal(b.window.ZafaCFD.status().remembered,true);assert.equal(calls,2);
 b.window.document.getElementById('cfd-disconnect').click();assert.equal(b.window.localStorage.getItem(key),null);assert.equal(b.window.ZafaCFD.status().connected,false);b.window.close();
 const expired=page(JSON.stringify({token:'mock-remember-token',expires:Date.now()-1}));assert.equal(expired.window.localStorage.getItem(key),null);assert.equal(calls,2);expired.window.close();
 const rejected=page(saved,true);await wait(rejected);assert.equal(rejected.window.localStorage.getItem(key),null);assert.equal(rejected.window.ZafaCFD.status().connected,false);assert.equal(calls,3);rejected.window.close();
 console.log('Remembered CFD access, reload, logout, expiry and rejected-token tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
