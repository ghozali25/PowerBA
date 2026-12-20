/* PowerBA parity: page setup, model/data views, DAX, bookmarks, Q&A, service. */
(function(){
'use strict';
const P=window.PBA; if(!P)return;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null||isNaN(n)?'—':Math.abs(n)>=1e12?(n/1e12).toFixed(2)+'T':Math.abs(n)>=1e9?(n/1e9).toFixed(2)+'B':Math.abs(n)>=1e6?(n/1e6).toFixed(2)+'M':Math.abs(n)<1&&n!==0?n.toFixed(4):Math.round(n).toLocaleString('en-US');
const KEY='powerba-parity-v1';
const COLS=['Year','Month','Category','InvoiceNumber','CustomerCode','Destenation','QTY','TotalPrice'];
const LABEL={InvoiceNumber:'Invoice Number',CustomerCode:'Customer Code',TotalPrice:'Total Price'};
const rowsObj=()=>P.DATA.map(r=>{const o={};COLS.forEach((c,i)=>o[c]=r[i]);o.Country=P.DEMO[r[5]]||r[5];return o});
let S={page:{preset:'16:9',w:1280,h:720,fit:'fit'},
 measures:[{name:'Total Revenue',expr:'SUM(Sales[TotalPrice])'},{name:'Total QTY',expr:'SUM(Sales[QTY])'},
  {name:'Avg Price',expr:'DIVIDE([Total Revenue],[Total QTY])'},{name:'Orders',expr:'COUNTROWS(Sales)'}],
 calcCols:[],rels:[{id:'r1',from:'Sales.Destenation',to:'Demographic.Code',card:'many-to-one',cross:'single',active:true}],
 tablePos:{Sales:{x:30,y:40},Demographic:{x:330,y:40},Measures:{x:180,y:300}},
 bookmarks:[],syncSlicers:true,drill:{field:'Category',page:'Drillthrough'},tooltip:{visual:'kpis',title:'KPI detail'},
 cf:{enabled:false,field:'TotalPrice',min:'#fee2e2',max:'#118dff',bars:true},
 kpiTarget:2000000000000,rls:{role:'All',country:''},sensitivity:'Internal',
 workspace:'My workspace',dataset:'FMCG Export',refresh:{freq:'Daily',time:'06:00',gateway:'PowerBA gateway'},
 comments:[],subs:[],alerts:[],published:false,pq:{renames:{},hidden:[],types:{}}};
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o)S=Object.assign(S,o)}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
let tab='page',open=false;
const ico=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const ICON={report:'M4 20V10M10 20V4M16 20v-8M22 20H2',data:'M4 5h16M4 12h16M4 19h16M9 5v14',model:'M5 5h6v6H5zM13 13h6v6h-6zM11 8h5a2 2 0 012 2v3',
 dax:'M5 4h14M5 12h14M5 20h14M8 8l-2 4 2 4M16 8l2 4-2 4',bookmark:'M6 3h12v18l-6-4-6 4z',qa:'M21 12a8 8 0 11-3-6.2L21 5l-.8 3A8 8 0 0121 12zM9.5 9.5a2.5 2.5 0 115 .5c-.7.7-2.5 1-2.5 2.5M12 17h.01',
 service:'M4 17a8 8 0 1116 0M12 17l4-5M2 21h20',eye:'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
 eyeOff:'M3 3l18 18M10 5.2A9.8 9.8 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 3.7M6 7A16.6 16.6 0 002 12s3.5 7 10 7c1.5 0 2.9-.4 4-1',
 lock:'M6 11V8a6 6 0 1112 0v3M5 11h14v10H5z',x:'M6 6l12 12M18 6L6 18',play:'M6 4l14 8-14 8z',trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14'};
/* ---------- page size ---------- */
const PRESETS={'16:9':[1280,720],'4:3':[1024,768],'A4 portrait':[794,1123],'A4 landscape':[1123,794],
 Letter:[816,1056],'Letter landscape':[1056,816],Mobile:[390,844],Custom:null};
function applyPageSize(){
 const page=$('#page');if(!page)return;
 page.style.width=S.page.w+'px';page.style.height=S.page.h+'px';
 fitPage();
}
function fitPage(){
 const page=$('#page'),wrap=$('#wrap');if(!page||!wrap)return;
 const nav=innerWidth>820?(document.body.classList.contains('pba-collapsed')?56:232)+(document.body.classList.contains('editing')?748:0):0;
 let s;
 if(S.page.fit==='actual')s=1;
 else if(S.page.fit==='width')s=Math.min(1.5,(innerWidth-nav-16)/S.page.w);
 else s=Math.min(1,(innerWidth-nav-16)/S.page.w,(innerHeight-90)/S.page.h);
 s=Math.max(.15,s);
 page.style.transform=`scale(${s})`;
 wrap.style.width=S.page.w*s+'px';wrap.style.height=S.page.h*s+'px';
 Object.values(P.charts||{}).forEach(c=>{try{c.resize()}catch(e){}});
}
P.fit=fitPage;addEventListener('resize',fitPage);
/* ---------- shell ---------- */
const rail=document.createElement('nav');rail.id='parityRail';rail.setAttribute('aria-label','Views');
rail.innerHTML=[['page','Report',ICON.report],['data','Data',ICON.data],['model','Model',ICON.model],
 ['dax','DAX',ICON.dax],['marks','Marks',ICON.bookmark],['qa','Q&A',ICON.qa],['service','Service',ICON.service]]
 .map(([t,l,i])=>`<button type="button" data-ptab="${t}" title="${l}">${ico(i)}${l}</button>`).join('');
document.body.appendChild(rail);
const panel=document.createElement('section');panel.id='parityPanel';panel.setAttribute('aria-label','PowerBA');
document.body.appendChild(panel);
const tip=document.createElement('div');tip.id='tooltipPage';document.body.appendChild(tip);
function show(t){tab=t;open=true;draw()}
function hide(){open=false;panel.classList.remove('open');rail.querySelectorAll('button').forEach(b=>b.classList.remove('on'))}
rail.addEventListener('click',e=>{const b=e.target.closest('[data-ptab]');if(!b)return;
 if(open&&tab===b.dataset.ptab)hide();else show(b.dataset.ptab)});
const TABS=[['page','Page'],['data','Data'],['model','Model'],['dax','DAX'],['marks','Bookmarks'],
 ['sel','Selection'],['qa','Q&A'],['service','Service']];
function draw(){
 panel.classList.toggle('open',open);
 rail.querySelectorAll('button').forEach(b=>b.classList.toggle('on',open&&b.dataset.ptab===tab));
 if(!open)return;
 const body={page:pageHTML,data:dataHTML,model:modelHTML,dax:daxHTML,marks:marksHTML,sel:selHTML,qa:qaHTML,service:serviceHTML}[tab]();
 panel.innerHTML=`<div class="parity-head"><h2>${{page:'Page setup',data:'Data view',model:'Model view',dax:'DAX',marks:'Bookmarks',sel:'Selection',qa:'Q&A',service:'Service'}[tab]}</h2>
 <button class="pbtn" data-close aria-label="Close">${ico(ICON.x)}</button></div>
 <div class="parity-tabs">${TABS.map(([t,l])=>`<button data-tab="${t}" class="${t===tab?'on':''}">${l}</button>`).join('')}</div>
 <div class="parity-body">${body}</div>`;
 panel.querySelector('[data-close]').onclick=hide;
 panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>show(b.dataset.tab));
 ({page:bindPage,data:bindData,model:bindModel,dax:bindDax,marks:bindMarks,sel:bindSel,qa:bindQa,service:bindService}[tab]||(()=>{}))();
}
const val=id=>{const e=document.getElementById(id);return e?e.value:''};
/* ---------- page tab ---------- */
function pageHTML(){
 const p=S.page;
 return `<h3>Canvas size</h3><div class="prow">${Object.keys(PRESETS).map(k=>
  `<button class="chipbtn ${p.preset===k?'on':''}" data-preset="${k}">${k}</button>`).join('')}</div>
 <div class="pgrid"><div><label>Width (px)</label><input type="number" id="pgW" value="${p.w}"></div>
 <div><label>Height (px)</label><input type="number" id="pgH" value="${p.h}"></div></div>
 <label>Fit</label><select id="pgFit">${['fit','width','actual'].map(f=>
  `<option ${p.fit===f?'selected':''} value="${f}">${{fit:'Fit to page',width:'Fit to width',actual:'Actual size'}[f]}</option>`).join('')}</select>
 <p class="pmuted">Current: ${p.w} × ${p.h}px</p>
 <h3>Export</h3><div class="prow"><button class="pbtn" id="expPng">PNG</button>
 <button class="pbtn" id="expPdf">PDF</button><button class="pbtn" id="expSpec">Report JSON</button></div>
 <h3>Publish</h3><div class="prow"><button class="pbtn primary" id="publishBtn">${S.published?'Published':'Publish'}</button>
 <button class="pbtn" id="embedBtn">Embed code</button></div><div id="embedOut"></div>
 <h3>Theme</h3><div class="prow"><button class="pbtn" id="themeExport">Export theme</button>
 <label class="pbtn" style="flex:none">Import theme<input type="file" id="themeImport" accept=".json" hidden></label></div>
 <h3>Conditional formatting</h3>
 <label><input type="checkbox" id="cfOn" ${S.cf.enabled?'checked':''}> Apply to tables</label>
 <label><input type="checkbox" id="cfBars" ${S.cf.bars?'checked':''}> Data bars</label>
 <div class="pgrid"><div><label>Minimum</label><input type="text" id="cfMin" value="${S.cf.min}"></div>
 <div><label>Maximum</label><input type="text" id="cfMax" value="${S.cf.max}"></div></div>
 <h3>KPI target</h3><label>Total Price target</label>
 <input type="number" id="kpiTarget" value="${S.kpiTarget}"><div id="kpiOut"></div>
 <h3>Sync slicers</h3><label><input type="checkbox" id="syncSlicers" ${S.syncSlicers?'checked':''}> Sync slicers across pages</label>
 <h3>Drillthrough</h3><div class="pgrid"><div><label>Field</label><select id="drillField">
 ${['Category','Destenation','Country','Year'].map(f=>`<option ${S.drill.field===f?'selected':''}>${f}</option>`).join('')}</select></div>
 <div><label>Target page</label><input type="text" id="drillPage" value="${esc(S.drill.page)}"></div></div>
 <div class="prow"><input type="text" id="drillVal" placeholder="Value, e.g. Category4">
 <button class="pbtn" id="drillGo">Drillthrough</button></div><div id="drillOut"></div>
 <h3>Tooltip page</h3><div class="pgrid"><div><label>Visual</label><select id="tipVisual">
 ${['kpis','combo','donut','dest','pivot','tblYear'].map(v=>`<option ${S.tooltip.visual===v?'selected':''}>${v}</option>`).join('')}</select></div>
 <div><label>Title</label><input type="text" id="tipTitle" value="${esc(S.tooltip.title)}"></div></div>`;
}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
function exportPNG(){
 const page=$('#page'),clone=page.cloneNode(true);
 clone.querySelectorAll('canvas').forEach(cv=>{const img=document.createElement('img');
  try{img.src=cv.toDataURL()}catch(e){}img.style.cssText='width:100%;height:100%';cv.replaceWith(img)});
 clone.style.transform='none';clone.style.position='static';
 const html=new XMLSerializer().serializeToString(clone);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${S.page.w}" height="${S.page.h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${html}</div></foreignObject></svg>`;
 const img=new Image();
 img.onload=()=>{const c=document.createElement('canvas');c.width=S.page.w;c.height=S.page.h;
  c.getContext('2d').drawImage(img,0,0);c.toBlob(b=>b?download('powerba-report.png',b):alert('PNG export failed. Use PDF.'),'image/png')};
 img.onerror=()=>alert('PNG export failed. Use PDF.');
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
function applyCF(){
 $$('#page table td').forEach(td=>{td.style.background='';td.style.boxShadow=''});
 if(!S.cf.enabled)return;
 $$('#page table').forEach(t=>{const cells=[...t.querySelectorAll('tbody td')].filter(td=>
   /[\d]/.test(td.textContent)&&!td.querySelector('b'));
  const nums=cells.map(td=>parseFloat(td.textContent.replace(/[^0-9.]/g,''))*
   (/T$/.test(td.textContent.trim())?1e12:/B$/.test(td.textContent.trim())?1e9:/M$/.test(td.textContent.trim())?1e6:1));
  const mx=Math.max(...nums,1);
  cells.forEach((td,i)=>{const k=nums[i]/mx;
   if(S.cf.bars)td.style.background=`linear-gradient(90deg,${S.cf.max}55 ${k*100}%,transparent ${k*100}%)`;
   else td.style.background=k>.66?S.cf.max+'33':k>.33?'#fef9c3':S.cf.min})});
}
function applyKpiTarget(){
 const total=P.filtered().reduce((a,r)=>a+r[7],0),pct=S.kpiTarget?Math.min(100,total/S.kpiTarget*100):0;
 const out=$('#kpiOut');if(out)out.innerHTML=`<p>${fmt(total)} of ${fmt(S.kpiTarget)} (${pct.toFixed(1)}%)</p>
  <div class="kpi-target"><i style="width:${pct}%"></i></div>`;
 const strip=$('#kpis .kpi:nth-child(2)');
 if(strip&&!strip.querySelector('.kpi-target')){const d=document.createElement('div');
  d.className='kpi-target';d.innerHTML=`<i style="width:${pct}%"></i>`;strip.appendChild(d)}
}
function bindPage(){
 panel.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{const k=b.dataset.preset;
  S.page.preset=k;if(PRESETS[k])[S.page.w,S.page.h]=PRESETS[k];save();applyPageSize();draw()});
 const wh=()=>{S.page.preset='Custom';S.page.w=Math.max(200,+val('pgW')||1280);
  S.page.h=Math.max(200,+val('pgH')||720);save();applyPageSize()};
 $('#pgW').onchange=wh;$('#pgH').onchange=wh;
 $('#pgFit').onchange=e=>{S.page.fit=e.target.value;save();fitPage()};
 $('#expPng').onclick=exportPNG;
 $('#expPdf').onclick=()=>{hide();setTimeout(()=>print(),80)};
 $('#expSpec').onclick=()=>download('powerba-report.json',
  new Blob([JSON.stringify({page:S.page,measures:S.measures,rels:S.rels,bookmarks:S.bookmarks},null,2)],{type:'application/json'}));
 $('#publishBtn').onclick=e=>{S.published=true;save();e.target.textContent='Published'};
 $('#embedBtn').onclick=()=>{const url=location.href.split('?')[0]+'?public=1';
  $('#embedOut').innerHTML=`<label>Embed code</label><textarea readonly><iframe src="${url}" width="${S.page.w}" height="${S.page.h}" frameborder="0" allowfullscreen></iframe></textarea>
  <button class="pbtn" id="copyEmbed">Copy</button>`;
  $('#copyEmbed').onclick=()=>navigator.clipboard&&navigator.clipboard.writeText($('#embedOut textarea').value)};
 $('#themeExport').onclick=()=>download('powerba-theme.json',
  new Blob([JSON.stringify({name:'PowerBA',page:S.page,cf:S.cf},null,2)],{type:'application/json'}));
 $('#themeImport').onchange=e=>{const f=e.target.files[0];if(!f)return;
  f.text().then(t=>{const o=JSON.parse(t);if(o.page)S.page=o.page;if(o.cf)S.cf=o.cf;save();applyPageSize();draw()})};
 const cf=()=>{S.cf.enabled=$('#cfOn').checked;S.cf.bars=$('#cfBars').checked;
  S.cf.min=val('cfMin');S.cf.max=val('cfMax');save();applyCF()};
 ['cfOn','cfBars','cfMin','cfMax'].forEach(id=>$('#'+id).onchange=cf);
 $('#kpiTarget').onchange=e=>{S.kpiTarget=+e.target.value||0;save();applyKpiTarget()};
 applyKpiTarget();
 $('#syncSlicers').onchange=e=>{S.syncSlicers=e.target.checked;save()};
 $('#drillGo').onclick=()=>{S.drill={field:val('drillField'),page:val('drillPage')};save();
  const v=val('drillVal').trim(),rows=rowsObj().filter(r=>String(r[S.drill.field])===v);
  const sum=k=>rows.reduce((a,r)=>a+(+r[k]||0),0);
  $('#drillOut').innerHTML=`<div class="pcard"><b>${esc(S.drill.page)}</b>
   <p>${esc(S.drill.field)} = ${esc(v||'(empty)')}</p><p>Rows ${rows.length.toLocaleString()} ·
   QTY ${fmt(sum('QTY'))} · Total Price ${fmt(sum('TotalPrice'))}</p></div>`};
 const tp=()=>{S.tooltip={visual:val('tipVisual'),title:val('tipTitle')};save();bindTooltip()};
 $('#tipVisual').onchange=tp;$('#tipTitle').onchange=tp;
}
function bindTooltip(){
 $$('#page [data-vid]').forEach(el=>{el.onmouseenter=el.onmouseleave=null});
 const el=document.querySelector(`[data-vid="${S.tooltip.visual}"]`);if(!el)return;
 el.onmouseenter=e=>{const rows=P.filtered();
  tip.innerHTML=`<b>${esc(S.tooltip.title)}</b><p>Rows ${rows.length.toLocaleString()}</p>
  <p>QTY ${fmt(rows.reduce((a,r)=>a+r[6],0))}</p>
  <p>Total Price ${fmt(rows.reduce((a,r)=>a+r[7],0))}</p>`;
  tip.style.display='block';tip.style.left=Math.min(innerWidth-280,e.clientX+14)+'px';
  tip.style.top=Math.min(innerHeight-150,e.clientY+14)+'px'};
 el.onmouseleave=()=>tip.style.display='none';
}
/* ---------- data view + Power Query ---------- */
function dataHTML(){
 const rows=rowsObj().slice(0,50),cols=[...COLS,'Country'];
 return `<h3>Sales</h3><p class="pmuted">${P.DATA.length.toLocaleString()} rows · Demographic ${Object.keys(P.DEMO).length} rows</p>
 <div class="pscroll"><table class="ptable"><thead><tr>${cols.filter(c=>!S.pq.hidden.includes(c))
  .map(c=>`<th>${esc(S.pq.renames[c]||LABEL[c]||c)}</th>`).join('')}</tr></thead>
 <tbody>${rows.map(r=>`<tr>${cols.filter(c=>!S.pq.hidden.includes(c)).map(c=>`<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <h3>Power Query steps</h3>
 <div class="listitem"><b>Source</b><span class="pmuted">FMCG_Export_2.pbix</span></div>
 <div class="listitem"><b>Promoted headers</b><span class="pmuted">first row</span></div>
 <div class="listitem"><b>Changed type</b><span class="pmuted">Year, Month, QTY, Total Price</span></div>
 <h3>Columns</h3>${cols.map(c=>`<div class="listitem"><b>${esc(LABEL[c]||c)}</b>
  <input type="text" data-rename="${c}" value="${esc(S.pq.renames[c]||'')}" placeholder="Rename" style="width:130px">
  <select data-type="${c}" style="width:100px">${['text','number','date'].map(t=>
   `<option ${S.pq.types[c]===t?'selected':''}>${t}</option>`).join('')}</select>
  <label><input type="checkbox" data-hide="${c}" ${S.pq.hidden.includes(c)?'checked':''}> Hide</label></div>`).join('')}
 <h3>Calculated column</h3>
 <div class="pgrid"><div><label>Name</label><input type="text" id="ccName" placeholder="Unit Price"></div>
 <div><label>Formula</label><input type="text" id="ccExpr" placeholder="Sales[TotalPrice] / Sales[QTY]"></div></div>
 <button class="pbtn primary" id="ccAdd">Add column</button><div id="ccOut">
 ${S.calcCols.map(c=>`<div class="listitem"><b>${esc(c.name)}</b><span class="pmuted">${esc(c.expr)}</span></div>`).join('')}</div>`;
}
function bindData(){
 panel.querySelectorAll('[data-rename]').forEach(i=>i.onchange=()=>{
  if(i.value)S.pq.renames[i.dataset.rename]=i.value;else delete S.pq.renames[i.dataset.rename];save();draw()});
 panel.querySelectorAll('[data-type]').forEach(i=>i.onchange=()=>{S.pq.types[i.dataset.type]=i.value;save()});
 panel.querySelectorAll('[data-hide]').forEach(i=>i.onchange=()=>{
  S.pq.hidden=i.checked?[...new Set([...S.pq.hidden,i.dataset.hide])]:S.pq.hidden.filter(c=>c!==i.dataset.hide);
  save();draw()});
 $('#ccAdd').onclick=()=>{const name=val('ccName').trim(),expr=val('ccExpr').trim();if(!name||!expr)return;
  try{const rows=rowsObj().slice(0,5).map(r=>({...r,[name]:calcRow(expr,r)}));
   S.calcCols.push({name,expr});save();
   $('#ccOut').innerHTML+=`<div class="listitem"><b>${esc(name)}</b><span>${rows.map(r=>fmt(r[name])).join(', ')}</span></div>`;
  }catch(e){$('#ccOut').innerHTML=`<p class="perr">${esc(e.message)}</p>`}};
}
function calcRow(expr,r){
 const js=expr.replace(/Sales\[([^\]]+)\]/g,(m,c)=>{const k=c.replace(/\s/g,'');
   if(!(k in r))throw new Error('Unknown column '+c);return `(${JSON.stringify(r[k])})`})
  .replace(/\bIF\s*\(/gi,'(').replace(/,/g,'?');
 if(/[^0-9a-zA-Z_+\-*/().?:<>=!&| \"]/.test(js))throw new Error('Formula not supported');
 return Function('"use strict";return('+js+')')();
}
/* ---------- model view ---------- */
const TABLES={Sales:{cols:[...COLS,'Country'],keys:['Destenation']},
 Demographic:{cols:['Code','Country'],keys:['Code']},
 Measures:{cols:[],keys:[]}};
function modelHTML(){
 TABLES.Measures.cols=S.measures.map(m=>m.name);
 const pos=S.tablePos;
 const center=t=>({x:pos[t].x+95,y:pos[t].y+20});
 const lines=S.rels.map(r=>{const a=center(r.from.split('.')[0]),b=center(r.to.split('.')[0]);
  return `<line class="rel-line ${r.active?'':'inactive'}" data-rel="${r.id}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>
  <text class="rel-label" x="${(a.x+b.x)/2}" y="${(a.y+b.y)/2-6}">${r.card==='many-to-one'?'* : 1':r.card==='one-to-many'?'1 : *':'1 : 1'}</text>`}).join('');
 return `<div id="modelCanvas"><svg>${lines}</svg>
 ${Object.entries(TABLES).map(([t,def])=>`<div class="mtable" data-table="${t}"
  style="left:${pos[t].x}px;top:${pos[t].y}px"><header>${t}</header><ul>
  ${def.cols.map(c=>`<li class="${def.keys.includes(c)?'key':''}"><span>${esc(LABEL[c]||c)}</span>
  <small>${def.keys.includes(c)?'key':typeof rowsObj()[0][c]==='number'?'number':'text'}</small></li>`).join('')}
  </ul></div>`).join('')}</div>
 <h3>Relationships</h3><div id="relList">${S.rels.map(r=>relRow(r)).join('')}</div>
 <button class="pbtn" id="relAdd">Add relationship</button>
 <h3>RLS</h3><div class="pgrid"><div><label>Role</label><input type="text" id="rlsRole" value="${esc(S.rls.role)}"></div>
 <div><label>Country filter</label><input type="text" id="rlsCountry" value="${esc(S.rls.country)}" placeholder="Irak"></div></div>
 <div class="prow"><button class="pbtn primary" id="rlsApply">Apply role</button>
 <button class="pbtn" id="rlsClear">Clear</button></div><div id="rlsOut"></div>`;
}
function relRow(r){
 const fields=['Sales.Destenation','Sales.Category','Sales.Year','Demographic.Code','Demographic.Country'];
 const sel=(id,v)=>`<select id="${id}">${fields.map(f=>`<option ${f===v?'selected':''}>${f}</option>`).join('')}</select>`;
 return `<div class="pcard" data-relcard="${r.id}"><div class="pgrid"><div><label>From</label>${sel('rf-'+r.id,r.from)}</div>
 <div><label>To</label>${sel('rt-'+r.id,r.to)}</div></div>
 <div class="pgrid"><div><label>Cardinality</label><select id="rc-${r.id}">
 ${['many-to-one','one-to-many','one-to-one'].map(c=>`<option ${r.card===c?'selected':''}>${c}</option>`).join('')}</select></div>
 <div><label>Cross filter</label><select id="rx-${r.id}">
 ${['single','both'].map(c=>`<option ${r.cross===c?'selected':''}>${c}</option>`).join('')}</select></div></div>
 <label><input type="checkbox" id="ra-${r.id}" ${r.active?'checked':''}> Active</label>
 <div class="prow"><button class="pbtn primary" data-relsave="${r.id}">Save</button>
 <button class="pbtn danger" data-reldel="${r.id}">Delete</button></div></div>`;
}
function bindModel(){
 panel.querySelectorAll('.mtable').forEach(el=>{
  el.addEventListener('pointerdown',e=>{const t=el.dataset.table,sx=e.clientX,sy=e.clientY,o={...S.tablePos[t]};
   el.setPointerCapture(e.pointerId);
   const mv=ev=>{S.tablePos[t]={x:Math.max(0,o.x+ev.clientX-sx),y:Math.max(0,o.y+ev.clientY-sy)};
    el.style.left=S.tablePos[t].x+'px';el.style.top=S.tablePos[t].y+'px';drawModelLines()};
   const up=()=>{el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);save()};
   el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up)})});
 panel.querySelectorAll('[data-relsave]').forEach(b=>b.onclick=()=>{const id=b.dataset.relsave;
  const r=S.rels.find(x=>x.id===id);r.from=val('rf-'+id);r.to=val('rt-'+id);r.card=val('rc-'+id);
  r.cross=val('rx-'+id);r.active=$('#ra-'+id).checked;save();draw()});
 panel.querySelectorAll('[data-reldel]').forEach(b=>b.onclick=()=>{
  S.rels=S.rels.filter(x=>x.id!==b.dataset.reldel);save();draw()});
 $('#relAdd').onclick=()=>{S.rels.push({id:'r'+Date.now(),from:'Sales.Category',to:'Demographic.Country',
  card:'many-to-one',cross:'single',active:false});save();draw()};
 $('#rlsApply').onclick=()=>{S.rls={role:val('rlsRole'),country:val('rlsCountry').trim()};save();
  P.sel.country.clear();if(S.rls.country)P.sel.country.add(S.rls.country);P.render();applyCF();
  $('#rlsOut').innerHTML=`<p class="pok">Role ${esc(S.rls.role)}: ${P.filtered().length.toLocaleString()} rows</p>`};
 $('#rlsClear').onclick=()=>{S.rls.country='';save();P.sel.country.clear();P.render();draw()};
}
function drawModelLines(){
 const svg=$('#modelCanvas svg');if(!svg)return;
 const center=t=>({x:S.tablePos[t].x+95,y:S.tablePos[t].y+20});
 svg.innerHTML=S.rels.map(r=>{const a=center(r.from.split('.')[0]),b=center(r.to.split('.')[0]);
  return `<line class="rel-line ${r.active?'':'inactive'}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>
  <text class="rel-label" x="${(a.x+b.x)/2}" y="${(a.y+b.y)/2-6}">${r.card==='many-to-one'?'* : 1':r.card==='one-to-many'?'1 : *':'1 : 1'}</text>`}).join('');
}
/* ---------- DAX ---------- */
const DAX_FUNCS=['SUM','AVERAGE','COUNT','COUNTROWS','DISTINCTCOUNT','MIN','MAX','DIVIDE','IF','IFERROR',
 'CALCULATE','ALL','ALLEXCEPT','KEEPFILTERS','REMOVEFILTERS','SUMX','AVERAGEX','SELECTEDVALUE','HASONEVALUE',
 'TOTALYTD','SAMEPERIODLASTYEAR','DATEADD','DATESYTD','VAR','RETURN','AND','OR','NOT','ABS','ROUND'];
function daxEngine(){
 const filters={};
 if(P.sel.year.size===1)filters.Year=[...P.sel.year][0];
 if(P.sel.country.size===1)filters.Country=[...P.sel.country][0];
 return window.DAX.createEngine(rowsObj(),S.measures,filters);
}
function daxHTML(){
 return `<h3>Measures</h3><div id="measureList">${S.measures.map(m=>
  `<div class="listitem"><b>[${esc(m.name)}]</b><span class="pmuted">${esc(m.expr)}</span>
  <button data-mdel="${esc(m.name)}" title="Delete">${ico(ICON.trash)}</button></div>`).join('')}</div>
 <label>Name</label><input type="text" id="daxName" placeholder="Revenue per Order">
 <label>Expression</label><div id="daxSuggest"><textarea id="daxExpr"
  placeholder="DIVIDE(SUM(Sales[TotalPrice]), COUNTROWS(Sales))"></textarea><div class="sug" id="daxSug" hidden></div></div>
 <div class="prow"><button class="pbtn" id="daxTest">Test</button>
 <button class="pbtn primary" id="daxSave">Save measure</button></div>
 <div id="daxOut"></div>
 <h3>Evaluate all</h3><button class="pbtn" id="daxAll">Evaluate</button><div id="daxAllOut"></div>`;
}
function bindDax(){
 const ta=$('#daxExpr'),sug=$('#daxSug');
 ta.addEventListener('input',()=>{
  const m=ta.value.slice(0,ta.selectionStart).match(/[A-Za-z]+$/);
  if(!m){sug.hidden=true;return}
  const q=m[0].toUpperCase();
  const opts=[...DAX_FUNCS,...COLS.map(c=>'Sales['+c+']'),...S.measures.map(x=>'['+x.name+']')]
   .filter(x=>x.toUpperCase().startsWith(q)&&x.toUpperCase()!==q).slice(0,8);
  if(!opts.length){sug.hidden=true;return}
  sug.innerHTML=opts.map(o=>`<button type="button">${esc(o)}</button>`).join('');sug.hidden=false;
  sug.querySelectorAll('button').forEach(b=>b.onclick=()=>{
   const pos=ta.selectionStart,before=ta.value.slice(0,pos).replace(/[A-Za-z]+$/,b.textContent);
   ta.value=before+ta.value.slice(pos);sug.hidden=true;ta.focus()})});
 const test=()=>{try{const v=daxEngine().evaluateExpression(ta.value);
   $('#daxOut').innerHTML=`<div class="pcard"><b>${fmt(v)}</b><p class="pmuted">${esc(ta.value)}</p></div>`;return true}
  catch(e){$('#daxOut').innerHTML=`<p class="perr">${esc(e.message)}</p>`;return false}};
 $('#daxTest').onclick=test;
 $('#daxSave').onclick=()=>{const name=val('daxName').trim();if(!name||!test())return;
  const ex=S.measures.find(m=>m.name===name);
  if(ex)ex.expr=ta.value;else S.measures.push({name,expr:ta.value});
  save();draw()};
 panel.querySelectorAll('[data-mdel]').forEach(b=>b.onclick=()=>{
  S.measures=S.measures.filter(m=>m.name!==b.dataset.mdel);save();draw()});
 $('#daxAll').onclick=()=>{try{const out=daxEngine().evaluateAll();
   $('#daxAllOut').innerHTML=`<table class="ptable">${Object.entries(out).map(([k,v])=>
    `<tr><td>${esc(k)}</td><td>${typeof v==='number'?fmt(v):esc(v)}</td></tr>`).join('')}</table>`}
  catch(e){$('#daxAllOut').innerHTML=`<p class="perr">${esc(e.message)}</p>`}};
}
/* ---------- bookmarks / selection ---------- */
function captureState(){return{year:[...P.sel.year],country:[...P.sel.country],
 page:{...S.page},hidden:$$('#page [data-vid]').filter(e=>e.style.display==='none').map(e=>e.dataset.vid)}}
function marksHTML(){
 return `<div class="prow"><input type="text" id="bmName" placeholder="Bookmark name">
 <button class="pbtn primary" id="bmAdd">Add</button></div>
 <div id="bmList">${S.bookmarks.map((b,i)=>`<div class="listitem"><b>${esc(b.name)}</b>
 <button data-bmapply="${i}" title="Apply">${ico(ICON.play)}</button>
 <button data-bmdel="${i}" title="Delete">${ico(ICON.trash)}</button></div>`).join('')||
 '<p class="pmuted">No bookmarks yet.</p>'}</div>
 <h3>Decomposition tree</h3><label>Measure</label><select id="treeMeasure">
 <option>TotalPrice</option><option>QTY</option><option>InvoiceNumber</option></select>
 <div class="tree" id="treeOut"></div>`;
}
function treeHTML(rows,measure,depth){
 const fields=['Category','Destenation','Year'];
 if(depth>=fields.length)return'';
 const f=fields[depth],groups={};
 rows.forEach(r=>{groups[r[f]]=groups[r[f]]||[];groups[r[f]].push(r)});
 const total=rows.reduce((a,r)=>a+(+r[measure]||0),0)||1;
 return '<ul>'+Object.entries(groups).map(([k,rs])=>[k,rs,rs.reduce((a,r)=>a+(+r[measure]||0),0)])
  .sort((a,b)=>b[2]-a[2]).slice(0,8).map(([k,rs,v])=>
  `<li><button data-tree="${depth}:${esc(k)}">${esc(k)} · ${fmt(v)} (${(v/total*100).toFixed(1)}%)</button>
   <div class="bar" style="width:${Math.max(2,v/total*100)}%"></div>
   <span data-treechildren hidden>${treeHTML(rs,measure,depth+1)}</span></li>`).join('')+'</ul>';
}
function bindMarks(){
 $('#bmAdd').onclick=()=>{const name=val('bmName').trim()||'Bookmark '+(S.bookmarks.length+1);
  S.bookmarks.push({name,state:captureState()});save();draw()};
 panel.querySelectorAll('[data-bmapply]').forEach(b=>b.onclick=()=>{
  const st=S.bookmarks[+b.dataset.bmapply].state;
  P.sel.year.clear();st.year.forEach(y=>P.sel.year.add(y));
  P.sel.country.clear();st.country.forEach(c=>P.sel.country.add(c));
  S.page=st.page;save();applyPageSize();
  $$('#page [data-vid]').forEach(e=>e.style.display=st.hidden.includes(e.dataset.vid)?'none':'');
  P.render();applyCF()});
 panel.querySelectorAll('[data-bmdel]').forEach(b=>b.onclick=()=>{
  S.bookmarks.splice(+b.dataset.bmdel,1);save();draw()});
 const drawTree=()=>{$('#treeOut').innerHTML=treeHTML(rowsObj(),val('treeMeasure'),0);
  panel.querySelectorAll('[data-tree]').forEach(b=>b.onclick=()=>{
   const c=b.parentElement.querySelector('[data-treechildren]');if(c)c.hidden=!c.hidden})};
 $('#treeMeasure').onchange=drawTree;drawTree();
}
function selHTML(){
 const els=$$('#page [data-vid]');
 return els.map((el,i)=>`<div class="listitem"><b>${esc(el.dataset.vid)}</b>
 <button data-selup="${el.dataset.vid}" title="Bring forward">↑</button>
 <button data-seldown="${el.dataset.vid}" title="Send backward">↓</button>
 <button data-seleye="${el.dataset.vid}" title="Show or hide">${ico(el.style.display==='none'?ICON.eyeOff:ICON.eye)}</button>
 <button data-sellock="${el.dataset.vid}" title="Lock">${ico(ICON.lock)}</button></div>`).join('')+
 `<p class="pmuted">Click a visual name in the report to edit it. Eye toggles visibility, arrows change layer order.</p>`;
}
function bindSel(){
 panel.querySelectorAll('[data-seleye]').forEach(b=>b.onclick=()=>{
  const el=document.querySelector(`[data-vid="${b.dataset.seleye}"]`);
  el.style.display=el.style.display==='none'?'':'none';draw()});
 panel.querySelectorAll('[data-sellock]').forEach(b=>b.onclick=()=>{
  const el=document.querySelector(`[data-vid="${b.dataset.sellock}"]`);
  el.classList.toggle('editable');b.style.color=el.classList.contains('editable')?'':'#b91c1c'});
 const z=(id,d)=>{const el=document.querySelector(`[data-vid="${id}"]`);
  el.style.zIndex=(parseInt(el.style.zIndex)||10)+d};
 panel.querySelectorAll('[data-selup]').forEach(b=>b.onclick=()=>z(b.dataset.selup,1));
 panel.querySelectorAll('[data-seldown]').forEach(b=>b.onclick=()=>z(b.dataset.seldown,-1));
}
/* ---------- Q&A ---------- */
function qaHTML(){
 return `<label>Ask about the data</label>
 <div class="prow"><input type="text" id="qaQ" placeholder="total price by category">
 <button class="pbtn primary" id="qaGo">Ask</button></div>
 <div class="prow" style="margin-top:8px">${['total price by category','qty by year',
  'top destination by total price','invoice number by country','average total price by category']
  .map(q=>`<button class="chipbtn" data-qa="${q}">${q}</button>`).join('')}</div>
 <div id="qaAnswer"></div>`;
}
function answerQA(q){
 q=q.toLowerCase();
 const measure=/qty|quantity/.test(q)?'QTY':/invoice/.test(q)?'InvoiceNumber':'TotalPrice';
 const dim=/year/.test(q)?'Year':/country/.test(q)?'Country':/destination|destenation/.test(q)?'Destenation':
  /month/.test(q)?'Month':'Category';
 const avg=/average|avg/.test(q),rows=rowsObj(),groups={};
 rows.forEach(r=>{groups[r[dim]]=groups[r[dim]]||[];groups[r[dim]].push(r)});
 let out=Object.entries(groups).map(([k,rs])=>[k,
  rs.reduce((a,r)=>a+(+r[measure]||0),0)/(avg?rs.length:1)]);
 out.sort((a,b)=>dim==='Year'||dim==='Month'?a[0]-b[0]:b[1]-a[1]);
 if(/top/.test(q))out=out.slice(0,5);
 const mx=Math.max(...out.map(x=>x[1]),1);
 return `<h3>${avg?'Average':'Total'} ${LABEL[measure]||measure} by ${dim}</h3>
 <table class="ptable">${out.map(([k,v])=>`<tr><td>${esc(k)}</td><td>${fmt(v)}</td>
 <td style="width:40%"><div class="kpi-target"><i style="width:${v/mx*100}%"></i></div></td></tr>`).join('')}</table>`;
}
function bindQa(){
 const go=()=>{$('#qaAnswer').innerHTML=answerQA(val('qaQ'))};
 $('#qaGo').onclick=go;
 $('#qaQ').addEventListener('keydown',e=>{if(e.key==='Enter')go()});
 panel.querySelectorAll('[data-qa]').forEach(b=>b.onclick=()=>{$('#qaQ').value=b.dataset.qa;go()});
}
/* ---------- service ---------- */
function serviceHTML(){
 return `<h3>Workspace</h3><label>Name</label><input type="text" id="wsName" value="${esc(S.workspace)}">
 <label>Dataset</label><input type="text" id="dsName" value="${esc(S.dataset)}">
 <label>Sensitivity label</label><select id="sens">${['Public','Internal','Confidential','Highly Confidential']
  .map(s=>`<option ${S.sensitivity===s?'selected':''}>${s}</option>`).join('')}</select>
 <h3>Lineage</h3><div class="lineage"><span class="node">FMCG_Export_2.pbix</span><span class="arr">→</span>
 <span class="node">${esc(S.dataset)}</span><span class="arr">→</span><span class="node">FMCG Export report</span>
 <span class="arr">→</span><span class="node">hiddenlab.me embed</span></div>
 <h3>Scheduled refresh</h3><div class="pgrid"><div><label>Frequency</label><select id="refFreq">
 ${['Hourly','Daily','Weekly','Off'].map(f=>`<option ${S.refresh.freq===f?'selected':''}>${f}</option>`).join('')}</select></div>
 <div><label>Time</label><input type="time" id="refTime" value="${S.refresh.time}"></div></div>
 <label>Gateway</label><input type="text" id="refGw" value="${esc(S.refresh.gateway)}">
 <div class="prow"><button class="pbtn" id="refNow">Refresh now</button><span id="refOut" class="pmuted"></span></div>
 <h3>Comments</h3><div id="commentList">${S.comments.map(c=>
  `<div class="listitem"><b>${esc(c.text)}</b><span class="pmuted">${esc(c.at)}</span></div>`).join('')}</div>
 <div class="prow"><input type="text" id="commentText" placeholder="Add a comment">
 <button class="pbtn primary" id="commentAdd">Post</button></div>
 <h3>Subscriptions</h3><div class="prow"><input type="email" id="subEmail" placeholder="name@company.com">
 <button class="pbtn" id="subAdd">Subscribe</button></div>
 <div>${S.subs.map(s=>`<div class="listitem"><b>${esc(s)}</b></div>`).join('')}</div>
 <h3>Data alerts</h3><div class="pgrid"><div><label>Measure</label><select id="alertMeasure">
 ${S.measures.map(m=>`<option>${esc(m.name)}</option>`).join('')}</select></div>
 <div><label>Threshold</label><input type="number" id="alertThreshold" placeholder="1000000000000"></div></div>
 <button class="pbtn" id="alertAdd">Add alert</button>
 <div>${S.alerts.map(a=>`<div class="listitem"><b>${esc(a.measure)}</b><span>above ${fmt(a.threshold)}</span></div>`).join('')}</div>
 <div class="prow" style="margin-top:14px"><button class="pbtn primary" id="svcSave">Save settings</button></div>`;
}
function bindService(){
 $('#svcSave').onclick=()=>{S.workspace=val('wsName');S.dataset=val('dsName');S.sensitivity=val('sens');
  S.refresh={freq:val('refFreq'),time:val('refTime'),gateway:val('refGw')};save();draw()};
 $('#refNow').onclick=()=>{P.render();applyCF();
  if(window.PowerBAAnim)PowerBAAnim.replay();
  $('#refOut').textContent='Refreshed '+new Date().toLocaleTimeString()};
 $('#commentAdd').onclick=()=>{const t=val('commentText').trim();if(!t)return;
  S.comments.push({text:t,at:new Date().toLocaleString()});save();draw()};
 $('#subAdd').onclick=()=>{const t=val('subEmail').trim();if(!t)return;S.subs.push(t);save();draw()};
 $('#alertAdd').onclick=()=>{S.alerts.push({measure:val('alertMeasure'),
  threshold:+val('alertThreshold')||0});save();draw()};
}
/* ---------- init ---------- */
applyPageSize();bindTooltip();applyCF();applyKpiTarget();
const q=new URLSearchParams(location.search);
if(q.get('parity'))show(q.get('parity'));
window.PowerBAParity={show,hide,state:S,applyPageSize};
})();
