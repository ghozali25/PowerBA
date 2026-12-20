(function(){
 var q=new URLSearchParams(location.search);var theme=q.get('theme')||localStorage.getItem('powerba-theme')||'light';
 document.documentElement.dataset.theme=theme;
 if(q.get('collapsed')==='1'||localStorage.getItem('powerba-collapsed')==='1')document.body.classList.add('pba-collapsed');
 var page=location.pathname.split('/').pop()||'index.html';
 var links=[['index.html','D','Dashboards'],['fmcg.html','F','FMCG Export'],['visuals.html','V','Visuals'],['designs.html','S','Designs']];
 var drawer=document.createElement('nav');drawer.className='pba-drawer';drawer.setAttribute('aria-label','PowerBA');
 drawer.innerHTML=links.map(function(l){return '<a href="'+l[0]+'"'+(page===l[0]?' class="active"':'')+' title="'+l[2]+'"><span class="pba-ico">'+l[1]+'</span><span class="pba-label">'+l[2]+'</span></a>'}).join('');
 var overlay=document.createElement('div');overlay.className='pba-overlay';
 var top=document.createElement('div');top.className='pba-topbar';
 top.innerHTML='<button class="pba-btn" id="pbaMenu" type="button" aria-label="Menu">&#9776;</button><span class="pba-brand">PowerBA</span><span class="pba-spacer"></span><button class="pba-btn" id="pbaTheme" type="button"></button>';
 document.body.prepend(overlay);document.body.prepend(drawer);document.body.prepend(top);
 var themeBtn=document.getElementById('pbaTheme');
 function label(){themeBtn.textContent=document.documentElement.dataset.theme==='dark'?'Light':'Dark'}
 label();
 themeBtn.onclick=function(){
  var next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=next;localStorage.setItem('powerba-theme',next);label();
  window.dispatchEvent(new Event('resize'));
 };
 document.getElementById('pbaMenu').onclick=function(){
  if(innerWidth<=820){document.body.classList.toggle('pba-open')}
  else{document.body.classList.toggle('pba-collapsed');
   localStorage.setItem('powerba-collapsed',document.body.classList.contains('pba-collapsed')?'1':'0');
   setTimeout(function(){window.dispatchEvent(new Event('resize'))},180)}
 };
 overlay.onclick=function(){document.body.classList.remove('pba-open')};
 drawer.addEventListener('click',function(){document.body.classList.remove('pba-open')});
 addEventListener('keydown',function(e){if(e.key==='Escape')document.body.classList.remove('pba-open')});
})();
