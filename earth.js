/* ZAFA Earth Terminal: WebGL globe, real day/night from the Sun's position, satellites propagated from public
   orbital elements, AIS ships, ADS-B aircraft, NASA FIRMS fires and IMF PortWatch chokepoints. No external requests. */
(function(){
'use strict';
const W=window,D=document;
const RE=6378.137,MU=398600.4418,J2=1.08262668e-3,DEG=Math.PI/180,TAU=Math.PI*2;
const reduce=!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches);
const CATS=['Stații','Navigație','Meteo','Observare','Știință','Starlink','OneWeb','Geostaționari','Altele'];
const CCOL={'Stații':'#ffd27a','Navigație':'#7fc8ff','Meteo':'#9ff0c8','Observare':'#c9a2ff','Știință':'#ff9fd0','Starlink':'#b9c6d6','OneWeb':'#8fa3ff','Geostaționari':'#f0a94b','Altele':'#8a9a95'};
const LCOL={ships:'#70d6f0',planes:'#ffcf6b',fires:'#ff6a3d',quakes:'#c792ff'};
const CHOKE={'Suez Canal':[32.35,30.6],'Panama Canal':[-79.68,9.12],'Bosporus Strait':[29.05,41.12],'Bab el-Mandeb Strait':[43.33,12.6],'Malacca Strait':[100.6,3.0],'Strait of Hormuz':[56.4,26.55],'Cape of Good Hope':[18.47,-34.36],'Gibraltar Strait':[-5.6,35.95],'Dover Strait':[1.45,51.0],'Oresund Strait':[12.7,55.9],'Taiwan Strait':[119.5,24.0],'Korea Strait':[129.3,34.4],'Tsugaru Strait':[140.6,41.5],'Luzon Strait':[121.0,20.5],'Lombok Strait':[115.7,-8.6],'Ombai Strait':[125.0,-8.4],'Bohai Strait':[121.0,38.3],'Torres Strait':[142.5,-10.4],'Sunda Strait':[105.8,-6.0],'Makassar Strait':[118.0,-2.0],'Magellan Strait':[-70.9,-53.5],'Yucatan Channel':[-85.9,21.6],'Windward Passage':[-73.9,20.0],'Mona Passage':[-67.9,18.2],'Balabac Strait':[117.0,7.6],'Bering Strait':[-168.9,65.8],'Mindoro Strait':[120.5,12.4],'Kerch Strait':[36.5,45.3]};
const OBS={name:'București',lat:44.43,lon:26.10};
const MONTHS=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','nov','dec'];

/* ---------------- astronomy and orbits ---------------- */
function jd(ms){return ms/864e5+2440587.5}
function gmst(ms){const d=jd(ms)-2451545,T=d/36525;let g=280.46061837+360.98564736629*d+0.000387933*T*T-T*T*T/38710000;g=((g%360)+360)%360;return g*DEG}
function subsolar(ms){
 const n=jd(ms)-2451545,L=(280.46+0.9856474*n)%360,g=((357.528+0.9856003*n)%360)*DEG;
 const lam=(L+1.915*Math.sin(g)+0.020*Math.sin(2*g))*DEG,eps=(23.439-4e-7*n)*DEG;
 const dec=Math.asin(Math.sin(eps)*Math.sin(lam)),ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam));
 let lon=(ra-gmst(ms))/DEG;lon=((lon+540)%360+360)%360-180;return {lat:dec/DEG,lon:lon};
}
function elements(r){
 if(!Array.isArray(r)||r.length<10)return null;
 const n=+r[9],e=+r[6];if(!(n>0&&n<20)||!(e>=0&&e<0.95))return null;
 const n0=n*TAU/86400,a=Math.cbrt(MU/(n0*n0)),p=a*(1-e*e),k=1.5*J2*Math.pow(RE/p,2)*n0,ci=Math.cos(r[4]*DEG);
 return {name:String(r[0]),norad:+r[1],group:CATS.indexOf(r[2])>=0?r[2]:'Altele',ep:+r[3],inc:r[4]*DEG,raan:r[5]*DEG,e:e,argp:r[7]*DEG,M0:r[8]*DEG,n0:n0,a:a,
  raanDot:-k*ci,argpDot:0.5*k*(5*ci*ci-1),period:TAU/n0/60,perigee:a*(1-e)-RE,apogee:a*(1+e)-RE};
}
function eci(el,ms){
 const dt=(ms-el.ep)/1000,M=el.M0+el.n0*dt,e=el.e;let E=M;
 const it=e<0.02?3:8;for(let i=0;i<it;i++)E-= (E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
 const cE=Math.cos(E),sE=Math.sin(E),r=el.a*(1-e*cE),nu=Math.atan2(Math.sqrt(1-e*e)*sE,cE-e);
 const O=el.raan+el.raanDot*dt,u=el.argp+el.argpDot*dt+nu;
 const cO=Math.cos(O),sO=Math.sin(O),ci=Math.cos(el.inc),si=Math.sin(el.inc),cu=Math.cos(u),su=Math.sin(u);
 return [r*(cO*cu-sO*su*ci),r*(sO*cu+cO*su*ci),r*su*si,r];
}
function ecef(p,th){const c=Math.cos(th),s=Math.sin(th);return [p[0]*c+p[1]*s,-p[0]*s+p[1]*c,p[2]]}
function geodetic(x){const r=Math.hypot(x[0],x[1],x[2]);return {lat:Math.asin(x[2]/r)/DEG,lon:Math.atan2(x[1],x[0])/DEG,alt:r-RE,r:r}}
function satState(el,ms){const p=eci(el,ms),x=ecef(p,gmst(ms)),g=geodetic(x);g.x=x;g.speed=Math.sqrt(MU*(2/g.r-1/el.a));return g}
function obsEcef(o){const f=o.lat*DEG,l=o.lon*DEG;return [RE*Math.cos(f)*Math.cos(l),RE*Math.cos(f)*Math.sin(l),RE*Math.sin(f)]}
function elevation(x,o){const ob=obsEcef(o),d=[x[0]-ob[0],x[1]-ob[1],x[2]-ob[2]],dl=Math.hypot(d[0],d[1],d[2]);return Math.asin((d[0]*ob[0]+d[1]*ob[1]+d[2]*ob[2])/(dl*RE))/DEG}
function nextPass(el,ms,o,minEl){
 minEl=minEl==null?10:minEl;let inPass=false,aos=null,max=-90,maxAt=null;
 for(let t=ms;t<=ms+864e5;t+=30000){
  const e=elevation(satState(el,t).x,o);
  if(e>=minEl){if(!inPass){inPass=true;aos=t;max=e;maxAt=t}else if(e>max){max=e;maxAt=t}}
  else if(inPass)return {aos:aos,los:t,maxEl:max,maxAt:maxAt};
 }
 return inPass?{aos:aos,los:null,maxEl:max,maxAt:maxAt}:null;
}
function toV(lat,lon,r){r=r||1;const f=lat*DEG,l=lon*DEG;return [r*Math.cos(f)*Math.cos(l),r*Math.sin(f),-r*Math.cos(f)*Math.sin(l)]}
function glFromEcef(x){return [x[0]/RE,x[2]/RE,-x[1]/RE]}

/* ---------------- format ---------------- */
const pad=n=>String(n).padStart(2,'0');
function utc(ms){const d=new Date(ms);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()+' · '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds())+' UTC'}
function hm(ms){const d=new Date(ms);return pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+' UTC'}
function dhm(ms){const d=new Date(ms);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+' UTC'}
function num(v,d){if(v==null||!isFinite(v))return '—';return Math.abs(v).toFixed(d||0).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.').replace(/^/,v<0?'−':'')}
function sgn(v,d){return v==null||!isFinite(v)?'—':(v>0?'+':'')+num(v,d)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function hex(c){const n=parseInt(c.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
function ago(ms,now){const h=(now-ms)/36e5;if(h<1)return Math.max(0,Math.round(h*60))+' min';if(h<48)return num(h,0)+' h';return num(h/24,0)+' zile'}

/* ---------------- state ---------------- */
const S={sim:Date.now(),playing:true,speed:1,layers:{sats:true,ships:true,planes:true,fires:true,quakes:true,choke:true,night:true},cats:new Set(CATS),
 sel:null,hover:null,follow:false,tab:'agents',query:''};
const HOOKS={over:[],ready:[]};
const DATA={intel:null,mob:null,sats:[],satRaw:null,ships:[],shipsMeta:null,planes:[],planesMeta:null,fires:[],firesMeta:null,quakes:[],quakesMeta:null,choke:[],chokeMeta:null};
const cam={lat:28,lon:18,dist:3.25,tLat:null,tLon:null,tDist:null};
let satPos=new Float32Array(0),lastInteract=Date.now(),dirty=true;

/* ---------------- WebGL ---------------- */
let gl=null,prog={},buf={},tex={},mesh=null,mvp=new Float32Array(16),eye=[0,0,3],cvs={};
const VS_G='attribute vec3 p;attribute vec2 uv;uniform mat4 m;varying vec2 v;varying vec3 n;void main(){v=uv;n=p;gl_Position=m*vec4(p,1.0);}';
const FS_G='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D day;uniform sampler2D night;uniform sampler2D dday;uniform sampler2D dnight;uniform vec4 box;uniform float dOn;uniform float city;uniform vec3 sun;uniform vec3 eye;uniform float mode;varying vec2 v;varying vec3 n;'+
 'void main(){vec3 N=normalize(n);float d=dot(N,sun);float k=mode>0.5?smoothstep(-0.12,0.14,d):1.0;vec3 dc=texture2D(day,v).rgb;vec3 nc=texture2D(night,v).rgb;'+
 'float ce=0.0;if(dOn>0.0){float lon=degrees(atan(-N.z,N.x));float lat=degrees(asin(clamp(N.y,-1.0,1.0)));vec2 q=vec2((lon-box.x)/(box.z-box.x),(box.w-lat)/(box.w-box.y));'+
 'if(q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0){float e=smoothstep(0.0,0.04,min(min(q.x,1.0-q.x),min(q.y,1.0-q.y)))*dOn;dc=mix(dc,texture2D(dday,q).rgb*(1.0+0.25*city),e);vec3 dn=texture2D(dnight,q).rgb;'+
 'if(city>0.5){float bu=0.0045/(box.z-box.x);vec3 bl=dn;for(int i=0;i<12;i++){float a=float(i)*0.5236;vec2 o=vec2(cos(a),sin(a)*2.0);bl+=texture2D(dnight,q+o*bu*0.7).rgb+texture2D(dnight,q+o*bu*1.5).rgb;}bl/=25.0;'+
 'vec3 sd=texture2D(dday,q).rgb;float lu=dot(sd,vec3(0.3,0.59,0.11));dn=bl*(0.06+0.95*smoothstep(0.12,0.5,lu));}'+
 'nc=mix(nc,dn,e);ce=e*city;}}'+
 'vec3 lit=dc*(0.16+0.96*max(d,0.0)+ (mode>0.5?0.0:0.5));vec3 dark=nc*vec3(1.35,1.15,0.85)*(1.7-0.8*ce)+dc*(0.035+0.42*ce);dark=mix(dark,vec3(1.0)-exp(-dark*1.4),ce);vec3 col=mix(dark,lit,k);'+
 'vec3 V=normalize(eye-N);float rim=pow(1.0-max(dot(N,V),0.0),2.6);col+=vec3(0.22,0.48,0.95)*rim*(0.25+0.75*k);'+
 'float tw=mode>0.5?(1.0-abs(d)*7.0):0.0;col+=vec3(0.45,0.22,0.08)*max(tw,0.0)*0.35;gl_FragColor=vec4(col,1.0);}';
const VS_P='attribute vec3 p;attribute vec4 c;attribute vec2 s;uniform mat4 m;uniform float dpr;varying vec4 vc;varying float sh;void main(){vc=c;sh=s.y;gl_Position=m*vec4(p,1.0);gl_PointSize=s.x*dpr;}';
const FS_P='precision mediump float;varying vec4 vc;varying float sh;void main(){vec2 q=gl_PointCoord*2.0-1.0;float r=sh<0.5?length(q):(abs(q.x)+abs(q.y));if(r>1.0)discard;float a=vc.a*(sh<0.5?smoothstep(1.0,0.35,r):smoothstep(1.0,0.8,r));gl_FragColor=vec4(vc.rgb*a,a);}';
const VS_L='attribute vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.0);}';
const FS_L='precision mediump float;uniform vec4 c;void main(){gl_FragColor=vec4(c.rgb*c.a,c.a);}';
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function program(vs,fs,attrs){const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const o={p:p,a:{},u:{}};attrs.forEach(a=>o.a[a]=gl.getAttribLocation(p,a));['m','day','night','dday','dnight','box','dOn','city','sun','eye','mode','dpr','c'].forEach(u=>{const l=gl.getUniformLocation(p,u);if(l)o.u[u]=l});return o}
function sphere(){
 const LA=96,LO=192,pos=[],uv=[],idx=[];
 for(let i=0;i<=LA;i++){const lat=90-180*i/LA;for(let j=0;j<=LO;j++){const lon=-180+360*j/LO,v=toV(lat,lon);pos.push(v[0],v[1],v[2]);uv.push(j/LO,i/LA)}}
 for(let i=0;i<LA;i++)for(let j=0;j<LO;j++){const a=i*(LO+1)+j,b=a+LO+1;idx.push(a,b,a+1,b,b+1,a+1)}
 return {pos:new Float32Array(pos),uv:new Float32Array(uv),idx:new Uint16Array(idx)};
}
function texture(color){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(color));return t}
function loadTex(name,url){
 const img=new Image();img.decoding='async';
 img.onload=function(){
  let src=img;const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if(img.width>max){const c=D.createElement('canvas');c.width=max;c.height=max/2;c.getContext('2d').drawImage(img,0,0,c.width,c.height);src=c}
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  tex[name]=t;dirty=true;
 };
 img.src=url;
}
function initGL(){
 cvs.globe=D.getElementById('ea-globe');cvs.sky=D.getElementById('ea-sky');cvs.over=D.getElementById('ea-over');
 try{gl=cvs.globe.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true})||cvs.globe.getContext('experimental-webgl')}catch(e){gl=null}
 if(!gl){const n=D.getElementById('ea-nogl');if(n)n.hidden=false;return false}
 try{
  prog.g=program(VS_G,FS_G,['p','uv']);prog.p=program(VS_P,FS_P,['p','c','s']);prog.l=program(VS_L,FS_L,['p']);
 }catch(e){gl=null;const n=D.getElementById('ea-nogl');if(n)n.hidden=false;return false}
 mesh=sphere();
 buf.pos=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf.pos);gl.bufferData(gl.ARRAY_BUFFER,mesh.pos,gl.STATIC_DRAW);
 buf.uv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf.uv);gl.bufferData(gl.ARRAY_BUFFER,mesh.uv,gl.STATIC_DRAW);
 buf.idx=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf.idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.idx,gl.STATIC_DRAW);
 buf.stat=gl.createBuffer();buf.sat=gl.createBuffer();buf.line=gl.createBuffer();
 tex.day=texture([18,40,70,255]);tex.night=texture([4,6,14,255]);
 loadTex('day','./assets/earth/day.jpg');loadTex('night','./assets/earth/night.jpg');
 return true;
}

