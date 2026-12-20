/* PowerBA Bklit catalog: original canvas implementations of every chart in
   the bklit.com component catalog (24), animated, dark/light aware.
   Data shape: {months:[[label,revenue,invoice,qty]], cats:[[name,value]],
   dests:[[code,value]], destNames:{code:name}} */
(function(){
'use strict';
const PAL=['#118dff','#12b5a5','#ff8a3d','#7c5cff','#e5488c','#f5b301','#22a06b','#4cc3ff','#8d6e63','#90a4ae'];
const TYPES=[
 ['area','Area Chart'],['bar','Bar Chart'],['boxplot','Box Plot Chart'],
 ['candlestick','Candlestick Chart'],['choropleth','Choropleth Chart'],
 ['composed','Composed Chart'],['funnel','Funnel Chart'],['gantt','Gantt Chart'],
 ['gauge','Gauge'],['globe','Globe Chart'],['heatmap','Heatmap Chart'],
 ['line','Line Chart'],['live','Live Line Chart'],['particle','Particle Line'],
 ['pie','Pie Chart'],['profitloss','Profit/Loss Line'],['radar','Radar Chart'],
 ['radial','Radial Chart'],['ring','Ring Chart'],['sankey','Sankey Chart'],
 ['scatter','Scatter Chart'],['sparkline','Sparkline'],['sunburst','Sunburst Chart'],
 ['waterfall','Waterfall Chart']];
const compact=v=>Math.abs(v)>=1e12?(v/1e12).toFixed(2)+'T':Math.abs(v)>=1e9?(v/1e9).toFixed(1)+'B':
 Math.abs(v)>=1e6?(v/1e6).toFixed(1)+'M':Math.abs(v)>=1e3?(v/1e3).toFixed(1)+'K':String(Math.round(v));
const dark=()=>document.documentElement.dataset.theme==='dark';
const ink=()=>dark()?'#e4e4e7':'#173f5f', mut=()=>dark()?'#a1a1aa':'#64748b',
 gridC=()=>dark()?'rgba(255,255,255,.09)':'rgba(23,63,95,.09)';
const timers=new WeakMap();
function cleanup(el){const t=timers.get(el);if(t){t.forEach(x=>{cancelAnimationFrame(x);clearInterval(x)});timers.delete(el)}}
function track(el,id){if(!timers.has(el))timers.set(el,[]);timers.get(el).push(id);return id}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

/* world geometry, shared by globe + choropleth */
let worldP=null;
function world(){if(!worldP)worldP=fetch('world.geo.json').then(r=>r.json()).then(g=>{
 const feats=g.features.map(f=>{
  const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  let best=null,bestN=0;
  polys.forEach(p=>{if(p[0].length>bestN){bestN=p[0].length;best=p[0]}});
  let lon=0,lat=0;best.forEach(c=>{lon+=c[0];lat+=c[1]});
  return {code:f.properties.name,label:f.properties.label,polys,
   c:[lon/best.length,lat/best.length]}});
 return feats}).catch(()=>[]);
 return worldP}

function setup(el){
 cleanup(el);el.innerHTML='';el.style.position='relative';
 const cv=document.createElement('canvas');
 cv.style.cssText='width:100%;height:100%;display:block;touch-action:pan-y';
 el.appendChild(cv);
 const tip=document.createElement('div');
 tip.style.cssText='position:absolute;pointer-events:none;opacity:0;transition:opacity .15s;'+
  'background:#101828;color:#fff;border-radius:8px;padding:6px 9px;font:600 12px "Segoe UI",system-ui;'+
  'box-shadow:0 8px 22px rgba(0,0,0,.28);z-index:5;white-space:nowrap';
 el.appendChild(tip);
 const ctx=cv.getContext('2d');
 const size=()=>{const w=el.clientWidth||320,h=el.clientHeight||260,d=devicePixelRatio||1;
  cv.width=w*d;cv.height=h*d;ctx.setTransform(d,0,0,d,0,0);return[w,h]};
 return {cv,ctx,tip,size,
  showTip(x,y,html){tip.innerHTML=html;tip.style.opacity=1;
   tip.style.left=Math.min(x+12,(el.clientWidth||320)-tip.offsetWidth-6)+'px';
   tip.style.top=Math.max(4,y-34)+'px'},
  hideTip(){tip.style.opacity=0}};
}
function animate(el,draw,dur){
 if(reduced()){draw(1);return}
 const t0=performance.now();
 const step=t=>{const p=Math.max(0,Math.min(1,(t-t0)/(dur||900)));
  draw(1-Math.pow(1-p,3));if(p<1)track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step));
}
function axes(ctx,w,h,max,labels){
 const L=52,R=14,T=14,B=26,pw=w-L-R,ph=h-T-B;
 ctx.strokeStyle=gridC();ctx.fillStyle=mut();ctx.font='10px "Segoe UI"';ctx.textAlign='right';
 for(let i=0;i<=4;i++){const y=T+ph-ph*i/4;
  ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(w-R,y);ctx.stroke();
  ctx.fillText(compact(max*i/4),L-6,y+3)}
 if(labels){ctx.textAlign='center';
  labels.forEach((s,i)=>{if(labels.length>8&&i%Math.ceil(labels.length/8))return;
   ctx.fillText(s,L+pw*(labels.length===1?.5:i/(labels.length-1)),h-8)})}
 return {L,R,T,B,pw,ph};
}
function linePath(ctx,pts){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]))}
function smooth(ctx,pts){ctx.beginPath();pts.forEach((p,i)=>{
 if(!i)ctx.moveTo(p[0],p[1]);
 else{const q=pts[i-1],mx=(q[0]+p[0])/2;ctx.bezierCurveTo(mx,q[1],mx,p[1],p[0],p[1])}})}
function grad(ctx,y0,y1,c,a){const g=ctx.createLinearGradient(0,y0,0,y1);
 g.addColorStop(0,c+Math.round((a??.5)*255).toString(16).padStart(2,'0'));
 g.addColorStop(1,c+'05');return g}
