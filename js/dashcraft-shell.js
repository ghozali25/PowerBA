/* PowerBA viewer shell: DashCraft / Power BI Desktop layout, original code.
   Layout reference: DashCraft (MIT OR Apache-2.0, Jack Sweeney and
   contributors) https://github.com/Jxck-S/dashcraft — no code copied.
   Charts inside the canvas stay PowerBA bklit. */
(function(){
var q=new URLSearchParams(location.search),slug=q.get('d')||'';
document.body.classList.add('dc');
var I={
 report:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
 table:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M3 14h18M9 4v16M15 4v16"/>',
 model:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><path d="M10 6h7v8M6 10v7h8"/>',
 dax:'<path d="M5 4h14M12 4v16M7 20h10"/>',
 refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
 edit:'<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17zM13.5 6.5l3 3"/>',
 filter:'<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
 theme:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
 data:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
 insert:'<path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
 text:'<path d="M4 6V4h16v2M12 4v16M9 20h6"/>',
 calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
 share:'<path d="M12 15V4M8 7l4-4 4 4"/><path d="M5 13v7h14v-7"/>',
 fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
 grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
 chart:'<path d="M4 20V12M10 20V6M16 20v-9M22 20H2"/>',
 home:'<path d="M3 11 12 3l9 8M6 10v10h12V10"/>',
 eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
 save:'<path d="M5 3h12l4 4v14H5z"/><path d="M8 3v5h8V3M8 21v-7h8v7"/>',
 bolt:'<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5A2.5 2.5 0 1 1 12 12v2M12 17h.01"/>'
};
function icon(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(I[n]||I.chart)+'</svg>'}
function el(html){var d=document.createElement('div');d.innerHTML=html;return d.firstElementChild}
var esc=function(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')};

/* ---- frame ---- */
var titlebar=el('<div class="dc-titlebar"><span class="dc-tile" aria-hidden="true"><i></i><i></i><i></i></span>'+
 '<div class="dc-file" id="dcFile">PowerBA</div>'+
 '<label class="dc-search">'+icon('search')+'<input id="dcSearch" type="search" placeholder="Search" aria-label="Search data"></label>'+
 '<button class="dc-iconbtn" id="dcTheme" type="button" title="Dark / light" aria-label="Dark / light">'+icon('theme')+'</button></div>');
var ribbon=el('<div class="dc-ribbon"><div class="dc-tabs" role="tablist"></div><div class="dc-commands"></div></div>');
var main=el('<div class="dc-main"></div>');
var rail=el('<nav class="dc-rail" aria-label="Views"></nav>');
var col=el('<div class="dc-canvascol"></div>');
var panes=el('<aside class="dc-panes"><div class="dc-pane-tabs"></div><div class="dc-pane" id="dcPane"></div></aside>');
var measures=el('<div class="dc-measures" id="dcMeasures"></div>');
var pagetabs=el('<div class="dc-pagetabs"><span class="dc-reportname" id="dcReport"></span></div>');
var status=el('<div class="dc-status"><span id="dcPageInfo"></span><span class="dc-sub" id="dcSub"></span>'+
 '<span class="dc-spacer"></span><span class="dc-loaded"><i></i>Data loaded</span>'+
 '<span class="dc-zoom"><button type="button" id="dcZoomOut" aria-label="Zoom out">−</button>'+
 '<input type="range" id="dcZoom" min="40" max="150" value="77" aria-label="Zoom">'+
 '<button type="button" id="dcZoomIn" aria-label="Zoom in">+</button><span id="dcZoomPct">77%</span></span></div>');

var header=document.querySelector('header'),tabs=document.getElementById('pageTabs'),
 selBar=document.getElementById('selBar'),wrap=document.getElementById('canvasWrap');
document.body.prepend(status);document.body.prepend(pagetabs);document.body.prepend(measures);
document.body.prepend(main);document.body.prepend(ribbon);document.body.prepend(titlebar);
main.appendChild(rail);main.appendChild(col);main.appendChild(panes);
if(selBar)col.appendChild(selBar);
if(wrap)col.appendChild(wrap);
if(tabs)pagetabs.appendChild(tabs);
if(header)header.style.display='none';

/* ---- spec (for Data / Filters / Visualizations panes) ---- */
var spec=null;
try{spec=JSON.parse(sessionStorage.getItem('powerba-upload-'+slug))||JSON.parse(localStorage.getItem('powerba-upload-'+slug))}catch(e){}
function haveSpec(){if(spec)syncAll()}
if((!spec||!spec.model)&&/^[a-z0-9-]+$/.test(slug)){
 fetch('assets/'+slug+'.json').then(function(r){return r.ok?r.json():null})
  .then(function(s){if(s&&(s.model||!spec)){spec=s;syncAll()}}).catch(function(){});
}

/* ---- ribbon ---- */
var editing=q.get('edit')==='1';
function cmd(iconName,label,fn,opts){
 opts=opts||{};
 return {icon:iconName,label:label,fn:fn,disabled:!!opts.disabled,title:opts.title||label};
}
var TABS={
 File:[{label:'Report',cmds:[
   cmd('home','Dashboards',function(){location.href='index.html'}),
   cmd('grid','Visuals',function(){location.href='visuals.html'}),
   cmd('chart','Designs',function(){location.href='designs.html'})]},
  {label:'File',cmds:[
   cmd('save','Save',null,{disabled:true,title:'Saved in this browser'}),
   cmd('share','Share',function(){if(navigator.clipboard)navigator.clipboard.writeText(location.href)}),
   cmd('data','Get data',function(){location.href='index.html'})]}],
 Home:[{label:'Data',cmds:[
   cmd('data','Get data',function(){location.href='index.html'}),
   cmd('table','Transform data',null,{disabled:true,title:'Edit source from Dashboards'}),
   cmd('refresh','Refresh',function(){location.reload()})]},
  {label:'Report',cmds:[
   cmd('edit',editing?'Close editor':'Edit report',function(){
     var t=document.getElementById('editToggle');if(t){t.click();return}
     var u=new URL(location.href);editing?u.searchParams.delete('edit'):u.searchParams.set('edit','1');location.href=u.href}),
   cmd('filter','Clear filters',function(){
     var b=document.querySelector('#selBar [data-act="clear"]');if(b)b.click();
     document.querySelectorAll('.visual .chip[data-sval=""]').forEach(function(c){c.click()})}),
   cmd('eye','Reading view',function(){var u=new URL(location.href);u.searchParams.delete('edit');location.href=u.href})]},
  {label:'Insert',cmds:[
   cmd('insert','Insert visual',function(){
     var u=new URL(location.href);u.searchParams.set('edit','1');location.href=u.href}),
   cmd('text','Text box',null,{disabled:!spec||!spec.scratch,title:'Text box is in the scratch editor'}),
   cmd('calc','Calculations',function(){openPane('data')})]},
  {label:'Share',cmds:[
   cmd('share','Share',function(){if(navigator.clipboard)navigator.clipboard.writeText(location.href)}),
   cmd('theme','Theme',function(){toggleTheme()})]}],
 Insert:[{label:'Visuals',cmds:[
   cmd('chart','Chart',function(){openPane('viz')}),
   cmd('table','Table',function(){openPane('viz')}),
   cmd('filter','Slicer',function(){openPane('filters')})]},
  {label:'Elements',cmds:[
   cmd('text','Text box',null,{disabled:!spec||!spec.scratch}),
   cmd('insert','Button',null,{disabled:true}),
   cmd('grid','Page navigator',null,{disabled:true})]}],
 Modeling:[{label:'Model',cmds:[
   cmd('model','Relationships',function(){openPane('data')}),
   cmd('calc','New measure',null,{disabled:true,title:'DAX editor is in the FMCG editor'}),
   cmd('dax','DAX query',null,{disabled:true})]},
  {label:'Data',cmds:[
   cmd('data','Data pane',function(){openPane('data')}),
   cmd('refresh','Refresh',function(){location.reload()})]}],
 Design:[{label:'Page',cmds:[
   cmd('fit','Fit to page',function(){fitZoom()}),
   cmd('eye','Actual size',function(){setZoom(100)})]},
  {label:'Theme',cmds:[
   cmd('theme','Dark / light',function(){toggleTheme()}),
   cmd('grid','Designs',function(){location.href='designs.html'})]}],
 View:[{label:'Panes',cmds:[
   cmd('filter','Filters',function(){openPane('filters')}),
   cmd('chart','Visualizations',function(){openPane('viz')}),
   cmd('data','Data',function(){openPane('data')})]},
  {label:'Page view',cmds:[
   cmd('fit','Fit to page',function(){fitZoom()}),
   cmd('eye','Actual size',function(){setZoom(100)})]}],
 Optimize:[{label:'Performance',cmds:[
   cmd('bolt','Fidelity',function(){openPane('filters')}),
   cmd('refresh','Refresh',function(){location.reload()})]}],
 Help:[{label:'About',cmds:[
   cmd('help','DashCraft layout',function(){window.open('https://github.com/Jxck-S/dashcraft','_blank')}),
   cmd('home','PowerBA',function(){location.href='index.html'})]}]
};
var tabsEl=ribbon.querySelector('.dc-tabs'),cmdsEl=ribbon.querySelector('.dc-commands');
Object.keys(TABS).forEach(function(name){
 var b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.tab=name;
 if(name==='Home')b.className='on';
 b.onclick=function(){showTab(name)};tabsEl.appendChild(b);
});
function showTab(name){
 tabsEl.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.tab===name)});
 cmdsEl.innerHTML='';
 TABS[name].forEach(function(g){
  var grp=el('<div class="dc-group"><div class="dc-cmds"></div><div class="dc-glabel">'+esc(g.label)+'</div></div>');
  var box=grp.querySelector('.dc-cmds');
  g.cmds.forEach(function(c){
   var b=document.createElement('button');b.type='button';b.className='dc-cmd';b.title=c.title;
   b.disabled=c.disabled;b.innerHTML=icon(c.icon)+'<span>'+esc(c.label)+'</span>';
   if(c.fn)b.onclick=c.fn;box.appendChild(b);
  });
  cmdsEl.appendChild(grp);
 });
}
showTab('Home');

