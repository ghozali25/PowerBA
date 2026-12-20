/* PowerBA editor grid: fit canvas into its column, panel drawers on mobile. */
(function(){
'use strict';
const P=window.PBA;if(!P)return;
const $=s=>document.querySelector(s);
function fit(){
 const page=$('#page'),wrap=$('#wrap');if(!page||!wrap)return;
 const pw=parseFloat(page.style.width)||1280,ph=parseFloat(page.style.height)||720;
 const editing=document.body.classList.contains('editing');
 let aw,ah;
 if(editing&&innerWidth>1100){aw=innerWidth-48-232-300-32;ah=innerHeight-52-92-40-32}
 else if(editing){aw=innerWidth-48-16;ah=innerHeight-52-92-40-32}
 else{const nav=innerWidth>820?(document.body.classList.contains('pba-collapsed')?56:232):0;
  aw=innerWidth-nav-32;ah=innerHeight-52-32}
 let s=Math.min(1,aw/pw,ah/ph);s=Math.max(.12,s);
 page.style.transform='scale('+s+')';
 wrap.style.width=pw*s+'px';wrap.style.height=ph*s+'px';
 Object.values(P.charts||{}).forEach(c=>{try{c.resize()}catch(e){}});
}
P.fit=fit;
addEventListener('resize',fit);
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
/* Refit when edit mode toggles (body class changes padding). */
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
