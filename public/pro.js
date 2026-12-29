/* Pro layer: page transitions, count-up, ripple, loading bar, note counter, shortcuts. No data is changed. */
(function(){
const view=document.getElementById('view'),still=matchMedia('(prefers-reduced-motion: reduce)');
const bn=n=>Number(n).toLocaleString('bn-BD');
let timer;
const baseGo=window.go;
window.go=function(tab){
  view.classList.add('pro-enter');clearTimeout(timer);
  timer=setTimeout(()=>view.classList.remove('pro-enter'),2500);
  return baseGo(tab);
};
/* count up amounts, then restore the exact original text */
function countUp(el){
  const full=el.textContent,m=full.match(/[0-9০-৯][0-9০-৯,]*/);
  if(!m||!full.includes('৳'))return;
  const isBn=/[০-৯]/.test(m[0]);
  const end=+m[0].replace(/,/g,'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
  if(end<10)return;
  const t0=performance.now();let done=false;
  const finish=()=>{done=true;el.textContent=full};
  (function step(now){
    if(done)return;
    const p=Math.max(0,Math.min(1,(now-t0)/700));
    if(p===1)return finish();
    el.textContent=full.replace(m[0],Math.round(end*(1-Math.pow(1-p,3))).toLocaleString(isBn?'bn-BD':'en-IN'));
    requestAnimationFrame(step);
  })(t0);
  setTimeout(finish,900);
}
new MutationObserver(()=>{
  if(still.matches||!view.classList.contains('pro-enter'))return;
  view.querySelectorAll('*').forEach(el=>{
    if(!el.children.length&&!el.dataset.c&&el.textContent.includes('৳')&&!el.closest('table,select')){el.dataset.c=1;countUp(el)}
  });
}).observe(view,{childList:true,subtree:true});
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('.btn,.iconbtn,.bottomnav button,#sideNav button');
  if(!b||still.matches)return;
  const r=b.getBoundingClientRect(),s=Math.max(r.width,r.height)*2,i=document.createElement('i');
  i.className='pro-ripple';
  i.style.cssText=`width:${s}px;height:${s}px;left:${e.clientX-r.left-s/2}px;top:${e.clientY-r.top-s/2}px`;
  b.appendChild(i);setTimeout(()=>i.remove(),550);
});
/* loading bar around every API call */
const bar=document.createElement('div');bar.className='pro-bar';document.body.appendChild(bar);
let busy=0;const baseApi=window.api;
window.api=async function(...a){
  if(++busy===1)bar.classList.add('on');
  try{return await baseApi(...a)}finally{if(--busy===0)bar.classList.remove('on')}
};
/* cash note counter */
const NOTES=[1000,500,200,100,50,20,10,5,2,1],qty={};
const total=()=>NOTES.reduce((s,n)=>s+n*(qty[n]||0),0);
function paint(){
  NOTES.forEach(n=>{document.getElementById('nq'+n).value=qty[n]||'';document.getElementById('no'+n).value='৳'+bn(n*(qty[n]||0))});
  document.getElementById('nsum').textContent='মোট ৳'+bn(total());
}
function openCounter(){
  openModal('<h2>টাকা গোনা</h2>'+NOTES.map(n=>`<div class="pro-note"><b>৳${bn(n)}</b><button type="button" data-n="${n}" data-d="-1" aria-label="কমাও">−</button><input id="nq${n}" data-q="${n}" inputmode="numeric" placeholder="০" aria-label="${n} টাকার নোট সংখ্যা"><button type="button" data-n="${n}" data-d="1" aria-label="বাড়াও">+</button><output id="no${n}"></output></div>`).join('')
   +'<div class="pro-sum" id="nsum" aria-live="polite"></div><div class="sheet-actions"><button class="btn gray" type="button" id="nclear">সব মুছো</button><button class="btn" type="button" id="ncopy">মোট কপি করো</button><button class="btn gray" type="button" onclick="closeModal()">বন্ধ করো</button></div>');
  paint();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-n]');
  if(b){const n=b.dataset.n;qty[n]=Math.max(0,(qty[n]||0)+ +b.dataset.d);paint()}
  if(e.target.id==='nclear'){NOTES.forEach(n=>delete qty[n]);paint()}
  if(e.target.id==='ncopy')navigator.clipboard.writeText(String(total())).then(()=>toast('কপি হয়েছে'),()=>toast('কপি করা গেল না'));
});
document.addEventListener('input',e=>{
  const n=e.target.dataset&&e.target.dataset.q;if(!n)return;
  qty[n]=parseInt(e.target.value.replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/\D/g,''),10)||0;paint();
});
const fab=document.createElement('button');fab.className='pro-fab';fab.type='button';fab.textContent='৳ টাকা গোনা';fab.title='শর্টকাট: T';fab.onclick=openCounter;document.body.appendChild(fab);
/* shortcuts: N নতুন, D ড্যাশবোর্ড, B বাকি, R রিপোর্ট, T টাকা গোনা, Esc বন্ধ */
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')return closeModal();
  if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(document.getElementById('appLayout').style.display==='none'||document.getElementById('modal').classList.contains('open'))return;
  const k=e.key.toLowerCase(),tab={n:'add',d:'dash',b:'due',r:'report'}[k];
  if(tab)go(tab);else if(k==='t')openCounter();
});
view.classList.add('pro-enter');timer=setTimeout(()=>view.classList.remove('pro-enter'),2500);
})();
