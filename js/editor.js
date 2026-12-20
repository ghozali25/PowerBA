/* PowerBA editor: ribbon, visualizations, field wells with live query, format, filters, pages. */
(function(){
'use strict';
const P=window.PBA; if(!P)return;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const FIELDS=[
 {name:'Year',idx:0,type:'number'},{name:'Month',idx:1,type:'number'},{name:'Category',idx:2,type:'text'},
 {name:'Invoice Number',idx:3,type:'number'},{name:'Customer Code',idx:4,type:'text'},{name:'Destenation',idx:5,type:'text'},
 {name:'QTY',idx:6,type:'number'},{name:'Total Price',idx:7,type:'number'},{name:'Country',idx:-1,type:'text'}];
const field=n=>FIELDS.find(f=>f.name===n);
const val=(r,n)=>n==='Country'?(P.DEMO[r[5]]||r[5]):r[field(n).idx];
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const label=(n,v)=>n==='Month'?MONTHS[v-1]||v:String(v);
const THEMES={PowerBA:{pal:['#118dff','#12b5a5','#e66c37','#7c5cff','#f2b705','#e94f7a','#43aa5b','#5b8def'],bg:'linear-gradient(180deg,#f7fafc,#eef3f7)'},
 Ocean:{pal:['#0b7285','#15aabf','#66d9e8','#1971c2','#74c0fc','#0ca678','#63e6be','#1864ab'],bg:'linear-gradient(180deg,#eef9fb,#e3f2f7)'},
 Sunset:{pal:['#e8590c','#f08c00','#fab005','#d6336c','#862e9c','#e64980','#fd7e14','#fcc419'],bg:'linear-gradient(180deg,#fff8f0,#fdf0e6)'},
 Forest:{pal:['#2b8a3e','#37b24d','#94d82d','#0ca678','#66a80f','#087f5b','#a9e34b','#5c940d'],bg:'linear-gradient(180deg,#f4fbf2,#eaf5e9)'},
 Mono:{pal:['#18181b','#52525b','#a1a1aa','#27272a','#71717a','#d4d4d8','#3f3f46','#e4e4e7'],bg:'linear-gradient(180deg,#fafafa,#f4f4f5)'},
 Dark:{pal:['#38b6ff','#2dd4bf','#fb923c','#a78bfa','#facc15','#f472b6','#4ade80','#60a5fa'],bg:'linear-gradient(180deg,#17171c,#101014)'}};
const TYPES=[['bar','Column','M4 20V10M10 20V4M16 20v-8M22 20H2'],['hbar','Bar','M4 6h12M4 12h16M4 18h8'],
 ['line','Line','M3 17l5-6 4 3 6-8'],['area','Area','M3 17l5-6 4 3 6-8v14H3z'],['combo','Combo','M5 20v-6M11 20V8M17 20v-9M3 9l6-4 5 3 7-5'],
 ['pie','Pie','M12 3a9 9 0 109 9h-9z'],['donut','Donut','M12 3a9 9 0 109 9 9 9 0 00-9-9zm0 5a4 4 0 104 4 4 4 0 00-4-4z'],
 ['scatter','Scatter','M5 19h.01M9 14h.01M13 16h.01M17 8h.01M20 12h.01M7 9h.01'],
 ['table','Table','M3 5h18M3 12h18M3 19h18M9 5v14M15 5v14'],['card','Card','M4 6h16v12H4zM8 15h5'],
 ['map','Map','M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14'],['slicer','Slicer','M5 7h14M5 12h14M5 17h9M17 17h2'],
 ['textbox','Text','M5 6V4h14v2M12 4v16M9 20h6'],['gauge','Gauge','M4 15a8 8 0 1116 0M12 15l4-5'],
 ['funnel','Funnel','M4 5h16l-6 7v6l-4 2v-8z'],['treemap','Treemap','M4 4h9v9H4zM13 4h7v6h-7zM13 10h7v10h-7zM4 13h9v7H4z'],
 ['radar','Radar','M12 3l8 6-3 9H7L4 9zM12 8l4 3-1.5 5h-5L8 11z'],['heatmap','Heatmap','M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
 ['globe','Globe PowerBA','M12 3a9 9 0 109 9 9 9 0 00-9-9zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'],
 ['globebklit','Globe Bklit','M12 3a9 9 0 109 9 9 9 0 00-9-9zM3 12h18M12 3c3 3 3 15 0 18'],
 ['choropleth','Choropleth','M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14'],
 ['ring','Ring','M12 3a9 9 0 109 9 9 9 0 00-9-9zm0 4a5 5 0 105 5 5 5 0 00-5-5z'],
 ['radial','Radial','M12 12V4M12 12l6-6M12 12h8M12 12l6 6M12 12v8M12 12l-6 6M12 12H4M12 12L6 6'],
 ['live','Live Line','M3 12h4l2-6 4 12 2-6h6'],['particle','Particle','M3 17l5-6 4 3 6-8M7 8h.01M12 13h.01M17 6h.01'],
 ['waterfall','Waterfall','M4 20v-6h5v6M9 14V8h5v6M14 10V4h5v6'],
 ['boxplot','Box Plot','M7 4v4M7 16v4M4 8h6v8H4zM17 6v3M17 15v3M14 9h6v6h-6z'],
 ['candlestick','Candlestick','M7 3v18M4 7h6v8H4zM17 5v14M14 9h6v6h-6z'],
 ['sankey','Sankey','M4 5h4v6H4zM16 8h4v6h-4zM8 7c4 0 4 4 8 4M8 10c4 0 4 2 8 2'],
 ['sunburst','Sunburst','M12 3a9 9 0 109 9h-9zM12 7a5 5 0 105 5h-5z'],
 ['gantt','Gantt','M3 6h10M7 12h13M5 18h8'],
 ['profitloss','Profit/Loss','M3 12h18M5 12l4-5 4 8 6-7'],
 ['fx-lightband','Light Band','M3 17l5-6 4 3 6-8M12 4v4M12 16v4'],
 ['fx-aurora','Aurora','M3 14c4-6 8 2 12-4M3 18c4-6 8 2 12-4M3 10c4-6 8 2 12-4'],
 ['fx-glitch','Glitch','M5 20V10M9 20V6M14 20v-9M18 20V8M3 13h18'],
 ['fx-glyph','Glyph Rain','M6 4v6M12 3v8M18 5v5M6 15v5M12 16v4M18 14v6'],
 ['fx-sparks','Sparks','M12 3v4M12 17v4M3 12h4M17 12h4M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3'],
 ['fx-glow','Warm Glow','M12 8a4 4 0 104 4 4 4 0 00-4-4zM12 2v3M12 19v3M2 12h3M19 12h3']];
const WELLS=[['x','X-axis'],['y','Y-axis'],['legend','Legend'],['values','Values'],['tooltip','Tooltip'],['slicer','Slicer']];
const FONTS=['Segoe UI','Inter','Arial','Georgia','Times New Roman','Verdana','Tahoma','Courier New'];
const fontDef=(size,bold)=>({family:'Segoe UI',size,bold:!!bold,italic:false,underline:false,color:'',align:'left'});
const fontsDef=()=>({title:fontDef(13,true),label:fontDef(10),axis:fontDef(10),text:fontDef(18,true),
 center:Object.assign(fontDef(20,true),{align:'center'})});
const centerDef=()=>({show:true,label:'',measure:'',agg:'sum'});
const fmtDef=()=>({title:'',color:'',label:false,legend:'bottom',gridline:true,axis:true,sort:'value',topN:15,showOther:true,otherLabel:'Other',smooth:true,comboStack:false,showData:true,fonts:fontsDef(),center:centerDef()});
const topNOf=f=>Math.max(0,parseInt(f.topN,10)||0);
function fontsOf(f){if(!f.fonts)f.fonts=fontsDef();const d=fontsDef();
 Object.keys(d).forEach(k=>{f.fonts[k]=Object.assign(d[k],f.fonts[k]||{})});return f.fonts}
function centerOf(f){f.center=Object.assign(centerDef(),f.center||{});return f.center}
const ts=(fn,defColor)=>({fontFamily:fn.family,fontSize:+fn.size||10,
 fontWeight:fn.bold?'bold':'normal',fontStyle:fn.italic?'italic':'normal',
 color:fn.color||defColor,align:fn.align||'left'});
const cssFont=(fn,defColor)=>`font-family:${fn.family};font-size:${+fn.size||13}px;`
 +`font-weight:${fn.bold?700:400};font-style:${fn.italic?'italic':'normal'};`
 +`text-decoration:${fn.underline?'underline':'none'};color:${fn.color||defColor};text-align:${fn.align||'left'}`;
const spec=(type,title,wells)=>({type,title,wells:Object.assign({x:[],y:[],legend:[],values:[],tooltip:[],slicer:[]},wells),format:Object.assign(fmtDef(),{title}),filters:{field:'',values:[]}});
let specs={
 combo:spec('combo','Total Revenue',{x:['Month'],y:[{f:'Total Price',agg:'sum',chart:'bar',axis:0}],values:[{f:'Invoice Number',agg:'sum',chart:'line',axis:1}]}),
 tblYear:spec('table','By Year',{x:['Year'],values:[{f:'QTY',agg:'sum'},{f:'Total Price',agg:'sum'}]}),
 dest:spec('map','Destination | Sum of Invoice Number',{x:['Destenation'],values:[{f:'Invoice Number',agg:'sum'}]}),
 donut:spec('donut','Category Product',{x:['Category'],values:[{f:'QTY',agg:'sum'}]}),
 pivot:spec('table','Destination × Country | Sum of Total Price',{x:['Destenation'],legend:['Country'],values:[{f:'Total Price',agg:'sum'}]}),
 kpis:spec('card','Cards',{values:[{f:'QTY',agg:'sum'},{f:'Total Price',agg:'sum'}]})};
let pages=[{id:'p1',name:'Dashboard'}],curPage='p1',visualPage={},theme='PowerBA',zoom=1;
let selected=null,tab='build',extras={},deleted=new Set(),dirty=new Set(),slicerSel={};
const KEY='fmcg-editor-v2';
function save(){try{localStorage.setItem(KEY,JSON.stringify({specs,pages,visualPage,theme,extras,deleted:[...deleted],dirty:[...dirty]}))}catch(e){}}
function load(){try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(!o)return;
 specs=Object.assign(specs,o.specs||{});pages=o.pages||pages;visualPage=o.visualPage||{};theme=o.theme||theme;
 extras=o.extras||{};deleted=new Set(o.deleted||[]);dirty=new Set(o.dirty||[])}catch(e){}}
load();
/* undo/redo */
let undoStack=[],redoStack=[];
function snapshot(){return JSON.stringify({specs,pages,visualPage,theme,extras,deleted:[...deleted],dirty:[...dirty],
 geom:Object.fromEntries($$('#page [data-vid]').map(el=>[el.dataset.vid,{l:el.offsetLeft,t:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight}]))})}
function pushUndo(){undoStack.push(snapshot());if(undoStack.length>60)undoStack.shift();redoStack=[];syncRibbon()}
function restore(json){const o=JSON.parse(json);specs=o.specs;pages=o.pages;visualPage=o.visualPage;theme=o.theme;extras=o.extras;
 deleted=new Set(o.deleted);dirty=new Set(o.dirty);
 Object.keys(extras).forEach(id=>{if(!document.querySelector(`[data-vid="${id}"]`))createVisualEl(id,extras[id])});
 $$('#page [data-vid]').forEach(el=>{const id=el.dataset.vid;
  el.style.display=deleted.has(id)?'none':'';
  const g=o.geom[id];if(g){el.style.left=g.l+'px';el.style.top=g.t+'px';el.style.width=g.w+'px';el.style.height=g.h+'px'}});
 applyTheme();applyPage();dirty.forEach(id=>renderVisual(id));drawProps();drawPages();save();syncRibbon()}
function undo(){if(!undoStack.length)return;redoStack.push(snapshot());restore(undoStack.pop())}
function redo(){if(!redoStack.length)return;undoStack.push(snapshot());restore(redoStack.pop())}
/* query engine: wells -> aggregated series */
function rowsFor(sp){let rows=P.filtered();
 if(sp.filters.field&&sp.filters.values.length)rows=rows.filter(r=>sp.filters.values.includes(String(val(r,sp.filters.field))));
 Object.entries(slicerSel).forEach(([f,set])=>{if(set.size)rows=rows.filter(r=>set.has(String(val(r,f))))});
 return rows}
function agg(rows,measure){const {f,agg:a}=measure;if(a==='count')return rows.length;
 const nums=rows.map(r=>+val(r,f)||0);if(!nums.length)return 0;
 if(a==='avg')return nums.reduce((x,y)=>x+y,0)/nums.length;
 if(a==='min')return Math.min(...nums);if(a==='max')return Math.max(...nums);
 if(a==='distinct')return new Set(rows.map(r=>val(r,f))).size;
 return nums.reduce((x,y)=>x+y,0)}
function query(sp){const rows=rowsFor(sp),x=sp.wells.x[0],leg=sp.wells.legend[0];
 const measures=[...sp.wells.y,...sp.wells.values];
 const cats=new Map();
 rows.forEach(r=>{const c=x?val(r,x):'Total';if(!cats.has(c))cats.set(c,[]);cats.get(c).push(r)});
 let entries=[...cats.entries()];
 const m0=measures[0]||{f:'QTY',agg:'sum'};
 if(sp.format.sort==='name'||x==='Month'||x==='Year')entries.sort((a,b)=>a[0]>b[0]?1:-1);
 else entries.sort((a,b)=>agg(b[1],m0)-agg(a[1],m0));
 const topN=topNOf(sp.format);
 if(topN>0&&entries.length>topN){
  const topKeys=new Set([...entries].sort((a,b)=>agg(b[1],m0)-agg(a[1],m0)).slice(0,topN).map(([k])=>k));
  const rest=entries.filter(([k])=>!topKeys.has(k));
  entries=entries.filter(([k])=>topKeys.has(k));
  if(sp.format.showOther!==false&&rest.length){
   const otherLabel=(sp.format.otherLabel||'').trim()||'Other';
   const restRows=rest.flatMap(([,r])=>r);
   const existing=entries.find(([k])=>String(k)===otherLabel);
   if(existing)existing[1]=existing[1].concat(restRows);
   else entries.push([otherLabel,restRows])}}
 let legVals=[];
 if(leg){const byLeg=new Map();
  entries.forEach(([,r])=>r.forEach(row=>{const k=val(row,leg);
   if(!byLeg.has(k))byLeg.set(k,[]);byLeg.get(k).push(row)}));
  legVals=[...byLeg.entries()].sort((a,b)=>agg(b[1],m0)-agg(a[1],m0)).slice(0,8).map(([k])=>k)}
 return {rows,entries,measures,legVals,x,leg}}
/* render one visual from its spec: chart query follows field wells */
const edCharts={};
function container(el){let c=el.querySelector('.ed-chart');
 if(!c){el.querySelectorAll('.chart,.scroll,#kpis').forEach(n=>n.style.display='none');
  const mt=el.querySelector('.map-tools');if(mt)mt.style.display='none';
  c=document.createElement('div');c.className='ed-chart';c.style.cssText='width:100%;height:calc(100% - 24px);overflow:auto';
  el.appendChild(c)}
 return c}
function legendOpt(f){return f.legend==='hide'?{show:false}:{show:true,[f.legend]:f.legend==='left'||f.legend==='right'?undefined:0,
 orient:f.legend==='left'||f.legend==='right'?'vertical':'horizontal',
 left:f.legend==='left'?0:f.legend==='right'?'right':'center',top:f.legend==='top'?0:f.legend==='bottom'?'bottom':'middle',
 icon:'roundRect',itemWidth:14,itemHeight:8,textStyle:ts(fontsOf(f).label,'#52616d')}}
function renderVisual(id){const el=document.querySelector(`[data-vid="${id}"]`),sp=specs[id];
 if(!el||!sp||deleted.has(id))return;
 const h=el.querySelector('h3');if(h){h.textContent=sp.format.title||sp.title;h.style.cssText=cssFont(fontsOf(sp.format).title,'#173f5f')}
 const c=container(el),pal=THEMES[theme].pal,f=sp.format;
 if(edCharts[id]){edCharts[id].dispose();delete edCharts[id]}
 const q=query(sp),cats=q.entries.map(([k])=>label(q.x,k));
 const seriesData=(m,legVal)=>q.entries.map(([,rows])=>agg(legVal===undefined?rows:rows.filter(r=>val(r,q.leg)===legVal),m));
 const mName=m=>(m.agg==='sum'?'Sum of ':m.agg==='avg'?'Average of ':m.agg==='count'?'Count of ':m.agg+' ')+m.f;
 const base={animationDuration:600,color:f.color?[f.color,...pal.slice(1)]:pal,tooltip:{...P.TT,trigger:'axis'},
  legend:legendOpt(f),grid:{left:56,right:24,top:f.legend==='top'?30:14,bottom:f.legend==='bottom'?30:24,containLabel:false}};
 const axisCat={type:'category',data:cats,axisTick:{show:false},axisLine:{lineStyle:{color:'#d7e1ea'}},
  axisLabel:{show:f.axis,...ts(fontsOf(f).axis,'#64748b'),interval:0,rotate:cats.length>8?28:0}};
 const axisVal={type:'value',splitLine:{show:f.gridline,lineStyle:{color:'#e8eef4',type:'dashed'}},
  axisLabel:{show:f.axis,formatter:P.compact,...ts(fontsOf(f).axis,'#64748b')}};
 const lbl={show:f.label,position:'top',...ts(fontsOf(f).label,'#334155'),formatter:p=>P.compact(p.value)};
 let opt=null;
 const mkSeries=(type)=>{const out=[];
  if(q.leg&&q.measures.length){q.legVals.forEach(lv=>out.push({name:String(lv),type,stack:type==='bar'?'total':undefined,
   smooth:f.smooth,symbolSize:6,label:lbl,data:seriesData(q.measures[0],lv),
   itemStyle:type==='bar'?{borderRadius:[4,4,0,0]}:undefined,areaStyle:type==='area'?{opacity:.25}:undefined}))}
  else q.measures.forEach((m,i)=>out.push({name:mName(m),type:type==='area'?'line':type,smooth:f.smooth,symbolSize:6,label:lbl,
   yAxisIndex:sp.type==='combo'&&i>0?1:0,data:seriesData(m),
   itemStyle:type==='bar'||type==='combo'&&i===0?{borderRadius:[5,5,0,0]}:undefined,
   areaStyle:type==='area'?{opacity:.28}:undefined,lineStyle:{width:3}}));
  return out};
 if(sp.type==='textbox'){c.innerHTML=`<div class="textbox-v" style="${cssFont(fontsOf(f).text,'#173f5f')}" contenteditable="${document.body.classList.contains('editing')}">${esc(sp.text||'Text')}</div>`;
  c.firstChild.oninput=e=>{sp.text=e.target.textContent;save()};return}
 if(sp.type==='slicer'){const fld=sp.wells.slicer[0]||sp.wells.x[0]||'Category';
  const vals=[...new Set(P.DATA.map(r=>String(val(r,fld))))].sort();
  c.innerHTML=`<select class="ed-slicer" style="width:100%;height:34px;border:1px solid #cbd8e3;border-radius:8px;padding:0 8px">
   <option value="">All ${esc(fld)}</option>${vals.map(v=>`<option ${slicerSel[fld]&&slicerSel[fld].has(v)?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
  c.querySelector('select').onchange=e=>{slicerSel[fld]=e.target.value?new Set([e.target.value]):new Set();
   P.render();dirty.forEach(x=>{if(x!==id)renderVisual(x)})};return}
 if(sp.type==='table'){const cols=[q.x||'Total',...(q.leg?[q.leg]:[]),...q.measures.map(mName)];
  let body='';
  q.entries.forEach(([k,rows])=>{if(q.leg){
    const subVals=[...new Set(rows.map(r=>val(r,q.leg)))]
     .sort((a,b)=>agg(rows.filter(r=>val(r,q.leg)===b),q.measures[0]||{f:'QTY',agg:'sum'})
      -agg(rows.filter(r=>val(r,q.leg)===a),q.measures[0]||{f:'QTY',agg:'sum'}));
    subVals.forEach(lv=>{const sub=rows.filter(r=>val(r,q.leg)===lv);
    if(sub.length)body+=`<tr><td>${esc(label(q.x,k))}</td><td style="text-align:left">${esc(lv)}</td>${q.measures.map(m=>`<td>${P.compact(agg(sub,m))}</td>`).join('')}</tr>`})}
   else body+=`<tr><td>${esc(label(q.x,k))}</td>${q.measures.map(m=>`<td>${P.compact(agg(rows,m))}</td>`).join('')}</tr>`});
  c.innerHTML=`<table style="${cssFont(fontsOf(f).label,'#252423')}"><tr>${cols.map(x=>`<th>${esc(x)}</th>`).join('')}</tr>${body}
   <tr><td colspan="${cols.length-q.measures.length}"><b>Total</b></td>${q.measures.map(m=>`<td><b>${P.compact(agg(q.rows,m))}</b></td>`).join('')}</tr></table>`;return}
 if(sp.type==='card'){c.innerHTML=q.measures.map((m,i)=>`<div style="padding:8px 4px">
   <div style="font-size:30px;font-weight:800;color:${pal[i%pal.length]}">${P.compact(agg(q.rows,m))}</div>
   <div style="font-size:11px;color:#64748b;text-transform:uppercase">${esc(mName(m))}</div></div>`).join('');return}
 if(window.PowerBACatalog&&PowerBACatalog.has(sp.type)&&
  ['globe','globebklit','choropleth','ring','radial','live','particle','waterfall','boxplot',
   'candlestick','sankey','sunburst','gantt','profitloss','fx-lightband','fx-aurora','fx-glitch','fx-glyph','fx-sparks','fx-glow'].includes(sp.type)){
  const m=q.measures[0]||{f:'Total Price',agg:'sum'};
  const dests=q.entries.map(([k,rows])=>[String(k),agg(rows,m)]);
  const months=q.entries.map(([k,rows])=>[label(q.x,k),agg(rows,m),
   q.measures[1]?agg(rows,q.measures[1]):0,0]);
  c.innerHTML='<div class="cat-host" style="width:100%;height:100%"></div>';
  PowerBACatalog.render(c.firstChild,sp.type,
   {months,cats:dests,dests,destNames:P.DEMO,showData:sp.format.showData!==false});return}
 const chart=echarts.init(c);edCharts[id]=chart;
 if(sp.type==='pie'||sp.type==='donut'){const m=q.measures[0]||{f:'QTY',agg:'sum'};
  const ctr=centerOf(f),fn=fontsOf(f).center;
  const cm=ctr.measure==='__count'?{f:'Customer Code',agg:'count'}
   :ctr.measure?{f:ctr.measure,agg:ctr.agg||'sum'}:m;
  const cVal=agg(q.rows,cm);
  const cText=Math.abs(cVal)>=1e9?P.compact(cVal):P.fmt(cVal);
  const cLabel=ctr.label||(ctr.measure==='__count'?'Count':cm.f);
  const dark=document.documentElement.dataset.theme==='dark';
  const vColor=fn.color||(sp.type==='pie'?'#ffffff':dark?'#fafafa':'#173f5f');
  const lColor=fn.color||(sp.type==='pie'?'#ffffff':dark?'#a1a1aa':'#64748b');
  const cLeft=fn.align==='left'?'30%':fn.align==='right'?'70%':'center';
  const cFont=(size,bold)=>`${fn.italic?'italic ':''}${bold?700:400} ${size}px ${fn.family}`;
  opt={...base,tooltip:{...P.TT,formatter:p=>`<b>${esc(p.name)}</b><br>${esc(mName(m))}: <b>${P.fmt(p.value)}</b> (${p.percent}%)`},
   graphic:ctr.show?[
    {type:'text',left:cLeft,top:cLabel?'40%':'43%',z:10,silent:true,
     style:{text:cText,font:cFont(+fn.size||20,fn.bold),fill:vColor,
      ...(sp.type==='pie'?{stroke:dark?'#101014':'#ffffff',lineWidth:3}:{}),
      textAlign:fn.align||'center',textVerticalAlign:'middle',
      textDecoration:fn.underline?'underline':'none'}},
    ...(cLabel?[{type:'text',left:cLeft,top:'49.5%',z:10,silent:true,
     style:{text:cLabel,font:cFont(Math.max(9,Math.round((+fn.size||20)*0.55)),false),fill:lColor,
      ...(sp.type==='pie'?{stroke:dark?'#101014':'#ffffff',lineWidth:3}:{}),
      textAlign:fn.align||'center',textVerticalAlign:'middle'}}]:[])]:[],
   series:[{type:'pie',radius:sp.type==='donut'?['42%','68%']:'68%',center:['50%','46%'],
    data:q.entries.map(([k,rows])=>({name:label(q.x,k),value:agg(rows,m)})),
    itemStyle:{borderColor:'#fff',borderWidth:3,borderRadius:6},
    label:{show:f.label,formatter:'{b} {d}%',...ts(fontsOf(f).label,'#334155')}}]}}
 else if(sp.type==='scatter'){const mx=q.measures[0]||{f:'QTY',agg:'sum'},my=q.measures[1]||{f:'Total Price',agg:'sum'};
  opt={...base,xAxis:{...axisVal,name:mName(mx)},yAxis:axisVal,
   series:[{type:'scatter',symbolSize:12,data:q.entries.map(([k,rows])=>({name:label(q.x,k),value:[agg(rows,mx),agg(rows,my)]}))}]}}
 else if(sp.type==='gauge'){const m=q.measures[0]||{f:'QTY',agg:'sum'},v=agg(q.rows,m);
  opt={series:[{type:'gauge',startAngle:180,endAngle:0,center:['50%','72%'],radius:'92%',
   pointer:{show:false},anchor:{show:false},
   progress:{show:true,width:16},axisLine:{lineStyle:{width:16}},
   axisTick:{show:false},splitLine:{show:false},axisLabel:{show:false},
   detail:{formatter:P.compact,fontSize:24,offsetCenter:[0,'32%']},
   title:{offsetCenter:[0,'68%'],fontSize:12},
   data:[{value:v,name:mName(m)}],max:Math.max(v*1.4,1)}]}}
 else if(sp.type==='funnel'){const m=q.measures[0]||{f:'QTY',agg:'sum'};
  opt={...base,tooltip:{...P.TT},series:[{type:'funnel',left:'12%',width:'76%',sort:'descending',
   label:{show:true,position:'inside',formatter:'{b}',...ts(fontsOf(f).label,'#fff')},
   data:q.entries.map(([k,rows])=>({name:label(q.x,k),value:agg(rows,m)}))}]}}
 else if(sp.type==='treemap'){const m=q.measures[0]||{f:'QTY',agg:'sum'};
  opt={tooltip:{...P.TT},series:[{type:'treemap',roam:false,breadcrumb:{show:false},
   label:{formatter:p=>p.name+'\n'+P.compact(p.value)},
   data:q.entries.map(([k,rows])=>({name:label(q.x,k),value:agg(rows,m)}))}]}}
 else if(sp.type==='radar'){const max=Math.max(...q.measures.flatMap(m=>seriesData(m)),1);
  opt={...base,radar:{indicator:cats.map(n=>({name:n,max})),axisName:ts(fontsOf(f).axis,'#52616d')},
   series:[{type:'radar',areaStyle:{opacity:.2},data:q.measures.map(m=>({name:mName(m),value:seriesData(m)}))}]}}
 else if(sp.type==='heatmap'){const m=q.measures[0]||{f:'QTY',agg:'sum'};
  const legVals=q.leg?q.legVals:['Value'];let mx=1;const data=[];
  q.entries.forEach(([k,rows],xi)=>legVals.forEach((lv,yi)=>{const v=agg(q.leg?rows.filter(r=>val(r,q.leg)===lv):rows,m);
   mx=Math.max(mx,v);data.push([xi,yi,v])}));
  opt={...base,tooltip:{...P.TT,formatter:p=>`${esc(cats[p.value[0]])} | ${esc(legVals[p.value[1]])}<br><b>${P.compact(p.value[2])}</b>`},
   xAxis:axisCat,yAxis:{type:'category',data:legVals,axisLabel:ts(fontsOf(f).axis,'#64748b')},
   visualMap:{min:0,max:mx,calculable:false,orient:'horizontal',left:'center',bottom:0,inRange:{color:['#e6f4ff','#118dff','#0b2f6b']}},
   series:[{type:'heatmap',data,label:{show:f.label,formatter:p=>P.compact(p.value[2]),...ts(fontsOf(f).label,'#334155')}}]}}
 else if(sp.type==='map'){const m=q.measures[0]||{f:'Invoice Number',agg:'sum'};
  const data=q.entries.map(([k,rows])=>({name:k==='UAE'?'ARE':k,real:agg(rows,m),value:Math.log10(agg(rows,m)+1)}));
  opt={tooltip:{...P.TT,formatter:p=>p.data?`<b>${esc(P.DEMO[p.data.name]||p.name)}</b><br>${esc(mName(m))}: <b>${P.fmt(p.data.real)}</b>`:'No data'},
   visualMap:{type:'continuous',min:0,max:Math.max(1,...data.map(d=>d.value)),left:6,bottom:4,itemWidth:12,itemHeight:90,
    formatter:v=>P.compact(Math.pow(10,v)),inRange:{color:['#e6f4ff','#9ed8ff','#38a8e8','#1267d8','#0b2f6b']},outOfRange:{color:'#eef2f5'}},
   series:[{type:'map',map:'world',roam:true,center:[18,27],zoom:1.28,data,
    itemStyle:{areaColor:'#e9eff4',borderColor:'#fff',borderWidth:.55},
    emphasis:{label:{show:false},itemStyle:{areaColor:'#ff8a4c'}},select:{disabled:true},label:{show:false}}]}}
 else if(sp.type==='hbar'){opt={...base,xAxis:axisVal,yAxis:{...axisCat,inverse:true},
   series:mkSeries('bar').map(s=>({...s,itemStyle:{borderRadius:[0,5,5,0]}}))}}
 else if(sp.type==='combo'){
  const grad=c=>({type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:c},{offset:1,color:c+'55'}]});
  let s;
  if(q.leg&&q.measures.length){s=q.legVals.map((lv,i)=>({name:String(lv),type:'bar',stack:'total',label:lbl,
    yAxisIndex:0,data:seriesData(q.measures[0],lv),
    itemStyle:{borderRadius:i===q.legVals.length-1?[5,5,0,0]:0,color:grad(pal[i%pal.length])}}));
   if(q.measures[1])s.push({name:mName(q.measures[1]),type:'line',smooth:f.smooth,symbolSize:7,label:lbl,
    yAxisIndex:1,data:seriesData(q.measures[1]),
    lineStyle:{width:3,shadowBlur:12,shadowColor:pal[2]+'88'},itemStyle:{color:pal[2]}})}
  else s=q.measures.map((m,i)=>{const ct=m.chart||(i===0?'bar':'line');
   const ax=m.axis===undefined?(i===0?0:1):+m.axis;
   return {name:mName(m),type:ct==='area'?'line':ct,smooth:f.smooth,symbolSize:7,label:lbl,
    yAxisIndex:ax,data:seriesData(m),universalTransition:true,
    stack:ct==='bar'&&f.comboStack?'total':undefined,
    itemStyle:ct==='bar'?{borderRadius:[6,6,0,0],color:grad(pal[i%pal.length])}:{color:pal[i%pal.length]},
    areaStyle:ct==='area'?{opacity:.32,color:grad(pal[i%pal.length])}:undefined,
    lineStyle:ct!=='bar'?{width:3,shadowBlur:12,shadowColor:pal[i%pal.length]+'88'}:undefined}});
  opt={...base,animationDuration:900,animationEasing:'cubicOut',
   animationDurationUpdate:700,animationEasingUpdate:'cubicInOut',
   xAxis:axisCat,yAxis:[axisVal,{...axisVal,splitLine:{show:false}}],series:s}}
 else{const t=sp.type==='area'?'area':sp.type;opt={...base,xAxis:axisCat,yAxis:axisVal,series:mkSeries(t)}}
 chart.setOption(opt,true)}
function markDirty(id){dirty.add(id);renderVisual(id);save()}
/* selection + insert/duplicate/delete */
function select(id){selected=id;$$('#page .editable').forEach(el=>el.classList.toggle('sel',el.dataset.vid===id));drawProps();syncRibbon()}
function createVisualEl(id,def){const el=document.createElement('div');el.className='v editable';el.dataset.vid=id;
 el.style.cssText=`left:${def.l}px;top:${def.t}px;width:${def.w}px;height:${def.h}px`;
 el.innerHTML=`<h3>${esc(specs[id].format.title||specs[id].title)}</h3>`;
 ['nw','n','ne','e','se','s','sw','w'].forEach(d=>{const h=document.createElement('span');h.className='rh';h.dataset.d=d;el.appendChild(h)});
 $('#page').appendChild(el);bindDrag(el);return el}
function bindDrag(el){el.addEventListener('pointerdown',e=>{
 if(!document.body.classList.contains('editing'))return;
 select(el.dataset.vid);
 const dir=e.target.classList.contains('rh')?e.target.dataset.d:null;
 if(!dir&&e.target.closest('button,select,input,a,.dd-panel,.map-tools,[contenteditable],#titleText'))return;
 e.preventDefault();e.stopPropagation();pushUndo();
 const page=$('#page'),scale=page.getBoundingClientRect().width/1280||1,snap=v=>Math.round(v/8)*8;
 const st={x:e.clientX,y:e.clientY,l:el.offsetLeft,t:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight};
 el.setPointerCapture(e.pointerId);
 const move=ev=>{const dx=(ev.clientX-st.x)/scale,dy=(ev.clientY-st.y)/scale;let g={...st};
  if(!dir){g.l=snap(st.l+dx);g.t=snap(st.t+dy)}
  else{if(dir.includes('e'))g.w=snap(st.w+dx);if(dir.includes('s'))g.h=snap(st.h+dy);
   if(dir.includes('w')){g.l=snap(st.l+dx);g.w=st.w+st.l-g.l}
   if(dir.includes('n')){g.t=snap(st.t+dy);g.h=st.h+st.t-g.t}
   g.w=Math.max(96,g.w);g.h=Math.max(48,g.h);
   if(dir.includes('w'))g.l=st.l+st.w-g.w;if(dir.includes('n'))g.t=st.t+st.h-g.h}
  g.l=Math.min(Math.max(0,g.l),1280-g.w);g.t=Math.min(Math.max(0,g.t),720-g.h);
  el.style.left=g.l+'px';el.style.top=g.t+'px';el.style.width=g.w+'px';el.style.height=g.h+'px';
  if(edCharts[el.dataset.vid])edCharts[el.dataset.vid].resize()};
 const up=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);save()};
 el.addEventListener('pointermove',move);el.addEventListener('pointerup',up)},true)}
