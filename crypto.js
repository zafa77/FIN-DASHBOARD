/* ZAFA Crypto Terminal: CoinLore top 100 (treemap, momentum scatter, breadth, table) and the alternative.me
   Fear & Greed history. One selected coin links every panel. Reads only ./data/crypto.json. */
(function(){
'use strict';
var W=window,D=document;
var MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
var GOLD='#d8b274',GOLDL='#f1d59d',IVORY='#f2ecdc',DIM='#6d7d77',MUTED='#9aaba4',JADE='#73dbb3',CRIM='#e0645f',LINE='rgba(255,255,255,.08)';
var SCALE={'1h':3,'24h':10,'7d':25},PERL={'1h':'1 oră','24h':'24 de ore','7d':'7 zile'};
var ZONES=[[0,25,'#e0645f','Frică extremă'],[25,45,'#f0a94b','Frică'],[45,55,'#d8b274','Neutru'],[55,75,'#a9d98f','Lăcomie'],[75,101,'#73dbb3','Lăcomie extremă']];
var reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
var R=null,S={per:'24h',size:'mcap',stable:false,sel:'BTC',sortK:'rank',sortD:1,q:'',hoverFng:null},tip=null,geo={};

/* ---------- helpers ---------- */
function grp(s){return s.replace(/\B(?=(\d{3})+(?!\d))/g,'.')}
function num(v,d,sign){if(v==null||!isFinite(v))return '—';var a=Math.abs(v).toFixed(d==null?0:d).split('.');var s=grp(a[0])+(a[1]?','+a[1]:'');return (v<0?'−':v>0&&sign?'+':'')+s}
function money(v){if(v==null||!isFinite(v))return '—';var a=Math.abs(v);if(a>=1e12)return num(v/1e12,2)+' tril. $';if(a>=1e9)return num(v/1e9,1)+' mld. $';if(a>=1e6)return num(v/1e6,1)+' mil. $';return num(v,0)+' $'}
function price(v){if(v==null||!isFinite(v))return '—';var a=Math.abs(v),d=a>=1000?0:a>=1?2:a>=.01?4:6;return num(v,d)+' $'}
function pct(v,d){return v==null||!isFinite(v)?'—':num(v,d==null?1:d,true)+'%'}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function T(iso){var p=String(iso).split('-');return Date.UTC(+p[0],(+p[1]||1)-1,+p[2]||1)}
function dlabel(t){var d=new Date(t);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()}
function hm(iso){var d=new Date(iso);return isNaN(d)?'':String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')+' UTC'}
function fit(cv){
 if(!cv)return null;var r=cv.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1);
 var w=Math.max(10,Math.round(r.width)),h=Math.max(10,Math.round(r.height));
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 var x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);return {x:x,w:w,h:h};
}
function rel(ev,cv){var r=cv.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top}}
function showTip(ev,html){if(!tip)return;tip.innerHTML=html;tip.hidden=false;var r=tip.getBoundingClientRect(),x=ev.clientX+14,y=ev.clientY+14;if(x+r.width>W.innerWidth-8)x=ev.clientX-r.width-14;if(y+r.height>W.innerHeight-8)y=ev.clientY-r.height-14;tip.style.left=x+'px';tip.style.top=y+'px'}
function hideTip(){if(tip)tip.hidden=true}
function zone(v){for(var i=0;i<ZONES.length;i++)if(v>=ZONES[i][0]&&v<ZONES[i][1])return ZONES[i];return ZONES[2]}
function mix(a,b,t){var A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);function c(s){return Math.round(((A>>s)&255)*(1-t)+((B>>s)&255)*t)}return 'rgb('+c(16)+','+c(8)+','+c(0)+')'}
function chCol(v){if(v==null||!isFinite(v))return '#1a2220';var t=Math.min(1,Math.abs(v)/SCALE[S.per]);t=Math.pow(t,.7);return mix('#141c1a',v>=0?'#2f9e76':'#c2473f',.18+.82*t)}
function chOf(c,per){per=per||S.per;return per==='1h'?c.c1:per==='7d'?c.c7:c.c24}

