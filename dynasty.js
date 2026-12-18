/* ZAFA Dragon Dynasty · cinematic landing engine
 * Original artwork rendered procedurally (no third-party assets). Every number shown comes from
 * published ZAFA datasets or public provider APIs and is displayed with its observation date.
 * Decorative motion never stands in for missing data: an emblem without data says so.
 */
(()=>{
'use strict';
const W=typeof window!=='undefined'?window:null;if(!W||typeof document==='undefined')return;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const reduce=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const DPR=Math.min(W.devicePixelRatio||1,2);
const TAU=Math.PI*2,isNum=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>1-Math.pow(1-clamp(t,0,1),3);
const GOLD=[241,213,157],JADE=[115,219,179],CRIM=[214,86,80],IVORY=[242,236,220],EMBER=[255,150,70];
const rgba=(c,a)=>'rgba('+c[0]+','+c[1]+','+c[2]+','+a.toFixed(3)+')';
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const fmt=(v,d=1)=>isNum(v)?v.toLocaleString('ro-RO',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const sgn=(v,d=1,s='%')=>isNum(v)?(v>0?'+':'')+fmt(v,d)+s:'—';
function fit(c){if(!c)return null;const ctx=c.getContext?.('2d');if(!ctx)return null;const r=c.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);if(c.width!==Math.round(w*DPR)||c.height!==Math.round(h*DPR)){c.width=Math.round(w*DPR);c.height=Math.round(h*DPR)}ctx.setTransform(DPR,0,0,DPR,0,0);return {ctx,w,h}}
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};

// ---------------------------------------------------------------- data
const data={};
const getJSON=async(url,ms=15000)=>{try{const r=await fetch(url,{cache:'no-store',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(ms):undefined});return r.ok?await r.json():null}catch{return null}};
async function loadData(){
 const files=['vix_30d','ndx_breadth','sector_performance','sector_weights','cot_tff','macro_indicators','intelligence','agent_report','world_markets'];
 const got=await Promise.all(files.map(f=>getJSON('./data/'+f+'.json?v='+Date.now())));
 const [vix,breadth,sectors,weights,cot,macro,alt,report,world]=got;Object.assign(data,{vix,breadth,sectors,weights,cot,macro,alt,report,world});
 data.pulse=W.ZafaDragonPulse?.evaluate?W.ZafaDragonPulse.evaluate({vix,breadth,sectors,weights,cot,macro,alt,report}):null;
 renderFacts();
 getJSON('./assets/geo/ne_110m_admin_0_countries.geojson',20000).then(g=>{data.geo=g;globes.forEach(x=>x.setGeo(g))});
 getJSON('https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=48',12000).then(k=>{data.klines=Array.isArray(k)?k.map(r=>[Number(r[0]),+r[1],+r[2],+r[3],+r[4],+r[5],Number(r[6])]).filter(r=>r.slice(1,6).every(isNum)):null;renderFacts()});
}

// ---------------------------------------------------------------- facts (DOM text, real values only)
function setFact(id,parts){const p=$('[data-fact="'+id+'"]');if(!p)return;p.replaceChildren();for(const x of parts){if(typeof x==='string')p.append(document.createTextNode(x));else{const e=el(x.t||'b',x.c||'',x.v);p.append(e)}}}
function factsFrom(d){
 const out={};const pr=d.pulse&&d.pulse.freshN>0?d.pulse:null;
 out.today=pr?[{v:pr.label},' · ',{t:'span',c:'up',v:pr.counts.supportive+' favorabile'},' · ',{t:'span',c:'dn',v:pr.counts.adverse+' adverse'},' · '+pr.counts.neutral+' neutre · acoperire '+pr.freshN+'/'+pr.items.length+'. Nu este prognoză.']:['Datele publicate nu au putut fi citite acum.'];
 out.command=pr?[{v:pr.label},' din '+pr.freshN+' observații valide.',{t:'small',v:'Volatilitate, lățime, sectoare, CFTC, macro, dolar indicativ · reguli publice'}]:['Date indisponibile.'];
 const sec=d.sectors?.sectors||{},keys=Object.keys(sec).filter(k=>isNum(sec[k]?.['1M'])).sort((a,b)=>sec[b]['1M']-sec[a]['1M']);
 out.jade=keys.length?['Lider 1M: ',{v:keys[0]},' ',{t:'span',c:sec[keys[0]]['1M']>=0?'up':'dn',v:sgn(sec[keys[0]]['1M'],2)},' · ultim: ',{v:keys.at(-1)},' ',{t:'span',c:sec[keys.at(-1)]['1M']>=0?'up':'dn',v:sgn(sec[keys.at(-1)]['1M'],2)},{t:'small',v:'SPDR NAV la '+(d.sectors.asOf||'—')+' · ponderi '+(d.weights?.asOf||'—')}]:['Date sectoriale indisponibile.'];
 const vo=(d.vix?.observations||[]).filter(o=>isNum(o?.close)),vl=vo.at(-1),fed=d.macro?.fed,cpi=d.macro?.cpi;
 out.macro=vl?['VIX ',{v:fmt(vl.close,2)},' la '+vl.date+(vo.length>5?' · '+sgn(100*(vl.close/vo.at(-6).close-1),1)+' în 5 ședințe':''),{t:'small',v:(isNum(fed?.upper)?'Fed '+fmt(fed.lower,2)+'–'+fmt(fed.upper,2)+'% · ':'')+(isNum(cpi?.yoy)?'CPI '+fmt(cpi.yoy,2)+'% a/a ('+cpi.asOf+')':'')}]:['VIX indisponibil.'];
 const nq=(d.cot?.markets?.NQ?.observations||[]).filter(o=>isNum(o?.leveragedFunds?.netPctOI)),c=nq.at(-1),p=nq.at(-2);
 out.ninja=c?['Leveraged Funds net ',{v:sgn(c.leveragedFunds.netPctOI,1,'% OI')},p?' · '+sgn(c.leveragedFunds.netPctOI-p.leveragedFunds.netPctOI,1,' pp')+' față de raportul anterior':'',{t:'small',v:'CFTC TFF '+c.date+' · '+nq.length+' rapoarte · poziționare săptămânală, nu flux'}]:['Raport CFTC indisponibil.'];
 const ms=(d.world?.markets||[]).filter(m=>isNum(m?.['1D']));
 if(ms.length){const up=ms.filter(m=>m['1D']>0).length,best=[...ms].sort((a,b)=>b['1D']-a['1D'])[0],worst=[...ms].sort((a,b)=>a['1D']-b['1D'])[0];out.atlas=[{v:String(ms.length)},' piețe · ',{t:'span',c:'up',v:up+' în creștere'},' · ',{t:'span',c:'dn',v:(ms.length-up)+' în scădere'},' la ultima ședință.',{t:'small',v:'Cel mai bun: '+best.name+' '+sgn(best['1D'],2)+' · cel mai slab: '+worst.name+' '+sgn(worst['1D'],2)+' · Yahoo Finance EOD, nu timp real'}]}else out.atlas=['Cotații indisponibile.'];
 const orb=d.alt?.feeds?.orbit,ch=d.alt?.feeds?.chokepoints;
 out.earth=orb||ch?[orb?{v:fmt(orb.value,0)}:'',orb?' detecții termice VIIRS în 24 h':'',ch?' · '+(ch.items||[]).length+' strâmtori':'',{t:'small',v:(orb?'NASA FIRMS '+String(orb.asOf).replace('T',' ').slice(0,16)+' UTC · cele mai intense '+(orb.points||[]).length+' afișate':'')+(ch?' · IMF PortWatch '+ch.asOf:'')}]:['Date Earth indisponibile.'];
 const k=d.klines,last=k?.at(-1);
 out.orderflow=last?['BTCUSDT perpetual · ultima oră: ',{v:fmt(last[4],1)},' ',{t:'span',c:last[4]>=k[0][1]?'up':'dn',v:sgn(100*(last[4]/k[0][1]-1),2)+' în '+k.length+' h'},{t:'small',v:'Binance USD-M, date publice · ora deschiderii '+new Date(last[0]).toISOString().slice(0,16).replace('T',' ')+' UTC'}]:d.klines===null?['Date Binance indisponibile acum.',{t:'small',v:'Terminalul folosește fluxuri publice crypto și HIP-3, nu CME.'}]:['Se încarcă…'];
 return out;
}
function renderFacts(){const f=factsFrom(data);for(const id of ['command','jade','macro','ninja','atlas','earth','orderflow'])setFact(id,f[id]);const t=$('#dy-today');if(t){t.replaceChildren();for(const x of f.today){if(typeof x==='string')t.append(document.createTextNode(x));else t.append(el(x.t||'b',x.c||'',x.v))}}}

// ---------------------------------------------------------------- sky
function Sky(c){
 let stars=[],w=0,h=0;
 function build(){const f=fit(c);if(!f)return;w=f.w;h=f.h;seed=11;const n=Math.round(w*h/1400);stars=Array.from({length:n},()=>({x:rnd()*w,y:rnd()*h,z:rnd(),r:rnd()<.03?1.6+rnd()*1.4:.4+rnd()*.9,p:rnd()*TAU,g:rnd()<.12}))}
 build();W.addEventListener('resize',build);
 return {draw(t){const f=fit(c);if(!f)return;const {ctx}=f,sy=W.scrollY||0;ctx.clearRect(0,0,w,h);
  for(const s of stars){const y=((s.y-sy*(.02+s.z*.06))%h+h)%h,tw=reduce?.8:.55+.45*Math.sin(t*.0012*(.4+s.z)+s.p);const col=s.g?GOLD:IVORY;ctx.fillStyle=rgba(col,(.25+.6*s.z)*tw);ctx.fillRect(s.x,y,s.r,s.r);
   if(s.r>1.6){ctx.fillStyle=rgba(col,.18*tw);ctx.fillRect(s.x-4,y+s.r/2-.3,8+s.r,.6);ctx.fillRect(s.x+s.r/2-.3,y-4,.6,8+s.r)}}}};
}

// ---------------------------------------------------------------- dragon
function Dragon(c){
 const N=120;let parts=[],head=[],t0=null,pointer={x:.62,y:.42},center={x:.62,y:.42},user=null,lastMove=-1e9,lastT=null,pearl=null,hd=null,trail=[];
 seed=23;
 // Body particles: ring cross-sections, alternating offsets give a scale lattice.
 for(let n=0;n<4200;n++){const f=Math.pow(rnd(),1.25)*(N-1.01),i=Math.floor(f);parts.push({i,f,th:rnd()*TAU,jr:.82+rnd()*.22,sx:rnd(),sy:rnd(),d:rnd()*700,kind:0})}
 for(let i=6;i<N-8;i+=2)for(let j=0;j<5;j++)parts.push({i,j,sx:rnd(),sy:rnd(),d:rnd()*700,kind:1}); // dorsal fin
 for(const L of [18,30,62,76])for(let j=0;j<26;j++)parts.push({i:L,j,sx:rnd(),sy:rnd(),d:rnd()*700,kind:2}); // legs + claws
 for(let j=0;j<40;j++)parts.push({i:N-1,j,sx:rnd(),sy:rnd(),d:rnd()*700,kind:3}); // tail tuft
 // Head particles in local unit space (a: forward, b: side), sampled once.
 const inEll=(a,b,ca,cb,ra,rb)=>((a-ca)/ra)**2+((b-cb)/rb)**2<=1;
 for(let n=0;n<620;n++){const a=-1.2+rnd()*4,b=-1.2+rnd()*2.4;let kind=-1;if(inEll(a,b,1.45,.05,1.35,.5))kind=10;else if(inEll(a,b,.15,.15,.95,.78))kind=11;else if(inEll(a,b,1.3,-.55,1.25,.22))kind=12;if(kind>0)head.push({a,b,kind,sx:rnd(),sy:rnd(),d:rnd()*500})}
 for(let n=0;n<70;n++)head.push({j:n,kind:13,sx:rnd(),sy:rnd(),d:rnd()*500}); // horns
 for(let n=0;n<130;n++)head.push({j:n,kind:14,sx:rnd(),sy:rnd(),d:rnd()*500}); // whiskers
 for(let n=0;n<160;n++)head.push({j:n,kind:15,r:rnd(),q:rnd(),sx:rnd(),sy:rnd(),d:rnd()*500}); // mane
 const hero=c.closest('section');
 // The visitor holds the flaming pearl: it follows the pointer and the dragon chases it. Idle for a few seconds, the pearl flies on its own again.
 const steer=e=>{const r=c.getBoundingClientRect();user={x:e.clientX-r.left,y:e.clientY-r.top};lastMove=performance.now();pointer={x:clamp(user.x/r.width,.2,.85),y:clamp(user.y/r.height,.2,.7)}};
 hero?.addEventListener('pointermove',steer);hero?.addEventListener('pointerdown',steer);hero?.addEventListener('pointerleave',()=>{lastMove=performance.now()-3000});
 function path(u,w,h){const cx=center.x*w,cy=center.y*h,ax=Math.min(w*.3,560),ay=Math.min(h*.24,260);return [cx+ax*Math.sin(u)+ax*.18*Math.sin(2.3*u),cy+ay*Math.sin(2*u)*.62+ay*.28*Math.sin(3.1*u+1)]}
 return {draw(t){
  const f=fit(c);if(!f)return;const {ctx,w,h}=f;if(t0===null)t0=t;const age=reduce?99999:t-t0,P=reduce?1:clamp(age/2600,0,1);
  ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
  center.x=lerp(center.x,lerp(.62,pointer.x,.25),.02);center.y=lerp(center.y,lerp(.42,pointer.y,.25),.02);
  const R=clamp(Math.min(w,h)*.042,11,34),U=(reduce?1.2:t*.00022),ds=.02;
  // pearl: pointer-driven when the visitor moves, otherwise along the autonomous figure-eight
  const dt=lastT===null?16:clamp(t-lastT,1,50);lastT=t;const auto=path(U+.42,w,h),active=!reduce&&user&&performance.now()-lastMove<3500;
  if(!pearl)pearl={x:auto[0],y:auto[1]};const tgx=active?user.x:auto[0],tgy=active?user.y:auto[1],kp=1-Math.exp(-dt*(active?.012:.004));pearl.x+=(tgx-pearl.x)*kp;pearl.y+=(tgy-pearl.y)*kp;
  // head chases the pearl, keeping a little distance and weaving like a swimming serpent
  const spacing=R*.5;
  if(!hd){hd={x:0,y:0};trail=[];for(let i=0;i<N*2;i++){const q=path(U-i*ds*.5,w,h);trail.push(q)}hd.x=trail[0][0];hd.y=trail[0][1]}
  if(!reduce){let dx=pearl.x-hd.x,dy=pearl.y-hd.y;const d=Math.hypot(dx,dy)||1,keep=R*1.9,kh=1-Math.exp(-dt*(active?.0042:.0032));if(d>keep){hd.x+=dx*(1-keep/d)*kh*3.2;hd.y+=dy*(1-keep/d)*kh*3.2}const wv=Math.sin(t*.0052)*R*.05*Math.min(1,d/(R*6));hd.x+=-dy/d*wv;hd.y+=dx/d*wv;
   const l0=trail[0];if(Math.hypot(hd.x-l0[0],hd.y-l0[1])>1.2){trail.unshift([hd.x,hd.y]);if(trail.length>1600)trail.length=1600}}
  const samples=[];{let acc=0,j=0,want=0;samples.push(trail[0]);for(let i=1;i<N;i++){want=i*spacing;while(j<trail.length-1){const a=trail[j],b=trail[j+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+L>=want){const q=(want-acc)/(L||1);samples.push([lerp(a[0],b[0],q),lerp(a[1],b[1],q)]);break}acc+=L;j++}if(samples.length<=i){const a=samples[samples.length-2]||samples[0],b=samples[samples.length-1];const vx=b[0]-a[0],vy=b[1]-a[1],L=Math.hypot(vx,vy)||1;samples.push([b[0]+vx/L*spacing,b[1]+vy/L*spacing])}}}
  const seg=[];for(let i=0;i<N;i++){const [x,y]=samples[i],o=samples[Math.max(0,i-1)],n2=samples[Math.min(N-1,i+1)];let tx=i===0?(pearl.x-x):(o[0]-n2[0]),ty=i===0?(pearl.y-y):(o[1]-n2[1]);const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;const nx=-ty,ny=tx,und=Math.sin(i*.21-(reduce?0:t*.0032))*R*.35*(i/N);
   const r=i<4?R*.92:i<9?R*(.92-.3*(i-4)/5):R*Math.max(.14,Math.pow(1-(i-9)/(N-9),.75));seg.push({x:x+nx*und,y:y+ny*und,tx,ty,nx,ny,r})}
  const put=(p,x,y,col,a,s=1.3)=>{const k=reduce?1:ease((age-p.d)/1700);if(k<=0)return;const X=k<1?lerp(p.sx*w,x,k):x,Y=k<1?lerp(p.sy*h,y,k):y;ctx.fillStyle=rgba(col,a*(.35+.65*k));ctx.fillRect(X,Y,s,s)};
  // flaming pearl the dragon chases
  const px=pearl.x,py=pearl.y,pr=R*1.1,pulse=reduce?1:1+.08*Math.sin(t*.004);
  const g=ctx.createRadialGradient(px,py,0,px,py,pr*4*pulse);g.addColorStop(0,'rgba(255,246,220,.95)');g.addColorStop(.18,'rgba(255,214,150,.6)');g.addColorStop(.5,'rgba(220,120,60,.16)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.globalAlpha=P;ctx.beginPath();ctx.arc(px,py,pr*4*pulse,0,TAU);ctx.fill();ctx.globalAlpha=1;
  if(!reduce)for(let k=0;k<26;k++){const a=k/26*TAU+t*.0016,rr=pr*(1.3+.5*Math.sin(t*.006+k*1.7));ctx.fillStyle=rgba(EMBER,.35*P);ctx.fillRect(px+Math.cos(a)*rr,py+Math.sin(a)*rr-Math.abs(Math.sin(t*.003+k))*pr*.8,1.6,1.6)}
  for(const p of parts){const s=seg[p.i];if(!s)continue;
   if(p.kind===0){const s2=seg[p.i+1]||s,q=p.f-p.i,sx_=lerp(s.x,s2.x,q),sy_=lerp(s.y,s2.y,q),nx=lerp(s.nx,s2.nx,q),ny=lerp(s.ny,s2.ny,q),rr=lerp(s.r,s2.r,q),scale=.9+.12*Math.cos(p.f*6.3+p.th*3),depth=Math.sin(p.th),off=Math.cos(p.th)*rr*p.jr*scale,x=sx_+nx*off,y=sy_+ny*off;const belly=Math.cos(p.th)<-.55;put(p,x,y,belly?IVORY:GOLD,belly?.42:(.14+.5*(depth+1)/2),depth>0?1.6:1.1)}
   else if(p.kind===1){const lean=.45,len=s.r*(.7+.5*Math.sin(p.i*.7)),q=(p.j+1)/5,x=s.x+s.nx*(s.r+len*q)-s.tx*len*lean*q,y=s.y+s.ny*(s.r+len*q)-s.ty*len*lean*q;put(p,x,y,CRIM,.75-.1*p.j,1.5)}
   else if(p.kind===2){const sw=reduce?0:Math.sin(t*.004+p.i)*.5,seg1=p.j<12,q=seg1?p.j/12:(p.j-12)/8;let x=s.x-s.nx*s.r*.55,y=s.y-s.ny*s.r*.55;const dx=-s.nx*Math.cos(sw)-s.tx*.6,dy=-s.ny*Math.cos(sw)-s.ty*.6;
    if(seg1){x+=dx*R*1.0*q;y+=dy*R*1.0*q}else if(p.j<20){x+=dx*R*1.0-s.tx*R*.7*q*-1;y+=dy*R*1.0-s.ty*R*.7*q*-1}else{const cl=(p.j-20)%3-1;x+=dx*R*1.0+s.tx*R*.8+(s.nx*cl-s.tx)*R*.45*((p.j-20)/6);y+=dy*R*1.0+s.ty*R*.8+(s.ny*cl-s.ty)*R*.45*((p.j-20)/6)}put(p,x,y,GOLD,.7,1.4)}
   else if(p.kind===3){const a=(p.j/40-.5)*1.6+(reduce?0:Math.sin(t*.003+p.j)*.15),len=R*(1.2+1.4*((p.j*7)%10)/10),x=s.x-s.tx*len*Math.cos(a)+s.nx*len*Math.sin(a),y=s.y-s.ty*len*Math.cos(a)+s.ny*len*Math.sin(a);put(p,x,y,CRIM,.6,1.3)}}
  const H=seg[0],F=[H.tx,H.ty],S=[H.nx,H.ny],L=(a,b)=>[H.x+F[0]*a*R+S[0]*b*R,H.y+F[1]*a*R+S[1]*b*R];
  const jaw=reduce?.1:.12+.1*Math.sin(t*.0022);
  for(const p of head){let q,col=GOLD,a=.75,s=1.4;
   if(p.kind===10){q=L(p.a+.4,p.b+.1)}else if(p.kind===11){q=L(p.a+.2,p.b+.1)}else if(p.kind===12){q=L(p.a+.4,p.b-jaw*2);col=IVORY;a=.55}
   else if(p.kind===13){const side=p.j%2,u=(p.j>>1)/35,bx=-.2-2.4*u,by=.7+1.5*u*u+(side?.35:0);q=L(bx,by);col=IVORY;a=.85}
   else if(p.kind===14){const side=p.j%2?1:-1,u=(p.j>>1)/65,wav=reduce?0:Math.sin(u*9-t*.005);q=L(2.9-4.8*u,side*(.25+.25*u)+wav*1.2*u-1.2*u);col=GOLD;a=.7*(1-u*.6);s=1.2}
   else{const ang=(p.r-.5)*2.6,len=1+p.q*2.2+(reduce?0:.3*Math.sin(t*.004+p.j));q=L(-.6-Math.cos(ang)*len,.4+Math.sin(ang)*len*.8);col=CRIM;a=.55}
   put(p,q[0],q[1],col,a,s)}
  // eye
  const e=L(.75,.38);ctx.fillStyle=rgba([255,90,70],.95*P);ctx.beginPath();ctx.arc(e[0],e[1],R*.13,0,TAU);ctx.fill();const eg=ctx.createRadialGradient(e[0],e[1],0,e[0],e[1],R*.7);eg.addColorStop(0,'rgba(255,120,80,.5)');eg.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=eg;ctx.beginPath();ctx.arc(e[0],e[1],R*.7,0,TAU);ctx.fill();
  ctx.globalCompositeOperation='source-over';
 }};
}

// ---------------------------------------------------------------- globe (shared by Atlas and Earth)
const globes=[];
function Globe(c,opts){
 let pts=[],lon0=opts.lon0||15,lat0=opts.lat0||18,drag=null,spin=!reduce,lastInput=0;
 function setGeo(g){pts=[];const step=1.15;for(const f of g?.features||[]){const geom=f.geometry;if(!geom)continue;const polys=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];for(const poly of polys){const ring=poly[0]||[];for(let i=1;i<ring.length;i++){const [a,b]=ring[i-1],[x,y]=ring[i],d=Math.hypot(x-a,y-b),n=Math.max(1,Math.ceil(d/step));for(let k=0;k<n;k++)pts.push([a+(x-a)*k/n,b+(y-b)*k/n])}}}}
 c.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,lon:lon0,lat:lat0};c.setPointerCapture?.(e.pointerId)});
 c.addEventListener('pointermove',e=>{if(!drag)return;lon0=drag.lon-(e.clientX-drag.x)*.35;lat0=clamp(drag.lat+(e.clientY-drag.y)*.25,-60,70);lastInput=performance.now()});
 const end=()=>{drag=null;lastInput=performance.now()};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
 const rad=Math.PI/180;
 function proj(lon,lat,cx,cy,R){const l=(lon-lon0)*rad,p=lat*rad,c0=Math.cos(lat0*rad),s0=Math.sin(lat0*rad),x=Math.cos(p)*Math.sin(l),y=c0*Math.sin(p)-s0*Math.cos(p)*Math.cos(l),z=s0*Math.sin(p)+c0*Math.cos(p)*Math.cos(l);return [cx+R*x,cy-R*y,z]}
 const g={setGeo,draw(t){
  const f=fit(c);if(!f)return;const {ctx,w,h}=f;ctx.clearRect(0,0,w,h);
  if(spin&&!drag&&performance.now()-lastInput>2500)lon0+=.06;
  const cx=w/2,cy=h/2,R=Math.min(w,h)*.38;
  const at=ctx.createRadialGradient(cx,cy,R*.9,cx,cy,R*1.25);at.addColorStop(0,opts.night?'rgba(60,90,140,.22)':'rgba(115,219,179,.18)');at.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=at;ctx.beginPath();ctx.arc(cx,cy,R*1.25,0,TAU);ctx.fill();
  const body=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);body.addColorStop(0,opts.night?'#0c1626':'#10262a');body.addColorStop(1,'#04080a');ctx.fillStyle=body;ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill();
  ctx.strokeStyle=opts.night?'rgba(130,160,210,.35)':'rgba(216,178,116,.4)';ctx.lineWidth=1;ctx.stroke();
  // graticule
  ctx.strokeStyle=opts.night?'rgba(120,150,200,.07)':'rgba(216,178,116,.07)';for(let la=-60;la<=60;la+=30){ctx.beginPath();let on=false;for(let lo=-180;lo<=180;lo+=6){const [x,y,z]=proj(lo,la,cx,cy,R);if(z>0){on?ctx.lineTo(x,y):ctx.moveTo(x,y);on=true}else on=false}ctx.stroke()}
  for(let lo=-180;lo<180;lo+=30){ctx.beginPath();let on=false;for(let la=-80;la<=80;la+=6){const [x,y,z]=proj(lo,la,cx,cy,R);if(z>0){on?ctx.lineTo(x,y):ctx.moveTo(x,y);on=true}else on=false}ctx.stroke()}
  const dot=opts.night?[150,175,220]:GOLD;
  for(const [lo,la] of pts){const [x,y,z]=proj(lo,la,cx,cy,R);if(z<=0)continue;ctx.fillStyle=rgba(dot,.12+.55*z);ctx.fillRect(x,y,1.2,1.2)}
  if(!pts.length){ctx.fillStyle='rgba(242,236,220,.5)';ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillText(data.geo===null?'Contururile Natural Earth nu s-au încărcat':'Se încarcă contururile…',cx,cy)}
  opts.overlay?.(ctx,(lo,la)=>proj(lo,la,cx,cy,R),t,R);
 }};
 globes.push(g);if(data.geo)setGeo(data.geo);return g;
}
const CHOKE={'Bab el-Mandeb Strait':[43.3,12.6],'Balabac Strait':[117,7.6],'Bering Strait':[-169,65.8],'Bohai Strait':[121,38.3],'Bosporus Strait':[29.05,41.1],'Cape of Good Hope':[18.5,-34.4],'Dover Strait':[1.45,51],'Gibraltar Strait':[-5.6,35.95],'Kerch Strait':[36.6,45.3],'Korea Strait':[129.2,34.4],'Lombok Strait':[115.75,-8.75],'Luzon Strait':[121,20.5],'Magellan Strait':[-70.5,-53.5],'Makassar Strait':[118,-2],'Malacca Strait':[101.2,2.5],'Mindoro Strait':[120.5,12.3],'Mona Passage':[-67.9,18.2],'Ombai Strait':[125,-8.4],'Oresund Strait':[12.7,55.9],'Panama Canal':[-79.7,9.1],'Strait of Hormuz':[56.4,26.6],'Suez Canal':[32.35,30.5],'Sunda Strait':[105.8,-6],'Taiwan Strait':[119.5,24.3],'Torres Strait':[142.2,-10.6],'Tsugaru Strait':[140.6,41.5],'Windward Passage':[-73.8,20],'Yucatan Channel':[-86,21.6]};

