/* ZAFA World Observatory — NASA imagery, geographical projection, dated market and transport observations.
   No simulated positions, no invented returns, no external executable dependencies. */
(()=>{
'use strict';
const root=document.getElementById('zafa-intelligence');if(!root)return;
const $=id=>document.getElementById(id),E=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n},S=(tag,attrs,p)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));p?.append(n);return n};
const fnum=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ro-RO',{maximumFractionDigits:d}):'—',pct=v=>Number.isFinite(v)?(v>0?'+':'')+fnum(v)+'%':'—',stamp=v=>typeof v==='string'?v.replace('T',' ').slice(0,16):'—',fresh=(t,h)=>{const a=(Date.now()-Date.parse(t))/3600000;return Number.isFinite(a)&&a>=0&&a<=h},clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),rad=Math.PI/180;
const link=(text,href)=>{const a=E('a','np-link',text);a.href=href;return a},button=(t,fn)=>{const b=E('button','np-button',t);b.type='button';b.addEventListener('click',fn);return b};
const get=async p=>{try{const r=await fetch(p,{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(18000):undefined});return r.ok?await r.json():null}catch{return null}};
function shell(id,title,sub){const p=E('section','np-panel wo-panel');p.id=id;const h=E('header','np-head'),l=E('div');l.append(E('div','np-kicker','ZAFA / WORLD OBSERVATORY'),E('h2','',title),E('p','',sub));h.append(l,link('Market Core ↗','#overview'));p.append(h);return p}
const world=shell('np-world','World markets','Glob rotativ · indici naționali și regionali · ultima închidere locală, 1D / 1M / 1Y.');
const map=shell('np-earth-map','Earth intelligence','Imagini NASA GIBS și observații geografice reale. Pan, zoom, dată și straturi independente.');
const anchor=root.querySelector('.zgi-head');if(anchor)anchor.after(world,map);else root.prepend(world,map);
root.classList.add('wo-enabled');
const overview=$('np-market-core');if(overview){const a=link('World markets / Earth observatory ↗','#np-world');a.classList.add('wo-world-entry');overview.querySelector('.np-hero-head')?.append(a)}
const globeTools=E('div','np-controls wo-controls'),globelayout=E('div','wo-globe-layout'),globeStage=E('div','wo-globe-stage'),side=E('aside','wo-side'),canvas=E('canvas','wo-globe');
canvas.width=560;canvas.height=560;canvas.tabIndex=0;canvas.setAttribute('aria-label','Glob interactiv. Trage pentru rotire sau folosește săgețile. Selectează o piață din lista laterală.');globeStage.append(canvas);globelayout.append(globeStage,side);world.append(globeTools,globelayout);
let worldData=null,markets=[],active=null,period='1D',lon0=15*rad,tilt=18*rad,auto=true,hover=false,drag=null,texture=null,baseTexture=null,features=[],texStatus='Se încarcă NASA Blue Marble',lastDraw=0,globeHits=[],ctx=null;
try{ctx=canvas.getContext('2d',{alpha:true})}catch{}
const toggle=button('Pauză rotație',()=>{auto=!auto;toggle.textContent=auto?'Pauză rotație':'Rotește';drawGlobe()});
for(const p of ['1D','1M','1Y']){const b=button(p,()=>{period=p;renderWorld()});b.dataset.period=p;globeTools.append(b)}
globeTools.append(toggle,button('Reset orientare',()=>{lon0=15*rad;tilt=18*rad;setZoom(1);prepareSphere();drawGlobe()}));
const globeStatus=E('p','wo-meta','Se verifică datele și textura.');world.append(globeStatus);
const gDetail=E('div','wo-market-detail'),gList=E('div','wo-market-list');side.append(gDetail,gList);
const R=240,C=280,W=560,H=560,TW=1024,TH=512;
let zoom=1,dirtyTilt=false,frameDirty=true,lastTick=0,paintedPeriod='',paintedData=null;
const setZoom=v=>{zoom=clamp(v,1,2.6);canvas.style.transform='scale('+zoom+')';if(gpu)gpu.canvas.style.transform='translate(-50%,-50%) scale('+zoom+')';zoomLabel.textContent=Math.round(zoom*100)+'%'};const zoomLabel=E('span','wo-zoom-label','100%');globeTools.append(button('− Zoom',()=>setZoom(zoom/1.2)),button('+ Zoom',()=>setZoom(zoom*1.2)),zoomLabel);canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0015))},{passive:false});
const scratch=document.createElement('canvas');scratch.width=TW;scratch.height=TH;
const rawPixels=[],latRows=[],lons=[],shades=[];let reusableFrame=null;
let gpu=null;
function setupGPU(){
 try{
  const c=E('canvas','wo-globe-gpu');c.width=c.height=896;c.setAttribute('aria-hidden','true');
  const g=c.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});
  if(!g||typeof g.createShader!=='function')return null;
  const compile=(kind,src)=>{const sh=g.createShader(kind);g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error('Shader unavailable');return sh};
  const vertex='attribute vec2 a; void main(){gl_Position=vec4(a,0.0,1.0);}';
  const fragment=[
    'precision highp float; uniform sampler2D earth; uniform float lon; uniform float tilt; uniform float size;',
    'const float PI=3.141592653589793;',
    'void main(){ vec2 p=(gl_FragCoord.xy/size-0.5)*2.333333333;',
    'float rr=dot(p,p); float r=sqrt(rr);',
    'if(rr>1.0){float a=exp(-max(0.0,r-1.0)*27.0)*0.45; gl_FragColor=vec4(0.22,0.70,0.96,a);return;}',
    'float z=sqrt(max(0.0,1.0-rr));float st=sin(tilt),ct=cos(tilt);',
    'float lat=asin(clamp(p.y*ct+z*st,-1.0,1.0));float dl=atan(p.x,z*ct-p.y*st);',
    'vec2 uv=vec2(fract(0.5+(lon+dl)/(2.0*PI)),clamp(0.5-lat/PI,0.0,1.0));',
    'vec3 tex=texture2D(earth,uv).rgb;',
    'float light=0.36+0.64*clamp(0.65*z-0.25*p.x+0.3*p.y,0.0,1.0);',
    'vec3 col=tex*light*vec3(0.74,0.98,1.12)+vec3(0.0,0.028,0.058);',
    'float rim=pow(1.0-z,3.8); col+=rim*vec3(0.12,0.48,0.72);',
    'float latLine=1.0-smoothstep(0.012,0.05,abs(sin(lat*12.0)));',
    'float lonLine=1.0-smoothstep(0.012,0.05,abs(sin((lon+dl)*12.0)));',
    'col+=max(latLine,lonLine)*0.025*vec3(0.2,0.8,1.0);',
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
function loadTexture(){if(!ctx)return;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{try{const c=scratch.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,TW,TH);baseTexture=c.getImageData(0,0,TW,TH);texture=baseTexture.data;texStatus='NASA Blue Marble · compozit istoric';paintedData=null;renderWorld()}catch{texStatus='Textură indisponibilă · hartă vectorială';fallbackTexture()}};img.onerror=()=>{texStatus='Textură indisponibilă · hartă vectorială';fallbackTexture()};img.src=wms('BlueMarble_NextGeneration',[-180,-90,180,90],TW,TH)}
function polygons(g){return g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:[]}
function fallbackTexture(){if(!ctx||!features.length)return;try{const c=scratch.getContext('2d',{willReadFrequently:true});c.fillStyle='#132738';c.fillRect(0,0,TW,TH);c.fillStyle='#536660';c.strokeStyle='#91a5a1';c.lineWidth=.5;for(const f of features){for(const poly of polygons(f.geometry)){c.beginPath();for(const ring of poly){ring.forEach(([lon,lat],i)=>{const x=(lon+180)/360*TW,y=(90-lat)/180*TH;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath()}c.fill('evenodd');c.stroke()}}baseTexture=c.getImageData(0,0,TW,TH);texture=baseTexture.data;renderWorld()}catch{}}
function project(lon,lat){const dl=lon*rad-lon0,p=lat*rad,st=Math.sin(tilt),ct=Math.cos(tilt),u=Math.cos(p)*Math.sin(dl),v=ct*Math.sin(p)-st*Math.cos(p)*Math.cos(dl),z=st*Math.sin(p)+ct*Math.cos(p)*Math.cos(dl);return [C+R*u,C-R*v,z]}
function inverse(x,y){const u=(x-C)/R,v=(C-y)/R,r=u*u+v*v;if(r>1)return null;const z=Math.sqrt(1-r),lat=Math.asin(clamp(v*Math.cos(tilt)+z*Math.sin(tilt),-1,1)),lon=lon0+Math.atan2(u,z*Math.cos(tilt)-v*Math.sin(tilt));return [((lon/rad+540)%360+360)%360-180,lat/rad]}
function inRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function isoOf(f){const p=f.properties||{};return [p.ISO_A3,p.ADM0_A3,p.SOV_A3,p.ISO_A3_EH].find(x=>markets.some(m=>m.iso===x))}
function countryAt(x,y){const p=inverse(x,y);if(!p)return null;for(const f of features){const code=isoOf(f);if(!code)continue;if(polygons(f.geometry).some(poly=>poly.length&&inRing(p[0],p[1],poly[0])&&!poly.slice(1).some(r=>inRing(p[0],p[1],r))))return markets.find(m=>m.iso===code)}return null}
function tintCountries(){if(!ctx||!baseTexture)return;try{const c=scratch.getContext('2d',{willReadFrequently:true});c.putImageData(baseTexture,0,0);for(const f of features){const m=markets.find(m=>m.iso===isoOf(f));if(!m||state(m)==='missing')continue;c.fillStyle=state(m)==='positive'?'rgba(26,212,130,.32)':state(m)==='negative'?'rgba(238,73,92,.35)':'rgba(126,182,214,.18)';c.strokeStyle='rgba(180,213,225,.35)';c.lineWidth=.6;for(const poly of polygons(f.geometry)){c.beginPath();for(const ring of poly){ring.forEach(([lon,lat],i)=>{const x=(lon+180)/360*TW,y=(90-lat)/180*TH;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath()}c.fill('evenodd');c.stroke()}}texture=c.getImageData(0,0,TW,TH).data}catch{texture=baseTexture.data}}
function state(m){return !fresh(m?.asOf,168)||worldData?.errors?.[m.iso]||!Number.isFinite(m[period])?'missing':m[period]>0?'positive':m[period]<0?'negative':'neutral'}
const color={positive:'#71e1ad',negative:'#ff8997',neutral:'#a9c8e4',missing:'#b0a18a'};
function drawGlobe(){if(!ctx)return;ctx.clearRect(0,0,W,H);let gpuDrawn=false;try{gpuDrawn=!!gpu?.render()}catch{gpu?.canvas.remove();gpu=null;prepareSphere()}if(!gpuDrawn){const glow=ctx.createRadialGradient(C,C,R*.95,C,C,R+22);glow.addColorStop(0,'rgba(61,131,173,.22)');glow.addColorStop(.4,'rgba(89,167,213,.25)');glow.addColorStop(1,'rgba(30,75,105,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 if(texture){const frame=reusableFrame||(reusableFrame=ctx.createImageData?ctx.createImageData(W,H):ctx.getImageData(0,0,W,H)),d=frame.data,shift=lon0/(2*Math.PI)*TW+TW/2;for(let i=0;i<rawPixels.length;i++){const j=rawPixels[i],x=((Math.floor(lons[i]+shift)%TW)+TW)%TW,k=(latRows[i]+x)*4,sh=shades[i];d[j]=texture[k]*sh*.72;d[j+1]=Math.min(255,texture[k+1]*sh*.96+9);d[j+2]=Math.min(255,texture[k+2]*sh*1.18+18);d[j+3]=255}ctx.putImageData(frame,0,0)}
 else{ctx.beginPath();ctx.arc(C,C,R,0,Math.PI*2);ctx.fillStyle='#152a3a';ctx.fill();ctx.strokeStyle='#46687f';for(let i=-60;i<=60;i+=30){ctx.beginPath();let drawing=false;for(let j=-180;j<=180;j+=4){const p=project(j,i);if(p[2]>0){drawing?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);drawing=true}else drawing=false}ctx.stroke()}}
 }
 ctx.beginPath();ctx.arc(C,C,R,0,Math.PI*2);ctx.strokeStyle='#7ea9c2';ctx.lineWidth=1;ctx.stroke();
 // Country markers are market locations, not precise boundaries or causal connections.
 globeHits=[];for(const m of markets){const [x,y,z]=project(m.lon,m.lat);if(z<.055)continue;globeHits.push({m,x,y});const c=color[state(m)];ctx.beginPath();ctx.arc(x,y,m.iso===active?.iso?8:4.5,0,Math.PI*2);ctx.fillStyle=c;ctx.globalAlpha=.92;ctx.fill();ctx.globalAlpha=1;if(m.iso===active?.iso){ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.strokeStyle=c;ctx.stroke()}ctx.font='600 10px system-ui';ctx.textAlign='left';ctx.strokeStyle='#08111a';ctx.lineWidth=3;ctx.strokeText(m.iso,x+8,y-6);ctx.fillStyle='#e3eef7';ctx.fillText(m.iso,x+8,y-6)}
}
function selectMarket(m,focus=false){if(!m)return;active=m;if(focus){lon0=m.lon*rad;tilt=clamp(m.lat,-55,55)*rad;prepareSphere()}renderWorld()}
function renderWorld(){if(paintedPeriod!==period||paintedData!==worldData){tintCountries();paintedPeriod=period;paintedData=worldData;}globeTools.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.period===period)));gDetail.replaceChildren();if(active){gDetail.append(E('div','np-kicker',active.country+' / '+active.iso),E('h3','',active.name),E('strong','wo-close',fnum(active.close)),E('small','wo-meta','Ultima închidere: '+stamp(active.asOf)+(state(active)==='missing'?' · neconfirmată':'')));const grid=E('div','wo-return-grid');for(const p of ['1D','1M','1Y']){const e=E('div','wo-return');e.dataset.state=!fresh(active.asOf,168)||worldData?.errors?.[active.iso]?'missing':Number.isFinite(active[p])?(active[p]>=0?'positive':'negative'):'missing';e.append(E('small','',p),E('b','',pct(active[p])),E('small','',active.bases?.[p]||'—'));grid.append(e)}gDetail.append(grid);const hist=(active.history||[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[1]));if(hist.length>=2){const g=S('svg',{viewBox:'0 0 280 60','aria-label':'Ultimele închideri'},gDetail),lo=Math.min(...hist.map(p=>p[1])),hi=Math.max(...hist.map(p=>p[1]));S('polyline',{points:hist.map((p,i)=>(5+270*i/(hist.length-1))+','+(55-50*(p[1]-lo)/(hi-lo||1))).join(' '),fill:'none',stroke:'#9dd3ed','stroke-width':1.7},g)}}else gDetail.append(E('h3','','Date în așteptare'),E('p','wo-meta','Nu folosim valori demonstrative.'));
 gList.replaceChildren();for(const m of [...markets].sort((a,b)=>(b[period]??-Infinity)-(a[period]??-Infinity))){const b=button('',()=>selectMarket(m,true));b.className='wo-market-row';b.dataset.state=state(m);b.setAttribute('aria-pressed',String(m.iso===active?.iso));b.append(E('span','',m.country),E('b','',pct(m[period])));gList.append(b)}
 globeStatus.textContent=texStatus+' · '+(gpu?'WebGL GPU':'Canvas 2D fallback')+' · '+markets.length+'/'+(worldData?.expected||'—')+' piețe · '+stamp(worldData?.checkedAt)+' UTC · Yahoo Finance, research EOD, nu real-time. 1M/1Y = 30/365 zile calendaristice.';drawGlobe()
}
function pos(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*W/(r.width||W),(e.clientY-r.top)*H/(r.height||H)]}
canvas.addEventListener('pointerenter',()=>hover=true);canvas.addEventListener('pointerleave',()=>{hover=false;drag=null});canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,lon:lon0,tilt};canvas.setPointerCapture?.(e.pointerId)});canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('pointermove',e=>{if(drag){lon0=drag.lon-(e.clientX-drag.x)*.007/zoom;const next=clamp(drag.tilt+(e.clientY-drag.y)*.005/zoom,-1.05,1.05);if(next!==tilt){tilt=next;dirtyTilt=true}frameDirty=true;return}const [x,y]=pos(e),hit=globeHits.filter(p=>Math.hypot(p.x-x,p.y-y)<13).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]?.m||countryAt(x,y);if(hit&&hit.iso!==active?.iso)selectMarket(hit)});
canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')lon0-=.1;if(e.key==='ArrowRight')lon0+=.1;if(e.key==='ArrowUp')tilt=clamp(tilt+.08,-1.05,1.05);if(e.key==='ArrowDown')tilt=clamp(tilt-.08,-1.05,1.05);prepareSphere();drawGlobe()});
if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){auto=false;toggle.textContent='Rotește'}
function animate(t){const dt=Math.min(50,lastTick?t-lastTick:16);lastTick=t;const visible=!root.hidden&&!document.hidden&&world.getBoundingClientRect().bottom>=0&&world.getBoundingClientRect().top<=window.innerHeight;if(visible&&(frameDirty||(auto&&!hover))&&t-lastDraw>=16){if(auto&&!hover)lon0=(lon0+dt*.00012)%(2*Math.PI);if(dirtyTilt){prepareSphere();dirtyTilt=false}drawGlobe();frameDirty=false;lastDraw=t}window.requestAnimationFrame(animate)}
if(ctx&&typeof requestAnimationFrame==='function')requestAnimationFrame(animate);
loadTexture();get('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_admin_0_countries.geojson').then(j=>{features=Array.isArray(j?.features)?j.features:[];paintedData=null;if(!texture&&features.length)fallbackTexture();else renderWorld()});
// Map viewport: actual WMS imagery, independent real observed-position overlays.
const tools=E('div','np-controls wo-controls'),mapLayout=E('div','wo-map-layout'),mapStage=E('div','wo-map-stage'),img=E('img','wo-map-image');img.alt='NASA GIBS imagery';img.referrerPolicy='no-referrer';const layerSvg=S('svg',{viewBox:'0 0 1000 500',preserveAspectRatio:'none','aria-label':'Observații geografice'},mapStage);mapStage.prepend(img);
const mapSide=E('aside','wo-side'),mapDetail=E('div','wo-market-detail'),mapCounts=E('div','wo-market-list');mapSide.append(mapDetail,mapCounts);mapLayout.append(mapStage,mapSide);map.append(tools,mapLayout);
let center=[15,35],span=150,mode='base',layers={ships:true,aircraft:true,thermal:true,seismic:false},mob=null,alt=null,quakes=null,mapDrag=null,mapBounds=[-60,-2.5,90,72.5],imageryStatus='Se încarcă imaginea';const yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10),dateInput=E('input');dateInput.type='date';dateInput.value=yesterday;dateInput.max=new Date().toISOString().slice(0,10);dateInput.min='2000-02-25';dateInput.setAttribute('aria-label','Data imaginii MODIS');
let showArchive=false;const archive=button('Ultimele observații (istoric)',()=>{showArchive=!showArchive;archive.setAttribute('aria-pressed',String(showArchive));drawMap()});tools.append(archive,button('Verifică sursele',()=>refresh()));const mapMeta=E('p','wo-meta'),credit=E('p','wo-meta');credit.append(document.createTextNode('Imagery provided by NASA Global Imagery Browse Services (GIBS), ESDIS. '),link('Fintraffic / digitraffic.fi · CC BY 4.0','https://www.digitraffic.fi/en/terms-of-service/'),document.createTextNode(' · poziții filtrate. '),link('adsb.lol contributors · ODbL 1.0','https://www.adsb.lol/docs/open-data/api'),document.createTextNode(' · eșantion filtrat. USGS · NASA FIRMS. Nu navigație / tracking operațional.'));map.append(mapMeta,credit);
for(const [t,m] of [['Blue Marble','base'],['MODIS · dată','daily']]){const b=button(t,()=>{mode=m;loadMap()});b.dataset.mode=m;tools.append(b)}
tools.append(dateInput,button('−',()=>{span=clamp(span*1.7,1,360);loadMap()}),button('+',()=>{span=clamp(span/1.7,1,360);loadMap()}));
for(const [t,x,y,s] of [['Global',0,0,360],['Baltic AIS',21,59,25],['London',-.45,51.47,6],['Frankfurt',8.56,50.04,6],['New York',-73.78,40.64,6],['Marea Neagră',29,44,12]])tools.append(button(t,()=>{center=[x,y];span=s;loadMap()}));
const filters=E('div','np-controls wo-controls');map.insertBefore(filters,mapLayout);for(const [id,t] of [['ships','Nave · Baltic'],['aircraft','Avioane · regiuni'],['thermal','FIRMS · termic'],['seismic','USGS · seismic']]){const b=button(t,()=>{layers[id]=!layers[id];b.setAttribute('aria-pressed',String(layers[id]));drawMap()});b.dataset.layer=id;b.setAttribute('aria-pressed',String(layers[id]));filters.append(b)}
dateInput.addEventListener('change',()=>{if(mode==='daily')loadMap()});
function loadMap(){const half=span/2,h=span/4;center=[clamp(center[0],-180+half,180-half),clamp(center[1],-90+h,90-h)];mapBounds=[center[0]-half,center[1]-h,center[0]+half,center[1]+h].map(v=>Math.round(v*100000)/100000);imageryStatus='Se încarcă imaginea';img.onload=()=>{imageryStatus=mode==='base'?'NASA Blue Marble · compozit istoric':'NASA MODIS Terra · '+dateInput.value+' · pot exista nori / goluri';drawMap()};img.onerror=()=>{imageryStatus='Imagine indisponibilă · nu afișăm o imagine falsă';drawMap()};img.src=wms(mode==='base'?'BlueMarble_NextGeneration':'MODIS_Terra_CorrectedReflectance_TrueColor',mapBounds,1000,500,mode==='daily'?dateInput.value:null);tools.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));drawMap()}
function mapPoint(lon,lat){const [a,b,c,d]=mapBounds;return [(lon-a)/(c-a)*1000,(d-lat)/(d-b)*500]}
function inspect(title,desc){mapDetail.replaceChildren(E('div','np-kicker','OBSERVED POSITION'),E('h3','',title),E('p','wo-meta',desc))}
function drawMap(){layerSvg.replaceChildren();mapCounts.replaceChildren();const groups=[
 ['ships','Nave · Fintraffic',mob?.feeds?.ships?.points||[],fresh(mob?.feeds?.ships?.asOf,1)&&!mob?.errors?.ships,'#70d6f0',p=>['Navă AIS · Baltic','Ultima recepție '+new Date(p[2]*1000).toISOString()+' · SOG '+fnum(p[3])+' kn · COG '+fnum(p[4])+'°'],p=>Date.now()/1000-p[2]>=0&&Date.now()/1000-p[2]<=3600],
 ['aircraft','Avioane · ADS-B',mob?.feeds?.aircraft?.points||[],fresh(mob?.feeds?.aircraft?.asOf,1)&&!mob?.errors?.aircraft,'#e5d49a',p=>['Observație ADS-B · '+p[5],'Recepție '+new Date(p[2]*1000).toISOString()+' · altitudine barometrică '+fnum(p[3],0)+' ft'],p=>Date.now()/1000-p[2]>=0&&Date.now()/1000-p[2]<=3600],
 ['thermal','FIRMS · termic',alt?.feeds?.orbit?.points||[],fresh(alt?.feeds?.orbit?.asOf,8)&&!alt?.errors?.orbit,'#ff9b6c',p=>['Detecție termică VIIRS','FRP '+fnum(p[2])+' MW · '+stamp(p[3])+' UTC · nu producție'],p=>fresh(p[3],24)],
 ['seismic','USGS · seismic',(quakes?.features||[]).filter(f=>f.geometry?.type==='Point').map(f=>[...f.geometry.coordinates.slice(0,2),f.properties.mag,f.properties.time,f.properties.place]),!!quakes&&Date.now()-quakes.metadata?.generated<3600000&&Date.now()>=quakes.metadata?.generated,'#d58df0',p=>['Seism M '+fnum(p[2]),String(p[4]||'')+' · '+new Date(p[3]).toISOString()],p=>Date.now()-p[3]>=0&&Date.now()-p[3]<=86400000]
 ];
 for(const [id,title,points,valid,col,description,ageOK] of groups){let count=0;if((valid||showArchive)&&layers[id])for(const p of points.slice(0,2000)){if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||(!showArchive&&!ageOK(p)))continue;const [x,y]=mapPoint(p[0],p[1]);if(x<0||x>1000||y<0||y>500)continue;count++;const g=S('g',{transform:'translate('+x+' '+y+')',class:'wo-map-point',opacity:valid&&ageOK(p)?1:.48,tabindex:'0',role:'button','aria-label':title},layerSvg);if(id==='ships'||id==='aircraft'){S('path',{d:id==='ships'?'M0 -6 L4 4 L0 2 L-4 4 Z':'M0 -6 L2 -1 L7 3 L7 4 L1 2 L0 6 L-1 2 L-7 4 L-7 3 L-2 -1 Z',fill:col,stroke:'#101820','stroke-width':.5,transform:'rotate('+(Number.isFinite(p[4])?p[4]:0)+')'},g)}else S('circle',{r:id==='thermal'?clamp(1.5+Math.sqrt(Math.max(0,p[2]))*.08,2,6):4,fill:col,stroke:'#142334','stroke-width':.4},g);const d=description(p),show=()=>inspect(d[0]+(valid&&ageOK(p)?'':' · ISTORIC'),d[1]+' · '+p[1].toFixed(3)+'°, '+p[0].toFixed(3)+'°');g.addEventListener('pointerenter',show);g.addEventListener('focus',show);g.addEventListener('click',show)}
 const row=E('div','wo-map-count');row.dataset.state=valid?'neutral':'missing';row.append(E('span','',title),E('b','',!layers[id]?'Ascuns':valid?count+' în cadru':points.length?(showArchive?count+' istoric în cadru':'Vechi · '+points.length+' salvate'):'Indisponibil'));mapCounts.append(row)}
 mapMeta.textContent=(showArchive?'MOD ISTORIC · punctele estompate nu sunt actuale. ':'')+imageryStatus+' · '+mapBounds.map(v=>v.toFixed(2)).join(' / ')+' · AIS și ADS-B sunt observații regionale periodice, nu poziții extrapolate sau acoperire globală.'}
