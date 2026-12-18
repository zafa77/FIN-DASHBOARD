/* ZAFA links: which item on one terminal is the same subject on another ("Vezi și").
   A fixed table, no data fetched. Every link is a deep link the target page understands. */
(function(W,D){'use strict';
var T2L={'1M':'4W','3M':'13W','6M':'26W','1Y':'52W','2Y':'2Y','3Y':'3Y','5Y':'5Y','7Y':'7Y','10Y':'10Y','20Y':'20Y','30Y':'30Y'},L2T={};
Object.keys(T2L).forEach(function(k){L2T[T2L[k]]=k});
var T2F={'2Y':'ZT','5Y':'ZF','10Y':'ZN','30Y':'ZB'},F2T={ZT:'2Y',ZF:'5Y',ZN:'10Y',TN:'10Y',ZB:'30Y',UB:'30Y',SR3:'3M',ZQ:'1M'};
var F2TOPIC={GC:'gold',CL:'oil',NG:'natgas',ES:'sp500',NQ:'ndx',VX:'vix',BTC:'bitcoin',ETH:'ethereum'},TOPIC2F={};
Object.keys(F2TOPIC).forEach(function(k){TOPIC2F[F2TOPIC[k]]=k});
var FX={'6E':1,'6J':1,'6B':1,'6A':1,'6C':1,'6S':1,'6M':1,'6N':1};
var TOPIC2RATES={inflation:'10Y',rates:'2Y',fed:'2Y',yieldcurve:'10Y',stagflation:'10Y',recession:'2Y'};
function P(sym){return ['Positioning · '+sym,'./positioning.html#'+sym]}
function R(t){return ['Rates · '+t,'./rates.html#'+t]}
function F(l){return ['Fiscal · licitații '+l,'./fiscal.html#'+l]}
function U(id,label){return ['Puls · '+label,'./pulse.html#'+id]}
function C(sym){return ['Crypto · '+sym,'./crypto.html#'+sym]}
var TL={gold:'aur',oil:'petrol',natgas:'gaz natural',sp500:'S&P 500',ndx:'Nasdaq-100',vix:'VIX',bitcoin:'Bitcoin',ethereum:'Ethereum',yieldcurve:'curba randamentelor',usdebt:'datoria SUA',crypto:'crypto',rates:'dobânzi'};
function related(kind,key){
 var o=[];key=String(key||'');
 if(kind==='tenor'){if(T2L[key])o.push(F(T2L[key]));if(T2F[key])o.push(P(T2F[key]));if(key==='2Y'||key==='10Y')o.push(U('yieldcurve',TL.yieldcurve))}
 else if(kind==='line'){if(L2T[key])o.push(R(L2T[key]));if(T2F[L2T[key]])o.push(P(T2F[L2T[key]]));o.push(U('usdebt',TL.usdebt))}
 else if(kind==='cftc'){
  if(F2T[key]){o.push(R(F2T[key]));if(T2L[F2T[key]])o.push(F(T2L[F2T[key]]))}
  if(FX[key])o.push(['Rates · cursuri și bănci centrale','./rates.html']);
  if(key==='BTC'||key==='ETH')o.push(C(key));
  if(F2TOPIC[key])o.push(U(F2TOPIC[key],TL[F2TOPIC[key]]));
 }
 else if(kind==='coin'){if(key==='BTC'||key==='ETH'){o.push(P(key));o.push(U(F2TOPIC[key],TL[F2TOPIC[key]]))}else o.push(U('crypto',TL.crypto))}
 else if(kind==='topic'){
  if(TOPIC2F[key])o.push(P(TOPIC2F[key]));
  if(key==='bitcoin')o.push(C('BTC'));if(key==='ethereum')o.push(C('ETH'));if(key==='crypto'||key==='stablecoin')o.push(['Crypto','./crypto.html']);
  if(TOPIC2RATES[key])o.push(R(TOPIC2RATES[key]));
  if(key==='usdebt'||key==='default')o.push(['Fiscal · datoria SUA','./fiscal.html']);
  if(key==='hormuz'||key==='suez'||key==='taiwan'||key==='scs')o.push(['Earth 3D','./earth.html']);
 }
 return o;
}
function fill(el,kind,key){
 if(!el)return;el.replaceChildren();var L=related(kind,key);el.hidden=!L.length;if(!L.length)return;
 var s=D.createElement('span');s.textContent='Vezi și';el.appendChild(s);
 L.forEach(function(x){var a=D.createElement('a');a.href=x[1];a.textContent=x[0]+' ↗';el.appendChild(a)});
}
W.ZafaLinks={related:related,fill:fill};
})(window,document);
