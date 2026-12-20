/* PowerBA visual host (P1/P2 fidelity): support matrix, interaction state
   (cross-filter/highlight, synced slicers, drill, bookmarks), analytics
   lines, query cache. UMD browser + node. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;root.PbixHost=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
/* Built-in Power BI visual -> PowerBA adapter. status: interactive |
   partial (rendered, some formatting/interaction missing) | placeholder. */
const SUPPORT={
 clusteredColumnChart:['bklit bar','interactive'],clusteredBarChart:['bklit bar','interactive'],
 columnChart:['bklit bar','interactive'],barChart:['bklit bar','interactive'],
 stackedColumnChart:['bklit stacked bar','interactive'],stackedBarChart:['bklit stacked bar','interactive'],
 hundredPercentStackedColumnChart:['bklit stacked bar','partial'],hundredPercentStackedBarChart:['bklit stacked bar','partial'],
 lineChart:['bklit line','interactive'],areaChart:['bklit area','interactive'],stackedAreaChart:['bklit area','partial'],
 lineStackedColumnComboChart:['bklit composed','interactive'],lineClusteredColumnComboChart:['bklit composed','interactive'],
 pieChart:['bklit pie','interactive'],donutChart:['bklit donut','interactive'],
 treemap:['echarts treemap','interactive'],scatterChart:['bklit scatter','partial'],
 funnelChart:['bklit funnel','interactive'],gauge:['bklit gauge','interactive'],
 card:['kpi card','interactive'],cardVisual:['kpi card','interactive'],multiRowCard:['kpi card','partial'],
 kpi:['kpi card','partial'],slicer:['chips/dropdown','interactive'],
 tableEx:['html table','interactive'],pivotTable:['html matrix','partial'],matrix:['html matrix','partial'],
 filledMap:['choropleth','interactive'],shapeMap:['shape choropleth','interactive'],
 map:['bubble map','interactive'],azureMap:['bubble map','partial'],
 textbox:['rich text','interactive'],shape:['shape','interactive'],image:['image','interactive'],
 actionButton:['button/bookmark','interactive'],pageNavigator:['page chips','interactive'],
 bookmarkNavigator:['bookmark chips','interactive'],basicShape:['shape','interactive'],
 waterfallChart:['bklit waterfall','partial'],ribbonChart:['bklit area','partial'],
 decompositionTreeVisual:['tree (original)','partial'],keyDriversVisual:['placeholder','placeholder'],
 qnaVisual:['placeholder','placeholder'],paginatedReportVisual:['placeholder','placeholder'],
 scriptVisual:['placeholder','placeholder'],pythonVisual:['placeholder','placeholder'],rVisual:['placeholder','placeholder'],
};
function classify(visual,data){
 const t=String(visual&&visual.type||'');
 const hit=SUPPORT[t];
 if(!hit)return{type:t,adapter:'custom placeholder',status:'placeholder',reason:'Custom/AppSource visual: code not run, data fields shown'};
 if(data===null&&!/textbox|shape|image|actionButton|Navigator/i.test(t))
   return{type:t,adapter:hit[0],status:'partial',reason:'No data returned for current filter context'};
 return{type:t,adapter:hit[0],status:hit[1],reason:hit[1]==='partial'?'Rendered; some Power BI formatting/interaction not mapped':''};
}
function fidelity(spec,datas){
 let total=0,interactive=0,partial=0,placeholder=0;const rows=[];
 (spec.pages||[]).forEach((p,pi)=>p.visuals.forEach((v,i)=>{
  const c=classify(v,datas?datas[pi]&&datas[pi][i]:v.data);total++;
  if(c.status==='interactive')interactive++;else if(c.status==='partial')partial++;else placeholder++;
  rows.push({page:p.name,title:v.title||'',...c});}));
 return{total,interactive,partial,placeholder,rows};
}
/* Analytics pane equivalents computed from the visual's own series. */
function analytics(data){
 if(!data||data.kind!=='chart'||!data.series.length)return null;
 const vals=data.series[0].data.map(v=>v==null?null:Number(v));
 const nums=vals.filter(v=>v!=null&&!isNaN(v));if(nums.length<2)return null;
 const sorted=[...nums].sort((a,b)=>a-b);
 const avg=nums.reduce((a,b)=>a+b,0)/nums.length;
 const median=sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
 const pct=p=>sorted[Math.min(sorted.length-1,Math.max(0,Math.floor(p*sorted.length)))];
 const n=vals.length,xs=vals.map((v,i)=>v==null?null:i).filter(v=>v!=null);
 const mx=xs.reduce((a,b)=>a+b,0)/xs.length;
 let num=0,den=0;xs.forEach(i=>{num+=(i-mx)*(vals[i]-avg);den+=(i-mx)*(i-mx)});
 const slope=den?num/den:0,intercept=avg-slope*mx;
 const trend=vals.map((_,i)=>intercept+slope*i);
 const forecast=[1,2,3].map(k=>intercept+slope*(n-1+k));
 /* simple 2-cluster split on values (key-influencer style grouping) */
 const lo=nums.filter(v=>v<=median),hi=nums.filter(v=>v>median);
 const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 return{average:avg,median,p25:pct(.25),p75:pct(.75),trend,forecast,
  clusters:[{label:'Lower half',count:lo.length,mean:mean(lo)},{label:'Upper half',count:hi.length,mean:mean(hi)}]};
}
function withAnalytics(data,opts){
 const a=analytics(data);if(!a)return data;
 const series=data.series.map(s=>({name:s.name,data:[...s.data]}));
 let labels=[...data.labels];
 const pad=arr=>arr.concat([null,null,null]);
 if(opts.forecast){labels=labels.concat(['+1','+2','+3']);
  series.forEach(s=>{s.data=pad(s.data)});
  series.push({name:'Forecast',data:data.labels.map(()=>null).concat(a.forecast)});}
 if(opts.average)series.push({name:'Average',data:labels.map(()=>a.average)});
 if(opts.median)series.push({name:'Median',data:labels.map(()=>a.median)});
 if(opts.trend)series.push({name:'Trend',data:opts.forecast?pad(a.trend):a.trend});
 return{...data,labels,series,analytics:a};
}
/* Interaction state. Selections cross-filter every visual except their
   source (source keeps highlight). Slicers sync by field across pages.
   Drill level is per visual. Bookmarks snapshot selections+slicers. */
