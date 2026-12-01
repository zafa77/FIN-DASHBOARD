(function(){
'use strict';
const $=id=>document.getElementById(id);
const ny=t=>Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(t)).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
const info=t=>{const p=ny(t);return {date:p.year+"-"+p.month+"-"+p.day,m:+p.hour*60 + +p.minute}};
const addDay=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
const sid=x=>x.m>=1260?addDay(x.date,1):x.date;
const localMode=location.hostname==='127.0.0.1'&&location.port==='8765'&&document.querySelector('meta[name="zafa-private-mode"]')?.content==='local';
const gateway="https://zafa-cfd-gateway.andreizamfirescu2502.workers.dev/snapshot";
const remoteMode=location.origin==="https://zafa77.github.io"&&location.pathname==="/FIN-DASHBOARD/private.html"&&document.querySelector('meta[name="zafa-private-mode"]')?.content==="cloudflare"&&window.top===window.self;
const privateMode=localMode||remoteMode;
let snapshot=null,busy=false,error="",health=null,lastHealth=0,accessToken="",generation=0,controller=null,lastAttempt=0;
const rememberKey='zafa.private.cfd.access.v1',rememberDays=30;
let rememberRequested=false,remembered=false,storageWarning='';
const validToken=t=>typeof t==='string'&&t.length>0&&t.length<=512&&!/\s/.test(t);
function forgetSaved(){try{localStorage.removeItem(rememberKey)}catch{}remembered=false}
function readSaved(){
 if(!remoteMode)return '';
 try{const raw=localStorage.getItem(rememberKey);if(!raw)return '';const j=JSON.parse(raw);
 if(!validToken(j.token)||!Number.isFinite(j.expires)||j.expires<=Date.now()||j.expires>Date.now()+rememberDays*86400000){forgetSaved();return ''}
 remembered=true;return j.token
 }catch{forgetSaved();return ''}
}
function saveConfirmed(){
 if(!remoteMode||!rememberRequested||!accessToken)return;
 try{localStorage.setItem(rememberKey,JSON.stringify({token:accessToken,expires:Date.now()+rememberDays*86400000}));remembered=true;rememberRequested=false;storageWarning=''}
 catch{rememberRequested=false;storageWarning='Browserul nu permite salvarea tokenului; reconectarea va fi manuală.'}
}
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
function notify(){render();window.dispatchEvent(new Event('zafa-cfd-update'))}
async function refresh(force=false){
 if(busy||remoteMode&&!accessToken)return;
 if(remoteMode&&!force&&Date.now()-lastAttempt<60000)return;
 if(!privateMode&&!force&&Date.now()-lastHealth<300000)return;
 busy=true;const rev=generation;lastAttempt=Date.now();render();
 try{
  if(privateMode){
   controller=new AbortController();
   const timeout=setTimeout(()=>controller?.abort(),30000);
   try{
    const options={cache:'no-store',signal:controller.signal,redirect:'error',credentials:'omit',headers:remoteMode?{Authorization:'Bearer '+accessToken}:{'X-Zafa-Local':'1'}};
    const r=await fetch(remoteMode?gateway:'/private/cfd',options);
    if(!r.ok){
     let detail='';
     try{const j=await r.json();if(typeof j.stage==='string'&&/^0[1-6] - [A-Za-z. ]{1,60}$/.test(j.stage))detail=j.stage;if(Number.isInteger(j.brokerHttpStatus)&&j.brokerHttpStatus>=400&&j.brokerHttpStatus<=599)detail+=' / broker HTTP '+j.brokerHttpStatus;}catch{}
     throw Error(r.status===401?'Token de acces invalid':('Broker HTTP '+r.status+(detail?' · '+detail:'')));
    }
    const value=validate(await r.json());
    if(rev===generation){snapshot=value;error='';saveConfirmed()}
   }finally{clearTimeout(timeout)}
  }else{
   const r=await fetch('./data/cfd_connection.json?v='+Date.now(),{cache:'no-store'});
   if(!r.ok)throw Error('Verificare GitHub indisponibilă');
   const j=await r.json();if(j.version!==1||j.delivery!=='private_only'||typeof j.connected!=='boolean'||!Number.isFinite(Date.parse(j.checkedAt)))throw Error('Status nevalid');
   health=j;error='';lastHealth=Date.now();
  }
 }catch(e){if(rev===generation){if(privateMode){snapshot=null;error=e.name==='AbortError'?'Cerere expirată':e.message||'Conexiune indisponibilă';if(remoteMode&&e.message==='Token de acces invalid'){forgetSaved();accessToken='';rememberRequested=false;if($('cfd-remember'))$('cfd-remember').checked=false}}else{health=null;error='';lastHealth=Date.now()}}}finally{busy=false;controller=null;notify()}
}
function render(){
 const el=$('cfd-feed-status');if(!el)return;
 const age=snapshot?(Date.now()-snapshot.bars.at(-1)[0]-300000)/60000:Infinity;
 if(privateMode){
  el.textContent=error?'CFD API: '+error:remoteMode&&!accessToken?'Introdu tokenul Cloudflare pentru a conecta datele private.':!snapshot?'Se conectează la Capital.com DEMO…':(age>=0&&age<=7?'CFD M5 recent':'CFD M5 vechi')+' · ultima bară '+Math.round(age)+' min · '+snapshot.marketStatus+' · mod privat';
  if($('cfd-connect'))$('cfd-connect').disabled=busy;
  if($('cfd-remember-state'))$('cfd-remember-state').textContent=storageWarning||(remembered?'Reconectare automată activă pe acest browser (30 zile).':'Reconectare automată inactivă.');
  if($('cfd-disconnect'))$('cfd-disconnect').disabled=!accessToken&&!busy;
 }
 else{const fresh=health&&Date.now()-Date.parse(health.checkedAt)>=0&&Date.now()-Date.parse(health.checkedAt)<=2*3600000;
 el.textContent=fresh&&health.connected?'Capital.com verificat prin GitHub · deschide terminalul privat online pentru date CFD':health?'Ultima verificare GitHub: '+(health.connected?'conexiune reușită':'conexiune indisponibilă')+' · '+health.checkedAt:'CFD privat · se verifică statusul GitHub';}
}
function disconnect(clearSaved=true){generation++;controller?.abort();accessToken='';snapshot=null;error='';rememberRequested=false;storageWarning='';if(clearSaved){forgetSaved();if($('cfd-remember'))$('cfd-remember').checked=false}if($('cfd-gateway-token'))$('cfd-gateway-token').value='';notify()}
if(remoteMode){
 $('cfd-auth')?.addEventListener('submit',e=>{e.preventDefault();if(busy)return;const input=$('cfd-gateway-token'),t=input?.value.trim()||'';if(!validToken(t)){error='Introdu doar ACCESS_TOKEN, fără prefixul Bearer';notify();return}generation++;forgetSaved();rememberRequested=!!$('cfd-remember')?.checked;storageWarning='';accessToken=t;snapshot=null;error='';input.value='';refresh(true)});
 $('cfd-disconnect')?.addEventListener('click',()=>disconnect(true));
 $('cfd-remember')?.addEventListener('change',()=>{if(!$('cfd-remember').checked){rememberRequested=false;forgetSaved();notify()}else if(accessToken&&snapshot){rememberRequested=true;saveConfirmed();notify()}});
 accessToken=readSaved();if($('cfd-remember'))$('cfd-remember').checked=!!accessToken;
 window.addEventListener('pagehide',()=>disconnect(false));
 window.addEventListener('pageshow',e=>{if(e.persisted&&!accessToken){accessToken=readSaved();if($('cfd-remember'))$('cfd-remember').checked=!!accessToken;notify();refresh(true)}});
 window.addEventListener('storage',e=>{if(e.key===rememberKey&&remembered){disconnect(false);accessToken=readSaved();if($('cfd-remember'))$('cfd-remember').checked=!!accessToken;notify();refresh(true)}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('online',()=>refresh(true));
 if($('cfd-private-setup'))$('cfd-private-setup').open=true;
}
window.ZafaCFD={get,refresh,session,momentum,validate,chartData:()=>privateMode&&snapshot?{bars:snapshot.bars.map(b=>b.slice()),marketStatus:snapshot.marketStatus}:null,status:()=>({configured:localMode||!!accessToken||!remoteMode&&!!health?.connected,connected:!!snapshot,busy,error,localMode,remoteMode,privateMode,health,remembered})};
render();refresh();setInterval(()=>{if(!document.hidden)refresh()},privateMode?15000:300000);
})();