let seq=Date.now()%100000;
function insertVisual(type){pushUndo();const id='v'+(++seq);
 const defs={bar:spec('bar','New visual',{x:['Category'],y:[{f:'QTY',agg:'sum'}]}),
  slicer:spec('slicer','Category',{slicer:['Category']}),textbox:spec('textbox','Text',{}),
  card:spec('card','Card',{values:[{f:'Total Price',agg:'sum'}]}),
  table:spec('table','Table',{x:['Category'],values:[{f:'QTY',agg:'sum'}]}),
  map:spec('map','Map',{x:['Destenation'],values:[{f:'Invoice Number',agg:'sum'}]}),
  globe:spec('globe','Globe Chart PowerBA',{x:['Destenation'],values:[{f:'Total Price',agg:'sum'}]}),
  globebklit:spec('globebklit','Globe Chart Bklit',{x:['Destenation'],values:[{f:'Total Price',agg:'sum'}]})};
 specs[id]=defs[type]||defs.bar;if(type==='textbox')specs[id].text='Text';
 extras[id]={l:440,t:220,w:type==='textbox'?260:400,h:type==='textbox'?80:type==='slicer'?110:280};
 visualPage[id]=curPage;createVisualEl(id,extras[id]);markDirty(id);select(id);save()}
function duplicateVisual(){if(!selected||!specs[selected])return;pushUndo();const id='v'+(++seq);
 const src=document.querySelector(`[data-vid="${selected}"]`);
 specs[id]=JSON.parse(JSON.stringify(specs[selected]));specs[id].title+=' copy';specs[id].format.title=specs[id].title;
 extras[id]={l:Math.min(src.offsetLeft+24,900),t:Math.min(src.offsetTop+24,460),w:src.offsetWidth,h:src.offsetHeight};
 visualPage[id]=curPage;createVisualEl(id,extras[id]);markDirty(id);select(id);save()}
