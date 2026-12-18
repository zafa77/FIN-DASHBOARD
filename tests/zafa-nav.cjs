'use strict';
// Shared top menu: same groups, order and links as the home page menu; loaded by every terminal page.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const W={location:{pathname:'/x/rates.html'}},D={readyState:'loading',addEventListener(){},querySelector(){return null}};
vm.runInNewContext(read('zafa-nav.js'),{window:W,document:D});
const N=W.ZafaNav;assert(N&&Array.isArray(N.items),'ZafaNav exported');
// home menu, public links only (legacy anchors live in a hidden span)
const html=read('index.html'),a=html.indexOf('<nav class="dy-nav"'),nav=html.slice(a,html.indexOf('</nav>',a)).split('<span hidden>')[0];
const norm=h=>h.replace(/^\.\//,'').replace(/^index\.html/,'').replace(/^#/,'index#');
const home=[...nav.matchAll(/<a href="([^"]+)"/g)].map(m=>norm(m[1]));
const mine=Array.from(N.items).flatMap(i=>i.h?[i.h]:Array.from(i.g).map(r=>r[1])).map(norm);
assert.deepStrictEqual(mine,home,'terminal menu matches the home menu, in order');
const groups=[...nav.matchAll(/class="dy-grp-btn"[^>]*>([^<]+)</g)].map(m=>m[1].trim());
assert.deepStrictEqual(Array.from(N.items).filter(i=>i.g).map(i=>i.t),groups,'same group names');
for(const i of N.items)for(const r of (i.g||[[i.t,i.h]])){const f=N.file(r[1]);assert(f&&fs.existsSync(path.join(root,f)),'target exists: '+r[1])}
assert.strictEqual(N.file('./index.html#macro'),'index.html');
const pages=['positioning.html','rates.html','crypto.html','pulse.html','sources.html','earth.html','fiscal.html'];
for(const p of pages){const s=read(p);assert(/zafa-nav\.css\?v=\d+/.test(s)&&/zafa-nav\.js\?v=\d+/.test(s),p+' loads the shared menu');assert(/class="(ps|ea)-top"/.test(s),p+' has a top bar to mount in');assert(!/style=|<style|onclick=/.test(s.replace(/<link[^>]*>/g,'')),p+' stays CSP clean')}
assert(!/innerHTML|style\.|setAttribute\('style'/.test(read('zafa-nav.js')),'menu builds with DOM nodes and classes only');
console.log('zafa nav ok: '+mine.length+' links on '+pages.length+' pages');
// the home constellation lists what the menu lists, and nothing retired
{const fs=require('fs'),path=require('path'),dy=fs.readFileSync(path.join(__dirname,'..','dynasty.js'),'utf8');const tree=dy.slice(dy.indexOf("const TREE="),dy.indexOf("function Constellation"));
 const as=require('assert');for(const old of ['Ninja Flow','Dragon Atlas','Earth Observatory','liquidity.html','private.html','#cftc','#np-world'])as(!tree.includes(old),'constellation no longer lists '+old);
 for(const f of ['positioning.html','rates.html','crypto.html','fiscal.html','pulse.html','earth.html','sources.html','#overview','#quant-monitor','#heatmap','#macro','#zafa-intelligence','#instalare'])as(tree.includes(f),'constellation lists '+f);
 console.log('constellation matches the menu')}
