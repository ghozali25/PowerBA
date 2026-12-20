/* PowerBA editor: canvas fit-width, collapsible panels, mobile drawers. */
(function(){
'use strict';
const P=window.PBA;if(!P)return;
const $=s=>document.querySelector(s);
function fit(){
 const page=$('#page'),wrap=$('#wrap');if(!page||!wrap)return;
 const pw=parseFloat(page.style.width)||1280,ph=parseFloat(page.style.height)||720;
 const editing=document.body.classList.contains('editing');
 /* visualViewport is the real device width; innerWidth inflates on mobile
    when off-canvas panels overflow, which fed back into the scale. */
 const vw=(window.visualViewport&&visualViewport.width)||document.documentElement.clientWidth||innerWidth;
 if(!editing&&vw<=820){
  /* Stacked mobile layout (CSS): no transform, wrap flows full width. */
  page.style.transform='';wrap.style.width='';wrap.style.height='';
  requestAnimationFrame(()=>Object.values(P.charts||{}).forEach(c=>{try{c.resize()}catch(e){}}));
  return;
 }
 let aw;
 if(editing&&vw>1100){
  const left=48+(document.body.classList.contains('ed-hide-left')?0:240);
  const right=document.body.classList.contains('ed-hide-right')?0:280;
  aw=vw-left-right-24;
 }else if(editing){aw=vw-48-16}
 else{const nav=vw>820?(document.body.classList.contains('pba-collapsed')?56:232):0;
  aw=vw-nav-32}
 let s=Math.min(1.5,aw/pw);s=Math.max(.12,s);
 page.style.transform='scale('+s+')';
 wrap.style.width=pw*s+'px';wrap.style.height=ph*s+'px';
 const zl=$('#zoomLabel');if(zl&&editing)zl.textContent=Math.round(s*100)+'%';
 Object.values(P.charts||{}).forEach(c=>{try{c.resize()}catch(e){}});
}
P.fit=fit;
addEventListener('resize',fit);
if(window.visualViewport)visualViewport.addEventListener('resize',fit);
/* Collapse toggles for fields (left) and properties (right) panels. */
if(!$('#edCollapse')){
 const box=document.createElement('div');box.id='edCollapse';
 box.innerHTML='<button type="button" data-hide="ed-hide-left" title="Fields panel" aria-label="Toggle fields panel">&#9776;</button>'
  +'<button type="button" data-hide="ed-hide-right" title="Properties panel" aria-label="Toggle properties panel">&#9881;</button>';
 document.body.appendChild(box);
 box.addEventListener('click',e=>{
  const b=e.target.closest('[data-hide]');if(!b)return;
  b.classList.toggle('on',document.body.classList.toggle(b.dataset.hide));
  requestAnimationFrame(fit);
 });
}
/* Show Me drawer takes the properties column on desktop. */
const ux=$('#uxPanel');
if(ux)new MutationObserver(()=>document.body.classList.toggle('ux-open',ux.classList.contains('open')))
 .observe(ux,{attributes:true,attributeFilter:['class']});
/* Mobile: Fields / Properties drawer toggles in the edit bar. */
const bar=$('#editBar');
if(bar&&!$('#edPanelBtns')){
 const box=document.createElement('span');box.id='edPanelBtns';
 box.innerHTML='<button type="button" data-panel="show-fields">Fields</button>'
  +'<button type="button" data-panel="show-props">Properties</button>';
 bar.prepend(box);
 box.addEventListener('click',e=>{
  const b=e.target.closest('[data-panel]');if(!b)return;
  const on=document.body.classList.toggle(b.dataset.panel);
  if(on)document.body.classList.remove(b.dataset.panel==='show-fields'?'show-props':'show-fields');
  box.querySelectorAll('button').forEach(x=>x.classList.toggle('on',document.body.classList.contains(x.dataset.panel)));
 });
}
new MutationObserver(()=>requestAnimationFrame(fit))
 .observe(document.body,{attributes:true,attributeFilter:['class']});
fit();
})();
/* Deep links: ?edit=1 opens the editor, &showme=1 opens Show Me. */
(function(){const q=new URLSearchParams(location.search);
 if(q.get('edit')==='1'&&!document.body.classList.contains('editing')){
  const t=document.getElementById('editToggle');if(t)t.click()}
 if(q.get('showme')==='1'){const b=document.getElementById('uxBtn');if(b)b.click()}
})();
(function(){const q=new URLSearchParams(location.search),t=q.get('tab');
 if(t){const b=document.querySelector('[data-tab="'+t+'"]');if(b)b.click()}
 if(q.get('fields')==='1')document.body.classList.add('show-fields');
})();
