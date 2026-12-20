/* Editable example dashboards: drag, resize, title, format, undo, export. */
(function(){
'use strict';
const slug=document.body.dataset.slug, KEY='powerba-example-'+slug;
const q=new URLSearchParams(location.search);
if(q.get('public')==='1')document.body.classList.add('pba-public');
const title=document.getElementById('titleText');
const savedTitle=localStorage.getItem('powerba-report-title-'+slug);
if(savedTitle&&title)title.textContent=savedTitle;
let state={};try{state=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
const undoStack=[];
const cards=[...document.querySelectorAll('.editable')];
cards.forEach((c,i)=>{c.dataset.eid=c.dataset.eid||('card'+i);c.dataset.ow=c.style.width;c.dataset.oh=c.style.height;
 const s=state[c.dataset.eid];if(!s)return;
 if(s.transform)c.style.transform=s.transform;
 if(s.width)c.style.width=s.width;if(s.minHeight)c.style.minHeight=s.minHeight;
 if(s.title){const h=c.querySelector('h3');if(h)h.textContent=s.title}
 if(s.fontSize){const h=c.querySelector('h3');if(h)h.style.fontSize=s.fontSize+'px'}
 if(s.hidden)c.style.display='none';if(s.bg)c.style.background=s.bg;if(s.opacity!=null)c.style.opacity=s.opacity;
});
function snapshot(){undoStack.push(JSON.stringify(state));if(undoStack.length>40)undoStack.shift()}
function save(){localStorage.setItem(KEY,JSON.stringify(state))}
function applyState(){cards.forEach(c=>{const s=state[c.dataset.eid]||{};
 c.style.transform=s.transform||'';c.style.width=s.width||c.dataset.ow||'';c.style.height=s.minHeight||c.dataset.oh||'';c.style.minHeight=s.minHeight||'';
 c.style.display=s.hidden?'none':'';if(s.z)c.style.zIndex=s.z;c.style.background=s.bg||'';c.style.opacity=s.opacity!=null?s.opacity:'';
 const h=c.querySelector('h3');if(h){if(s.title)h.textContent=s.title;h.style.fontSize=s.fontSize?s.fontSize+'px':''}});save()}
const bar=document.createElement('div');bar.id='editBar';
bar.innerHTML='<button type="button" id="editToggle" title="Edit">&#9998;</button>'
 +'<button type="button" class="only-edit" id="fmtBtn">Format</button>'
 +'<button type="button" class="only-edit" id="undoBtn">Undo</button>'
 +'<button type="button" class="only-edit" id="exportBtn">Export</button>'
 +'<button type="button" class="only-edit" id="importBtn">Import</button>'
 +'<button type="button" class="only-edit" id="resetBtn">Reset</button>';
document.body.appendChild(bar);
const panel=document.createElement('aside');panel.id='fmtPanel';
panel.innerHTML='<h4>Format</h4><div id="fmtEmpty">Select a card.</div><div id="fmtFields" hidden>'
 +'<label>Title</label><input type="text" id="fmtTitle">'
 +'<label>Title size</label><input type="number" id="fmtSize" min="11" max="32">'
 +'<label>Width px</label><input type="number" id="fmtWidth" min="60">'
 +'<label>Height px</label><input type="number" id="fmtHeight" min="40">'
 +'<label>Background</label><input type="color" id="fmtBg">'
 +'<label>Opacity %</label><input type="number" id="fmtOpacity" min="10" max="100">'
 +'<label><input type="checkbox" id="fmtHide"> Hide visual</label>'
 +'<div style="display:flex;gap:6px;margin-top:8px"><button type="button" id="fmtFront">Bring front</button>'
 +'<button type="button" id="fmtBack">Send back</button><button type="button" id="fmtDup">Duplicate</button></div></div>';
document.body.appendChild(panel);
let sel=null;
function select(c){cards.forEach(x=>x.classList.toggle('sel',x===c));sel=c;
 document.getElementById('fmtEmpty').hidden=!!c;document.getElementById('fmtFields').hidden=!c;
 if(!c)return;const h=c.querySelector('h3');
 document.getElementById('fmtTitle').value=h?h.textContent:'';
 document.getElementById('fmtSize').value=h?parseInt(getComputedStyle(h).fontSize):15;
 document.getElementById('fmtWidth').value=c.offsetWidth;
 const fh=document.getElementById('fmtHeight');if(fh)fh.value=c.offsetHeight;
 document.getElementById('fmtHide').checked=c.style.display==='none';
 const st2=state[c.dataset.eid]||{};
 document.getElementById('fmtBg').value=/^#[0-9a-f]{6}$/i.test(st2.bg||'')?st2.bg:'#ffffff';
 document.getElementById('fmtOpacity').value=st2.opacity!=null?Math.round(st2.opacity*100):100}
document.getElementById('editToggle').onclick=()=>{
 const on=document.body.classList.toggle('editing');
 document.getElementById('editToggle').classList.toggle('on',on);
 if(title)title.contentEditable=on?'true':'false';
 if(!on){panel.classList.remove('open');select(null)}};
document.getElementById('fmtBtn').onclick=()=>panel.classList.toggle('open');
document.getElementById('undoBtn').onclick=()=>{const s=undoStack.pop();if(s){state=JSON.parse(s);applyState()}};
document.getElementById('resetBtn').onclick=()=>{snapshot();state={};localStorage.removeItem(KEY);applyState()};
document.getElementById('exportBtn').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
 a.download=slug+'-layout.json';a.click();URL.revokeObjectURL(a.href)};
if(title){title.addEventListener('dblclick',()=>{if(!document.body.classList.contains('editing'))document.getElementById('editToggle').click();title.focus()});
 title.addEventListener('blur',()=>{const t=title.textContent.trim();if(t)localStorage.setItem('powerba-report-title-'+slug,t)});
 title.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();title.blur()}})}