/* ---------------- zoom detail: NASA GIBS crop of the visible area ---------------- */
const GIBS='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326&FORMAT=image/jpeg';
/* Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0: ~10 m imagery for city-level zoom */
const S2='https://tiles.maps.eox.at/wms?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326&FORMAT=image/jpeg&LAYERS=s2cloudless';
const CITY_DIST=1.03;
function zoomBy(f){const d=cam.tDist!=null?cam.tDist:cam.dist;cam.tDist=Math.max(1.0025,Math.min(16,1+(d-1)*f));lastInteract=Date.now();hideHero()}
const DET={day:null,night:null,box:[0,0,1,1],alpha:0,key:'',want:'',pending:0,lastMove:0,failed:0,city:false};
function detailBox(){
 const th=Math.atan((cam.dist-1)*Math.tan(FOV/2))/DEG*1.15+0.4*Math.min(1,(cam.dist-1)*8),asp=Math.max(1,size.w/Math.max(1,size.h));
 let hl=Math.min(90,th*asp*1.2/Math.max(.2,Math.cos(Math.min(80,Math.abs(cam.lat))*DEG))),hh=Math.min(45,th*1.2);
 const q=hl>8?2:hl>2?.5:hl>.5?.1:.01,r=v=>Math.round(v/q)*q;let c=r(cam.lon),la=r(cam.lat);hl=Math.ceil(hl/q)*q;hh=Math.ceil(hh/q)*q;
 let x0=c-hl,x1=c+hl,y0=Math.max(-90,la-hh),y1=Math.min(90,la+hh);if(x0<-180){x1+=-180-x0;x0=-180}if(x1>180){x0-=x1-180;x1=180}x0=Math.max(-180,x0);
 return [x0,y0,x1,y1].map(v=>+v.toFixed(3));
}
function detailTex(img){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
function detailFade(){const target=DET.key&&cam.dist<2.6?1:0;DET.alpha+=(target-DET.alpha)*.08;if(DET.alpha<.01&&target===0&&DET.day){gl.deleteTexture(DET.day);gl.deleteTexture(DET.night);DET.day=DET.night=null;DET.key=''}}
function detailCheck(moving){
 if(!gl||DET.failed>3)return;const now=Date.now();if(moving){DET.lastMove=now;return}
 if(cam.dist>=2.4||now-DET.lastMove<350||DET.pending)return;
 const city=cam.dist<CITY_DIST,b=detailBox(),key=(city?'c:':'')+b.join(',');if(key===DET.key||key===DET.want)return;
 const w=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),2048),h=w/2;DET.want=key;DET.pending=2;const got={};
 const done=()=>{if(--DET.pending>0)return;if(DET.want!==key)return;if(got.day&&got.night){const od=DET.day,on=DET.night;DET.day=detailTex(got.day);DET.night=detailTex(got.night);if(od)gl.deleteTexture(od);if(on)gl.deleteTexture(on);DET.box=b;DET.key=key;DET.city=city;DET.alpha=Math.min(DET.alpha,.4)}else{DET.failed++;DET.want=''}dirty=true};
 [['day','BlueMarble_NextGeneration'],['night','VIIRS_Black_Marble']].forEach(([k,layer])=>{const img=new Image();img.crossOrigin='anonymous';img.decoding='async';
  img.onload=()=>{got[k]=img;done()};img.onerror=()=>done();img.src=(city&&k==='day'?S2:GIBS+'&LAYERS='+layer)+'&BBOX='+b.join(',')+'&WIDTH='+w+'&HEIGHT='+h});
}

