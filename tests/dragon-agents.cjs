'use strict';
// Dragon Agents Observatory: real statuses, honest missing state, real target coordinates, trace selection, no storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const now=new Date().toISOString(),old=new Date(Date.now()-10*3600000).toISOString();
const html='<!DOCTYPE html><body><section id="np-agents"><div class="np-split"><div class="np-chart-stage"><svg><g class="np-agent-node" aria-label="Orbit Agent"></g><g class="np-agent-node" aria-label="News Agent"></g></svg></div><aside class="np-detail"></aside></div></section></body>';
function report(gen){return {generatedAt:gen,agents:[
 {id:'orbit',name:'Orbit Agent',status:'ready',mode:'llm_selected',facts:[{label:'FIRMS detections',value:7141,unit:'',asOf:now,source:'NASA FIRMS'}]},
 {id:'news',name:'News Agent',status:'unavailable',mode:'rules',facts:[]},
 {id:'maritime',name:'Maritime Agent',status:'ready',mode:'llm_selected',facts:[]}]}}
const alt={feeds:{orbit:{asOf:now,value:7141,points:[[10,20,50,now],[30,40,900,now],[-60,-10,5,now]]},chokepoints:{items:[{name:'Suez Canal',value:60},{name:'Unknown Strait',value:1}]},energy:{asOf:now,value:408121,history:[[now,1],[now,2],[now,3]]}}};
const mob={feeds:{ships:{asOf:now,observed:748,points:[[20,60,0,1,2]]},aircraft:{asOf:now,observed:657,points:[[0,51,0,30000,90,'London']]}}};
async function boot(rep){
 const dom=new JSDOM(html,{url:'https://zafa77.github.io/FIN-DASHBOARD/',runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window;const writes=[];
 w.matchMedia=()=>({matches:true});w.HTMLCanvasElement.prototype.getContext=()=>null;w.Storage.prototype.setItem=k=>writes.push(k);
 w.fetch=u=>{u=String(u);const body=u.includes('agent_report')?rep:u.includes('intelligence')?alt:u.includes('mobility')?mob:null;return Promise.resolve({ok:!!body,json:()=>Promise.resolve(body)})};
 w.eval(fs.readFileSync(path.join(root,'dragon-agents.js'),'utf8'));await new Promise(r=>setTimeout(r,50));return {w,d:w.document,writes};
}
(async()=>{
 let {w,d,writes}=await boot(report(now));
 const A=w.ZafaDragonAgents.agents;assert.equal(A.length,3);
 assert.equal(A.find(a=>a.id==='orbit').ready,true);
 assert.equal(A.find(a=>a.id==='news').ready,false,'unavailable agent is not drawn as active');
 // Orbit beams go to the strongest real FIRMS detections, sorted by FRP.
 assert.equal(JSON.stringify(A.find(a=>a.id==='orbit').targets[0]),'[30,40]');
 // Maritime beams only to chokepoints with known coordinates.
 assert.equal(JSON.stringify(A.find(a=>a.id==='maritime').targets),'[[32.35,30.5]]');
 // Bottom strip shows real figures with dates, unavailable where missing.
 const strip=d.querySelector('.dg-strip').textContent;
 assert.match(strip,/748/);assert.match(strip,/7\.141/);assert.match(strip,/408\.121/);assert.match(strip,/indisponibil/);assert.match(strip,/2 din 3/);
 // The old accessible network stays in the DOM for screen readers and drives the trace panel.
 assert.ok(d.querySelector('.np-chart-stage').classList.contains('dg-sr'));
 let clicked='';d.querySelectorAll('.np-agent-node').forEach(g=>g.addEventListener('click',()=>clicked=g.getAttribute('aria-label')));
 assert.equal(d.querySelector('.dg-tip').hidden,true,'tooltip hidden until hover');
 assert.equal(writes.length,0,'no storage writes');
 // Stale report: every agent drawn as missing, no fabricated activity.
 ({w}=await boot(report(old)));
 assert.ok(w.ZafaDragonAgents.agents.every(a=>!a.ready),'stale report marks all agents missing');
 // Report unreachable: no agents, no crash.
 ({w}=await boot(null));assert.equal(w.ZafaDragonAgents.agents.length,0);
 console.log('dragon agents tests passed');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
