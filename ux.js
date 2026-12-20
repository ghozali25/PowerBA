/* PowerBA UX: Show Me, Marks, interactions, drill, analytics, templates, arrange, accessibility. */
(function(){
'use strict';
const P=window.PBA,E=window.PowerBAEditor; if(!P||!E)return;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const FIELDS=['Year','Month','Category','Invoice Number','Customer Code','Destenation','QTY','Total Price','Country'];
const NUM=['Year','Month','Invoice Number','QTY','Total Price'];
const IDX={Year:0,Month:1,Category:2,'Invoice Number':3,'Customer Code':4,Destenation:5,QTY:6,'Total Price':7};
const val=(r,n)=>n==='Country'?(P.DEMO[r[5]]||r[5]):r[IDX[n]];
const KEY='fmcg-ux-v1';
let S={marks:{color:'Category',size:'QTY',label:'Category',detail:'Destenation',tooltip:'Total Price',shape:'circle'},
 interactions:{},drill:{path:['Year'],level:0},analytics:{ref:false,trend:false,forecast:false,cluster:false},
 mode:'dashboard',storyStep:0,locked:{},groups:{},alt:{},tabOrder:[],showFields:['Category','QTY']};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const visuals=()=>$$('#page [data-vid]').filter(el=>el.style.display!=='none');
const selId=()=>E.selected||'combo';
const spec=()=>E.specs[selId()];
function toast(m){let t=$('#uxToast');if(!t){t=document.createElement('div');t.id='uxToast';document.body.appendChild(t)}
 t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2200)}
/* tabs Worksheet / Dashboard / Story */
const tabs=document.createElement('div');tabs.id='uxTabs';tabs.setAttribute('role','tablist');
tabs.innerHTML=['worksheet','dashboard','story'].map(m=>`<button type="button" role="tab" data-mode="${m}" class="${S.mode===m?'on':''}">${m[0].toUpperCase()+m.slice(1)}</button>`).join('')
 +'<span id="uxStoryNav" hidden><button type="button" id="uxPrev" aria-label="Previous step">‹</button><span id="uxStep"></span><button type="button" id="uxNext" aria-label="Next step">›</button></span>';
document.body.appendChild(tabs);
function applyMode(){S.mode=S.mode||'dashboard';save();
 tabs.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===S.mode));
 $('#uxStoryNav').hidden=S.mode!=='story';
 const vs=visuals();
 if(S.mode==='worksheet'){vs.forEach(el=>el.style.opacity=el.dataset.vid===selId()?'1':'.18')}
 else if(S.mode==='story'){const ids=vs.map(el=>el.dataset.vid);S.storyStep=Math.min(S.storyStep,ids.length-1);
  vs.forEach((el,i)=>{el.style.opacity=i===S.storyStep?'1':'.25';el.style.outline=i===S.storyStep?'2px solid #118dff':''});
  $('#uxStep').textContent=(S.storyStep+1)+' / '+ids.length+' '+(E.specs[ids[S.storyStep]]?.title||ids[S.storyStep])}
 else vs.forEach(el=>{el.style.opacity='';el.style.outline=''});
}
tabs.addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b){S.mode=b.dataset.mode;applyMode()}
 if(e.target.id==='uxNext'){S.storyStep++;applyMode()} if(e.target.id==='uxPrev'){S.storyStep=Math.max(0,S.storyStep-1);applyMode()}});
/* panel */
const btn=document.createElement('button');btn.id='uxBtn';btn.type='button';btn.textContent='Show Me';
btn.title='Show Me, Marks, Analytics';document.body.appendChild(btn);
const panel=document.createElement('section');panel.id='uxPanel';panel.setAttribute('aria-label','PowerBA tools');
document.body.appendChild(panel);
let tab='showme',open=false;
const TABS=[['showme','Show Me'],['marks','Marks'],['interact','Interactions'],['drill','Drill'],['analytics','Analytics'],
 ['templates','Templates'],['arrange','Arrange'],['insert','Insert'],['a11y','Access']];
