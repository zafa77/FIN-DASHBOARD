/* ZAFA World Observatory — NASA imagery, geographical projection, dated market and transport observations.
   No simulated positions, no invented returns, no external executable dependencies. */
(()=>{
'use strict';
const root=document.getElementById('zafa-intelligence');if(!root)return;
// Public site: these two sections moved into Earth 3D (earth.html). Keep the legacy stage hidden and build nothing.
if(!document.querySelector('meta[name="zafa-private-mode"]')){root.classList.add('wo-enabled');return}
const $=id=>document.getElementById(id),E=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n},S=(tag,attrs,p)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));p?.append(n);return n};
const fnum=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ro-RO',{maximumFractionDigits:d}):'—',pct=v=>Number.isFinite(v)?(v>0?'+':'')+fnum(v)+'%':'—',stamp=v=>typeof v==='string'?v.replace('T',' ').slice(0,16):'—',fresh=(t,h)=>{const a=(Date.now()-Date.parse(t))/3600000;return Number.isFinite(a)&&a>=0&&a<=h},clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),rad=Math.PI/180;
const link=(text,href)=>{const a=E('a','np-link',text);a.href=href;return a},button=(t,fn)=>{const b=E('button','np-button',t);b.type='button';b.addEventListener('click',fn);return b};
const get=async p=>{try{const r=await fetch(p,{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(18000):undefined});return r.ok?await r.json():null}catch{return null}};
function shell(id,title,sub){const p=E('section','np-panel wo-panel');p.id=id;const h=E('header','np-head'),l=E('div');l.append(E('div','np-kicker','ZAFA / WORLD OBSERVATORY'),E('h2','',title),E('p','',sub));h.append(l,link('Market Core ↗','#overview'));p.append(h);return p}
const world=shell('np-world','World markets','Glob politic 3D · țări selectabile · indici disponibili, 1D / 1M / 1Y.');
const map=shell('np-earth-map','Earth intelligence','Hartă satelitară HD · navigare continuă · observații geografice reale și imagini NASA datate.');
const anchor=root.querySelector('.zgi-head');if(anchor)anchor.after(world,map);else root.prepend(world,map);
root.classList.add('wo-enabled');
const overview=$('np-market-core');if(overview){const a=link('World markets / Earth observatory ↗','#np-world');a.classList.add('wo-world-entry');overview.querySelector('.np-hero-head')?.append(a)}
const globeTools=E('div','np-controls wo-controls'),globelayout=E('div','wo-globe-layout'),globeStage=E('div','wo-globe-stage'),side=E('aside','wo-side'),canvas=E('canvas','wo-globe');
canvas.width=560;canvas.height=560;canvas.tabIndex=0;canvas.setAttribute('aria-label','Glob interactiv. Trage pentru rotire sau folosește săgețile. Selectează o piață din lista laterală.');globeStage.append(canvas);const labelLayer=E('canvas','wo-globe-labels');labelLayer.setAttribute('aria-hidden','true');globeStage.append(labelLayer);globelayout.append(globeStage,side);world.append(globeTools,globelayout);
let worldData=null,markets=[],active=null,period='1D',lon0=15*rad,tilt=18*rad,auto=true,hover=false,drag=null,texture=null,baseTexture=null,features=[],texStatus='Se încarcă limitele administrative',lastDraw=0,globeHits=[],ctx=null;
try{ctx=canvas.getContext('2d',{alpha:true})}catch{}
const toggle=button('Pauză rotație',()=>{auto=!auto;toggle.textContent=auto?'Pauză rotație':'Rotește';drawGlobe()});
for(const p of ['1D','1M','1Y']){const b=button(p,()=>{period=p;renderWorld()});b.dataset.period=p;globeTools.append(b)}
globeTools.append(toggle,button('Reset orientare',()=>{lon0=15*rad;tilt=18*rad;setZoom(1);prepareSphere();drawGlobe()}));
const globeStatus=E('p','wo-meta','Se verifică datele și textura.');world.append(globeStatus);
const gDetail=E('div','wo-market-detail'),gList=E('div','wo-market-list');side.append(gDetail,gList);
const countrySelect=E('select','wo-country-select');countrySelect.setAttribute('aria-label','Alege o țară sau teritoriu');globeTools.append(countrySelect);
const countrySearch=E('input','wo-country-search');countrySearch.type='search';countrySearch.placeholder='Caută țară (ex. România)';countrySearch.setAttribute('aria-label','Caută țară');globeTools.append(countrySearch);
const names=new Intl.DisplayNames(['ro'],{type:'region',fallback:'none'});let countries=[],political=false,globeMode='relief';
const romania={iso:'ROU',country:'România',name:'BET · Bursa de Valori București',lon:25,lat:46,noQuote:true};
function geoCode(f){const p=f.properties||{};return [p.ISO_A3,p.ISO_A3_EH,p.ADM0_A3,p.SOV_A3].find(x=>typeof x==='string'&&/^[A-Z]{3}$/.test(x))||''}
function geoMarket(f){const iso=geoCode(f),m=markets.find(m=>m.iso===iso);if(m)return m;if(iso==='ROU')return romania;const p=f.properties||{},two=[p.ISO_A2,p.ISO_A2_EH].find(x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x));let lon=Number(p.LABEL_X),lat=Number(p.LABEL_Y);if(!Number.isFinite(lon)||!Number.isFinite(lat)){const ring=polygons(f.geometry).map(p=>p[0]||[]).sort((a,b)=>b.length-a.length)[0]||[];lon=ring.reduce((s,v)=>s+v[0],0)/(ring.length||1);lat=ring.reduce((s,v)=>s+v[1],0)/(ring.length||1)}return {iso,country:(two?names.of(two):null)||p.ADMIN||p.NAME_LONG||p.NAME||iso,name:'Indice neintegrat',lon,lat,noQuote:true}}
function fillCountries(){const by=new Map([['ROU',romania]]);for(const f of features){const m=geoMarket(f);if(m.iso&&!by.has(m.iso))by.set(m.iso,m)}for(const m of markets)by.set(m.iso,m);countries=[...by.values()].sort((a,b)=>a.country.localeCompare(b.country,'ro'));filterCountries()}
function normalized(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function filterCountries(){const q=normalized(countrySearch.value);countrySelect.replaceChildren(E('option','','Alege țara'));countrySelect.options[0].value='';for(const m of countries){if(q&&!normalized(m.country+' '+m.iso+' '+m.name).includes(q))continue;const o=E('option','',m.country+' · '+m.iso);o.value=m.iso;countrySelect.append(o)}if(active&&Array.from(countrySelect.options).some(o=>o.value===active.iso))countrySelect.value=active.iso}
countrySelect.addEventListener('change',()=>{const m=countries.find(c=>c.iso===countrySelect.value);if(m)selectMarket(m,true)});countrySearch.addEventListener('input',filterCountries);countrySearch.addEventListener('keydown',e=>{if(e.key==='Enter'){const m=countries.find(c=>c.iso===countrySelect.options[1]?.value);if(m)selectMarket(m,true)}});
globeTools.append(button('Relief',()=>{political=false;globeMode='relief';loadTexture()}),button('Satelit',()=>{political=false;globeMode='satellite';loadTexture()}),button('Hartă politică',()=>{political=true;fallbackTexture()}));
const R=240,C=280,W=560,H=560,TW=4096,TH=2048;
let zoom=1,dirtyTilt=false,frameDirty=true,lastTick=0,paintedPeriod='',paintedData=null;
const setZoom=v=>{zoom=clamp(v,1,5);canvas.style.transform='scale('+zoom+')';if(gpu)gpu.canvas.style.transform='translate(-50%,-50%) scale('+zoom+')';zoomLabel.textContent=Math.round(zoom*100)+'%';frameDirty=true;if(ctx)drawGlobe()};const zoomLabel=E('span','wo-zoom-label','100%');globeTools.append(button('− Zoom',()=>setZoom(zoom/1.2)),button('+ Zoom',()=>setZoom(zoom*1.2)),zoomLabel);canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0015))},{passive:false});
const scratch=document.createElement('canvas');scratch.width=TW;scratch.height=TH;
const rawPixels=[],latRows=[],lons=[],shades=[];let reusableFrame=null;
let gpu=null;
function setupGPU(){
 try{
  const c=E('canvas','wo-globe-gpu');c.width=c.height=1536;c.setAttribute('aria-hidden','true');
  const g=c.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});
  if(!g||typeof g.createShader!=='function')return null;
  const compile=(kind,src)=>{const sh=g.createShader(kind);g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error('Shader unavailable');return sh};
  const vertex='attribute vec2 a; void main(){gl_Position=vec4(a,0.0,1.0);}';
  const fragment=[
    'precision highp float; uniform sampler2D earth; uniform float lon; uniform float tilt; uniform float size;',
    'const float PI=3.141592653589793;',
    'void main(){ vec2 p=(gl_FragCoord.xy/size-0.5)*2.333333333;',
    'float rr=dot(p,p); float r=sqrt(rr);',
    'if(rr>1.0){float a=exp(-max(0.0,r-1.0)*22.0)*0.55; gl_FragColor=vec4(0.78,0.84,0.96,a);return;}',
    'float z=sqrt(max(0.0,1.0-rr));float st=sin(tilt),ct=cos(tilt);',
    'float lat=asin(clamp(p.y*ct+z*st,-1.0,1.0));float dl=atan(p.x,z*ct-p.y*st);',
    'vec2 uv=vec2(fract(0.5+(lon+dl)/(2.0*PI)),clamp(0.5-lat/PI,0.0,1.0));',
    'vec3 tex=texture2D(earth,uv).rgb;',
    'float light=0.16+0.98*clamp(0.55*z-0.42*p.x+0.36*p.y,0.0,1.0);',
    'vec3 col=tex*light*vec3(1.0,1.0,1.03)+vec3(0.0,0.0,0.012);',
    'float rim=pow(1.0-z,3.2); col+=rim*vec3(0.52,0.6,0.74);',
    'float latLine=1.0-smoothstep(0.012,0.05,abs(sin(lat*12.0)));',
    'float lonLine=1.0-smoothstep(0.012,0.05,abs(sin((lon+dl)*12.0)));',
    'col+=max(latLine,lonLine)*0.0*vec3(0.2,0.8,1.0);',
    'gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);}'
  ].join('\n');
  const program=g.createProgram();g.attachShader(program,compile(g.VERTEX_SHADER,vertex));g.attachShader(program,compile(g.FRAGMENT_SHADER,fragment));g.linkProgram(program);
  if(!g.getProgramParameter(program,g.LINK_STATUS))return null;
  g.useProgram(program);const buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
  const a=g.getAttribLocation(program,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
  const tex=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.uniform1i(g.getUniformLocation(program,'earth'),0);g.uniform1f(g.getUniformLocation(program,'size'),c.width);g.viewport(0,0,c.width,c.height);
  const lonUniform=g.getUniformLocation(program,'lon'),tiltUniform=g.getUniformLocation(program,'tilt');
  let uploaded=null;
  globeStage.prepend(c);c.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=null;c.remove();prepareSphere();frameDirty=true;drawGlobe()},{once:true});
  return {canvas:c,render(){if(!texture){c.style.visibility='hidden';return false}if(uploaded!==texture){g.bindTexture(g.TEXTURE_2D,tex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,TW,TH,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(texture.buffer,texture.byteOffset,texture.byteLength));uploaded=texture}g.uniform1f(lonUniform,lon0);g.uniform1f(tiltUniform,tilt);g.drawArrays(g.TRIANGLE_STRIP,0,4);c.style.visibility='visible';return true}}
 }catch{return null}
}
gpu=setupGPU();

