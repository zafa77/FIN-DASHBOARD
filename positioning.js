/* ZAFA Positioning Terminal: CFTC COT, 44 markets, 3 years, every chart linked to one selection and one time cursor. */
(function(){
'use strict';
var W=window,D=document;
var GROUPS=['Indici','Dobânzi','Valute','Crypto','Energie','Metale','Agricole'];
var GCOL={'Indici':'#f1d59d','Dobânzi':'#8fb8ff','Valute':'#c9a2ff','Crypto':'#ff86c2','Energie':'#f0a94b','Metale':'#d9dde0','Agricole':'#b7d36b'};
var MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
var JADE=[115,219,179],CRIM=[224,100,95],MID=[24,33,31],GOLD='#d8b274',GOLDL='#f1d59d',IVORY='#f2ecdc',DIM='#6d7d77',LINE='rgba(255,255,255,.08)';
var WIN=156,MINW=26;
var reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- model ---------- */
function model(raw){
 if(!raw||!Array.isArray(raw.weeks)||!Array.isArray(raw.contracts)||!raw.weeks.length)return null;
 var n=raw.weeks.length,cs=[];
 raw.contracts.forEach(function(c){
  if(!c||!Array.isArray(c.oi)||c.oi.length!==n)return;
  var net=[],pct=[],oth=[],othPct=[];
  for(var i=0;i<n;i++){
   var oi=c.oi[i],ok=oi>0&&c.specLong[i]!=null&&c.specShort[i]!=null;
   net.push(ok?c.specLong[i]-c.specShort[i]:null);
   pct.push(ok?100*(c.specLong[i]-c.specShort[i])/oi:null);
   var ook=oi>0&&c.otherLong[i]!=null&&c.otherShort[i]!=null;
   oth.push(ook?c.otherLong[i]-c.otherShort[i]:null);
   othPct.push(ook?100*(c.otherLong[i]-c.otherShort[i])/oi:null);
  }
  var m={sym:String(c.sym),name:String(c.name),group:GROUPS.indexOf(c.group)>=0?c.group:'Indici',report:c.report==='disagg'?'disagg':'tff',
   oi:c.oi.slice(),sl:c.specLong.slice(),ss:c.specShort.slice(),ol:c.otherLong.slice(),os:c.otherShort.slice(),net:net,pct:pct,oth:oth,othPct:othPct,pr:[],lo:[],hi:[]};
  for(var w=0;w<n;w++){var r=stats(pct,w);m.pr.push(r.p);m.lo.push(r.lo);m.hi.push(r.hi)}
  cs.push(m);
 });
 cs.sort(function(a,b){return GROUPS.indexOf(a.group)-GROUPS.indexOf(b.group)});
 var groups=raw.groups||{};
 return {weeks:raw.weeks.slice(),contracts:cs,asOf:String(raw.asOf||raw.weeks[n-1]),updatedAt:String(raw.updatedAt||''),
  specName:{tff:(groups.tff&&groups.tff.spec)||'Leveraged Funds',disagg:(groups.disagg&&groups.disagg.spec)||'Managed Money'},
  otherName:{tff:(groups.tff&&groups.tff.other)||'Asset Managers',disagg:(groups.disagg&&groups.disagg.other)||'Producers / Merchants'}};
}
/* percentile of the value at week w inside the window of up to 156 weeks ending at w; null with fewer than 26 weeks */
function stats(arr,w){
 var v=arr[w];if(v==null)return {p:null,lo:null,hi:null};
 var cnt=0,le=0,lo=Infinity,hi=-Infinity;
 for(var i=Math.max(0,w-WIN+1);i<=w;i++){var x=arr[i];if(x==null)continue;cnt++;if(x<=v)le++;if(x<lo)lo=x;if(x>hi)hi=x}
 if(cnt<MINW)return {p:null,lo:lo,hi:hi};
 return {p:Math.round(100*(le-1)/(cnt-1)),lo:lo,hi:hi};
}
function chg(c,w,k){if(w-k<0)return null;var a=c.pct[w],b=c.pct[w-k];return a==null||b==null?null:a-b}

/* ---------- format ---------- */
function num(v,d,sign){if(v==null||!isFinite(v))return '—';var s=Math.abs(v).toFixed(d).replace('.',',');var p=v>0?(sign?'+':''):v<0?'−':'';return p+s}
function int(v){if(v==null||!isFinite(v))return '—';var s=Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');return (v<0?'−':'')+s}
function dlabel(iso){var p=String(iso).split('-');if(p.length!==3)return String(iso);return (+p[2])+' '+MONTHS[+p[1]-1]+' '+p[0]}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
/* v = net % of OI that week. A net-short market at the top of its own 3-year range is "least short", not "extreme long". */
function pword(p,v){if(p==null)return 'istoric insuficient';if(p>=90)return v!=null&&v<0?'cel mai puțin short din 3 ani':'extrem long vs. 3 ani';if(p<=10)return v!=null&&v>0?'cel mai puțin long din 3 ani':'extrem short vs. 3 ani';if(p>=70)return 'peste media de 3 ani';if(p<=30)return 'sub media de 3 ani';return 'în zona normală'}
function heatColor(p,a){
 if(p==null)return 'rgba(255,255,255,.03)';
 var t,c0,c1;if(p<50){t=p/50;c0=CRIM;c1=MID}else{t=(p-50)/50;c0=MID;c1=JADE}
 var e=t;var r=Math.round(c0[0]+(c1[0]-c0[0])*e),g=Math.round(c0[1]+(c1[1]-c0[1])*e),b=Math.round(c0[2]+(c1[2]-c0[2])*e);
 return 'rgba('+r+','+g+','+b+','+(a==null?1:a)+')';
}
function signCol(v){return v==null?DIM:v>=0?'rgb('+JADE+')':'rgb('+CRIM+')'}

/* ---------- state ---------- */
var M=null,S={sel:null,week:0,hover:null,hoverWeek:null,group:'Toate',playing:false},timer=null;
function list(){if(!M)return [];return S.group==='Toate'?M.contracts:M.contracts.filter(function(c){return c.group===S.group})}
function cur(){if(!M)return null;for(var i=0;i<M.contracts.length;i++)if(M.contracts[i].sym===S.sel)return M.contracts[i];return M.contracts[0]||null}
function wk(){return S.hoverWeek!=null?S.hoverWeek:S.week}
function last(){return M?M.weeks.length-1:0}
function select(sym,week){
 if(!M)return;var ok=M.contracts.some(function(c){return c.sym===sym});if(!ok)return;
 S.sel=sym;if(week!=null)S.week=Math.max(0,Math.min(last(),week));
 if(S.group!=='Toate'&&cur().group!==S.group)S.group='Toate';
 syncDom();draw();
}
function setWeek(w){if(!M)return;S.week=Math.max(0,Math.min(last(),w));S.hoverWeek=null;syncDom();draw()}
function setGroup(g){S.group=g;var L=list();if(L.length&&!L.some(function(c){return c.sym===S.sel}))S.sel=L[0].sym;syncDom();draw()}
function play(on){
 S.playing=on;var b=D.getElementById('ps-play');if(b){b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'❚❚ Pauză':'▶ Redă'}
 if(timer){clearInterval(timer);timer=null}
 if(!on)return;if(S.week>=last())S.week=Math.max(0,last()-104);
 timer=setInterval(function(){if(S.week>=last()){play(false);return}setWeek(S.week+1)},reduce?400:170);
}
function writeHash(){try{if(M&&W.history&&W.history.replaceState)W.history.replaceState(null,'','#'+encodeURIComponent(S.sel)+'@'+M.weeks[S.week])}catch(e){}}
function readHash(){
 var h=decodeURIComponent((W.location.hash||'').slice(1));if(!h||!M)return;var p=h.split('@');
 if(M.contracts.some(function(c){return c.sym===p[0]}))S.sel=p[0];
 if(p[1]){var i=M.weeks.indexOf(p[1]);if(i>=0)S.week=i}
}

/* ---------- canvas helpers ---------- */
function fit(cv){
 if(!cv)return null;var r=cv.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1);
 var w=Math.max(10,Math.round(r.width)),h=Math.max(10,Math.round(r.height));
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 var x=cv.getContext&&cv.getContext('2d');if(!x)return null;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);return {x:x,w:w,h:h};
}
function txt(x,s,px,py,col,font,align,base){x.fillStyle=col;x.font=font;x.textAlign=align||'left';x.textBaseline=base||'alphabetic';x.fillText(s,px,py)}
var GEO={};

/* ---------- heatmap ---------- */
function heatRange(){var L=last(),end=Math.min(L,Math.max(S.week+4,51));return {a:Math.max(0,end-51),b:end}}
function drawHeat(){
 var f=fit(D.getElementById('ps-heat'));if(!f)return;var x=f.x,w=f.w,h=f.h,L=list();
 var R=heatRange(),cols=R.b-R.a+1,lw=w<520?64:132,rw=w<520?44:86,top=22,gap=12;
 var gcount=0,prev=null;L.forEach(function(c){if(c.group!==prev){gcount++;prev=c.group}});
 var rh=Math.max(6,(h-top-gap*gcount)/Math.max(1,L.length)),cw=(w-lw-rw)/cols,y=top,rows=[];prev=null;
 var hw=wk();
 var step=cw*4<46?13:4;for(var k=0;k<cols;k+=step){var wi=R.a+k;txt(x,dlabel(M.weeks[wi]).replace(/ \d{4}$/,''),lw+k*cw,12,DIM,'10px Consolas,monospace')}
 L.forEach(function(c){
  if(c.group!==prev){y+=gap;txt(x,c.group.toUpperCase(),2,y-2,GCOL[c.group],'600 9.5px Inter,system-ui,sans-serif');prev=c.group}
  var sel=c.sym===S.sel,hov=S.hover===c.sym;
  for(var k=0;k<cols;k++){var wi=R.a+k;x.fillStyle=heatColor(c.pr[wi],sel||hov?1:.86);x.fillRect(lw+k*cw+.5,y+.5,Math.max(1,cw-1),Math.max(1,rh-1))}
  txt(x,c.sym,4,y+rh/2,sel?GOLDL:IVORY,(sel?'600 ':'')+(rh<11?'10px ':'11.5px ')+'Consolas,monospace','left','middle');
  if(lw>100)txt(x,c.name,40,y+rh/2,sel?GOLDL:'#9aaba4',(rh<11?'10px ':'11px ')+'Inter,system-ui,sans-serif','left','middle');
  var p=c.pr[hw],v=c.pct[hw];
  txt(x,num(v,1,true)+'%',w-rw+4,y+rh/2,signCol(v),(rh<11?'10px ':'11px ')+'Consolas,monospace','left','middle');
  if(rw>60)txt(x,p==null?'—':'p'+p,w-4,y+rh/2,p==null?DIM:p>=90||p<=10?GOLDL:'#9aaba4',(rh<11?'10px ':'11px ')+'Consolas,monospace','right','middle');
  if(sel){x.strokeStyle=GOLD;x.lineWidth=1;x.strokeRect(lw-.5,y,cols*cw+1,rh)}
  rows.push({sym:c.sym,y:y,h:rh});y+=rh;
 });
 if(hw>=R.a&&hw<=R.b){var cx=lw+(hw-R.a+.5)*cw;x.strokeStyle=GOLDL;x.globalAlpha=.9;x.lineWidth=1;x.beginPath();x.moveTo(cx,top-6);x.lineTo(cx,y);x.stroke();x.globalAlpha=1}
 GEO.heat={lw:lw,rw:rw,cw:cw,a:R.a,cols:cols,rows:rows,w:w};
}
function heatHit(px,py){var g=GEO.heat;if(!g)return null;var row=null;g.rows.forEach(function(r){if(py>=r.y&&py<r.y+r.h)row=r});if(!row)return null;var k=Math.floor((px-g.lw)/g.cw);var week=k>=0&&k<g.cols?g.a+k:null;return {sym:row.sym,week:week}}

/* ---------- detail ---------- */
function drawLine(){
 var f=fit(D.getElementById('ps-line'));if(!f)return;var x=f.x,w=f.w,h=f.h,c=cur();if(!c)return;
 var n=M.weeks.length,pl=40,pr=8,pt=10,pb=22,iw=w-pl-pr,ih=h-pt-pb,lo=Infinity,hi=-Infinity;
 for(var i=0;i<n;i++){[c.pct[i],c.othPct[i]].forEach(function(v){if(v!=null){if(v<lo)lo=v;if(v>hi)hi=v}})}
 if(!isFinite(lo)){txt(x,'Date indisponibile',w/2,h/2,DIM,'12px Inter','center');return}
 var pad=(hi-lo)*.08||1;lo=Math.min(lo-pad,0);hi=Math.max(hi+pad,0);
 var X=function(i){return pl+iw*i/(n-1)},Y=function(v){return pt+ih*(1-(v-lo)/(hi-lo))};
 var omax=0;c.oi.forEach(function(v){if(v>omax)omax=v});
 x.fillStyle='rgba(255,255,255,.045)';x.beginPath();x.moveTo(X(0),pt+ih);c.oi.forEach(function(v,i){x.lineTo(X(i),pt+ih-(v||0)/omax*ih*.35)});x.lineTo(X(n-1),pt+ih);x.fill();
 x.strokeStyle=LINE;x.lineWidth=1;[lo,0,hi].forEach(function(v){x.beginPath();x.moveTo(pl,Y(v));x.lineTo(w-pr,Y(v));x.stroke();txt(x,num(v,0,true)+'%',pl-4,Y(v),DIM,'10px Consolas,monospace','right','middle')});
 var yr=null;M.weeks.forEach(function(d,i){var y=d.slice(0,4);if(y!==yr){yr=y;txt(x,y,X(i),h-6,DIM,'10px Consolas,monospace');x.strokeStyle=LINE;x.beginPath();x.moveTo(X(i),pt);x.lineTo(X(i),pt+ih);x.stroke()}});
 function path(arr,col,wd,dash){x.strokeStyle=col;x.lineWidth=wd;x.setLineDash(dash||[]);x.beginPath();var on=false;arr.forEach(function(v,i){if(v==null){on=false;return}if(on)x.lineTo(X(i),Y(v));else{x.moveTo(X(i),Y(v));on=true}});x.stroke();x.setLineDash([])}
 path(c.othPct,'rgba(143,184,255,.7)',1.2,[4,3]);
 var g=x.createLinearGradient(0,pt,0,pt+ih);g.addColorStop(0,'rgb('+JADE+')');g.addColorStop(Math.max(0,Math.min(1,(hi)/(hi-lo))),GOLDL);g.addColorStop(1,'rgb('+CRIM+')');
 path(c.pct,g,2);
 var hw=wk(),cx=X(hw);x.strokeStyle=GOLDL;x.lineWidth=1;x.beginPath();x.moveTo(cx,pt);x.lineTo(cx,pt+ih);x.stroke();
 if(c.pct[hw]!=null){x.fillStyle=GOLDL;x.shadowColor=GOLD;x.shadowBlur=reduce?0:12;x.beginPath();x.arc(cx,Y(c.pct[hw]),4,0,7);x.fill();x.shadowBlur=0}
 txt(x,M.specName[c.report],pl+6,pt+10,GOLDL,'10.5px Inter,system-ui');txt(x,'- - '+M.otherName[c.report],pl+6,pt+24,'rgba(143,184,255,.85)','10.5px Inter,system-ui');
 GEO.line={pl:pl,iw:iw,n:n};
}
/* Both trader groups at week w: long, short, net and their changes (what the old Ninja Flow table showed). */
function groupRows(c,w){
 function d(a,k){return w-k>=0&&a[w]!=null&&a[w-k]!=null?a[w]-a[w-k]:null}
 function net(l,s,i){return i>=0&&l[i]!=null&&s[i]!=null?l[i]-s[i]:null}
 function dn(l,s,k){var a=net(l,s,w),b=net(l,s,w-k);return a!=null&&b!=null?a-b:null}
 function row(name,l,s){return {name:name,long:l[w],short:s[w],dLong:d(l,1),dShort:d(s,1),net:net(l,s,w),dNet1:dn(l,s,1),dNet4:dn(l,s,4)}}
 return [row(M.specName[c.report],c.sl,c.ss),row(M.otherName[c.report],c.ol,c.os)];
}
function groupTable(){
 var host=D.getElementById('ps-groups-table'),c=cur();if(!host||!c)return;var R=groupRows(c,wk());
 function td(v,sign){var e=D.createElement('td');e.textContent=sign&&v>0?'+'+int(v):int(v);if(sign&&v!=null)e.className=v>0?'up':v<0?'dn':'';return e}
 host.replaceChildren();R.forEach(function(r){var tr=D.createElement('tr'),n=D.createElement('td');n.textContent=r.name;tr.appendChild(n);
  [[r.long],[r.short],[r.dLong,1],[r.dShort,1],[r.net,1],[r.dNet1,1],[r.dNet4,1]].forEach(function(q){tr.appendChild(td(q[0],q[1]))});host.appendChild(tr)});
}
function detailHead(){
 groupTable();
 var el=D.getElementById('ps-detail-head'),ls=D.getElementById('ps-ls'),c=cur();if(!el||!c)return;if(W.ZafaLinks)W.ZafaLinks.fill(D.getElementById('ps-links'),'cftc',c.sym);var w=wk();
 var v=c.pct[w],p=c.pr[w];
 el.innerHTML='<small>'+esc(c.group)+' · '+esc(c.sym)+' · '+esc(M.specName[c.report])+'</small><h2>'+esc(c.name)+'</h2><div class="big '+(v>=0?'up':'dn')+'">'+num(v,1,true)+'%</div>'+
  '<div class="sub">'+esc(dlabel(M.weeks[w]))+' · percentila 3 ani <b>'+(p==null?'—':p)+'</b> ('+esc(pword(p,v))+') · Δ1 <b>'+num(chg(c,w,1),1,true)+' pp</b> · Δ4 <b>'+num(chg(c,w,4),1,true)+' pp</b> · net <b>'+int(c.net[w])+'</b> · OI '+int(c.oi[w])+'</div>';
 function bar(l,s,label){var t=(l||0)+(s||0),pl=t?100*(l||0)/t:50;return '<div>'+esc(label)+'<span class="bar"><i class="l" data-w="'+pl.toFixed(1)+'"></i><i class="s" data-w="'+(100-pl).toFixed(1)+'"></i></span>long '+int(l)+' · short '+int(s)+'</div>'}
 ls.innerHTML=bar(c.sl[w],c.ss[w],M.specName[c.report])+bar(c.ol[w],c.os[w],M.otherName[c.report]);
 Array.prototype.forEach.call(ls.querySelectorAll('.bar i'),function(i){i.style.width=i.getAttribute('data-w')+'%'});
}

/* ---------- scatter ---------- */
var dots={};
function scatterTargets(){var w=wk(),out={};list().forEach(function(c){var p=c.pr[w],d=chg(c,w,4);if(p!=null&&d!=null)out[c.sym]={p:p,d:d,c:c}});return out}
function drawScatter(anim){
 var f=fit(D.getElementById('ps-scatter'));if(!f)return false;var x=f.x,w=f.w,h=f.h,T=scatterTargets(),pl=36,pr=10,pt=12,pb=22,iw=w-pl-pr,ih=h-pt-pb;
 var keys=Object.keys(T),lim=4;keys.forEach(function(k){lim=Math.max(lim,Math.abs(T[k].d))});lim=Math.ceil(lim*1.1);
 var X=function(p){return pl+iw*p/100},Y=function(d){return pt+ih*(1-(d+lim)/(2*lim))};
 x.fillStyle='rgba(224,100,95,.05)';x.fillRect(pl,pt,iw*.1,ih);x.fillStyle='rgba(115,219,179,.05)';x.fillRect(pl+iw*.9,pt,iw*.1,ih);
 x.strokeStyle=LINE;x.lineWidth=1;x.beginPath();x.moveTo(pl,Y(0));x.lineTo(w-pr,Y(0));x.moveTo(X(50),pt);x.lineTo(X(50),pt+ih);x.stroke();
 [0,10,50,90,100].forEach(function(p){txt(x,String(p),X(p),h-6,DIM,'10px Consolas,monospace','center')});
 [-lim,0,lim].forEach(function(d){txt(x,num(d,0,true),pl-4,Y(d),DIM,'10px Consolas,monospace','right','middle')});
 txt(x,'extrem short (p≤10)',pl+4,pt+10,'rgba(224,100,95,.8)','10px Inter,system-ui');txt(x,'extrem long (p≥90)',w-pr-4,pt+10,'rgba(115,219,179,.8)','10px Inter,system-ui','right');
 var moving=false,hits=[],boxes=[];
 keys.forEach(function(k){var t=T[k],d=dots[k];if(!d||!anim||reduce){d=dots[k]={p:t.p,d:t.d}}else{d.p+=(t.p-d.p)*.22;d.d+=(t.d-d.d)*.22;if(Math.abs(t.p-d.p)>.05||Math.abs(t.d-d.d)>.01)moving=true;else{d.p=t.p;d.d=t.d}}});
 Object.keys(dots).forEach(function(k){if(!T[k])delete dots[k]});
 var sorted=keys.slice().sort(function(a){return a===S.sel?1:0});
 sorted.forEach(function(k){
  var t=T[k],d=dots[k],px=X(d.p),py=Y(d.d),sel=k===S.sel,hov=k===S.hover,col=GCOL[t.c.group];
  x.globalAlpha=sel||hov?1:.82;x.fillStyle=col;
  if(sel&&!reduce){x.shadowColor=GOLDL;x.shadowBlur=16}
  x.beginPath();x.arc(px,py,sel?6:hov?5:3.6,0,7);x.fill();x.shadowBlur=0;x.globalAlpha=1;
  if(sel){x.strokeStyle=GOLDL;x.lineWidth=1.2;x.beginPath();x.arc(px,py,10,0,7);x.stroke()}
  if(sel||hov||t.p>=93||t.p<=7||Math.abs(t.d)>=lim*.6){x.font='10.5px Consolas,monospace';var tw=x.measureText(k).width,right=px+8+tw>w-pr,lx=right?px-8-tw:px+8,ly=Math.max(pt+22,py-6),bx={a:lx-2,b:ly-11,c:lx+tw+2,d:ly+3},hit=boxes.some(function(o){return bx.a<o.c&&o.a<bx.c&&bx.b<o.d&&o.b<bx.d});
   if(sel||hov||!hit){boxes.push(bx);txt(x,k,lx,ly,sel?GOLDL:'#c8d2ce','10.5px Consolas,monospace')}}
  hits.push({sym:k,x:px,y:py});
 });
 if(!keys.length)txt(x,'Nu sunt destule date pentru săptămâna aleasă',w/2,h/2,DIM,'12px Inter','center');
 GEO.scatter=hits;return moving;
}

/* ---------- flows ---------- */
function drawFlows(){
 var f=fit(D.getElementById('ps-flows'));if(!f)return;var x=f.x,w=f.w,h=f.h,wi=wk();
 var L=list().map(function(c){return {c:c,d:chg(c,wi,1)}}).filter(function(o){return o.d!=null}).sort(function(a,b){return b.d-a.d});
 var pt=8,pb=30,pl=58,ih=h-pt-pb,lim=1;L.forEach(function(o){lim=Math.max(lim,Math.abs(o.d))});var bw=(w-pl)/Math.max(1,L.length),zero=pt+ih/2,hits=[];
 x.strokeStyle=LINE;x.beginPath();x.moveTo(pl,zero);x.lineTo(w,zero);x.stroke();
 L.forEach(function(o,i){
  var bh=(o.d/lim)*(ih/2),bx=pl+i*bw+bw*.18,ww=Math.max(2,bw*.64),sel=o.c.sym===S.sel,hov=o.c.sym===S.hover;
  x.fillStyle=o.d>=0?'rgba('+JADE+','+(sel||hov?1:.75)+')':'rgba('+CRIM+','+(sel||hov?1:.75)+')';
  x.fillRect(bx,o.d>=0?zero-bh:zero,ww,Math.abs(bh)||1);
  if(sel){x.strokeStyle=GOLDL;x.lineWidth=1.2;x.strokeRect(bx-2,Math.min(zero,zero-bh)-2,ww+4,Math.abs(bh)+4)}
  if(bw>=18||sel)txt(x,o.c.sym,bx+ww/2,h-14,sel?GOLDL:'#9aaba4',(bw<26?'9px ':'10px ')+'Consolas,monospace','center');
  hits.push({sym:o.c.sym,x0:pl+i*bw,x1:pl+(i+1)*bw,d:o.d});
 });
 txt(x,'+'+num(lim,1)+' pp',2,pt+8,DIM,'10px Consolas,monospace');txt(x,'0',2,zero,DIM,'10px Consolas,monospace','left','middle');txt(x,'−'+num(lim,1)+' pp',2,h-pb+2,DIM,'10px Consolas,monospace');
 GEO.flows=hits;
}

/* ---------- small multiples ---------- */
function drawMulti(){
 var f=fit(D.getElementById('ps-multi'));if(!f)return;var x=f.x,w=f.w,h=f.h,L=list(),n=M.weeks.length,hw=wk();
 var cols=Math.max(2,Math.min(8,Math.floor(w/180))),rows=Math.ceil(L.length/cols),cw=w/cols,ch=h/Math.max(1,rows),cells=[];
 L.forEach(function(c,i){
  var cx=(i%cols)*cw,cy=Math.floor(i/cols)*ch,pl=cx+8,pt=cy+26,iw=cw-16,ih=ch-36,sel=c.sym===S.sel,hov=c.sym===S.hover;
  var lo=Infinity,hi=-Infinity;c.pct.forEach(function(v){if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v)}});if(!isFinite(lo))return;
  lo=Math.min(lo,0);hi=Math.max(hi,0);var pad=(hi-lo)*.08||1;lo-=pad;hi+=pad;
  var X=function(k){return pl+iw*k/(n-1)},Y=function(v){return pt+ih*(1-(v-lo)/(hi-lo))};
  x.fillStyle=sel?'rgba(216,178,116,.07)':hov?'rgba(255,255,255,.035)':'rgba(255,255,255,.012)';x.fillRect(cx+2,cy+2,cw-4,ch-4);
  if(sel){x.strokeStyle=GOLD;x.lineWidth=1;x.strokeRect(cx+2.5,cy+2.5,cw-5,ch-5)}
  x.fillStyle='rgba(255,255,255,.05)';x.beginPath();for(var k=0;k<n;k++){var v=c.hi[k];if(v==null)continue;x.lineTo(X(k),Y(v))}for(k=n-1;k>=0;k--){v=c.lo[k];if(v==null)continue;x.lineTo(X(k),Y(v))}x.fill();
  x.strokeStyle=LINE;x.beginPath();x.moveTo(pl,Y(0));x.lineTo(pl+iw,Y(0));x.stroke();
  var on=false;x.lineWidth=sel?1.8:1.2;x.strokeStyle=GCOL[c.group];x.beginPath();c.pct.forEach(function(v,k){if(v==null){on=false;return}if(on)x.lineTo(X(k),Y(v));else{x.moveTo(X(k),Y(v));on=true}});x.stroke();
  var cxl=X(hw);x.strokeStyle='rgba(241,213,157,.75)';x.lineWidth=1;x.beginPath();x.moveTo(cxl,pt);x.lineTo(cxl,pt+ih);x.stroke();
  if(c.pct[hw]!=null){x.fillStyle=GOLDL;x.beginPath();x.arc(cxl,Y(c.pct[hw]),2.6,0,7);x.fill()}
  txt(x,c.sym,cx+10,cy+17,sel?GOLDL:IVORY,'600 11px Consolas,monospace');
  if(cw>150)txt(x,c.name,cx+10+x.measureText(c.sym).width+8,cy+17,'#7f8f89','10.5px Inter,system-ui');
  txt(x,num(c.pct[hw],1,true)+'%',cx+cw-10,cy+17,signCol(c.pct[hw]),'11px Consolas,monospace','right');
  cells.push({sym:c.sym,x0:cx,y0:cy,x1:cx+cw,y1:cy+ch,pl:pl,iw:iw});
 });
 GEO.multi={cells:cells,n:n};
}