function deleteVisual(){if(!selected)return;pushUndo();deleted.add(selected);
 const el=document.querySelector(`[data-vid="${selected}"]`);if(el)el.style.display='none';
 selected=null;drawProps();save();syncRibbon()}
/* ribbon */
const ico=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const RIBBON={Home:[
 {g:'Clipboard',b:[['undo','Undo','M9 14L4 9l5-5M4 9h10a6 6 0 016 6v1'],['redo','Redo','M15 14l5-5-5-5M20 9H10a6 6 0 00-6 6v1']]},
 {g:'Visual',b:[['dup','Duplicate','M8 8h12v12H8zM4 16V4h12'],['del','Delete','M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13']]},
 {g:'Data',b:[['refresh','Refresh','M21 12a9 9 0 11-2.6-6.4M21 3v6h-6'],['export','Export','M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3']]}],
 Insert:[{g:'Visuals',b:[['ins-bar','Chart','M4 20V10M10 20V4M16 20v-8M22 20H2'],['ins-table','Table','M3 5h18M3 12h18M3 19h18M9 5v14'],
   ['ins-card','Card','M4 6h16v12H4zM8 15h5'],['ins-map','Map','M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z'],['ins-globe','Globe PowerBA','M12 3a9 9 0 109 9 9 9 0 00-9-9zM3 12h18M12 3c3 3 3 15 0 18']]},
  {g:'Elements',b:[['ins-globebklit','Globe Bklit','M12 3a9 9 0 109 9 9 0 00-9-9zM3 12h18'],['ins-slicer','Slicer','M5 7h14M5 12h14M5 17h9'],['ins-textbox','Text box','M5 6V4h14v2M12 4v16M9 20h6'],
   ['page','New page','M6 3h9l5 5v13H6zM14 3v6h6']]}],
 Format:[{g:'Theme',sel:['themeSel','Dashboard theme',Object.keys(THEMES)]},
  {g:'Canvas',b:[['zoomout','Zoom out','M11 5a6 6 0 104.2 10.2L21 21M8 11h6'],['zoomin','Zoom in','M11 5a6 6 0 104.2 10.2L21 21M8 11h6M11 8v6'],
   ['fit','Fit page','M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5']]}]};
