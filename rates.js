/* ZAFA Rates Terminal: official rates and macro data (Fed H.15, BIS, ECB, Eurostat, BLS, ONS, EIA), one time cursor linking every chart. */
(function(){
'use strict';
var W=window,D=document;
var MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
var GOLD='#d8b274',GOLDL='#f1d59d',IVORY='#f2ecdc',DIM='#6d7d77',MUTED='#9aaba4',JADE='#73dbb3',CRIM='#e0645f',BLUE='#8fb8ff',LINE='rgba(255,255,255,.08)';
var TEN_Y={'1M':1/12,'3M':.25,'6M':.5,'1Y':1,'2Y':2,'3Y':3,'5Y':5,'7Y':7,'10Y':10,'20Y':20,'30Y':30};
var DAY=864e5;
var reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
var R=null,S={i:0,prev:null,tenor:'10Y',bank:'RO',hover:null,playing:false},tip=null,timer=null;

/* ---------- helpers ---------- */
function num(v,d,sign){if(v==null||!isFinite(v))return '—';var s=Math.abs(v).toFixed(d).replace('.',',');var p=v>0?(sign?'+':''):v<0?'−':'';return p+s}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function T(iso){var p=String(iso).split('-');return Date.UTC(+p[0],(+p[1]||1)-1,+p[2]||1)}
function dlabel(t){var d=new Date(t);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()}
function mlabel(iso){var p=String(iso).split('-');return MONTHS[+p[1]-1]+' '+p[0]}
function fit(cv){
 if(!cv)return null;var r=cv.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1);
 var w=Math.max(10,Math.round(r.width)),h=Math.max(10,Math.round(r.height));
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 var x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);return {x:x,w:w,h:h};
}
/* index of the last time <= t in a sorted array of times; -1 if none */
function at(ts,t){var lo=0,hi=ts.length-1,r=-1;while(lo<=hi){var m=(lo+hi)>>1;if(ts[m]<=t){r=m;lo=m+1}else hi=m-1}return r}
function valAt(s,t){var k=at(s.t,t);return k<0?null:s.v[k]}
function series(dates,values){var t=[],v=[];for(var i=0;i<dates.length;i++){if(values[i]!=null&&isFinite(values[i])){t.push(T(dates[i]));v.push(values[i])}}return {t:t,v:v}}
function now(){return R.t[S.i]}
function cur(){return S.hover!=null?S.hover:now()}

/* ---------- model ---------- */
function model(raw){
 var s=raw&&raw.sections;if(!s||!s.curve||!Array.isArray(s.curve.dates)||!s.curve.dates.length)return null;
 var c=s.curve,m={raw:raw,s:s,tenors:c.tenors,t:c.dates.map(T),curve:c.values,errors:raw.errors||{}};
 m.ten={};c.tenors.forEach(function(tn,j){m.ten[tn]=series(c.dates,c.values.map(function(r){return r[j]}))});
 m.real={};if(c.real&&Array.isArray(c.real.dates))c.real.tenors.forEach(function(tn,j){m.real[tn]=series(c.real.dates,c.real.values.map(function(r){return r[j]}))});
 m.effr=c.effr?series(c.effr.dates,c.effr.values):{t:[],v:[]};
 var a=m.ten['2Y'],b=m.ten['10Y'],sp={t:[],v:[]};if(a&&b)b.t.forEach(function(t,k){var x=valAt(a,t);if(x!=null){sp.t.push(t);sp.v.push(b.v[k]-x)}});m.spread=sp;
 m.banks=(s.policy&&s.policy.banks||[]).map(function(b){return {code:b.code,country:b.country,bank:b.bank,rate:b.rate,asOf:b.asOf,changes:b.changes||[],h:series(b.history.dates,b.history.values)}});
 m.fx=(s.fx&&s.fx.currencies||[]).map(function(c){return {code:c.code,name:c.name,h:series(c.dates,c.values)}});
 m.infl=s.inflation||null;
 m.energy=(s.energy&&s.energy.items||[]).map(function(e){return {code:e.code,name:e.name,unit:e.unit,h:series(e.dates,e.values)}});
 m.t0=m.t[0];m.t1=m.t[m.t.length-1];
 return m;
}

/* ---------- state ---------- */
function setDay(i,keepHover){
 S.i=Math.max(0,Math.min(R.t.length-1,i));if(!keepHover)S.hover=null;
 var r=D.getElementById('rt-day');if(r)r.value=S.i;
 var o=D.getElementById('rt-day-label');if(o)o.textContent=dlabel(now());
 writeHash();draw();
}
function setTenor(tn){if(!R.ten[tn])return;S.tenor=tn;syncTenors();draw();writeHash()}
function setBank(code){if(!R.banks.some(function(b){return b.code===code}))return;S.bank=code;draw();writeHash()}
function writeHash(){try{var h='#'+[S.tenor,S.bank,new Date(now()).toISOString().slice(0,10)].join('@');if(W.location.hash!==h)W.history.replaceState(null,'',h)}catch(e){}}
function readHash(){var h=(W.location.hash||'').slice(1).split('@');if(h[0]&&R.ten[h[0]])S.tenor=h[0];if(h[1]&&R.banks.some(function(b){return b.code===h[1]}))S.bank=h[1];if(h[2]){var k=at(R.t,T(h[2]));if(k>=0)S.i=k}}
function play(on){
 S.playing=on;var b=D.getElementById('rt-play');if(b){b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'❚❚ Pauză':'▶ Redă'}
 if(timer){clearInterval(timer);timer=null}
 if(on){if(S.i>=R.t.length-1)S.i=Math.max(0,R.t.length-260);timer=setInterval(function(){if(S.i>=R.t.length-1){play(false);return}setDay(S.i+2)},reduce?400:60)}
}