/* ---------------- matrices ---------------- */
function persp(fov,asp,n,f){const t=1/Math.tan(fov/2),o=new Float32Array(16);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o}
function sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]}function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function look(e,c,up){const z=norm(sub(e,c)),x=norm(cross(up,z)),y=cross(z,x),o=new Float32Array(16);
 o[0]=x[0];o[4]=x[1];o[8]=x[2];o[1]=y[0];o[5]=y[1];o[9]=y[2];o[2]=z[0];o[6]=z[1];o[10]=z[2];o[12]=-dot(x,e);o[13]=-dot(y,e);o[14]=-dot(z,e);o[15]=1;return o}
function mul(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}
const FOV=34*DEG;
function project(v,w,h){const m=mvp,x=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],y=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],ww=m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15];if(ww<=0)return null;return {x:(x/ww*.5+.5)*w,y:(1-(y/ww*.5+.5))*h}}
function occluded(v){const d=sub(v,eye),L=Math.hypot(d[0],d[1],d[2]),u=[d[0]/L,d[1]/L,d[2]/L],b=dot(eye,u),c=dot(eye,eye)-1,disc=b*b-c;if(disc<=0)return false;const t=-b-Math.sqrt(disc);return t>0&&t<L-1e-3}

/* ---------------- buffers ---------------- */
const STRIDE=9;
function pushPt(arr,v,col,a,size,shape){arr.push(v[0],v[1],v[2],col[0],col[1],col[2],a,size,shape)}
let statCount=0,statKey='';
function fireVisible(f){return f.cell?S.sim>=f.t-864e5&&S.sim<=f.t+864e5*1.5:f.t<=S.sim&&f.t>=S.sim-864e5*1.5}
function quakeVisible(q){return q.t<=S.sim+6e4&&q.t>=S.sim-7*864e5}
function quakeCol(q){return q.dep<70?'#c792ff':q.dep<300?'#8fa8ff':'#5fd0e0'}
function buildStatic(){
 const key=[S.layers.ships,S.layers.planes,S.layers.fires,S.layers.quakes,S.layers.choke,Math.floor(S.sim/6e5),S.sel&&S.sel.type+S.sel.i].join('|');if(key===statKey)return;statKey=key;
 const a=[];
 if(S.layers.ships){const c=hex(LCOL.ships);DATA.ships.forEach(s=>pushPt(a,s.v,c,.85,2.6,0))}
 if(S.layers.planes){const c=hex(LCOL.planes);DATA.planes.forEach(s=>pushPt(a,s.v,c,.9,2.8,0))}
 if(S.layers.fires){const c=hex(LCOL.fires);DATA.fires.forEach(f=>{if(fireVisible(f))pushPt(a,f.v,c,f.cell?Math.min(.95,.45+Math.sqrt(f.n)/12):.9,f.cell?1.8+Math.min(9,Math.sqrt(f.n)*.9):2.2+Math.min(7,Math.sqrt(f.frp)/4),0)})}
 if(S.layers.quakes)DATA.quakes.forEach(q=>{if(!quakeVisible(q))return;const age=(S.sim-q.t)/864e5;pushPt(a,q.v,hex(quakeCol(q)),Math.max(.45,1-age*.08),2+Math.pow(Math.max(0,q.mag-2),1.6)*1.6,0)});
 if(S.layers.choke){DATA.choke.forEach(k=>{const c=hex(k.change7d>=5?'#73dbb3':k.change7d<=-5?'#e0645f':'#d8b274');pushPt(a,k.v,c,1,9,1)})}
 statCount=a.length/STRIDE;if(gl){gl.bindBuffer(gl.ARRAY_BUFFER,buf.stat);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW)}
}
let satArr=new Float32Array(0),satVisibleCount=0,satTime=-1,satReal=0;
function updateSats(){
 const n=DATA.sats.length;if(satPos.length!==n*3)satPos=new Float32Array(n*3);if(satArr.length!==n*STRIDE)satArr=new Float32Array(n*STRIDE);
 const rt=performance.now();if(!dirty&&satTime>=0&&(Math.abs(S.sim-satTime)<200||(S.speed===1&&rt-satReal<90&&Math.abs(S.sim-satTime)<2000)))return;satTime=S.sim;satReal=rt;
 const th=gmst(S.sim),c=Math.cos(th),s=Math.sin(th);let k=0;
 for(let i=0;i<n;i++){const el=DATA.sats[i],p=eci(el,S.sim),X=p[0]*c+p[1]*s,Y=-p[0]*s+p[1]*c,Z=p[2];
  const gx=X/RE,gy=Z/RE,gz=-Y/RE;satPos[i*3]=gx;satPos[i*3+1]=gy;satPos[i*3+2]=gz;
  if(!S.layers.sats||!S.cats.has(el.group))continue;
  const col=el.rgb,o=k*STRIDE;satArr[o]=gx;satArr[o+1]=gy;satArr[o+2]=gz;satArr[o+3]=col[0];satArr[o+4]=col[1];satArr[o+5]=col[2];
  satArr[o+6]=el.group==='Starlink'?.7:.95;satArr[o+7]=el.group==='Stații'?6:el.group==='Starlink'?1.8:2.6;satArr[o+8]=0;k++}
 satVisibleCount=k;if(gl){gl.bindBuffer(gl.ARRAY_BUFFER,buf.sat);gl.bufferData(gl.ARRAY_BUFFER,satArr.subarray(0,k*STRIDE),gl.DYNAMIC_DRAW)}
}
function orbitLines(){
 if(!S.sel||S.sel.type!=='sat')return null;const el=DATA.sats[S.sel.i];if(!el)return null;
 const th=gmst(S.sim),P=el.period*6e4,ring=[],track=[];
 for(let i=0;i<=240;i++){const p=ecef(eci(el,S.sim+P*i/240),th),g=glFromEcef(p);ring.push(g[0],g[1],g[2])}
 for(let i=0;i<=360;i++){const t=S.sim-P*.5+P*2*i/360,x=ecef(eci(el,t),gmst(t)),g=geodetic(x),v=toV(g.lat,g.lon,1.004);track.push(v[0],v[1],v[2])}
 return {ring:new Float32Array(ring),track:new Float32Array(track)};
}