let ribbonTab='Home';
function drawRibbon(){let r=$('#ribbon');if(!r){r=document.createElement('div');r.id='ribbon';document.body.appendChild(r)}
 r.innerHTML=`<div class="ribbon-tabs">${Object.keys(RIBBON).map(t=>
  `<button type="button" data-rt="${t}" class="${t===ribbonTab?'on':''}">${t}</button>`).join('')}</div>
  <div class="ribbon-body">${RIBBON[ribbonTab].map(g=>`<div class="rgroup" title="${g.g}">${
   g.sel?`<label>${g.sel[1]}<select id="${g.sel[0]}">${g.sel[2].map(o=>`<option ${o===theme?'selected':''}>${o}</option>`).join('')}</select></label>`
   :g.b.map(([id,label,path])=>`<button type="button" class="rbtn" data-act="${id}" title="${label}">${ico(path)}<span>${label}</span></button>`).join('')
  }</div>`).join('')}</div>`;
 r.querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>{ribbonTab=b.dataset.rt;drawRibbon()});
 r.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>ribbonAction(b.dataset.act));
 const ts=$('#themeSel');if(ts)ts.onchange=()=>{pushUndo();theme=ts.value;applyTheme();dirty.forEach(renderVisual);save()};
 syncRibbon()}
