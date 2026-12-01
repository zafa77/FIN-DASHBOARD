(function(){
'use strict';
const $=id=>document.getElementById(id);
const ny=t=>Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(t)).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
const info=t=>{const p=ny(t);return {date:p.year+"-"+p.month+"-"+p.day,m:+p.hour*60 + +p.minute}};
const addDay=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
const sid=x=>x.m>=1260?addDay(x.date,1):x.date;
const localMode=location.hostname==='127.0.0.1'&&location.port==='8765'&&document.querySelector('meta[name="zafa-private-mode"]')?.content==='local';
let snapshot=null,busy=false,error="",health=null,lastHealth=0;
function validate(x){
 if(x?.instrument!=="CAPITALCOM:NAS100"||!Array.isArray(x.bars)||x.bars.length>1000)throw Error("Invalid CFD source");
 const bars=x.bars;
 if(!bars.length||bars.some((r,i)=>!Array.isArray(r)||r.length!==5||!r.every(Number.isFinite)||r[0]%300000||r.slice(1).some(v=>v<=0)||r[2]<Math.max(r[1],r[4])||r[3]>Math.min(r[1],r[4])||r[0]+300000>Date.now()||(i&&r[0]<=bars[i-1][0])))throw Error("Invalid closed candles");
 return x;
}
function session(bars,which,now=Date.now()){
 const x=info(now),day=sid(x),start=which==="rth"?570:1260;
 const r=bars.filter(b=>{const p=info(b[0]);return which==="rth"?p.date===day&&p.m>=570&&p.m<960:sid(p)===day&&(p.m>=1260||p.m<960)});
 if(!r.length||info(r[0][0]).m!==start)return null;
 const o=r[0][1];let h=o,l=o,path=[[0,0,0]];
 for(let i=0;i<r.length;i++){if(r[i][0]!==r[0][0]+i*300000)break;const b=r[i];h=Math.max(h,b[2]);l=Math.min(l,b[3]);path.push([(i+1)*5,100*Math.log(b[4]/o),100*(h-l)/o]);}
 if(path.length<2)return null;return {path,dataAsOf:new Date(r[0][0]+(path.length-1)*300000).toISOString()};
}
const ema=(a,n)=>a.reduce((p,x,i)=>i?p+(x-p)*2/(n+1):x,0);
function momentum(bars,now=Date.now()){
 const x=info(now);if(x.m<570||x.m>=960)return null;
 const r=bars.filter(b=>{const t=info(b[0]);return t.date===x.date&&t.m>=570&&t.m<960});
 if(r.length<13||info(r[0][0]).m!==570||r.some((b,i)=>i&&b[0]!==r[i-1][0]+300000))return null;
 const age=(now-r.at(-1)[0]-300000)/60000;if(age<0||age>7)return null;
 const c=r.map(b=>b[4]),p=c.at(-1),delta=100*(p/c.at(-7)-1),spread=100*(ema(c,5)/ema(c,13)-1),open=100*(p/r[0][1]-1),hi=Math.max(...r.slice(0,3).map(b=>b[2])),lo=Math.min(...r.slice(0,3).map(b=>b[3]));
 const vote=(v,t)=>v>t?1:v< -t?-1:0;
 const moves=c.slice(-13),travel=moves.slice(1).reduce((a,v,i)=>a+Math.abs(v-moves[i]),0),er=travel?Math.abs(moves.at(-1)-moves[0])/travel:0;
 return {status:"active",instrument:"CAPITALCOM:NAS100",sessionDate:x.date,dataAsOf:new Date(r.at(-1)[0]+300000).toISOString(),factors:[{key:"open",name:"CFD vs deschidere NY",value:open,unit:"%",vote:vote(open,.1)},{key:"ema",name:"EMA5 vs EMA13",value:spread,unit:"%",vote:vote(spread,.035)},{key:"return30m",name:"Impuls 30m",value:delta,unit:"%",vote:vote(delta,.12)},{key:"openingRange",name:"Opening range",value:p>hi?"above":p<lo?"below":"inside",unit:"",vote:p>hi?1:p<lo?-1:0}],efficiency:er,regime:er>=.6?"trend directional":er<=.25?"range / choppy":"transition"};
}
function get(){
 if(!snapshot)return {quant:null,momentum:null};
 const now=Date.now(),x=info(now),sessions={};for(const k of ["rth","extended"]){const v=session(snapshot.bars,k,now);if(v)sessions[k]=v}
 return {quant:{version:1,symbol:"CAPITALCOM:NAS100",dataType:"broker_cfd",sessionDate:sid(x),sessions,marketStatus:snapshot.marketStatus,providerAsOf:new Date(snapshot.bars.at(-1)[0]+300000).toISOString()},momentum:snapshot.marketStatus==="TRADEABLE"?momentum(snapshot.bars,now):null};
}
async function refresh(force=false){
 if(busy)return;
 if(!localMode&&!force&&Date.now()-lastHealth<300000)return;
 busy=true;render();
 try{
  if(localMode){
   const r=await fetch('/private/cfd',{headers:{'X-Zafa-Local':'1'},cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(120000):undefined});
   if(!r.ok){let detail='';try{const j=await r.json();if(typeof j.error==='string'&&j.error.length<180)detail=j.error}catch{}throw Error('Broker HTTP '+r.status+(detail?' · '+detail:''));}
   snapshot=validate(await r.json());error='';
  }else{
   const r=await fetch('./data/cfd_connection.json?v='+Date.now(),{cache:'no-store'});
   if(!r.ok)throw Error('Verificare GitHub indisponibilă');
   const j=await r.json();if(j.version!==1||j.delivery!=='private_only'||typeof j.connected!=='boolean'||!Number.isFinite(Date.parse(j.checkedAt)))throw Error('Status nevalid');
   health=j;error='';lastHealth=Date.now();
  }
 }catch(e){if(localMode){snapshot=null;error=e.message||'Conexiune indisponibilă'}else{health=null;error='';lastHealth=Date.now()}}finally{busy=false;render();window.dispatchEvent(new Event('zafa-cfd-update'))}
}
function render(){
 const el=$('cfd-feed-status');if(!el)return;
 const age=snapshot?(Date.now()-snapshot.bars.at(-1)[0]-300000)/60000:Infinity;
 if(localMode){el.textContent=error?'CFD API: '+error:!snapshot?'Se conectează la Capital.com DEMO…':(age>=0&&age<=7?'CFD M5 recent':'CFD M5 vechi')+' · ultima bară '+Math.round(age)+' min · '+snapshot.marketStatus+' · mod privat';}
 else{const fresh=health&&Date.now()-Date.parse(health.checkedAt)>=0&&Date.now()-Date.parse(health.checkedAt)<=2*3600000;
 el.textContent=fresh&&health.connected?'Capital.com verificat prin GitHub · datele CFD sunt disponibile numai în terminalul privat':health?'Ultima verificare GitHub: '+(health.connected?'conexiune reușită':'conexiune indisponibilă')+' · '+health.checkedAt:'CFD privat · se verifică statusul GitHub';}
}
window.ZafaCFD={get,refresh,session,momentum,validate,chartData:()=>localMode&&snapshot?{bars:snapshot.bars.map(b=>b.slice()),marketStatus:snapshot.marketStatus}:null,status:()=>({configured:localMode||!!health?.connected,connected:!!snapshot,busy,error,localMode,health})};
render();refresh();setInterval(()=>{if(!document.hidden)refresh()},localMode?15000:300000);
})();