// ---------------------------------------------------------------- emblems
const born=new WeakMap();const since=(c,t)=>{if(!born.has(c))born.set(c,t);return reduce?1e9:t-born.get(c)};
function noData(ctx,w,h,msg){ctx.fillStyle='rgba(242,236,220,.55)';ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillText(msg,w/2,h/2)}
const EMBLEMS={
 command(c,t){const f=fit(c);if(!f)return;const {ctx,w,h}=f;ctx.clearRect(0,0,w,h);const pr=data.pulse&&data.pulse.freshN>0?data.pulse:null;if(!pr)return noData(ctx,w,h,data.vix===undefined?'Se încarcă…':'Date indisponibile');
  const cx=w/2,cy=h/2,R=Math.min(w,h)*.36,k=ease(since(c,t)/1800),items=pr.items,n=items.length,rot=reduce?0:t*.00004;
  ctx.globalCompositeOperation='lighter';
  items.forEach((it,i)=>{const a0=-Math.PI/2+i/n*TAU+rot+.03,a1=a0+TAU/n-.06,col=it.direction==='supportive'?JADE:it.direction==='adverse'?CRIM:it.direction==='neutral'?GOLD:[110,115,110],dens=it.fresh?1:.35;
   for(let j=0;j<220*dens;j++){const u=((j*0.618)%1),a=lerp(a0,a1,u),rr=R*(.78+.22*((j*0.377)%1));if(u>k)continue;const sh=reduce?0:Math.sin(t*.002+j)*.6;ctx.fillStyle=rgba(col,.5+.5*((j*0.21)%1));ctx.fillRect(cx+Math.cos(a)*rr+sh,cy+Math.sin(a)*rr,1.9,1.9)}
   if(it.direction==='supportive'&&!reduce)for(let q=0;q<4;q++){const ph=((t*.00035+q/4+i*.13)%1),a=(a0+a1)/2,rr=R*.2+R*.55*ph;ctx.fillStyle=rgba(JADE,.6*(1-ph));ctx.fillRect(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr,1.8,1.8)}});
  ctx.globalCompositeOperation='source-over';
  ctx.strokeStyle='rgba(216,178,116,.35)';ctx.beginPath();ctx.arc(cx,cy,R*.62,0,TAU);ctx.stroke();ctx.setLineDash([2,6]);ctx.beginPath();ctx.arc(cx,cy,R*1.08,0,TAU);ctx.stroke();ctx.setLineDash([]);
  ctx.textAlign='center';ctx.fillStyle='#f1d59d';ctx.font='600 '+Math.round(R*.17)+'px Georgia,serif';ctx.fillText(pr.label,cx,cy-R*.04);ctx.font=Math.round(R*.085)+'px system-ui';ctx.fillStyle='rgba(242,236,220,.7)';ctx.fillText(pr.counts.supportive+' fav · '+pr.counts.adverse+' adv · '+pr.counts.neutral+' neutre',cx,cy+R*.14)},
 jade(c,t){const f=fit(c);if(!f)return;const {ctx,w,h}=f;const G=window.ZafaJadeGalaxy;if(!G){ctx.clearRect(0,0,w,h);return}G.render(ctx,w,h,t,{sectors:data.sectors,weights:data.weights,period:'1M',intro:ease(since(c,t)/1600)})},
 macro(c,t){const f=fit(c);if(!f)return;const {ctx,w,h}=f;ctx.clearRect(0,0,w,h);const o=(data.vix?.observations||[]).filter(x=>isNum(x?.close));if(o.length<5)return noData(ctx,w,h,data.vix===undefined?'Se încarcă…':'Istoric VIX indisponibil');
  const pad=w*.08,lo=Math.min(12,...o.map(x=>x.close)),hi=Math.max(30,...o.map(x=>x.close)),X=i=>pad+(w-2*pad)*i/(o.length-1),Y=v=>h*.82-(h*.62)*(v-lo)/(hi-lo),k=ease(since(c,t)/2600),n=Math.max(2,Math.round(o.length*k));
  ctx.font='10px system-ui';ctx.textAlign='left';for(const [v,lab] of [[16,'16 · calm'],[22,'22 · stres']]){ctx.strokeStyle='rgba(216,178,116,.18)';ctx.setLineDash([3,6]);ctx.beginPath();ctx.moveTo(pad,Y(v));ctx.lineTo(w-pad,Y(v));ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='rgba(216,178,116,.55)';ctx.fillText(lab,w-pad-50,Y(v)-5)}
  seed=5;for(let i=1;i<n;i++){const a=o[i-1],b=o[i],chg=Math.abs(b.close/a.close-1),th=2+chg*140;for(let s=0;s<14;s++){const q=s/14,x=lerp(X(i-1),X(i),q),y=lerp(Y(a.close),Y(b.close),q),j=(rnd()-.5)*th;ctx.fillStyle=rgba(b.close>22?CRIM:b.close<16?JADE:IVORY,.12+.35*rnd());ctx.fillRect(x+(rnd()-.5)*1.5,y+j,1.6,1.6)}}
  ctx.strokeStyle='rgba(242,236,220,.85)';ctx.lineWidth=1.4;ctx.beginPath();for(let i=0;i<n;i++){const x=X(i),y=Y(o[i].close);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
  const L=o[n-1];ctx.fillStyle='#f1d59d';ctx.beginPath();ctx.arc(X(n-1),Y(L.close),3.5,0,TAU);ctx.fill();ctx.font='600 13px Georgia,serif';ctx.textAlign='right';ctx.fillText('VIX '+fmt(L.close,2),X(n-1)-8,Y(L.close)-10);
  ctx.font='10px system-ui';ctx.fillStyle='rgba(242,236,220,.5)';ctx.textAlign='left';ctx.fillText(o[0].date,pad,h*.9);ctx.textAlign='right';ctx.fillText(o.at(-1).date+' · Cboe',w-pad,h*.9)},
 ninja(c,t){const f=fit(c);if(!f)return;const {ctx,w,h}=f;ctx.clearRect(0,0,w,h);const nq=(data.cot?.markets?.NQ?.observations||[]).filter(o=>isNum(o?.leveragedFunds?.netPctOI));if(nq.length<3)return noData(ctx,w,h,data.cot===undefined?'Se încarcă…':'Rapoarte CFTC indisponibile');
  const cx=w/2,cy=h/2,R=Math.min(w,h)*.42,n=nq.length,mx=Math.max(5,...nq.map(o=>Math.abs(o.leveragedFunds.netPctOI)),...nq.map(o=>Math.abs(o.assetManagers?.netPctOI||0))),k=ease(since(c,t)/2000),spin=reduce?0:t*.00006;
  for(let i=0;i<n;i++){const o=nq[i],v=o.leveragedFunds.netPctOI,am=o.assetManagers?.netPctOI,a=-Math.PI/2+i/n*TAU+spin,len=R*(.22+.78*Math.abs(v)/mx)*k,wdt=TAU/n*.36,last=i===n-1;
   ctx.beginPath();ctx.moveTo(cx+Math.cos(a-wdt)*R*.16,cy+Math.sin(a-wdt)*R*.16);ctx.quadraticCurveTo(cx+Math.cos(a-wdt*.4)*len*.7,cy+Math.sin(a-wdt*.4)*len*.7,cx+Math.cos(a)*len,cy+Math.sin(a)*len);ctx.quadraticCurveTo(cx+Math.cos(a+wdt*1.4)*len*.55,cy+Math.sin(a+wdt*1.4)*len*.55,cx+Math.cos(a+wdt)*R*.16,cy+Math.sin(a+wdt)*R*.16);ctx.closePath();
   const col=last?GOLD:v>=0?JADE:CRIM;ctx.fillStyle=rgba(col,last?.85:.25+.45*i/n);ctx.fill();ctx.strokeStyle=rgba(col,.8);ctx.lineWidth=last?1.4:.6;ctx.stroke();
   if(isNum(am)){const r2=R*(.18+.2*Math.abs(am)/mx)*k;ctx.fillStyle=rgba(IVORY,.55);ctx.fillRect(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2,1.8,1.8)}}
  ctx.fillStyle='#0a1213';ctx.beginPath();ctx.arc(cx,cy,R*.16,0,TAU);ctx.fill();ctx.strokeStyle='rgba(241,213,157,.6)';ctx.stroke();ctx.fillStyle='#f1d59d';ctx.font='600 '+Math.round(R*.09)+'px Georgia,serif';ctx.textAlign='center';ctx.fillText('忍',cx,cy+R*.035);
  ctx.font='10px system-ui';ctx.fillStyle='rgba(242,236,220,.55)';ctx.fillText(nq[0].date+' → '+nq.at(-1).date+' · lame = Leveraged Funds, puncte = Asset Managers',cx,h-10)},
 orderflow(c,t){const f=fit(c);if(!f)return;const {ctx,w,h}=f;ctx.clearRect(0,0,w,h);const k=data.klines;if(!k)return noData(ctx,w,h,k===null?'Date Binance indisponibile acum':'Se încarcă BTCUSDT…');
  const pad=w*.07,top=h*.12,mid=h*.7,lo=Math.min(...k.map(r=>r[3])),hi=Math.max(...k.map(r=>r[2])),vmax=Math.max(...k.map(r=>r[5])),cw=(w-2*pad)/k.length,Y=v=>top+(mid-top)*(hi-v)/(hi-lo||1),q=ease(since(c,t)/2400),n=Math.max(1,Math.round(k.length*q));seed=9;
  for(let i=0;i<n;i++){const [ts,o,hh,l,cl,v]=k[i],x=pad+i*cw+cw/2,up=cl>=o,col=up?JADE:CRIM;ctx.strokeStyle=rgba(col,.75);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,Y(hh));ctx.lineTo(x,Y(l));ctx.stroke();
   const y0=Y(Math.max(o,cl)),y1=Y(Math.min(o,cl)),bw=cw*.62;ctx.strokeRect(x-bw/2,y0,bw,Math.max(1,y1-y0));if(!up){ctx.fillStyle=rgba(col,.35);ctx.fillRect(x-bw/2,y0,bw,Math.max(1,y1-y0))}else for(let s=y0+2;s<y1;s+=3){ctx.fillStyle=rgba(col,.35);ctx.fillRect(x-bw/2+1,s,bw-2,.8)}
   const vh=(h*.18)*v/vmax;ctx.fillStyle=rgba(GOLD,.18);ctx.fillRect(x-bw/2,h*.92-vh,bw,vh)}
  const L=k[n-1];ctx.fillStyle='#f1d59d';ctx.font='600 12px Georgia,serif';ctx.textAlign='right';ctx.fillText(fmt(L[4],1),w-pad,Y(L[4])-8);ctx.font='10px system-ui';ctx.fillStyle='rgba(242,236,220,.5)';ctx.textAlign='left';ctx.fillText('BTCUSDT 1h · Binance USD-M · '+k.length+' ore',pad,h-6)}
};