function syncRibbon(){const dis=(act,on)=>{const b=document.querySelector(`[data-act="${act}"]`);if(b)b.disabled=!on};
 dis('undo',undoStack.length);dis('redo',redoStack.length);dis('dup',!!selected);dis('del',!!selected)}
function ribbonAction(act){if(act==='undo')undo();else if(act==='redo')redo();
 else if(act==='dup')duplicateVisual();else if(act==='del')deleteVisual();
 else if(act.startsWith('ins-'))insertVisual(act.slice(4));
 else if(act==='page')addPage();
 else if(act==='refresh'){P.render();dirty.forEach(renderVisual);
  if(window.PowerBAAnim)PowerBAAnim.replay()}
 else if(act==='export'){const b=document.getElementById('layoutExport');if(b)b.click()}
 else if(act==='zoomin')setZoom(zoom+.1);else if(act==='zoomout')setZoom(zoom-.1);
 else if(act==='fit')setZoom(1)}
function setZoom(z){zoom=Math.min(1.6,Math.max(.4,z));P.fit();
 const page=$('#page'),wrap=$('#wrap'),base=wrap.getBoundingClientRect().width/1280||1;
 page.style.transform=`scale(${base*zoom})`;wrap.style.width=1280*base*zoom+'px';wrap.style.height=720*base*zoom+'px';
 Object.values(edCharts).forEach(c=>c.resize());const zl=$('#zoomLabel');if(zl)zl.textContent=Math.round(zoom*100)+'%'}
