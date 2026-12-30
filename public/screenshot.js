/* Screenshot design enhancer v74: structure only, no business logic changes. */
(function(){
const view=document.getElementById('view'),modal=document.getElementById('modal'),box=document.getElementById('modalBox');
function page(){const h=(location.hash||'#dash').slice(1);document.body.dataset.page=h||'dash';
 const g=document.querySelector('.shot-greeting'),t=document.getElementById('pageTitle');
 if(g){const hr=+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',hour:'2-digit',hourCycle:'h23'}).format(new Date());
  g.textContent=(hr<12?'শুভ সকাল':hr<17?'শুভ দুপুর':hr<20?'শুভ সন্ধ্যা':'শুভ রাত্রি')+' · '+(navigator.onLine?'অনলাইন':'অফলাইন');
  g.style.display=h==='dash'?'block':'none';}
 if(t&&h==='dash'){const shop=(document.getElementById('brandName')||{}).textContent;if(shop&&shop!=='দোকান হিসাব')t.textContent=shop;}
}
function topbar(){const head=document.querySelector('.page-heading');if(!head||head.querySelector('.shot-greeting'))return;
 const g=document.createElement('div');g.className='shot-greeting';head.prepend(g);page();}
function avatars(root){root.querySelectorAll('.duecard:not(.compact),.khatacard:not(.compact),.txncard:not(.compact)').forEach(card=>{
 if(card.querySelector(':scope > .shot-avatar')||card.querySelector(':scope > .avatar'))return;
 const name=(card.querySelector('.name,.khata-title,.txn-service')||{}).textContent||'•';
 const a=document.createElement('span');a.className='shot-avatar';a.setAttribute('aria-hidden','true');
 a.textContent=card.classList.contains('txncard')?(card.classList.contains('expense')||card.classList.contains('owner')?'↑':'↓'):name.trim().slice(0,1);
 card.prepend(a);});}
function morePage(){const menu=box.querySelector('.moremenu');if(!menu||menu.dataset.shot)return;menu.dataset.shot='1';
 box.classList.add('shot-more');
 const user=(typeof currentUser!=='undefined'&&currentUser)?currentUser:{name:'শামীম',role:'admin'};
 const profile=document.createElement('div');profile.className='shot-profile';
 profile.innerHTML=`<span class="shot-avatar">${esc(String(user.name||'শ').slice(0,1))}</span><span class="shot-profile-main"><b>${esc(user.name||'')}</b><small>${user.role==='admin'?'মালিক · অ্যাডমিন':'কর্মচারী'}</small></span><button type="button" class="shot-pill" data-shot-profile>প্রোফাইল</button>`;
 const h=box.querySelector('h2');if(h){h.textContent='আরো';h.after(profile);}else box.prepend(profile);
 profile.querySelector('[data-shot-profile]').onclick=()=>{closeModal();go('settings')};
 const quick=document.createElement('div');quick.className='shot-quick4';
 [['▦','স্টক','stock'],['৳','ক্যাশ','cash'],['☷','টাকা গোনা','counter'],['⚙','সেটিংস','settings']].forEach(([icon,label,tab])=>{
  const b=document.createElement('button');b.type='button';b.innerHTML=`<b aria-hidden="true">${icon}</b>${label}`;
  b.onclick=()=>{closeModal();if(tab==='counter'){const c=document.querySelector('.pro-counter-open');if(c)c.click()}else go(tab)};quick.appendChild(b);});
 profile.after(quick);
}
function sheet(){if(!modal.classList.contains('open'))return;
 const h=box.querySelector(':scope > h2');if(!h)return;
 box.dataset.sheet=h.textContent.trim();
 if(box.querySelector('.moremenu')){morePage();return;}
 if(!h.querySelector('.shot-back')){const b=document.createElement('button');b.type='button';b.className='shot-back';
  b.setAttribute('aria-label','ফিরে যাও');b.textContent='‹';b.onclick=()=>closeModal();h.prepend(b);}
}
function enhance(){page();topbar();avatars(view);avatars(box);sheet();
 view.querySelectorAll('section').forEach(s=>s.classList.add('shot-card'));
 const hero=view.querySelector('.dash-hero');if(hero)hero.classList.add('shot-hero');
}
let _pend=false,_run=false;const _obs=new MutationObserver(()=>{if(_pend||_run)return;_pend=true;requestAnimationFrame(()=>{_pend=false;_run=true;_obs.disconnect();try{enhance()}finally{_run=false;_obs.observe(view,{childList:true});_obs.observe(box,{childList:true});}})});_obs.observe(view,{childList:true});_obs.observe(box,{childList:true});
function onScroll(){document.body.classList.toggle('scrolled',window.scrollY>8);}
window.addEventListener('scroll',onScroll,{passive:true});onScroll();
window.addEventListener('hashchange',()=>{page();onScroll();});window.addEventListener('online',page);window.addEventListener('offline',page);
enhance();
})();
