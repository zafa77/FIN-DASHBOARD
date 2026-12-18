/* ZAFA Fiscal Terminal: Treasury auctions, public debt, Treasury cash (TGA) and federal contracts.
   Data: data/fiscal.json (scripts/update_fiscal.py). One hover cursor links every time chart. No number is estimated. */
(function(){
'use strict';
var W=window,D=document;
var MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];
var GOLD='#d8b274',GOLDL='#f1d59d',IVORY='#f2ecdc',DIM='#6d7d77',MUTED='#9aaba4',JADE='#73dbb3',CRIM='#e0645f',BLUE='#8fb8ff',LINE='rgba(255,255,255,.08)';
var DAY=864e5,BILLS=['4W','6W','8W','13W','17W','26W','52W'],COUPS=['2Y','3Y','5Y','7Y','10Y','20Y','30Y'];
var R=null,S={line:'10Y',pick:null,hover:null,by:'recipients',q:''},tip=null;

function $(id){return D.getElementById(id)}
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function num(v,d,sign){if(v==null||!isFinite(v))return '—';var s=Math.abs(v).toFixed(d).replace('.',',');return (v>0?(sign?'+':''):v<0?'−':'')+s}
function T(iso){var p=String(iso).split('-');return Date.UTC(+p[0],(+p[1]||1)-1,+p[2]||1)}
function dlabel(t){var d=new Date(t);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()}
function mlabel(ym){var p=String(ym).split('-');return MONTHS[+p[1]-1]+' '+p[0]}
function at(ts,t){var lo=0,hi=ts.length-1,r=-1;while(lo<=hi){var m=(lo+hi)>>1;if(ts[m]<=t){r=m;lo=m+1}else hi=m-1}return r}
function fit(cv){
 if(!cv||!cv.getContext)return null;var r=cv.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1);
 var w=Math.max(10,Math.round(r.width)),h=Math.max(10,Math.round(r.height));
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 var x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);return {x:x,w:w,h:h};
}
function mean(a){var s=0,n=0;a.forEach(function(v){if(v!=null&&isFinite(v)){s+=v;n++}});return n?s/n:null}

/* ---------- model ---------- */
function lineOf(kind,key){return kind==='TIPS'?'TIPS '+key:kind==='FRN'?'FRN':kind==='CMB'?'CMB':key}
/* Net dollar liquidity, the usual market shorthand: what the Fed holds minus what sits idle in the Treasury's account and in reverse repo.
   Here the Fed side is the SOMA portfolio (securities held outright), not the whole balance sheet, so the level is an approximation; the direction is what matters.
   One point per SOMA week; a week is skipped when the daily TGA or RRP value is older than 10 days. Result in trillions of dollars. */
function netLiq(soma,cash,rrp){
 if(!soma||!cash||!rrp)return null;var t=[],v=[];
 soma.t.forEach(function(ts,i){var a=at(cash.t,ts),b=at(rrp.t,ts),s=soma.v[i];if(a<0||b<0||s==null||cash.v[a]==null||rrp.v[b]==null)return;if(ts-cash.t[a]>10*DAY||ts-rrp.t[b]>10*DAY)return;t.push(ts);v.push((s*1000-cash.v[a]-rrp.v[b])/1000)});
 return t.length>=2?{t:t,v:v,asOf:soma.asOf}:null;
}
function model(raw){
 var s=raw&&raw.sections;if(!s)return null;var m={errors:raw.errors||{},checkedAt:raw.checkedAt};
 var a=s.auctions;
 if(a&&Array.isArray(a.rows)){
  m.auc=a.rows.filter(function(r){return Array.isArray(r)&&r.length>=12&&typeof r[0]==='string'&&isFinite(r[5])}).map(function(r){
   return {t:T(r[0]),d:r[0],kind:String(r[1]),line:lineOf(String(r[1]),String(r[2])),term:String(r[3]),off:r[4],btc:r[5],rate:r[6],acc:r[7],ten:r[8],ind:r[9],dir:r[10],dea:r[11],reo:!!r[12]}});
  m.aucInfo=a;m.lines={};m.auc.forEach(function(x){(m.lines[x.line]=m.lines[x.line]||[]).push(x)});
  }
 var d=s.debt;if(d&&Array.isArray(d.dates)&&d.dates.length===d.total.length)m.debt={t:d.dates.map(T),v:d.total,p:d.public||[],info:d};
 var c=s.cash;if(c&&Array.isArray(c.dates)&&c.dates.length===c.tga.length)m.cash={t:c.dates.map(T),v:c.tga,info:c};
 var q=s.liquidity;if(q){m.liq={info:q};['soma','rrp','sofr'].forEach(function(n){var x=q[n];if(x&&Array.isArray(x.dates)&&Array.isArray(x.values)&&x.dates.length===x.values.length&&x.dates.length)m.liq[n]={t:x.dates.map(T),v:x.values,asOf:x.asOf}});if(!m.liq.soma&&!m.liq.rrp&&!m.liq.sofr)delete m.liq}
 if(m.liq){var nl=netLiq(m.liq.soma,m.cash,m.liq.rrp);if(nl)m.liq.net=nl}
 var k=s.contracts;if(k&&Array.isArray(k.months))m.con=k;
 if(!m.auc&&!m.debt&&!m.cash&&!m.con&&!m.liq)return null;
 var lo=Infinity,hi=-Infinity;[m.debt,m.cash].forEach(function(x){if(x&&x.t.length){lo=Math.min(lo,x.t[0]);hi=Math.max(hi,x.t[x.t.length-1])}});
 if(m.auc&&m.auc.length){lo=Math.min(lo,m.auc[0].t);hi=Math.max(hi,m.auc[m.auc.length-1].t)}
 m.lo=lo;m.hi=hi;return m;
}
/* latest auction of a line vs the average of the previous n of the same line */
function versus(list,i,n){
 var x=list[i],prev=list.slice(Math.max(0,i-n),i);if(!x||!prev.length)return null;
 var b=mean(prev.map(function(p){return p.btc})),ind=mean(prev.map(function(p){return p.ind}));
 return {n:prev.length,btc:b,dBtc:b==null?null:x.btc-b,ind:ind,dInd:ind==null||x.ind==null?null:x.ind-ind};
}
function change(s,days){if(!s||!s.t.length)return null;var n=s.t.length-1,k=at(s.t,s.t[n]-days*DAY);return k<0?null:s.v[n]-s.v[k]}
function available(){var have=R.lines||{};return BILLS.concat(COUPS).filter(function(l){return have[l]&&have[l].length>=4}).concat(Object.keys(have).filter(function(l){return /^TIPS |^FRN$/.test(l)&&have[l].length>=4}).sort())}