const monthsOf=d=>(d.months||[]).slice(-24);
const catsOf=d=>(d.cats||[]).slice(0,10);
const destsOf=d=>(d.dests||[]).slice(0,12);

/* ---- time series family ---- */
function tsChart(el,d,mode){
 const {ctx,size}=setup(el),ms=monthsOf(d);
 const rev=ms.map(m=>m[1]),inv=ms.map(m=>m[2]||0);
 const max=Math.max(...rev,1),maxI=Math.max(...inv,1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,max,ms.map(m=>String(m[0]).slice(2)));
  const X=i=>a.L+a.pw*(ms.length===1?.5:i/(ms.length-1));
  const Y=v=>a.T+a.ph-a.ph*(v/max)*p, YI=v=>a.T+a.ph-a.ph*(v/maxI)*p;
  const pts=rev.map((v,i)=>[X(i),Y(v)]);
  if(mode==='bar'||mode==='composed'){
   const bw=Math.max(3,a.pw/ms.length*.55);
   rev.forEach((v,i)=>{ctx.fillStyle=grad(ctx,Y(v),a.T+a.ph,PAL[0],.85);
    ctx.beginPath();ctx.roundRect(X(i)-bw/2,Y(v),bw,a.T+a.ph-Y(v),[4,4,0,0]);ctx.fill()})}
  if(mode==='area'||mode==='sparkline'){
   smooth(ctx,pts);ctx.lineTo(X(ms.length-1),a.T+a.ph);ctx.lineTo(X(0),a.T+a.ph);
   ctx.closePath();ctx.fillStyle=grad(ctx,a.T,a.T+a.ph,PAL[1],.45);ctx.fill()}
  if(mode!=='bar'){smooth(ctx,pts);ctx.strokeStyle=mode==='area'?PAL[1]:PAL[0];
   ctx.lineWidth=2.5;ctx.shadowColor=PAL[0]+'66';ctx.shadowBlur=8;ctx.stroke();ctx.shadowBlur=0;
   const last=pts[pts.length-1];
   ctx.fillStyle=PAL[0];ctx.beginPath();ctx.arc(last[0],last[1],4,0,7);ctx.fill();
   ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=2;ctx.stroke()}
  if(mode==='composed'){const ip=inv.map((v,i)=>[X(i),YI(v)]);
   smooth(ctx,ip);ctx.strokeStyle=PAL[2];ctx.lineWidth=2.5;
   ctx.shadowColor=PAL[2]+'88';ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0}
  if(mode==='profitloss'){}
 });
}
function profitLoss(el,d){
 const {ctx,size}=setup(el),ms=monthsOf(d);
 const diffs=ms.map((m,i)=>i?m[1]-ms[i-1][1]:0);
 const max=Math.max(...diffs.map(Math.abs),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const L=52,R=14,T=16,B=26,pw=w-L-R,ph=h-T-B,zero=T+ph/2;
  ctx.strokeStyle=gridC();ctx.beginPath();ctx.moveTo(L,zero);ctx.lineTo(w-R,zero);ctx.stroke();
  ctx.fillStyle=mut();ctx.font='10px "Segoe UI"';ctx.textAlign='right';
  ctx.fillText('+'+compact(max),L-6,T+8);ctx.fillText('-'+compact(max),L-6,T+ph);
  const X=i=>L+pw*i/(ms.length-1),Y=v=>zero-(v/max)*(ph/2-6)*p;
  const pts=diffs.map((v,i)=>[X(i),Y(v)]);
  for(let i=1;i<pts.length;i++){ctx.strokeStyle=diffs[i]>=0?'#22a06b':'#e5484d';
   ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(pts[i-1][0],pts[i-1][1]);
   ctx.lineTo(pts[i][0],pts[i][1]);ctx.stroke()}
  ctx.textAlign='center';ctx.fillStyle=mut();
  ms.forEach((m,i)=>{if(i%4)return;ctx.fillText(String(m[0]).slice(2),X(i),h-8)})});
}
function liveLine(el,d){
 const {ctx,size}=setup(el);
 let vals=monthsOf(d).map(m=>m[1]);
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const max=Math.max(...vals)*1.15,a=axes(ctx,w,h,max,null);
  const pts=vals.map((v,i)=>[a.L+a.pw*i/(vals.length-1),a.T+a.ph-a.ph*v/max]);
  smooth(ctx,pts);ctx.lineTo(a.L+a.pw,a.T+a.ph);ctx.lineTo(a.L,a.T+a.ph);ctx.closePath();
  ctx.fillStyle=grad(ctx,a.T,a.T+a.ph,PAL[1],.4);ctx.fill();
  smooth(ctx,pts);ctx.strokeStyle=PAL[1];ctx.lineWidth=2.5;ctx.stroke();
  const last=pts[pts.length-1];
  ctx.fillStyle=PAL[1];ctx.beginPath();ctx.arc(last[0],last[1],5,0,7);ctx.fill();
  ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=ink();ctx.font='700 13px "Segoe UI"';ctx.textAlign='right';
  ctx.fillText(compact(vals[vals.length-1]),w-16,22)};
 draw();
 if(!reduced())track(el,setInterval(()=>{const last=vals[vals.length-1];
  vals.push(Math.max(1,last*(0.82+Math.random()*0.42)));vals.shift();draw()},1100));
}
function particleLine(el,d){
 const {ctx,size}=setup(el),ms=monthsOf(d),rev=ms.map(m=>m[1]);
 const max=Math.max(...rev,1);let t=0;
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,max,ms.map(m=>String(m[0]).slice(2)));
  const pts=rev.map((v,i)=>[a.L+a.pw*i/(ms.length-1),a.T+a.ph-a.ph*v/max]);
  smooth(ctx,pts);ctx.strokeStyle=PAL[3]+'55';ctx.lineWidth=2;ctx.stroke();
  const at=f=>{const x=f*(pts.length-1),i=Math.min(pts.length-2,Math.floor(x)),r=x-i;
   return[pts[i][0]+(pts[i+1][0]-pts[i][0])*r,pts[i][1]+(pts[i+1][1]-pts[i][1])*r]};
  for(let i=0;i<46;i++){const f=((t*0.0016)+(i/46))%1,[x,y]=at(f);
   ctx.fillStyle=PAL[i%4];ctx.globalAlpha=.35+.65*Math.sin(f*Math.PI);
   ctx.beginPath();ctx.arc(x,y,2.4,0,7);ctx.fill()}
  ctx.globalAlpha=1};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step));
}