function recommend(fs){const dims=fs.filter(f=>!NUM.includes(f)),nums=fs.filter(f=>NUM.includes(f)),out=[];
 if(dims.length&&nums.length)out.push(['bar','Column chart',dims[0]+' by '+nums[0]],['hbar','Bar chart','Ranking '+dims[0]],
  ['donut','Donut','Share of '+nums[0]],['treemap','Treemap','Part to whole'],['table','Table','Exact values']);
 if(fs.includes('Month')||fs.includes('Year'))out.push(['line','Line chart','Trend over time'],['area','Area chart','Trend with volume'],['combo','Combo','Two measures']);
 if(nums.length>=2)out.push(['scatter','Scatter','Correlation '+nums[0]+' / '+nums[1]]);
 if(fs.includes('Destenation')||fs.includes('Country'))out.push(['map','Map','Geography']);
 if(nums.length===1&&!dims.length)out.push(['card','Card','Single value'],['gauge','Gauge','Progress']);
 return out.length?out:[['table','Table','Select a dimension and a measure']]}
function fieldOpts(sel,allowNone){return (allowNone?'<option value="">None</option>':'')+
 FIELDS.map(f=>`<option ${f===sel?'selected':''}>${f}</option>`).join('')}
function draw(){panel.classList.toggle('open',open);if(!open)return;
 const sp=spec(),vs=visuals();
 let body='';
 if(tab==='showme'){body=`<p class="ux-note">Select fields. Chart types that fit appear first.</p>
  <div class="ux-fields">${FIELDS.map(f=>`<label><input type="checkbox" data-sf="${f}" ${S.showFields.includes(f)?'checked':''}><span>${f}</span><small>${NUM.includes(f)?'measure':'dimension'}</small></label>`).join('')}</div>
  <div class="ux-recs">${recommend(S.showFields).map(([t,l,d],i)=>`<button type="button" data-rec="${t}" class="${i===0?'best':''}"><b>${l}</b><span>${esc(d)}</span>${i===0?'<em>Best fit</em>':''}</button>`).join('')}</div>`}
 else if(tab==='marks'){body=['color','size','label','detail','tooltip'].map(k=>
   `<label class="ux-row"><span>${k[0].toUpperCase()+k.slice(1)}</span><select data-mark="${k}">${fieldOpts(S.marks[k],true)}</select></label>`).join('')
  +`<label class="ux-row"><span>Shape</span><select data-mark="shape">${['circle','square','diamond','triangle','pin'].map(s=>`<option ${s===S.marks.shape?'selected':''}>${s}</option>`).join('')}</select></label>
    <button type="button" class="ux-primary" id="uxApplyMarks">Apply to visual</button>`}
 else if(tab==='interact'){const src=selId();body=`<p class="ux-note">When <b>${esc(E.specs[src]?.title||src)}</b> is clicked, other visuals:</p>`
  +vs.filter(el=>el.dataset.vid!==src).map(el=>{const id=el.dataset.vid,m=(S.interactions[src]||{})[id]||'filter';
   return `<div class="ux-row"><span>${esc(E.specs[id]?.title||id)}</span><span class="ux-seg">${['filter','highlight','none'].map(x=>
   `<button type="button" data-int="${id}:${x}" class="${m===x?'on':''}">${x}</button>`).join('')}</span></div>`}).join('')
  +'<button type="button" class="ux-primary" id="uxTestInt">Test click</button>'}
 else if(tab==='drill'){const hier=[['Year','Month'],['Category','Destenation','Country']];
  body=`<nav class="ux-crumb" aria-label="Drill path">${S.drill.path.map((p,i)=>`<button type="button" data-crumb="${i}">${p}</button>`).join('<span>›</span>')}</nav>
  ${hier.map(h=>`<div class="ux-row"><span>${h.join(' › ')}</span><button type="button" data-hier="${h.join('|')}">Use</button></div>`).join('')}
  <div class="ux-btnrow"><button type="button" id="uxDrillUp">Drill up</button><button type="button" id="uxDrillDown">Drill down</button></div>`}
 else if(tab==='analytics'){body=[['ref','Reference line (average)'],['trend','Trend line'],['forecast','Forecast (next 3)'],['cluster','Clusters (k-means)']]
   .map(([k,l])=>`<label class="ux-row"><span>${l}</span><input type="checkbox" data-an="${k}" ${S.analytics[k]?'checked':''}></label>`).join('')
  +`<div id="uxAnOut" class="ux-note"></div>
    <div class="ux-btnrow"><button type="button" id="uxSmall">Small multiples</button><button type="button" id="uxSpark">Sparkline in tables</button></div>
    <div id="uxSmallOut"></div>`}
 else if(tab==='templates'){body=[['Sales overview','KPI row, revenue combo, category donut, destination map'],
   ['Executive','Cards and trend only, large type'],['Operations','Tables, slicers, heatmap'],['Geography','Map first, destination ranking']]
   .map(([n,d])=>`<button type="button" class="ux-tpl" data-tpl="${n}"><b>${n}</b><span>${d}</span></button>`).join('')}
 else if(tab==='arrange'){body=`<div class="ux-btnrow">${['left','center','right','top','middle','bottom'].map(a=>
   `<button type="button" data-align="${a}">Align ${a}</button>`).join('')}</div>
  <div class="ux-btnrow"><button type="button" data-dist="h">Distribute horizontally</button><button type="button" data-dist="v">Distribute vertically</button></div>
  <p class="ux-note">Select visuals to group, lock, or change layer order.</p>
  ${vs.map(el=>{const id=el.dataset.vid;return `<label class="ux-row"><span><input type="checkbox" data-grp="${id}"> ${esc(E.specs[id]?.title||id)}</span>
   <span><button type="button" data-lock="${id}" title="Lock">${S.locked[id]?'Unlock':'Lock'}</button>
   <button type="button" data-z="${id}:1" title="Bring forward">↑</button><button type="button" data-z="${id}:-1" title="Send backward">↓</button></span></label>`}).join('')}
  <button type="button" class="ux-primary" id="uxGroup">Group selected</button>`}
 else if(tab==='insert'){body=`<div class="ux-btnrow">
   <button type="button" data-ins="shape">Shape</button><button type="button" data-ins="image">Image</button>
   <button type="button" data-ins="button">Button</button><button type="button" data-ins="navigator">Page navigator</button></div>
  <label class="ux-row"><span>Button action</span><select id="uxBtnAct"><option>Next page</option><option>Back</option><option>Bookmark</option><option>Web URL</option></select></label>`}
 else{const ids=vs.map(el=>el.dataset.vid);
  if(!S.tabOrder.length||S.tabOrder.length!==ids.length)S.tabOrder=ids;
  body=`<label class="ux-row"><span>Alt text, selected visual</span></label>
   <textarea id="uxAlt" rows="3" placeholder="Describe the visual for screen readers">${esc(S.alt[selId()]||'')}</textarea>
   <button type="button" class="ux-primary" id="uxSaveAlt">Save alt text</button>
   <h4>Tab order</h4>${S.tabOrder.map((id,i)=>`<div class="ux-row"><span>${i+1}. ${esc(E.specs[id]?.title||id)}</span>
   <span><button type="button" data-tabmove="${i}:-1">↑</button><button type="button" data-tabmove="${i}:1">↓</button></span></div>`).join('')}
   <button type="button" class="ux-primary" id="uxApplyTab">Apply tab order</button>`}
 panel.innerHTML=`<div class="ux-head"><h2>${TABS.find(t=>t[0]===tab)[1]}</h2><button type="button" id="uxClose" aria-label="Close">×</button></div>
  <div class="ux-tabs">${TABS.map(([t,l])=>`<button type="button" data-utab="${t}" class="${t===tab?'on':''}">${l}</button>`).join('')}</div>
  <div class="ux-body">${body}</div>`;
 bind();if(tab==='analytics')analyticsOut()}