/* ---------- time charts ---------- */
function xOf(t,g){return g.l+(t-g.t0)/(g.t1-g.t0||1)*(g.r-g.l)}
function frame(f,g){
 var x=f.x;x.strokeStyle=LINE;x.lineWidth=1;x.font='10.5px "JetBrains Mono",Consolas,monospace';x.fillStyle=DIM;x.textBaseline='middle';
 var d=new Date(g.t0),y=d.getUTCFullYear(),mo=d.getUTCMonth(),step=(g.t1-g.t0)/DAY>500?6:3;
 for(var i=0;i<60;i++){var t=Date.UTC(y,mo+i,1);if(t>g.t1)break;if(t<g.t0||new Date(t).getUTCMonth()%step)continue;var px=xOf(t,g);x.beginPath();x.moveTo(px+.5,g.top);x.lineTo(px+.5,g.bot);x.stroke();x.textAlign='center';x.fillText(MONTHS[new Date(t).getUTCMonth()]+' '+String(new Date(t).getUTCFullYear()).slice(2),px,g.bot+11)}
}
function ticks(lo,hi,n){var raw=(hi-lo)/(n||4);if(!(raw>0))return {v:[lo],d:0};var p=Math.pow(10,Math.floor(Math.log(raw)/Math.LN10)),m=raw/p,st=(m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p,out=[];for(var v=Math.ceil(lo/st-1e-9)*st;v<=hi+st*1e-9;v+=st)out.push(Math.abs(v)<st*1e-9?0:v);var d=Math.max(0,-Math.floor(Math.log(st)/Math.LN10+1e-9));if(st/Math.pow(10,-d)%1>1e-9)d++;return {v:out,d:Math.min(d,4)}}
function yAxis(f,g,lo,hi,dec,suffix,right){
 var x=f.x;x.font='10.5px "JetBrains Mono",Consolas,monospace';x.textBaseline='middle';
 var tk=ticks(lo,hi,4);tk.v.forEach(function(v){var py=g.bot-(v-lo)/(hi-lo)*(g.bot-g.top);if(!right){x.strokeStyle=LINE;x.beginPath();x.moveTo(g.l,py+.5);x.lineTo(g.r,py+.5);x.stroke()}
  x.fillStyle=right?GOLD:DIM;x.textAlign=right?'left':'right';x.fillText(num(v,tk.d)+(suffix||''),right?g.r+6:g.l-6,py)});
}
function cursor(f,g){var t=S.hover;if(t==null||t<g.t0||t>g.t1)return;var px=xOf(t,g);f.x.strokeStyle='rgba(241,213,157,.55)';f.x.lineWidth=1;f.x.beginPath();f.x.moveTo(px+.5,g.top);f.x.lineTo(px+.5,g.bot);f.x.stroke()}
function range(vals,pad){var lo=Infinity,hi=-Infinity;vals.forEach(function(v){if(v!=null&&isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v}});if(lo===Infinity)return null;var p=(hi-lo||Math.abs(hi)||1)*(pad==null?.08:pad);return [lo-p,hi+p]}
function geom(f,right){return {l:46,r:f.w-(right?46:10),top:10,bot:f.h-22,t0:right&&R.auc&&R.auc.length?R.auc[0].t-10*DAY:R.lo,t1:R.hi}}

function drawSeries(id,s,color,dec,unit,extra){
 var f=fit($(id));if(!f)return;if(!s){empty(f,'Date indisponibile acum');return}
 var g=geom(f),rg=range(s.v.concat(extra?extra.v:[]));if(!rg)return;rg=[rg[0],rg[1]+(rg[1]-rg[0])*.22];frame(f,g);yAxis(f,g,rg[0],rg[1],dec);
 function y(v){return g.bot-(v-rg[0])/(rg[1]-rg[0])*(g.bot-g.top)}
 function path(ts,vs,c,w){f.x.strokeStyle=c;f.x.lineWidth=w;f.x.beginPath();var on=false;for(var i=0;i<ts.length;i++){if(vs[i]==null)continue;var px=xOf(ts[i],g),py=y(vs[i]);if(on)f.x.lineTo(px,py);else{f.x.moveTo(px,py);on=true}}f.x.stroke()}
 if(extra)path(extra.t,extra.v,'rgba(242,236,220,.4)',1);
 path(s.t,s.v,color,1.6);cursor(f,g);
 var k=at(s.t,S.hover!=null?S.hover:s.t[s.t.length-1]);if(k<0)k=0;var px=xOf(s.t[k],g),py=y(s.v[k]);
 f.x.fillStyle=color;f.x.beginPath();f.x.arc(px,py,3.2,0,7);f.x.fill();
 var lab=num(s.v[k],dec)+' '+unit+' · '+dlabel(s.t[k]);f.x.font='600 12px "JetBrains Mono",Consolas,monospace';var lw=f.x.measureText(lab).width+12;f.x.fillStyle='rgba(7,13,12,.82)';f.x.fillRect(g.l+6,g.top+2,lw,20);f.x.fillStyle=IVORY;f.x.textAlign='left';f.x.textBaseline='middle';f.x.fillText(lab,g.l+12,g.top+12);
 $(id)._g=g;
}
function empty(f,msg){f.x.fillStyle=DIM;f.x.font='12px Inter,"Segoe UI",sans-serif';f.x.textAlign='center';f.x.textBaseline='middle';f.x.fillText(msg,f.w/2,f.h/2)}

function drawAuctions(){
 var f=fit($('fi-auc')),b=fit($('fi-buy'));if(!f||!b)return;var list=R.lines&&R.lines[S.line];
 if(!list||!list.length){empty(f,'Nu există licitații pentru această maturitate');return}
 var g=geom(f,true),rb=range(list.map(function(a){return a.btc}),.15),rr=range(list.map(function(a){return a.rate}),.12);frame(f,g);yAxis(f,g,rb[0],rb[1],2,'×');
 if(rr)yAxis(f,g,rr[0],rr[1],2,'%',true);
 function yb(v){return g.bot-(v-rb[0])/(rb[1]-rb[0])*(g.bot-g.top)}
 function yr(v){return g.bot-(v-rr[0])/(rr[1]-rr[0])*(g.bot-g.top)}
 var x=f.x;
 if(rr){x.strokeStyle=GOLD;x.lineWidth=1.3;x.beginPath();var on=false;list.forEach(function(a){if(a.rate==null)return;var px=xOf(a.t,g),py=yr(a.rate);if(on)x.lineTo(px,py);else{x.moveTo(px,py);on=true}});x.stroke()}
 var avg=mean(list.map(function(a){return a.btc}));x.setLineDash([3,4]);x.strokeStyle='rgba(115,219,179,.45)';x.beginPath();x.moveTo(g.l,yb(avg));x.lineTo(g.r,yb(avg));x.stroke();x.setLineDash([]);
 x.strokeStyle='rgba(115,219,179,.5)';x.lineWidth=1;x.beginPath();list.forEach(function(a,i){var px=xOf(a.t,g),py=yb(a.btc);if(i)x.lineTo(px,py);else x.moveTo(px,py)});x.stroke();
 var near=nearest(list);
 list.forEach(function(a){var px=xOf(a.t,g),py=yb(a.btc),sel=a===S.pick,hot=a===near;x.fillStyle=a.btc>=avg?JADE:CRIM;x.beginPath();x.arc(px,py,sel?5:hot?4.2:2.6,0,7);x.fill();if(sel){x.strokeStyle=GOLDL;x.lineWidth=1.5;x.beginPath();x.arc(px,py,7.5,0,7);x.stroke()}});
 cursor(f,g);x.font='10.5px "JetBrains Mono",Consolas,monospace';x.textBaseline='top';x.textAlign='left';x.fillStyle=JADE;x.fillText('● cerere (bid-to-cover), medie '+num(avg,2)+'×',g.l+4,g.top);x.fillStyle=GOLD;x.fillText('— rata %',g.l+250,g.top);
 $('fi-auc')._g=g;
 /* buyers */
 var gb={l:g.l,r:g.r,top:6,bot:b.h-6,t0:g.t0,t1:g.t1},bw=Math.max(2,Math.min(14,(gb.r-gb.l)/Math.max(20,list.length)*.7));
 list.forEach(function(a){if(a.ind==null||a.dea==null)return;var px=xOf(a.t,gb)-bw/2,h=gb.bot-gb.top,y0=gb.bot;[[a.ind,JADE],[a.dir||0,BLUE],[a.dea,'#8b7a5a']].forEach(function(p){var hh=h*Math.max(0,p[0])/100;b.x.globalAlpha=a===S.pick||a===near?1:.72;b.x.fillStyle=p[1];b.x.fillRect(px,y0-hh,bw,hh);y0-=hh});b.x.globalAlpha=1});
 cursor(b,gb);$('fi-buy')._g=gb;
}
function nearest(list){if(S.hover==null||!list||!list.length)return null;var best=null,bd=Infinity;list.forEach(function(a){var d=Math.abs(a.t-S.hover);if(d<bd){bd=d;best=a}});return bd<20*DAY?best:null}

function drawMonths(){
 var f=fit($('fi-months'));if(!f)return;var k=R.con;if(!k){empty(f,'Date indisponibile acum');return}
 var m=k.months.slice(-36),max=Math.max.apply(null,m.map(function(r){return r[1]})),l=46,r=f.w-10,top=10,bot=f.h-22,x=f.x,bw=(r-l)/m.length;
 x.font='10.5px "JetBrains Mono",Consolas,monospace';x.textBaseline='middle';
 ticks(0,max,4).v.forEach(function(v){var py=bot-(bot-top)*v/max;x.strokeStyle=LINE;x.beginPath();x.moveTo(l,py+.5);x.lineTo(r,py+.5);x.stroke();x.fillStyle=DIM;x.textAlign='right';x.fillText(num(v,0),l-6,py)});
 m.forEach(function(row,i){var h=(bot-top)*row[1]/max,px=l+i*bw,soft=i>=m.length-3,hot=S.month===row[0];x.fillStyle=soft?'rgba(216,178,116,.35)':hot?GOLDL:GOLD;x.fillRect(px+1,bot-h,Math.max(1,bw-2),h);
  if(soft){x.strokeStyle='rgba(216,178,116,.8)';x.setLineDash([2,2]);x.strokeRect(px+1.5,bot-h+.5,Math.max(1,bw-3),h-1);x.setLineDash([])}
  if(row[0].slice(5)==='01'||i===0){x.fillStyle=DIM;x.textAlign='left';x.fillText(row[0].slice(0,4),px,bot+11)}});
 $('fi-months')._m={l:l,bw:bw,m:m};
}

/* ---------- DOM panels ---------- */
/* Auction results older than this are an archive: the page then leads with the series that are current. */
var STALE_DAYS=21;
function aucAge(m,now){var a=m&&m.auc;return a&&a.length?(now-a[a.length-1].t)/DAY:null}
function aucStale(m,now){var d=aucAge(m,now);return d!=null&&d>STALE_DAYS}
/* Fresh daily series as short lines: last value and its change against the previous point. */
function fresh(m){var out=[],q=m.liq||{};
 function add(key,name,s,dec,unit,pct){if(!s||s.t.length<2)return;var n=s.t.length-1;out.push({key:key,name:name,t:s.t[n],v:s.v[n],d:s.v[n]-s.v[n-1],dec:dec,unit:unit,pct:!!pct})}
 add('fi-debt','Datorie',m.debt,2,'tril. $');add('fi-cash','TGA',m.cash,0,'mld. $');add('fi-soma','SOMA',q.soma,3,'tril. $');add('fi-rrp','RRP',q.rrp,1,'mld. $');add('fi-sofr','SOFR',q.sofr,2,'%',true);return out}
function heroes(){
 var h=$('fi-heroes');h.replaceChildren();
 function card(k,t,v,cls,p){var c=el('div','ps-hero fi-hero');c.append(el('small','',k),el('strong','',t));var vv=el('div','v'+(cls?' '+cls:''),v);c.append(vv,el('div','p',p));h.append(c)}
 if(R.debt){var n=R.debt.v.length-1,dy=change(R.debt,365);card('Datoria publică','Total SUA',num(R.debt.v[n],2)+' tril. $','',dy==null?dlabel(R.debt.t[n]):num(dy,2,true)+' tril. $ într-un an · '+dlabel(R.debt.t[n]))}
 if(R.cash){var c=R.cash.v.length-1,dm=change(R.cash,30);card('Contul Trezoreriei','TGA',num(R.cash.v[c],0)+' mld. $',dm==null?'':dm>=0?'up':'dn',dm==null?dlabel(R.cash.t[c]):num(dm,0,true)+' mld. $ în 30 de zile · '+dlabel(R.cash.t[c]))}
 var stale=aucStale(R,Date.now());
 if(stale&&R.liq){var q=R.liq;
  if(q.soma){var a1=q.soma.v.length-1,d1=change(q.soma,365);card('Bilanțul Fed','SOMA',num(q.soma.v[a1],2)+' tril. $',d1==null?'':d1>=0?'up':'dn',(d1==null?'':num(d1,2,true)+' tril. $ într-un an · ')+dlabel(q.soma.t[a1]))}
  if(q.rrp){var a2=q.rrp.v.length-1,d2=change(q.rrp,30);card('Bani parcați la Fed','Reverse repo',num(q.rrp.v[a2],1)+' mld. $',d2==null?'':d2>=0?'up':'dn',(d2==null?'':num(d2,1,true)+' mld. $ în 30 de zile · ')+dlabel(q.rrp.t[a2]))}
  if(q.sofr){var a3=q.sofr.v.length-1,d3=change(q.sofr,30);card('Costul banilor peste noapte','SOFR',num(q.sofr.v[a3],2)+'%','',(d3==null?'':num(d3,2,true)+' pp în 30 de zile · ')+dlabel(q.sofr.t[a3]))}
 }
 if(!(stale&&R.liq))['10Y','2Y','13W'].forEach(function(l){var list=R.lines&&R.lines[l];if(!list||!list.length)return;var a=list[list.length-1],v=versus(list,list.length-1,6),old=(Date.now()-a.t)/DAY>45;
  card((old?'Sursa e în urmă · ':'Licitație · ')+dlabel(a.t),'Titluri '+l,num(a.btc,2)+'×',v&&v.dBtc!=null?(v.dBtc>=0?'up':'dn'):'',(a.rate==null?'':'rata '+num(a.rate,3)+'% · ')+(v&&v.dBtc!=null?num(v.dBtc,2,true)+' față de media ultimelor '+v.n:'cerere față de ofertă'))});
 if(R.con&&R.con.recipients&&R.con.recipients[0]){var t=R.con.recipients[0];card('Contracte · 90 de zile','Cel mai mare beneficiar',num(t[1],1)+' mld. $','',t[0])}
}
function lines(){
 var b=$('fi-lines');b.replaceChildren();available().forEach(function(l){var x=el('button','ps-btn',l);x.type='button';x.setAttribute('aria-pressed',String(l===S.line));x.addEventListener('click',function(){setLine(l)});b.append(x)});
}
function fact(dl,k,v,cls){dl.append(el('dt','',k));var d=el('dd',cls||'',v);dl.append(d)}
function detail(){
 var list=R.lines&&R.lines[S.line],dl=$('fi-facts');dl.replaceChildren();
 if(!list||!list.length){$('fi-one-title').textContent='Licitația selectată';return}
 var a=S.pick&&S.pick.line===S.line?S.pick:list[list.length-1],i=list.indexOf(a),v=versus(list,i,6);
 if(W.ZafaLinks)W.ZafaLinks.fill($('fi-links'),'line',S.line);
 $('fi-auc-title').textContent='Licitații · titluri '+S.line+' · '+list.length+' în 2 ani'+(aucStale(R,Date.now())?' · arhivă până la '+dlabel(R.auc[R.auc.length-1].t):'');
 $('fi-one-title').textContent=S.line+' · '+dlabel(a.t)+(a.reo?' · redeschidere':'');
 $('fi-one-sub').textContent=v?'Comparată cu media celor '+v.n+' licitații anterioare de același fel.':'Prima licitație de acest fel din perioadă.';
 fact(dl,'Suma oferită',num(a.off,1)+' mld. $');fact(dl,'Oferte primite',num(a.ten,1)+' mld. $');fact(dl,'Suma acceptată',num(a.acc,1)+' mld. $');
 fact(dl,'Cerere (bid-to-cover)',num(a.btc,2)+'×'+(v&&v.dBtc!=null?'  ('+num(v.dBtc,2,true)+')':''),v&&v.dBtc!=null?(v.dBtc>=0?'up':'dn'):'');
 fact(dl,a.kind==='Bill'||a.kind==='CMB'?'Rata de investiție':'Randament maxim',a.rate==null?'—':num(a.rate,3)+'%');
 fact(dl,'Cumpărători indirecți',a.ind==null?'—':num(a.ind,1)+'%'+(v&&v.dInd!=null?'  ('+num(v.dInd,1,true)+' pp)':''),v&&v.dInd!=null?(v.dInd>=0?'up':'dn'):'');
 fact(dl,'Cumpărători direcți',a.dir==null?'—':num(a.dir,1)+'%');fact(dl,'Dealeri primari',a.dea==null?'—':num(a.dea,1)+'%');
}
function table(){
 var tb=$('fi-rows');tb.replaceChildren();if(!R.auc)return;
 R.auc.filter(function(a){return a.kind!=='CMB'}).slice(-28).reverse().forEach(function(a){
  var tr=el('tr');tr.tabIndex=0;if(a===S.pick)tr.setAttribute('aria-selected','true');
  tr.append(el('td','',dlabel(a.t)),el('td','',a.line),el('td','',num(a.off,0)),el('td','',num(a.btc,2)+'×'),el('td','',a.rate==null?'—':num(a.rate,3)+'%'),el('td','',a.ind==null?'—':num(a.ind,0)+'%'));
  function go(){S.pick=a;setLine(a.line,true)}tr.addEventListener('click',go);tr.addEventListener('keydown',function(e){if(e.key==='Enter')go()});tb.append(tr)});
}
function bars(){
 var k=R.con,ol=$('fi-bars');ol.replaceChildren();if(!k){ol.append(el('li','fi-none','Date indisponibile acum.'));return}
 var all=k[S.by]||[],q=S.q.trim().toLowerCase(),rows=all.filter(function(r){return !q||String(r[0]).toLowerCase().indexOf(q)>=0}).slice(0,25),max=all.length?all[0][1]:1;
 $('fi-rank-title').textContent=S.by==='agencies'?'Ce agenții cheltuie':S.by==='industries'?'Pe ce industrii':'Cine primește contractele';
 $('fi-rank-sub').textContent='Obligații contractuale, '+dlabel(T(k.window[0]))+' – '+dlabel(T(k.window[1]))+'. Primele '+all.length+' după sumă.';
 $('fi-find').placeholder=S.by==='agencies'?'Caută o agenție…':S.by==='industries'?'Caută o industrie…':'Caută o companie…';
 rows.forEach(function(r){var li=el('li'),n=el('span','n',r[0]),bar=el('span','b'),m=el('meter');m.min=0;m.max=max;m.value=r[1];m.setAttribute('aria-hidden','true');bar.append(m);li.append(el('em','',String(all.indexOf(r)+1)),n,bar,el('strong','',num(r[1],r[1]<1?2:1)+' mld. $'));li.title=r[0];ol.append(li)});
 if(!rows.length)ol.append(el('li','fi-none','Nimic în primele '+all.length+' pentru „'+S.q+'”. Lista arată doar cele mai mari sume.'));
}
function tape(){
 var run=$('fi-tape-run');run.replaceChildren();
 if(aucStale(R,Date.now())||!R.auc){var fr=fresh(R);if(fr.length){$('fi-tape').setAttribute('aria-label','Ultimele valori zilnice');
  var put=function(){fr.forEach(function(f){var b=el('button','',f.name+' · '+num(f.v,f.dec)+(f.pct?'%':' '+f.unit)+' · '+num(f.d,f.dec,true)+(f.pct?' pp':'')+' · '+dlabel(f.t));b.type='button';b.addEventListener('click',function(){var c=$(f.key);if(c){c.scrollIntoView({block:'center',behavior:'smooth'});c.focus({preventScroll:true})}});run.append(b)})};put();put();put();return}}
 if(!R.auc)return;var items=R.auc.filter(function(a){return a.kind!=='CMB'}).slice(-16).reverse();
 function fill(){items.forEach(function(a){var b=el('button','',dlabel(a.t)+' · '+a.line+' · '+num(a.btc,2)+'×'+(a.rate==null?'':' · '+num(a.rate,3)+'%'));b.type='button';b.addEventListener('click',function(){S.pick=a;setLine(a.line,true)});run.append(b)})}fill();fill();
}
function foot(){
 var f=$('fi-foot');f.replaceChildren();
 [['Licitații',R.aucInfo],['Datorie',R.debt&&R.debt.info],['Cash',R.cash&&R.cash.info],['Contracte',R.con]].forEach(function(p){if(!p[1])return;var q=el('p');q.append(el('b','',p[0]+': '),D.createTextNode(p[1].source+' · până la '+dlabel(T(p[1].asOf))+' · '+p[1].licence+(p[1].note?' · '+p[1].note:'')));f.append(q)});
 var e=Object.keys(R.errors);if(e.length)f.append(el('p','','Ultima actualizare a eșuat pentru: '+e.join(', ')+'. Sunt afișate ultimele valori bune.'));
 f.append(el('p','','Date publice ale guvernului SUA. Pagina descrie ce s-a publicat; nu este o recomandare de investiții.'));
}
function live(){
 var l=$('fi-live'),late=aucAge(R,Date.now())||0,txt=[];var g=D.querySelector('.fi-grid');if(g)g.classList.toggle('fi-archive',late>STALE_DAYS);var an=$('fi-archive-note');if(an){an.hidden=!(late>STALE_DAYS);if(late>STALE_DAYS)an.textContent='Trezoreria nu a mai publicat rezultate de licitații în setul de date public din '+dlabel(R.auc[R.auc.length-1].t)+'. Până revin, pagina începe cu datoria, contul Trezoreriei și lichiditatea, care sunt la zi; licitațiile rămân mai jos, ca arhivă.'}
 if(R.debt)txt.push('datorie '+dlabel(R.debt.t[R.debt.t.length-1]));
 if(R.auc&&R.auc.length)txt.push('licitații până la '+dlabel(R.auc[R.auc.length-1].t)+(late>STALE_DAYS?' (sursa e în urmă)':''));
 l.querySelector('span').textContent=txt.join(' · ');if(Object.keys(R.errors).length)l.classList.add('stale');
 var ch=$('fi-chips');ch.replaceChildren();[['licitații',R.auc?R.auc.length:0],['zile datorie',R.debt?R.debt.t.length:0],['luni contracte',R.con?R.con.months.length:0]].forEach(function(c){var s=el('span','ps-chip',c[0]+' ');s.append(el('b','',String(c[1])));ch.append(s)});
}

/* ---------- interaction ---------- */
function setLine(l,keep){if(!R.lines||!R.lines[l])return;S.line=l;if(!keep||!S.pick||S.pick.line!==l)S.pick=keep&&S.pick&&S.pick.line===l?S.pick:null;lines();detail();table();drawAuctions();try{var h='#'+encodeURIComponent(l);if(W.location.hash!==h)W.history.replaceState(null,'',h)}catch(e){}}
function draw(){drawAuctions();drawSeries('fi-debt',R.debt,GOLDL,2,'tril. $',R.debt?{t:R.debt.t,v:R.debt.p}:null);drawSeries('fi-cash',R.cash,JADE,0,'mld. $');var q=R.liq||{};drawSeries('fi-net',q.net,JADE,2,'tril. $');drawSeries('fi-soma',q.soma,GOLDL,2,'tril. $');drawSeries('fi-rrp',q.rrp,BLUE,0,'mld. $');drawSeries('fi-sofr',q.sofr,IVORY,2,'%');drawMonths()}
function showTip(ev,lines2){if(!tip)return;tip.replaceChildren();lines2.forEach(function(s,i){tip.append(el(i?'span':'b','',s));tip.append(el('br'))});tip.hidden=false;var r=tip.getBoundingClientRect(),x=ev.clientX+14,y=ev.clientY+14;if(x+r.width>W.innerWidth-8)x=ev.clientX-r.width-14;if(y+r.height>W.innerHeight-8)y=ev.clientY-r.height-14;tip.style.left=x+'px';tip.style.top=y+'px'}
function hideTip(){if(tip)tip.hidden=true}
function timeAt(cv,ev){var g=cv._g;if(!g)return null;var r=cv.getBoundingClientRect(),px=ev.clientX-r.left;if(px<g.l||px>g.r)return null;return g.t0+(px-g.l)/(g.r-g.l)*(g.t1-g.t0)}
/* pointer events: mouse and touch alike; on touch the tooltip stays after the finger lifts */
function onPoint(n,fn){n.addEventListener('pointermove',fn);n.addEventListener('pointerdown',fn)}
function onLeave(n,fn){n.addEventListener('pointerleave',function(e){if(e.pointerType!=='touch')fn(e)})}
function bind(){
 ['fi-auc','fi-buy','fi-debt','fi-cash','fi-net','fi-soma','fi-rrp','fi-sofr'].forEach(function(id){var cv=$(id);if(!cv)return;
  onPoint(cv,function(ev){var t=timeAt(cv,ev);if(t==null){if(S.hover!=null){S.hover=null;draw()}hideTip();return}S.hover=t;draw();
   if(id==='fi-auc'||id==='fi-buy'){var a=nearest(R.lines[S.line]);if(a)showTip(ev,[S.line+' · '+dlabel(a.t),'cerere '+num(a.btc,2)+'×'+(a.rate==null?'':' · rata '+num(a.rate,3)+'%'),'indirecți '+num(a.ind,1)+'% · direcți '+num(a.dir,1)+'% · dealeri '+num(a.dea,1)+'%','sumă '+num(a.off,1)+' mld. $']);else hideTip()}
   else hideTip()});
  onLeave(cv,function(){S.hover=null;hideTip();draw()});
  /* keyboard: focus a chart, arrows move the shared day (Shift = a week), Escape releases it */
  cv.tabIndex=0;cv.addEventListener('keydown',function(ev){var k=ev.key,st=(ev.shiftKey?7:1)*DAY;if(k==='Escape'){S.hover=null;draw();return}if(k!=='ArrowLeft'&&k!=='ArrowRight'&&k!=='Home'&&k!=='End')return;ev.preventDefault();var t=S.hover!=null?S.hover:R.hi;t=k==='Home'?R.lo:k==='End'?R.hi:t+(k==='ArrowLeft'?-st:st);S.hover=Math.max(R.lo,Math.min(R.hi,t));draw()});
  if(id==='fi-auc'||id==='fi-buy')cv.addEventListener('click',function(ev){var t=timeAt(cv,ev);if(t==null)return;S.hover=t;var a=nearest(R.lines[S.line]);if(a){S.pick=a;detail();table();drawAuctions()}});
 });
 var mc=$('fi-months');onPoint(mc,function(ev){var g=mc._m;if(!g)return;var r=mc.getBoundingClientRect(),i=Math.floor((ev.clientX-r.left-g.l)/g.bw),row=g.m[i];if(!row){S.month=null;hideTip();drawMonths();return}S.month=row[0];drawMonths();showTip(ev,[mlabel(row[0]),num(row[1],1)+' mld. $ obligații contractuale'].concat(i>=g.m.length-3?['lună încă incompletă']:[]))});
 onLeave(mc,function(){S.month=null;hideTip();drawMonths()});
 [].forEach.call($('fi-by').querySelectorAll('button'),function(b){b.addEventListener('click',function(){S.by=b.getAttribute('data-by');S.q='';$('fi-find').value='';[].forEach.call($('fi-by').querySelectorAll('button'),function(o){o.setAttribute('aria-pressed',String(o===b))});bars()})});
 $('fi-find').addEventListener('input',function(e){S.q=e.target.value;bars()});
  if(typeof W.ResizeObserver==='function'){var mh=0;new W.ResizeObserver(function(){var c=$('fi-months');if(!c)return;var h=Math.round(c.getBoundingClientRect().height);if(h&&h!==mh){mh=h;drawMonths()}}).observe($('fi-months'))}
 var rt=null;W.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){sky();draw()},120)});
}
function sky(){
 var f=fit($('ps-sky'));if(!f)return;
 for(var i=0;i<Math.round(f.w*f.h/5200);i++){var s=(i*9301+49297)%233280/233280,t=(i*4447+1301)%100000/100000,u=(i*7919+17)%1000/1000;f.x.fillStyle='rgba(242,236,220,'+(.2+u*.5).toFixed(2)+')';f.x.beginPath();f.x.arc(s*f.w,t*f.h,.3+u,0,7);f.x.fill()}
}
function fail(msg){var l=$('fi-live');l.classList.add('stale');l.querySelector('span').textContent=msg;var h=$('fi-heroes');h.replaceChildren();h.append(el('p','ps-empty',msg))}
function boot(){
 if(!$('fi-auc'))return;tip=$('fi-tip');sky();
 W.fetch('./data/fiscal.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(raw){
  R=model(raw);if(!R){fail('Datele Trezoreriei sunt indisponibile acum.');return}
  var want='';try{want=decodeURIComponent((W.location&&W.location.hash||'').slice(1))}catch(e){}
  var av=R.lines?available():[];if(want&&R.lines&&R.lines[want])S.line=want;else if(av.indexOf(S.line)<0&&av.length)S.line=av[0];
  heroes();lines();detail();table();bars();tape();foot();live();bind();draw();
  W.addEventListener('hashchange',function(){var w='';try{w=decodeURIComponent((W.location.hash||'').slice(1))}catch(e){}if(w&&w!==S.line)setLine(w)});
 }).catch(function(){fail('Datele Trezoreriei nu s-au putut încărca. Reîncarcă pagina.')});
}
W.ZafaFiscal={netLiq:netLiq,aucStale:aucStale,aucAge:aucAge,fresh:fresh,STALE_DAYS:STALE_DAYS,ticks:ticks,model:model,versus:versus,change:change,lineOf:lineOf,num:num,T:T,at:at,mean:mean};
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