/* ---------- model ---------- */
function squarify(vals,x,y,w,h){
 var out=[],tot=0,i;for(i=0;i<vals.length;i++)tot+=vals[i];if(!tot)return out;
 var areas=vals.map(function(v){return v/tot*w*h});
 function worst(row,s){var sum=0,mx=0,mn=Infinity;row.forEach(function(a){sum+=a;if(a>mx)mx=a;if(a<mn)mn=a});return Math.max(s*s*mx/(sum*sum),sum*sum/(s*s*mn))}
 i=0;while(i<areas.length){
  var sh=Math.min(w,h),row=[areas[i]],j=i+1,wv=worst(row,sh);
  while(j<areas.length){var r2=row.concat([areas[j]]),w2=worst(r2,sh);if(w2>wv)break;row=r2;wv=w2;j++}
  var s=row.reduce(function(a,b){return a+b},0);
  if(w>=h){var cw=s/h,yy=y;row.forEach(function(a){var hh=a/cw;out.push({x:x,y:yy,w:cw,h:hh});yy+=hh});x+=cw;w-=cw}
  else{var rh=s/w,xx=x;row.forEach(function(a){var ww=a/rh;out.push({x:xx,y:y,w:ww,h:rh});xx+=ww});y+=rh;h-=rh}
  i=j;
 }
 return out;
}
function model(raw){
 var s=raw&&raw.sections;if(!s||!s.coins||!Array.isArray(s.coins.rows)||!s.coins.rows.length)return null;
 var coins=s.coins.rows.map(function(r){return {rank:r[0],sym:r[1],name:r[2],price:r[3],c1:r[4],c24:r[5],c7:r[6],mcap:r[7],vol:r[8],circ:r[9],max:r[10],stable:!!r[11],copy:r[11]===2,slug:r[12],turn:r[7]?r[8]/r[7]:null}});
 var by={};coins.forEach(function(c){by[c.sym]=c});
 var hist={};if(s.history&&Array.isArray(s.history.items))s.history.items.forEach(function(h){if(h&&Array.isArray(h.dates)&&Array.isArray(h.values)&&h.dates.length===h.values.length&&h.dates.length>30)hist[h.sym]={t:h.dates.map(T),v:h.values}});
 var f=s.fng&&Array.isArray(s.fng.dates)?{t:s.fng.dates.map(T),v:s.fng.values,dates:s.fng.dates}:null;
 return {raw:raw,s:s,hist:hist,coins:coins,by:by,market:s.market||null,fng:f,snaps:raw.snapshots||[],errors:raw.errors||{}};
}
function live(){return R.coins.filter(function(c){return S.stable||!c.stable})}
function sel(){return R.by[S.sel]||R.coins[0]}
function breadth(per){
 var L=R.coins.filter(function(c){return !c.stable&&chOf(c,per)!=null}),v=L.map(function(c){return chOf(c,per)}).sort(function(a,b){return a-b});
 var btc=R.by.BTC?chOf(R.by.BTC,per):null;
 return {n:v.length,up:v.filter(function(x){return x>0}).length,down:v.filter(function(x){return x<0}).length,median:v.length?v[Math.floor(v.length/2)]:null,beatBtc:btc==null?null:L.filter(function(c){return c.sym!=='BTC'&&chOf(c,per)>btc}).length,btc:btc,vals:v};
}

