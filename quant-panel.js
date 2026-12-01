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
 if(!p||p.version!==1||p.symbol!=='US100.cash'||p.clock!=='NY+7-label'||!Number.isSafeInteger(p.generated_at))throw Error('Fișierul nu provine din bridge-ul US100.cash.');
 if(p.error)throw Error(String(p.error).slice(0,180));
 if(!Array.isArray(p.bars)||!p.bars.length||p.bars.length>5000)throw Error('Lipsesc barele M1.');
 let last=0;
 for(const a of p.bars){
  if(!Array.isArray(a)||a.length!==6||!a.every(Number.isFinite)||!Number.isSafeInteger(a[0])||a[0]%60||a[0]<=last||a.slice(1,5).some(x=>x<=0)||a[2]<Math.max(...a.slice(1,5))||a[3]>Math.min(...a.slice(1,5))||!Number.isSafeInteger(a[5])||a[5]<0)throw Error('M1 nevalid sau timestamp duplicat.');
  last=a[0]
 }
 return p
}
function session(p,date,which,raw){
 if(!p)return null;
 const start=Date.parse(date+'T00:00:00Z')/1000+(which==='rth'?990:240)*60,total=which==='rth'?390:1140;
 const rows=p.bars.filter(a=>a[0]>=start&&a[0]<start+total*60&&a[0]+60<=raw/1000);
 if(!rows.length||rows.some((a,i)=>a[0]!==start+i*60))return null;
 const o=rows[0][1];let h=o,l=o,v=0;const path=[[0,0,0,0,o]];
 for(let i=0;i<rows.length;i++){const a=rows[i];h=Math.max(h,a[2]);l=Math.min(l,a[3]);v+=a[5];path.push([i+1,100*Math.log(a[4]/o),100*(h-l)/o,v,a[4]])}
 return {start,rows,path,last:path.at(-1),end:(rows.at(-1)[0]+60)*1000}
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
function probability(s,active,stale){
 const box=$('zq-prob-bars');box.replaceChildren();const desc=$('zq-prob-note');
 if(!s||!active||stale){desc.textContent='Disponibil în sesiunea NY, după o observație completă și recentă din MT5.';return}
 const horizon=Number($('zq-horizon').value),slot=[...B.slots].reverse().find(x=>x[0]<=s.last[0]&&x[0]+horizon<=390);
 if(!slot||s.last[0]-slot[0]>60||s.last[0]>=slot[0]+horizon){desc.textContent='Niciun checkpoint valid pentru orizontul ales. Datele nu se extrapolează.';return}
 const obs=s.path[slot[0]],r=obs[1],g=r<=slot[1][0]?0:r>=slot[1][4]?2:1,cohort=slot[horizon===30?5:6],is=cohort[0][g],os=cohort[1][g];
 const labels=['Sus primul','Jos primul','Ambiguu M1','Niciun prag'],colors=['#46d5ac','#fb7b84','#f7c46c','#93a6bc'];
 for(let i=0;i<4;i++){const v=os[4][i]/os[0]*100,row=document.createElement('div'),lab=document.createElement('span'),track=document.createElement('div'),fill=document.createElement('i'),value=document.createElement('b');row.className='zq-prob-row';lab.textContent=labels[i];track.className='zq-track';fill.style.width=v+'%';fill.style.background=colors[i];track.append(fill);value.textContent=format(v,1)+'%';row.append(lab,track,value);box.append(row)}
 const time=clock(570+slot[0]),name=['coadă inferioară','interval central','coadă superioară'][g];desc.textContent=time+' NY · '+name+' · n='+os[0]+' zile OOS (IS '+is[0]+') · praguri '+format(obs[4]*.9975,1)+' / '+format(obs[4]*1.0025,1)+' · orizont '+horizon+' min'+(os[0]<50?' · eșantion mic.':'.')+' Referință la checkpoint, nu la ultimul tick.'
}
function render(){
 const n=nyClock(),which=mode==='auto'?(n.m>=570&&n.m<1260?'rth':'extended'):mode,ref=C[which],s=session(payload,n.date,which,n.raw),rth=session(payload,n.date,'rth',n.raw),age=s?(n.raw-s.end)/1000:Infinity,generated=payload?Date.now()/1000-payload.generated_at:Infinity,stale=!!error||generated>40||generated< -10||age>150||age< -2;
 $('zq-state').textContent=error?'Date MT5 indisponibile · '+error:!payload?'Istoric disponibil · conectează MT5 pentru actualizare automată':!s?'Date incomplete pentru '+n.date+' · '+(which==='rth'?'așteaptă 09:30 NY':'verifică seria de la 21:00 NY'):(n.active&&!stale?'MT5 M1 actualizat':'Ultima observație · '+(n.active?'date întârziate / ceas neconfirmat':'în afara ferestrei urmărite'))+' · '+n.date+' '+clock((which==='rth'?570:1260)+s.last[0])+' NY'+(n.active?' · bară închisă acum '+Math.max(0,Math.round(age))+' sec':'');
 $('zq-state').classList.toggle('zq-live',!!s&&n.active&&!stale);
 $('zq-basis').textContent=(which==='rth'?'09:30–16:00 NY · 5 min':'21:00–16:00 NY · 30 min')+' · '+C.counts[which]+' sesiuni · 2022–2024'+(n.date>='2026-12-07'?' · referință pre-schimbare':'');
 $('zq-ret-value').textContent=s?signed(s.last[1]):'—';$('zq-range-value').textContent=s?pct(s.last[2]):'—';
 const point=s?[...ref].reverse().find(x=>x[0]<=s.last[0]):null;
 $('zq-ret-desc').textContent=point?describe(s.path[point[0]][1],point[1],point[3])+' la '+clock((which==='rth'?570:1260)+point[0])+' NY · P10 '+signed(point[1])+' / P90 '+signed(point[3]):'Banda albastră = 80% din observațiile istorice la aceeași oră.';
 $('zq-range-desc').textContent=point?describe(s.path[point[0]][2],point[4],point[6])+' la checkpoint · '+format(s.path[point[0]][2]/point[5],2)+'× range median · '+format(s.path[point[0]][3]/point[7],2)+'× activitate cotații':'Cât de mult s-a mișcat piața față de ritmul istoric.';
 paint('zq-ret-chart',ref,s,'ret',which);paint('zq-range-chart',ref,s,'range',which);
 const rthStale=!rth||generated>40||generated< -10||n.raw-rth.end>150000||!!error;
 probability(rth,n.m>=600&&n.m<960&&n.active,rthStale)
}
async function load(file,rev){const p=validate(JSON.parse(await file.text()));if(rev!==revision)return;payload=p;error='';render()}
async function readHandle(){if(polling||!handle)return;polling=true;const rev=revision;try{const file=await handle.getFile();if(rev===revision)await load(file,rev)}catch(e){if(rev===revision){error=e.message||'Nu se poate citi fișierul';render()}}finally{polling=false}}
$('zq-mode').addEventListener('change',()=>{mode=$('zq-mode').value;render()});$('zq-horizon').addEventListener('change',render);
$('zq-connect').addEventListener('click',async()=>{if(typeof window.showOpenFilePicker!=='function'){$('zq-file').click();return}try{const [h]=await window.showOpenFilePicker({multiple:false,types:[{description:'ZAFA MT5 JSON',accept:{'application/json':['.json']}}]});revision++;handle=h;payload=null;error='';await readHandle()}catch(e){if(e.name!=='AbortError'){error='Acces fișier refuzat. Poți folosi importul manual.';render()}}});
$('zq-file').addEventListener('change',async()=>{const f=$('zq-file').files[0];if(!f)return;const rev=++revision;handle=null;payload=null;error='';try{await load(f,rev)}catch(e){if(rev===revision){error=e.message;render()}}$('zq-file').value=''});
$('zq-stop').addEventListener('click',()=>{revision++;handle=null;payload=null;error='';render()});
if(!window.showOpenFilePicker)$('zq-connect').textContent='Importă fișier JSON';
timer=setInterval(()=>{if(handle)readHandle();else render()},10000);if(typeof ResizeObserver==='function')new ResizeObserver(()=>render()).observe($('zq-charts'));else window.addEventListener('resize',render);
render();
window.ZafaQuantPanel={validate,nyClock,session,describe};
})();