// ---------------------------------------------------------------- constellation hub
const TREE={id:'ZAFA',href:'#acasa',children:[
 {id:'Piețe',href:'#overview',children:[['Dragon Command','#overview'],['Shadow Quant','#quant-monitor'],['Jade Markets','#heatmap'],['Imperial Macro','#macro'],['Positioning','./positioning.html'],['Rates','./rates.html'],['Crypto','./crypto.html'],['Fiscal','./fiscal.html']]},
 {id:'Lume',href:'./earth.html',children:[['Earth 3D','./earth.html'],['Puls','./pulse.html'],['Silk Road Intel','#zafa-intelligence'],['Agenți de cercetare','#zafa-agents']]},
 {id:'Orderflow',href:'https://zafa77.github.io/ZAFA-ORDERFLOW-TERMINAL/',children:[['Terminal','https://zafa77.github.io/ZAFA-ORDERFLOW-TERMINAL/terminal.html'],['Academy','https://zafa77.github.io/ZAFA-ORDERFLOW-TERMINAL/academy.html'],['Calendar','https://zafa77.github.io/ZAFA-ORDERFLOW-TERMINAL/calendar.html'],['Community','https://zafa77.github.io/ZAFA-ORDERFLOW-TERMINAL/community.html']]},
 {id:'Surse & setări',href:'./sources.html',children:[['Surse','./sources.html'],['Calendar economic','#economic-calendar'],['Setări','#instalare']]}
]};
function Constellation(host){
 if(!host)return null;const cv=host.querySelector('canvas'),layer=host.querySelector('.dy-stars');const nodes=[],links=[];let hovered=null;const lit=n=>{const set=new Set();if(!n)return set;set.add(n);let p=n.parent;while(p){set.add(p);p=p.parent}const add=k=>{set.add(k);k.kids.forEach(add)};n.kids.forEach(add);return set};let litSet=new Set();
 function add(n,parent,kind,ax,ay){const node={label:n.id||n[0],href:n.href||n[1],kind,x:ax,y:ay,parent,kids:[]};nodes.push(node);if(parent){links.push([parent,node]);parent.kids.push(node)}return node}
 const root=add(TREE,null,'root',.5,.5),H=TREE.children.length;
 TREE.children.forEach((hub,i)=>{const a=-Math.PI/2+i/H*TAU+.35,hx=.5+Math.cos(a)*.21,hy=.5+Math.sin(a)*.2,hn=add(hub,root,'hub',hx,hy);const m=hub.children.length,step=Math.min(.42,2.3/Math.max(1,m-1));hub.children.forEach((leaf,j)=>{const b=a+(j-(m-1)/2)*step,far=m>5&&j%2?1.32:1,lx=hx+Math.cos(b)*.15*far,ly=hy+Math.sin(b)*.17*far;add(leaf,hn,'leaf',clamp(lx,.07,.93),clamp(ly,.05,.95))})});
 for(const n of nodes){const s=el('div','dy-star '+n.kind);s.setAttribute('role','listitem');const dot=el('i');s.append(dot);if(n.kind==='root'){s.append(el('span','',n.label))}else{const a=el('a','',n.label);a.href=n.href;if(/^https?:/.test(n.href)&&!n.href.includes(location.host)){a.rel='noopener'}s.append(a)}layer.append(s);n.el=s;
  s.addEventListener('pointerenter',()=>{hovered=n;litSet=lit(n);layer.classList.add('has-hover');for(const m of nodes)m.el.classList.toggle('lit',litSet.has(m))});s.addEventListener('pointerleave',()=>{hovered=null;litSet=new Set();layer.classList.remove('has-hover');for(const m of nodes)m.el.classList.remove('lit')});
  let drag=null;s.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,nx:n.x,ny:n.y,kids:n.kids.map(k=>[k,k.x,k.y]),moved:false};s.setPointerCapture?.(e.pointerId);s.classList.add('dragging')});
  s.addEventListener('pointermove',e=>{if(!drag)return;const r=host.getBoundingClientRect(),dx=(e.clientX-drag.x)/r.width,dy=(e.clientY-drag.y)/r.height;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;n.x=clamp(drag.nx+dx,.03,.97);n.y=clamp(drag.ny+dy,.04,.96);for(const [k,kx,ky] of drag.kids){k.x=clamp(kx+dx,.03,.97);k.y=clamp(ky+dy,.04,.96)}place()});
  const up=()=>{if(drag?.moved){s.dataset.justDragged='1';setTimeout(()=>delete s.dataset.justDragged,0)}drag=null;s.classList.remove('dragging')};s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up);
  s.addEventListener('click',e=>{if(s.dataset.justDragged){e.preventDefault();e.stopPropagation()}},true)}
 function place(){for(const n of nodes){n.el.style.left=(n.x*100)+'%';n.el.style.top=(n.y*100)+'%'}}
 place();
 return {nodes,draw(t){const f=fit(cv);if(!f)return;const {ctx,w,h}=f;ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
  for(const [a,b] of links){const ax=a.x*w,ay=a.y*h,bx=b.x*w,by=b.y*h,mx=(ax+bx)/2+(by-ay)*.12,my=(ay+by)/2-(bx-ax)*.12,hub=a.kind==='root',on=hovered&&litSet.has(a)&&litSet.has(b),off=hovered&&!on;
   ctx.strokeStyle=on?'rgba(255,236,190,.9)':off?'rgba(216,178,116,.08)':hub?'rgba(241,213,157,.42)':'rgba(216,178,116,.26)';ctx.lineWidth=on?2.2:hub?1.5:1;ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(mx,my,bx,by);ctx.stroke();
   if(!reduce&&!off)for(let q=0,nq=on?6:hub?3:2;q<nq;q++){const u=((t*.00018*(on?2.4:hub?1.3:1)+q/nq+(b.x+b.y))%1),x=(1-u)*(1-u)*ax+2*(1-u)*u*mx+u*u*bx,y=(1-u)*(1-u)*ay+2*(1-u)*u*my+u*u*by;const g=ctx.createRadialGradient(x,y,0,x,y,6);g.addColorStop(0,'rgba(255,240,205,.9)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(x-6,y-6,12,12)}}
  ctx.globalCompositeOperation='source-over'}};
}

// ---------------------------------------------------------------- scroll: word reveal, chapter entry, rail
function setupReveal(){const p=$('#dy-manifest-text');if(!p)return;const words=p.textContent.trim().split(/\s+/);p.replaceChildren();words.forEach((w,i)=>{const s=el('span','w'+(/^(sursă|dată\.|inventate,|datelor\.)$/i.test(w)?' gold':''),w);p.append(s,document.createTextNode(i<words.length-1?' ':''))});
 const spans=[...p.querySelectorAll('.w')],sec=$('#dy-manifest');const upd=()=>{if(reduce){spans.forEach(s=>s.classList.add('on'));return}const r=sec.getBoundingClientRect(),prog=clamp((innerHeight*.75-r.top)/(r.height*.7),0,1),n=Math.round(prog*spans.length);spans.forEach((s,i)=>s.classList.toggle('on',i<n))};W.addEventListener('scroll',upd,{passive:true});upd()}
function setupRail(){const rail=$('.dy-rail'),secs=$$('[data-rail]'),links=[];for(const s of secs){const a=el('a');a.href='#'+s.id;a.setAttribute('aria-label',s.dataset.rail);a.append(el('span','',s.dataset.rail));rail?.append(a);links.push([s,a])}
 const upd=()=>{let cur=secs[0];for(const s of secs)if(s.getBoundingClientRect().top<innerHeight*.45)cur=s;for(const [s,a] of links)a.setAttribute('aria-current',String(s===cur));const hero=$('#dy-dragon');if(hero)hero.style.opacity=String(clamp(1-(W.scrollY||0)/(innerHeight*.9),0,1))};W.addEventListener('scroll',upd,{passive:true});upd()}

// ---------------------------------------------------------------- scheduler (one rAF, visible work only)
const jobs=[];const visible=new WeakMap();
function watch(target,fn){jobs.push({target,fn});if(typeof IntersectionObserver==='function'){io.observe(target)}else visible.set(target,true)}
const io=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es){visible.set(e.target,e.isIntersecting);if(e.isIntersecting)e.target.closest('.dy-chapter')?.classList.add('in')}},{rootMargin:'120px 0px'}):null;
function frame(t){if(!document.hidden)for(const j of jobs)if(visible.get(j.target)||j.always){try{j.fn(t)}catch(e){if(!j.failed){j.failed=1;console.warn('ZAFA Dynasty: animation skipped',e)}}}if(!reduce)requestAnimationFrame(frame)}

