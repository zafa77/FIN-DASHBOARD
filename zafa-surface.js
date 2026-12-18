/* ZAFA 3D surface: a rows x cols grid of values drawn as a shaded relief on a plain 2D canvas.
   Rows run into the depth (usually time), columns run left to right, the value is the height.
   Drag rotates, arrow keys rotate, a click picks the nearest grid point. No libraries, no network. */
(function(W,D){
'use strict';
var GOLDL='#f1d59d',IVORY='#f2ecdc',DIM='#6d7d77';
function mix(a,b,k){return [Math.round(a[0]+(b[0]-a[0])*k),Math.round(a[1]+(b[1]-a[1])*k),Math.round(a[2]+(b[2]-a[2])*k)]}
/* q in 0..1 */
function seq(q){q=Math.max(0,Math.min(1,q));return q<.5?mix([58,150,125],[216,178,116],q*2):mix([216,178,116],[224,100,95],(q-.5)*2)}
function div(q){q=Math.max(0,Math.min(1,q));return q<.5?mix([224,100,95],[74,84,80],q*2):mix([74,84,80],[115,219,179],(q-.5)*2)}
function heat(q){q=Math.max(0,Math.min(1,q));return q<.5?mix([95,155,225],[74,84,80],q*2):mix([74,84,80],[241,193,90],(q-.5)*2)}
function fit(cv){
 var r=cv.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1),w=Math.max(10,Math.round(r.width)),h=Math.max(10,Math.round(r.height));
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 var x=cv.getContext('2d');if(!x)return null;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);return {x:x,w:w,h:h};
}
/* Pure geometry, also used by the tests: grid position -> screen point [x, y, depth] */
function projector(w,h,yaw,pitch,z,base0){
 var cy=Math.cos(yaw),sy=Math.sin(yaw),sp=Math.sin(pitch),sx=Math.min(w*.3,h*.74),hz=h*.3*(z==null?1:z),cx=w/2,base=h*(base0==null?.6:base0);
 return function(u,v,z){var X=u*cy-v*sy,Y=u*sy+v*cy;return [cx+X*sx,base+Y*sp*sx*.72-z*hz,Y]};
}
function span(n,i){return n>1?i/(n-1)*2-1:0}
function create(cv,o){
 var V={yaw:o.yaw==null?-.62:o.yaw,pitch:o.pitch==null?.5:o.pitch,geo:null,drag:null,sig:''};
 function range(nr,nc){
  if(o.range)return o.range();var lo=Infinity,hi=-Infinity;
  for(var k=0;k<nr;k++)for(var j=0;j<nc;j++){var v=o.val(k,j);if(v!=null&&isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v}}
  return lo<=hi?[lo,hi]:[0,1];
 }
 function draw(force){
  if(!cv||!cv.getBoundingClientRect)return;
  var nr=o.rows(),nc=o.cols(),cu=o.cursor?o.cursor():{},r0=cv.getBoundingClientRect();
  var sig=[nr,nc,cu.k,cu.j,V.yaw.toFixed(3),V.pitch.toFixed(3),Math.round(r0.width),Math.round(r0.height),o.sig?o.sig():''].join('|');
  if(!force&&sig===V.sig)return;V.sig=sig;
  var f=fit(cv);if(!f)return;var x=f.x;
  if(nr<2||nc<2){x.fillStyle=DIM;x.font='12px system-ui,sans-serif';x.textAlign='center';x.fillText(o.empty||'Date insuficiente pentru suprafață',f.w/2,f.h/2);V.geo=null;return}
  var rg=range(nr,nc),lo=rg[0],hi=rg[1],P=projector(f.w,f.h,V.yaw,V.pitch,o.z,o.base),col=o.color||seq;
  function ww(v){return Math.max(0,Math.min(1,(v-lo)/(hi-lo||1)))}
  var pts=[],vals=[],k,j;
  for(k=0;k<nr;k++){var pr=[],vr=[];for(j=0;j<nc;j++){var v=o.val(k,j);v=(v==null||!isFinite(v))?null:v;vr.push(v);pr.push(v==null?null:P(span(nc,j),span(nr,k),ww(v)))}pts.push(pr);vals.push(vr)}
  x.strokeStyle='rgba(255,255,255,.14)';x.lineWidth=1;x.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].forEach(function(c,i){var p=P(c[0],c[1],0);if(i)x.lineTo(p[0],p[1]);else x.moveTo(p[0],p[1])});x.stroke();
  var quads=[];
  for(k=0;k<nr-1;k++)for(j=0;j<nc-1;j++){var a=pts[k][j],b=pts[k][j+1],c=pts[k+1][j+1],d=pts[k+1][j];if(!a||!b||!c||!d)continue;
   quads.push([(a[2]+b[2]+c[2]+d[2])/4,a,b,c,d,(vals[k][j]+vals[k][j+1]+vals[k+1][j+1]+vals[k+1][j])/4])}
  quads.sort(function(p,q){return p[0]-q[0]});
  var edge=quads.length>2500?0:.5;
  quads.forEach(function(q){var c=col(ww(q[5])),sh=.55+.45*Math.max(0,Math.min(1,(q[1][1]-q[4][1])/14+.5));
   x.fillStyle='rgba('+Math.round(c[0]*sh)+','+Math.round(c[1]*sh)+','+Math.round(c[2]*sh)+',.94)';
   x.beginPath();x.moveTo(q[1][0],q[1][1]);x.lineTo(q[2][0],q[2][1]);x.lineTo(q[3][0],q[3][1]);x.lineTo(q[4][0],q[4][1]);x.closePath();x.fill();
   if(edge){x.strokeStyle='rgba(5,9,8,.35)';x.lineWidth=edge;x.stroke()}else{x.strokeStyle=x.fillStyle;x.lineWidth=.6;x.stroke()}});
  /* selected column: a line through the depth; cursor row: a gold ridge across the columns */
  var sj=cu.j,sk=cu.k==null?null:Math.max(0,Math.min(nr-1,Math.round(cu.k))),on,p;
  if(sj!=null&&sj>=0&&sj<nc){x.strokeStyle='rgba(242,236,220,.9)';x.lineWidth=1.4;x.beginPath();on=false;for(k=0;k<nr;k++){p=pts[k][sj];if(!p){on=false;continue}if(on)x.lineTo(p[0],p[1]);else{x.moveTo(p[0],p[1]);on=true}}x.stroke()}
  if(sk!=null){x.strokeStyle=GOLDL;x.lineWidth=2.2;x.shadowColor='rgba(241,213,157,.8)';x.shadowBlur=8;x.beginPath();on=false;for(j=0;j<nc;j++){p=pts[sk][j];if(!p){on=false;continue}if(on)x.lineTo(p[0],p[1]);else{x.moveTo(p[0],p[1]);on=true}}x.stroke();x.shadowBlur=0;
   var m=sj!=null&&sj>=0&&sj<nc?pts[sk][sj]:null;
   if(m){x.fillStyle=IVORY;x.beginPath();x.arc(m[0],m[1],4,0,7);x.fill();var t=o.mark?o.mark(sk,sj,vals[sk][sj]):'';if(t){var right=m[0]>f.w-190;x.font='600 11.5px ui-monospace,Menlo,monospace';x.textAlign=right?'right':'left';
     var tw=x.measureText(t).width,tx=m[0]+(right?-9:9),ty=Math.max(16,m[1]-9);x.fillStyle='rgba(5,9,8,.72)';x.fillRect(right?tx-tw-4:tx-4,ty-12,tw+8,16);x.fillStyle=IVORY;x.fillText(t,tx,ty)}}}
  x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='center';
  var front=Math.cos(V.yaw)>=0?1:-1,side=Math.sin(V.yaw)>=0?-1:1;
  (o.colTicks?o.colTicks():[]).forEach(function(tk){var q=P(span(nc,tk.j),front*1.09,0);x.fillStyle=tk.color||DIM;x.fillText(tk.text,q[0],q[1]+4)});
  x.fillStyle=DIM;(o.rowTicks?o.rowTicks():[]).forEach(function(tk){var q=P(side*1.12,span(nr,tk.k),0);x.fillText(tk.text,q[0],q[1]+4)});
  if(o.note){x.textAlign='left';x.fillText(o.note(lo,hi),8,14)}
  V.geo={pts:pts};
 }
 function pick(ev){
  var g=V.geo;if(!g)return null;var r=cv.getBoundingClientRect(),mx=ev.clientX-r.left,my=ev.clientY-r.top,best=null,bd=900;
  for(var k=0;k<g.pts.length;k++)for(var j=0;j<g.pts[k].length;j++){var p=g.pts[k][j];if(!p)continue;var d=(p[0]-mx)*(p[0]-mx)+(p[1]-my)*(p[1]-my);if(d<bd){bd=d;best=[k,j]}}
  return best;
 }
 if(cv&&cv.addEventListener){
  cv.addEventListener('pointerdown',function(e){V.drag={x:e.clientX,y:e.clientY,yaw:V.yaw,pitch:V.pitch,moved:false};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
  cv.addEventListener('pointermove',function(e){var d=V.drag;if(!d)return;var dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)>4)d.moved=true;if(!d.moved)return;V.yaw=d.yaw+dx*.008;V.pitch=Math.max(.18,Math.min(1.15,d.pitch+dy*.006));draw()});
  cv.addEventListener('pointerup',function(e){var d=V.drag;V.drag=null;if(!d||d.moved||!o.pick)return;var p=pick(e);if(p)o.pick(p[0],p[1])});
  cv.addEventListener('pointercancel',function(){V.drag=null});
  cv.addEventListener('keydown',function(e){var k=e.key;if(k==='ArrowLeft')V.yaw-=.12;else if(k==='ArrowRight')V.yaw+=.12;else if(k==='ArrowUp')V.pitch=Math.min(1.15,V.pitch+.08);else if(k==='ArrowDown')V.pitch=Math.max(.18,V.pitch-.08);else return;e.preventDefault();draw()});
 }
 return {draw:draw,view:V,pick:pick};
}
W.ZafaSurface={create:create,projector:projector,seq:seq,div:div,heat:heat};
})(window,document);