mapStage.addEventListener('pointerdown',e=>{if(e.target.closest?.('.wo-map-point'))return;mapDrag={x:e.clientX,y:e.clientY};mapStage.setPointerCapture?.(e.pointerId)});mapStage.addEventListener('pointerup',e=>{if(!mapDrag)return;const rect=mapStage.getBoundingClientRect();if(rect.width&&rect.height){center[0]-=(e.clientX-mapDrag.x)/rect.width*span;center[1]+=(e.clientY-mapDrag.y)/rect.height*span/2;loadMap()}mapDrag=null});mapStage.addEventListener('pointercancel',()=>mapDrag=null);mapStage.addEventListener('wheel',e=>{e.preventDefault();span=clamp(span*Math.exp(e.deltaY*.0015),1,360);clearTimeout(mapStage._zoomTimer);mapStage._zoomTimer=setTimeout(loadMap,180)},{passive:false});
inspect('Selectează o observație','Treci cu mouse-ul peste punct. Datele de poziție sunt mostre observate, nu simulări.');loadMap();
let busy=false;async function refresh(){if(busy)return;busy=true;try{const [w,m,a,q]=await Promise.all([get('./data/world_markets.json'),get('./data/mobility.json'),get('./data/intelligence.json'),get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson')]);worldData=w;markets=(w?.markets||[]).filter(m=>typeof m.iso==='string'&&Number.isFinite(m.lon)&&Number.isFinite(m.lat)&&Number.isFinite(m.close)&&m.close>0);active=markets.find(m=>m.iso===active?.iso)||markets.find(m=>m.iso==='USA')||markets[0]||null;mob=m;alt=a;quakes=q;renderWorld();drawMap()}finally{busy=false}}
refresh();setInterval(()=>{if(!document.hidden&&!root.hidden)refresh()},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});window.addEventListener('hashchange',()=>{if(!root.hidden)refresh()});
})();
