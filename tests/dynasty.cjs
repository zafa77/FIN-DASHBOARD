'use strict';
// Dragon Dynasty landing: CSP, real-data facts, missing-data honesty, constellation routes, no storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
// The landing now lives inside index.html (single site); dynasty.html only redirects there.
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const redirect=fs.readFileSync(path.join(root,'dynasty.html'),'utf8');
assert.match(redirect,/http-equiv="refresh" content="0; url=\.\/#acasa"/,'old dynasty.html links land on the home');
const a=index.indexOf('<main id="dy-home"'),b=index.indexOf('</main>',a);assert.ok(a>0&&b>a,'home embedded in index.html');
const homeHtml=index.slice(a,b+7);
assert.ok(!/<script/.test(homeHtml)&&!/\sstyle=/.test(homeHtml)&&!/\son[a-z]+=/.test(homeHtml),'no inline script/style/handlers in home');
assert.ok(!/api[_-]?key|token|secret/i.test(homeHtml+fs.readFileSync(path.join(root,'dynasty.js'),'utf8')),'no credentials in public files');
const html='<!DOCTYPE html><html><body><canvas id="dy-sky"></canvas><nav class="dy-rail"></nav>'+homeHtml.replace(/<nav class="dy-rail"[^>]*><\/nav>/,'')+'</body></html>';
const read=f=>JSON.parse(fs.readFileSync(path.join(root,'data',f+'.json'),'utf8'));
const files=['vix_30d','ndx_breadth','sector_performance','sector_weights','cot_tff','macro_indicators','intelligence','agent_report','world_markets'];
const real={};for(const f of files){try{real[f]=read(f)}catch{real[f]=null}}
const resp=(body,ok=true)=>Promise.resolve({ok,json:()=>Promise.resolve(body)});
async function boot(opts={}){
 const dom=new JSDOM(html,{url:'https://zafa77.github.io/FIN-DASHBOARD/dynasty.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;const writes=[];
 w.matchMedia=()=>({matches:true,addEventListener(){}});
 w.HTMLCanvasElement.prototype.getContext=()=>null;
 w.Storage.prototype.setItem=function(k){writes.push(k)};
 w.fetch=url=>{const u=String(url);if(opts.fail)return Promise.reject(new Error('offline'));
  for(const f of files)if(u.includes('/data/'+f+'.json'))return real[f]?resp(real[f]):resp(null,false);
  if(u.includes('fapi.binance.com'))return opts.noBinance?Promise.reject(new Error('blocked')):resp(Array.from({length:48},(_,i)=>[Date.UTC(2026,11,3,i%24),100+i,102+i,99+i,101+i,10,0]));
  if(u.includes('assets/geo'))return resp({features:[]});
  return resp(null,false)};
 w.eval(fs.readFileSync(path.join(root,'dragon-pulse.js'),'utf8'));
 w.eval(fs.readFileSync(path.join(root,'dynasty.js'),'utf8'));
 await new Promise(r=>setTimeout(r,60));
 return {w,doc:w.document,writes};
}
(async()=>{
 // 1) Real published data render as text with dates and sources.
 let {w,doc,writes}=await boot();
 assert.ok(w.ZafaDynasty,'engine exposed');
 const fact=id=>doc.querySelector('[data-fact="'+id+'"]').textContent;
 if(real.vix_30d){const last=real.vix_30d.observations.at(-1);assert.ok(fact('macro').includes(last.date),'VIX fact carries its observation date')}
 if(real.cot_tff)assert.ok(fact('ninja').includes(real.cot_tff.markets.NQ.observations.at(-1).date),'CFTC fact carries report date');
 if(real.world_markets)assert.match(fact('atlas'),/piețe/);assert.match(fact('atlas'),/nu timp real|indisponibile/);
 if(real.sector_performance)assert.match(fact('jade'),/Lider 1M: X[A-Z]+/);
 assert.match(fact('orderflow'),/BTCUSDT/);
 assert.match(doc.querySelector('#dy-today').textContent,/Nu este prognoză|indisponibil/);
 // word reveal keeps the manifest text intact
 assert.equal(doc.querySelector('#dy-manifest-text').textContent.replace(/\s+/g,' ').trim().startsWith('Ce s-a mișcat'),true);
 assert.ok(doc.querySelectorAll('#dy-manifest-text .w.on').length>0,'reduced motion reveals all words');
 // rail built from sections
 assert.equal(doc.querySelectorAll('.dy-rail a').length,doc.querySelectorAll('[data-rail]').length);
 // constellation: every leaf is a real link, external ones use noopener
 const links=[...doc.querySelectorAll('.dy-star a')];
 assert.ok(links.length>=18,'constellation has hubs and leaves');
 for(const a of links){assert.match(a.getAttribute('href'),/^(#[a-z-]+|\.\/[a-z]+\.html|https:\/\/zafa77\.github\.io\/ZAFA-ORDERFLOW-TERMINAL\/[a-z.]*)$/,'route '+a.getAttribute('href'));const h=a.getAttribute('href');if(h.startsWith('./')){assert.ok(h!=='./private.html','private terminal is not on the public map');assert.ok(fs.existsSync(path.join(root,h.slice(2))),'page exists: '+h)}}
 const ids=new Set([...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 for(const a of links){const h=a.getAttribute('href');if(h.startsWith('#')){const id=h.slice(1);assert.ok(ids.has(id)||id==='acasa'||/^(overview|heatmap|macro|cftc|quant-monitor|economic-calendar|zafa-intelligence|zafa-agents|np-world|np-earth-map|instalare)$/.test(id),'anchor exists: '+id)}}
 assert.deepEqual(writes,[],'no storage writes');
 // 2) Everything offline: honest unavailable messages, no fabricated numbers.
 ({doc}=await boot({fail:true}));
 for(const id of ['command','jade','macro','ninja','atlas','earth'])assert.match(doc.querySelector('[data-fact="'+id+'"]').textContent,/indisponibil/i,id+' says unavailable');
 assert.match(doc.querySelector('[data-fact="orderflow"]').textContent,/indisponibile/);
 assert.ok(!/\d{2,}[.,]\d/.test(doc.querySelector('[data-fact="macro"]').textContent),'no numbers when offline');
 // 3) Binance blocked only: other facts still render.
 ({doc}=await boot({noBinance:true}));
 assert.match(doc.querySelector('[data-fact="orderflow"]').textContent,/Date Binance indisponibile/);
 // 4) XSS: hostile market names are rendered as text.
 const evil=JSON.parse(JSON.stringify(real.world_markets||{markets:[]}));evil.markets=[{iso:'X',name:'<img src=x onerror=alert(1)>',lon:0,lat:0,'1D':1},{iso:'Y',name:'b',lon:1,lat:1,'1D':-1}];real.world_markets=evil;
 ({doc}=await boot());
 assert.equal(doc.querySelector('[data-fact="atlas"] img'),null,'market names are not parsed as HTML');
 console.log('dynasty tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
