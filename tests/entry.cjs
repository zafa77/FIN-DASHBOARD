'use strict';
// Entry routing: only a fresh visit to the root/index opens Dragon Dynasty; dashboard routes stay reachable.
const assert=require('node:assert/strict');const {shouldRoute}=require('../entry.js');
const L=(href)=>{const u=new URL(href);return {pathname:u.pathname,hash:u.hash,search:u.search,origin:u.origin}};
const R='https://zafa77.github.io/FIN-DASHBOARD/';
assert.equal(shouldRoute(L(R),''),true,'root goes to Dynasty');
assert.equal(shouldRoute(L(R+'index.html'),''),true,'index.html without route goes to Dynasty');
assert.equal(shouldRoute(L(R+'#overview'),''),false,'dashboard route kept');
assert.equal(shouldRoute(L(R+'index.html#np-world'),'https://google.com/'),false,'deep link kept');
assert.equal(shouldRoute(L(R+'?terminal'),''),false,'?terminal opens dashboard');
assert.equal(shouldRoute(L(R+'index.html'),R+'private.html'),false,'link from another ZAFA page keeps dashboard');
assert.equal(shouldRoute(L(R),'https://www.google.com/'),true,'external referrer gets landing');
assert.equal(shouldRoute(L(R+'private.html'),''),false,'private terminal never redirected');
assert.equal(shouldRoute(L(R+'dynasty.html'),''),false,'no loop');
assert.equal(shouldRoute(L(R+'quant.html'),''),false,'other pages untouched');
const fs=require('node:fs'),path=require('node:path'),idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
assert.ok(idx.indexOf('entry.js')<idx.indexOf('<style>'),'routing runs before the dashboard paints');
assert.match(idx,/href="\.\/dynasty\.html"/,'dashboard links back to Dragon Dynasty');
console.log('entry tests passed');