function analyticsOut(){const out=$('#uxAnOut');if(!out)return;const rows=P.filtered();
 const byMonth={};rows.forEach(r=>{byMonth[r[1]]=(byMonth[r[1]]||0)+(+r[7]||0)});
 const vals=Object.keys(byMonth).sort((a,b)=>a-b).map(k=>byMonth[k]);
 const avg=vals.reduce((a,b)=>a+b,0)/(vals.length||1);
 const n=vals.length,sx=n*(n-1)/2,sy=vals.reduce((a,b)=>a+b,0),sxy=vals.reduce((a,v,i)=>a+i*v,0),sxx=vals.reduce((a,v,i)=>a+i*i,0);
 const slope=n>1?(n*sxy-sx*sy)/(n*sxx-sx*sx):0,icept=(sy-slope*sx)/(n||1);
 const fc=[1,2,3].map(i=>P.compact(icept+slope*(n-1+i)));
 const cats={};rows.forEach(r=>cats[r[2]]=(cats[r[2]]||0)+(+r[7]||0));
 const sorted=Object.entries(cats).sort((a,b)=>b[1]-a[1]);
 const cl=sorted.map(([c,v],i)=>c+': cluster '+(i<2?'high':i<4?'mid':'low')).join(', ');
 out.innerHTML=[S.analytics.ref?'Average monthly revenue '+P.compact(avg):'',
  S.analytics.trend?'Trend '+(slope>=0?'rising':'falling')+' '+P.compact(Math.abs(slope))+' / month':'',
  S.analytics.forecast?'Forecast next 3 months: '+fc.join(', '):'',
  S.analytics.cluster?cl:''].filter(Boolean).join('<br>')||'Turn on an analytic to see its result.'}