/* ---- view rail ---- */
[['report','Report',function(){window.scrollTo({top:0,behavior:'smooth'})},true],
 ['table','Data',function(){openPane('data')}],
 ['model','Model',function(){openPane('data')}],
 ['dax','DAX',null],
 ['grid','Visuals',function(){location.href='visuals.html'}]
].forEach(function(r){
 var b=document.createElement('button');b.type='button';b.title=r[1];
 b.innerHTML=icon(r[0])+'<span>'+esc(r[1])+'</span>';
 if(r[3])b.className='on';
 if(r[2])b.onclick=r[2];else{b.disabled=true;b.style.opacity=.45}
 rail.appendChild(b);
});

/* ---- right panes ---- */
var paneKind='data';
var paneTabs=panes.querySelector('.dc-pane-tabs');
[['filters','Filters'],['viz','Visualizations'],['data','Data']].forEach(function(p){
 var b=document.createElement('button');b.type='button';b.textContent=p[1];b.dataset.pane=p[0];
 b.onclick=function(){openPane(p[0])};paneTabs.appendChild(b);
});
function openPane(kind){
 paneKind=kind;panes.classList.add('dc-open');
 paneTabs.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.pane===kind)});
 renderPane();
}
function curPage(){
 var i=Math.min((spec?spec.pages.length:1)-1,Math.max(0,+(q.get('page')||0)));
 return spec&&spec.pages[i];
}
function renderPane(){
 var pane=document.getElementById('dcPane');if(!pane)return;
 if(!spec){pane.innerHTML='<h2>Data</h2><div class="dc-empty">Loading model…</div>';return}
 if(paneKind==='data'){
  var tables=spec.model?Object.entries(spec.model.tables||{}):[];
  var measures=(spec.model&&spec.model.measures)||[];
  var term=(document.getElementById('dcSearch').value||'').toLowerCase();
  pane.innerHTML='<h2>Data</h2><label class="dc-search">'+icon('search')+
   '<input id="dcPaneSearch" type="search" placeholder="Search" value="'+esc(term)+'"></label>'+
   (tables.length?tables.filter(function(t){return !term||t[0].toLowerCase().includes(term)}).map(function(t){
     var name=t[0],tb=t[1]||{},cols=tb.columns||[],rows=tb.rowCount!=null?tb.rowCount:(tb.rows||[]).length;
     var ms=measures.filter(function(m){return m.table===name});
     return '<div class="dc-table"><button type="button"><span class="dc-chev">›</span>'+icon('table')+
      '<span>'+esc(name)+'</span><span class="dc-count">'+rows.toLocaleString('en-US')+'</span></button>'+
      '<div class="dc-cols">'+ms.map(function(m){return '<div class="dc-measure" title="'+esc(m.expression||'')+'">ƒx '+esc(m.name)+'</div>'}).join('')+
      cols.map(function(c){return '<div>'+esc(c)+'</div>'}).join('')+'</div></div>';
    }).join(''):'<div class="dc-empty">No data model in this file. Layout only.</div>');
  var ps=document.getElementById('dcPaneSearch');
  if(ps)ps.oninput=function(){document.getElementById('dcSearch').value=ps.value;renderPane();
    var n=document.getElementById('dcPaneSearch');n.focus();n.setSelectionRange(n.value.length,n.value.length)};
  pane.querySelectorAll('.dc-table>button').forEach(function(b){
   b.onclick=function(){b.parentElement.classList.toggle('open')}});
 }else if(paneKind==='filters'){
  var page=curPage(),slicers=page?page.visuals.filter(function(v){return /slicer/i.test(v.type)}):[];
  var sub=document.getElementById('sub');
  pane.innerHTML='<h2>Filters</h2>'+
   (slicers.length?'<div class="dc-filterlist">'+slicers.map(function(v,i){
     var f=(v.fields||[])[0];var name=v.title||(f?(typeof f==='object'?f.name:f):'Slicer');
     return '<button type="button" data-slicer="'+i+'">'+icon('filter')+'<span>'+esc(name)+'</span><small>on this page</small></button>';
    }).join('')+'</div>':'<div class="dc-empty">No slicers on this page.</div>')+
   (sub&&sub.textContent?'<div class="dc-empty" style="margin-top:14px">'+esc(sub.textContent)+'</div>':'');
  pane.querySelectorAll('[data-slicer]').forEach(function(b){
   b.onclick=function(){
    var els=document.querySelectorAll('#canvas .visual.vslicer');
    var t=els[+b.dataset.slicer];if(t){t.scrollIntoView({behavior:'smooth',block:'center'});
     t.style.outline='2px solid #14532d';setTimeout(function(){t.style.outline=''},1400)}
   }});
 }else{
  var page2=curPage(),visuals=page2?page2.visuals:[];
  pane.innerHTML='<h2>Visualizations</h2><div class="dc-vizlist">'+visuals.map(function(v,i){
    return '<button type="button" data-viz="'+i+'">'+icon(/table|matrix/i.test(v.type)?'table':/slicer/i.test(v.type)?'filter':/card|kpi/i.test(v.type)?'calc':'chart')+
     '<span>'+esc(v.title||v.type)+'</span><small>'+esc(v.type)+'</small></button>';
   }).join('')+'</div>';
  pane.querySelectorAll('[data-viz]').forEach(function(b){
   b.onclick=function(){
    var els=document.querySelectorAll('#canvas .visual');
    var t=els[+b.dataset.viz];if(t){t.scrollIntoView({behavior:'smooth',block:'center'});t.click()}
   }});
 }
}