/* ---------- drawing primitives ---------- */
function xOf(t,L,Wd){return L+(t-R.t0)/(R.t1-R.t0||1)*Wd}
function tOf(px,L,Wd){return R.t0+(px-L)/Wd*(R.t1-R.t0)}
function range(list){var lo=Infinity,hi=-Infinity;list.forEach(function(s){s.v.forEach(function(v){if(v<lo)lo=v;if(v>hi)hi=v})});if(lo===Infinity)return null;var p=(hi-lo)*.08||.5;return [lo-p,hi+p]}
function line(x,s,L,Tp,Wd,Hd,lo,hi,col,lw,step){
 if(!s.t.length)return;x.strokeStyle=col;x.lineWidth=lw||1.4;x.beginPath();var py=null;
 for(var k=0;k<s.t.length;k++){var px=xOf(s.t[k],L,Wd),y=Tp+Hd-(s.v[k]-lo)/(hi-lo)*Hd;if(k===0)x.moveTo(px,y);else if(step){x.lineTo(px,py);x.lineTo(px,y)}else x.lineTo(px,y);py=y}
 if(step)x.lineTo(xOf(R.t1,L,Wd),py);x.stroke();
}
function ticks(lo,hi,n){var raw=(hi-lo)/(n||4);if(!(raw>0))return {v:[lo],d:0};var p=Math.pow(10,Math.floor(Math.log(raw)/Math.LN10)),m=raw/p,st=(m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p,out=[];for(var v=Math.ceil(lo/st-1e-9)*st;v<=hi+st*1e-9;v+=st)out.push(Math.abs(v)<st*1e-9?0:v);var d=Math.max(0,-Math.floor(Math.log(st)/Math.LN10+1e-9));if(st/Math.pow(10,-d)%1>1e-9)d++;return {v:out,d:Math.min(d,4)}}
function yAxis(x,L,Tp,Wd,Hd,lo,hi,fmt,right){
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign=right?'left':'right';
 ticks(lo,hi,4).v.forEach(function(v){var y=Tp+Hd-(v-lo)/(hi-lo)*Hd;x.strokeStyle=LINE;x.lineWidth=1;x.beginPath();x.moveTo(L,y);x.lineTo(L+Wd,y);x.stroke();x.fillText(fmt(v),right?L+Wd+4:L-4,y+3)});
}
function timeAxis(x,L,Tp,Wd,Hd){
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='center';
 var d=new Date(R.t0),y=d.getUTCFullYear(),m=d.getUTCMonth();m=m-m%6+6;if(m>=12){y++;m-=12}
 while(true){var t=Date.UTC(y,m,1);if(t>R.t1)break;var px=xOf(t,L,Wd);x.fillText(MONTHS[m]+' '+String(y).slice(2),px,Tp+Hd+13);m+=6;if(m>=12){y++;m-=12}}
}
function cursorLine(x,L,Tp,Wd,Hd){
 var px=xOf(now(),L,Wd);x.strokeStyle=GOLD;x.lineWidth=1.2;x.setLineDash([]);x.beginPath();x.moveTo(px,Tp);x.lineTo(px,Tp+Hd);x.stroke();
 if(S.hover!=null){px=xOf(S.hover,L,Wd);x.strokeStyle='rgba(242,236,220,.55)';x.setLineDash([3,3]);x.beginPath();x.moveTo(px,Tp);x.lineTo(px,Tp+Hd);x.stroke();x.setLineDash([])}
}

/* ---------- panels ---------- */
function curveAt(t){var k=at(R.t,t);return k<0?null:R.curve[k]}
function drawCurve(){
 var f=fit(D.getElementById('rt-curve'));if(!f)return;var x=f.x,L=40,Rr=12,Tp=12,Wd=f.w-L-Rr,Hd=f.h-Tp-26;
 var t=cur(),a=curveAt(t),b=curveAt(t-30*DAY),c=curveAt(t-365*DAY);
 var all=[].concat(a||[],b||[],c||[]).filter(function(v){return v!=null});if(!all.length){x.fillStyle=MUTED;x.fillText('Date indisponibile',L,Tp+20);return}
 var lo=Math.min.apply(null,all),hi=Math.max.apply(null,all),p=(hi-lo)*.15||.3;lo-=p;hi+=p;
 yAxis(x,L,Tp,Wd,Hd,lo,hi,function(v){return num(v,1)+'%'});
 function xm(tn){return L+Math.sqrt(TEN_Y[tn]/30)*Wd}
 x.font='10px ui-monospace,Menlo,monospace';x.textAlign='center';
 var selX=R.ten[S.tenor]?xm(S.tenor):-99,lastX=-99;R.tenors.forEach(function(tn){var px=xm(tn),show=tn===S.tenor||(px-lastX>=24&&Math.abs(px-selX)>=24);if(show){x.fillStyle=tn===S.tenor?GOLDL:DIM;x.fillText(tn,px,Tp+Hd+14);if(tn!==S.tenor)lastX=px}if(tn===S.tenor){x.strokeStyle='rgba(216,178,116,.25)';x.beginPath();x.moveTo(px,Tp);x.lineTo(px,Tp+Hd);x.stroke()}});
 function draw1(vals,col,lw,dots){if(!vals)return;x.strokeStyle=col;x.lineWidth=lw;x.beginPath();var st=false;R.tenors.forEach(function(tn,j){var v=vals[j];if(v==null)return;var px=xm(tn),y=Tp+Hd-(v-lo)/(hi-lo)*Hd;if(!st){x.moveTo(px,y);st=true}else x.lineTo(px,y)});x.stroke();
  if(dots)R.tenors.forEach(function(tn,j){var v=vals[j];if(v==null)return;var px=xm(tn),y=Tp+Hd-(v-lo)/(hi-lo)*Hd;x.fillStyle=col;x.beginPath();x.arc(px,y,tn===S.tenor?4:2.6,0,7);x.fill()})}
 draw1(c,'rgba(109,125,119,.8)',1.2);draw1(b,'rgba(242,236,220,.6)',1.2);draw1(a,GOLD,2.4,true);
 x.textAlign='left';x.font='11px ui-monospace,Menlo,monospace';x.fillStyle=GOLDL;x.fillText(dlabel(t),L+6,Tp+12);x.fillStyle='rgba(242,236,220,.7)';x.fillText('−1 lună',L+6,Tp+26);x.fillStyle=DIM;x.fillText('−1 an',L+70,Tp+26);
 R._curveGeo={L:L,Wd:Wd,xm:xm};
}
function drawHist(){
 var f=fit(D.getElementById('rt-hist'));if(!f)return;var x=f.x,L=40,Rr=40,Tp=10,Wd=f.w-L-Rr,H1=Math.round((f.h-34)*.66),Tp2=Tp+H1+12,H2=f.h-Tp2-18;
 var nom=R.ten[S.tenor]||{t:[],v:[]},real=R.real[S.tenor]||null,list=[nom,R.effr].concat(real?[real]:[]),rg=range(list);if(!rg)return;
 yAxis(x,L,Tp,Wd,H1,rg[0],rg[1],function(v){return num(v,1)+'%'});
 line(x,R.effr,L,Tp,Wd,H1,rg[0],rg[1],'rgba(143,184,255,.75)',1.2,true);
 if(real)line(x,real,L,Tp,Wd,H1,rg[0],rg[1],'rgba(115,219,179,.8)',1.2);
 line(x,nom,L,Tp,Wd,H1,rg[0],rg[1],GOLD,1.8);
 var sp=R.spread,r2=range([sp])||[-1,1];r2=[Math.min(r2[0],-.1),Math.max(r2[1],.1)];
 var y0=Tp2+H2-(0-r2[0])/(r2[1]-r2[0])*H2;
 x.fillStyle='rgba(255,255,255,.02)';x.fillRect(L,Tp2,Wd,H2);
 for(var k=1;k<sp.t.length;k++){var px=xOf(sp.t[k-1],L,Wd),px2=xOf(sp.t[k],L,Wd),y=Tp2+H2-(sp.v[k]-r2[0])/(r2[1]-r2[0])*H2;x.fillStyle=sp.v[k]<0?'rgba(224,100,95,.55)':'rgba(115,219,179,.35)';x.fillRect(px,Math.min(y,y0),Math.max(1,px2-px),Math.abs(y-y0))}
 x.strokeStyle='rgba(242,236,220,.25)';x.beginPath();x.moveTo(L,y0);x.lineTo(L+Wd,y0);x.stroke();
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='right';x.fillText(num(r2[1],1),L-4,Tp2+8);x.fillText(num(r2[0],1),L-4,Tp2+H2);x.textAlign='left';x.fillText('10A−2A',L+Wd+4,y0+3);
 timeAxis(x,L,Tp2,Wd,H2);cursorLine(x,L,Tp,Wd,Tp2+H2-Tp);
 var t=cur();x.font='11px ui-monospace,Menlo,monospace';x.textAlign='left';
 var parts=[[GOLD,'Nominal '+S.tenor+' '+num(valAt(nom,t),2)+'%']];if(real)parts.push([JADE,'Real '+num(valAt(real,t),2)+'%']);parts.push([BLUE,'Fed efectiv '+num(valAt(R.effr,t),2)+'%']);parts.push([valAt(sp,t)<0?CRIM:JADE,'10A−2A '+num(valAt(sp,t),2,true)+' pp']);
 var y10=R.ten['10Y'],m3=R.ten['3M'],r10=R.real['10Y'],a10=y10?valAt(y10,t):null,a3=m3?valAt(m3,t):null,b10=r10?valAt(r10,t):null;
 if(a10!=null&&a3!=null)parts.push([a10-a3<0?CRIM:JADE,'10A−3L '+num(a10-a3,2,true)+' pp']);if(a10!=null&&b10!=null)parts.push([IVORY,'Inflație așteptată 10A (breakeven) '+num(a10-b10,2)+'%']);
 var px0=L+6,py0=Tp+12;parts.forEach(function(p){var w=x.measureText(p[1]).width;if(px0+w>L+Wd&&px0>L+6){px0=L+6;py0+=14}x.fillStyle='rgba(7,13,12,.82)';x.fillRect(px0-3,py0-10,w+6,13);x.fillStyle=p[0];x.fillText(p[1],px0,py0);px0+=w+14});
 R._histGeo={L:L,Wd:Wd,Tp:Tp,H:f.h};
 if(W.ZafaLinks)W.ZafaLinks.fill(D.getElementById('rt-links'),'tenor',S.tenor);D.getElementById('rt-hist-title').textContent='Istoric · '+S.tenor+' · '+dlabel(R.t0)+' – '+dlabel(R.t1);
}
function bankRate(b,t){return valAt(b.h,t)}
function bankTrend(b,t){var a=valAt(b.h,t),p=valAt(b.h,t-91*DAY);return a==null||p==null?0:a-p}
function drawBanks(){
 var cv=D.getElementById('rt-banks');if(!cv)return;var n=R.banks.length;cv.style.height=Math.max(120,n*17+16)+'px';
 var f=fit(cv);if(!f)return;var x=f.x,L=128,Rr=58,Tp=8,Wd=f.w-L-Rr,rowH=17,t=cur();
 var rows=R.banks.map(function(b){return {b:b,r:bankRate(b,t),d:bankTrend(b,t)}}).filter(function(o){return o.r!=null}).sort(function(a,b){return b.r-a.r});
 var hi=Math.max.apply(null,rows.map(function(o){return Math.min(o.r,60)}).concat([1])),lo=Math.min(0,Math.min.apply(null,rows.map(function(o){return o.r})));
 var z=L+(0-lo)/(hi-lo)*Wd;
 x.font='11px system-ui,sans-serif';
 rows.forEach(function(o,k){var y=Tp+k*rowH,sel=o.b.code===S.bank;
  if(sel){x.fillStyle='rgba(216,178,116,.12)';x.fillRect(0,y-1,f.w,rowH)}
  x.textAlign='right';x.fillStyle=sel?GOLDL:IVORY;x.fillText(o.b.country,L-8,y+12);
  var v=Math.min(o.r,hi),px=L+(v-lo)/(hi-lo)*Wd;x.fillStyle=o.d<-1e-9?'rgba(115,219,179,.75)':o.d>1e-9?'rgba(224,100,95,.8)':'rgba(242,236,220,.3)';x.fillRect(Math.min(z,px),y+3,Math.max(1.5,Math.abs(px-z)),rowH-7);
  x.textAlign='left';x.fillStyle=sel?GOLDL:IVORY;x.font='11px ui-monospace,Menlo,monospace';x.fillText(num(o.r,2)+'%'+(o.r>hi?' ›':''),L+Wd+6,y+12);x.font='11px system-ui,sans-serif'});
 R._bankRows={rows:rows,Tp:Tp,rowH:rowH};
}
function drawBank(){
 var b=R.banks.filter(function(o){return o.code===S.bank})[0]||R.banks[0];if(!b)return;
 D.getElementById('rt-bank-title').textContent=b.country+' · '+b.bank;
 var t=cur(),r=bankRate(b,t);D.getElementById('rt-bank-sub').textContent='Rata la '+dlabel(t)+': '+num(r,2)+'%'+(b.code==='US'?' (mijlocul intervalului țintă, cum îl publică BIS)':'')+'. Ultima observație BIS: '+dlabel(T(b.asOf))+'.';
 var f=fit(D.getElementById('rt-bank'));if(f){var x=f.x,L=40,Rr=12,Tp=10,Wd=f.w-L-Rr,Hd=f.h-Tp-20,rg=range([b.h])||[0,1];
  yAxis(x,L,Tp,Wd,Hd,rg[0],rg[1],function(v){return num(v,2)+'%'});line(x,b.h,L,Tp,Wd,Hd,rg[0],rg[1],GOLD,2,true);timeAxis(x,L,Tp,Wd,Hd);cursorLine(x,L,Tp,Wd,Hd)}
 var ol=D.getElementById('rt-changes');ol.innerHTML='';var ch=b.changes.slice().reverse().slice(0,8);
 if(!ch.length){ol.innerHTML='<li class="rt-none">Nicio schimbare a ratei în ultimii 3 ani.</li>';return}
 ch.forEach(function(c){var li=D.createElement('li'),d=c.to-c.from;li.innerHTML='<span>'+esc(dlabel(T(c.date)))+'</span><b class="'+(d<0?'up':'dn')+'">'+num(d*100,0,true)+' pb</b><em>'+num(c.from,2)+'% → '+num(c.to,2)+'%</em>';ol.appendChild(li)});
}
function inflColor(v){
 if(v==null)return 'rgba(255,255,255,.03)';
 if(v<0)return 'rgba(143,184,255,.85)';if(v<1.5)return 'rgba(143,184,255,'+(.35+.3*(1.5-v)/1.5).toFixed(2)+')';
 if(v<=2.5)return 'rgba(115,219,179,.75)';if(v<=4)return 'rgba(216,178,116,'+(.45+.35*(v-2.5)/1.5).toFixed(2)+')';
 return 'rgba(224,100,95,'+Math.min(.95,.55+(v-4)/12).toFixed(2)+')';
}
function drawInfl(){
 var I=R.infl,cv=D.getElementById('rt-infl');if(!cv)return;
 if(!I||!I.rows||!I.rows.length){var w=cv.parentNode;w.innerHTML='<p class="ps-empty">Datele de inflație sunt indisponibile acum. Revin la următoarea actualizare.</p>';return}
 var n=I.rows.length,rowH=15;cv.style.height=(n*rowH+28)+'px';var f=fit(cv);if(!f)return;var x=f.x,L=118,Rr=44,Tp=4,Wd=f.w-L-Rr,m=I.months.length,cw=Wd/m;
 var cm=new Date(cur()),ck=cm.getUTCFullYear()+'-'+String(cm.getUTCMonth()+1).padStart(2,'0'),ci=I.months.indexOf(ck);
 if(ci<0&&ck>I.months[m-1])ci=m-1;
 x.font='11px system-ui,sans-serif';
 I.rows.forEach(function(r,k){var y=Tp+k*rowH;x.textAlign='right';x.fillStyle=r.code==='RO'?GOLDL:IVORY;x.fillText(r.name,L-6,y+11);
  for(var j=0;j<m;j++){x.fillStyle=inflColor(r.values[j]);x.fillRect(L+j*cw+.5,y+.5,Math.max(1,cw-1),rowH-1)}
  var lv=null;for(var j2=Math.min(m-1,ci<0?m-1:ci);j2>=0;j2--){if(r.values[j2]!=null){lv=r.values[j2];break}}
  x.textAlign='left';x.fillStyle=IVORY;x.font='10.5px ui-monospace,Menlo,monospace';x.fillText(num(lv,1)+'%',L+Wd+5,y+11);x.font='11px system-ui,sans-serif'});
 if(ci>=0){x.strokeStyle=GOLDL;x.lineWidth=1.4;x.strokeRect(L+ci*cw,Tp,cw,n*rowH)}
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='center';
 I.months.forEach(function(mo,j){if(mo.slice(5)==='01'||j===m-1)x.fillText(j===m-1?mlabel(mo):mo.slice(0,4),L+j*cw+cw/2,Tp+n*rowH+14)});
 R._inflGeo={L:L,Tp:Tp,rowH:rowH,cw:cw,m:m};
}
/* 3D relief of inflation: country x month x annual rate (shared ZafaSurface); heights clamped to -1..10% */
var INF3=null,INF3C=null;
function infl3Month(){var I=R.infl,m=I.months.length,cm=new Date(cur()),ck=cm.getUTCFullYear()+'-'+String(cm.getUTCMonth()+1).padStart(2,'0'),ci=I.months.indexOf(ck);return ci<0?(ck>I.months[m-1]?m-1:0):ci}
function drawInfl3(){
 var cv=D.getElementById('rt-infl3'),I=R.infl;if(!cv||!W.ZafaSurface||!I||!I.rows||!I.rows.length)return;
 if(INF3C==null)INF3C=I.rows.some(function(r){return r.code==='RO'})?'RO':I.rows[0].code;
 if(!INF3)INF3=W.ZafaSurface.create(cv,{yaw:-.55,pitch:.56,
  rows:function(){return I.months.length},cols:function(){return I.rows.length},
  val:function(k,j){var v=I.rows[j].values[k];return v==null?null:Math.max(-1,Math.min(10,v))},
  range:function(){return [-1,10]},sig:function(){return INF3C},
  cursor:function(){var j=-1;I.rows.forEach(function(r,i){if(r.code===INF3C)j=i});return {k:infl3Month(),j:j}},
  mark:function(k,j){var r=I.rows[j];return r?r.name+' · '+num(r.values[k],1)+'% · '+mlabel(I.months[k]):''},
  colTicks:function(){var n=I.rows.length,st=Math.max(1,Math.ceil(n/9));return I.rows.map(function(r,i){return {j:i,text:r.code}}).filter(function(t,i){return i%st===0||I.rows[i].code===INF3C})},
  rowTicks:function(){var m=I.months.length;return [0,m>>1,m-1].map(function(k){return {k:k,text:I.months[k]}})},
  note:function(){return 'inflație anuală −1% – 10% (plafonat) · sus = mai mare'},
  pick:function(k,j){INF3C=I.rows[j].code;var i=at(R.t,T(I.months[k]+'-28'));if(i>=0){play(false);setDay(i)}else draw()}});
 INF3.draw();
}
/* real policy rate = policy rate at the end of the month minus that month's annual inflation (ex-post, not expectations).
   Euro-area countries share the ECB rate but keep their own inflation; the EU aggregate has no single bank and is left out. */
var REALMAP={US:'US',UK:'GB',EA:'XM'};
function realRates(m,t){
 var I=m.infl;if(!I||!Array.isArray(I.months)||!I.rows)return [];
 var d=new Date(t),ck=d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0'),mi=-1;
 for(var k=I.months.length-1;k>=0;k--)if(I.months[k]<=ck){mi=k;break}
 if(mi<0)return [];var out=[];
 I.rows.forEach(function(r){
  if(r.code==='EU')return;var bc=REALMAP[r.code]||(EURO[r.code]?'XM':r.code),b=null;
  for(var i=0;i<m.banks.length;i++)if(m.banks[i].code===bc){b=m.banks[i];break}
  if(!b)return;var j=mi;while(j>=0&&j>mi-3&&(r.values[j]==null||!isFinite(r.values[j])))j--;
  if(j<0||j<=mi-3||r.values[j]==null)return;
  var p=I.months[j].split('-'),end=Date.UTC(+p[0],+p[1],0),rate=valAt(b.h,Math.min(end,t));if(rate==null)return;
  out.push({code:r.code,name:r.name,bank:bc,rate:rate,infl:r.values[j],month:I.months[j],real:rate-r.values[j]});
 });
 return out.sort(function(a,b){return b.real-a.real});
}
function drawReal(){
 var cv=D.getElementById('rt-real');if(!cv)return;var rows=realRates(R,cur()),note=D.getElementById('rt-real-note');
 if(!rows.length){cv.style.height='60px';var f0=fit(cv);if(f0){f0.x.fillStyle=MUTED;f0.x.font='12px system-ui,sans-serif';f0.x.fillText('Indisponibil pentru data aleasă.',8,30)}if(note)note.textContent='';R._realRows=null;return}
 var rowH=17,Tp=8;cv.style.height=(rows.length*rowH+16)+'px';var f=fit(cv);if(!f)return;var x=f.x,L=128,Rr=f.w<520?70:210,Wd=f.w-L-Rr;
 var lo=Math.min(0,Math.floor(rows[rows.length-1].real)),hi=Math.max(1,Math.ceil(rows[0].real)),z=L+(0-lo)/(hi-lo)*Wd;
 x.strokeStyle='rgba(242,236,220,.25)';x.beginPath();x.moveTo(z+.5,Tp-2);x.lineTo(z+.5,Tp+rows.length*rowH);x.stroke();
 rows.forEach(function(o,k){var y=Tp+k*rowH,sel=o.bank===S.bank;
  if(sel){x.fillStyle='rgba(216,178,116,.10)';x.fillRect(0,y-1,f.w,rowH)}
  x.font='11px system-ui,sans-serif';x.textAlign='right';x.fillStyle=o.code==='RO'?GOLDL:IVORY;x.fillText(o.name,L-8,y+12);
  var px=L+(o.real-lo)/(hi-lo)*Wd;x.fillStyle=o.real<0?'rgba(224,100,95,.8)':'rgba(216,178,116,.8)';x.fillRect(Math.min(z,px),y+3,Math.max(1.5,Math.abs(px-z)),rowH-7);
  x.textAlign='left';x.font='11px ui-monospace,Menlo,monospace';x.fillStyle=o.code==='RO'?GOLDL:IVORY;
  x.fillText(num(o.real,1,true)+' pp'+(f.w<520?'':'  ·  '+num(o.rate,2)+'% − '+num(o.infl,1)+'%'),L+Wd+6,y+12)});
 R._realRows={rows:rows,Tp:Tp,rowH:rowH};
 var ms={};rows.forEach(function(o){ms[o.month]=1});var mk=Object.keys(ms).sort();
 if(note)note.textContent='Inflația folosită: '+mk.map(mlabel).join(', ')+'. Negativ = dobânda nu acoperă creșterea prețurilor din ultimul an. Zona euro: aceeași rată BCE, inflația fiecărei țări.';
}
function spark(cv,s,col){
 var f=fit(cv);if(!f||!s.t.length)return;var x=f.x,rg=range([s]);var L=2,Tp=3,Wd=f.w-4,Hd=f.h-6;
 line(x,s,L,Tp,Wd,Hd,rg[0],rg[1],col,1.3);var px=xOf(now(),L,Wd);x.strokeStyle='rgba(216,178,116,.8)';x.beginPath();x.moveTo(px,0);x.lineTo(px,f.h);x.stroke();
 if(S.hover!=null){px=xOf(S.hover,L,Wd);x.strokeStyle='rgba(242,236,220,.5)';x.setLineDash([3,3]);x.beginPath();x.moveTo(px,0);x.lineTo(px,f.h);x.stroke();x.setLineDash([])}
}
function buildFx(){
 var box=D.getElementById('rt-fx');box.innerHTML='';
 if(!R.fx.length){box.innerHTML='<p class="ps-empty">Cursurile BCE sunt indisponibile acum. Revin la următoarea actualizare.</p>';return}
 R.fx.forEach(function(c){var d=D.createElement('div');d.className='rt-fx-card'+(c.code==='RON'?' ro':'');d.innerHTML='<div class="h"><b>EUR/'+esc(c.code)+'</b><span>'+esc(c.name)+'</span></div><div class="v"><strong></strong><em></em></div><canvas aria-hidden="true"></canvas>';box.appendChild(d);c.el=d});
}
function drawFx(){
 var t=cur();R.fx.forEach(function(c){if(!c.el)return;var v=valAt(c.h,t),p=valAt(c.h,t-365*DAY),ch=v!=null&&p?100*(v/p-1):null;
  c.el.querySelector('strong').textContent=num(v,v>=100?2:4);var em=c.el.querySelector('em');em.textContent=ch==null?'—':num(ch,1,true)+'% în 1 an';em.className=ch==null?'':ch>0?'up':'dn';
  spark(c.el.querySelector('canvas'),c.h,c.code==='RON'?GOLD:'rgba(242,236,220,.75)')});
}
function drawEnergy(){
 var cv=D.getElementById('rt-energy');if(!cv)return;
 if(!R.energy.length){cv.parentNode.innerHTML='<p class="ps-empty">Prețurile EIA sunt indisponibile acum. Revin la următoarea actualizare.</p>';return}
 var f=fit(cv);if(!f)return;var x=f.x,L=40,Rr=40,Tp=10,Wd=f.w-L-Rr,Hd=f.h-Tp-20;
 var oil=R.energy.filter(function(e){return e.code!=='HH'}),gas=R.energy.filter(function(e){return e.code==='HH'})[0];
 var r1=range(oil.map(function(e){return e.h}))||[0,1];yAxis(x,L,Tp,Wd,Hd,r1[0],r1[1],function(v){return '$'+num(v,0)});
 if(gas){var r2=range([gas.h]),gs=gas.h.v.slice().sort(function(a,b){return a-b}),p99=gs[Math.floor((gs.length-1)*.99)],top=gs[gs.length-1],clip=top>p99*1.6;if(clip)r2=[r2[0],p99*1.25];r2[0]=Math.max(0,Math.floor(r2[0]));r2[1]=r2[0]+4*Math.ceil((r2[1]-r2[0])/4);x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=BLUE;x.textAlign='left';for(var k=0;k<=4;k++){var v=r2[0]+(r2[1]-r2[0])*k/4;x.fillText('$'+num(v,1),L+Wd+4,Tp+Hd-k/4*Hd+3)}x.save();x.beginPath();x.rect(L,Tp,Wd,Hd);x.clip();line(x,gas.h,L,Tp,Wd,Hd,r2[0],r2[1],'rgba(143,184,255,.8)',1.2);x.restore();if(clip){x.fillStyle=BLUE;x.textAlign='right';x.fillText('HH: vârf $'+num(top,1)+' în afara scalei',L+Wd-4,Tp+12)}}
 var cols={WTI:GOLD,BRENT:'#f0a94b'};oil.forEach(function(e){line(x,e.h,L,Tp,Wd,Hd,r1[0],r1[1],cols[e.code]||IVORY,1.6)});
 timeAxis(x,L,Tp,Wd,Hd);cursorLine(x,L,Tp,Wd,Hd);
 var t=cur(),px0=L+6;x.font='11px ui-monospace,Menlo,monospace';x.textAlign='left';
 R.energy.forEach(function(e){var s=e.code+' '+(e.code==='HH'?'$'+num(valAt(e.h,t),2):'$'+num(valAt(e.h,t),2));x.fillStyle=e.code==='HH'?BLUE:cols[e.code]||IVORY;x.fillText(s,px0,Tp+12);px0+=x.measureText(s).width+14});
 R._enGeo={L:L,Wd:Wd};
}
function heroes(){
 var box=D.getElementById('rt-heroes'),t=cur(),cards=[];
 function hero(kick,title,val,cls,sub){cards.push('<div class="ps-hero rt-hero"><small>'+esc(kick)+'</small><strong>'+esc(title)+'</strong><div class="v '+(cls||'')+'">'+esc(val)+'</div><div class="p">'+esc(sub)+'</div></div>')}
 var y10=valAt(R.ten['10Y'],t),y10p=valAt(R.ten['10Y'],t-30*DAY);hero('SUA · Treasury','Randament 10 ani',num(y10,2)+'%','',num(y10!=null&&y10p!=null?(y10-y10p)*100:null,0,true)+' pb într-o lună');
 var sp=valAt(R.spread,t);hero('Curba SUA','10 ani − 2 ani',num(sp,2,true)+' pp',sp<0?'dn':'up',sp<0?'inversată':'pozitivă');
 [['RO','BNR · România'],['XM','BCE · Zona euro'],['US','Fed · SUA']].forEach(function(p){var b=R.banks.filter(function(o){return o.code===p[0]})[0];if(!b)return;var d=bankTrend(b,t);var rr=bankRate(b,t);hero(p[1],p[0]==='US'?'Intervalul țintă':'Rata de politică',p[0]==='US'&&rr>=.125?num(rr-.125,2)+'–'+num(rr+.125,2)+'%':num(rr,2)+'%',d<0?'up':d>0?'dn':'',d?num(d*100,0,true)+' pb în 3 luni':'neschimbată în 3 luni')});
 if(R.infl){var ro=R.infl.rows.filter(function(r){return r.code==='RO'})[0],eu=R.infl.rows.filter(function(r){return r.code==='EA'})[0];if(ro){var lv=null,lm='';for(var j=ro.values.length-1;j>=0;j--){if(ro.values[j]!=null){lv=ro.values[j];lm=R.infl.months[j];break}}hero('Inflație · România','HICP anual',num(lv,1)+'%',lv>4?'dn':'',mlabel(lm)+(eu?' · zona euro '+num(eu.values[eu.values.length-1],1)+'%':''))}}
 box.innerHTML=cards.slice(0,6).join('');
}
function chips(){
 var t=now(),out=[];function chip(k,v){out.push('<span class="ps-chip">'+esc(k)+' <b>'+esc(v)+'</b></span>')}
 chip('UST 10A',num(valAt(R.ten['10Y'],t),2)+'%');chip('UST 2A',num(valAt(R.ten['2Y'],t),2)+'%');chip('Fed efectiv',num(valAt(R.effr,t),2)+'%');
 var ron=R.fx.filter(function(c){return c.code==='RON'})[0],usd=R.fx.filter(function(c){return c.code==='USD'})[0];if(ron)chip('EUR/RON',num(valAt(ron.h,t),4));if(usd)chip('EUR/USD',num(valAt(usd.h,t),4));
 R.energy.forEach(function(e){if(e.code!=='HH')chip(e.code,'$'+num(valAt(e.h,t),2))});
 D.getElementById('rt-chips').innerHTML=out.join('');
}
function tape(){
 var items=[],t=R.t1;
 R.banks.forEach(function(b){var c=b.changes[b.changes.length-1];if(c&&T(c.date)>t-120*DAY){var d=c.to-c.from;items.push('<button type="button" data-bank="'+esc(b.code)+'" class="'+(d<0?'up':'dn')+'">'+esc(b.country)+' '+num(d*100,0,true)+' pb → '+num(c.to,2)+'% · '+esc(dlabel(T(c.date)))+'</button>')}});
 var sp=R.spread.v[R.spread.v.length-1];if(sp!=null)items.push('<span>Curba SUA 10A−2A '+num(sp,2,true)+' pp</span>');
 if(!items.length)items.push('<span>Nicio decizie de dobândă în ultimele 4 luni.</span>');
 var run=D.getElementById('rt-tape-run');run.innerHTML=items.join('')+items.join('');
}
function foot(){
 var s=R.s,rows=[];function src(k,label){var v=s[k];if(v)rows.push('<p><b>'+esc(label)+':</b> '+esc(v.source)+'. Ultima observație: '+esc(String(v.asOf))+'. Licență: '+esc(v.licence||'')+'. <a href="'+esc(v.url||'#')+'" rel="noopener" target="_blank">Sursa ↗</a></p>');else rows.push('<p><b>'+esc(label)+':</b> indisponibil acum; sursa nu a răspuns la ultima actualizare.</p>')}
 src('curve','Curba SUA');src('policy','Băncile centrale');src('fx','Valute');src('inflation','Inflație');src('energy','Energie');
 rows.push('<p>Datele se actualizează automat în fiecare zi lucrătoare. Fiecare cifră are data ei; când o sursă cade, rămân ultimele date bune, cu data lor. Nimic nu este estimat. Nu este o recomandare de investiții.</p>');
 D.getElementById('rt-foot').innerHTML=rows.join('');
}
function live(){
 var l=D.getElementById('rt-live');var bad=Object.keys(R.errors).length;l.classList.toggle('stale',bad>0);
 l.querySelector('span').textContent='Date oficiale · curba din '+dlabel(R.t1)+(bad?' · '+(bad===1?'o sursă indisponibilă':bad+' surse indisponibile'):'');
}
function syncTenors(){var box=D.getElementById('rt-tenors');[].forEach.call(box.querySelectorAll('button'),function(b){b.setAttribute('aria-pressed',b.dataset.t===S.tenor?'true':'false')})}
/* ---------- 3D surface: date x maturity x yield, drawn back to front on a plain canvas ---------- */
var SF={yaw:-.62,pitch:.5,geo:null,drag:null};
function surfColor(q){   /* q in 0..1: low = jade, middle = gold, high = crimson */
 q=Math.max(0,Math.min(1,q));var a=q<.5?[58,150,125]:[216,178,116],b=q<.5?[216,178,116]:[224,100,95],k=q<.5?q*2:(q-.5)*2;
 return [Math.round(a[0]+(b[0]-a[0])*k),Math.round(a[1]+(b[1]-a[1])*k),Math.round(a[2]+(b[2]-a[2])*k)];
}
function surfGrid(){
 if(SF.grid&&SF.grid.n===R.t.length)return SF.grid;
 var step=Math.max(1,Math.round(R.t.length/130)),rows=[],lo=Infinity,hi=-Infinity;
 for(var i=(R.t.length-1)%step;i<R.t.length;i+=step){rows.push(i);R.curve[i].forEach(function(v){if(v!=null){if(v<lo)lo=v;if(v>hi)hi=v}})}
 SF.grid={n:R.t.length,rows:rows,lo:lo,hi:hi,u:R.tenors.map(function(tn){return Math.sqrt(TEN_Y[tn]/30)*2-1})};return SF.grid;
}
function surfProject(f,G){
 var cy=Math.cos(SF.yaw),sy=Math.sin(SF.yaw),sp=Math.sin(SF.pitch),sx=Math.min(f.w*.3,f.h*.78),hz=f.h*.3,cx=f.w/2,base=f.h*.64;
 return function(u,v,w){var X=u*cy-v*sy,Y=u*sy+v*cy;return [cx+X*sx,base+Y*sp*sx*.72-w*hz,Y]};
}
function drawSurface(){
 var cv=D.getElementById('rt-surf');if(!cv)return;var f=fit(cv);if(!f)return;var x=f.x,G=surfGrid(),P=surfProject(f,G),nr=G.rows.length,nt=R.tenors.length;
 function vv(k){return nr>1?k/(nr-1)*2-1:0}
 function ww(val){return (val-G.lo)/(G.hi-G.lo||1)}
 var pts=[],k,j;for(k=0;k<nr;k++){var row=R.curve[G.rows[k]],pr=[];for(j=0;j<nt;j++){pr.push(row[j]==null?null:P(G.u[j],vv(k),ww(row[j])))}pts.push(pr)}
 /* floor frame */
 x.strokeStyle='rgba(255,255,255,.14)';x.lineWidth=1;x.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].forEach(function(c,i){var p=P(c[0],c[1],0);if(i)x.lineTo(p[0],p[1]);else x.moveTo(p[0],p[1])});x.stroke();
 var quads=[];for(k=0;k<nr-1;k++)for(j=0;j<nt-1;j++){var a=pts[k][j],b=pts[k][j+1],c=pts[k+1][j+1],d=pts[k+1][j];if(!a||!b||!c||!d)continue;
  var r0=R.curve[G.rows[k]],r1=R.curve[G.rows[k+1]];quads.push([(a[2]+b[2]+c[2]+d[2])/4,a,b,c,d,(r0[j]+r0[j+1]+r1[j]+r1[j+1])/4])}
 quads.sort(function(p,q){return p[0]-q[0]});
 quads.forEach(function(q){var c=surfColor(ww(q[5])),sh=.55+.45*Math.max(0,Math.min(1,(q[1][1]-q[4][1])/14+.5));x.fillStyle='rgba('+Math.round(c[0]*sh)+','+Math.round(c[1]*sh)+','+Math.round(c[2]*sh)+',.94)';x.strokeStyle='rgba(5,9,8,.35)';x.lineWidth=.5;
  x.beginPath();x.moveTo(q[1][0],q[1][1]);x.lineTo(q[2][0],q[2][1]);x.lineTo(q[3][0],q[3][1]);x.lineTo(q[4][0],q[4][1]);x.closePath();x.fill();x.stroke()});
 /* cursor day: a ridge across maturities; selected maturity: a line through time */
 var t=cur(),di=at(R.t,t),vd=R.t.length>1?di/(R.t.length-1)*2-1:0,day=R.curve[Math.max(0,di)],sj=R.tenors.indexOf(S.tenor);
 if(sj>=0){x.strokeStyle='rgba(242,236,220,.85)';x.lineWidth=1.3;x.beginPath();var on=false;for(k=0;k<nr;k++){var p=pts[k][sj];if(!p)continue;if(on)x.lineTo(p[0],p[1]);else{x.moveTo(p[0],p[1]);on=true}}x.stroke()}
 if(day){x.strokeStyle=GOLDL;x.lineWidth=2.4;x.shadowColor='rgba(241,213,157,.8)';x.shadowBlur=8;x.beginPath();var on2=false,mark=null;for(j=0;j<nt;j++){if(day[j]==null)continue;var q2=P(G.u[j],vd,ww(day[j]));if(on2)x.lineTo(q2[0],q2[1]);else{x.moveTo(q2[0],q2[1]);on2=true}if(j===sj)mark=q2}x.stroke();x.shadowBlur=0;
  if(mark){x.fillStyle=IVORY;x.beginPath();x.arc(mark[0],mark[1],4,0,7);x.fill();x.font='600 11.5px ui-monospace,Menlo,monospace';x.textAlign=mark[0]>f.w-150?'right':'left';x.fillStyle=IVORY;x.fillText(S.tenor+' · '+num(day[sj],2)+'% · '+dlabel(R.t[Math.max(0,di)]),mark[0]+(mark[0]>f.w-150?-9:9),mark[1]-9)}}
 /* labels on the floor edges */
 x.font='10px ui-monospace,Menlo,monospace';x.fillStyle=DIM;x.textAlign='center';
 var front=Math.cos(SF.yaw)>=0?1:-1;['1M','2Y','10Y','30Y'].forEach(function(tn){var jj=R.tenors.indexOf(tn);if(jj<0)return;var p=P(G.u[jj],front*1.08,0);x.fillText(tn,p[0],p[1]+4)});
 var side=Math.sin(SF.yaw)>=0?-1:1;[0,.5,1].forEach(function(fr){var ii=Math.round(fr*(R.t.length-1)),p=P(side*1.1,fr*2-1,0);x.fillText(String(new Date(R.t[ii]).getUTCFullYear())+'-'+('0'+(new Date(R.t[ii]).getUTCMonth()+1)).slice(-2),p[0],p[1]+4)});
 x.textAlign='left';x.fillText(num(G.lo,1)+'% – '+num(G.hi,1)+'%',8,14);
 SF.geo={pts:pts,G:G};
}
function surfPick(ev){
 var cv=D.getElementById('rt-surf'),g=SF.geo;if(!g)return null;var r=cv.getBoundingClientRect(),mx=ev.clientX-r.left,my=ev.clientY-r.top,best=null,bd=900;
 for(var k=0;k<g.pts.length;k++)for(var j=0;j<g.pts[k].length;j++){var p=g.pts[k][j];if(!p)continue;var d=(p[0]-mx)*(p[0]-mx)+(p[1]-my)*(p[1]-my);if(d<bd){bd=d;best=[g.G.rows[k],j]}}
 return best;
}
function bindSurface(){
 var cv=D.getElementById('rt-surf');if(!cv)return;
 cv.addEventListener('pointerdown',function(e){SF.drag={x:e.clientX,y:e.clientY,yaw:SF.yaw,pitch:SF.pitch,moved:false};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
 cv.addEventListener('pointermove',function(e){var d=SF.drag;if(!d)return;var dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)>4)d.moved=true;if(!d.moved)return;SF.yaw=d.yaw+dx*.008;SF.pitch=Math.max(.18,Math.min(1.15,d.pitch+dy*.006));drawSurface()});
 function up(e){var d=SF.drag;SF.drag=null;if(!d||d.moved)return;var p=surfPick(e);if(p){S.tenor=R.tenors[p[1]];syncTenors();setDay(p[0])}}
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',function(){SF.drag=null});
 cv.addEventListener('keydown',function(e){if(e.key==='ArrowLeft'){SF.yaw-=.12;drawSurface();e.preventDefault()}else if(e.key==='ArrowRight'){SF.yaw+=.12;drawSurface();e.preventDefault()}else if(e.key==='ArrowUp'){SF.pitch=Math.min(1.15,SF.pitch+.08);drawSurface();e.preventDefault()}else if(e.key==='ArrowDown'){SF.pitch=Math.max(.18,SF.pitch-.08);drawSurface();e.preventDefault()}});
}
/* World map of policy rates: countries from the site's own Natural Earth file, coloured by the rate at the cursor day */
var EURO={AT:1,BE:1,BG:1,HR:1,CY:1,EE:1,FI:1,FR:1,DE:1,GR:1,IE:1,IT:1,LV:1,LT:1,LU:1,MT:1,NL:1,PT:1,SK:1,SI:1,ES:1};
var MAP={feat:null,asked:false,hover:null};
function mapBank(iso){var code=EURO[iso]?'XM':iso;for(var i=0;i<R.banks.length;i++)if(R.banks[i].code===code)return R.banks[i];return null}
function mapCol(q){var c=surfColor(q);return 'rgb('+c[0]+','+c[1]+','+c[2]+')'}
function mapXY(lon,lat,w,h){return [(lon+180)/360*w,(84-lat)/142*h]}
function mapLoad(){
 if(MAP.asked||!W.fetch)return;MAP.asked=true;
 W.fetch('./assets/geo/ne_110m_admin_0_countries.geojson').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(g){
  MAP.feat=(g.features||[]).map(function(f){var p=f.properties||{},gm=f.geometry||{},polys=gm.type==='Polygon'?[gm.coordinates]:gm.type==='MultiPolygon'?gm.coordinates:[];
   return {iso:String(p.ISO_A2_EH||p.ISO_A2||''),name:String(p.NAME||''),rings:polys.map(function(pl){return pl[0]}).filter(function(r){return Array.isArray(r)&&r.length>2})}}).filter(function(f){return f.rings.length&&f.name!=='Antarctica'});
  drawMap()}).catch(function(){MAP.feat=[];drawMap()});
}
function drawMap(){
 var cv=D.getElementById('rt-map');if(!cv)return;var wrap=cv.parentNode,ww=wrap&&wrap.clientWidth||0;if(ww)cv.style.height=Math.round(Math.min(470,Math.max(170,ww/2.53)))+'px';
 var f=fit(cv);if(!f)return;var x=f.x;
 if(!MAP.feat){mapLoad();x.fillStyle=DIM;x.font='12px system-ui,sans-serif';x.textAlign='center';x.fillText('Se încarcă harta…',f.w/2,f.h/2);return}
 if(!MAP.feat.length){x.fillStyle=DIM;x.font='12px system-ui,sans-serif';x.textAlign='center';x.fillText('Harta nu a putut fi încărcată',f.w/2,f.h/2);return}
 var t=cur();MAP.w=f.w;MAP.h=f.h;
 MAP.feat.forEach(function(c){var b=mapBank(c.iso),r=b?bankRate(b,t):null,sel=b&&b.code===S.bank,hov=MAP.hover===c;
  x.beginPath();c.rings.forEach(function(rg){for(var i=0;i<rg.length;i++){var p=mapXY(rg[i][0],rg[i][1],f.w,f.h);if(i)x.lineTo(p[0],p[1]);else x.moveTo(p[0],p[1])}x.closePath()});
  x.fillStyle=r==null?'rgba(255,255,255,.05)':mapCol(r/15);x.fill();
  x.strokeStyle=sel?GOLDL:hov?'rgba(242,236,220,.8)':'rgba(7,13,12,.9)';x.lineWidth=sel?1.4:hov?1.1:.5;x.stroke()});
 var lw=Math.min(220,f.w*.3),lx=12,ly=f.h-26;for(var i=0;i<lw;i++){x.fillStyle=mapCol(i/lw);x.fillRect(lx+i,ly,1.5,7)}
 x.fillStyle=MUTED;x.font='10px "JetBrains Mono",Consolas,monospace';x.textBaseline='top';x.textAlign='left';x.fillText('0%',lx,ly+10);x.textAlign='right';x.fillText('15%+',lx+lw,ly+10);
}
function mapAt(ev,cv){
 if(!MAP.feat||!MAP.w)return null;var p=rel(ev,cv),lon=p.x/MAP.w*360-180,lat=84-p.y/MAP.h*142;
 for(var k=MAP.feat.length-1;k>=0;k--){var c=MAP.feat[k];for(var j=0;j<c.rings.length;j++){var rg=c.rings[j],inside=false;
  for(var a=0,b=rg.length-1;a<rg.length;b=a++){var ya=rg[a][1],yb=rg[b][1];if((ya>lat)!==(yb>lat)&&lon<(rg[b][0]-rg[a][0])*(lat-ya)/(yb-ya)+rg[a][0])inside=!inside}
  if(inside)return c}}
 return null;
}
function esc(s){return String(s).replace(/[&<>"']/g,function(ch){return '&#'+ch.charCodeAt(0)+';'})}
function bindMap(){
 var cv=D.getElementById('rt-map');if(!cv||!cv.addEventListener)return;
 function move(ev){var c=mapAt(ev,cv);if(c!==MAP.hover){MAP.hover=c;drawMap()}if(!c){hideTip();return}var b=mapBank(c.iso),r=b?bankRate(b,cur()):null;
  showTip(ev,'<b>'+esc(c.name)+'</b><br>'+(b&&r!=null?esc(b.bank)+' · '+num(r,2)+'%':'fără rată în datele BIS'))}
 cv.addEventListener('pointermove',move);cv.addEventListener('pointerdown',move);
 cv.addEventListener('pointerleave',function(ev){if(ev.pointerType==='touch')return;MAP.hover=null;hideTip();drawMap()});
 cv.addEventListener('click',function(ev){var c=mapAt(ev,cv),b=c&&mapBank(c.iso);if(b)setBank(b.code)});
}
function draw(){drawCurve();drawSurface();drawHist();drawMap();drawBanks();drawBank();drawInfl();drawReal();drawInfl3();drawFx();drawEnergy();heroes();chips()}

/* ---------- interaction ---------- */
function showTip(ev,html){if(!tip)return;tip.innerHTML=html;tip.hidden=false;var r=tip.getBoundingClientRect(),x=ev.clientX+14,y=ev.clientY+14;if(x+r.width>W.innerWidth-8)x=ev.clientX-r.width-14;if(y+r.height>W.innerHeight-8)y=ev.clientY-r.height-14;tip.style.left=x+'px';tip.style.top=y+'px'}
function hideTip(){if(tip)tip.hidden=true}
function rel(ev,cv){var r=cv.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top}}
function timeHover(cv,geo){
 cv.addEventListener('pointermove',function(ev){var g=geo();if(!g)return;var p=rel(ev,cv);if(p.x<g.L||p.x>g.L+g.Wd){if(S.hover!=null){S.hover=null;draw()}hideTip();return}
  var t=tOf(p.x,g.L,g.Wd),k=at(R.t,t);if(k<0)return;S.hover=R.t[k];draw();showTip(ev,'<b>'+esc(dlabel(S.hover))+'</b><br>Clic ca să fixezi ziua.')});
 cv.addEventListener('pointerleave',function(){S.hover=null;hideTip();draw()});
 cv.addEventListener('click',function(ev){var g=geo();if(!g)return;var p=rel(ev,cv),k=at(R.t,tOf(p.x,g.L,g.Wd));if(k>=0){S.hover=null;setDay(k)}});
}
function bind(){
 tip=D.getElementById('rt-tip');
 var r=D.getElementById('rt-day');r.max=R.t.length-1;r.addEventListener('input',function(){play(false);setDay(+r.value)});
 D.getElementById('rt-prev').addEventListener('click',function(){play(false);setDay(S.i-1)});
 D.getElementById('rt-next').addEventListener('click',function(){play(false);setDay(S.i+1)});
 D.getElementById('rt-latest').addEventListener('click',function(){play(false);setDay(R.t.length-1)});
 D.getElementById('rt-play').addEventListener('click',function(){play(!S.playing)});
 var tb=D.getElementById('rt-tenors');R.tenors.forEach(function(tn){var b=D.createElement('button');b.type='button';b.className='ps-btn';b.dataset.t=tn;b.textContent=tn;b.addEventListener('click',function(){setTenor(tn)});tb.appendChild(b)});syncTenors();
 var cc=D.getElementById('rt-curve');
 cc.addEventListener('pointermove',function(ev){var g=R._curveGeo;if(!g)return;var p=rel(ev,cc),best=null,bd=1e9;R.tenors.forEach(function(tn,j){var d=Math.abs(g.xm(tn)-p.x);if(d<bd){bd=d;best=j}});if(best==null||bd>30){hideTip();return}
  var t=cur(),a=curveAt(t),b=curveAt(t-30*DAY),c=curveAt(t-365*DAY),tn=R.tenors[best];
  showTip(ev,'<b>'+tn+'</b><br>'+esc(dlabel(t))+': '+num(a&&a[best],2)+'%<br>−1 lună: '+num(b&&b[best],2)+'%<br>−1 an: '+num(c&&c[best],2)+'%')});
 cc.addEventListener('pointerleave',hideTip);
 cc.addEventListener('click',function(ev){var g=R._curveGeo;if(!g)return;var p=rel(ev,cc),best=null,bd=1e9;R.tenors.forEach(function(tn){var d=Math.abs(g.xm(tn)-p.x);if(d<bd){bd=d;best=tn}});if(best&&bd<=30)setTenor(best)});
 timeHover(D.getElementById('rt-hist'),function(){return R._histGeo});
 timeHover(D.getElementById('rt-bank'),function(){var cv=D.getElementById('rt-bank'),w=cv.getBoundingClientRect().width;return {L:40,Wd:w-52}});
 var ec=D.getElementById('rt-energy');if(ec)timeHover(ec,function(){return R._enGeo});
 var bc=D.getElementById('rt-banks');
 function bankAt(ev){var g=R._bankRows;if(!g)return null;var p=rel(ev,bc),k=Math.floor((p.y-g.Tp)/g.rowH);return g.rows[k]||null}
 bc.addEventListener('pointermove',function(ev){var o=bankAt(ev);if(!o){hideTip();return}var c=o.b.changes[o.b.changes.length-1];showTip(ev,'<b>'+esc(o.b.country)+' · '+esc(o.b.bank)+'</b><br>'+num(o.r,2)+'% la '+esc(dlabel(cur()))+'<br>3 luni: '+num(o.d*100,0,true)+' pb'+(c?'<br>Ultima schimbare: '+esc(dlabel(T(c.date))):''))});
 bc.addEventListener('pointerleave',hideTip);bc.addEventListener('click',function(ev){var o=bankAt(ev);if(o)setBank(o.b.code)});
 var rc=D.getElementById('rt-real');
 if(rc){var realAt=function(ev){var g=R._realRows;if(!g)return null;var p=rel(ev,rc),k=Math.floor((p.y-g.Tp)/g.rowH);return g.rows[k]||null};
  rc.addEventListener('pointermove',function(ev){var o=realAt(ev);if(!o){hideTip();return}showTip(ev,'<b>'+esc(o.name)+'</b><br>Rata: '+num(o.rate,2)+'%<br>Inflație '+esc(mlabel(o.month))+': '+num(o.infl,1)+'%<br>Rată reală: '+num(o.real,1,true)+' pp')});
  rc.addEventListener('pointerleave',hideTip);rc.addEventListener('click',function(ev){var o=realAt(ev);if(o)setBank(o.bank)})}
 var ic=D.getElementById('rt-infl');
 if(ic){ic.addEventListener('pointermove',function(ev){var g=R._inflGeo;if(!g)return;var p=rel(ev,ic),k=Math.floor((p.y-g.Tp)/g.rowH),j=Math.floor((p.x-g.L)/g.cw),r=R.infl.rows[k];if(!r||j<0||j>=g.m){hideTip();return}
  showTip(ev,'<b>'+esc(r.name)+'</b> · '+esc(mlabel(R.infl.months[j]))+'<br>Inflație anuală: '+num(r.values[j],1)+'%<br><span>'+esc(r.source)+'</span>')});
  ic.addEventListener('pointerleave',hideTip);
  ic.addEventListener('click',function(ev){var g=R._inflGeo;if(!g)return;var p=rel(ev,ic),j=Math.floor((p.x-g.L)/g.cw);if(j<0||j>=g.m)return;var mo=R.infl.months[j].split('-'),t=Date.UTC(+mo[0],+mo[1],0),k=at(R.t,t);if(k>=0)setDay(k)})}
 D.getElementById('rt-tape-run').addEventListener('click',function(ev){var b=ev.target.closest('button[data-bank]');if(b){setBank(b.dataset.bank);D.getElementById('rt-bank').scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})}});
 D.addEventListener('keydown',function(ev){if(ev.target&&/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))return;if(ev.key==='ArrowLeft'){setDay(S.i-1)}else if(ev.key==='ArrowRight'){setDay(S.i+1)}else if(ev.key==='p'){play(!S.playing)}});
 var rz=null;W.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(draw,120)});
}
function sky(){
 var cv=D.getElementById('ps-sky');if(!cv||!cv.getContext)return;var f=fit(cv);if(!f)return;
 for(var i=0;i<Math.round(f.w*f.h/5200);i++){var s=(i*9301+49297)%233280/233280,t=(i*4447+1301)%100000/100000,u=(i*7919+17)%1000/1000;f.x.fillStyle='rgba(242,236,220,'+(.2+u*.5).toFixed(2)+')';f.x.beginPath();f.x.arc(s*f.w,t*f.h,.3+u,0,7);f.x.fill()}
}
function fail(msg){var l=D.getElementById('rt-live');l.classList.add('stale');l.querySelector('span').textContent=msg;D.getElementById('rt-heroes').innerHTML='<p class="ps-empty">'+esc(msg)+'</p>'}
function boot(){
 sky();W.addEventListener('resize',sky);
 var ctl=W.AbortController?new AbortController():null,to=setTimeout(function(){if(ctl)ctl.abort()},20000);
 W.fetch('./data/rates.json',{cache:'no-store',signal:ctl&&ctl.signal}).then(function(r){clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(raw){
  R=model(raw);if(!R){fail('Datele oficiale sunt indisponibile acum.');return}
  S.i=R.t.length-1;readHash();bindSurface();bindMap();if(W.addEventListener)W.addEventListener('hashchange',function(){readHash();syncTenors();var rd=D.getElementById('rt-day');if(rd)rd.value=S.i;draw()});bind();buildFx();tape();foot();live();
  var r=D.getElementById('rt-day');r.value=S.i;D.getElementById('rt-day-label').textContent=dlabel(now());draw();
 }).catch(function(){fail('Datele oficiale nu s-au putut încărca. Reîncarcă pagina.')});
}
W.ZafaRates={realRates:realRates,mapXY:mapXY,EURO:EURO,surfColor:surfColor,model:model,at:at,valAt:valAt,series:series,inflColor:inflColor};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