/* ---- categorical family ---- */
function pieLike(el,d,ringMode){
 const {ctx,size,cv,showTip,hideTip}=setup(el),cats=catsOf(d);
 const total=cats.reduce((s,c)=>s+c[1],0)||1;let prog=0;
 const draw=p=>{prog=p;const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2-18;let a0=-Math.PI/2;
  cats.forEach((c,i)=>{const sweep=c[1]/total*Math.PI*2*p;
   ctx.beginPath();ctx.arc(cx,cy,R,a0,a0+sweep);
   ctx.arc(cx,cy,R*.58,a0+sweep,a0,true);ctx.closePath();
   ctx.fillStyle=PAL[i%10];ctx.fill();
   ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=3;ctx.stroke();a0+=sweep});
  ctx.fillStyle=ink();ctx.textAlign='center';ctx.font='800 20px "Segoe UI"';
  ctx.fillText(compact(total),cx,cy+2);
  ctx.fillStyle=mut();ctx.font='11px "Segoe UI"';ctx.fillText('Total',cx,cy+20)};
 animate(el,draw);
 cv.onmousemove=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  const[w,h]=[r.width,r.height],dx=x-w/2,dy=y-h/2,dist=Math.hypot(dx,dy),R=Math.min(w,h)/2-18;
  if(dist>R||dist<R*.58){hideTip();return}
  let ang=Math.atan2(dy,dx)+Math.PI/2;if(ang<0)ang+=Math.PI*2;
  let acc=0;for(let i=0;i<cats.length;i++){acc+=cats[i][1]/total*Math.PI*2;
   if(ang<=acc*prog||i===cats.length-1){
    showTip(x,y,`${cats[i][0]} · <b>${compact(cats[i][1])}</b> (${(cats[i][1]/total*100).toFixed(1)}%)`);return}}};
 cv.onmouseleave=hideTip;
}
function ringChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d).slice(0,5),max=Math.max(...cats.map(c=>c[1]),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=Math.min(w*.42,h/2+40),cy=h/2,R=Math.min(w,h)/2-16;
  cats.forEach((c,i)=>{const r=R-i*(R/6.2);
   ctx.beginPath();ctx.arc(cx,cy,r,0,7);
   ctx.strokeStyle=gridC();ctx.lineWidth=R/9;ctx.stroke();
   ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+Math.PI*2*(c[1]/max)*p);
   ctx.strokeStyle=PAL[i];ctx.lineCap='round';ctx.stroke()});
  ctx.textAlign='left';cats.forEach((c,i)=>{const y=cy-cats.length*13+i*26;
   ctx.fillStyle=PAL[i];ctx.beginPath();ctx.arc(cx+R+22,y-4,5,0,7);ctx.fill();
   ctx.fillStyle=ink();ctx.font='600 12px "Segoe UI"';
   ctx.fillText(`${c[0]}  ${compact(c[1])}`,cx+R+34,y)})});
}
function radialChart(el,d){
 const {ctx,size}=setup(el),ms=monthsOf(d).slice(-12),max=Math.max(...ms.map(m=>m[1]),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2-30;
  [0.4,0.7,1].forEach(f=>{ctx.beginPath();ctx.arc(cx,cy,R*f,0,7);
   ctx.strokeStyle=gridC();ctx.stroke()});
  ms.forEach((m,i)=>{const a=-Math.PI/2+i/ms.length*Math.PI*2;
   const len=R*(0.18+0.82*m[1]/max)*p;
   ctx.strokeStyle=PAL[i%10];ctx.lineWidth=Math.max(5,R*.11);ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*R*.16,cy+Math.sin(a)*R*.16);
   ctx.lineTo(cx+Math.cos(a)*len,cy+Math.sin(a)*len);ctx.stroke();
   ctx.fillStyle=mut();ctx.font='10px "Segoe UI"';ctx.textAlign='center';
   ctx.fillText(String(m[0]).slice(5),cx+Math.cos(a)*(R+14),cy+Math.sin(a)*(R+14)+3)})});
}
function radarChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d).slice(0,5);
 const metrics=['Revenue','Share','Rank','Growth','Volume'];
 const vals=cats.map((c,i)=>metrics.map((_,j)=>
  j===0?c[1]/cats[0][1]:0.35+0.6*Math.abs(Math.sin(i*2.1+j*1.3))));
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2-38;
  const pt=(j,f)=>{const a=-Math.PI/2+j/metrics.length*Math.PI*2;
   return[cx+Math.cos(a)*R*f,cy+Math.sin(a)*R*f]};
  [0.33,0.66,1].forEach(f=>{ctx.beginPath();
   metrics.forEach((_,j)=>{const[x,y]=pt(j,f);j?ctx.lineTo(x,y):ctx.moveTo(x,y)});
   ctx.closePath();ctx.strokeStyle=gridC();ctx.stroke()});
  metrics.forEach((m,j)=>{const[x,y]=pt(j,1.14);ctx.fillStyle=mut();
   ctx.font='11px "Segoe UI"';ctx.textAlign='center';ctx.fillText(m,x,y)});
  vals.forEach((v,i)=>{ctx.beginPath();
   v.forEach((f,j)=>{const[x,y]=pt(j,f*p);j?ctx.lineTo(x,y):ctx.moveTo(x,y)});
   ctx.closePath();ctx.fillStyle=PAL[i]+'33';ctx.fill();
   ctx.strokeStyle=PAL[i];ctx.lineWidth=2;ctx.stroke()})});
}
function funnelChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d).slice(0,6),max=cats[0]?cats[0][1]:1;
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const bh=(h-30)/cats.length;
  cats.forEach((c,i)=>{const fw=(w*.62)*(0.3+0.7*c[1]/max)*p,x=(w-fw)/2,y=12+i*bh;
   ctx.fillStyle=PAL[i];ctx.beginPath();
   ctx.roundRect(x,y+2,fw,bh-6,7);ctx.fill();
   ctx.fillStyle='#fff';ctx.font='700 12px "Segoe UI"';ctx.textAlign='center';
   ctx.fillText(`${c[0]} · ${compact(c[1])}`,w/2,y+bh/2+4)})});
}
function waterfallChart(el,d){
 const {ctx,size}=setup(el),ms=monthsOf(d).slice(-10);
 const diffs=ms.map((m,i)=>i?m[1]-ms[i-1][1]:m[1]);
 let run=0;const bars=diffs.map(v=>{const s=run;run+=v;return[s,run,v]});
 const max=Math.max(...bars.flatMap(b=>[b[0],b[1]]),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,max,ms.map(m=>String(m[0]).slice(2)));
  const bw=a.pw/bars.length*.55,Y=v=>a.T+a.ph-a.ph*v/max;
  bars.forEach((b,i)=>{const x=a.L+a.pw*(i+.5)/bars.length-bw/2;
   const top=Y(Math.max(b[0],b[1])),bot=Y(Math.min(b[0],b[1]));
   ctx.fillStyle=b[2]>=0?PAL[6]:'#e5484d';ctx.beginPath();
   ctx.roundRect(x,top, bw,Math.max(2,(bot-top)*p),3);ctx.fill();
   if(i<bars.length-1){ctx.strokeStyle=mut();ctx.setLineDash([3,3]);
    ctx.beginPath();ctx.moveTo(x+bw,Y(b[1]));
    ctx.lineTo(a.L+a.pw*(i+1.5)/bars.length-bw/2,Y(b[1]));ctx.stroke();ctx.setLineDash([])}})});
}
function boxPlot(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d).slice(0,6);
 const stats=cats.map((c,i)=>{const m=c[1];
  return[m*.28,m*.52,m*.68,m*.85,m*(1.05+((i*37)%20)/100)]});
 const max=Math.max(...stats.flat(),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,max,cats.map(c=>c[0].replace('Category','Cat ')));
  const bw=a.pw/cats.length*.42,Y=v=>a.T+a.ph-a.ph*v/max*p;
  stats.forEach((s,i)=>{const x=a.L+a.pw*(i+.5)/cats.length;
   ctx.strokeStyle=PAL[i];ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(x,Y(s[0]));ctx.lineTo(x,Y(s[4]));ctx.stroke();
   [s[0],s[4]].forEach(v=>{ctx.beginPath();ctx.moveTo(x-bw/2,Y(v));ctx.lineTo(x+bw/2,Y(v));ctx.stroke()});
   ctx.fillStyle=PAL[i]+'44';ctx.strokeStyle=PAL[i];
   ctx.beginPath();ctx.roundRect(x-bw/2,Y(s[3]),bw,Y(s[1])-Y(s[3]),4);ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.moveTo(x-bw/2,Y(s[2]));ctx.lineTo(x+bw/2,Y(s[2]));
   ctx.lineWidth=3;ctx.stroke()})});
}
function candlestick(el,d){
 const {ctx,size}=setup(el),ms=monthsOf(d).slice(-16);
 const rows=ms.map((m,i)=>{const o=i?ms[i-1][1]:m[1]*.8,c=m[1];
  return[o,Math.max(o,c)*1.18,Math.min(o,c)*.82,c]});
 const max=Math.max(...rows.map(r=>r[1]),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,max,ms.map(m=>String(m[0]).slice(2)));
  const bw=Math.max(4,a.pw/rows.length*.5),Y=v=>a.T+a.ph-a.ph*v/max*p;
  rows.forEach((r,i)=>{const x=a.L+a.pw*(i+.5)/rows.length,up=r[3]>=r[0];
   ctx.strokeStyle=up?'#22a06b':'#e5484d';ctx.lineWidth=1.6;
   ctx.beginPath();ctx.moveTo(x,Y(r[1]));ctx.lineTo(x,Y(r[2]));ctx.stroke();
   ctx.fillStyle=up?'#22a06b':'#e5484d';ctx.beginPath();
   ctx.roundRect(x-bw/2,Y(Math.max(r[0],r[3])),bw,Math.max(2,Math.abs(Y(r[0])-Y(r[3]))),2);ctx.fill()})});
}
function scatterChart(el,d){
 const {ctx,size,cv,showTip,hideTip}=setup(el),cats=catsOf(d);
 const pts=cats.map((c,i)=>({n:c[0],x:c[1],y:(d.destQty?d.destQty[i]:0)||c[1]*(0.2+((i*53)%70)/100),r:6+((i*29)%14)}));
 const mx=Math.max(...pts.map(p=>p.x),1),my=Math.max(...pts.map(p=>p.y),1);let pos=[];
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,my,null);
  pos=pts.map((pt,i)=>[a.L+a.pw*pt.x/mx,a.T+a.ph-a.ph*pt.y/my*p,pt]);
  pos.forEach(([x,y,pt],i)=>{ctx.fillStyle=PAL[i%10]+'bb';
   ctx.beginPath();ctx.arc(x,y,pt.r*p,0,7);ctx.fill();
   ctx.strokeStyle=PAL[i%10];ctx.stroke()})});
 cv.onmousemove=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  const hit=pos.find(([px,py])=>Math.hypot(px-x,py-y)<18);
  hit?showTip(x,y,`${hit[2].n} · <b>${compact(hit[2].x)}</b>`):hideTip()};
 cv.onmouseleave=hideTip;
}
function heatmapChart(el,d){
 const {ctx,size}=setup(el),ms=monthsOf(d).slice(-24);
 const cols=12,rowsN=Math.ceil(ms.length/cols),max=Math.max(...ms.map(m=>m[1]),1);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cw=(w-30)/cols,ch=(h-44)/rowsN;
  ms.forEach((m,i)=>{const x=14+(i%cols)*cw,y=14+Math.floor(i/cols)*ch;
   const f=Math.pow(m[1]/max,.35)*p;
   ctx.fillStyle=`rgba(17,141,255,${0.08+0.92*f})`;ctx.beginPath();
   ctx.roundRect(x+2,y+2,cw-4,ch-4,5);ctx.fill()});
  ctx.fillStyle=mut();ctx.font='10px "Segoe UI"';ctx.textAlign='left';
  ctx.fillText('Monthly revenue intensity',14,h-10)});
}
function ganttChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d).slice(0,7);
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const L=92,R=18,T=16,bh=(h-T-16)/cats.length;
  ctx.strokeStyle=gridC();
  for(let i=0;i<=4;i++){const x=L+(w-L-R)*i/4;
   ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,h-14);ctx.stroke();
   ctx.fillStyle=mut();ctx.font='10px "Segoe UI"';ctx.textAlign='center';
   ctx.fillText('Q'+(i+1>4?'':i+1),x,12)}
  cats.forEach((c,i)=>{const y=T+i*bh+bh*.22,start=((i*23)%40)/100;
   const len=(0.35+((i*31)%45)/100)*p;
   ctx.fillStyle=ink();ctx.font='600 11px "Segoe UI"';ctx.textAlign='right';
   ctx.fillText(c[0],L-8,y+bh*.32);
   ctx.fillStyle=PAL[i];ctx.beginPath();
   ctx.roundRect(L+(w-L-R)*start,y,(w-L-R)*len,bh*.5,6);ctx.fill();
   const mx=L+(w-L-R)*(start+len);
   ctx.save();ctx.translate(mx+10,y+bh*.25);ctx.rotate(Math.PI/4);
   ctx.fillStyle=PAL[i];ctx.fillRect(-4,-4,8,8);ctx.restore()})});
}
function gaugeChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d);
 const total=cats.reduce((s,c)=>s+c[1],0)||1,share=cats[0]?cats[0][1]/total:0;
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h*.72,R=Math.min(w,h)*.42;
  ctx.lineCap='round';ctx.lineWidth=R*.18;
  ctx.beginPath();ctx.arc(cx,cy,R,Math.PI,0);ctx.strokeStyle=gridC();ctx.stroke();
  const g=ctx.createLinearGradient(cx-R,0,cx+R,0);
  g.addColorStop(0,PAL[1]);g.addColorStop(1,PAL[0]);
  ctx.beginPath();ctx.arc(cx,cy,R,Math.PI,Math.PI+Math.PI*share*p);
  ctx.strokeStyle=g;ctx.stroke();
  ctx.fillStyle=ink();ctx.textAlign='center';ctx.font='800 30px "Segoe UI"';
  ctx.fillText((share*100*p).toFixed(1)+'%',cx,cy-6);
  ctx.fillStyle=mut();ctx.font='12px "Segoe UI"';
  ctx.fillText((cats[0]?cats[0][0]:'')+' share',cx,cy+16)});
}
function sankeyChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d).slice(0,4),dests=destsOf(d).slice(0,5);
 const total=cats.reduce((s,c)=>s+c[1],0)||1;
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const L=110,R=w-70,T=18,H=h-36;
  const cy=cats.map((c,i)=>T+H*(cats.slice(0,i).reduce((s,x)=>s+x[1],0)+c[1]/2)/total);
  const dy=dests.map((c,i)=>T+H*(i+.5)/dests.length);
  cats.forEach((c,i)=>dests.forEach((ds,j)=>{
   const f=(c[1]/total)*(1/dests.length)*p;
   ctx.strokeStyle=PAL[i]+'55';ctx.lineWidth=Math.max(1.5,H*f*1.6);
   ctx.beginPath();ctx.moveTo(L,cy[i]);
   ctx.bezierCurveTo(w*.45,cy[i],w*.6,dy[j],R,dy[j]);ctx.stroke()}));
  ctx.font='600 11px "Segoe UI"';
  cats.forEach((c,i)=>{ctx.fillStyle=PAL[i];ctx.fillRect(L-8,cy[i]-14,8,28);
   ctx.fillStyle=ink();ctx.textAlign='right';ctx.fillText(c[0],L-14,cy[i]+4)});
  dests.forEach((ds,j)=>{ctx.fillStyle=PAL[j];ctx.fillRect(R,dy[j]-12,8,24);
   ctx.fillStyle=ink();ctx.textAlign='left';ctx.fillText(ds[0],R+14,dy[j]+4)})});
}
function sunburstChart(el,d){
 const {ctx,size}=setup(el),cats=catsOf(d),total=cats.reduce((s,c)=>s+c[1],0)||1;
 animate(el,p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2-14;let a0=-Math.PI/2;
  cats.forEach((c,i)=>{const sweep=c[1]/total*Math.PI*2*p;
   [[R*.36,R*.62,1],[R*.65,R,.55]].forEach(([r0,r1,al])=>{
    ctx.beginPath();ctx.arc(cx,cy,r1,a0,a0+sweep);
    ctx.arc(cx,cy,r0,a0+sweep,a0,true);ctx.closePath();
    ctx.globalAlpha=al;ctx.fillStyle=PAL[i%10];ctx.fill();ctx.globalAlpha=1;
    ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=2;ctx.stroke()});
   a0+=sweep});
  ctx.fillStyle=ink();ctx.textAlign='center';ctx.font='800 17px "Segoe UI"';
  ctx.fillText(compact(total),cx,cy+6)});
}