/* ---- sync title / status / measures ---- */
function syncAll(){
 if(!spec)return;
 var file=spec.source||spec.name;
 document.getElementById('dcFile').innerHTML=esc(file)+' <span>− PowerBA</span>';
 document.getElementById('dcReport').textContent=spec.name;
 var page=curPage(),pi=spec.pages.indexOf(page);
 document.getElementById('dcPageInfo').textContent='Page '+(pi+1)+' of '+spec.pages.length;
 var sub=document.getElementById('sub');
 document.getElementById('dcSub').textContent=sub?sub.textContent:'';
 var measures=(spec.model&&spec.model.measures)||[];
 var rels=(spec.model&&spec.model.relationships)||[];
 var tables=spec.model?Object.keys(spec.model.tables||{}).length:0;
 measuresBar(measures.length,tables,rels.length);
 renderPane();syncZoom();
}
function measuresBar(nm,nt,nr){
 var m=document.getElementById('dcMeasures');
 m.innerHTML='<span><b>Measures</b> '+nm+'</span><span>Tables '+nt+'</span><span>Relationships '+nr+'</span>'+
  '<span class="dc-chip">As on the canvas (+ slicers, selection)</span>'+
  (spec&&spec.bookmarks&&spec.bookmarks.length?'<span>Bookmarks '+spec.bookmarks.length+'</span>':'');
}
var titleEl=document.getElementById('titleText'),subEl=document.getElementById('sub');
if(titleEl)new MutationObserver(syncAll).observe(titleEl,{childList:true,characterData:true,subtree:true});
if(subEl)new MutationObserver(syncAll).observe(subEl,{childList:true,characterData:true,subtree:true});
if(tabs)new MutationObserver(syncAll).observe(tabs,{childList:true});