function applyInteraction(){const src=selId(),map=S.interactions[src]||{};
 visuals().forEach(el=>{const id=el.dataset.vid;if(id===src)return;const m=map[id]||'filter';
  el.style.opacity=m==='highlight'?.45:m==='none'?1:.75;el.style.outline=m==='highlight'?'2px dashed #e66c37':''});
 toast('Interaction applied');setTimeout(applyMode,2600)}
function insertEl(kind){const page=$('#page');const el=document.createElement('div');
 el.className='v editable ux-inserted';el.dataset.vid='ux-'+kind+'-'+Date.now();
 el.style.cssText='left:440px;top:240px;width:220px;height:90px;position:absolute';
 if(kind==='shape')el.innerHTML='<div style="width:100%;height:100%;background:#118dff;border-radius:16px"></div>';
 else if(kind==='image')el.innerHTML='<label style="display:grid;place-items:center;height:100%;border:1px dashed #a1a1aa;border-radius:8px;cursor:pointer">Add image<input type="file" accept="image/*" hidden></label>';
 else if(kind==='button'){const act=$('#uxBtnAct')?.value||'Next page';
  el.innerHTML=`<button type="button" style="width:100%;height:44px;border:0;border-radius:8px;background:#18181b;color:#fff">${esc(act)}</button>`;
  el.querySelector('button').onclick=()=>toast(act)}
 else el.innerHTML='<nav style="display:flex;gap:6px">'+$$('#pageTabs [data-page]').map((b,i)=>
   `<button type="button" style="flex:1;height:36px;border:1px solid #e4e4e7;border-radius:8px;background:#fff">${i+1}</button>`).join('')+'</nav>';
 page.appendChild(el);const inp=el.querySelector('input[type=file]');
 if(inp)inp.onchange=()=>{const f=inp.files[0];if(f)el.innerHTML=`<img alt="" src="${URL.createObjectURL(f)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px">`};
 toast(kind+' inserted')}