/* ---- geo family: choropleth + globe ---- */
function destMap(d){const m={};(d.dests||[]).forEach(([c,v])=>m[c==='UAE'?'ARE':c]=v);return m}
function choropleth(el,d){
 const {ctx,size,cv,showTip,hideTip}=setup(el),vals=destMap(d);
 const max=Math.max(...Object.values(vals),1);let feats=[];
 const draw=p=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const proj=([lon,lat])=>[(lon+180)/360*w,(90-lat)/180*h];
  feats.forEach(f=>{const v=vals[f.code];
   ctx.fillStyle=v?`rgba(17,141,255,${0.25+0.75*Math.pow(v/max,.3)*p})`
    :(dark()?'#27272a':'#e6edf3');
   ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=.5;
   f.polys.forEach(poly=>poly.forEach(ring=>{ctx.beginPath();
    ring.forEach((c,i)=>{const[x,y]=proj(c);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
    ctx.closePath();ctx.fill();ctx.stroke()}))})};
 world().then(f=>{feats=f;animate(el,draw)});
 cv.onmousemove=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  const lon=x/r.width*360-180,lat=90-y/r.height*180;
  const hit=feats.filter(f=>vals[f.code])
   .sort((a,b)=>Math.hypot(a.c[0]-lon,a.c[1]-lat)-Math.hypot(b.c[0]-lon,b.c[1]-lat))[0];
  if(hit&&Math.hypot(hit.c[0]-lon,hit.c[1]-lat)<22)
   showTip(x,y,`${(d.destNames||{})[hit.code]||hit.label} · <b>${compact(vals[hit.code])}</b>`);
  else hideTip()};
 cv.onmouseleave=hideTip;
}
function globe(el,d){
 const {ctx,size,cv,showTip,hideTip}=setup(el),vals=destMap(d);
 const max=Math.max(...Object.values(vals),1);
 let feats=[],rot=[-55,-18],flat=0,flatTarget=0,drag=null,hover=false,prog=0;
 /* controls: flat/globe toggle + auto-rotate pause */
 const bar=document.createElement('div');
 bar.style.cssText='position:absolute;top:8px;right:8px;display:flex;gap:6px;z-index:6';
 const mkBtn=(label,title)=>{const b=document.createElement('button');b.type='button';
  b.textContent=label;b.title=title;
  b.style.cssText='border:1px solid '+(dark()?'#3f3f46':'#c8d6e2')+';background:'+
   (dark()?'#18181b':'#fff')+';color:'+(dark()?'#fafafa':'#173f5f')+
   ';border-radius:999px;padding:5px 11px;font:600 11px "Segoe UI";cursor:pointer';
  bar.appendChild(b);return b};
 const toggle=mkBtn('Flat map','Morph globe to flat map');
 toggle.onclick=()=>{flatTarget=flatTarget?0:1;
  toggle.textContent=flatTarget?'Globe':'Flat map'};
 el.appendChild(bar);
 const D2R=Math.PI/180;
 function project(lon,lat,w,h){
  const R=Math.min(w,h)/2-16,cx=w/2,cy=h/2;
  const lam=(lon+rot[0])*D2R,phi=lat*D2R,phi0=-rot[1]*D2R;
  const cosc=Math.sin(phi0)*Math.sin(phi)+Math.cos(phi0)*Math.cos(phi)*Math.cos(lam);
  const gx=cx+R*Math.cos(phi)*Math.sin(lam);
  const gy=cy-R*(Math.cos(phi0)*Math.sin(phi)-Math.sin(phi0)*Math.cos(phi)*Math.cos(lam));
  const fx=(lon+180)/360*w,fy=(90-lat)/180*h;
  return[fx*flat+gx*(1-flat),fy*flat+gy*(1-flat),cosc];
 }
 function draw(){
  const[w,h]=size();ctx.clearRect(0,0,w,h);
  const R=Math.min(w,h)/2-16,cx=w/2,cy=h/2;
  if(flat<1){const g=ctx.createRadialGradient(cx-R*.4,cy-R*.4,R*.1,cx,cy,R);
   g.addColorStop(0,dark()?'#164e63':'#dbeafe');
   g.addColorStop(1,dark()?'#0c1a2e':'#93c5fd');
   ctx.globalAlpha=(1-flat)*prog;ctx.fillStyle=g;
   ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.fill();ctx.globalAlpha=1;
   /* graticule */
   ctx.strokeStyle=dark()?'rgba(125,211,252,.18)':'rgba(14,116,144,.18)';ctx.lineWidth=1;
   for(let lon=-150;lon<180;lon+=30){ctx.beginPath();let started=false;
    for(let lat=-80;lat<=80;lat+=4){const[x,y,z]=project(lon,lat,w,h);
     if(z>0&&flat<.5){started?ctx.lineTo(x,y):ctx.moveTo(x,y);started=true}else started=false}
    ctx.stroke()}
   for(let lat=-60;lat<=60;lat+=30){ctx.beginPath();let started=false;
    for(let lon=-180;lon<=180;lon+=4){const[x,y,z]=project(lon,lat,w,h);
     if(z>0&&flat<.5){started?ctx.lineTo(x,y):ctx.moveTo(x,y);started=true}else started=false}
    ctx.stroke()}}
  feats.forEach(f=>{const v=vals[f.code];
   ctx.fillStyle=v?`rgba(17,141,255,${0.35+0.65*Math.pow(v/max,.3)})`
    :(dark()?'rgba(63,63,70,.85)':'rgba(226,232,240,.95)');
   ctx.strokeStyle=dark()?'rgba(16,16,20,.7)':'rgba(255,255,255,.85)';ctx.lineWidth=.5;
   f.polys.forEach(poly=>poly.forEach(ring=>{
    ctx.beginPath();let started=false;
    ring.forEach(c=>{const[x,y,z]=project(c[0],c[1],w,h);
     if(flat>.5||z>-0.02){started?ctx.lineTo(x,y):ctx.moveTo(x,y);started=true}
     else started=false});
    ctx.closePath();ctx.globalAlpha=prog;ctx.fill();ctx.stroke();ctx.globalAlpha=1}))});
  /* destination bars + markers */
  feats.filter(f=>vals[f.code]).forEach(f=>{
   const[x,y,z]=project(f.c[0],f.c[1],w,h);
   if(flat<.5&&z<=0.05)return;
   const len=(10+Math.pow(vals[f.code]/max,.4)*46)*prog*(1-flat*.55);
   const dx=x-cx,dy=y-cy,dist=Math.hypot(dx,dy)||1;
   const ex=flat>.5?x:x+dx/dist*len,ey=flat>.5?y-len:y+dy/dist*len;
   ctx.strokeStyle=PAL[2];ctx.lineWidth=2.4;ctx.lineCap='round';
   ctx.shadowColor=PAL[2]+'88';ctx.shadowBlur=7;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();ctx.shadowBlur=0;
   ctx.fillStyle=PAL[2];ctx.beginPath();
   ctx.arc(ex,ey,3+Math.pow(vals[f.code]/max,.5)*4,0,7);ctx.fill();
   ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=1.6;ctx.stroke()});
 }
 let last=performance.now();
 const loop=t=>{const dt=Math.min(50,t-last);last=t;
  prog=Math.min(1,prog+dt/800);
  flat+=(flatTarget-flat)*Math.min(1,dt/260);
  if(!drag&&!hover&&flat<.1&&!reduced())rot[0]+=dt*0.008;
  draw();track(el,requestAnimationFrame(loop))};
 world().then(f=>{feats=f;track(el,requestAnimationFrame(loop))});
 cv.style.cursor='grab';cv.style.touchAction='none';
 cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,rot:[...rot]};
  cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'};
 cv.onpointermove=e=>{const r=cv.getBoundingClientRect();
  if(drag){rot[0]=drag.rot[0]+(e.clientX-drag.x)*.45;
   rot[1]=Math.max(-70,Math.min(70,drag.rot[1]+(e.clientY-drag.y)*.35));hideTip();return}
  const x=e.clientX-r.left,y=e.clientY-r.top;
  let best=null,bd=26;
  feats.filter(f=>vals[f.code]).forEach(f=>{
   const[px,py,z]=project(f.c[0],f.c[1],r.width,r.height);
   if(flat<.5&&z<=0.05)return;
   const dd=Math.hypot(px-x,py-y);if(dd<bd){bd=dd;best=f}});
  best?showTip(x,y,`${(d.destNames||{})[best.code]||best.label} · <b>${compact(vals[best.code])}</b>`)
   :hideTip()};
 cv.onpointerup=()=>{drag=null;cv.style.cursor='grab'};
 cv.onmouseenter=()=>hover=true;
 cv.onmouseleave=()=>{hover=false;hideTip()};
}