function init(){
 const sky=Sky($('#dy-sky'));if(sky)jobs.push({target:document.body,fn:sky.draw,always:true});
 const dragonC=$('#dy-dragon');if(dragonC){const d=Dragon(dragonC);watch(dragonC,d.draw)}
 for(const c of $$('[data-emblem]')){const id=c.dataset.emblem;if(EMBLEMS[id])watch(c,t=>EMBLEMS[id](c,t))}
 const atlasC=$('[data-emblem="atlas"]');if(atlasC){const g=Globe(atlasC,{lon0:10,lat0:22,overlay:(ctx,P,t)=>{const boxes=[];for(const m of (data.world?.markets||[]).slice().sort((a,b)=>Math.abs(b['1D']||0)-Math.abs(a['1D']||0))){if(!isNum(m.lon)||!isNum(m.lat))continue;const [x,y,z]=P(m.lon,m.lat);if(z<=0)continue;const v=m['1D'],col=!isNum(v)?[170,160,140]:v>=0?JADE:CRIM,r=3+Math.min(6,Math.abs(v||0)*3);const gl=ctx.createRadialGradient(x,y,0,x,y,r*3);gl.addColorStop(0,rgba(col,.9));gl.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gl;ctx.beginPath();ctx.arc(x,y,r*3,0,TAU);ctx.fill();ctx.fillStyle=rgba(col,1);ctx.beginPath();ctx.arc(x,y,2.2,0,TAU);ctx.fill();if(z>.25){ctx.font='600 10px system-ui';const s=m.iso+' '+sgn(v,1),tw=ctx.measureText(s).width,b=[x+4,y-16,x+8+tw,y-2];/* biggest movers first; a label that would cover another is skipped */if(!boxes.some(o=>b[0]<o[2]&&o[0]<b[2]&&b[1]<o[3]&&o[1]<b[3])){boxes.push(b);ctx.fillStyle='rgba(242,236,220,'+(.4+.6*z).toFixed(2)+')';ctx.textAlign='left';ctx.fillText(s,x+6,y-5)}}}}});watch(atlasC,g.draw)}
 const earthC=$('[data-emblem="earth"]');if(earthC){const g=Globe(earthC,{lon0:80,lat0:10,night:true,overlay:(ctx,P,t)=>{ctx.globalCompositeOperation='lighter';for(const p of data.alt?.feeds?.orbit?.points||[]){const [lo,la,frp]=p;if(!isNum(lo)||!isNum(la))continue;const [x,y,z]=P(lo,la);if(z<=0)continue;const r=1.5+Math.log10(1+(frp||0))*2.2;const g2=ctx.createRadialGradient(x,y,0,x,y,r*2.5);g2.addColorStop(0,rgba(EMBER,.8*z));g2.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g2;ctx.fillRect(x-r*2.5,y-r*2.5,r*5,r*5)}
   for(const it of data.alt?.feeds?.chokepoints?.items||[]){const ll=CHOKE[it.name];if(!ll)continue;const [x,y,z]=P(ll[0],ll[1]);if(z<=0)continue;const ph=reduce?.5:(((t*.0005+ll[0]*.01)%1)+1)%1,rr=3+Math.sqrt(Math.max(0,it.value||0))*.9;ctx.strokeStyle=rgba(GOLD,.7*(1-ph)*z);ctx.beginPath();ctx.arc(x,y,rr+ph*12,0,TAU);ctx.stroke();ctx.fillStyle=rgba(GOLD,.9*z);ctx.fillRect(x-1.2,y-1.2,2.4,2.4);if(z>.45&&(it.value||0)>=40){ctx.font='10px system-ui';ctx.fillStyle='rgba(241,213,157,'+(.5+.5*z).toFixed(2)+')';ctx.textAlign='left';ctx.fillText(it.name.replace(' Strait','').replace(' Canal','')+' '+it.value,x+rr+4,y+3)}}
   ctx.globalCompositeOperation='source-over'}});watch(earthC,g.draw)}
 const cons=Constellation($('#dy-constellation'));if(cons)watch($('#dy-constellation'),cons.draw);
 setupReveal();setupRail();loadData();
 if(reduce){const once=()=>{for(const j of jobs)j.fn(0)};once();W.addEventListener('resize',once);setTimeout(once,1200);setTimeout(once,4000)}else requestAnimationFrame(frame);
 W.ZafaDynasty={factsFrom,data,TREE,constellation:cons};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
