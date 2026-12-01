// Capital.com DEMO, read-only. Source mirror of the tested Cloudflare 2.1 Worker.
// Deploy only for personal use. Never put credentials or access token in this file.
const BASE="https://demo-api-capital.backend-capital.com/api/v1",ORIGIN="https://zafa77.github.io";
let cache=null;
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"Authorization","Access-Control-Allow-Methods":"GET, OPTIONS","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
class BrokerError extends Error{constructor(stage,diagnostic,status=null){super(diagnostic);this.stage=stage;this.diagnostic=diagnostic;this.httpStatus=status}}
async function brokerRequest(stage,path,options={}){
 let response;
 try{response=await fetch(BASE+path,{...options,redirect:"manual"})}catch{throw new BrokerError(stage,"Network request failed")}
 if(response.status>=300&&response.status<400)throw new BrokerError(stage,"Unexpected redirect",response.status);
 if(!response.ok)throw new BrokerError(stage,"Broker rejected request",response.status);
 return response;
}
async function getData(path,auth,stage){
 const response=await brokerRequest(stage,path,{method:"GET",headers:auth});
 try{return await response.json()}catch{throw new BrokerError(stage,"Invalid JSON response")}
}
async function snapshot(env){
 const login=await brokerRequest("01 - Capital.com authentication","/session",{method:"POST",headers:{"X-CAP-API-KEY":env.CAP_API_KEY.trim(),"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({identifier:env.CAP_IDENTIFIER.trim(),password:env.CAP_API_PASSWORD,encryptedPassword:false})});
 const auth={"CST":login.headers.get("CST"),"X-SECURITY-TOKEN":login.headers.get("X-SECURITY-TOKEN"),"Accept":"application/json"};
 if(!auth.CST||!auth["X-SECURITY-TOKEN"])throw new BrokerError("02 - Session validation","Missing session tokens");
 try{
  let matches=[];
  for(const term of ["US100","Nasdaq","US Tech 100"]){
   const result=await getData("/markets?searchTerm="+encodeURIComponent(term),auth,"03 - Nasdaq market search");
   matches=(result.markets||[]).filter(m=>m.instrumentType==="INDICES"&&/^[A-Za-z0-9._-]{1,60}$/.test(m.epic||"")&&["-",null,undefined,""].includes(m.expiry)&&!/weekend|future|forward|mini|micro|daily|weekly/i.test(m.instrumentName||"")&&(/^(US100|NAS100)$/i.test(m.epic)||/nasdaq.?100|us\s*(tech\s*)?100/i.test(m.instrumentName||"")));
   if(matches.length)break;
  }
  const unique=[...new Map(matches.map(m=>[m.epic,m])).values()],market=unique.find(m=>/^(US100|NAS100)$/i.test(m.epic))||(unique.length===1?unique[0]:null);
  if(!market)throw new BrokerError("03 - Nasdaq market search","Nasdaq cash market not identified");
  const epic=encodeURIComponent(market.epic),details=await getData("/markets/"+epic,auth,"04 - Market details");
  if(details.instrument?.type!=="INDICES"||!["-",null,undefined,""].includes(details.instrument?.expiry))throw new BrokerError("04 - Market details","Unexpected instrument type");
  const history=await getData("/prices/"+epic+"?resolution=MINUTE_5&max=600",auth,"05 - M5 historical data"),now=Date.now(),bars=new Map();
  const mid=p=>p&&Number.isFinite(p.bid)&&Number.isFinite(p.ask)&&p.bid>0&&p.ask>=p.bid?(p.bid+p.ask)/2:NaN;
  for(const x of history.prices||[]){
   let raw=String(x.snapshotTimeUTC||"").replaceAll("/","-").replace(" ","T");if(!/(Z|[+-]\d{2}:\d{2})$/i.test(raw))raw+="Z";
   const t=Date.parse(raw),o=mid(x.openPrice),h=mid(x.highPrice),l=mid(x.lowPrice),c=mid(x.closePrice);
   if(Number.isFinite(t)&&t%300000===0&&t+300000<=now&&[o,h,l,c].every(v=>Number.isFinite(v)&&v>0)&&h>=Math.max(o,c)&&l<=Math.min(o,c))bars.set(t,[t,o,h,l,c]);
  }
  const sorted=[...bars.values()].sort((a,b)=>a[0]-b[0]);if(sorted.length<2)throw new BrokerError("06 - Candle validation","Insufficient valid M5 candles");
  return {status:"Connected",instrument:"CAPITALCOM:NAS100",source:"Capital.com DEMO API",epic:market.epic,candleCount:sorted.length,bars:sorted,receivedAt:new Date(now).toISOString(),marketStatus:details.snapshot?.marketStatus||"UNKNOWN"};
 }finally{try{await fetch(BASE+"/session",{method:"DELETE",headers:auth,redirect:"manual"})}catch{}}
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method==="GET"&&path==="/")return json({status:"Gateway online",version:"2.1",mode:"DEMO",diagnostics:true});
 if(req.method!=="GET"||path!=="/snapshot")return json({error:"Not found"},404);
 if(["ACCESS_TOKEN","CAP_API_KEY","CAP_IDENTIFIER","CAP_API_PASSWORD"].some(k=>!env[k]))return json({error:"Gateway not configured"},503);
 if(req.headers.get("Authorization")!=="Bearer "+env.ACCESS_TOKEN)return json({error:"Unauthorized"},401);
 try{
  if(cache&&Date.now()-cache.at<60000)return json(cache.data);
  const data=await snapshot(env);cache={at:Date.now(),data};return json(data);
 }catch(e){cache=null;if(e instanceof BrokerError)return json({error:"Broker unavailable",stage:e.stage,diagnostic:e.diagnostic,brokerHttpStatus:e.httpStatus},502);
  return json({error:"Worker runtime error",type:["TypeError","RangeError","SyntaxError"].includes(e.name)?e.name:"Error",location:String(e.stack||"").match(/worker\.js:\d+:\d+/)?.[0]||"unknown"},502)}
}};