/* ---------------- draw ---------------- */
let size={w:0,h:0,dpr:1},camKey='';
function resize(){
 const st=D.getElementById('ea-stage');if(!st)return;const r=st.getBoundingClientRect(),dpr=Math.min(2,W.devicePixelRatio||1);
 if(r.width===size.w&&r.height===size.h&&dpr===size.dpr)return;size={w:r.width,h:r.height,dpr:dpr};
 [cvs.globe,cvs.sky,cvs.over].forEach(c=>{if(!c)return;c.width=Math.round(r.width*dpr);c.height=Math.round(r.height*dpr)});dirty=true;
}
function camUpdate(){
 if(cam.tLat!=null){cam.lat+=(cam.tLat-cam.lat)*.08;let d=((cam.tLon-cam.lon+540)%360)-180;cam.lon+=d*.08;const ep=Math.min(.05,(cam.dist-1)*.5);if(Math.abs(cam.tLat-cam.lat)<ep&&Math.abs(d)<ep){cam.tLat=null;cam.tLon=null}}
 if(cam.tDist!=null){cam.dist+=(cam.tDist-cam.dist)*.1;if(Math.abs(cam.tDist-cam.dist)<Math.min(.005,(cam.tDist-1)*.02))cam.tDist=null}
 if(S.follow&&S.sel&&S.sel.type==='sat'){const i=S.sel.i,v=[satPos[i*3],satPos[i*3+1],satPos[i*3+2]],r=Math.hypot(v[0],v[1],v[2]);if(r>0){const lat=Math.asin(v[1]/r)/DEG,lon=Math.atan2(-v[2],v[0])/DEG;cam.lat+=(lat-cam.lat)*.06;cam.lon+=(((lon-cam.lon+540)%360)-180)*.06}}
 else if(!reduce&&!drag&&!S.sel&&cam.dist>2.4&&Date.now()-lastInteract>7000)cam.lon-=.025;
 cam.lat=Math.max(-82,Math.min(82,cam.lat));cam.lon=((cam.lon+540)%360)-180;cam.dist=Math.max(1.0025,Math.min(16,cam.dist));
 eye=toV(cam.lat,cam.lon,cam.dist);
 const mk=cam.lat.toFixed(3)+','+cam.lon.toFixed(3)+','+cam.dist.toFixed(3);detailCheck(mk!==camKey);camKey=mk;
 const proj=persp(FOV,size.w/Math.max(1,size.h),Math.max(.0002,(cam.dist-1)*.4),cam.dist+12),view=look(eye,[0,0,0],[0,1,0]);mvp=mul(proj,view);
}
function drawGlobe(){
 if(!gl)return;gl.viewport(0,0,cvs.globe.width,cvs.globe.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);
 const g=prog.g;gl.useProgram(g.p);gl.uniformMatrix4fv(g.u.m,false,mvp);
 const ss=subsolar(S.sim),sun=toV(ss.lat,ss.lon,1);gl.uniform3fv(g.u.sun,sun);gl.uniform3fv(g.u.eye,eye);gl.uniform1f(g.u.mode,S.layers.night?1:0);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.day);gl.uniform1i(g.u.day,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex.night);gl.uniform1i(g.u.night,1);
 detailFade();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,DET.day||tex.day);gl.uniform1i(g.u.dday,2);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,DET.night||tex.night);gl.uniform1i(g.u.dnight,3);
 gl.uniform4f(g.u.box,DET.box[0],DET.box[1],DET.box[2],DET.box[3]);gl.uniform1f(g.u.dOn,DET.day&&DET.night?DET.alpha:0);gl.uniform1f(g.u.city,DET.city?1:0);gl.activeTexture(gl.TEXTURE0);
 gl.bindBuffer(gl.ARRAY_BUFFER,buf.pos);gl.enableVertexAttribArray(g.a.p);gl.vertexAttribPointer(g.a.p,3,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ARRAY_BUFFER,buf.uv);gl.enableVertexAttribArray(g.a.uv);gl.vertexAttribPointer(g.a.uv,2,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf.idx);gl.drawElements(gl.TRIANGLES,mesh.idx.length,gl.UNSIGNED_SHORT,0);
 gl.disableVertexAttribArray(g.a.uv);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 const L=orbitLines();
 if(L){const l=prog.l;gl.useProgram(l.p);gl.uniformMatrix4fv(l.u.m,false,mvp);gl.bindBuffer(gl.ARRAY_BUFFER,buf.line);gl.enableVertexAttribArray(l.a.p);
  gl.bufferData(gl.ARRAY_BUFFER,L.track,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(l.a.p,3,gl.FLOAT,false,0,0);gl.uniform4f(l.u.c,.95,.82,.55,.45);gl.drawArrays(gl.LINE_STRIP,0,L.track.length/3);
  gl.bufferData(gl.ARRAY_BUFFER,L.ring,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(l.a.p,3,gl.FLOAT,false,0,0);gl.uniform4f(l.u.c,1,.86,.55,.9);gl.drawArrays(gl.LINE_STRIP,0,L.ring.length/3)}
 const p=prog.p;gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.m,false,mvp);gl.uniform1f(p.u.dpr,size.dpr);
 const draw=(b,count)=>{if(!count)return;gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(p.a.p);gl.vertexAttribPointer(p.a.p,3,gl.FLOAT,false,STRIDE*4,0);
  gl.enableVertexAttribArray(p.a.c);gl.vertexAttribPointer(p.a.c,4,gl.FLOAT,false,STRIDE*4,12);gl.enableVertexAttribArray(p.a.s);gl.vertexAttribPointer(p.a.s,2,gl.FLOAT,false,STRIDE*4,28);gl.drawArrays(gl.POINTS,0,count)};
 draw(buf.stat,statCount);draw(buf.sat,satVisibleCount);
 gl.disableVertexAttribArray(p.a.c);gl.disableVertexAttribArray(p.a.s);gl.depthMask(true);
}
let stars=null;
function drawSky(){
 const c=cvs.sky;if(!c)return;const x=c.getContext('2d');if(!x)return;const w=size.w,h=size.h;x.setTransform(size.dpr,0,0,size.dpr,0,0);x.clearRect(0,0,w,h);
 if(!stars){stars=[];for(let i=0;i<520;i++){stars.push({x:((i*9301+49297)%233280)/233280,y:((i*4447+1301)%100000)/100000,r:.25+((i*7919)%1000)/1000*1.1,a:.2+((i*131)%100)/160})}}
 const par=cam.lon/360;
 stars.forEach(s=>{x.fillStyle='rgba(235,240,255,'+s.a.toFixed(2)+')';x.beginPath();x.arc(((s.x-par*.15+1)%1)*w,s.y*h,s.r,0,TAU);x.fill()});
 const ctr=project([0,0,0],w,h);if(!ctr)return;const alpha=Math.asin(1/cam.dist),R=(h/2)*Math.tan(alpha)/Math.tan(FOV/2);
 const g=x.createRadialGradient(ctr.x,ctr.y,R*.92,ctr.x,ctr.y,R*1.32);g.addColorStop(0,'rgba(70,140,255,.42)');g.addColorStop(.35,'rgba(60,120,240,.16)');g.addColorStop(1,'rgba(40,80,200,0)');
 x.fillStyle=g;x.beginPath();x.arc(ctr.x,ctr.y,R*1.32,0,TAU);x.fill();
}
function itemV(it){if(!it)return null;if(it.type==='sat')return [satPos[it.i*3],satPos[it.i*3+1],satPos[it.i*3+2]];const L=it.type==='choke'?DATA.choke:it.type==='fire'?DATA.fires:it.type==='quake'?DATA.quakes:it.type==='ship'?DATA.ships:DATA.planes;return L[it.i]?L[it.i].v:null}
function itemName(it){if(it.type==='sat')return DATA.sats[it.i].name;if(it.type==='choke')return DATA.choke[it.i].name;if(it.type==='fire'){const f=DATA.fires[it.i];return f.cell?num(f.n,0)+' detecții termice · '+num(f.sum,0)+' MW':'Incendiu · '+num(f.frp,0)+' MW'}if(it.type==='quake'){const q=DATA.quakes[it.i];return 'M'+num(q.mag,1)+' · '+q.place}if(it.type==='ship')return 'Navă AIS';return 'Avion · '+(DATA.planes[it.i].region||'')}
function visibleV(v){if(!v)return false;const r=Math.hypot(v[0],v[1],v[2]);if(r<1.02)return dot(v,sub(eye,v))>0;return !occluded(v)}
function drawOver(){
 const c=cvs.over;if(!c)return;const x=c.getContext('2d');if(!x)return;const w=size.w,h=size.h;x.setTransform(size.dpr,0,0,size.dpr,0,0);x.clearRect(0,0,w,h);
 x.font='11px Inter,system-ui,sans-serif';x.textBaseline='middle';
 if(S.layers.choke&&cam.dist<5.5)DATA.choke.forEach((k,i)=>{if(Math.abs(k.change7d)<10&&k.value<150&&cam.dist>2.2)return;if(!visibleV(k.v))return;const p=project(k.v,w,h);if(!p)return;x.fillStyle='rgba(242,236,220,.78)';x.fillText(k.short+'  '+sgn(k.change7d,0)+'%',p.x+8,p.y)});
 if(S.layers.quakes){const ph=(performance.now()%2400)/2400;DATA.quakes.forEach(q=>{if(q.mag<5||!quakeVisible(q)||S.sim-q.t>2*864e5||!visibleV(q.v))return;const p=project(q.v,w,h);if(!p)return;const r=6+q.mag*2.2;x.strokeStyle='rgba(199,146,255,'+(.8*(1-ph)).toFixed(2)+')';x.lineWidth=1.3;x.beginPath();x.arc(p.x,p.y,r*(.6+ph*1.6),0,TAU);x.stroke();if(cam.dist<4.2){x.fillStyle='rgba(232,214,255,.85)';x.fillText('M'+num(q.mag,1),p.x+r*.7+4,p.y)}})}
 const o=toV(OBS.lat,OBS.lon,1.001);if(visibleV(o)){const p=project(o,w,h);if(p){x.strokeStyle='rgba(241,213,157,.9)';x.lineWidth=1;x.beginPath();x.arc(p.x,p.y,4,0,TAU);x.stroke();x.fillStyle='rgba(241,213,157,.9)';x.fillText(OBS.name,p.x+7,p.y)}}
 [['hover',S.hover],['sel',S.sel]].forEach(([k,it])=>{if(!it)return;const v=itemV(it);if(!visibleV(v))return;const p=project(v,w,h);if(!p)return;
  x.strokeStyle=k==='sel'?'#f1d59d':'rgba(255,255,255,.8)';x.lineWidth=k==='sel'?1.6:1;x.beginPath();x.arc(p.x,p.y,k==='sel'?11:8,0,TAU);x.stroke();
  if(k==='sel'){x.beginPath();x.moveTo(p.x+11,p.y-11);x.lineTo(p.x+26,p.y-26);x.lineTo(p.x+30+x.measureText(itemName(it)).width,p.y-26);x.stroke();x.fillStyle='#f1d59d';x.font='600 12px Inter,system-ui,sans-serif';x.fillText(itemName(it),p.x+30,p.y-34)}});
 HOOKS.over.forEach(f=>{try{f(x,w,h)}catch(e){}});
 if(DET.city&&DET.alpha>.3){x.font='10.5px Inter,system-ui,sans-serif';x.fillStyle='rgba(242,236,220,.75)';x.textAlign='right';x.fillText('Imagine de zi Sentinel-2 cloudless 2016 (~10 m) · EOX, CC BY 4.0 · noaptea: luminile NASA Black Marble',w-70,h-118);x.textAlign='left'}
}