/* ---- theme / search / zoom ---- */
function toggleTheme(){
 if(window.powerbaToggleTheme)window.powerbaToggleTheme();
 else{var n=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=n;localStorage.setItem('powerba-theme',n)}
 setTimeout(function(){window.dispatchEvent(new Event('resize'))},60);
}
document.getElementById('dcTheme').onclick=toggleTheme;
document.getElementById('dcSearch').addEventListener('input',function(){openPane('data')});
var zoomEl=document.getElementById('dcZoom');
function canvasScale(){
 var cv=document.getElementById('canvas');if(!cv)return 1;
 var m=/scale\(([\d.]+)\)/.exec(cv.style.transform||'');return m?parseFloat(m[1]):1;
}
function syncZoom(){
 var pct=Math.round(canvasScale()*100);
 zoomEl.value=Math.min(150,Math.max(40,pct));
 document.getElementById('dcZoomPct').textContent=pct+'%';
}
function setZoom(pct){
 var cv=document.getElementById('canvas');if(!cv||cv.classList.contains('stacked'))return;
 var z=pct/100;cv.style.transform='scale('+z+')';
 if(wrap)wrap.style.height=(cv.offsetHeight*z+46)+'px';
 zoomEl.value=pct;document.getElementById('dcZoomPct').textContent=pct+'%';
}
function fitZoom(){window.dispatchEvent(new Event('resize'));setTimeout(syncZoom,120)}
zoomEl.addEventListener('input',function(){setZoom(+zoomEl.value)});
document.getElementById('dcZoomIn').onclick=function(){setZoom(Math.min(150,+zoomEl.value+10))};
document.getElementById('dcZoomOut').onclick=function(){setZoom(Math.max(40,+zoomEl.value-10))};
addEventListener('resize',function(){setTimeout(syncZoom,150)});

if(innerWidth>900)openPane('data');else{paneKind='data';paneTabs.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.pane==='data')});renderPane()}haveSpec();setTimeout(syncAll,600);setTimeout(syncAll,1800);
})();