function createState(){
 const selections=new Map(),slicers=new Map(),drill=new Map(),interactions=new Map();
 let mode='filter';
 const key=f=>String(f.table||'')+'.'+String(f.column||f.field||'');
 return{
  get mode(){return mode},setMode(m){mode=m==='highlight'?'highlight':'filter'},
  toggleSelection(sourceId,field,value,ctrl){
   const cur=selections.get(sourceId);
   if(cur&&cur.field===key(field)&&cur.values.map(String).includes(String(value))&&!ctrl){selections.delete(sourceId);return null}
   const values=ctrl&&cur&&cur.field===key(field)?[...new Set([...cur.values,value])]:[value];
   const sel={sourceId,table:field.table||'',column:field.column||field.field,field:key(field),values};
   selections.set(sourceId,sel);return sel;},
  clearSelections(){selections.clear()},
  selectionList(){return[...selections.values()]},
  setSlicer(field,values){const k=key(field);
   if(!values||!values.length)slicers.delete(k);
   else slicers.set(k,{table:field.table||'',column:field.column||field.field,field:k,values:[...values]});},
  slicerValues(field){const s=slicers.get(key(field));return s?s.values:[]},
  slicerList(){return[...slicers.values()]},
  setInteraction(sourceId,targetId,kind){interactions.set(sourceId+'->'+targetId,kind)},
  interactionFor(sourceId,targetId){return interactions.get(sourceId+'->'+targetId)||mode},
  filtersFor(visualId,ownField){
   /* A slicer must not filter its own option list: selecting Year=2019
      used to make 2020-2022 vanish, so multi-select / changing the
      selection was impossible without clicking All first. Same for a
      cross-filter on the slicer's own column. */
   const own=ownField?key(ownField):null;
   const sameField=f=>own&&(key(f)===own||
     ((!f.table||!ownField.table)&&String(f.column||f.field||'')===String(ownField.column||ownField.field||'')));
   const out=[];
   slicers.forEach(s=>{if(!sameField(s))out.push({table:s.table,column:s.column,values:s.values,op:'in',source:'slicer'})});
   if(mode==='filter')selections.forEach(s=>{
    if(s.sourceId===visualId||sameField(s))return;
    if(this.interactionFor(s.sourceId,visualId)==='none')return;
    out.push({table:s.table,column:s.column,values:s.values,op:'in',source:s.sourceId});});
   return out;},
  drillLevel(id){return drill.get(id)||0},
  drill(id,delta,max){const v=Math.max(0,Math.min(max||0,(drill.get(id)||0)+delta));drill.set(id,v);return v},
  snapshot(){return JSON.parse(JSON.stringify({selections:[...selections],slicers:[...slicers],drill:[...drill],mode}))},
  restore(s){if(!s)return;selections.clear();slicers.clear();drill.clear();
   (s.selections||[]).forEach(([k,v])=>selections.set(k,v));
   (s.slicers||[]).forEach(([k,v])=>slicers.set(k,v));
   (s.drill||[]).forEach(([k,v])=>drill.set(k,v));mode=s.mode||'filter';},
 };
}
/* LRU query cache: visual data keyed by fields+filters+drill. */
function createCache(limit){
 const map=new Map();let hits=0,misses=0;const max=limit||200;
 return{
  get(k){if(!map.has(k)){misses++;return undefined}hits++;const v=map.get(k);map.delete(k);map.set(k,v);return v},
  set(k,v){map.set(k,v);while(map.size>max)map.delete(map.keys().next().value);return v},
  clear(){map.clear()},stats(){return{hits,misses,size:map.size}}};
}
return{SUPPORT,classify,fidelity,analytics,withAnalytics,createState,createCache};
});