/* ---------- panels ---------- */
function drawMap(){
 var cv=D.getElementById('cr-map'),f=fit(cv);if(!f)return;var x=f.x,L=live().filter(function(c){return (S.size==='vol'?c.vol:c.mcap)>0});
 L.sort(function(a,b){return (S.size==='vol'?b.vol-a.vol:b.mcap-a.mcap)});
 var rects=squarify(L.map(function(c){return S.size==='vol'?c.vol:c.mcap}),0,0,f.w,f.h);geo.map=[];
 rects.forEach(function(r,i){var c=L[i],v=chOf(c);x.fillStyle=c.stable?'#1b2321':chCol(v);x.fillRect(r.x+.5,r.y+.5,Math.max(0,r.w-1),Math.max(0,r.h-1));geo.map.push({r:r,c:c});
  if(r.w>30&&r.h>16){var big=Math.min(r.w/4.2,r.h/2.6,34);big=Math.max(9,big);x.fillStyle=c.stable?MUTED:IVORY;x.textAlign='center';x.textBaseline='middle';x.font='600 '+Math.round(big)+'px ui-monospace,Menlo,monospace';
   var cy=r.y+r.h/2;if(r.h>big*2.4&&r.w>48){x.fillText(c.sym,r.x+r.w/2,cy-big*.45);x.font=Math.round(big*.6)+'px ui-monospace,Menlo,monospace';x.fillStyle='rgba(242,236,220,.85)';x.fillText(pct(v,v!=null&&Math.abs(v)<10?2:1),r.x+r.w/2,cy+big*.5);if(r.h>big*3.6&&r.w>90){x.fillStyle='rgba(242,236,220,.6)';x.fillText(price(c.price),r.x+r.w/2,cy+big*1.25)}}
   else x.fillText(c.sym,r.x+r.w/2,cy)}});
 var s=sel();geo.map.forEach(function(g){if(g.c===s){x.strokeStyle=GOLDL;x.lineWidth=2;x.strokeRect(g.r.x+1,g.r.y+1,g.r.w-2,g.r.h-2)}});
 x.textBaseline='alphabetic';
 D.getElementById('cr-map-sub').textContent='Fiecare dreptunghi e o monedă; mărimea arată '+(S.size==='vol'?'volumul tranzacționat în 24 de ore':'capitalizarea')+', culoarea schimbarea de preț în '+PERL[S.per]+' (verde crește, roșu scade; intensitate maximă la ±'+SCALE[S.per]+'%). Clic pe o monedă ca s-o urmărești peste tot.';
}
/* one year of daily prices for the coins that have a published history */
function drawHist(h){
 var f=fit(D.getElementById('cr-hist'));if(!f)return;var x=f.x,L=6,Rr=58,Tp=8,B=18,Wd=f.w-L-Rr,Hd=f.h-Tp-B,n=h.v.length,lo=Math.min.apply(null,h.v),hi=Math.max.apply(null,h.v),p=(hi-lo)*.06||1;lo-=p;hi+=p;
 function X(i){return L+i/(n-1)*Wd}function Y(v){return Tp+Hd-(v-lo)/(hi-lo)*Hd}
 x.clearRect(0,0,f.w,f.h);x.font='10px ui-monospace,Menlo,monospace';x.textBaseline='middle';
 (function(){var raw=(hi-lo)/4,pw=Math.pow(10,Math.floor(Math.log(raw)/Math.LN10)),m=raw/pw,st=(m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*pw,o=[];for(var v=Math.ceil(lo/st)*st;v<=hi;v+=st)o.push(v);return o})().forEach(function(v){if(v<lo||v>hi)return;x.strokeStyle=LINE;x.beginPath();x.moveTo(L,Y(v));x.lineTo(L+Wd,Y(v));x.stroke();x.fillStyle=DIM;x.textAlign='left';x.fillText(num(v,v>=1000?0:2)+' $',L+Wd+5,Y(v))});
 var up=h.v[n-1]>=h.v[0],col=up?JADE:CRIM;x.beginPath();for(var i=0;i<n;i++){if(i)x.lineTo(X(i),Y(h.v[i]));else x.moveTo(X(i),Y(h.v[i]))}x.strokeStyle=col;x.lineWidth=1.5;x.stroke();
 x.lineTo(X(n-1),Tp+Hd);x.lineTo(X(0),Tp+Hd);x.closePath();x.fillStyle=up?'rgba(115,219,179,.07)':'rgba(224,100,95,.07)';x.fill();
 x.fillStyle=DIM;x.textBaseline='alphabetic';x.textAlign='left';x.fillText(dlabel(h.t[0]),L,f.h-4);x.textAlign='right';x.fillText(dlabel(h.t[n-1]),L+Wd,f.h-4);
 var ch=100*(h.v[n-1]/h.v[0]-1),a=D.getElementById('cr-hist-cap');a.textContent='';a.append(D.createTextNode('Preț zilnic, un an · '));var b=D.createElement('b');b.className=up?'up':'dn';b.textContent=pct(ch,1);a.append(b,D.createTextNode(' · minim '+num(Math.min.apply(null,h.v),0)+' $, maxim '+num(Math.max.apply(null,h.v),0)+' $ · CoinGecko'));
}
function drawCoin(){
 var c=sel();if(!c)return;var m=R.market;
 D.getElementById('cr-coin-title').textContent=c.name+' · '+c.sym;if(W.ZafaLinks)W.ZafaLinks.fill(D.getElementById('cr-links'),'coin',c.sym);
 D.getElementById('cr-coin-sub').textContent='Locul '+c.rank+' după capitalizare'+(c.copy?' · copie a altui activ (wrapped sau staked): prețul urmărește moneda de bază și ar fi numărat de două ori':c.stable?' · stablecoin sau token legat de aur: prețul urmărește ținta, nu piața':'')+'.';
 var bars=[['1 oră',c.c1,3],['24 ore',c.c24,10],['7 zile',c.c7,25]].map(function(b){var w=b[1]==null?0:Math.min(50,Math.abs(b[1])/b[2]*50);return '<div class="cr-bar"><span>'+b[0]+'</span><div class="cr-bar-t"><i class="'+(b[1]>=0?'up':'dn')+'" style-w="'+w.toFixed(1)+'"></i></div><b class="'+(b[1]>=0?'up':'dn')+'">'+pct(b[1],2)+'</b></div>'}).join('');
 var share=m&&m.mcap?100*c.mcap/m.mcap:null,mined=c.max&&c.circ?100*c.circ/c.max:null;
 var html='<div class="cr-price">'+esc(price(c.price))+'</div>'+bars+
  '<dl class="cr-dl"><dt>Capitalizare</dt><dd>'+esc(money(c.mcap))+'</dd><dt>Din toată piața</dt><dd>'+(share==null?'—':num(share,share<1?2:1)+'%')+'</dd><dt>Volum 24h</dt><dd>'+esc(money(c.vol))+'</dd><dt>Volum / capitalizare</dt><dd>'+(c.turn==null?'—':num(100*c.turn,1)+'%')+'</dd><dt>În circulație</dt><dd>'+(c.circ?num(c.circ,0)+' '+esc(c.sym):'—')+'</dd><dt>Ofertă maximă</dt><dd>'+(c.max?num(c.max,0):'fără limită publicată')+'</dd></dl>'+
  (mined!=null?'<div class="cr-supply"><span>Emis din oferta maximă: '+num(mined,1)+'%</span><div><i style-w="'+Math.min(100,mined).toFixed(1)+'"></i></div></div>':'');
 var hs=R.hist[c.sym];if(hs)html+='<div class="cr-hist"><p id="cr-hist-cap"></p><div class="ps-canvas-wrap"><canvas id="cr-hist" role="img" aria-label="Prețul zilnic pe un an"></canvas></div></div>';
 var body=D.getElementById('cr-coin-body');body.innerHTML=html;if(hs)drawHist(hs);
 [].forEach.call(body.querySelectorAll('[style-w]'),function(el){el.style.width=el.getAttribute('style-w')+'%'});
}
function drawScatter(){
 var cv=D.getElementById('cr-scatter'),f=fit(cv);if(!f)return;var x=f.x,L=live().filter(function(c){return c.c24!=null&&c.c7!=null});if(!L.length)return;
 var P=48,Tp=14,Wd=f.w-P-16,Hd=f.h-Tp-34;
 function lim(a){var v=a.map(Math.abs).sort(function(p,q){return p-q});return Math.max(2,v[Math.floor(v.length*.92)]*1.15)}
 var X=lim(L.map(function(c){return c.c24})),Y=lim(L.map(function(c){return c.c7}));
 function px(v){return P+(Math.max(-X,Math.min(X,v))+X)/(2*X)*Wd}function py(v){return Tp+Hd-(Math.max(-Y,Math.min(Y,v))+Y)/(2*Y)*Hd}
 x.fillStyle='rgba(115,219,179,.04)';x.fillRect(px(0),Tp,P+Wd-px(0),py(0)-Tp);x.fillStyle='rgba(224,100,95,.05)';x.fillRect(P,py(0),px(0)-P,Tp+Hd-py(0));
 x.strokeStyle='rgba(242,236,220,.25)';x.lineWidth=1;x.beginPath();x.moveTo(px(0),Tp);x.lineTo(px(0),Tp+Hd);x.moveTo(P,py(0));x.lineTo(P+Wd,py(0));x.stroke();
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='center';[-X,-X/2,X/2,X].forEach(function(v){x.fillText(pct(v,0),px(v),Tp+Hd+14)});x.fillText('24 ore →',P+Wd/2,Tp+Hd+28);
 x.textAlign='right';[-Y,-Y/2,Y/2,Y].forEach(function(v){x.fillText(pct(v,0),P-5,py(v)+3)});
 x.textAlign='left';x.fillStyle='rgba(115,219,179,.6)';x.fillText('urcă și pe 7 zile',px(0)+6,Tp+11);x.fillStyle='rgba(224,100,95,.7)';x.textAlign='right';x.fillText('scad pe ambele',px(0)-6,Tp+Hd-6);
 var mx=Math.max.apply(null,L.map(function(c){return c.mcap})),s=sel();geo.sc=[];
 L.slice().sort(function(a,b){return b.mcap-a.mcap}).forEach(function(c){var r=3+Math.sqrt(c.mcap/mx)*24,X0=px(c.c24),Y0=py(c.c7);geo.sc.push({c:c,x:X0,y:Y0,r:r});
  x.fillStyle=c.stable?'rgba(154,171,164,.35)':c.c7>=0?'rgba(115,219,179,.32)':'rgba(224,100,95,.32)';x.strokeStyle=c===s?GOLDL:c.c7>=0?'rgba(115,219,179,.8)':'rgba(224,100,95,.8)';x.lineWidth=c===s?2:1;x.beginPath();x.arc(X0,Y0,r,0,7);x.fill();x.stroke()});
 x.font='10.5px ui-monospace,Menlo,monospace';x.textAlign='center';x.fillStyle=IVORY;
 geo.sc.forEach(function(g,i){if(i<10||g.c===s){x.fillStyle=g.c===s?GOLDL:'rgba(242,236,220,.8)';x.fillText(g.c.sym,g.x,g.y-g.r-3)}});
}
function drawBreadth(){
 var cv=D.getElementById('cr-breadth'),f=fit(cv);if(!f)return;var x=f.x,b=breadth(S.per);if(!b.n)return;
 var sc=SCALE[S.per],step=sc/5,lo=-sc*2,nb=20,bins=new Array(nb).fill(0);
 b.vals.forEach(function(v){var k=Math.floor((v-lo)/step);bins[Math.max(0,Math.min(nb-1,k))]++});
 var L=28,Tp=10,Wd=f.w-L-8,Hd=f.h-Tp-22,mx=Math.max.apply(null,bins.concat([1])),bw=Wd/nb;
 bins.forEach(function(n,k){var v0=lo+k*step,h=n/mx*Hd;x.fillStyle=v0+step<=0?'rgba(224,100,95,.75)':v0>=0?'rgba(115,219,179,.75)':'rgba(242,236,220,.35)';x.fillRect(L+k*bw+1,Tp+Hd-h,bw-2,h);if(n){x.fillStyle=MUTED;x.font='9.5px ui-monospace,Menlo,monospace';x.textAlign='center';x.fillText(n,L+k*bw+bw/2,Tp+Hd-h-3)}});
 function xv(v){return L+(Math.max(lo,Math.min(-lo,v))-lo)/(-2*lo)*Wd}
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='center';[lo,lo/2,0,-lo/2,-lo].forEach(function(v){x.fillText((v<=lo?'≤':v>=-lo?'≥':'')+pct(v,0),xv(v),Tp+Hd+14)});
 if(b.btc!=null){x.strokeStyle=GOLD;x.lineWidth=2;x.beginPath();x.moveTo(xv(b.btc),Tp);x.lineTo(xv(b.btc),Tp+Hd);x.stroke();x.fillStyle=GOLDL;x.textAlign='left';x.fillText('BTC',xv(b.btc)+4,Tp+10)}
 if(b.median!=null){x.strokeStyle='rgba(242,236,220,.7)';x.setLineDash([3,3]);x.beginPath();x.moveTo(xv(b.median),Tp);x.lineTo(xv(b.median),Tp+Hd);x.stroke();x.setLineDash([])}
 D.getElementById('cr-breadth-title').textContent='Lățimea pieței · '+PERL[S.per];
 var M=R.coins.filter(function(c){return !c.stable&&chOf(c)!=null}).sort(function(p,q){return chOf(q)-chOf(p)});
 function list(t,L){return '<div><h3>'+t+'</h3><ol>'+L.map(function(c){return '<li><button type="button" data-sym="'+esc(c.sym)+'"><b>'+esc(c.sym)+'</b><span>'+esc(c.name)+'</span><em class="'+(chOf(c)>=0?'up':'dn')+'">'+pct(chOf(c))+'</em></button></li>'}).join('')+'</ol></div>'}
 D.getElementById('cr-movers').innerHTML=list('Cele mai mari creșteri · '+PERL[S.per],M.slice(0,6))+list('Cele mai mari scăderi · '+PERL[S.per],M.slice(-6).reverse());
 D.getElementById('cr-breadth-stats').innerHTML='<span class="up">'+b.up+' cresc</span><span class="dn">'+b.down+' scad</span>'+(b.n-b.up-b.down>0?'<span>'+(b.n-b.up-b.down)+' neschimbate</span>':'')+'<span>mediana '+pct(b.median)+'</span>'+(b.beatBtc!=null?'<span>'+b.beatBtc+' din '+(b.n-1)+' bat Bitcoin</span>':'');
}
function fngAt(t){var v=R.fng,lo=0,hi=v.t.length-1,r=-1;while(lo<=hi){var m=(lo+hi)>>1;if(v.t[m]<=t){r=m;lo=m+1}else hi=m-1}return r}
function fngAgo(days){var F=R.fng,k=fngAt(F.t[F.t.length-1]-days*864e5);return k<0?null:F.v[k]}
function drawGauge(){
 var f=fit(D.getElementById('cr-gauge'));if(!f||!R.fng)return;var x=f.x,F=R.fng,v=S.hoverFng!=null?F.v[S.hoverFng]:F.v[F.v.length-1],cx=f.w/2,cy=f.h-14,rad=Math.min(f.w/2-10,f.h-30);
 ZONES.forEach(function(z){x.strokeStyle=z[2];x.lineWidth=14;x.beginPath();x.arc(cx,cy,rad,Math.PI+Math.PI*z[0]/100,Math.PI+Math.PI*Math.min(100,z[1])/100);x.stroke()});
 var a=Math.PI+Math.PI*v/100;x.strokeStyle=IVORY;x.lineWidth=2.5;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(a)*(rad-4),cy+Math.sin(a)*(rad-4));x.stroke();x.fillStyle=IVORY;x.beginPath();x.arc(cx,cy,5,0,7);x.fill();
 x.textAlign='center';x.font='600 26px ui-monospace,Menlo,monospace';x.fillStyle=zone(v)[2];x.fillText(String(v),cx,cy-rad*.38);x.font='11px system-ui,sans-serif';x.fillStyle=MUTED;x.fillText(zone(v)[3]+(S.hoverFng!=null?' · '+dlabel(F.t[S.hoverFng]):''),cx,cy-rad*.38+18);
}
function fngStats(){
 var F=R.fng,el=D.getElementById('cr-fng-stats');if(!F){el.innerHTML='';return}
 var n=F.v.length,y=F.v.slice(-365),avg=y.reduce(function(a,b){return a+b},0)/y.length,ext=y.filter(function(v){return v<25}).length,mn=Math.min.apply(null,F.v),mi=F.v.lastIndexOf(mn);
 function row(k,v){return '<div><span>'+k+'</span><b class="'+(v==null?'':'z'+ZONES.indexOf(zone(v)))+'">'+(v==null?'—':v)+'</b></div>'}
 el.innerHTML=row('Azi',F.v[n-1])+row('Ieri',fngAgo(1))+row('Acum o săptămână',fngAgo(7))+row('Acum o lună',fngAgo(30))+row('Acum un an',fngAgo(365))+
  '<p>Media pe ultimele 365 de zile: <b>'+num(avg,0)+'</b>. Zile cu frică extremă în ultimul an: <b>'+ext+'</b>. Minimul istoric: <b>'+mn+'</b>, atins ultima dată pe '+esc(dlabel(F.t[mi]))+'.</p>';
}
function drawFng(){
 var f=fit(D.getElementById('cr-fng'));if(!f||!R.fng)return;var x=f.x,F=R.fng,L=30,Tp=8,Wd=f.w-L-8,Hd=f.h-Tp-20,t0=F.t[0],t1=F.t[F.t.length-1];
 function px(t){return L+(t-t0)/(t1-t0)*Wd}function py(v){return Tp+Hd-v/100*Hd}
 ZONES.forEach(function(z){x.fillStyle=z[2]+'14';x.fillRect(L,py(Math.min(100,z[1])),Wd,py(z[0])-py(Math.min(100,z[1])))});
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='right';[0,25,50,75,100].forEach(function(v){x.fillText(v,L-5,py(v)+3)});
 x.textAlign='center';for(var yy=new Date(t0).getUTCFullYear()+1;;yy++){var t=Date.UTC(yy,0,1);if(t>t1)break;x.fillText(String(yy),px(t),Tp+Hd+14);x.strokeStyle=LINE;x.beginPath();x.moveTo(px(t),Tp);x.lineTo(px(t),Tp+Hd);x.stroke()}
 for(var k=1;k<F.t.length;k++){x.strokeStyle=zone(F.v[k])[2];x.lineWidth=1.1;x.beginPath();x.moveTo(px(F.t[k-1]),py(F.v[k-1]));x.lineTo(px(F.t[k]),py(F.v[k]));x.stroke()}
 if(S.hoverFng!=null){var hx=px(F.t[S.hoverFng]);x.strokeStyle='rgba(242,236,220,.6)';x.setLineDash([3,3]);x.beginPath();x.moveTo(hx,Tp);x.lineTo(hx,Tp+Hd);x.stroke();x.setLineDash([])}
 geo.fng={L:L,Wd:Wd,t0:t0,t1:t1};
}
function drawCal(){
 var cv=D.getElementById('cr-cal');if(!R.fng)return;var F=R.fng,y0=new Date(F.t[0]).getUTCFullYear(),y1=new Date(F.t[F.t.length-1]).getUTCFullYear(),rows=y1-y0+1,rh=11;
 cv.style.height=(rows*(rh+2)+22)+'px';var f=fit(cv);if(!f)return;var x=f.x,L=38,cw=(f.w-L-4)/366;
 x.font='10px ui-monospace,Menlo,monospace';x.textAlign='right';x.textBaseline='middle';
 for(var y=y0;y<=y1;y++){x.fillStyle=DIM;x.fillText(String(y),L-5,4+(y-y0)*(rh+2)+rh/2)}
 F.t.forEach(function(t,k){var d=new Date(t),y=d.getUTCFullYear(),doy=Math.floor((t-Date.UTC(y,0,1))/864e5);x.fillStyle=zone(F.v[k])[2];x.globalAlpha=.25+.75*Math.abs(F.v[k]-50)/50;x.fillRect(L+doy*cw,4+(y-y0)*(rh+2),Math.max(1,cw-.3),rh)});
 x.globalAlpha=1;x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle=DIM;MONTHS.forEach(function(m,i){x.fillText(m,L+(Date.UTC(2021,i,15)-Date.UTC(2021,0,1))/864e5*cw,rows*(rh+2)+18)});
 geo.cal={L:L,cw:cw,rh:rh,y0:y0};
}
function heroes(){
 var m=R.market,b=breadth('24h'),btc=R.by.BTC,cards=[],F=R.fng;
 function hero(k,t,v,cls,sub){cards.push('<div class="ps-hero"><small>'+esc(k)+'</small><strong>'+esc(t)+'</strong><div class="v '+(cls||'')+'">'+esc(v)+'</div><div class="p">'+esc(sub)+'</div></div>')}
 if(m){hero('Toată piața','Capitalizare',money(m.mcap),m.mcapChange>=0?'up':'dn',pct(m.mcapChange)+' în 24 de ore · '+num(m.coins,0)+' monede');hero('Toată piața','Volum 24h',money(m.volume),'',pct(m.volumeChange)+' față de ziua anterioară');hero('Dominanță','Bitcoin',num(m.btcD,1)+'%','','Ethereum '+num(m.ethD,1)+'%')}
 if(btc)hero('Bitcoin · BTC','Preț',price(btc.price),btc.c24>=0?'up':'dn',pct(btc.c24)+' în 24 h · '+pct(btc.c7)+' în 7 zile');
 hero('Top 100 fără stablecoins și copii','În creștere azi',b.up+' din '+b.n,b.up>=b.n/2?'up':'dn','mediana '+pct(b.median)+' în 24 de ore');
 if(F){var v=F.v[F.v.length-1],z=zone(v);hero('Sentiment · alternative.me','Fear & Greed',String(v),v<45?'dn':v>55?'up':'',z[3]+' · ieri '+(fngAgo(1)==null?'—':fngAgo(1)))}
 D.getElementById('cr-heroes').innerHTML=cards.join('');
}
function chips(){
 var out=[];function chip(k,v){out.push('<span class="ps-chip">'+esc(k)+' <b>'+esc(v)+'</b></span>')}
 ['BTC','ETH','SOL'].forEach(function(s){var c=R.by[s];if(c)chip(s,price(c.price))});if(R.market)chip('Dom. BTC',num(R.market.btcD,1)+'%');if(R.fng)chip('F&G',String(R.fng.v[R.fng.v.length-1]));
 D.getElementById('cr-chips').innerHTML=out.join('');
}
function tape(){
 var L=R.coins.filter(function(c){return !c.stable&&c.c24!=null}).sort(function(a,b){return b.c24-a.c24}),items=[];
 L.slice(0,6).concat(L.slice(-6).reverse()).forEach(function(c){items.push('<button type="button" data-sym="'+esc(c.sym)+'" class="'+(c.c24>=0?'up':'dn')+'">'+esc(c.sym)+' '+pct(c.c24)+' · '+esc(price(c.price))+'</button>')});
 var run=D.getElementById('cr-tape-run');run.innerHTML=items.join('')+items.join('');
}
function table(){
 var q=S.q.trim().toLowerCase(),k=S.sortK,d=S.sortD,s=sel();
 var L=R.coins.filter(function(c){return !q||c.sym.toLowerCase().indexOf(q)>=0||c.name.toLowerCase().indexOf(q)>=0});
 var key={rank:'rank',name:'name',price:'price',ch1h:'c1',ch24h:'c24',ch7d:'c7',mcap:'mcap',vol:'vol',turn:'turn'}[k];
 L.sort(function(a,b){var p=a[key],q2=b[key];if(p==null)return 1;if(q2==null)return -1;return (typeof p==='string'?p.localeCompare(q2):p-q2)*d});
 var tb=D.querySelector('#cr-tab tbody');
 tb.innerHTML=L.map(function(c){function ch(v){return '<td class="'+(v>=0?'up':'dn')+'">'+pct(v,2)+'</td>'}return '<tr data-sym="'+esc(c.sym)+'"'+(c===s?' class="sel"':'')+'><td>'+c.rank+'</td><td><b>'+esc(c.sym)+'</b> <span>'+esc(c.name)+'</span>'+(c.stable?' <em>'+(c.copy?'copie':'stable')+'</em>':'')+'</td><td>'+esc(price(c.price))+'</td>'+ch(c.c1)+ch(c.c24)+ch(c.c7)+'<td>'+esc(money(c.mcap))+'</td><td>'+esc(money(c.vol))+'</td><td>'+(c.turn==null?'—':num(100*c.turn,1)+'%')+'</td></tr>'}).join('')||'<tr><td colspan="9" class="ps-empty">Nicio monedă nu se potrivește.</td></tr>';
 [].forEach.call(D.querySelectorAll('#cr-tab th'),function(th){th.setAttribute('aria-sort',th.dataset.k===k?(d>0?'ascending':'descending'):'none')});
}
function foot(){
 var s=R.s,rows=[];function src(k,label){var v=s[k];if(v)rows.push('<p><b>'+esc(label)+':</b> '+esc(v.source)+'. Actualizat: '+esc(String(v.asOf).replace('T',' ').slice(0,16))+(String(v.asOf).length>10?' UTC':'')+'. Licență: '+esc(v.licence)+'. <a href="'+esc(v.url)+'" rel="noopener" target="_blank">Sursa ↗</a></p>');else rows.push('<p><b>'+esc(label)+':</b> indisponibil acum; sursa nu a răspuns la ultima actualizare.</p>')}
 src('coins','Monede');src('market','Piața');src('fng','Fear & Greed');if(s.history)src('history','Istoric de preț');
 if(R.snaps.length)rows.push('<p>Istoricul propriu al pieței (capitalizare, dominanță, lățime) se adună zi de zi din '+esc(dlabel(T(R.snaps[0].date)))+', doar din observații reale.</p>');
 rows.push('<p>Prețurile nu sunt în timp real: se actualizează automat la câteva ore. Stablecoins, tokenurile legate de aur și copiile altor monede (wrapped, staked: WBTC, stETH…) sunt marcate separat și nu intră în lățimea pieței. Nu este o recomandare de investiții.</p>');
 D.getElementById('cr-foot').innerHTML=rows.join('');
}
function liveLabel(){var l=D.getElementById('cr-live'),bad=Object.keys(R.errors).length;l.classList.toggle('stale',bad>0);l.querySelector('span').textContent='Prețuri din '+hm(R.s.coins.asOf)+(bad?(bad===1?' · o sursă indisponibilă':' · '+bad+' surse indisponibile'):'')}
function select(sym){if(!R.by[sym])return;S.sel=sym;writeHash();drawMap();drawCoin();drawScatter();table()}
function drawAll(){drawMap();drawCoin();drawScatter();drawBreadth();drawGauge();drawFng();drawCal();heroes();chips();table()}
function writeHash(){try{var h='#'+S.sel+'@'+S.per;if(W.location.hash!==h)W.history.replaceState(null,'',h)}catch(e){}}
function readHash(){var h=(W.location.hash||'').slice(1).split('@');if(h[0]&&R.by[decodeURIComponent(h[0])])S.sel=decodeURIComponent(h[0]);if(SCALE[h[1]])S.per=h[1]}
function syncSeg(){[].forEach.call(D.querySelectorAll('[data-per]'),function(b){b.setAttribute('aria-pressed',b.dataset.per===S.per?'true':'false')});[].forEach.call(D.querySelectorAll('[data-size]'),function(b){b.setAttribute('aria-pressed',b.dataset.size===S.size?'true':'false')})}

