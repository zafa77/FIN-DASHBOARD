(()=>{
'use strict';
const feed=window.ZafaCFD;if(!feed?.status?.().privateMode)return;
const $=id=>document.getElementById(id),panel=$('zq-private-chart'),plot=$('zq-private-plot'),meta=$('zq-private-meta'),hover=$('zq-private-hover'),select=$('zq-private-range');
if(!panel||!plot||!select)return;
panel.hidden=false;if($('zq-tv-chart'))$('zq-tv-chart').hidden=true;
const NS='http://www.w3.org/2000/svg',format=v=>Number(v).toLocaleString('ro-RO',{minimumFractionDigits:2,maximumFractionDigits:2}),time=t=>new Intl.DateTimeFormat('ro-RO',{timeZone:'Europe/Bucharest',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
function el(tag,attrs,parent){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n}
function txt(svg,x,y,t,align='start'){const n=el('text',{x,y,fill:'#96a7b9','font-size':11,'text-anchor':align},svg);n.textContent=t;return n}
function render(){
 const payload=feed.chartData(),bars=(payload?.bars||[]).slice(-Number(select.value));plot.replaceChildren();hover.textContent='Selectează o lumânare pentru OHLC.';
 if(!bars.length){meta.textContent='Date CFD indisponibile.';return}
 const last=bars.at(-1),age=(Date.now()-last[0]-300000)/60000;
 meta.textContent='Ultima bară închisă: '+time(last[0]+300000)+' RO · '+(age>=0&&age<=7?'recentă':'veche')+' · '+payload.marketStatus;
 const W=1000,H=270,L=64,R=16,T=12,B=26,lo=Math.min(...bars.map(b=>b[3])),hi=Math.max(...bars.map(b=>b[2])),pad=Math.max((hi-lo)*.08,.01),min=lo-pad,max=hi+pad;
 const X=i=>L+(i+.5)*(W-L-R)/bars.length,Y=v=>T+(max-v)/(max-min)*(H-T-B);
 const svg=el('svg',{viewBox:'0 0 '+W+' '+H,width:'100%',role:'img','aria-label':'Lumânări NAS100 CFD M5, date private'},plot);
 for(let i=0;i<5;i++){const v=min+(max-min)*i/4,y=Y(v);el('line',{x1:L,x2:W-R,y1:y,y2:y,stroke:'#293541','stroke-width':.8},svg);txt(svg,L-6,y+4,format(v),'end')}
 const bw=Math.max(1,Math.min(11,(W-L-R)/bars.length*.66));bars.forEach((b,i)=>{const [t,o,h,l,c]=b,x=X(i),color=c>=o?'#57c7a6':'#e77b83';el('line',{x1:x,x2:x,y1:Y(h),y2:Y(l),stroke:color,'stroke-width':1},svg);el('rect',{x:x-bw/2,y:Math.min(Y(o),Y(c)),width:bw,height:Math.max(1,Math.abs(Y(o)-Y(c))),fill:color},svg);if(i===0||i===bars.length-1||i%Math.max(1,Math.round(bars.length/5))===0)txt(svg,x,H-7,time(t).slice(-5),'middle')});
 const cursor=el('line',{x1:0,x2:0,y1:T,y2:H-B,stroke:'#91b8e4','stroke-dasharray':'4 4',visibility:'hidden'},svg);
 const show=i=>{const b=bars[i];cursor.setAttribute('x1',X(i));cursor.setAttribute('x2',X(i));cursor.setAttribute('visibility','visible');hover.textContent=time(b[0])+' RO · O '+format(b[1])+' · H '+format(b[2])+' · L '+format(b[3])+' · C '+format(b[4])};
 let idx=bars.length-1;svg.tabIndex=0;
 svg.addEventListener('pointermove',e=>{const r=svg.getBoundingClientRect();if(!r.width)return;idx=Math.max(0,Math.min(bars.length-1,Math.floor(((e.clientX-r.left)*W/r.width-L)/(W-L-R)*bars.length)));show(idx)});
 svg.addEventListener('pointerleave',()=>cursor.setAttribute('visibility','hidden'));
 svg.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();idx=Math.max(0,Math.min(bars.length-1,idx+(e.key==='ArrowRight'?1:-1)));show(idx)});
}
select.addEventListener('change',render);window.addEventListener('zafa-cfd-update',render);render();
})();