/* ---- bklit effects (bklit.com/effects), original implementations ---- */
const EFFECTS=[
 ['particle','Particle Line'],['fx-lightband','Light Band'],
 ['fx-aurora','Aurora Strands'],['fx-glitch','Glitch Bars'],
 ['fx-glyph','Glyph Rain'],['fx-sparks','Slice Sparks'],['fx-glow','Warm Glow']];
function fxBase(el,d){const o=setup(el),ms=monthsOf(d),rev=ms.map(m=>m[1]);
 return {...o,ms,rev,max:Math.max(...rev,1)}}
function fxPts(ctx,w,h,ms,rev,max){const a=axes(ctx,w,h,max,ms.map(m=>String(m[0]).slice(2)));
 return {a,pts:rev.map((v,i)=>[a.L+a.pw*i/(ms.length-1),a.T+a.ph-a.ph*v/max])}}
function fxLightband(el,d){const{ctx,size,ms,rev,max}=fxBase(el,d);let t=0;
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const{a,pts}=fxPts(ctx,w,h,ms,rev,max);
  smooth(ctx,pts);ctx.lineTo(a.L+a.pw,a.T+a.ph);ctx.lineTo(a.L,a.T+a.ph);ctx.closePath();
  ctx.fillStyle=grad(ctx,a.T,a.T+a.ph,PAL[3],.35);ctx.fill();
  smooth(ctx,pts);ctx.strokeStyle=PAL[3];ctx.lineWidth=2.5;ctx.stroke();
  const f=(t*0.00022)%1,x=a.L+a.pw*f;
  const i=Math.min(pts.length-2,Math.floor(f*(pts.length-1))),r=f*(pts.length-1)-i;
  const y=pts[i][1]+(pts[i+1][1]-pts[i][1])*r;
  const g=ctx.createRadialGradient(x,y,0,x,y,90);
  g.addColorStop(0,'rgba(255,255,255,.85)');g.addColorStop(.35,'rgba(167,139,250,.45)');
  g.addColorStop(1,'rgba(167,139,250,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,90,0,7);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fill()};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step))}
function fxAurora(el,d){const{ctx,size,ms,rev,max}=fxBase(el,d);let t=0;
 const cols=['#22d3ee','#a78bfa','#34d399','#f472b6'];
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const{a,pts}=fxPts(ctx,w,h,ms,rev,max);
  cols.forEach((c,k)=>{ctx.beginPath();
   pts.forEach((p,i)=>{const y=p[1]+Math.sin(t*0.0016+i*.55+k*1.7)*(7+k*4);
    i?ctx.lineTo(p[0],y):ctx.moveTo(p[0],y)});
   ctx.strokeStyle=c;ctx.globalAlpha=.75;ctx.lineWidth=2.4;
   ctx.shadowColor=c;ctx.shadowBlur=13;ctx.stroke()});
  ctx.globalAlpha=1;ctx.shadowBlur=0;
  smooth(ctx,pts);ctx.strokeStyle=ink();ctx.lineWidth=1.6;ctx.stroke()};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step))}