function applyTheme(){$('#page').style.background=THEMES[theme].bg}
/* pages */
function drawPages(){let bar=$('#pageTabs');if(!bar){bar=document.createElement('div');bar.id='pageTabs';document.body.appendChild(bar)}
 bar.innerHTML=pages.map(p=>`<button type="button" data-page="${p.id}" class="${p.id===curPage?'on':''}">${esc(p.name)}</button>`).join('')
  +`<button type="button" id="addPage" title="Add page">+</button>
    <span class="zoom"><span id="zoomLabel">${Math.round(zoom*100)}%</span>
    <input type="range" id="zoomRange" min="40" max="160" value="${zoom*100}" aria-label="Zoom"></span>`;
 bar.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{curPage=b.dataset.page;applyPage();drawPages()});
 bar.querySelector('#addPage').onclick=addPage;
 bar.querySelector('#zoomRange').oninput=e=>setZoom(e.target.value/100)}
function applyPage(){$$('#page [data-vid],#page #title,#page .slicer').forEach(el=>{
 const id=el.dataset.vid||el.id;const pg=visualPage[id]||'p1';
 el.style.visibility=pg===curPage&&!deleted.has(id)?'':'hidden'})}
function addPage(){pushUndo();const id='p'+(++seq);pages.push({id,name:'Page '+(pages.length+1)});
 curPage=id;applyPage();drawPages();save()}
/* fields panel: drag to wells */
function drawFields(){const list=$('#fieldList');if(!list)return;
 list.innerHTML=`<input type="text" id="fieldSearch" placeholder="Search fields"
  style="width:100%;height:32px;border:1px solid #e4e4e7;border-radius:8px;padding:0 9px;margin-bottom:8px;box-sizing:border-box">`
  +FIELDS.map(f=>`<button type="button" class="field-item" draggable="true" data-field="${f.name}">
   <span>${f.type==='number'?'<span class="agg">Σ</span> ':'# '}${f.name}</span><small>${f.type}</small></button>`).join('');
 list.querySelectorAll('[data-field]').forEach(b=>{
  b.addEventListener('dragstart',e=>e.dataTransfer.setData('text/field',b.dataset.field));
  b.onclick=()=>{pendingField=b.dataset.field;drawProps()}});
 const s=$('#fieldSearch');s.oninput=()=>list.querySelectorAll('[data-field]').forEach(b=>
  b.style.display=b.dataset.field.toLowerCase().includes(s.value.toLowerCase())?'':'none')}
let pendingField='';
function wellHTML(sp,key,label){const items=sp.wells[key].map((it,i)=>{
  if(typeof it==='string')return `<span class="chip">${esc(it)}<button type="button" data-rm="${key}:${i}" title="Remove">×</button></span>`;
  const comboCtl=sp.type==='combo'&&(key==='y'||key==='values')
   ?`<select data-mchart="${key}:${i}" title="Series type">${['bar','line','area'].map(t=>
     `<option value="${t}" ${t===(it.chart||(key==='y'?'bar':'line'))?'selected':''}>${t}</option>`).join('')}</select>
     <select data-maxis="${key}:${i}" title="Axis">${[[0,'left'],[1,'right']].map(([v,l])=>
     `<option value="${v}" ${v===(it.axis===undefined?(key==='y'?0:1):+it.axis)?'selected':''}>${l}</option>`).join('')}</select>`:'';
  return `<span class="chip">${esc(it.f)}<select data-agg="${key}:${i}" title="Aggregation">
   ${['sum','avg','count','min','max','distinct'].map(a=>`<option ${a===it.agg?'selected':''}>${a}</option>`).join('')}</select>${comboCtl}
   <button type="button" data-rm="${key}:${i}" title="Remove">×</button></span>`}).join('');
 return `<div class="well" data-well="${key}"><b>${label}</b>${items||'<span>Drop field</span>'}</div>`}
