// Private, read-only Capital.com DEMO market-data gateway. Deploy only for personal use.
const origin="https://zafa77.github.io", base="https://demo-api-capital.backend-capital.com/api/v1";
let session=null, loginPending=null, pending=null, cache=null;
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"Authorization","Access-Control-Allow-Methods":"GET, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
async function login(env){
 if(session&&Date.now()-session.at<7*60000)return session;
 if(loginPending)return loginPending;
 loginPending=startSession(env).finally(()=>{loginPending=null});return loginPending;
}
async function startSession(env){
 const r=await fetch(base+"/session",{method:"POST",headers:{"X-CAP-API-KEY":env.CAP_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({identifier:env.CAP_IDENTIFIER,password:env.CAP_API_PASSWORD,encryptedPassword:false})});
 if(!r.ok)throw Error("Broker session rejected");
 const cst=r.headers.get("CST"),token=r.headers.get("X-SECURITY-TOKEN");
 if(!cst||!token)throw Error("Broker session missing");
 return session={at:Date.now(),headers:{"CST":cst,"X-SECURITY-TOKEN":token}};
}
async function request(env,path){
 for(let i=0;i<2;i++){
  const s=await login(env),r=await fetch(base+path,{headers:s.headers});
  if(r.status===401&&i===0){session=null;continue}
  if(!r.ok)throw Error("Broker data HTTP "+r.status);
  return r.json();
 }
 throw Error("Session unavailable");
}
const mid=p=>p&&Number.isFinite(p.bid)&&Number.isFinite(p.ask)?(p.bid+p.ask)/2:NaN;
async function snapshot(env){
 const epic=encodeURIComponent(env.CAP_EPIC||"NAS100");
 await login(env);
 const [data,market]=await Promise.all([request(env,"/prices/"+epic+"?resolution=MINUTE_5&max=600"),request(env,"/markets/"+epic)]);
 const instrument=market.instrument||{}, quote=market.snapshot||{};
 if(!/NASDAQ|US\s*100|US\s*TECH\s*100/i.test(instrument.name||""))throw Error("Instrument is not Nasdaq cash CFD");
 if(instrument.type&&instrument.type!=="INDICES")throw Error("Unexpected instrument type");
 const now=Date.now(),bars=[];
 for(const x of data.prices||[]){
  const raw=x.snapshotTimeUTC;
  const t=Date.parse(String(raw||"").replaceAll("/","-").replace(" ","T").replace(/(?<!Z)$/,"Z"));
  const v=[mid(x.openPrice),mid(x.highPrice),mid(x.lowPrice),mid(x.closePrice)];
  if(Number.isFinite(t)&&t+300000<=now&&v.every(y=>Number.isFinite(y)&&y>0)&&v[1]>=Math.max(v[0],v[3])&&v[2]<=Math.min(v[0],v[3]))bars.push([t,...v]);
 }
 bars.sort((a,b)=>a[0]-b[0]);const unique=bars.filter((x,i)=>!i||x[0]!==bars[i-1][0]);
 if(!unique.length)throw Error("No valid closed CFD bars");
 return {instrument:"CAPITALCOM:NAS100",source:"Capital.com demo API",epic:env.CAP_EPIC||"NAS100",bars:unique,receivedAt:new Date(now).toISOString(),marketStatus:quote.marketStatus||"UNKNOWN",bid:quote.bid??null,ask:quote.offer??null};
}
export default {async fetch(req,env){
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="GET"||new URL(req.url).pathname!=="/snapshot")return json({error:"Not found"},404);
 if(!env.ACCESS_TOKEN||!env.CAP_API_KEY||!env.CAP_IDENTIFIER||!env.CAP_API_PASSWORD)return json({error:"Gateway not configured"},503);
 if(req.headers.get("Authorization")!=="Bearer "+env.ACCESS_TOKEN)return json({error:"Unauthorized"},401);
 try{
  if(cache&&Date.now()-cache.at<12000)return json(cache.data);
  if(!pending)pending=snapshot(env).finally(()=>{pending=null});
  const data=await pending;cache={at:Date.now(),data};return json(data);
 }catch(e){return json({error:String(e.message||"Data unavailable")},502)}
}};