/* ---------- interaction ---------- */
function bind(){
 tip=D.getElementById('cr-tip');
 [].forEach.call(D.querySelectorAll('[data-per]'),function(b){b.addEventListener('click',function(){S.per=b.dataset.per;syncSeg();writeHash();drawMap();drawBreadth()})});
 [].forEach.call(D.querySelectorAll('[data-size]'),function(b){b.addEventListener('click',function(){S.size=b.dataset.size;syncSeg();drawMap()})});
 D.getElementById('cr-stable').addEventListener('change',function(e){S.stable=e.target.checked;drawMap();drawScatter()});
 var mc=D.getElementById('cr-map');
 function mapAt(ev){var p=rel(ev,mc);return (geo.map||[]).filter(function(g){return p.x>=g.r.x&&p.x<g.r.x+g.r.w&&p.y>=g.r.y&&p.y<g.r.y+g.r.h})[0]}
 mc.addEventListener('pointermove',function(ev){var g=mapAt(ev);if(!g){hideTip();return}var c=g.c;showTip(ev,'<b>'+esc(c.name)+' · '+esc(c.sym)+'</b><br>'+esc(price(c.price))+'<br>1 oră '+pct(c.c1,2)+' · 24 ore '+pct(c.c24,2)+' · 7 zile '+pct(c.c7,2)+'<br>Capitalizare '+esc(money(c.mcap))+'<br>Volum 24h '+esc(money(c.vol)))});
 mc.addEventListener('pointerleave',hideTip);mc.addEventListener('click',function(ev){var g=mapAt(ev);if(g)select(g.c.sym)});
 var sc=D.getElementById('cr-scatter');
 function scAt(ev){var p=rel(ev,sc),best=null,bd=1e9;(geo.sc||[]).forEach(function(g){var d=Math.hypot(g.x-p.x,g.y-p.y)-g.r;if(d<bd){bd=d;best=g}});return bd<6?best:null}
 sc.addEventListener('pointermove',function(ev){var g=scAt(ev);if(!g){hideTip();return}showTip(ev,'<b>'+esc(g.c.sym)+'</b> · '+esc(g.c.name)+'<br>24 ore '+pct(g.c.c24,2)+' · 7 zile '+pct(g.c.c7,2)+'<br>'+esc(money(g.c.mcap)))});
 sc.addEventListener('pointerleave',hideTip);sc.addEventListener('click',function(ev){var g=scAt(ev);if(g)select(g.c.sym)});
 var fc=D.getElementById('cr-fng');
 function fIdx(ev){var g=geo.fng;if(!g)return null;var p=rel(ev,fc);if(p.x<g.L||p.x>g.L+g.Wd)return null;var k=fngAt(g.t0+(p.x-g.L)/g.Wd*(g.t1-g.t0));return k<0?null:k}
 function fHover(ev,k){if(k==null){S.hoverFng=null;hideTip();drawFng();drawGauge();return}S.hoverFng=k;drawFng();drawGauge();var v=R.fng.v[k];showTip(ev,'<b>'+esc(dlabel(R.fng.t[k]))+'</b><br>Fear &amp; Greed: '+v+' · '+esc(zone(v)[3]))}
 fc.addEventListener('pointermove',function(ev){fHover(ev,fIdx(ev))});fc.addEventListener('pointerleave',function(ev){fHover(ev,null)});
 var cc=D.getElementById('cr-cal');
 cc.addEventListener('pointermove',function(ev){var g=geo.cal;if(!g)return;var p=rel(ev,cc),y=g.y0+Math.floor((p.y-4)/(g.rh+2)),doy=Math.floor((p.x-g.L)/g.cw);if(doy<0||doy>365){fHover(ev,null);return}var t=Date.UTC(y,0,1)+doy*864e5,k=fngAt(t);if(k<0||R.fng.t[k]!==t){fHover(ev,null);return}fHover(ev,k)});
 cc.addEventListener('pointerleave',function(ev){fHover(ev,null)});
 D.querySelector('#cr-tab thead').addEventListener('click',function(ev){var th=ev.target.closest('th');if(!th)return;var k=th.dataset.k;if(S.sortK===k)S.sortD=-S.sortD;else{S.sortK=k;S.sortD=k==='rank'||k==='name'?1:-1}table()});
 D.querySelector('#cr-tab tbody').addEventListener('click',function(ev){var tr=ev.target.closest('tr[data-sym]');if(tr){select(tr.dataset.sym);D.querySelector('.cr-coin').scrollIntoView({behavior:reduce?'auto':'smooth',block:'nearest'})}});
 D.getElementById('cr-movers').addEventListener('click',function(ev){var bt=ev.target.closest('button[data-sym]');if(bt)select(bt.dataset.sym)});
 D.getElementById('cr-q').addEventListener('input',function(e){S.q=e.target.value;table()});
 D.getElementById('cr-tape-run').addEventListener('click',function(ev){var b=ev.target.closest('button[data-sym]');if(b){select(b.dataset.sym);D.querySelector('.cr-map').scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})}});
 var rz=null;W.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(drawAll,120)});
 /* the map canvas fills its panel, whose height settles only after the other panels are drawn */
 if(W.ResizeObserver){var mapC=D.getElementById('cr-map'),lastH=0;if(mapC)new W.ResizeObserver(function(){var h=Math.round(mapC.getBoundingClientRect().height);if(Math.abs(h-lastH)>2){lastH=h;drawMap()}}).observe(mapC)}
}
function sky(){
 var cv=D.getElementById('ps-sky');if(!cv||!cv.getContext)return;var f=fit(cv);if(!f)return;
 for(var i=0;i<Math.round(f.w*f.h/5200);i++){var s=(i*9301+49297)%233280/233280,t=(i*4447+1301)%100000/100000,u=(i*7919+17)%1000/1000;f.x.fillStyle='rgba(242,236,220,'+(.2+u*.5).toFixed(2)+')';f.x.beginPath();f.x.arc(s*f.w,t*f.h,.3+u,0,7);f.x.fill()}
}
function fail(msg){var l=D.getElementById('cr-live');l.classList.add('stale');l.querySelector('span').textContent=msg;D.getElementById('cr-heroes').innerHTML='<p class="ps-empty">'+esc(msg)+'</p>'}
function boot(){
 sky();W.addEventListener('resize',sky);
 var ctl=W.AbortController?new AbortController():null,to=setTimeout(function(){if(ctl)ctl.abort()},20000);
 W.fetch('./data/crypto.json',{cache:'no-store',signal:ctl&&ctl.signal}).then(function(r){clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(raw){
  R=model(raw);if(!R){fail('Datele crypto sunt indisponibile acum.');return}
  readHash();if(W.addEventListener)W.addEventListener('hashchange',function(){readHash();syncSeg();drawAll()});syncSeg();bind();tape();foot();liveLabel();fngStats();drawAll();
  if(!R.fng){D.querySelector('.cr-fng').innerHTML='<p class="ps-empty">Indicele Fear &amp; Greed este indisponibil acum. Revine la următoarea actualizare.</p>'}
 }).catch(function(){fail('Datele crypto nu s-au putut încărca. Reîncarcă pagina.')});
}
W.ZafaCrypto={model:model,squarify:squarify,zone:zone};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