function addToWell(key,fieldName){const sp=specs[selected];if(!sp)return;pushUndo();
 const measure=key==='y'||key==='values'||key==='tooltip';
 if(key==='x'||key==='legend'||key==='slicer')sp.wells[key]=[fieldName];
 else sp.wells[key].push(measure?{f:fieldName,agg:field(fieldName).type==='number'?'sum':'count',chart:key==='y'?'bar':'line',axis:key==='y'?0:1}:fieldName);
 if(key==='slicer'&&sp.type!=='slicer')sp.type='slicer';
 markDirty(selected);drawProps()}
function drawProps(){const body=$('#propBody');if(!body)return;const sp=specs[selected];
 if(!sp){body.innerHTML='<h4>Visual</h4><p style="color:#71717a">Select a visual.</p>';return}
 if(tab==='build'){body.innerHTML=`<h4>Visualizations</h4><div class="viz-grid">${TYPES.map(([t,label,path])=>
   `<button type="button" data-vtype="${t}" title="${label}" aria-label="${label}" class="${sp.type===t?'on':''}">${ico(path)}</button>`).join('')}</div>
   <h4>${esc(sp.format.title||sp.title)}</h4>
   <h4>Categories</h4>
   <div class="fmt-row"><span>Max categories (Top N)</span>
    <input type="number" id="bTopN" min="0" max="100" value="${topNOf(sp.format)}" title="0 = all"></div>
   <div class="fmt-row"><span>Group rest as Other</span>
    <input type="checkbox" id="bShowOther" ${sp.format.showOther!==false?'checked':''}></div>
   <div class="fmt-row"><span>Other label</span>
    <input type="text" id="bOtherLabel" value="${esc(sp.format.otherLabel||'Other')}"></div>
   <p style="color:#71717a;font-size:11px;margin:4px 0 8px">Top N ranks by the first measure. 0 shows all categories.</p>
   ${WELLS.map(([k,l])=>wellHTML(sp,k,l)).join('')}`;
  const bindBuild=(id,fn)=>{const el=document.getElementById(id);
   if(el)el.onchange=()=>{pushUndo();fn(el);markDirty(selected);drawProps()}};
  bindBuild('bTopN',el=>sp.format.topN=Math.min(100,Math.max(0,parseInt(el.value,10)||0)));
  bindBuild('bShowOther',el=>sp.format.showOther=el.checked);
  bindBuild('bOtherLabel',el=>sp.format.otherLabel=el.value.trim()||'Other');
  body.querySelectorAll('[data-vtype]').forEach(b=>b.onclick=()=>{pushUndo();sp.type=b.dataset.vtype;
   if(sp.type==='slicer'&&!sp.wells.slicer.length)sp.wells.slicer=[sp.wells.x[0]||'Category'];
   if(sp.type==='textbox'&&!sp.text)sp.text='Text';
   markDirty(selected);drawProps()});
  body.querySelectorAll('.well').forEach(w=>{const key=w.dataset.well;
   w.addEventListener('dragover',e=>{e.preventDefault();w.classList.add('dragover')});
   w.addEventListener('dragleave',()=>w.classList.remove('dragover'));
   w.addEventListener('drop',e=>{e.preventDefault();w.classList.remove('dragover');
    const f=e.dataTransfer.getData('text/field');if(f)addToWell(key,f)});
   w.onclick=e=>{if(pendingField&&!e.target.closest('button,select')){addToWell(key,pendingField);pendingField=''}}});
  body.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{pushUndo();
   const [k,i]=b.dataset.rm.split(':');sp.wells[k].splice(+i,1);markDirty(selected);drawProps()});
  body.querySelectorAll('[data-agg]').forEach(s=>s.onchange=()=>{pushUndo();
   const [k,i]=s.dataset.agg.split(':');sp.wells[k][+i].agg=s.value;markDirty(selected)});
  body.querySelectorAll('[data-mchart]').forEach(s=>s.onchange=()=>{pushUndo();
   const [k,i]=s.dataset.mchart.split(':');sp.wells[k][+i].chart=s.value;markDirty(selected)});
  body.querySelectorAll('[data-maxis]').forEach(s=>s.onchange=()=>{pushUndo();
   const [k,i]=s.dataset.maxis.split(':');sp.wells[k][+i].axis=+s.value;markDirty(selected)})}
 else if(tab==='format'){const f=sp.format;
  body.innerHTML=`<h4>Format</h4>
   <div class="fmt-row"><span>Title</span><input type="text" id="fTitle" value="${esc(f.title)}"></div>
   <div class="fmt-row"><span>Series color</span><input type="color" id="fColor" value="${f.color||THEMES[theme].pal[0]}"></div>
   <div class="fmt-row"><span>Data labels</span><input type="checkbox" id="fLabel" ${f.label?'checked':''}></div>
   <div class="fmt-row"><span>Legend</span><select id="fLegend">${['top','bottom','left','right','hide'].map(o=>
     `<option ${o===f.legend?'selected':''}>${o}</option>`).join('')}</select></div>
   <div class="fmt-row"><span>Gridlines</span><input type="checkbox" id="fGrid" ${f.gridline?'checked':''}></div>
   <div class="fmt-row"><span>Axis labels</span><input type="checkbox" id="fAxis" ${f.axis?'checked':''}></div>
   <div class="fmt-row"><span>Smooth line</span><input type="checkbox" id="fSmooth" ${f.smooth?'checked':''}></div>
   ${sp.type==='combo'?`<div class="fmt-row"><span>Stack bars</span><input type="checkbox" id="fComboStack" ${f.comboStack?'checked':''}></div>`:''}
   ${(sp.type==='globe'||sp.type==='globebklit')?`<div class="fmt-row"><span>Show data</span><input type="checkbox" id="fShowData" ${f.showData!==false?'checked':''}></div>`:''}
   <div class="fmt-row"><span>Sort</span><select id="fSort">${['value','name'].map(o=>
     `<option ${o===f.sort?'selected':''}>${o}</option>`).join('')}</select></div>
   <div class="fmt-row"><span>Max categories (Top N)</span>
    <input type="number" id="fTopN" min="0" max="100" value="${topNOf(f)}" title="0 = all"></div>
   <div class="fmt-row"><span>Group rest as Other</span>
    <input type="checkbox" id="fShowOther" ${f.showOther!==false?'checked':''}></div>
   <div class="fmt-row"><span>Other label</span>
    <input type="text" id="fOtherLabel" value="${esc(f.otherLabel||'Other')}"></div>
   ${(sp.type==='donut'||sp.type==='pie')?`<h4>Center text</h4>
   <div class="fmt-row"><span>Show center text</span><input type="checkbox" id="fCenterShow" ${centerOf(f).show?'checked':''}></div>
   <div class="fmt-row"><span>Center label</span><input type="text" id="fCenterLabel" value="${esc(centerOf(f).label)}"
     placeholder="${esc((sp.wells.values[0]||sp.wells.y[0]||{f:'QTY'}).f)}"></div>
   <div class="fmt-row"><span>Center measure</span><select id="fCenterMeasure">
     <option value="" ${!centerOf(f).measure?'selected':''}>Visual measure</option>
     ${FIELDS.filter(x=>x.type==='number').map(x=>
       `<option ${x.name===centerOf(f).measure?'selected':''}>${x.name}</option>`).join('')}
     <option value="__count" ${centerOf(f).measure==='__count'?'selected':''}>Count of rows</option></select></div>
   <div class="fmt-row"><span>Center aggregation</span><select id="fCenterAgg"
     ${!centerOf(f).measure||centerOf(f).measure==='__count'?'disabled':''}>
     ${['sum','avg','count','min','max','distinct'].map(o=>
       `<option ${o===centerOf(f).agg?'selected':''}>${o}</option>`).join('')}</select></div>`:''}
   <div class="fmt-row"><span>Dashboard theme</span><select id="fTheme">${Object.keys(THEMES).map(o=>
     `<option ${o===theme?'selected':''}>${o}</option>`).join('')}</select></div>
   ${[['title','Title font'],['label','Label font'],['axis','Axis font'],['text','Text box font'],
     ...((sp.type==='donut'||sp.type==='pie')?[['center','Center text font']]:[])].map(([k,l])=>{const fn=fontsOf(f)[k];return `
   <h4>${l}</h4>
   <div class="font-grid">
    <select data-font="${k}:family" aria-label="${l} family">${FONTS.map(o=>`<option ${o===fn.family?'selected':''}>${o}</option>`).join('')}</select>
    <input type="number" min="8" max="72" data-font="${k}:size" value="${fn.size}" aria-label="${l} size">
    <input type="color" data-font="${k}:color" value="${fn.color||'#173f5f'}" aria-label="${l} color">
    <span class="font-toggles">
     <button type="button" data-fonttoggle="${k}:bold" class="${fn.bold?'on':''}" title="Bold" aria-label="Bold"><b>B</b></button>
     <button type="button" data-fonttoggle="${k}:italic" class="${fn.italic?'on':''}" title="Italic" aria-label="Italic"><i>I</i></button>
     <button type="button" data-fonttoggle="${k}:underline" class="${fn.underline?'on':''}" title="Underline" aria-label="Underline"><u>U</u></button>
    </span>
    <select data-font="${k}:align" aria-label="${l} align">${['left','center','right'].map(o=>`<option ${o===fn.align?'selected':''}>${o}</option>`).join('')}</select>
   </div>`}).join('')}`;
  const bind=(id,fn)=>{const el=document.getElementById(id);if(el)el.onchange=()=>{pushUndo();fn(el);markDirty(selected);drawProps()}};
  bind('fTitle',el=>{f.title=el.value;sp.title=el.value});
  bind('fColor',el=>f.color=el.value);bind('fLabel',el=>f.label=el.checked);
  bind('fLegend',el=>f.legend=el.value);bind('fGrid',el=>f.gridline=el.checked);
  bind('fAxis',el=>f.axis=el.checked);bind('fSmooth',el=>f.smooth=el.checked);
  bind('fSort',el=>f.sort=el.value);bind('fComboStack',el=>f.comboStack=el.checked);bind('fShowData',el=>f.showData=el.checked);
  bind('fTopN',el=>f.topN=Math.min(100,Math.max(0,parseInt(el.value,10)||0)));
  bind('fShowOther',el=>f.showOther=el.checked);
  bind('fOtherLabel',el=>f.otherLabel=el.value.trim()||'Other');
  bind('fCenterShow',el=>centerOf(f).show=el.checked);
  bind('fCenterLabel',el=>centerOf(f).label=el.value.trim());
  bind('fCenterMeasure',el=>centerOf(f).measure=el.value);
  bind('fCenterAgg',el=>centerOf(f).agg=el.value);
  bind('fTheme',el=>{theme=el.value;applyTheme();dirty.forEach(x=>{if(x!==selected)renderVisual(x)})});
  body.querySelectorAll('[data-font]').forEach(el=>el.onchange=()=>{pushUndo();
   const [k,prop]=el.dataset.font.split(':');fontsOf(f)[k][prop]=prop==='size'?Math.min(72,Math.max(8,+el.value||10)):el.value;
   markDirty(selected);drawProps()});
  body.querySelectorAll('[data-fonttoggle]').forEach(el=>el.onclick=()=>{pushUndo();
   const [k,prop]=el.dataset.fonttoggle.split(':');fontsOf(f)[k][prop]=!fontsOf(f)[k][prop];
   markDirty(selected);drawProps()})}
 else{const years=[...new Set(P.DATA.map(r=>r[0]))].sort();
  const countries=[...new Set(P.DATA.map(r=>P.DEMO[r[5]]||r[5]))].sort();
  const vf=sp.filters.field,vals=vf?[...new Set(P.DATA.map(r=>String(val(r,vf))))].sort().slice(0,60):[];
  body.innerHTML=`<h4>Filters on this page</h4>
   <div class="filter-box"><b>Year</b><div class="vals">${years.map(y=>
     `<label><input type="checkbox" data-pf="year" value="${y}" ${!P.sel.year.size||P.sel.year.has(y)?'checked':''}>${y}</label>`).join('')}</div></div>
   <div class="filter-box"><b>Country</b><div class="vals">${countries.map(c=>
     `<label><input type="checkbox" data-pf="country" value="${esc(c)}" ${!P.sel.country.size||P.sel.country.has(c)?'checked':''}>${esc(c)}</label>`).join('')}</div></div>
   <h4>Filters on this visual</h4>
   <div class="filter-box"><b>Field</b><select id="vfField" style="width:100%;height:32px;border:1px solid #e4e4e7;border-radius:8px">
    <option value="">None</option>${FIELDS.map(f=>`<option ${f.name===vf?'selected':''}>${f.name}</option>`).join('')}</select>
   <div class="vals" style="margin-top:8px">${vals.map(v=>
     `<label><input type="checkbox" data-vf value="${esc(v)}" ${!sp.filters.values.length||sp.filters.values.includes(v)?'checked':''}>${esc(v)}</label>`).join('')}</div></div>`;
  body.querySelectorAll('[data-pf]').forEach(cb=>cb.onchange=()=>{const key=cb.dataset.pf;
   const all=[...body.querySelectorAll(`[data-pf="${key}"]`)];
   const on=all.filter(x=>x.checked).map(x=>key==='year'?+x.value:x.value);
   P.sel[key]=on.length===all.length?new Set():new Set(on);
   P.render();dirty.forEach(renderVisual)});
  const selEl=$('#vfField');if(selEl)selEl.onchange=()=>{pushUndo();sp.filters={field:selEl.value,values:[]};
   markDirty(selected);drawProps()};
  body.querySelectorAll('[data-vf]').forEach(cb=>cb.onchange=()=>{pushUndo();
   const all=[...body.querySelectorAll('[data-vf]')],on=all.filter(x=>x.checked).map(x=>x.value);
   sp.filters.values=on.length===all.length?[]:on;markDirty(selected)})}}
