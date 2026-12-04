'use strict';
// Jade Galaxy and Ninja Dojo: real values drive radius/height, honest missing state, controls work, no storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const sectors={asOf:'2026-12-03',sectors:{XLK:{'1D':1.8,'2W':-3,'1M':-5.36},XLC:{'1D':-1.7,'2W':2.87,'1M':7.05},XLE:{'1D':-1.3,'2W':1,'1M':-5.8}}};
const weights={asOf:'2026-12-02',weights:{XLK:33,XLC:9.14,XLE:3}};
const obs=(d,a,l)=>({date:d,openInterest:1000,assetManagers:{long:10,short:5,net:5,netPctOI:a},leveragedFunds:{long:3,short:9,net:-6,netPctOI:l}});
const cot={markets:{NQ:{name:'NASDAQ-100 Consolidated',observations:[obs('2026-11-10',20,-5),obs('2026-11-17',22,-8),obs('2026-11-24',25.9,-1.1)]},ES:{name:'S&P 500 Consolidated',observations:[obs('2026-11-24',10,-20)]}}};
const html='<!DOCTYPE html><body><section id="heatmap"><div class="section-head"></div><div class="card" id="sector-momentum"></div></section><section id="cftc"><div class="section-head"></div></section></body>';
async function boot(map){
 const dom=new JSDOM(html,{url:'https://zafa77.github.io/FIN-DASHBOARD/',runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window,writes=[];
 w.matchMedia=()=>({matches:true});w.HTMLCanvasElement.prototype.getContext=()=>null;w.Storage.prototype.setItem=k=>writes.push(k);
 w.fetch=u=>{u=String(u);const k=Object.keys(map).find(x=>u.includes(x));const body=k?map[k]:null;return Promise.resolve({ok:!!body,json:()=>Promise.resolve(body)})};
 for(const f of ['jade-galaxy.js','ninja-dojo.js'])w.eval(fs.readFileSync(path.join(root,f),'utf8'));await new Promise(r=>setTimeout(r,60));return {w,d:w.document,writes};
}
// renderer against a recording context: radius follows the value, 0% ring separates signs
function fakeCtx(){const calls=[];const g={addColorStop(){}};return new Proxy({calls},{get(t,k){if(k in t)return t[k];if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>g;return (...a)=>{calls.push([k,a])}},set(){return true}})}
(async()=>{
 let {w,d,writes}=await boot({sector_performance:sectors,sector_weights:weights,cot_tff:cot});
 const G=w.ZafaJadeGalaxy;const orbs=G.render(fakeCtx(),800,500,0,{sectors,weights,period:'1M',still:true});
 const by=Object.fromEntries(orbs.map(o=>[o.k,o]));
 assert.ok(by.XLC.r>by.XLK.r&&by.XLK.r>by.XLE.r,'orbit radius orders by 1M return');
 const d1=Object.fromEntries(G.render(fakeCtx(),800,500,0,{sectors,weights,period:'1D',still:true}).map(o=>[o.k,o]));
 assert.ok(d1.XLK.r>d1.XLC.r,'switching to 1D reorders orbits');
 assert.ok(by.XLK.size>by.XLE.size,'stone size follows weight');
 // workspace: tabs, table collapsed behind a toggle, detail shows real values with dates
 assert.equal(d.querySelectorAll('.jg-tab').length,3);
 assert.ok(d.getElementById('sector-momentum').classList.contains('jg-collapsed'));
 d.querySelector('.jg-table-toggle').click();assert.ok(!d.getElementById('sector-momentum').classList.contains('jg-collapsed'));
 d.querySelector('.jg-tab[data-period="1D"]').click();assert.equal(w.ZafaJadeGalaxy.workspace.period,'1D');
 assert.match(d.querySelector('.jg-foot').textContent,/2026-12-03/);assert.match(d.querySelector('.jg-list').textContent,/\+1,80%/);
 // dojo: latest report selected, readout shows real net %OI and weekly change
 const N=w.ZafaNinjaDojo;assert.equal(N.index,2);
 let r=d.querySelector('.nd-read').textContent;assert.match(r,/\+25,9%/);assert.match(r,/-1,1%/);assert.match(r,/\+6,9 pp/);
 N.setIdx(0);r=d.querySelector('.nd-read').textContent;assert.match(r,/primul raport/);assert.match(d.querySelector('.nd-foot').textContent,/2026-11-10/);
 d.querySelectorAll('.nd-mk')[1].click();assert.equal(N.market,'ES');assert.match(d.querySelector('.nd-read').textContent,/-20,0%/);
 assert.equal(writes.length,0,'no storage writes');
 // missing data: honest messages, no crash
 ({d}=await boot({}));
 assert.match(d.querySelector('.jg-foot').textContent,/indisponibil/);assert.match(d.querySelector('.nd-read').textContent,/indisponibil/);
 console.log('jade galaxy + ninja dojo tests passed');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