function prepareSphere(){
 if(gpu)return;
 rawPixels.length=latRows.length=lons.length=shades.length=0;reusableFrame=null;
 const st=Math.sin(tilt),ct=Math.cos(tilt);
 for(let y=40;y<520;y++)for(let x=40;x<520;x++){
  const u=(x-C)/R,v=(C-y)/R,r=u*u+v*v;if(r>1)continue;const z=Math.sqrt(1-r),lat=Math.asin(clamp(v*ct+z*st,-1,1)),dl=Math.atan2(u,z*ct-v*st);
  rawPixels.push((y*W+x)*4);latRows.push(clamp(Math.floor((.5-lat/Math.PI)*TH),0,TH-1)*TW);lons.push(dl/(2*Math.PI)*TW);shades.push(.36+.64*clamp(.65*z-.25*u+.3*v,0,1))
 }
}
prepareSphere();
const wms=(layer,bounds,w,h,date)=>'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?'+new URLSearchParams({SERVICE:'WMS',VERSION:'1.1.1',REQUEST:'GetMap',LAYERS:layer,STYLES:'',SRS:'EPSG:4326',BBOX:bounds.join(','),WIDTH:String(w),HEIGHT:String(h),FORMAT:'image/jpeg',...(date?{TIME:date}:{})}).toString();
function loadTexture(){if(!ctx)return;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{if(political)return;try{const c=scratch.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,TW,TH);baseTexture=c.getImageData(0,0,TW,TH);if(globeMode==='relief'){const d=baseTexture.data;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],l=.3*r+.59*g+.11*b,ocean=b>r+12&&b>=g;const v=ocean?l*.22:Math.min(255,l*1.05+12);d[i]=v;d[i+1]=v;d[i+2]=Math.min(255,v*(ocean?1.25:1.02))}}texture=baseTexture.data;texStatus=globeMode==='relief'?'NASA Blue Marble relief · tonuri de gri':'NASA Blue Marble · compozit istoric';paintedData=null;renderWorld()}catch{texStatus='Textură indisponibilă · hartă vectorială';fallbackTexture()}};img.onerror=()=>{if(!political){political=true;fallbackTexture()}};img.src=wms(globeMode==='relief'?'BlueMarble_ShadedRelief_Bathymetry':'BlueMarble_NextGeneration',[-180,-90,180,90],TW,TH)}
function polygons(g){return g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:[]}
function fallbackTexture(){if(!ctx||!features.length)return;try{const c=scratch.getContext('2d',{willReadFrequently:true});c.fillStyle='#102b45';c.fillRect(0,0,TW,TH);c.strokeStyle='#b8d7e8';c.lineWidth=2.2;for(const f of features){const hash=[...geoCode(f)].reduce((a,b)=>a*31+b.charCodeAt(0),0);c.fillStyle=['#365569','#456775','#2e4d60','#516b76','#3d5f73'][Math.abs(hash)%5];for(const poly of polygons(f.geometry)){c.beginPath();for(const ring of poly){ring.forEach(([lon,lat],i)=>{const x=(lon+180)/360*TW,y=(90-lat)/180*TH;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath()}c.fill('evenodd');c.stroke()}}baseTexture=c.getImageData(0,0,TW,TH);texture=baseTexture.data;texStatus='Natural Earth · limite administrative';paintedData=null;renderWorld()}catch{}}
function project(lon,lat){const dl=lon*rad-lon0,p=lat*rad,st=Math.sin(tilt),ct=Math.cos(tilt),u=Math.cos(p)*Math.sin(dl),v=ct*Math.sin(p)-st*Math.cos(p)*Math.cos(dl),z=st*Math.sin(p)+ct*Math.cos(p)*Math.cos(dl);return [C+R*u,C-R*v,z]}
function inverse(x,y){const u=(x-C)/R,v=(C-y)/R,r=u*u+v*v;if(r>1)return null;const z=Math.sqrt(1-r),lat=Math.asin(clamp(v*Math.cos(tilt)+z*Math.sin(tilt),-1,1)),lon=lon0+Math.atan2(u,z*Math.cos(tilt)-v*Math.sin(tilt));return [((lon/rad+540)%360+360)%360-180,lat/rad]}
function inRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function isoOf(f){return geoCode(f)}
function countryAt(x,y){const p=inverse(x,y);if(!p)return null;for(const f of features){const code=isoOf(f);if(!code)continue;if(polygons(f.geometry).some(poly=>poly.length&&inRing(p[0],p[1],poly[0])&&!poly.slice(1).some(r=>inRing(p[0],p[1],r))))return geoMarket(f)}return null}
function tintCountries(){if(!ctx||!baseTexture)return;try{const c=scratch.getContext('2d',{willReadFrequently:true});c.putImageData(baseTexture,0,0);const vals=markets.filter(m=>state(m)!=='missing').map(m=>Math.abs(m[period])),maxAbs=Math.max(.5,...vals);for(const f of features){const m=markets.find(m=>m.iso===isoOf(f));if(!m||state(m)==='missing')continue;const k=Math.min(1,.5+.5*Math.abs(m[period])/maxAbs),pos=state(m)==='positive',neg=state(m)==='negative',base=pos?[40,222,140]:neg?[236,58,74]:[150,170,190],col=base.map(v=>Math.round(255-(255-v)*(.55+.45*k)));c.globalCompositeOperation='multiply';c.fillStyle='rgb('+col.join(',')+')';c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1.6;for(const poly of polygons(f.geometry)){c.beginPath();for(const ring of poly){ring.forEach(([lon,lat],i)=>{const x=(lon+180)/360*TW,y=(90-lat)/180*TH;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath()}c.fill('evenodd');c.globalCompositeOperation='source-over';c.fillStyle='rgba('+base.join(',')+','+(.22+.3*k).toFixed(3)+')';c.fill('evenodd');c.stroke();c.globalCompositeOperation='multiply'}}c.globalCompositeOperation='source-over';texture=c.getImageData(0,0,TW,TH).data}catch{texture=baseTexture.data}}
function state(m){return !fresh(m?.asOf,168)||worldData?.errors?.[m.iso]||!Number.isFinite(m[period])?'missing':m[period]>0?'positive':m[period]<0?'negative':'neutral'}
const color={positive:'#71e1ad',negative:'#ff8997',neutral:'#a9c8e4',missing:'#b0a18a'};
function drawGlobe(){if(!ctx)return;ctx.clearRect(0,0,W,H);let gpuDrawn=false;try{gpuDrawn=!!gpu?.render()}catch{gpu?.canvas.remove();gpu=null;prepareSphere()}if(!gpuDrawn){const glow=ctx.createRadialGradient(C,C,R*.95,C,C,R+22);glow.addColorStop(0,'rgba(61,131,173,.22)');glow.addColorStop(.4,'rgba(89,167,213,.25)');glow.addColorStop(1,'rgba(30,75,105,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 if(texture){const frame=reusableFrame||(reusableFrame=ctx.createImageData?ctx.createImageData(W,H):ctx.getImageData(0,0,W,H)),d=frame.data,shift=lon0/(2*Math.PI)*TW+TW/2;for(let i=0;i<rawPixels.length;i++){const j=rawPixels[i],x=((Math.floor(lons[i]+shift)%TW)+TW)%TW,k=(latRows[i]+x)*4,sh=shades[i];d[j]=texture[k]*sh*.72;d[j+1]=Math.min(255,texture[k+1]*sh*.96+9);d[j+2]=Math.min(255,texture[k+2]*sh*1.18+18);d[j+3]=255}ctx.putImageData(frame,0,0)}
 else{ctx.beginPath();ctx.arc(C,C,R,0,Math.PI*2);ctx.fillStyle='#152a3a';ctx.fill();ctx.strokeStyle='#46687f';for(let i=-60;i<=60;i+=30){ctx.beginPath();let drawing=false;for(let j=-180;j<=180;j+=4){const p=project(j,i);if(p[2]>0){drawing?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);drawing=true}else drawing=false}ctx.stroke()}}
 }
 ctx.beginPath();ctx.arc(C,C,R,0,Math.PI*2);ctx.strokeStyle='#7ea9c2';ctx.lineWidth=1;ctx.stroke();
// Country markers are market locations, not precise boundaries or causal connections.
 // Country markers are drawn on an unscaled overlay so size and sharpness stay constant at any zoom.
 globeHits=[];drawMarkers();
}
function drawMarkers(){
 const lc=labelLayer.getContext?.('2d');if(!lc)return;const sw=globeStage.clientWidth,sh=globeStage.clientHeight,cw=canvas.offsetWidth||W;if(!sw||!sh)return;
 const dpr=Math.min(window.devicePixelRatio||1,2);if(labelLayer.width!==Math.round(sw*dpr)||labelLayer.height!==Math.round(sh*dpr)){labelLayer.width=Math.round(sw*dpr);labelLayer.height=Math.round(sh*dpr)}
 lc.setTransform(dpr,0,0,dpr,0,0);lc.clearRect(0,0,sw,sh);const k=cw/W,ox=canvas.offsetLeft,oy=canvas.offsetTop,toScreen=(x,y)=>[ox+(C+(x-C)*zoom)*k,oy+(C+(y-C)*zoom)*k];
 const labelPositions=[];
 for(const m of [...markets.filter(m=>m.iso!==active?.iso),...(active?[active]:[])]){const [x,y,z]=project(m.lon,m.lat);if(z<.055)continue;globeHits.push({m,x,y});const [X,Y]=toScreen(x,y);if(X<-20||Y<-20||X>sw+20||Y>sh+20)continue;const c=color[state(m)],on=m.iso===active?.iso;
  lc.beginPath();lc.arc(X,Y,on?7:4.5,0,Math.PI*2);lc.fillStyle=c;lc.globalAlpha=.92;lc.fill();lc.globalAlpha=1;lc.lineWidth=1.2;lc.strokeStyle='#08111a';lc.stroke();
  if(on){lc.beginPath();lc.arc(X,Y,12,0,Math.PI*2);lc.strokeStyle=c;lc.lineWidth=1.5;lc.stroke()}
  if(!on&&labelPositions.some(([a,b])=>Math.abs(a-X)<30&&Math.abs(b-Y)<14))continue;labelPositions.push([X,Y]);
  lc.font=(on?'700 12px':'600 10.5px')+' system-ui';lc.textAlign='left';lc.strokeStyle='#08111a';lc.lineWidth=3;lc.strokeText(m.iso,X+9,Y-7);lc.fillStyle=on?'#ffe2ad':'#e3eef7';lc.fillText(m.iso,X+9,Y-7)}
}
window.addEventListener('resize',()=>{if(ctx&&!root.hidden)drawGlobe()});
function selectMarket(m,focus=false){if(!m)return;active=m;if(focus){auto=false;toggle.textContent='Rotește';lon0=m.lon*rad;tilt=clamp(m.lat,-70,70)*rad;setZoom(Math.max(zoom,m.iso==='ROU'?3:1.6));prepareSphere()}filterCountries();renderWorld()}
function renderWorld(){if(paintedPeriod!==period||paintedData!==worldData){tintCountries();paintedPeriod=period;paintedData=worldData;}globeTools.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.period===period)));gDetail.replaceChildren();if(active?.noQuote){gDetail.append(E('div','np-kicker',active.country+' / '+active.iso),E('h3','',active.name),E('p','wo-meta','Nu există încă o cotație automată validată pentru această piață.'));if(active.iso==='ROU')gDetail.append(link('BET · Bursa de Valori București ↗','https://www.bvb.ro/FinancialInstruments/Indices/Overview'))}else if(active){gDetail.append(E('div','np-kicker',active.country+' / '+active.iso),E('h3','',active.name),E('strong','wo-close',fnum(active.close)),E('small','wo-meta','Ultima închidere: '+stamp(active.asOf)+(state(active)==='missing'?' · neconfirmată':'')));const grid=E('div','wo-return-grid');for(const p of ['1D','1M','1Y']){const e=E('div','wo-return');e.dataset.state=!fresh(active.asOf,168)||worldData?.errors?.[active.iso]?'missing':Number.isFinite(active[p])?(active[p]>=0?'positive':'negative'):'missing';e.append(E('small','',p),E('b','',pct(active[p])),E('small','',active.bases?.[p]||'—'));grid.append(e)}gDetail.append(grid);const hist=(active.history||[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[1]));if(hist.length>=2){const g=S('svg',{viewBox:'0 0 280 60','aria-label':'Ultimele închideri'},gDetail),lo=Math.min(...hist.map(p=>p[1])),hi=Math.max(...hist.map(p=>p[1]));S('polyline',{points:hist.map((p,i)=>(5+270*i/(hist.length-1))+','+(55-50*(p[1]-lo)/(hi-lo||1))).join(' '),fill:'none',stroke:'#9dd3ed','stroke-width':1.7},g)}}else gDetail.append(E('h3','','Date în așteptare'),E('p','wo-meta','Nu folosim valori demonstrative.'));
 gList.replaceChildren();for(const m of [...markets].sort((a,b)=>(b[period]??-Infinity)-(a[period]??-Infinity))){const b=button('',()=>selectMarket(m,true));b.className='wo-market-row';b.dataset.state=state(m);b.setAttribute('aria-pressed',String(m.iso===active?.iso));b.append(E('span','',m.country),E('b','',pct(m[period])));gList.append(b)}
 globeStatus.textContent=texStatus+' · '+countries.length+' țări / teritorii · '+(gpu?'WebGL GPU':'Canvas 2D fallback')+' · '+markets.length+'/'+(worldData?.expected||'—')+' piețe · '+stamp(worldData?.checkedAt)+' UTC · Yahoo Finance, research EOD, nu real-time. 1M/1Y = 30/365 zile calendaristice.';drawGlobe()
}
function pos(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*W/(r.width||W),(e.clientY-r.top)*H/(r.height||H)]}
canvas.addEventListener('pointerenter',()=>hover=true);canvas.addEventListener('pointerleave',()=>{hover=false;drag=null});canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,lon:lon0,tilt};canvas.setPointerCapture?.(e.pointerId)});canvas.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6){const [x,y]=pos(e),hit=countryAt(x,y)||globeHits.filter(p=>Math.hypot(p.x-x,p.y-y)<10).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]?.m;if(hit){auto=false;toggle.textContent='Rotește';selectMarket(hit)}}drag=null});canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('pointermove',e=>{if(drag){lon0=drag.lon-(e.clientX-drag.x)*.007/zoom;const next=clamp(drag.tilt+(e.clientY-drag.y)*.005/zoom,-1.05,1.05);if(next!==tilt){tilt=next;dirtyTilt=true}frameDirty=true;return}const [x,y]=pos(e);canvas.style.cursor=inverse(x,y)?'pointer':'grab'});
canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')lon0-=.1;if(e.key==='ArrowRight')lon0+=.1;if(e.key==='ArrowUp')tilt=clamp(tilt+.08,-1.05,1.05);if(e.key==='ArrowDown')tilt=clamp(tilt-.08,-1.05,1.05);prepareSphere();drawGlobe()});
if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){auto=false;toggle.textContent='Rotește'}
function animate(t){const dt=Math.min(50,lastTick?t-lastTick:16);lastTick=t;const visible=!root.hidden&&!document.hidden&&world.getBoundingClientRect().bottom>=0&&world.getBoundingClientRect().top<=window.innerHeight;if(visible&&(frameDirty||(auto&&!hover))&&t-lastDraw>=16){if(auto&&!hover)lon0=(lon0+dt*.00012)%(2*Math.PI);if(dirtyTilt){prepareSphere();dirtyTilt=false}drawGlobe();frameDirty=false;lastDraw=t}window.requestAnimationFrame(animate)}
if(ctx&&typeof requestAnimationFrame==='function')requestAnimationFrame(animate);
fillCountries();get('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_50m_admin_0_countries.geojson').then(async j=>{if(!Array.isArray(j?.features)||!j.features.length)j=await get('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_admin_0_countries.geojson');features=Array.isArray(j?.features)?j.features:[];fillCountries();paintedData=null;if(features.length&&political)fallbackTexture();else if(features.length&&!baseTexture){if(document.readyState==='complete')loadTexture();else window.addEventListener('load',()=>setTimeout(loadTexture,0),{once:true})}else if(baseTexture)renderWorld();else{texStatus='Limite administrative indisponibile';renderWorld()}});
// Earth Intelligence — Leaflet 1.9.4, locally hosted; independent observations.
const tools=E('div','np-controls wo-controls'),mapLayout=E('div','wo-map-layout wo-earth-layout'),mapStage=E('div','wo-map-stage wo-leaflet');mapStage.setAttribute('aria-label','Hartă satelitară interactivă');
const mapSide=E('aside','wo-side'),mapDetail=E('div','wo-market-detail'),mapCounts=E('div','wo-market-list');mapSide.append(mapDetail,mapCounts);mapLayout.append(mapStage,mapSide);map.append(tools,mapLayout);
let mode='satellite',layers={ships:true,aircraft:true,thermal:false,seismic:false},mob=null,alt=null,quakes=null,showArchive=true,earth=null,basemap=null,renderLayer=null,baseStatus='Se încarcă harta',lastRenderKey='',sourceGeneration=0;
const yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10),dateInput=E('input');dateInput.type='date';dateInput.value=yesterday;dateInput.max=new Date().toISOString().slice(0,10);dateInput.min='2000-02-25';dateInput.setAttribute('aria-label','Data imaginii MODIS');dateInput.disabled=true;
const signalGrid=E('div','wo-signal-grid');map.insertBefore(signalGrid,mapLayout);const sectorIntel=E('div','wo-sector-intel');mapLayout.after(sectorIntel);const mapMeta=E('p','wo-meta'),credit=E('p','wo-meta');credit.append(link('EOxCloudless · Copernicus Sentinel','https://cloudless.eox.at/'),document.createTextNode(' · NASA GIBS/ESDIS · '),link('Fintraffic · CC BY 4.0','https://www.digitraffic.fi/en/terms-of-service/'),document.createTextNode(' · '),link('adsb.lol · ODbL 1.0','https://www.adsb.lol/docs/open-data/api'),document.createTextNode(' · USGS · NASA FIRMS. Nu navigație / tracking operațional.'));map.append(mapMeta,credit);
const L=window.L;
let esriKey='';
const esriPrivate=!!document.querySelector('meta[name="zafa-private-mode"]');
const esriEndpoint='https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const esriSetup=E('details','wo-esri-setup'),esriStatus=E('p','wo-meta','Esri neconectat. Sentinel-2 rămâne disponibil.');
esriStatus.setAttribute('role','status');
const SOURCES={
 esri:{url:()=>esriEndpoint+'?token='+encodeURIComponent(esriKey),max:19,credit:'Powered by Esri · Esri, Maxar, Earthstar Geographics, and the GIS User Community',label:'Esri World Imagery · imagini satelitare/aeriene, data și rezoluția variază; nu live'},
 night:{wms:true,layer:'VIIRS_Night_Lights',time:'2016-01-01',max:8,credit:'NASA GIBS / ESDIS · VIIRS Black Marble 2016',label:'Black Marble · lumini nocturne · compozit 2016, nu consum instantaneu'},
 nightDaily:{wms:true,layer:'VIIRS_NOAA20_GapFilled_BRDF_Corrected_DayNightBand_Radiance',max:8,credit:'NASA GIBS / ESDIS · VIIRS NOAA-20 Black Marble',label:'VIIRS · radianță nocturnă datată, nu consum electric'},
 satellite:{url:'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg',max:14,credit:'EOxCloudless <a href="https://cloudless.eox.at/">EOX</a> · Contains modified Copernicus Sentinel data 2025 · CC BY-NC-SA 4.0',label:'Sentinel-2 · mozaic 2025, ~10 m/pixel · cercetare necomercială'},
 archive2016:{url:'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',max:14,credit:'EOxCloudless <a href="https://cloudless.eox.at/">EOX</a> · Contains modified Copernicus Sentinel data 2016 &amp; 2017 · CC BY 4.0',label:'Sentinel-2 · mozaic 2016/2017 · CC BY 4.0'},
 daily:{url:()=> 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/'+dateInput.value+'/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',max:9,credit:'NASA GIBS / ESDIS · MODIS Terra',label:'NASA MODIS Terra · imagine datată · nori posibili'}
};
function inspect(title,desc){mapDetail.replaceChildren(E('div','np-kicker','OBSERVED POSITION'),E('h3','',title),E('p','wo-meta',desc))}
function meta(){mapMeta.textContent=(showArchive?'INCLUSIV ISTORIC · simbolurile estompate nu sunt poziții actuale. ':'')+baseStatus+(earth?' · Zoom '+earth.getZoom().toFixed(1):'')+' · AIS/ADS-B: observații regionale periodice, nu poziții extrapolate.'}
function setMode(m){if(m==='esri'&&(!esriPrivate||!esriKey)){esriSetup.open=true;esriStatus.textContent='Introdu cheia API Esri în terminalul privat.';return}mode=m;dateInput.disabled=!['daily','nightDaily'].includes(m);tools.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));if(!earth)return;
 const s=SOURCES[m],gen=++sourceGeneration;let successes=0,errors=0;
 if(basemap)earth.removeLayer(basemap);
 const url=typeof s.url==='function'?s.url():s.url;const opts={attribution:s.credit,maxNativeZoom:s.max,maxZoom:Math.max(18,s.max),minZoom:2,keepBuffer:m==='esri'?2:3,updateWhenIdle:false,updateWhenZooming:m!=='esri',updateInterval:120,referrerPolicy:m==='esri'?'origin':'no-referrer'};const current=s.wms?L.tileLayer.wms('https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi',{...opts,layers:s.layer,format:'image/png',transparent:false,version:'1.1.1',time:s.time||dateInput.value}):L.tileLayer(url,opts);
 basemap=current;baseStatus=s.label+(['daily','nightDaily'].includes(m)?' · '+dateInput.value:'')+' · se încarcă';meta();
 current.on('loading',()=>{if(gen!==sourceGeneration)return;successes=errors=0;baseStatus=s.label+(['daily','nightDaily'].includes(m)?' · '+dateInput.value:'')+' · se încarcă';meta()});
 current.on('tileload',()=>{if(gen===sourceGeneration)successes++});
 current.on('tileerror',()=>{if(gen===sourceGeneration)errors++});
 current.on('load',()=>{if(gen!==sourceGeneration)return;if(m==='esri')esriStatus.textContent=errors?(successes?'Esri: unele imagini indisponibile.':'Esri: nicio imagine încărcată. Verifică cheia, referrer-ul, permisiunile și cota în ArcGIS.'):'Esri: imaginile din cadru au fost încărcate.';baseStatus=s.label+(['daily','nightDaily'].includes(m)?' · '+dateInput.value:'')+(errors?(successes?' · tile-uri parțial indisponibile':' · sursă indisponibilă; alege alt strat'):' · imagini încărcate');meta()});
 earth.setMaxZoom(s.max);if(earth.getZoom()>s.max)earth.setZoom(s.max);current.addTo(earth);current.bringToBack();
}
if(esriPrivate){
 const esriButton=button('Esri · Satelit HD',()=>setMode('esri'));esriButton.dataset.mode='esri';tools.append(esriButton);
 const summary=E('summary','','Conectează Esri World Imagery · V8.1'),input=E('input','wo-esri-input'),label=E('label','','Cheie API ArcGIS (Public application)'),connect=button('Activează Esri',()=>{const v=input.value.trim();if(!v||v.length>4096||/\s/.test(v)){esriStatus.textContent='Introdu o cheie API validă, fără spații.';return}esriKey=v;input.value='';esriStatus.textContent='Se verifică imaginile Esri…';setMode('esri')});
 input.id='wo-esri-key';input.type='password';input.autocomplete='off';input.spellcheck=false;input.maxLength=4096;input.placeholder='Cheie API';label.htmlFor=input.id;
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();connect.click()}});
 const disconnect=button('Deconectează Esri',()=>{esriKey='';input.value='';if(mode==='esri')setMode('satellite');esriStatus.textContent='Esri deconectat; cheia nu mai este păstrată în aplicație.'});
 const actions=E('div','np-controls wo-controls');actions.append(input,connect,disconnect);
 esriSetup.append(summary,label,actions,esriStatus,E('p','wo-meta','Cheia rămâne doar în memoria paginii, până la reîncărcare. Este transmisă direct către Esri în cererile de imagini și poate fi văzută în instrumentele browserului. Restricționeaz-o la domeniul tău. Nu activa Pay-as-you-go pentru testare.'));
 esriSetup.open=true;map.insertBefore(esriSetup,signalGrid);
}else{
 const entry=link('Esri · Conectare în terminalul privat ↗','./private.html#np-earth-map');entry.classList.add('wo-esri-entry');tools.append(entry);
}
for(const [t,m] of [['Satelit HD · 2025','satellite'],['Satelit · 2016','archive2016'],['NASA · dată','daily'],['Lumini nocturne · 2016','night'],['Lumini nocturne · dată','nightDaily']]){const b=button(t,()=>setMode(m));b.dataset.mode=m;tools.append(b)}
tools.append(dateInput,button('Verifică sursele',()=>refresh()),button('−',()=>earth?.zoomOut()),button('+',()=>earth?.zoomIn()));
const archive=button('Arată și observații vechi',()=>{showArchive=!showArchive;archive.setAttribute('aria-pressed',String(showArchive));drawMap()});archive.setAttribute('aria-pressed','true');tools.append(archive);
// Toolbar grouped by purpose: imagery source, map actions, region presets (one select instead of ten buttons).
{const REGIONS=[['Global',20,10,2],['Europa',48,15,4],['România',45.95,24.97,7],['București',44.4268,26.1025,12],['Constanța',44.1598,28.6348,12],['Marea Neagră',43.8,31,6],['Baltic AIS',59,21,6],['London',51.47,-.45,10],['Frankfurt',50.04,8.56,10],['New York',40.64,-73.78,10]];
 const region=E('select','wo-region-select');region.setAttribute('aria-label','Mergi la regiune');region.append(E('option','','Alege regiunea'));region.options[0].value='';
 REGIONS.forEach(([t],i)=>{const o=E('option','',t);o.value=String(i);region.append(o)});
 region.addEventListener('change',()=>{const r=REGIONS[Number(region.value)];if(r&&earth)earth.flyTo([r[1],r[2]],Math.min(r[3],SOURCES[mode].max),{duration:.65})});
 const group=(label,cls)=>{const g=E('div','wo-tool-group '+cls),l=E('span','wo-tool-label',label);g.setAttribute('role','group');g.setAttribute('aria-label',label);g.append(l);return g};
 const gImage=group('Imagine','wo-g-image'),gMap=group('Hartă','wo-g-map'),gRegion=group('Regiune','wo-g-region');
 for(const el of [...tools.children]){if(el.dataset?.mode||el.classList.contains('wo-esri-entry')||el===dateInput)gImage.append(el);else gMap.append(el)}
 gRegion.append(region);tools.append(gImage,gMap,gRegion);}