/* init */
Object.keys(extras).forEach(id=>{if(specs[id]&&!document.querySelector(`[data-vid="${id}"]`))createVisualEl(id,extras[id])});
$$('#page [data-vid]').forEach(el=>{if(deleted.has(el.dataset.vid))el.style.display='none';
 el.addEventListener('pointerdown',()=>{if(document.body.classList.contains('editing'))select(el.dataset.vid)},true)});
document.querySelectorAll('.prop-tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;
 document.querySelectorAll('.prop-tabs button').forEach(x=>x.classList.toggle('on',x===b));drawProps()});
document.addEventListener('keydown',e=>{if(!document.body.classList.contains('editing'))return;
 if(e.target&&e.target.matches&&e.target.matches('input,textarea,select,[contenteditable]'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();duplicateVisual()}
 else if(e.key==='Delete'||e.key==='Backspace')deleteVisual()});
new MutationObserver(()=>{if(document.body.classList.contains('editing')){drawRibbon();drawPages();drawFields();
 if(!selected)select('combo');else drawProps();P.fit();setZoom(zoom)}})
 .observe(document.body,{attributes:true,attributeFilter:['class']});
applyTheme();applyPage();drawRibbon();drawPages();drawFields();
dirty.forEach(id=>renderVisual(id));
if(document.body.classList.contains('editing'))select(new URLSearchParams(location.search).get('sel')||'combo');
window.PowerBAEditor={specs,renderVisual,insertVisual,select,undo,redo,setZoom,addPage,
 get pages(){return pages},get selected(){return selected}};
})();