['fmtTitle','fmtSize','fmtWidth','fmtHeight','fmtHide','fmtBg','fmtOpacity'].forEach(id=>{
 document.getElementById(id).addEventListener('change',e=>{if(!sel)return;snapshot();
  const s=state[sel.dataset.eid]=state[sel.dataset.eid]||{};
  if(id==='fmtTitle')s.title=e.target.value;
  if(id==='fmtSize')s.fontSize=+e.target.value;
  if(id==='fmtWidth')s.width=e.target.value+'px';
  if(id==='fmtHeight')s.minHeight=e.target.value+'px';
  if(id==='fmtHide')s.hidden=e.target.checked;
  if(id==='fmtBg')s.bg=e.target.value;
  if(id==='fmtOpacity')s.opacity=Math.max(.1,Math.min(1,(+e.target.value||100)/100));
  applyState();document.dispatchEvent(new Event('powerba-visual-resize'))})});
cards.forEach(c=>{
 ['nw','n','ne','e','se','s','sw','w'].forEach(pos=>{
  const h=document.createElement('span');h.className='rh';h.dataset.pos=pos;
  // handles inside the card: .visual has overflow:hidden, edge handles get clipped
  const y=pos.includes('n')?'2px':pos.includes('s')?'calc(100% - 16px)':'calc(50% - 7px)';
  const x=pos.includes('w')?'2px':pos.includes('e')?'calc(100% - 16px)':'calc(50% - 7px)';
  h.style.top=y;h.style.left=x;h.style.cursor=pos+'-resize';c.appendChild(h)});
 c.addEventListener('pointerdown',e=>{
  if(!document.body.classList.contains('editing'))return;
  if(e.target.closest('select,input,button,a'))return;
  select(c);snapshot();
  const handle=e.target.closest('.rh'),sx=e.clientX,sy=e.clientY;
  const s=state[c.dataset.eid]=state[c.dataset.eid]||{};
  s.z=Math.max(80,...cards.map(x=>parseInt(x.style.zIndex)||0))+1;c.style.zIndex=s.z;
  // canvas may be scaled (fit-to-width / mobile): convert screen px to canvas px
  const scale=(c.offsetWidth?c.getBoundingClientRect().width/c.offsetWidth:1)||1;
  const m=/translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(c.style.transform||'');
  const ox=m?+m[1]:0,oy=m?+m[2]:0,ow=c.offsetWidth,oh=c.offsetHeight;
  function move(ev){const dx=(ev.clientX-sx)/scale,dy=(ev.clientY-sy)/scale;
   if(handle){const p=handle.dataset.pos;
    if(p.includes('e'))s.width=Math.max(60,Math.round(ow+dx))+'px';
    if(p.includes('w')){s.width=Math.max(60,Math.round(ow-dx))+'px';s.transform='translate('+Math.round(ox+dx)+'px,'+oy+'px)'}
    if(p.includes('s'))s.minHeight=Math.max(40,Math.round(oh+dy))+'px';
    if(p.includes('n')){s.minHeight=Math.max(40,Math.round(oh-dy))+'px';s.transform='translate('+(s.transform?(/translate\((-?[\d.]+)px/.exec(s.transform)||[])[1]||ox:ox)+'px,'+Math.round(oy+dy)+'px)'}
   }else{s.transform='translate('+(Math.round((ox+dx)/8)*8)+'px,'+(Math.round((oy+dy)/8)*8)+'px)'}
   applyState()}
  function up(){removeEventListener('pointermove',move);removeEventListener('pointerup',up);
   document.dispatchEvent(new Event('powerba-visual-resize'))}
  addEventListener('pointermove',move);addEventListener('pointerup',up);
  e.preventDefault()})});
document.getElementById('fmtFront').onclick=()=>{if(!sel)return;snapshot();const s=state[sel.dataset.eid]=state[sel.dataset.eid]||{};
 s.z=Math.max(80,...cards.map(x=>parseInt(x.style.zIndex)||0))+1;applyState()};
document.getElementById('fmtBack').onclick=()=>{if(!sel)return;snapshot();const s=state[sel.dataset.eid]=state[sel.dataset.eid]||{};
 s.z=Math.max(0,...cards.map(x=>parseInt(x.style.zIndex)||0))-1;applyState()};
document.getElementById('fmtDup').onclick=()=>{if(!sel)return;snapshot();
 const id=sel.dataset.eid+'-copy-'+Date.now().toString(36);
 state[id]={...(state[sel.dataset.eid]||{}),transform:'translate(24px,24px)'};
 const clone=sel.cloneNode(true);clone.dataset.eid=id;sel.after(clone);cards.push(clone);
 clone.querySelectorAll('.rh').forEach(h=>h.remove());applyState();select(clone)};
document.getElementById('importBtn').onclick=()=>{
 const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
 inp.onchange=()=>{const f=inp.files[0];if(!f)return;f.text().then(t=>{try{snapshot();state=JSON.parse(t)||{};applyState();
  document.dispatchEvent(new Event('powerba-visual-resize'))}catch(e){alert('Import failed: '+e.message)}})};
 inp.click()};
document.addEventListener('keydown',e=>{
 if(!document.body.classList.contains('editing'))return;
 if(/input|textarea/i.test(e.target.tagName)||e.target.isContentEditable)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();document.getElementById('undoBtn').click()}
 if((e.key==='Delete'||e.key==='Backspace')&&sel){e.preventDefault();snapshot();
  const s=state[sel.dataset.eid]=state[sel.dataset.eid]||{};s.hidden=true;applyState();select(null)}});
if(q.get('edit')==='1')document.getElementById('editToggle').click();
})();