function fxGlitch(el,d){const{ctx,size,ms,rev,max}=fxBase(el,d);let t=0;
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,max,ms.map(m=>String(m[0]).slice(2)));
  const bw=a.pw/rev.length*.55;
  rev.forEach((v,i)=>{const x=a.L+a.pw*(i+.5)/rev.length-bw/2;
   const bh=a.ph*v/max,y=a.T+a.ph-bh;
   const tear=Math.sin(t*0.004+i*2.3)>0.72?((i*37)%13)-6:0;
   [['#ff004c',-3],['#00e5ff',3],[PAL[0],0]].forEach(([c,off])=>{
    ctx.globalAlpha=off?.55:.92;ctx.fillStyle=c;ctx.beginPath();
    ctx.roundRect(x+off+tear,y,bw,bh,[4,4,0,0]);ctx.fill()});
   ctx.globalAlpha=1;
   if(tear){ctx.fillStyle='rgba(255,255,255,.5)';
    ctx.fillRect(x-4,y+bh*.35,bw+8,2)}})};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step))}
function fxGlyph(el,d){const{ctx,size}=setup(el),cats=catsOf(d);
 const total=cats.reduce((s,c)=>s+c[1],0)||1;let t=0;
 const glyphs='01<>#$%&*+=';
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2-16;let a0=-Math.PI/2;
  cats.forEach((c,i)=>{const sweep=c[1]/total*Math.PI*2;
   ctx.beginPath();ctx.arc(cx,cy,R,a0,a0+sweep);
   ctx.arc(cx,cy,R*.58,a0+sweep,a0,true);ctx.closePath();
   ctx.fillStyle=PAL[i%10];ctx.fill();
   ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=3;ctx.stroke();
   ctx.save();ctx.clip();ctx.fillStyle='rgba(255,255,255,.75)';
   ctx.font='700 11px monospace';ctx.textAlign='center';
   for(let g=0;g<14;g++){const gx=cx-R+((g*67+i*31)%(R*2));
    const gy=cy-R+(((t*0.05)+(g*43+i*17))%(R*2));
    ctx.fillText(glyphs[(g+i)%glyphs.length],gx,gy)}
   ctx.restore();a0+=sweep});
  ctx.fillStyle=ink();ctx.textAlign='center';ctx.font='800 18px "Segoe UI"';
  ctx.fillText(compact(total),cx,cy+6)};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step))}