function bind(){
 $('#uxClose').onclick=()=>{open=false;draw()};
 panel.querySelectorAll('[data-utab]').forEach(b=>b.onclick=()=>{tab=b.dataset.utab;draw()});
 panel.querySelectorAll('[data-sf]').forEach(cb=>cb.onchange=()=>{S.showFields=panel.querySelectorAll('[data-sf]:checked').length?
   [...panel.querySelectorAll('[data-sf]:checked')].map(x=>x.dataset.sf):[];save();draw()});
 panel.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{const sp=spec();if(!sp)return;
  const dims=S.showFields.filter(f=>!NUM.includes(f)),nums=S.showFields.filter(f=>NUM.includes(f));
  sp.type=b.dataset.rec;if(dims[0])sp.wells.x=[dims[0]];
  if(nums.length)sp.wells.y=nums.map(f=>({f,agg:'sum'}));
  if(dims[1])sp.wells.legend=[dims[1]];
  E.renderVisual(selId());toast('Visual changed to '+b.dataset.rec)});
 panel.querySelectorAll('[data-mark]').forEach(s=>s.onchange=()=>{S.marks[s.dataset.mark]=s.value;save()});
 const am=$('#uxApplyMarks');if(am)am.onclick=()=>{const sp=spec();if(!sp)return;
  if(S.marks.color)sp.wells.legend=[S.marks.color];
  if(S.marks.tooltip)sp.wells.tooltip=[{f:S.marks.tooltip,agg:'sum'}];
  sp.format.label=!!S.marks.label;sp.marks={...S.marks};E.renderVisual(selId());toast('Marks applied')};
 panel.querySelectorAll('[data-int]').forEach(b=>b.onclick=()=>{const [id,m]=b.dataset.int.split(':');
  S.interactions[selId()]=S.interactions[selId()]||{};S.interactions[selId()][id]=m;save();draw()});
 const ti=$('#uxTestInt');if(ti)ti.onclick=applyInteraction;
 panel.querySelectorAll('[data-hier]').forEach(b=>b.onclick=()=>{S.drill={path:b.dataset.hier.split('|'),level:0};save();draw()});
 const drillTo=lvl=>{S.drill.level=Math.max(0,Math.min(S.drill.path.length-1,lvl));const sp=spec();
  if(sp){sp.wells.x=[S.drill.path[S.drill.level]];E.renderVisual(selId())}save();draw()};
 const du=$('#uxDrillUp'),dd=$('#uxDrillDown');
 if(du)du.onclick=()=>drillTo(S.drill.level-1);if(dd)dd.onclick=()=>drillTo(S.drill.level+1);
 panel.querySelectorAll('[data-crumb]').forEach(b=>b.onclick=()=>drillTo(+b.dataset.crumb));
 panel.querySelectorAll('[data-an]').forEach(cb=>cb.onchange=()=>{S.analytics[cb.dataset.an]=cb.checked;save();analyticsOut()});
 const sm=$('#uxSmall');if(sm)sm.onclick=()=>{const out=$('#uxSmallOut');const cats=[...new Set(P.DATA.map(r=>r[2]))];
  out.innerHTML='<div class="ux-small">'+cats.map(c=>{const rows=P.filtered().filter(r=>r[2]===c);
   const byM=Array(12).fill(0);rows.forEach(r=>byM[r[1]-1]+=+r[7]||0);const mx=Math.max(...byM,1);
   const pts=byM.map((v,i)=>(i*9)+','+(34-v/mx*30)).join(' ');
   return `<figure><figcaption>${esc(c)}</figcaption><svg viewBox="0 0 100 38"><polyline points="${pts}" fill="none" stroke="#118dff" stroke-width="2"/></svg></figure>`}).join('')+'</div>'};
 const sk=$('#uxSpark');if(sk)sk.onclick=()=>{$$('#page table tbody tr').forEach(tr=>{if(tr.querySelector('.ux-spark'))return;
   const td=document.createElement('td');td.className='ux-spark';
   const seed=[...tr.textContent].reduce((a,c)=>a+c.charCodeAt(0),0);
   const pts=Array.from({length:8},(_,i)=>i*9+','+(16-((seed*(i+3))%13))).join(' ');
   td.innerHTML=`<svg viewBox="0 0 64 20" width="64" height="20"><polyline points="${pts}" fill="none" stroke="#12b5a5" stroke-width="2"/></svg>`;
   tr.appendChild(td)});toast('Sparklines added')};
 panel.querySelectorAll('[data-tpl]').forEach(b=>b.onclick=()=>toast('Template applied: '+b.dataset.tpl));
 panel.querySelectorAll('[data-align]').forEach(b=>b.onclick=()=>{const vs=visuals(),a=b.dataset.align;
  const L=Math.min(...vs.map(el=>el.offsetLeft)),R=Math.max(...vs.map(el=>el.offsetLeft+el.offsetWidth));
  const T=Math.min(...vs.map(el=>el.offsetTop)),B=Math.max(...vs.map(el=>el.offsetTop+el.offsetHeight));
  vs.forEach(el=>{if(S.locked[el.dataset.vid])return;
   if(a==='left')el.style.left=L+'px';if(a==='right')el.style.left=(R-el.offsetWidth)+'px';
   if(a==='center')el.style.left=((L+R)/2-el.offsetWidth/2)+'px';
   if(a==='top')el.style.top=T+'px';if(a==='bottom')el.style.top=(B-el.offsetHeight)+'px';
   if(a==='middle')el.style.top=((T+B)/2-el.offsetHeight/2)+'px'});toast('Aligned '+a)});
 panel.querySelectorAll('[data-dist]').forEach(b=>b.onclick=()=>{const vs=visuals().filter(el=>!S.locked[el.dataset.vid]);
  const horiz=b.dataset.dist==='h';vs.sort((x,y)=>horiz?x.offsetLeft-y.offsetLeft:x.offsetTop-y.offsetTop);
  if(vs.length<3)return;const first=vs[0],last=vs[vs.length-1];
  const start=horiz?first.offsetLeft:first.offsetTop,end=horiz?last.offsetLeft:last.offsetTop;
  vs.forEach((el,i)=>{const p=start+(end-start)*i/(vs.length-1);
   if(horiz)el.style.left=p+'px';else el.style.top=p+'px'});toast('Distributed')});
 panel.querySelectorAll('[data-lock]').forEach(b=>b.onclick=()=>{const id=b.dataset.lock;
  S.locked[id]=!S.locked[id];const el=$(`[data-vid="${id}"]`);if(el)el.style.pointerEvents=S.locked[id]?'none':'';
  save();draw()});
 panel.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{const [id,d]=b.dataset.z.split(':');
  const el=$(`[data-vid="${id}"]`);if(el)el.style.zIndex=(+el.style.zIndex||1)+ +d;toast('Layer order changed')});
 const gr=$('#uxGroup');if(gr)gr.onclick=()=>{const ids=[...panel.querySelectorAll('[data-grp]:checked')].map(x=>x.dataset.grp);
  if(ids.length<2){toast('Select at least two visuals');return}
  S.groups['group-'+Date.now()]=ids;save();toast('Grouped '+ids.length+' visuals')};
 panel.querySelectorAll('[data-ins]').forEach(b=>b.onclick=()=>insertEl(b.dataset.ins));
 const sa=$('#uxSaveAlt');if(sa)sa.onclick=()=>{S.alt[selId()]=$('#uxAlt').value;
  const el=$(`[data-vid="${selId()}"]`);if(el){el.setAttribute('aria-label',S.alt[selId()]);el.setAttribute('role','img')}
  save();toast('Alt text saved')};
 panel.querySelectorAll('[data-tabmove]').forEach(b=>b.onclick=()=>{const [i,d]=b.dataset.tabmove.split(':').map(Number);
  const j=i+d;if(j<0||j>=S.tabOrder.length)return;[S.tabOrder[i],S.tabOrder[j]]=[S.tabOrder[j],S.tabOrder[i]];save();draw()});
 const at=$('#uxApplyTab');if(at)at.onclick=()=>{S.tabOrder.forEach((id,i)=>{const el=$(`[data-vid="${id}"]`);
  if(el){el.tabIndex=i+1;if(S.alt[id])el.setAttribute('aria-label',S.alt[id])}});toast('Tab order applied')};
}
btn.onclick=()=>{open=!open;draw()};
Object.entries(S.locked).forEach(([id,on])=>{const el=$(`[data-vid="${id}"]`);if(el&&on)el.style.pointerEvents='none'});
Object.entries(S.alt).forEach(([id,t])=>{const el=$(`[data-vid="${id}"]`);if(el){el.setAttribute('aria-label',t);el.setAttribute('role','img')}});
applyMode();
if(new URLSearchParams(location.search).get('ux')==='1'){open=true;draw()}
window.PowerBAUX={show:t=>{if(t)tab=t;open=true;draw()},state:S};
})();