/* ---------- sparkline for hero ---------- */
function spark(cv,c,w0){
 var f=fit(cv);if(!f)return;var x=f.x,w=f.w,h=f.h,a=Math.max(0,w0-51),lo=Infinity,hi=-Infinity;
 for(var i=a;i<=w0;i++){var v=c.pct[i];if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v)}}if(!isFinite(lo))return;if(hi===lo){hi+=1;lo-=1}
 var X=function(i){return w*(i-a)/Math.max(1,w0-a)},Y=function(v){return 2+(h-4)*(1-(v-lo)/(hi-lo))};
 x.strokeStyle=c.pct[w0]>=0?'rgb('+JADE+')':'rgb('+CRIM+')';x.lineWidth=1.4;x.beginPath();for(i=a;i<=w0;i++){v=c.pct[i];if(v!=null)x.lineTo(X(i),Y(v))}x.stroke();
 x.fillStyle=GOLDL;x.beginPath();x.arc(X(w0)-2,Y(c.pct[w0]),2.4,0,7);x.fill();
}

/* ---------- DOM panels ---------- */
function heroes(){
 var el=D.getElementById('ps-heroes');if(!el)return;var w=S.week;
 var L=list().filter(function(c){return c.pr[w]!=null}).sort(function(a,b){return Math.abs(b.pr[w]-50)-Math.abs(a.pr[w]-50)||Math.abs(chg(b,w,1)||0)-Math.abs(chg(a,w,1)||0)}).slice(0,6);
 el.innerHTML='';
 L.forEach(function(c){
  var b=D.createElement('button');b.type='button';b.className='ps-hero';b.setAttribute('aria-pressed',c.sym===S.sel?'true':'false');
  var p=c.pr[w],v=c.pct[w];
  b.innerHTML='<small>'+esc(c.group)+' · '+esc(c.sym)+'</small><strong>'+esc(c.name)+'</strong><span class="v '+(v>=0?'up':'dn')+'">'+num(v,1,true)+'%</span><canvas aria-hidden="true"></canvas><div class="ps-pbar"><i></i></div><div class="p">p'+p+' · '+esc(pword(p,v))+'</div>';
  b.setAttribute('aria-label',c.name+': '+num(v,1,true)+'% din OI, percentila '+p+', '+pword(p,v));
  b.querySelector('.ps-pbar i').style.left='calc('+p+'% - 1px)';
  b.addEventListener('click',function(){select(c.sym)});
  b.addEventListener('mouseenter',function(){S.hover=c.sym;draw()});b.addEventListener('mouseleave',function(){S.hover=null;draw()});
  el.appendChild(b);spark(b.querySelector('canvas'),c,w);
 });
}
function chips(){
 var el=D.getElementById('ps-chips');if(!el)return;var w=last(),all=M.contracts.filter(function(c){return c.pr[w]!=null});if(!all.length){el.innerHTML='';return}
 var hi=all.slice().sort(function(a,b){return b.pr[w]-a.pr[w]||b.pct[w]-a.pct[w]})[0],lo=all.slice().sort(function(a,b){return a.pr[w]-b.pr[w]||a.pct[w]-b.pct[w]})[0];
 var fl=all.filter(function(c){return chg(c,w,1)!=null}).sort(function(a,b){return Math.abs(chg(b,w,1))-Math.abs(chg(a,w,1))})[0];
 var items=[['',M.contracts.length+' piețe',null],['Extrem long ',hi.sym+' p'+hi.pr[w],hi.sym],['Extrem short ',lo.sym+' p'+lo.pr[w],lo.sym]];
 if(fl)items.push(['Flux maxim ',fl.sym+' '+num(chg(fl,w,1),1,true)+' pp',fl.sym]);
 el.innerHTML='';items.forEach(function(it){var b=D.createElement('button');b.type='button';b.className='ps-chip';b.innerHTML=esc(it[0])+'<b>'+esc(it[1])+'</b>';if(it[2])b.addEventListener('click',function(){select(it[2],last())});else b.disabled=true;el.appendChild(b)});
}
function tape(){
 var el=D.getElementById('ps-tape-run');if(!el)return;var w=last(),items=[];
 M.contracts.forEach(function(c){var p=c.pr[w],d=chg(c,w,1);if(p==null)return;
  if(p>=90||p<=10)items.push({c:c,s:Math.abs(p-50)+20,t:c.name+' · p'+p+' · '+pword(p,c.pct[w]),cls:p>=90?'up':'dn'});
  if(d!=null&&Math.abs(d)>=2)items.push({c:c,s:Math.abs(d)*6,t:c.name+' · '+num(d,1,true)+' pp într-o săptămână',cls:d>=0?'up':'dn'})});
 items.sort(function(a,b){return b.s-a.s});items=items.slice(0,14);
 if(!items.length){el.textContent='Nicio piață la extreme în ultimul raport ('+dlabel(M.asOf)+').';return}
 el.innerHTML='';[0,1].forEach(function(r){items.forEach(function(it){var b=D.createElement('button');b.type='button';b.className=it.cls;b.textContent='◆ '+it.c.sym+'  '+it.t;if(r)b.setAttribute('aria-hidden','true'),b.tabIndex=-1;b.addEventListener('click',function(){select(it.c.sym,last())});el.appendChild(b)})});
}
function groupsUi(){
 var el=D.getElementById('ps-groups');if(!el)return;el.innerHTML='';
 ['Toate'].concat(GROUPS).forEach(function(g){
  if(g!=='Toate'&&!M.contracts.some(function(c){return c.group===g}))return;
  var b=D.createElement('button');b.type='button';b.className='ps-btn';b.setAttribute('aria-pressed',S.group===g?'true':'false');b.setAttribute('data-group',g);
  b.textContent=g==='Toate'?'Toate · '+M.contracts.length:g;if(g!=='Toate'){var i=D.createElement('i');i.className='ps-dot';i.style.cssText='';i.style.display='inline-block';i.style.width='7px';i.style.height='7px';i.style.borderRadius='50%';i.style.marginRight='6px';i.style.background=GCOL[g];b.insertBefore(i,b.firstChild)}
  b.addEventListener('click',function(){setGroup(g)});el.appendChild(b);
 });
}
function table(){
 var el=D.getElementById('ps-table');if(!el||el.hidden)return;var w=wk();
 var h='<div class="ps-table-wrap"><table><caption class="ps-sr">Poziționare la '+esc(dlabel(M.weeks[w]))+'</caption><thead><tr><th>Piață</th><th>Grupă</th><th>Net % OI</th><th>Percentilă 3 ani</th><th>Δ 1 săpt</th><th>Δ 4 săpt</th><th>Net contracte</th><th>OI</th></tr></thead><tbody>';
 list().forEach(function(c){var d1=chg(c,w,1),d4=chg(c,w,4),v=c.pct[w];
  h+='<tr data-sym="'+esc(c.sym)+'" aria-selected="'+(c.sym===S.sel)+'"><td><button type="button">'+esc(c.sym)+' · '+esc(c.name)+'</button></td><td>'+esc(c.group)+'</td><td class="'+(v>=0?'up':'dn')+'">'+num(v,1,true)+'%</td><td>'+(c.pr[w]==null?'—':c.pr[w])+'</td><td class="'+(d1>=0?'up':'dn')+'">'+num(d1,1,true)+'</td><td class="'+(d4>=0?'up':'dn')+'">'+num(d4,1,true)+'</td><td>'+int(c.net[w])+'</td><td>'+int(c.oi[w])+'</td></tr>'});
 el.innerHTML=h+'</tbody></table></div>';
 Array.prototype.forEach.call(el.querySelectorAll('tr[data-sym]'),function(tr){tr.addEventListener('click',function(){select(tr.getAttribute('data-sym'))})});
}
function live(){
 var el=D.getElementById('ps-live');if(!el)return;var age=(Date.now()-Date.parse(M.asOf+'T00:00:00Z'))/864e5;
 el.classList.toggle('stale',age>12);el.querySelector('span').textContent='Raport CFTC · poziții din '+dlabel(M.asOf)+(age>12?' · ultimul raport disponibil':'');
}
function syncDom(){
 if(!M)return;var r=D.getElementById('ps-week');if(r){r.max=String(last());r.value=String(S.week)}
 var o=D.getElementById('ps-week-label');if(o)o.textContent=dlabel(M.weeks[S.week]);
 Array.prototype.forEach.call(D.querySelectorAll('#ps-groups .ps-btn'),function(b){b.setAttribute('aria-pressed',b.getAttribute('data-group')===S.group?'true':'false')});
 heroes();writeHash();
}