/* ---------------- loop ---------------- */
let lastFrame=0,lastUi=0;
function frame(ts){
 const now=Date.now(),dt=lastFrame?Math.min(250,ts-lastFrame):16;lastFrame=ts;
 if(S.playing){S.sim+=dt*S.speed;const lim=now+720*6e4;if(S.sim>lim){S.sim=lim;setPlaying(false)}}
 resize();camUpdate();updateSats();buildStatic();
 if(gl)drawGlobe();drawSky();drawOver();dirty=false;
 if(ts-lastUi>500){lastUi=ts;uiTick()}
 if(!D.hidden)W.requestAnimationFrame(frame);else lastFrame=0;
}

/* ---------------- UI ---------------- */
const $=id=>D.getElementById(id);
function setPlaying(on){S.playing=on;const b=$('ea-play');if(b){b.textContent=on?'❚❚':'▶';b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',on?'Pauză':'Pornește timpul')}}
function setSpeed(v){S.speed=v;D.querySelectorAll('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',+b.getAttribute('data-speed')===v?'true':'false'));setPlaying(true)}
function uiTick(){
 const now=Date.now(),off=(S.sim-now)/6e4,clk=$('ea-clock');
 if(clk){clk.querySelector('span').textContent=utc(S.sim);clk.classList.toggle('sim',Math.abs(off)>1)}
 const sl=$('ea-slider');if(sl&&D.activeElement!==sl)sl.value=String(Math.round(Math.max(-720,Math.min(720,off))));
 const o=$('ea-offset');if(o)o.textContent=Math.abs(off)<1?'acum':(off>0?'+':'−')+num(Math.floor(Math.abs(off)/60),0)+' h '+pad(Math.round(Math.abs(off)%60))+' min';
 if(S.sel)detail(false);if(S.tab==='sats')refreshSatAlts();
}
function layerChips(){
 const el=$('ea-layers');if(!el)return;el.innerHTML='';
 const L=[['sats','Sateliți',DATA.sats.length,'#ffd27a'],['ships','Nave',DATA.ships.length,LCOL.ships],['planes','Avioane',DATA.planes.length,LCOL.planes],['fires','Incendii',DATA.firesMeta&&DATA.firesMeta.value||DATA.fires.length,LCOL.fires],['quakes','Cutremure',DATA.quakes.length,LCOL.quakes],['choke','Strâmtori',DATA.choke.length,'#d8b274'],['night','Zi / noapte',null,'#7fc8ff']];
 L.forEach(([k,label,n,col])=>{const b=D.createElement('button');b.type='button';b.className='ea-layer';const i=D.createElement('i');i.style.background=col;b.appendChild(i);b.appendChild(D.createTextNode(label+' '));
  if(n!=null){const bb=D.createElement('b');bb.textContent=n?num(n,0):'—';b.appendChild(bb)}
  b.setAttribute('aria-pressed',S.layers[k]?'true':'false');if(n===0){b.disabled=true;b.title='indisponibil acum'}
  b.addEventListener('click',()=>{S.layers[k]=!S.layers[k];b.setAttribute('aria-pressed',S.layers[k]?'true':'false');statKey='';dirty=true;satTime=-1});el.appendChild(b)});
}
function catChips(){
 const el=$('ea-cats');if(!el)return;el.innerHTML='';const counts={};DATA.sats.forEach(s=>counts[s.group]=(counts[s.group]||0)+1);
 CATS.forEach(c=>{if(!counts[c])return;const b=D.createElement('button');b.type='button';b.className='ea-cat';const i=D.createElement('i');i.style.background=CCOL[c];b.appendChild(i);b.appendChild(D.createTextNode(c+' '+num(counts[c],0)));
  b.setAttribute('aria-pressed',S.cats.has(c)?'true':'false');b.addEventListener('click',()=>{if(S.cats.has(c))S.cats.delete(c);else S.cats.add(c);b.setAttribute('aria-pressed',S.cats.has(c)?'true':'false');satTime=-1;dirty=true;satList()});el.appendChild(b)});
}
let satShown=[];
function satList(){
 const el=$('ea-sat-list');if(!el)return;const q=S.query.trim().toUpperCase();
 const L=DATA.sats.map((s,i)=>i).filter(i=>S.cats.has(DATA.sats[i].group)&&(!q||DATA.sats[i].name.toUpperCase().includes(q)||String(DATA.sats[i].norad)===q));
 L.sort((a,b)=>{const A=DATA.sats[a],B=DATA.sats[b];return CATS.indexOf(A.group)-CATS.indexOf(B.group)||A.name.localeCompare(B.name)});
 satShown=L.slice(0,120);el.innerHTML='';
 if(!DATA.sats.length){el.innerHTML='<li class="ea-more">Datele orbitale sunt indisponibile acum. Nu afișăm poziții inventate.</li>';return}
 satShown.forEach(i=>{const s=DATA.sats[i],li=D.createElement('li'),b=D.createElement('button');b.type='button';b.dataset.i=i;
  b.innerHTML='<i></i><span>'+esc(s.name)+'<small>'+esc(s.group)+' · NORAD '+s.norad+'</small></span><em>—</em>';b.querySelector('i').style.background=CCOL[s.group];
  if(S.sel&&S.sel.type==='sat'&&S.sel.i===i)b.setAttribute('aria-current','true');
  b.addEventListener('click',()=>select({type:'sat',i:i},true));li.appendChild(b);el.appendChild(li)});
 if(L.length>satShown.length){const li=D.createElement('li');li.className='ea-more';li.textContent='Încă '+num(L.length-satShown.length,0)+' sateliți: caută după nume.';el.appendChild(li)}
 refreshSatAlts();
}
function refreshSatAlts(){const el=$('ea-sat-list');if(!el)return;el.querySelectorAll('button[data-i]').forEach(b=>{const i=+b.dataset.i,v=[satPos[i*3],satPos[i*3+1],satPos[i*3+2]],r=Math.hypot(v[0],v[1],v[2]);const em=b.querySelector('em');if(em&&r)em.textContent=num((r-1)*RE,0)+' km'})}
function chokeList(){
 const el=$('ea-choke-list');if(!el)return;el.innerHTML='';
 if(!DATA.choke.length){el.innerHTML='<li class="ea-more">Datele PortWatch sunt indisponibile acum.</li>';return}
 DATA.choke.map((k,i)=>i).sort((a,b)=>DATA.choke[b].value-DATA.choke[a].value).forEach(i=>{const k=DATA.choke[i],li=D.createElement('li'),b=D.createElement('button');b.type='button';
  b.innerHTML='<i class="dia"></i><span>'+esc(k.name)+'<small>'+num(k.value,0)+' tranzite · '+esc(k.asOf)+'</small></span><em class="'+(k.change7d>=0?'up':'dn')+'">'+sgn(k.change7d,1)+'%</em>';
  b.querySelector('i').style.background=k.change7d>=5?'#73dbb3':k.change7d<=-5?'#e0645f':'#d8b274';
  b.addEventListener('click',()=>select({type:'choke',i:i},true));li.appendChild(b);el.appendChild(li)});
}
function fireList(){
 const el=$('ea-fire-list');if(!el)return;el.innerHTML='';
 if(!DATA.fires.length){el.innerHTML='<li class="ea-more">Datele NASA FIRMS sunt indisponibile acum.</li>';return}
 DATA.fires.map((f,i)=>i).sort((a,b)=>(DATA.fires[b].sum||DATA.fires[b].frp)-(DATA.fires[a].sum||DATA.fires[a].frp)).slice(0,40).forEach(i=>{const f=DATA.fires[i],li=D.createElement('li'),b=D.createElement('button');b.type='button';
  b.innerHTML='<i></i><span>'+num(f.lat,2)+'°, '+num(f.lon,2)+'°<small>'+esc(dhm(f.t))+'</small></span><em>'+(f.cell?num(f.n,0)+' det. · '+num(f.sum,0)+' MW':num(f.frp,0)+' MW')+'</em>';b.querySelector('i').style.background=LCOL.fires;
  b.addEventListener('click',()=>select({type:'fire',i:i},true));li.appendChild(b);el.appendChild(li)});
 const li=D.createElement('li');li.className='ea-more';li.textContent=DATA.fires[0]&&DATA.fires[0].cell?'Cele mai intense 40 din '+num(DATA.fires.length,0)+' zone (celule de '+num(DATA.firesMeta.gridDeg||.5,1)+'°), cu toate cele '+num(DATA.firesMeta.value,0)+' detecții din ultimele 24 h. FRP = putere radiativă.':'Cele mai intense 40 din '+num(DATA.fires.length,0)+' detecții publicate (FRP = putere radiativă).';el.appendChild(li);
}
function quakeList(){
 const el=$('ea-quake-list');if(!el)return;el.innerHTML='';
 if(!DATA.quakes.length){el.innerHTML='<li class="ea-more">Datele USGS sunt indisponibile acum.</li>';return}
 DATA.quakes.map((q,i)=>i).sort((a,b)=>DATA.quakes[b].mag-DATA.quakes[a].mag||DATA.quakes[b].t-DATA.quakes[a].t).slice(0,40).forEach(i=>{const q=DATA.quakes[i],li=D.createElement('li'),b=D.createElement('button');b.type='button';
  b.innerHTML='<i></i><span>'+esc(q.place||(num(q.lat,2)+'°, '+num(q.lon,2)+'°'))+'<small>'+esc(dhm(q.t))+' · '+num(q.dep,0)+' km adâncime'+(q.tsunami?' · tsunami':'')+'</small></span><em>M'+num(q.mag,1)+'</em>';b.querySelector('i').style.background=quakeCol(q);
  b.addEventListener('click',()=>select({type:'quake',i:i},true));li.appendChild(b);el.appendChild(li)});
 const n=DATA.quakes.length,big=DATA.quakes.filter(q=>q.mag>=5).length,li=D.createElement('li');li.className='ea-more';li.textContent='Cele mai puternice 40 din '+num(n,0)+' cutremure de magnitudine 2,5+ din ultimele 7 zile ('+num(big,0)+' de 5+). Culoarea arată adâncimea: violet sub 70 km, albastru 70–300 km, turcoaz mai adânc. Sursa: USGS, '+dhm(Date.parse(DATA.quakesMeta.asOf))+'.';el.appendChild(li);
}
function flyTo(lat,lon,dist){cam.tLat=lat;cam.tLon=lon;if(dist)cam.tDist=dist;lastInteract=Date.now()}
function select(it,fly){
 S.sel=it;S.follow=false;hideHero();statKey='';
 const dr=$('ea-drawer');if(dr)dr.hidden=!it;
 if(it&&fly){const v=itemV(it);if(v){const r=Math.hypot(v[0],v[1],v[2]);flyTo(Math.asin(v[1]/r)/DEG,Math.atan2(-v[2],v[0])/DEG,it.type==='sat'?Math.max(2.4,Math.min(10,r*2.3)):2.1)}}
 detail(true);writeHash();
 D.querySelectorAll('.ea-list button[aria-current]').forEach(b=>b.removeAttribute('aria-current'));
 if(it&&it.type==='sat'){const b=D.querySelector('#ea-sat-list button[data-i="'+it.i+'"]');if(b)b.setAttribute('aria-current','true')}
}
let passCache={i:-1,at:0,res:null};
function spark(c,hist){const w=c.clientWidth||300,h=70,dpr=Math.min(2,W.devicePixelRatio||1);c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');if(!x||!hist||hist.length<2)return;x.setTransform(dpr,0,0,dpr,0,0);
 const vals=hist.map(r=>+r[1]),lo=Math.min.apply(null,vals),hi=Math.max.apply(null,vals)||1,avg=vals.reduce((a,b)=>a+b,0)/vals.length,X=i=>4+(w-8)*i/(vals.length-1),Y=v=>h-6-(h-14)*(v-lo)/Math.max(1,hi-lo);
 x.strokeStyle='rgba(255,255,255,.25)';x.setLineDash([3,3]);x.beginPath();x.moveTo(4,Y(avg));x.lineTo(w-4,Y(avg));x.stroke();x.setLineDash([]);
 x.strokeStyle='#f1d59d';x.lineWidth=1.5;x.beginPath();vals.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.stroke();
 x.fillStyle='#f1d59d';x.beginPath();x.arc(X(vals.length-1),Y(vals[vals.length-1]),3,0,TAU);x.fill();x.fillStyle='#6d7d77';x.font='10px Consolas,monospace';x.fillText(hist[0][0],4,10);x.textAlign='right';x.fillText('media '+num(avg,0),w-4,10)}
function detail(full){
 const el=$('ea-detail'),it=S.sel;if(!el)return;if(!it){el.innerHTML='';return}
 const now=Date.now();
 if(it.type==='sat'){
  const s=DATA.sats[it.i],st=satState(s,S.sim);
  if(full||passCache.i!==it.i||Math.abs(S.sim-passCache.at)>3e5){passCache={i:it.i,at:S.sim,res:nextPass(s,S.sim,OBS,10)};full=true}
  const ps=passCache.res,pass=ps?(dhm(ps.aos)+' · max '+num(ps.maxEl,0)+'°'+(ps.los?' · '+Math.round((ps.los-ps.aos)/6e4)+' min':'')):'nicio trecere peste 10° în 24 h';
  const html='<p class="ea-d-kicker">'+esc(s.group)+' · NORAD '+s.norad+'</p><h2 class="ea-d-title">'+esc(s.name)+'</h2>'+
   '<div class="ea-big">'+num(st.alt,0)+' km</div><p class="ea-d-note">altitudine la '+esc(hm(S.sim))+'</p>'+
   '<dl class="ea-dl"><dt>Viteză</dt><dd>'+num(st.speed,2)+' km/s</dd><dt>Poziție</dt><dd>'+num(st.lat,2)+'°, '+num(st.lon,2)+'°</dd><dt>Perioadă</dt><dd>'+num(s.period,1)+' min</dd><dt>Înclinație</dt><dd>'+num(s.inc/DEG,1)+'°</dd>'+
   '<dt>Perigeu / apogeu</dt><dd>'+num(s.perigee,0)+' / '+num(s.apogee,0)+' km</dd><dt>Trecere peste '+esc(OBS.name)+'</dt><dd>'+esc(pass)+'</dd><dt>Elemente orbitale</dt><dd>'+esc(dhm(s.ep))+' (acum '+ago(s.ep,now)+')</dd></dl>'+
   '<div class="ea-d-actions"><button type="button" class="ea-btn" id="ea-follow" aria-pressed="'+S.follow+'">'+(S.follow?'Urmărești satelitul':'Urmărește')+'</button></div>'+
   '<p class="ea-d-note">Poziție calculată în browser din elementele orbitale publice (doi corpuri + J2). Eroarea crește cu vârsta elementelor; bună pentru vizualizare, nu pentru urmărire precisă.</p>';
  el.innerHTML=html;
  const f=$('ea-follow');if(f)f.addEventListener('click',()=>{S.follow=!S.follow;detail(true)});return;
 }
 if(!full)return;
 if(it.type==='choke'){
  const k=DATA.choke[it.i],tot=(k.tankers||0)+(k.containers||0)+(k.cargo||0)||1;
  el.innerHTML='<p class="ea-d-kicker">Strâmtoare · IMF PortWatch</p><h2 class="ea-d-title">'+esc(k.name)+'</h2><div class="ea-big '+(k.change7d>=0?'up':'dn')+'">'+sgn(k.change7d,1)+'%</div><p class="ea-d-note">media pe 7 zile față de cea anterioară</p>'+
   '<dl class="ea-dl"><dt>Tranzite în ultima zi</dt><dd>'+num(k.value,0)+'</dd><dt>Ziua raportată</dt><dd>'+esc(k.asOf)+'</dd><dt>Petroliere</dt><dd>'+num(k.tankers,0)+'</dd><dt>Containere</dt><dd>'+num(k.containers,0)+'</dd><dt>Alte mărfuri</dt><dd>'+num(k.cargo,0)+'</dd></dl>'+
   '<div class="ea-d-actions"><button type="button" class="ea-btn" data-links="choke:'+esc(k.name)+'">Legături →</button></div><div class="ea-mix"><i class="t"></i><i class="c"></i><i class="g"></i></div><canvas class="ea-spark" aria-label="Tranzite zilnice"></canvas><p class="ea-d-note">Estimări PortWatch din date AIS satelitare, publicate cu câteva zile întârziere. Linia punctată = media perioadei.</p>';
  const m=el.querySelectorAll('.ea-mix i');[[k.tankers,'#f0a94b'],[k.containers,'#7fc8ff'],[k.cargo,'#9aaba4']].forEach((p,j)=>{m[j].style.width=(100*(p[0]||0)/tot)+'%';m[j].style.background=p[1]});
  spark(el.querySelector('.ea-spark'),k.history);return;
 }
 if(it.type==='fire'&&DATA.fires[it.i].cell){const f=DATA.fires[it.i];el.innerHTML='<p class="ea-d-kicker">Zonă termică · NASA FIRMS</p><h2 class="ea-d-title">'+num(f.n,0)+' detecții</h2><dl class="ea-dl"><dt>Putere totală</dt><dd>'+num(f.sum,0)+' MW</dd><dt>Cea mai puternică</dt><dd>'+num(f.frp,1)+' MW</dd><dt>Ultima detecție</dt><dd>'+esc(dhm(f.t))+'</dd><dt>Zonă</dt><dd>celulă de '+num(DATA.firesMeta.gridDeg||.5,1)+'° în jurul '+num(f.lat,2)+'°, '+num(f.lon,2)+'°</dd><dt>Senzor</dt><dd>VIIRS NOAA-20, ultimele 24 h</dd></dl><p class="ea-d-note">Toate detecțiile din celulă sunt numărate; punctul e poziția lor medie. O anomalie termică poate fi incendiu de vegetație, flacără de gaz la sonde sau altă sursă fierbinte.</p>';return}
 if(it.type==='fire'){const f=DATA.fires[it.i];el.innerHTML='<p class="ea-d-kicker">Detecție termică · NASA FIRMS</p><h2 class="ea-d-title">'+num(f.frp,1)+' MW</h2><dl class="ea-dl"><dt>Ora detecției</dt><dd>'+esc(dhm(f.t))+'</dd><dt>Poziție</dt><dd>'+num(f.lat,3)+'°, '+num(f.lon,3)+'°</dd><dt>Senzor</dt><dd>VIIRS NOAA-20</dd></dl><p class="ea-d-note">O anomalie termică poate fi incendiu de vegetație, flacără industrială (gaz ars la sonde) sau altă sursă fierbinte. FRP = putere radiativă.</p>';return}
 if(it.type==='quake'){const q=DATA.quakes[it.i],al={green:'verde',yellow:'galben',orange:'portocaliu',red:'roșu'}[q.alert];el.innerHTML='<p class="ea-d-kicker">Cutremur · USGS</p><h2 class="ea-d-title">'+esc(q.place||'Cutremur')+'</h2><div class="ea-big">M'+num(q.mag,1)+'</div><p class="ea-d-note">'+esc(q.magType?'magnitudine '+q.magType:'magnitudine')+(q.type&&q.type!=='earthquake'?' · '+esc(q.type):'')+'</p><dl class="ea-dl"><dt>Ora (UTC)</dt><dd>'+esc(dhm(q.t))+'</dd><dt>Adâncime</dt><dd>'+num(q.dep,1)+' km</dd><dt>Poziție</dt><dd>'+num(q.lat,3)+'°, '+num(q.lon,3)+'°</dd><dt>Tsunami</dt><dd>'+(q.tsunami?'mesaj emis de USGS':'nu')+'</dd>'+(al?'<dt>Alertă PAGER</dt><dd>'+al+'</dd>':'')+'<dt>Importanță USGS</dt><dd>'+num(q.sig,0)+'</dd></dl>'+(q.id?'<p class="ea-d-note"><a href="https://earthquake.usgs.gov/earthquakes/eventpage/'+encodeURIComponent(q.id)+'" target="_blank" rel="noopener">Pagina evenimentului la USGS ↗</a></p>':'');return}
 if(it.type==='ship'){const s=DATA.ships[it.i];el.innerHTML='<p class="ea-d-kicker">Navă · AIS</p><h2 class="ea-d-title">Poziție AIS</h2><dl class="ea-dl"><dt>Recepție</dt><dd>'+esc(dhm(s.t))+'</dd><dt>Poziție</dt><dd>'+num(s.lat,3)+'°, '+num(s.lon,3)+'°</dd><dt>Viteză</dt><dd>'+(s.sog==null?'—':num(s.sog,1)+' noduri')+'</dd><dt>Curs</dt><dd>'+(s.cog==null?'—':num(s.cog,0)+'°')+'</dd><dt>Sursă</dt><dd>'+(s.src==='N'?'Kystverket · Norvegia (NLOD)':s.src==='B'?'Fintraffic · Finlanda (CC BY 4.0)':esc(DATA.shipsMeta&&DATA.shipsMeta.source||'—'))+'</dd></dl><p class="ea-d-note">'+esc(DATA.shipsMeta&&DATA.shipsMeta.coverage||'')+'. Fără identificatori de navă.</p>';return}
 if(it.type==='plane'){const s=DATA.planes[it.i];el.innerHTML='<p class="ea-d-kicker">Avion · ADS-B · '+esc(s.region||'')+'</p><h2 class="ea-d-title">'+num(s.alt,0)+' ft</h2><dl class="ea-dl"><dt>Recepție</dt><dd>'+esc(dhm(s.t))+'</dd><dt>Poziție</dt><dd>'+num(s.lat,3)+'°, '+num(s.lon,3)+'°</dd><dt>Direcție</dt><dd>'+(s.hdg==null?'—':num(s.hdg,0)+'°')+'</dd></dl><p class="ea-d-note">Eșantion periodic în jurul unor aeroporturi mari, nu trafic global. Fără identificatori.</p>';return}
}
function writeHash(){try{const it=S.sel;let h='';if(it&&it.type==='sat')h='sat='+DATA.sats[it.i].norad;else if(it&&it.type==='choke')h='cp='+encodeURIComponent(DATA.choke[it.i].name);W.history.replaceState(null,'',h?'#'+h:W.location.pathname+W.location.search)}catch(e){}}
function readHash(){const h=(W.location.hash||'').slice(1),m=h.split('=');if(m[0]==='sat'){const i=DATA.sats.findIndex(s=>s.norad===+m[1]);if(i>=0)return {type:'sat',i:i}}if(m[0]==='cp'){const i=DATA.choke.findIndex(k=>k.name===decodeURIComponent(m[1]||''));if(i>=0)return {type:'choke',i:i}}return null}
function hideHero(){const h=$('ea-hero');if(h)h.classList.add('hide')}
function notes(){
 const n=$('ea-note');if(n){const p=[];if(DATA.shipsMeta)p.push('Nave: instantaneu '+hm(Date.parse(DATA.shipsMeta.asOf))+' ('+(DATA.shipsMeta.coverage||'')+')');if(DATA.planesMeta)p.push('Avioane: instantaneu '+hm(Date.parse(DATA.planesMeta.asOf)));if(DATA.firesMeta)p.push('Incendii: ultimele 24 h, afișate până la ora aleasă');p.push('Sateliții și Soarele se mișcă odată cu timpul; restul rămân la ora publicării.');n.textContent=p.join(' · ')}
 const s=$('ea-sources');if(s){const r=DATA.satRaw;s.textContent='Surse: sateliți '+(r?r.source+', actualizat '+dhm(Date.parse(r.updatedAt)):'indisponibili')+' · imagini NASA Blue Marble și Black Marble 2016 (GIBS), zoom de oraș Sentinel-2 cloudless 2016 © EOX (CC BY 4.0, date Copernicus) · nave Fintraffic AIS · avioane adsb.lol · incendii NASA FIRMS · strâmtori IMF PortWatch · Nu este o recomandare de investiții.'}
}

/* ---------------- input ---------------- */
let drag=null,tip=null;
function pick(px,py){
 const w=size.w,h=size.h;let best=null,bd=12*12;
 const test=(v,it)=>{if(!visibleV(v))return;const p=project(v,w,h);if(!p)return;const d=(p.x-px)*(p.x-px)+(p.y-py)*(p.y-py);if(d<bd){bd=d;best=it}};
 if(S.layers.choke)DATA.choke.forEach((k,i)=>test(k.v,{type:'choke',i:i}));
 if(S.layers.sats)for(let i=0;i<DATA.sats.length;i++){if(!S.cats.has(DATA.sats[i].group))continue;test([satPos[i*3],satPos[i*3+1],satPos[i*3+2]],{type:'sat',i:i})}
 if(S.layers.fires)DATA.fires.forEach((f,i)=>{if(fireVisible(f))test(f.v,{type:'fire',i:i})});
 if(S.layers.quakes)DATA.quakes.forEach((q,i)=>{if(quakeVisible(q))test(q.v,{type:'quake',i:i})});
 if(S.layers.ships)DATA.ships.forEach((s,i)=>test(s.v,{type:'ship',i:i}));
 if(S.layers.planes)DATA.planes.forEach((s,i)=>test(s.v,{type:'plane',i:i}));
 return best;
}
function wire(){
 tip=$('ea-tip');const g=$('ea-globe');
 if(g){
  g.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,lat:cam.lat,lon:cam.lon,moved:false,id:e.pointerId};g.setPointerCapture&&g.setPointerCapture(e.pointerId);g.classList.add('drag');cam.tLat=null;cam.tLon=null;lastInteract=Date.now()});
  g.addEventListener('pointermove',e=>{const r=g.getBoundingClientRect();
   if(drag){const k=55/(size.h||600)*(cam.dist-1);const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>3){drag.moved=true;S.follow=false;hideHero()}cam.lon=drag.lon-dx*k;cam.lat=drag.lat+dy*k;lastInteract=Date.now();if(tip)tip.hidden=true;return}
   const it=pick(e.clientX-r.left,e.clientY-r.top);S.hover=it;
   if(tip){if(it){tip.innerHTML='<b>'+esc(itemName(it))+'</b>'+(it.type==='sat'?'<br>'+esc(DATA.sats[it.i].group)+' · '+num((Math.hypot(satPos[it.i*3],satPos[it.i*3+1],satPos[it.i*3+2])-1)*RE,0)+' km':it.type==='choke'?'<br>'+num(DATA.choke[it.i].value,0)+' tranzite · '+sgn(DATA.choke[it.i].change7d,1)+'% (7 zile)':'');tip.hidden=false;tip.style.left=Math.min(W.innerWidth-270,e.clientX+14)+'px';tip.style.top=(e.clientY+14)+'px'}else tip.hidden=true}
   g.style.cursor=it?'pointer':'grab'});
  const end=e=>{if(!drag)return;const r=g.getBoundingClientRect();if(!drag.moved){const it=pick(e.clientX-r.left,e.clientY-r.top);select(it,!!it&&it.type!=='sat')}drag=null;g.classList.remove('drag')};
  g.addEventListener('pointerup',end);g.addEventListener('pointercancel',()=>{drag=null;g.classList.remove('drag')});
  g.addEventListener('pointerleave',()=>{S.hover=null;if(tip)tip.hidden=true});
  g.addEventListener('wheel',e=>{e.preventDefault();cam.tDist=null;cam.dist=1+(cam.dist-1)*Math.exp(e.deltaY*.0012);lastInteract=Date.now();hideHero()},{passive:false});
 }
 const on=(id,f)=>{const e=$(id);if(e)e.addEventListener('click',f)};
 on('ea-zin',()=>zoomBy(1/1.6));on('ea-zout',()=>zoomBy(1.6));on('ea-home',()=>{select(null);flyTo(28,18,3.25)});
 on('ea-close',()=>select(null));on('ea-play',()=>setPlaying(!S.playing));
 on('ea-now',()=>{S.sim=Date.now();setSpeed(1)});
 D.querySelectorAll('[data-speed]').forEach(b=>b.addEventListener('click',()=>setSpeed(+b.getAttribute('data-speed'))));
 const sl=$('ea-slider');if(sl)sl.addEventListener('input',()=>{S.sim=Date.now()+(+sl.value)*6e4;setPlaying(false);satTime=-1});
 const q=$('ea-search');if(q)q.addEventListener('input',()=>{S.query=q.value;satList()});
 D.querySelectorAll('.ea-tab').forEach(t=>t.addEventListener('click',()=>{S.tab=t.getAttribute('data-tab');D.querySelectorAll('.ea-tab').forEach(x=>x.setAttribute('aria-selected',x===t?'true':'false'));D.querySelectorAll('.ea-pane').forEach(p=>{p.hidden=p.id!=='ea-pane-'+S.tab})}));
 D.addEventListener('keydown',e=>{const tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA')return;
  if(e.key==='Escape')select(null);else if(e.key==='+'||e.key==='=')zoomBy(1/1.6);else if(e.key==='-')zoomBy(1.6);
  else if(e.key==='ArrowLeft'){cam.lon-=8;lastInteract=Date.now()}else if(e.key==='ArrowRight'){cam.lon+=8;lastInteract=Date.now()}else if(e.key==='ArrowUp'){cam.lat+=6;lastInteract=Date.now()}else if(e.key==='ArrowDown'){cam.lat-=6;lastInteract=Date.now()}
  else if(e.key==='p'||e.key==='P')setPlaying(!S.playing)});
 D.addEventListener('visibilitychange',()=>{if(!D.hidden)W.requestAnimationFrame(frame)});
}

