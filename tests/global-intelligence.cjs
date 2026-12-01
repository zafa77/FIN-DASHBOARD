'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<section id="zafa-intelligence"><button class="zgi-refresh"></button><div class="zgi-visual"></div><div class="zgi-cards"></div><p class="zgi-updated"></p></section>',{url:'https://zafa77.github.io/FIN-DASHBOARD/',runScripts:'outside-only'});
const w=dom.window;w.setInterval=()=>0;w.matchMedia=()=>({matches:true});const date=new Date(Date.now()-3600000).toISOString();
w.fetch=async input=>{
 const u=String(input);let value=null;
 if(u.includes('intelligence.json'))value={feeds:{attention:{items:[{name:'Nvidia',date,ratio:1.2}]}},errors:{news:'unavailable'}};
 if(u.includes('vix_30d.json'))value={observations:[{date,close:21.5}]};
 return {ok:!!value,json:async()=>value};
};
w.eval(fs.readFileSync('global-intelligence.js','utf8'));
(async()=>{for(let i=0;i<20&&!w.document.querySelector('.zgi-card[data-state=ready]');i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(w.document.querySelectorAll('.zgi-card').length,6);
 assert.equal(w.document.querySelectorAll('.zgi-active').length,2);
 assert.equal(w.document.querySelectorAll('.zgi-card[data-state=missing]').length,4);
 assert.ok(w.document.querySelector('.zgi-updated').textContent.includes('nu evenimente noi'));
 w.close();console.log('Global Intelligence missing and valid data rendering passed');
})().catch(e=>{console.error(e);w.close();process.exitCode=1});