/* ---------- draw loop ---------- */
var raf=0,animating=false;
function draw(anim){
 if(!M)return;if(raf)return;
 raf=(W.requestAnimationFrame||function(f){return setTimeout(f,16)})(function(){
  raf=0;drawHeat();drawLine();detailHead();drawFlows();drawSurf();drawMulti();table();
  var mv=drawScatter(true);if(mv&&!reduce){draw()}
 });
}

/* ---------- 3D relief: market x week x percentile (shared ZafaSurface) ---------- */
var SURF=null;
function surfRows(){var L=last(),out=[];for(var i=L%2;i<=L;i+=2)out.push(i);return out}
function drawSurf(){
 var cv=D.getElementById('ps-surf');if(!cv||!W.ZafaSurface||!M)return;
 if(!SURF)SURF=W.ZafaSurface.create(cv,{yaw:-.5,pitch:.6,z:.55,base:.56,color:W.ZafaSurface.div,
  rows:function(){return surfRows().length},cols:function(){return list().length},
  val:function(k,j){var c=list()[j];return c?c.pr[surfRows()[k]]:null},
  range:function(){return [0,100]},sig:function(){return S.group},
  cursor:function(){var R=surfRows(),L=list(),j=-1;L.forEach(function(c,i){if(c.sym===S.sel)j=i});return {k:(wk()-R[0])/2,j:j}},
  mark:function(k,j,v){var c=list()[j];return c?c.sym+' · p'+(v==null?'—':Math.round(v))+' · '+dlabel(M.weeks[surfRows()[k]]):''},
  colTicks:function(){var L=list(),by={},out=[];L.forEach(function(c,i){(by[c.group]=by[c.group]||[]).push(i)});Object.keys(by).forEach(function(g){var a=by[g];out.push({j:a[a.length>>1],text:g,color:GCOL[g]})});return L.length>12?out:L.map(function(c,i){return {j:i,text:c.sym}})},
  rowTicks:function(){var R=surfRows();return [0,R.length>>1,R.length-1].map(function(k){return {k:k,text:String(M.weeks[R[k]]).slice(0,7)}})},
  note:function(){return 'percentila 0 – 100 · sus = cel mai long din 3 ani'},
  pick:function(k,j){var c=list()[j];if(c)select(c.sym,surfRows()[k])}});
 SURF.draw();
}
/* ---------- interaction ---------- */
var tip=null;
function showTip(ev,html){if(!tip)return;tip.innerHTML=html;tip.hidden=false;var r=tip.getBoundingClientRect(),x=ev.clientX+14,y=ev.clientY+14;if(x+r.width>W.innerWidth-8)x=ev.clientX-r.width-14;if(y+r.height>W.innerHeight-8)y=ev.clientY-r.height-14;tip.style.left=x+'px';tip.style.top=y+'px'}
function hideTip(){if(tip)tip.hidden=true}
function rel(ev,cv){var r=cv.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top}}
function tipFor(c,w){var p=c.pr[w];return '<b>'+esc(c.sym)+' · '+esc(c.name)+'</b><br>'+esc(dlabel(M.weeks[w]))+'<br>Net: '+num(c.pct[w],1,true)+'% din OI ('+int(c.net[w])+')<br>Percentilă 3 ani: '+(p==null?'—':p)+' · '+esc(pword(p,c.pct[w]))+'<br>Δ1: '+num(chg(c,w,1),1,true)+' pp · Δ4: '+num(chg(c,w,4),1,true)+' pp'}
function byS(sym){for(var i=0;i<M.contracts.length;i++)if(M.contracts[i].sym===sym)return M.contracts[i];return null}
function bind(id,move,click){
 var cv=D.getElementById(id);if(!cv)return;
 cv.addEventListener('pointermove',function(ev){if(!M)return;var p=rel(ev,cv),r=move(p);if(r){S.hover=r.sym||null;S.hoverWeek=r.week!=null?r.week:null;showTip(ev,tipFor(byS(r.sym),r.week!=null?r.week:S.week));cv.style.cursor='pointer'}else{S.hover=null;S.hoverWeek=null;hideTip();cv.style.cursor='crosshair'}draw()});
 cv.addEventListener('pointerleave',function(){S.hover=null;S.hoverWeek=null;hideTip();draw()});
 cv.addEventListener('click',function(ev){if(!M)return;var r=move(rel(ev,cv));if(r){S.hoverWeek=null;select(r.sym,r.week)}});
}
function wire(){
 tip=D.getElementById('ps-tip');
 bind('ps-heat',function(p){var h=heatHit(p.x,p.y);return h?{sym:h.sym,week:h.week}:null});
 bind('ps-line',function(p){var g=GEO.line;if(!g)return null;var k=Math.round((p.x-g.pl)/g.iw*(g.n-1));if(k<0||k>=g.n)return null;return {sym:S.sel,week:k}});
 bind('ps-scatter',function(p){var best=null,bd=18*18;(GEO.scatter||[]).forEach(function(d){var q=(d.x-p.x)*(d.x-p.x)+(d.y-p.y)*(d.y-p.y);if(q<bd){bd=q;best=d}});return best?{sym:best.sym,week:null}:null});
 bind('ps-flows',function(p){var r=null;(GEO.flows||[]).forEach(function(b){if(p.x>=b.x0&&p.x<b.x1)r=b});return r?{sym:r.sym,week:null}:null});
 bind('ps-multi',function(p){var g=GEO.multi;if(!g)return null;var r=null;g.cells.forEach(function(c){if(p.x>=c.x0&&p.x<c.x1&&p.y>=c.y0&&p.y<c.y1)r=c});if(!r)return null;var k=Math.round((p.x-r.pl)/r.iw*(g.n-1));return {sym:r.sym,week:k>=0&&k<g.n?k:null}});
 var range=D.getElementById('ps-week');if(range)range.addEventListener('input',function(){play(false);setWeek(+range.value)});
 var on=function(id,f){var e=D.getElementById(id);if(e)e.addEventListener('click',f)};
 on('ps-play',function(){play(!S.playing)});on('ps-prev',function(){play(false);setWeek(S.week-1)});on('ps-next',function(){play(false);setWeek(S.week+1)});on('ps-latest',function(){play(false);setWeek(last())});
 on('ps-table-toggle',function(){var t=D.getElementById('ps-table'),b=D.getElementById('ps-table-toggle');t.hidden=!t.hidden;b.setAttribute('aria-expanded',String(!t.hidden));b.textContent=t.hidden?'Arată tabelul':'Ascunde tabelul';table()});
 D.addEventListener('keydown',function(ev){
  if(!M)return;var tg=ev.target&&ev.target.tagName;if(tg==='INPUT'||tg==='SELECT'||tg==='TEXTAREA')return;
  if(ev.key==='ArrowLeft'){play(false);setWeek(S.week-1);ev.preventDefault()}
  else if(ev.key==='ArrowRight'){play(false);setWeek(S.week+1);ev.preventDefault()}
  else if(ev.key==='ArrowUp'||ev.key==='ArrowDown'){var L=list(),i=L.findIndex(function(c){return c.sym===S.sel});if(i<0)i=0;i=(i+(ev.key==='ArrowDown'?1:-1)+L.length)%L.length;select(L[i].sym);ev.preventDefault()}
  else if(ev.key==='p'||ev.key==='P'){play(!S.playing)}
  else if(ev.key==='Escape'){play(false);hideTip()}
 });
 var t=0;W.addEventListener('resize',function(){clearTimeout(t);t=setTimeout(function(){draw();heroes()},120)});
}