const filters=E('div','np-controls wo-controls');map.insertBefore(filters,mapLayout);for(const [id,t] of [['ships','Nave · AIS'],['aircraft','Avioane · regiuni'],['thermal','FIRMS · termic'],['seismic','USGS · seismic']]){const b=button(t,()=>{layers[id]=!layers[id];b.setAttribute('aria-pressed',String(layers[id]));drawMap()});b.dataset.layer=id;b.setAttribute('aria-pressed',String(layers[id]));filters.append(b)}
dateInput.addEventListener('change',()=>{if(['daily','nightDaily'].includes(mode)&&/^\d{4}-\d{2}-\d{2}$/.test(dateInput.value)&&dateInput.value>=dateInput.min&&dateInput.value<=dateInput.max)setMode(mode)});
let intelTab='chokepoints',intelSelected={};
const intelTabs=[['chokepoints','Tranzit maritim · IMF'],['regional_energy','Rețele electrice · EIA'],['sources','Surse și acces']];
const CHOKE_REF=[[/suez/i,30.1,32.55],[/hormuz/i,26.5,56.3],[/malacca/i,2.4,101.2],[/panama/i,9.12,-79.75],[/bab el.mandeb/i,12.6,43.35],[/good hope/i,-34.35,18.48],[/bospor|bosphor/i,41.12,29.05],[/gibraltar/i,35.95,-5.6],[/dover/i,51.02,1.48],[/taiwan/i,24.3,119.7]];
function renderSectorIntel(){
 sectorIntel.replaceChildren();const bar=E('div','np-controls wo-controls');for(const [key,label] of intelTabs){const b=button(label,()=>{intelTab=key;renderSectorIntel()});b.setAttribute('aria-pressed',String(intelTab===key));bar.append(b)}sectorIntel.append(bar);
 if(intelTab==='sources'){const rows=[['AISstream','Acces nou suspendat; Fintraffic regional rămâne activ','https://aisstream.io/'],['OpenSky','Licență scrisă necesară pentru utilizare operațională; ADS-B regional rămâne activ','https://opensky-network.org/about/terms-of-use'],['NASA Black Marble VNP46A3','Analiza lunară necesită acces Earthdata și validare raster; imaginile nocturne existente sunt distincte','https://ladsweb.modaps.eosdis.nasa.gov/missions-and-measurements/products/VNP46A3/'],['Esri / Maxar','Integrare disponibilă în terminalul privat cu cheie API; Sentinel-2 rămâne alternativă','https://developers.arcgis.com/documentation/mapping-and-location-services/']];for(const [name,status,url] of rows){const row=E('div','wo-intel-source');row.append(link(name+' ↗',url),E('span','wo-meta',status));sectorIntel.append(row)}return}
 const f=alt?.feeds?.[intelTab],items=Array.isArray(f?.items)?f.items:[],ok=fresh(f?.asOf,intelTab==='chokepoints'?336:12)&&!alt?.errors?.[intelTab];
 sectorIntel.append(E('p','wo-meta',(f?.source||'Sursă în așteptare')+' · '+(f?.asOf?stamp(f.asOf):'—')+(ok?' · observat':' · date neconfirmate / indisponibile')));
 if(!items.length){sectorIntel.append(E('p','wo-meta','Colectorul nu a publicat încă observații validate.'));return}
 const layout=E('div','wo-intel-layout'),list=E('div','wo-intel-list'),detail=E('div','wo-intel-detail');
 const chosen=items.find(x=>x.id===intelSelected[intelTab])||items[0];intelSelected[intelTab]=chosen.id;
 for(const x of items){const b=button('',()=>{intelSelected[intelTab]=x.id;renderSectorIntel()});b.className='wo-market-row';b.setAttribute('aria-pressed',String(x.id===chosen.id));b.append(E('span','',x.name),E('b','',fnum(x.value,0)));list.append(b)}
 detail.append(E('div','np-kicker',intelTab==='chokepoints'?'IMF PORTWATCH · DAILY TRANSITS':'EIA-930 · REGIONAL HOURLY DEMAND'),E('h3','',chosen.name),E('strong','wo-close',fnum(chosen.value,0)),E('small','wo-meta',(intelTab==='chokepoints'?'tranzituri / zi':'MWh în ora raportată')+' · '+stamp(chosen.asOf)));
 const change=intelTab==='chokepoints'?chosen.change7d:chosen.change24h;detail.append(E('p','wo-meta',(intelTab==='chokepoints'?'Ultimele 7 zile vs precedentele 7: ':'Aceeași oră acum 24h: ')+pct(change)));
 if(intelTab==='chokepoints'){detail.append(E('p','','Petroliere: '+fnum(chosen.tankers,0)+' · Containere: '+fnum(chosen.containers,0)+' · Cargo: '+fnum(chosen.cargo,0)));const loc=CHOKE_REF.find(([re])=>re.test(chosen.name));if(loc)detail.append(button('Localizează pe hartă ↗',()=>earth?.flyTo([loc[1],loc[2]],Math.min(7,earth.getMaxZoom()),{duration:.6})))}
 const h=(chosen.history||[]).filter(v=>Array.isArray(v)&&Number.isFinite(v[1]));if(h.length>1){const lo=Math.min(...h.map(x=>x[1])),hi=Math.max(...h.map(x=>x[1])),g=S('svg',{viewBox:'0 0 360 110','aria-label':'Istoric observații'},detail);S('polyline',{points:h.map((x,i)=>(5+350*i/(h.length-1))+','+(100-90*(x[1]-lo)/(hi-lo||1))).join(' '),fill:'none',stroke:'#76c9df','stroke-width':2},g);detail.append(E('small','wo-meta',stamp(h[0][0])+' → '+stamp(h[h.length-1][0])))}
 layout.append(list,detail);sectorIntel.append(layout)
}
function renderSignals(){
 signalGrid.replaceChildren();
 const defs=[['energy','Electricitate · SUA','MWh / oră',12],['maritime','Trafic portuar global','escale / zi',336],['passengers','Pasageri · SUA','persoane / zi',240],['orbit','Detecții termice','detecții / 24h',8]];
 for(const [key,title,unit,hours] of defs){const feed=alt?.feeds?.[key],card=E('article','wo-signal'),ok=fresh(feed?.asOf,hours)&&!alt?.errors?.[key];card.dataset.state=ok?'neutral':'missing';card.append(E('small','',title),E('strong','',fnum(feed?.value,0)),E('small','',unit),E('small','wo-signal-date',feed?.asOf?stamp(feed.asOf)+(ok?' · observat':' · date vechi'):'Indisponibil'));
 const h=(feed?.history||[]).filter(v=>Array.isArray(v)&&Number.isFinite(v[1]));if(h.length>1){const g=S('svg',{viewBox:'0 0 160 30','aria-label':'Istoric raportat'},card),lo=Math.min(...h.map(x=>x[1])),hi=Math.max(...h.map(x=>x[1]));S('polyline',{points:h.map((x,i)=>(2+156*i/(h.length-1))+','+(28-26*(x[1]-lo)/(hi-lo||1))).join(' '),fill:'none',stroke:'#76c9df','stroke-width':1.4},g)}
 if(key==='orbit')card.append(button('Arată detecțiile',()=>{layers.thermal=true;filters.querySelector('[data-layer=thermal]').setAttribute('aria-pressed','true');drawMap()}));signalGrid.append(card)}
}
const markerShapes={ships:'M8 1 L13 13 L8 11 L3 13 Z',aircraft:'M8 0 L10 6 L16 10 L16 12 L10 10 L9 16 L7 16 L6 10 L0 12 L0 10 L6 6 Z',thermal:'M8 1 L12 8 L8 15 L4 8 Z',seismic:'M1 8 L5 8 L7 2 L10 14 L12 8 L15 8'};
function symbol(id,col,p,n,current){
 const angle=['ships','aircraft'].includes(id)&&Number.isFinite(p[4])?Math.round(p[4])%360:0;
 const count=n>1?'<span class="wo-symbol-count">'+n+'</span>':'';
 return L.divIcon({className:'wo-observation-icon'+(current?'':' wo-old-observation'),iconSize:[18,18],iconAnchor:[9,9],html:'<svg viewBox="0 0 16 16" style="transform:rotate('+angle+'deg)" aria-hidden="true"><path d="'+markerShapes[id]+'" fill="'+(id==='seismic'?'none':col)+'" stroke="'+(id==='seismic'?col:'#111b25')+'" stroke-width=".8" /></svg>'+count});
}
function drawMap(){renderSignals();renderSectorIntel();if(!earth||!renderLayer){meta();return}renderLayer.clearLayers();mapCounts.replaceChildren();const groups=[
 ['ships','Nave · '+(/aisstream/.test(mob?.feeds?.ships?.source||'')?'AIS global':/Kystverket/.test(mob?.feeds?.ships?.source||'')?'Baltica + Norvegia':'Fintraffic Baltic'),mob?.feeds?.ships?.points||[],fresh(mob?.feeds?.ships?.asOf,1)&&!mob?.errors?.ships,'#70d6f0',p=>['Navă AIS · '+(/aisstream/.test(mob?.feeds?.ships?.source||'')?'rețea terestră':'Baltic'),'Ultima recepție '+new Date(p[2]*1000).toISOString()+' · SOG '+fnum(p[3])+' kn · COG '+fnum(p[4])+'°'],p=>Date.now()/1000-p[2]>=0&&Date.now()/1000-p[2]<=3600],
 ['aircraft','Avioane · ADS-B',mob?.feeds?.aircraft?.points||[],fresh(mob?.feeds?.aircraft?.asOf,1)&&!mob?.errors?.aircraft,'#e5d49a',p=>['Observație ADS-B · '+p[5],'Recepție '+new Date(p[2]*1000).toISOString()+' · altitudine barometrică '+fnum(p[3],0)+' ft'],p=>Date.now()/1000-p[2]>=0&&Date.now()/1000-p[2]<=3600],
 ['thermal','FIRMS · termic',alt?.feeds?.orbit?.points||[],fresh(alt?.feeds?.orbit?.asOf,8)&&!alt?.errors?.orbit,'#ff9b6c',p=>['Detecție termică VIIRS','FRP '+fnum(p[2])+' MW · '+stamp(p[3])+' UTC · nu producție'],p=>fresh(p[3],24)],
 ['seismic','USGS · seismic',(quakes?.features||[]).filter(f=>f.geometry?.type==='Point').map(f=>[...f.geometry.coordinates.slice(0,2),f.properties.mag,f.properties.time,f.properties.place]),!!quakes&&Date.now()-quakes.metadata?.generated<3600000&&Date.now()>=quakes.metadata?.generated,'#d58df0',p=>['Seism M '+fnum(p[2]),String(p[4]||'')+' · '+new Date(p[3]).toISOString()],p=>Date.now()-p[3]>=0&&Date.now()-p[3]<=86400000]
 ];
 const z=earth.getZoom(),bounds=earth.getBounds(),cell=z<4?30:z<6?22:0;
 for(const [id,title,points,valid,col,description,ageOK] of groups){let count=0;const buckets=new Map();
  if((valid||showArchive)&&layers[id])for(const p of points.slice(0,id==='ships'?20000:2000)){if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>85.05113||(!showArchive&&!ageOK(p)))continue;
   const ll=[p[1],p[0]],current=valid&&ageOK(p);if(!bounds.contains(ll))continue;count++;
   if(cell&&id!=='thermal'){const xy=earth.project(ll,z),key=Math.floor(xy.x/cell)+':'+Math.floor(xy.y/cell)+':'+current;const a=buckets.get(key)||{lat:0,lon:0,points:[],current};a.lat+=ll[0];a.lon+=ll[1];a.points.push(p);buckets.set(key,a)}
   else buckets.set(String(buckets.size),{lat:ll[0],lon:ll[1],points:[p],current})
  }
  for(const a of buckets.values()){const n=a.points.length,p=a.points[0],ll=[p[1],p[0]],marker=L.marker(ll,{icon:symbol(id,col,p,n,a.current),keyboard:true,title:n>1?title+' · '+n:title,opacity:a.current?1:.65});
   const d=n>1?[title+' · '+n+' observații','Număr de observații grupate; simbolul este la prima poziție reală, nu la o poziție inventată.']:description(p);
   const show=()=>inspect(d[0]+(a.current?'':' · ISTORIC'),d[1]+(n===1?' · '+p[1].toFixed(3)+'°, '+p[0].toFixed(3)+'°':''));
   marker.on('mouseover',show);marker.on('click',()=>{show();if(n>1&&earth.getZoom()<earth.getMaxZoom())earth.flyTo(ll,Math.min(earth.getMaxZoom(),Math.max(8,earth.getZoom()+2)),{duration:.45})});marker.addTo(renderLayer)
  }
  const row=E('div','wo-map-count');row.dataset.state=valid?'neutral':'missing';row.append(E('span','',title),E('b','',!layers[id]?'Ascuns':valid?count+' în cadru':points.length?(showArchive?count+' istoric în cadru':'Vechi · '+points.length+' salvate'):'Indisponibil'));mapCounts.append(row)
 }meta()
}
inspect('Straturi Earth Intelligence','Nave = albastru · avioane = galben · căldură = romb portocaliu. Cifrele indică grupări, simbolurile estompate sunt istorice. Lumina nocturnă se activează din bara de sus.');
if(L&&typeof L.map==='function'){try{
 earth=L.map(mapStage,{center:[47,18],zoom:4,minZoom:2,maxZoom:14,preferCanvas:true,zoomControl:true,attributionControl:true,scrollWheelZoom:true,zoomSnap:.25,zoomDelta:1,wheelPxPerZoomLevel:100,wheelDebounceTime:30,zoomAnimation:true,fadeAnimation:true,markerZoomAnimation:true,inertia:true,worldCopyJump:true,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:.8});
 earth._zafaCanvas=L.canvas({padding:.5});renderLayer=L.layerGroup().addTo(earth);L.control.scale({imperial:false}).addTo(earth);
 earth.on('moveend',drawMap);setMode('satellite');drawMap();
 const resize=()=>{if(mapStage.clientWidth&&mapStage.clientHeight)earth.invalidateSize({pan:false,debounceMoveend:true})};
 if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(mapStage);
 window.addEventListener('hashchange',()=>setTimeout(resize,80));setTimeout(resize,80)
 }catch(e){earth?.remove();earth=null;baseStatus='Motor cartografic indisponibil';mapStage.append(E('p','wo-map-error','Harta nu a putut fi inițializată. Reîncarcă pagina.'));meta()}}
else{baseStatus='Motor cartografic indisponibil';mapStage.append(E('p','wo-map-error','Motorul Leaflet nu s-a încărcat. Reîncarcă pagina.'));meta()}
let busy=false;async function refresh(){if(busy)return;busy=true;try{const [w,m,a,q]=await Promise.all([get('./data/world_markets.json'),get('./data/mobility.json'),get('./data/intelligence.json'),get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson')]);worldData=w;markets=(w?.markets||[]).filter(m=>typeof m.iso==='string'&&Number.isFinite(m.lon)&&Number.isFinite(m.lat)&&Number.isFinite(m.close)&&m.close>0);fillCountries();active=countries.find(m=>m.iso===active?.iso)||markets.find(m=>m.iso==='USA')||markets[0]||null;mob=m||mob;alt=a||alt;quakes=q||quakes;renderWorld();drawMap()}finally{busy=false}}
refresh();setInterval(()=>{if(!document.hidden&&!root.hidden)refresh()},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});window.addEventListener('hashchange',()=>{if(!root.hidden)refresh()});
})();
