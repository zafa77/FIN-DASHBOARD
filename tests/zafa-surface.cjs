'use strict';
// Shared 3D surface: projection is pure geometry, palettes stay in range, a canvas-less host does not throw.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const win={devicePixelRatio:1};const ctx={window:win,document:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root,'zafa-surface.js'),'utf8'),ctx);
const Z=win.ZafaSurface;assert.ok(Z&&typeof Z.create==='function');
const P=Z.projector(800,400,0,.5);
const c=P(0,0,0),up=P(0,0,1),right=P(1,0,0),far=P(0,-1,0),near=P(0,1,0);
assert.ok(up[1]<c[1],'higher values are drawn higher');
assert.ok(right[0]>c[0],'columns run left to right at yaw 0');
assert.ok(far[2]<near[2]&&far[1]<near[1],'far rows are behind and above near rows');
assert.ok(Z.projector(800,400,0,.5,.5)(0,0,1)[1]>up[1],'z scales the height');
for(const f of [Z.seq,Z.div,Z.heat])for(const q of [-1,0,.25,.5,.75,1,2]){const k=f(q);assert.equal(k.length,3);k.forEach(v=>assert.ok(Number.isInteger(v)&&v>=0&&v<=255))}
let picked=null;
const calls=[];const g2={setTransform(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){calls.push('f')},stroke(){},arc(){},fillRect(){},fillText(t){calls.push(t)},measureText(){return{width:50}}};
const cv={width:0,height:0,getBoundingClientRect(){return{left:0,top:0,width:600,height:400}},getContext(){return g2},addEventListener(){}};
const s=Z.create(cv,{rows:()=>4,cols:()=>3,val:(k,j)=>k===1&&j===1?null:k+j,cursor:()=>({k:3,j:2}),mark:(k,j,v)=>'M'+k+j+v,colTicks:()=>[{j:0,text:'A'}],rowTicks:()=>[{k:0,text:'R'}],note:(lo,hi)=>lo+'-'+hi,pick:(k,j)=>{picked=[k,j]}});
s.draw();
assert.equal(calls.filter(x=>x==='f').length,2+1,'quads touching the missing point are skipped (6 quads, 4 touch it), plus the marker dot');
assert.ok(calls.includes('M325')&&calls.includes('A')&&calls.includes('R')&&calls.includes('0-5'));
const n=calls.length;s.draw();assert.equal(calls.length,n,'unchanged state is not redrawn');
const p=s.pick({clientX:s.view.geo.pts[0][0][0],clientY:s.view.geo.pts[0][0][1]});assert.deepEqual(Array.from(p),[0,0]);
for(const f of ['positioning.html','pulse.html','rates.html']){const h=fs.readFileSync(path.join(root,f),'utf8');assert.ok(/zafa-surface\.js\?v=\d+"><\/script>/.test(h),f+' loads the module');assert.ok(h.indexOf('zafa-surface.js')<h.lastIndexOf('<script src="./'+f.replace('.html','.js')),f+' loads it before its own script')}
console.log('zafa surface ok');