/* ---------- sky ---------- */
function sky(){
 var cv=D.getElementById('ps-sky');if(!cv||!cv.getContext)return;var stars=[],x=null,w=0,h=0;
 function size(){var f=fit(cv);if(!f)return;x=f.x;w=f.w;h=f.h;stars=[];for(var i=0;i<Math.round(w*h/5200);i++){var s=(i*9301+49297)%233280/233280,t=(i*4447+1301)%100000/100000,u=(i*7919+17)%1000/1000;stars.push({x:s*w,y:t*h,r:.3+u*1.1,a:.25+u*.6,ph:u*6.28})}}
 function frame(ts){if(!x)return;x.clearRect(0,0,w,h);stars.forEach(function(s){var a=reduce?s.a:s.a*(.65+.35*Math.sin(ts/1400+s.ph));x.fillStyle='rgba(242,236,220,'+a.toFixed(3)+')';x.beginPath();x.arc(s.x,s.y,s.r,0,7);x.fill()});if(!reduce&&!D.hidden)W.requestAnimationFrame(frame)}
 size();frame(0);W.addEventListener('resize',function(){size();frame(0)});D.addEventListener('visibilitychange',function(){if(!D.hidden&&!reduce)W.requestAnimationFrame(frame)});
}

/* ---------- boot ---------- */
function fail(msg){
 var l=D.getElementById('ps-live');if(l){l.classList.add('stale');l.querySelector('span').textContent=msg}
 ['ps-heroes','ps-detail-head'].forEach(function(id){var e=D.getElementById(id);if(e)e.innerHTML='<p class="ps-empty">'+esc(msg)+'</p>'});
}
function load(){
 var ctl=W.AbortController?new AbortController():null,to=setTimeout(function(){if(ctl)ctl.abort()},15000);
 return W.fetch('./data/positioning.json',{cache:'no-store',signal:ctl&&ctl.signal}).then(function(r){clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
}
function start(raw){
 M=model(raw);if(!M||!M.contracts.length){fail('Datele CFTC sunt indisponibile acum. Nu afișăm valori inventate.');return}
 S.week=last();S.sel=(M.contracts.filter(function(c){return c.sym==='NQ'})[0]||M.contracts[0]).sym;readHash();if(W.addEventListener)W.addEventListener('hashchange',function(){readHash();syncDom();draw()});
 groupsUi();chips();tape();live();syncDom();draw();
}
var api={groupRows:groupRows,model:model,stats:stats,chg:chg,heatColor:heatColor,pword:pword,num:num,state:S,select:select,setWeek:setWeek,setGroup:setGroup,play:play,
 get data(){return M},list:list,start:start};
W.ZafaPositioning=api;
function boot(){sky();wire();if(!W.fetch){fail('Browserul nu poate încărca datele.');return}load().then(start).catch(function(){fail('Datele CFTC nu au putut fi încărcate. Nu afișăm valori inventate.')})}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