function fxSparks(el,d){const{ctx,size}=setup(el),cats=catsOf(d);
 const total=cats.reduce((s,c)=>s+c[1],0)||1;let t=0;
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2-18;let a0=-Math.PI/2;
  cats.forEach((c,i)=>{const sweep=c[1]/total*Math.PI*2;
   ctx.beginPath();ctx.arc(cx,cy,R,a0,a0+sweep);
   ctx.arc(cx,cy,R*.58,a0+sweep,a0,true);ctx.closePath();
   ctx.fillStyle=PAL[i%10];ctx.fill();
   ctx.strokeStyle=dark()?'#101014':'#fff';ctx.lineWidth=3;ctx.stroke();
   for(let s2=0;s2<7;s2++){const f=((t*0.00035)+(s2/7)+(i*.13))%1;
    const ang=a0+sweep*f,x=cx+Math.cos(ang)*R,y=cy+Math.sin(ang)*R;
    ctx.fillStyle='#fbbf24';ctx.shadowColor='#f59e0b';ctx.shadowBlur=9;
    ctx.beginPath();ctx.arc(x,y,2.2,0,7);ctx.fill()}
   ctx.shadowBlur=0;a0+=sweep});
  ctx.fillStyle=ink();ctx.textAlign='center';ctx.font='800 18px "Segoe UI"';
  ctx.fillText(compact(total),cx,cy+6)};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step))}