/* ---------------- data ---------------- */
function getJSON(url){const ctl=W.AbortController?new AbortController():null,to=setTimeout(()=>ctl&&ctl.abort(),20000);return W.fetch(url,{cache:'no-store',signal:ctl&&ctl.signal}).then(r=>{clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).catch(()=>null)}
function ingest(sat,mob,intel,fg,qk){
 DATA.intel=intel||null;DATA.mob=mob||null;
 if(sat&&Array.isArray(sat.sats)){DATA.satRaw=sat;DATA.sats=sat.sats.map(elements).filter(Boolean);DATA.sats.forEach(s=>s.rgb=hex(CCOL[s.group]||'#8a9a95'))}
 const sh=mob&&mob.feeds&&mob.feeds.ships;if(sh&&Array.isArray(sh.points)){DATA.shipsMeta=sh;DATA.ships=sh.points.filter(p=>isFinite(p[0])&&isFinite(p[1])).map(p=>({lon:+p[0],lat:+p[1],t:p[2]*1000,sog:p[3],cog:p[4],src:p[5],v:toV(+p[1],+p[0],1.003)}))}
 const ac=mob&&mob.feeds&&mob.feeds.aircraft;if(ac&&Array.isArray(ac.points)){DATA.planesMeta=ac;DATA.planes=ac.points.filter(p=>isFinite(p[0])&&isFinite(p[1])).map(p=>({lon:+p[0],lat:+p[1],t:p[2]*1000,alt:p[3],hdg:p[4],region:p[5],v:toV(+p[1],+p[0],1.004)}))}
 const fi=intel&&intel.feeds&&intel.feeds.orbit;if(fi&&Array.isArray(fi.points)){DATA.firesMeta=fi;DATA.fires=fi.points.filter(p=>isFinite(p[0])&&isFinite(p[1])&&isFinite(p[2])).map(p=>({lon:+p[0],lat:+p[1],frp:+p[2],t:Date.parse(p[3]),v:toV(+p[1],+p[0],1.002)})).filter(f=>isFinite(f.t))}
 if(fg&&Array.isArray(fg.cells)&&fg.cells.length&&(!fi||fg.asOf>=fi.asOf)){DATA.firesMeta=Object.assign({},fi||{},{source:fg.source,asOf:fg.asOf,value:fg.detections,frpMW:fg.frpMW,gridDeg:fg.gridDeg});DATA.fires=fg.cells.filter(c=>isFinite(c[0])&&isFinite(c[1])&&c[2]>0).map(c=>({lon:+c[0],lat:+c[1],n:+c[2],sum:+c[3],frp:+c[4],t:Date.parse(c[5]),cell:true,v:toV(+c[1],+c[0],1.002)})).filter(f=>isFinite(f.t))}
 if(qk&&Array.isArray(qk.events)){DATA.quakesMeta=qk;DATA.quakes=qk.events.filter(e=>isFinite(e[0])&&isFinite(e[1])&&isFinite(e[3])).map(e=>({lon:+e[0],lat:+e[1],dep:+e[2],mag:+e[3],t:Date.parse(e[4]),place:String(e[5]||''),tsunami:!!e[6],alert:e[7]||'',sig:+e[8]||0,id:String(e[9]||''),magType:String(e[10]||''),type:String(e[11]||''),v:toV(+e[1],+e[0],1.0025)})).filter(q=>isFinite(q.t))}
 const ck=intel&&intel.feeds&&intel.feeds.chokepoints;if(ck&&Array.isArray(ck.items)){DATA.chokeMeta=ck;DATA.choke=ck.items.filter(k=>CHOKE[k.name]).map(k=>{const c=CHOKE[k.name];return {name:k.name,short:k.name.replace(/ (Strait|Canal|Channel|Passage)$/,''),value:+k.value,change7d:+k.change7d,asOf:k.asOf,tankers:k.tankers,containers:k.containers,cargo:k.cargo,history:k.history||[],lon:c[0],lat:c[1],v:toV(c[1],c[0],1.004)}})}
}
function start(sat,mob,intel,fg,qk){
 ingest(sat,mob,intel,fg,qk);satTime=-1;statKey='';updateSats();
 layerChips();catChips();satList();chokeList();fireList();quakeList();notes();
 let it=readHash();if(!it&&(W.innerWidth||1200)>900){const iss=DATA.sats.findIndex(s=>s.norad===25544);if(iss>=0)it={type:'sat',i:iss}}
 if(it){S.sel=it;const dr=$('ea-drawer');if(dr)dr.hidden=false;detail(true)}
 HOOKS.ready.forEach(f=>{try{f(api)}catch(e){}});
}
function upgradeSats(full){
 if(!full||!Array.isArray(full.sats)||full.sats.length<=DATA.sats.length)return;
 const norad=it=>it&&it.type==='sat'&&DATA.sats[it.i]?DATA.sats[it.i].norad:null,ks=norad(S.sel),kh=norad(S.hover);
 DATA.satRaw=full;DATA.sats=full.sats.map(elements).filter(Boolean);DATA.sats.forEach(s=>s.rgb=hex(CCOL[s.group]||'#8a9a95'));
 const back=(it,k)=>{if(!it||it.type!=='sat')return it;const i=DATA.sats.findIndex(s=>s.norad===k);return i>=0?{type:'sat',i:i}:null};
 S.sel=back(S.sel,ks);S.hover=back(S.hover,kh);
 satTime=-1;statKey='';updateSats();layerChips();catChips();satList();notes();dirty=true;
}
function screen(v){return visibleV(v)?project(v,size.w,size.h):null}
function focusKey(type,key){let i=-1;if(type==='sat')i=DATA.sats.findIndex(s=>s.norad===+key);else if(type==='choke')i=DATA.choke.findIndex(k=>k.name===key);else if(type==='fire')i=+key;else if(type==='quake')i=DATA.quakes.findIndex(q=>q.id===key);if(i>=0&&(type!=='fire'||DATA.fires[i])){select({type:type,i:i},true);return true}return false}
const api={elements:elements,screen:screen,focusKey:focusKey,flyTo:flyTo,hideHero:hideHero,onOverlay:f=>HOOKS.over.push(f),onReady:f=>{HOOKS.ready.push(f);if(DATA.intel||DATA.sats.length)f(api)},eci:eci,ecef:ecef,geodetic:geodetic,gmst:gmst,subsolar:subsolar,satState:satState,nextPass:nextPass,elevation:elevation,toV:toV,state:S,data:DATA,cam:cam,ingest:ingest,select:select,OBS:OBS};
W.ZafaEarth=api;
function boot(){
 const ok=initGL();wire();resize();
 if(!W.fetch){notes();return}
 /* The ~950 core satellites (stations, navigation, weather, science, geostationary) arrive first; the large constellations follow. */
 Promise.all([getJSON('./data/satellites_core.json').then(j=>j&&Array.isArray(j.sats)&&j.sats.length?j:getJSON('./data/satellites.json')),getJSON('./data/mobility.json'),getJSON('./data/intelligence.json'),getJSON('./data/fires.json'),getJSON('./data/quakes.json')]).then(r=>{start(r[0],r[1],r[2],r[3],r[4]);W.requestAnimationFrame(frame);if(r[0]&&r[0].partial)getJSON('./data/satellites.json').then(upgradeSats)});
 W.addEventListener('resize',()=>{dirty=true});
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
