(function(){
'use strict';
const $=id=>document.getElementById(id);
const ny=t=>Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(t)).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
const info=t=>{const p=ny(t);return {date:p.year+"-"+p.month+"-"+p.day,m:+p.hour*60 + +p.minute}};
const addDay=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
const sid=x=>x.m>=1260?addDay(x.date,1):x.date;
let snapshot=null,busy=false,error="",generation=0,url=sessionStorage.getItem("zafa-cfd-url")||"",token=sessionStorage.getItem("zafa-cfd-token")||"";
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
async function refresh(){
 if(busy||!url||!token)return;busy=true;render();const rev=generation;
 try{const u=new URL(url);if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash)throw Error("HTTPS gateway required");const r=await fetch(u.origin+"/snapshot",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:AbortSignal.timeout(15000)});if(!r.ok){let detail="";try{const j=await r.json();if(typeof j.error==="string"&&/^(Broker session rejected|Broker session missing|Broker data HTTP \d{3}|Session unavailable|Instrument is not Nasdaq cash CFD|Unexpected instrument type|No valid closed CFD bars|Gateway not configured|Unauthorized|Not found)$/.test(j.error))detail=j.error}catch{}throw Error("Gateway HTTP "+r.status+(detail?" · "+detail:""));}const data=validate(await r.json());if(rev===generation){snapshot=data;error=""}}catch(e){if(rev===generation){error=e.message;snapshot=null}}finally{busy=false;render();window.dispatchEvent(new Event("zafa-cfd-update"))}
}
function render(){const el=$("cfd-feed-status");if(!el)return;const age=snapshot?(Date.now()-snapshot.bars.at(-1)[0]-300000)/60000:Infinity;el.textContent=error?"CFD API: "+error:!snapshot?"TradingView afișează cotația; conectează gateway-ul privat pentru calcule":(age<=7?"CFD M5 recent":"CFD M5 vechi")+" · ultima bară "+Math.round(age)+" min · "+snapshot.marketStatus}
$("cfd-gateway-url").value=url;$("cfd-gateway-token").value=token;
$("cfd-connect").addEventListener("click",()=>{generation++;snapshot=null;url=$("cfd-gateway-url").value.trim();token=$("cfd-gateway-token").value.trim();sessionStorage.setItem("zafa-cfd-url",url);sessionStorage.setItem("zafa-cfd-token",token);refresh()});
$("cfd-disconnect").addEventListener("click",()=>{generation++;url=token="";snapshot=null;error="";sessionStorage.removeItem("zafa-cfd-url");sessionStorage.removeItem("zafa-cfd-token");$("cfd-gateway-url").value=$("cfd-gateway-token").value="";render();window.dispatchEvent(new Event("zafa-cfd-update"))});
window.ZafaCFD={get,refresh,session,momentum,validate,status:()=>({configured:!!(url&&token),connected:!!snapshot,busy,error})};render();refresh();setInterval(()=>{if(!document.hidden)refresh()},15000);
})();
