'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://zafa77.github.io/FIN-DASHBOARD/',runScripts:'outside-only'});
const w=dom.window,d=w.document;w.setInterval=()=>0;w.scrollTo=()=>{};w.requestAnimationFrame=cb=>{cb();return 0};
const now=new Date().toISOString();
const fixtures={
 'intelligence.json':{checkedAt:now,configured:{orbit:true,energy:true},feeds:{orbit:{asOf:now,value:200,frpMW:120},energy:{asOf:now,value:410000,history:[[now,400000],[now,410000]]},maritime:{asOf:now,value:200,tankerCalls:50,reportedPorts:1200},official:{asOf:now,value:0,latestPublication:now}},errors:{news:'HTTP 429'}},
 'agent_report.json':{generatedAt:now,mode:'hybrid',model:'openai/gpt-oss-20b',agents:[{id:'risk',name:'Risk Agent',status:'ready',mode:'llm_selected'},{id:'news',name:'News Agent',status:'unavailable',mode:'rules'}],supervisor:{summary:'Context mixt',ready:1,total:2,positive:['Risk Agent: test'],negative:[]},correlations:[{a:'VIX',b:'Nasdaq-100 cash index',r:-.8,n:50,start:'2026-09-01',end:'2026-11-30',sources:['Cboe','NDX']}]},
 'macro_indicators.json':{updatedAt:now,us02y:{asOf:now,yieldPct:4.2,history:[{yieldPct:4.1},{yieldPct:4.2}]},warnings:{us02y:'timeout'}},
 'vix_30d.json':{asOf:now,observations:[{date:now,close:20},{date:now,close:21.5}]},
 'ndx_breadth.json':{asOf:now,advances:49,covered:100},
 'cot_tff.json':{asOf:now}
};
w.fetch=async input=>{const name=new URL(String(input),w.location.href).pathname.split('/').pop();return {ok:!!fixtures[name],json:async()=>structuredClone(fixtures[name])}};
w.ZafaCFD={status:()=>({configured:false,connected:false}),get:()=>({quant:null})};
w.eval(fs.readFileSync('terminal.js','utf8'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 for(let i=0;i<50&&!d.querySelector('#zt-health .zt-health-row');i++)await delay(5);
 // Fresh visit: Dragon Dynasty home is the single entry, workspaces hidden.
 assert.equal(d.getElementById('dy-home').hidden,false);
 assert.equal(d.querySelector('.wrap').hidden,true);
 assert.equal(d.body.dataset.ztWorkspace,'home');
 assert.equal(d.querySelector('[data-zt-page="home"]').getAttribute('aria-current'),'page');
 assert.equal(d.querySelectorAll('.dy-shell-top [data-zt-page]').length,10,'every tab reachable from the top navigation');
 assert.equal(d.querySelector('.zt-sidebar'),null,'old sidebar removed');
 w.location.hash='#dy-jade';w.dispatchEvent(new w.Event('hashchange'));
 assert.equal(d.getElementById('dy-home').hidden,false,'landing anchors stay on home');
 w.location.hash='#overview';w.dispatchEvent(new w.Event('hashchange'));
 assert.equal(d.getElementById('dy-home').hidden,true);
 assert.equal(d.querySelector('.wrap').hidden,false);
 assert.equal(d.getElementById('overview').hidden,false);
 assert.equal(d.getElementById('quant-monitor').hidden,true);
 assert.equal(d.querySelector('#zt-ai strong').textContent,'1 / 2');
 assert.equal(d.querySelector('#zt-breadth strong').textContent,'49%');
 assert.equal(d.querySelector('#zt-yield').dataset.state,'warn');
 assert.equal(d.querySelector('#zt-context').textContent,'Context mixt');
 assert.ok(d.getElementById('zt-health').textContent.includes('Status neconfirmat'));
 assert.equal(d.getElementById('zt-cfd-access').getAttribute('href'),'./private.html#quant-monitor');
 assert.ok(d.getElementById('zt-cfd-overview').textContent.includes('terminalul privat'));
 const last=Math.floor(Date.now()/300000)*300000-300000;
 const bars=Array.from({length:7},(_,i)=>[last-(6-i)*300000,20000+i,20005+i,19998+i,20003+i]);
 w.ZafaCFD={status:()=>({privateMode:true,configured:true,connected:true}),chartData:()=>({bars,marketStatus:'TRADEABLE'}),get:()=>({quant:{providerAsOf:new Date(last+300000).toISOString(),marketStatus:'TRADEABLE',sessions:{rth:{dataAsOf:new Date(last+300000).toISOString(),path:[[0,0,0],[5,.1,.4]]}}},momentum:{regime:'trend directional',efficiency:.72}})};
 w.dispatchEvent(new w.Event('zafa-cfd-update'));
 assert.equal(d.getElementById('zt-cfd-access').getAttribute('href'),'#cfd-private-setup');
 const cells=d.querySelectorAll('#zt-cfd-overview .zt-cfd-cell');
 assert.equal(cells[0].querySelector('strong').dataset.state,'ok');
 assert.notEqual(cells[1].querySelector('strong').textContent,'—');
 assert.equal(cells[3].querySelector('strong').textContent,'Trend');
 // No stale momentum or range may appear as current.
 bars.forEach(b=>b[0]-=600000);
 w.dispatchEvent(new w.Event('zafa-cfd-update'));
 assert.equal(cells[0].querySelector('strong').dataset.state,'warn');
 assert.equal(cells[1].querySelector('strong').textContent,'—');
 assert.equal(cells[2].querySelector('strong').textContent,'—');
 assert.equal(cells[3].querySelector('strong').textContent,'—');
 w.ZafaCFD={status:()=>({privateMode:true,configured:false,connected:false}),get:()=>({quant:null})};
 w.dispatchEvent(new w.Event('zafa-cfd-update'));
 assert.equal(cells[0].querySelector('strong').textContent,'—');
 assert.equal(d.querySelectorAll('#zt-alt-intelligence .zt-alt-card').length,9);
 assert.equal(d.querySelectorAll('#zt-correlation-matrix td').length,4);
 assert.ok(d.querySelector('#zt-correlation-matrix').textContent.includes('\u22120,80'),'correlation uses a comma and a real minus');
 w.location.hash='#zafa-agents';w.dispatchEvent(new w.Event('hashchange'));
 assert.equal(d.getElementById('zafa-intelligence').hidden,false);
 assert.equal(d.getElementById('overview').hidden,true);
 assert.equal(d.querySelector('[data-zt-page="zafa-intelligence"]').getAttribute('aria-current'),'page');
 w.location.hash='#np-earth-map';w.dispatchEvent(new w.Event('hashchange'));assert.equal(d.body.dataset.ztWorkspace,'earth');assert.equal(d.getElementById('zafa-intelligence').hidden,false);assert.equal(d.querySelector('[data-zt-page="earth"]').getAttribute('aria-current'),'page');w.location.hash='#np-world';w.dispatchEvent(new w.Event('hashchange'));assert.equal(d.body.dataset.ztWorkspace,'world');assert.equal(d.querySelector('[data-zt-page="world"]').getAttribute('aria-current'),'page');
 w.location.hash='#economic-calendar';w.dispatchEvent(new w.Event('hashchange'));
 assert.equal(d.getElementById('overview').hidden,false);
 assert.equal(d.querySelector('#economic-calendar details').open,true);
 fixtures['agent_report.json'].generatedAt='2000-01-01T00:00:00Z';
 d.getElementById('zt-refresh').click();
 for(let i=0;i<50&&!d.getElementById('zt-context').textContent.includes('vechi');i++)await delay(5);
 assert.equal(d.querySelector('#zt-ai strong').textContent,'—');
 assert.ok(d.getElementById('zt-context').textContent.includes('vechi'));
 w.close();console.log('Terminal routing, real-data rendering and stale-state tests passed');
})().catch(e=>{console.error(e);w.close();process.exitCode=1});
