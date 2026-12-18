'use strict';
(function(){
const $=id=>document.getElementById(id),B=window.ZafaQuantBaseline,C=window.ZafaQuantCurves;
if(!B||!C||!$('zq-state'))return;
const format=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ro-RO',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const pct=v=>format(v)+'%',signed=v=>(v>0?'+':'')+pct(v),clock=m=>String(Math.floor(((m%1440)+1440)%1440/60)).padStart(2,'0')+':'+String(((m%60)+60)%60).padStart(2,'0');
let payload=null,handle=null,polling=false,error='',mode='auto',timer=null,revision=0;
function nyClock(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value])),m=Number(p.hour)*60+Number(p.minute),day=p.year+'-'+p.month+'-'+p.day;
 const raw=Date.parse(day+'T00:00:00Z')+(m+420)*60000+Number(p.second)*1000;
 const date=new Date(Date.parse(day+'T00:00:00Z')+(m>=1260?86400000:0)).toISOString().slice(0,10),wd=new Date(date+'T00:00:00Z').getUTCDay();
 return {m,date,raw,weekday:wd,active:wd>0&&wd<6&&(m>=1260||m<960)}
}
function validate(p){
 if(!p||p.version!==1||p.symbol!=='CAPITALCOM:NAS100'||p.dataType!=='broker_cfd'||!/^\d{4}-\d{2}-\d{2}$/.test(p.sessionDate)||!p.sessions)throw Error('Format Quant nevalid');
 for(const [k,s] of Object.entries(p.sessions)){
  if(!['rth','extended'].includes(k)||!Number.isFinite(Date.parse(s.dataAsOf))||!Array.isArray(s.path)||s.path.length<2||s.path.length>230)throw Error('Sesiune nevalidă');
  if(s.path.some((r,i)=>!Array.isArray(r)||r.length!==3||!r.every(Number.isFinite)||r[0]!==i*5||r[2]<0||(i&&r[2]+.0001<s.path[i-1][2])||r[0]>(k==='rth'?390:1140)))throw Error('Checkpoint nevalid');
 }
 return p;
}
function session(p,date,which){
 const s=p?.sessionDate===date?p.sessions[which]:null;
 if(!s)return null;
 return {path:s.path,last:s.path.at(-1),end:Date.parse(s.dataAsOf)};
}
function describe(x,lo,hi){return x<lo?'Sub P10':x>hi?'Peste P90':'În banda P10–P90'}
function paint(id,ref,s,kind,which){
 const cv=$(id);if(!cv)return;const w=Math.floor(cv.clientWidth),h=Math.floor(cv.clientHeight);if(w<20||h<20)return;
 const d=Math.min(2,window.devicePixelRatio||1);cv.width=w*d;cv.height=h*d;const g=cv.getContext('2d');if(!g)return;g.setTransform(d,0,0,d,0,0);
 const a=kind==='ret'?1:4,j=kind==='ret'?1:2,lo=Math.min(0,...ref.map(x=>x[a]),...(s?s.path.map(x=>x[j]):[])),hi=Math.max(.15,...ref.map(x=>x[a+2]),...(s?s.path.map(x=>x[j]):[]));
 const span=Math.max(.1,hi-lo),min=kind==='range'?0:lo-span*.07,max=hi+span*.1,left=44,right=w-12,top=12,bottom=h-27,total=ref.at(-1)[0],X=m=>left+m/total*(right-left),Y=v=>bottom-(v-min)/(max-min)*(bottom-top);
 const drawLine=(points,color,width=1,dash=[])=>{if(!points.length)return;g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();g.setLineDash([])};
 const txt=(t,x,y,c='#93a6bc',align='left')=>{g.fillStyle=c;g.font='10px system-ui';g.textAlign=align;g.fillText(t,x,y)};
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4;drawLine([[left,Y(v)],[right,Y(v)]],'#28354a');txt(format(v,1)+'%',left-5,Y(v)+3,'#93a6bc','right')}
 if(which==='extended'){for(const m of [420,750])drawLine([[X(m),top],[X(m),bottom]],'#627b96',1,[3,4])}
 const refs=[[0,0,0,0,0,0,0,0],...ref];
 g.fillStyle='rgba(126,175,255,.13)';g.beginPath();refs.forEach((v,i)=>i?g.lineTo(X(v[0]),Y(v[a+2])):g.moveTo(X(v[0]),Y(v[a+2])));for(const v of [...refs].reverse())g.lineTo(X(v[0]),Y(v[a]));g.closePath();g.fill();
 for(const k of [0,1,2])drawLine(refs.map(v=>[X(v[0]),Y(v[a+k])]),k===1?'#7eafff':'#526d93',k===1?1.7:1,k===1?[]:[4,3]);
 const ticks=which==='rth'?[0,90,180,270,390]:[0,240,480,750,1140];for(const m of ticks)txt(clock((which==='rth'?570:1260)+m),X(m),h-8,'#93a6bc',m===0?'left':m===total?'right':'center');
 if(s){drawLine(s.path.map(v=>[X(v[0]),Y(v[j])]),'#f7c46c',2);const v=s.last;g.fillStyle='#f7c46c';g.beginPath();g.arc(X(v[0]),Y(v[j]),3.5,0,Math.PI*2);g.fill()}
}
function historicalProbability(rth,n,stale){
 const box=$('zq-prob-bars'),desc=$('zq-prob-note');
 box.replaceChildren();
 if(!rth||stale||n.m<575||n.m>=960||!n.active||payload?.marketStatus!=='TRADEABLE'){
  desc.textContent='Referința istorică US100.cash este disponibilă, dar trebuie un checkpoint CFD recent în NY pentru selectarea cohortei.';
  return;
 }
 const horizon=Number($('zq-horizon').value),obs=rth.last,m=obs[0],slot=C.rth.find(x=>x[0]===m);
 if(![30,60].includes(horizon)||!slot||m+horizon>390){desc.textContent='Orizontul depășește sesiunea sau checkpointul nu este disponibil.';return}
 const g=obs[1]<=slot[1]?0:obs[1]>=slot[3]?2:1,offset=(m/5-1)*24+(horizon===60?12:0)+g*4,counts=C.firstPass.slice(offset,offset+4),nObs=counts.reduce((x,y)=>x+y,0);
 if(counts.length!==4||!nObs||counts.some(v=>!Number.isInteger(v)||v<0)){desc.textContent='Cohortă istorică indisponibilă.';return}
 const labels=['Sus primul','Jos primul','Ambiguu M1','Niciun prag'],colors=['#46d5ac','#fb7b84','#f7c46c','#93a6bc'];
 for(let i=0;i<4;i++){const share=100*counts[i]/nObs,row=document.createElement('div'),lab=document.createElement('span'),track=document.createElement('div'),fill=document.createElement('i'),v=document.createElement('b');row.className='zq-prob-row';lab.textContent=labels[i];track.className='zq-track';fill.style.width=share+'%';fill.style.background=colors[i];track.append(fill);v.textContent=format(share,1)+'%';row.append(lab,track,v);box.append(row)}
 desc.textContent='Frecvențe istorice CFD US100.cash, OOS 2025–2026 · n='+nObs+' · '+clock(570+m)+' NY · ±0,25% / '+horizon+' min · '+['coadă inferioară','interval central','coadă superioară'][g]+(nObs<50?' · eșantion mic':'')+'. Selectare cohortă după NAS100 Capital.com; transfer între brokeri nevalidat, nu probabilitate predictivă.';
}
function render(){
 const n=nyClock(),which=mode==='auto'?(n.m>=570&&n.m<1260?'rth':'extended'):mode,ref=C[which],s=session(payload,n.date,which),age=s?(Date.now()-s.end)/60000:Infinity,stale=!!error||age>7||age<0||payload?.marketStatus!=='TRADEABLE';
 $('zq-state').textContent=error?'Feed Quant indisponibil · '+error:!s?'Așteptăm checkpoint CFD pentru '+n.date:(stale?'Date vechi / sesiune încheiată':'NAS100 CFD · bare M5 recente')+' · '+Math.max(0,Math.round(age))+' min de la checkpoint';
 const sourceAge=payload?.providerAsOf?(Date.now()-Date.parse(payload.providerAsOf))/60000:NaN;
 if(Number.isFinite(sourceAge)&&sourceAge>=0&&s){
  $('zq-state').textContent+=' · sursă '+Math.round(sourceAge)+' min'+(age-sourceAge>10?' · serie întreruptă / checkpoint blocat':'');
 }
 const feed=window.ZafaCFD?.status?.();
 if(!feed?.privateMode){$('zq-state').textContent=feed?.health?.connected&&Date.now()-Date.parse(feed.health.checkedAt)>=0&&Date.now()-Date.parse(feed.health.checkedAt)<=([6,0].includes(new Date().getUTCDay())||(new Date().getUTCDay()===1&&new Date().getUTCHours()<14)?74:26)*36e5?'Capital.com verificat prin GitHub · calcule CFD în terminalul privat':'Benzi istorice pe ore (referință US100.cash) · graficul de mai jos e un widget TradingView; calculele ZAFA pe CFD rămân în terminalul privat';document.getElementById('quant-monitor')?.classList.add('zq-public');}
 else if(feed.error){$('zq-state').textContent='CFD API indisponibil · '+feed.error;}
 else if(!feed.connected){$('zq-state').textContent=feed.configured?'Se verifică conexiunea privată CFD…':'Conectează ACCESS_TOKEN în secțiunea Capital.com';}
 const connect=$('zq-connect');
 if(connect){connect.textContent=feed?.privateMode?(feed.configured?'Verifică API acum':'Conectează Capital.com'):'Deschide terminalul privat';}
 $('zq-state').classList.remove('zq-live');
 $('zq-basis').textContent=(which==='rth'?'09:30–16:00 NY':'21:00–16:00 NY')+' · referință istorică US100.cash · '+C.counts[which]+' sesiuni · 2022–2024 · comparație între brokeri CFD';
 $('zq-ret-value').textContent=s?signed(s.last[1]):'—';$('zq-range-value').textContent=s?pct(s.last[2]):'—';
 const point=s?[...ref].reverse().find(x=>x[0]<=s.last[0]):null,obs=point?s.path.find(x=>x[0]===point[0]):null;
 $('zq-ret-desc').textContent=obs?describe(obs[1],point[1],point[3])+' față de referința CFD, nu percentile calibrate Capital.com.':'Banda albastră = distribuția istorică US100.cash.';
 $('zq-range-desc').textContent=obs?describe(obs[2],point[4],point[6])+' · '+(point[5]>0?format(obs[2]/point[5],2)+'× range median CFD':'—'):'Comparație orientativă cu amplitudinea istorică CFD.';
 paint('zq-ret-chart',ref,s,'ret',which);paint('zq-range-chart',ref,s,'range',which);
 const rth=session(payload,n.date,'rth'),rthAge=rth?(Date.now()-rth.end)/60000:Infinity;
 historicalProbability(rth,n,!!error||rthAge<0||rthAge>7);
}
function refresh(){
 try{const p=window.ZafaCFD?.get().quant;payload=p?validate(p):null;error=''}catch(e){payload=null;error=e.message||'eroare sursă'}render()
}
window.addEventListener("zafa-cfd-update",refresh);
$('zq-mode').addEventListener('change',()=>{mode=$('zq-mode').value;render()});$('zq-horizon').addEventListener('change',render);
$('zq-connect')?.addEventListener('click',()=>{const f=window.ZafaCFD?.status?.();if(!f?.privateMode||!f.configured){const details=$('cfd-private-setup');if(details)details.open=true;return;}window.ZafaCFD.refresh(true);});
setInterval(refresh,15000);setInterval(render,60000);
if(typeof ResizeObserver==='function')new ResizeObserver(render).observe($('zq-charts'));else window.addEventListener('resize',render);
render();refresh();
window.ZafaQuantPanel={validate,nyClock,session,describe};
})();