function fxGlow(el,d){const{ctx,size}=setup(el),cats=catsOf(d);
 const pts=cats.map((c,i)=>({n:c[0],x:c[1],y:c[1]*(0.2+((i*53)%70)/100),r:6+((i*29)%14)}));
 const mx=Math.max(...pts.map(p=>p.x),1),my=Math.max(...pts.map(p=>p.y),1);let t=0;
 const draw=()=>{const[w,h]=size();ctx.clearRect(0,0,w,h);
  const a=axes(ctx,w,h,my,null);
  const pulse=1+Math.sin(t*0.002)*.18;
  pts.forEach((pt,i)=>{const x=a.L+a.pw*pt.x/mx,y=a.T+a.ph-a.ph*pt.y/my;
   const g=ctx.createRadialGradient(x,y,0,x,y,pt.r*4.2*pulse);
   g.addColorStop(0,'rgba(251,191,36,.75)');g.addColorStop(.5,'rgba(249,115,22,.28)');
   g.addColorStop(1,'rgba(249,115,22,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,pt.r*4.2*pulse,0,7);ctx.fill();
   ctx.fillStyle=PAL[i%10];ctx.beginPath();ctx.arc(x,y,pt.r*.62,0,7);ctx.fill()})};
 if(reduced()){draw();return}
 const step=ts=>{t=ts;draw();track(el,requestAnimationFrame(step))};
 track(el,requestAnimationFrame(step))}


const RENDER={
 area:(el,d)=>tsChart(el,d,'area'),bar:(el,d)=>tsChart(el,d,'bar'),
 line:(el,d)=>tsChart(el,d,'line'),composed:(el,d)=>tsChart(el,d,'composed'),
 sparkline:(el,d)=>tsChart(el,d,'sparkline'),
 boxplot:boxPlot,candlestick,choropleth,funnel:funnelChart,gantt:ganttChart,
 gauge:gaugeChart,globe,heatmap:heatmapChart,live:liveLine,particle:particleLine,
 pie:(el,d)=>pieLike(el,d),profitloss:profitLoss,radar:radarChart,
 radial:radialChart,ring:ringChart,sankey:sankeyChart,scatter:scatterChart,
 sunburst:sunburstChart,waterfall:waterfallChart,
 'fx-lightband':fxLightband,'fx-aurora':fxAurora,'fx-glitch':fxGlitch,
 'fx-glyph':fxGlyph,'fx-sparks':fxSparks,'fx-glow':fxGlow};
window.PowerBACatalog={TYPES,EFFECTS,
 render(el,type,data){const fn=RENDER[type];if(fn&&el)fn(el,data||{})},
 has:type=>!!RENDER[type]};
})();
