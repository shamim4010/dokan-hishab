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
   +'<div class="pro-sum" id="nsum" aria-live="polite"></div><div class="sheet-actions"><button class="btn gray" type="button" id="nclear">সব মুছো</button><button class="btn" type="button" id="ncopy">মোট কপি করো</button>'+(document.getElementById('clClose')?'<button class="btn" type="button" id="nuse">গোনা ক্যাশে বসাও</button>':'')+'<button class="btn gray" type="button" onclick="closeModal()">বন্ধ করো</button></div>');
  paint();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-n]');
  if(b){const n=b.dataset.n;qty[n]=Math.max(0,(qty[n]||0)+ +b.dataset.d);paint()}
  if(e.target.id==='nclear'){NOTES.forEach(n=>delete qty[n]);paint()}
  if(e.target.id==='nuse'){const f=document.getElementById('clClose');if(f){f.value=total();f.dispatchEvent(new Event('input',{bubbles:true}));closeModal()}}
  if(e.target.id==='ncopy')navigator.clipboard.writeText(String(total())).then(()=>toast('কপি হয়েছে'),()=>toast('কপি করা গেল না'));
});
document.addEventListener('input',e=>{
  const n=e.target.dataset&&e.target.dataset.q;if(!n)return;
  qty[n]=parseInt(e.target.value.replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/\D/g,''),10)||0;paint();
});
const fab=document.createElement('button');fab.className='pro-fab';fab.type='button';fab.textContent='৳ টাকা গোনা';fab.title='শর্টকাট: T';fab.onclick=openCounter;document.body.appendChild(fab);
const hidden=document.createElement('button');hidden.className='pro-counter-open';hidden.hidden=true;hidden.onclick=openCounter;document.body.appendChild(hidden);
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
/* Dashboard analytics (real /api/dashboard data) + quick action menu. Styled with Tailwind. */
(function(){
const view=document.getElementById('view'),charts=[];let data=null,range='last30';
const baseApi=window.api;
window.api=async function(url,...a){const r=await baseApi(url,...a);if(String(url).startsWith('/api/dashboard')){data=r;setTimeout(mount)}return r};
const css=v=>getComputedStyle(document.body).getPropertyValue(v).trim();
const money=v=>'৳'+Number(v).toLocaleString('bn-BD');
function draw(){
  charts.splice(0).forEach(c=>c.destroy());
  const box=document.getElementById('proStats');if(!box||!data||!window.Chart)return;
  Chart.defaults.color=css('--muted');Chart.defaults.borderColor=css('--border');Chart.defaults.font.family=getComputedStyle(document.body).fontFamily;
  const tip={callbacks:{label:c=>(c.dataset.label||c.label)+': '+money(c.raw)}};
  const add=(id,config,has)=>{const cv=document.getElementById(id),empty=cv.parentNode.nextElementSibling;
    cv.parentNode.hidden=!has;empty.hidden=has;if(has)charts.push(new Chart(cv,config))};
  const rows=data[range]||[];
  add('proTrend',{type:range==='months'?'bar':'line',data:{labels:rows.map(r=>(r.date||r.month).slice(range==='months'?2:5)),
    datasets:[['আয়','income','--success'],['খরচ','expense','--danger']].map(([label,key,v])=>({label,data:rows.map(r=>r[key]),borderColor:css(v),backgroundColor:css(v),tension:.3,pointRadius:2,borderRadius:5}))},
    options:{maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{tooltip:tip}}},rows.some(r=>r.income||r.expense));
  [['proInc','catIncome'],['proExp','catExpense']].forEach(([id,key])=>{const e=Object.entries(data[key]||{}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    add(id,{type:'doughnut',data:{labels:e.map(x=>x[0]),datasets:[{data:e.map(x=>x[1]),borderWidth:0,backgroundColor:['--brand','--brand2','--success','--warning','--danger','--muted'].map(css)}]},
      options:{maintainAspectRatio:false,cutout:'65%',plugins:{tooltip:tip,legend:{position:'bottom'}}}},e.length>0)});
}
const panel=(title,id)=>`<div class="min-w-0"><h3 class="mb-2 mt-4 text-sm font-semibold text-muted">${title}</h3><div class="relative h-60"><canvas id="${id}" role="img" aria-label="${title}"></canvas></div><p class="rounded-xl bg-soft p-4 text-center text-sm" hidden>এখনো কোনো হিসাব নেই</p></div>`;
function mount(){
  if(currentTab!=='dash'||!view.querySelector('.dash-total'))return;
  if(document.getElementById('proStats'))return draw();
  const s=document.createElement('section');s.id='proStats';
  s.innerHTML=`<div class="flex flex-wrap items-center justify-between gap-2"><h2>ব্যবসার বিশ্লেষণ</h2><div class="flex gap-1">${[['last30','৩০ দিন'],['months','১২ মাস']].map(([k,l])=>`<button type="button" data-range="${k}" aria-pressed="${k===range}" class="cursor-pointer rounded-full border border-solid border-line bg-surface px-3 py-1 text-ink aria-pressed:bg-brand aria-pressed:text-surface">${l}</button>`).join('')}</div></div>${panel('আয় ও খরচ','proTrend')}<div class="grid gap-4 md:grid-cols-2">${panel('এই মাসের আয়ের খাত','proInc')}${panel('এই মাসের খরচের খাত','proExp')}</div>`;
  view.appendChild(s);
  s.addEventListener('click',e=>{const b=e.target.closest('[data-range]');if(!b)return;range=b.dataset.range;s.querySelectorAll('[data-range]').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()});
  draw();
}
new MutationObserver(mount).observe(view,{childList:true});
new MutationObserver(draw).observe(document.body,{attributes:true,attributeFilter:['class']});
/* quick action menu on the floating button */
const fab=document.querySelector('.pro-fab'),counter=fab.onclick;
function addEntry(type){go('add');let n=0;const t=setInterval(()=>{const s=document.getElementById('fType');if(s){s.value=type;s.dispatchEvent(new Event('change',{bubbles:true}))}if(s||++n>40)clearInterval(t)},100)}
const ACTIONS=[['আয় যোগ',()=>addEntry('income')],['খরচ যোগ',()=>addEntry('expense')],['নতুন গ্রাহক',()=>{go('customers');openNewMember()}],['বাকি আদায়',()=>go('due')],['স্টক',()=>go('stock')],['রিপোর্ট',()=>go('report')],['টাকা গোনা',()=>counter()]];
fab.textContent='+ দ্রুত কাজ';fab.title='দ্রুত কাজ';
fab.onclick=()=>{openModal('<h2>দ্রুত কাজ</h2><div class="grid grid-cols-2 gap-2">'+ACTIONS.map((a,i)=>`<button type="button" data-act="${i}" class="cursor-pointer rounded-2xl border border-solid border-line bg-soft p-4 font-semibold text-ink transition hover:-translate-y-0.5 hover:border-brand active:scale-95">${a[0]}</button>`).join('')+'</div>')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b){closeModal();ACTIONS[b.dataset.act][1]()}});
})();
/* Customer & due overview. Read-only: uses /api/customers, never touches FIFO or balances. */
(function(){
const view=document.getElementById('view');let list=[],bucket='';
const money=v=>'৳'+Number(v||0).toLocaleString('bn-BD');
const BUCKETS=['০-৭ দিন','৮-৩০ দিন','৩১-৯০ দিন','৯০+ দিন'];
const baseApi=window.api;
window.api=async function(url,...a){
  const r=await baseApi(url,...a);
  const u=new URL(url,location.origin);
  if(u.pathname==='/api/customers'&&!a[0]?.method&&!u.searchParams.get('q')&&!u.searchParams.get('area')&&!u.searchParams.get('due')&&Array.isArray(r)){
    list=r.filter(c=>!c.isWithdrawalKhata);setTimeout(paint);
  }
  return r;
};
const debtors=()=>list.filter(c=>c.dueAmount>0&&(!bucket||c.ageBucket===bucket)).sort((a,b)=>(b.ageDays||0)-(a.ageDays||0)||b.dueAmount-a.dueAmount);
const message=c=>`আসসালামু আলাইকুম ${c.name}, ${document.getElementById('brandName').textContent}-এ আপনার বাকি ${money(c.dueAmount)}। সুবিধামতো পরিশোধ করলে উপকার হয়। ধন্যবাদ।`;
const btn='cursor-pointer rounded-full border border-solid border-line bg-surface px-3 py-1 text-ink transition hover:border-brand';
function paint(){
  const host=document.getElementById('bakiAllSection');if(!host)return;
  let box=document.getElementById('proCrm');
  if(!box){box=document.createElement('div');box.id='proCrm';box.className='mb-4';host.prepend(box)}
  const all=list.filter(c=>c.dueAmount>0),sum=a=>a.reduce((s,c)=>s+c.dueAmount,0),rows=debtors();
  const stat=(l,v)=>`<div class="min-w-0 rounded-2xl bg-soft p-3"><div class="text-xs text-muted">${l}</div><b class="break-words text-lg">${v}</b></div>`;
  box.innerHTML=`<div class="grid grid-cols-3 gap-2">${stat('মোট গ্রাহক',list.length.toLocaleString('bn-BD'))}${stat('বাকি আছে',all.length.toLocaleString('bn-BD')+' জন')}${stat('মোট পাওনা',money(sum(all)))}</div>
  <h3 class="mb-2 mt-4 text-sm font-semibold text-muted">বাকি কত দিনের পুরনো</h3>
  <div class="grid grid-cols-2 gap-2 md:grid-cols-4">${BUCKETS.map((b,i)=>{const g=all.filter(c=>c.ageBucket===b);return `<button type="button" data-bucket="${i}" aria-pressed="${bucket===b}" class="cursor-pointer rounded-2xl border border-solid border-line bg-surface p-3 text-left text-ink aria-pressed:border-brand aria-pressed:bg-soft"><span class="block text-xs text-muted">${b} (${g.length.toLocaleString('bn-BD')} জন)</span><b>${money(sum(g))}</b></button>`}).join('')}</div>
  <details class="more mt-3"><summary>তাগাদা তালিকা (${rows.length.toLocaleString('bn-BD')})</summary>
  <div class="my-2"><button type="button" data-csv class="${btn}">CSV নামাও</button></div>
  ${rows.map(c=>`<div class="flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-line py-2"><div class="min-w-0"><b>${esc(c.name)}</b><div class="text-xs text-muted">${money(c.dueAmount)}${c.ageDays!=null?', '+c.ageDays.toLocaleString('bn-BD')+' দিন':''}${c.promiseDate?' · কথা: '+esc(c.promiseDate):''}</div></div><div class="flex gap-1"><button type="button" data-open="${esc(c.id)}" class="${btn}">খাতা</button><button type="button" data-remind="${esc(c.id)}" class="${btn}">তাগাদা</button></div></div>`).join('')||'<p class="text-sm text-muted">এই তালিকায় কারো বাকি নেই।</p>'}</details>`;
}
function csv(){
  const q=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
  const text='\ufeff'+[['নাম','মোবাইল','বাকি','দিন'],...debtors().map(c=>[c.name,maskPhone(c.phone),c.dueAmount,c.ageDays])].map(r=>r.map(q).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download='baki-list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
view.addEventListener('click',e=>{
  const t=e.target.closest('#proCrm button');if(!t)return;
  if(t.dataset.bucket){const b=BUCKETS[t.dataset.bucket];bucket=bucket===b?'':b;paint();if(bucket)document.querySelector('#proCrm details').open=true}
  if('csv' in t.dataset)csv();
  if(t.dataset.open)openCustomerPage(t.dataset.open);
  if(t.dataset.remind){
    const c=list.find(x=>String(x.id)===t.dataset.remind),phone=String(c.phone||'');
    openModal(`<h2>তাগাদা মেসেজ</h2><p>${esc(message(c))}</p><div class="sheet-actions"><button type="button" class="btn" id="proCopy">কপি করো</button>${/^01\d{9}$/.test(phone)?`<a class="btn gray" href="sms:${phone}?body=${encodeURIComponent(message(c))}">SMS খোলো</a>`:''}<button type="button" class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
    document.getElementById('proCopy').onclick=()=>navigator.clipboard.writeText(message(c)).then(()=>toast('কপি হয়েছে'),()=>toast('কপি করা গেল না'));
  }
});
})();

/* Cash closing: live reconciliation (server calculation), note counter, CSV and print. */
(function(){
const view=document.getElementById('view'),money=v=>'৳'+Number(v||0).toLocaleString('bn-BD');
const COLS=[['date','তারিখ'],['openingCash','শুরুর ক্যাশ'],['incomeCash','নগদ জমা'],['expenseCash','নগদ খরচ'],['expectedCash','হিসাবে থাকার কথা'],['closingCash','গোনা ক্যাশ'],['difference','পার্থক্য'],['note','বিবরণ']];
const btn='cursor-pointer rounded-full border border-solid border-line bg-surface px-3 py-1 text-ink';
function enhance(){
  const form=document.getElementById('closingForm');if(!form||form.dataset.pro)return;form.dataset.pro=1;
  const box=document.createElement('div');box.className='full-field';
  box.innerHTML=`<div data-live class="rounded-2xl bg-soft p-3" aria-live="polite"></div><div class="mt-2 flex flex-wrap gap-2"><button type="button" data-do="count" class="${btn}">নোট গুনে বসাও</button><button type="button" data-do="print" class="${btn}">রিপোর্ট প্রিন্ট</button><button type="button" data-do="csv" class="${btn}">CSV নামাও</button></div>`;
  form.appendChild(box);
  const live=box.firstChild,val=id=>document.getElementById(id).value;let seq=0,timer;
  const update=()=>{clearTimeout(timer);const mine=++seq;timer=setTimeout(async()=>{
    try{
      const d=await api('/api/closings/preview?date='+val('clDate')+'&openingCash='+encodeURIComponent(val('clOpen')));
      if(mine!==seq)return;
      const counted=val('clClose'),diff=Math.round((counted-d.expectedCash)*100)/100;
      live.innerHTML=`<div class="text-sm text-muted">নগদ জমা ${money(d.incomeCash)}, নগদ খরচ ${money(d.expenseCash)}</div><div>হিসাবে থাকার কথা <b>${money(d.expectedCash)}</b></div>`+(counted===''?'':`<b class="${diff===0?'green':'red'}">${diff===0?'হিসাব মিলছে':(diff>0?'বেশি আছে ':'কম আছে ')+money(Math.abs(diff))}</b>`);
    }catch(e){if(mine===seq)live.textContent=e.message}
  },300)};
  form.addEventListener('input',update);update();
  box.addEventListener('click',async e=>{
    const act=e.target.dataset.do;if(!act)return;
    if(act==='count')return document.querySelector('.pro-counter-open').click();
    try{
      const rows=await api('/api/closings');if(!rows.length)return toast('কোনো ক্লোজিং নাই');
      if(act==='print')return printHtml(`<h2>ক্যাশ ক্লোজিং রিপোর্ট</h2><table><tr>${COLS.map(c=>`<th>${c[1]}</th>`).join('')}</tr>${rows.map(r=>`<tr>${COLS.map(([k])=>`<td>${esc(String(r[k]??''))}</td>`).join('')}</tr>`).join('')}</table>`);
      const q=v=>'"'+String(v??'').replace(/^[=+@\t\r]|^-(?![0-9])/,"'$&").replace(/"/g,'""')+'"';
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob(['\ufeff'+[COLS.map(c=>c[1]),...rows.map(r=>COLS.map(([k])=>r[k]))].map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));
      a.download='cash-closing.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch(err){toast(err.message)}
  });
}
new MutationObserver(enhance).observe(view,{childList:true});
})();
/* Report: profit and loss, comparison with the previous period, charts. Read-only. */
(function(){
const view=document.getElementById('view');let chart,cur,prev,seq=0;
const money=v=>(v<0?'−':'')+'৳'+Math.abs(Math.round(v*100)/100).toLocaleString('bn-BD');
const css=v=>getComputedStyle(document.body).getPropertyValue(v).trim();
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10);
const totals=d=>{const income=d.byDay.reduce((s,r)=>s+r.income,0),expense=d.byDay.reduce((s,r)=>s+r.expense,0);return{income,expense,profit:income-expense}};
const baseApi=window.api;
window.api=async function(url,...a){
  const main=String(url).startsWith('/api/report?')&&document.getElementById('reportBox')?.textContent.includes('আসতেছে');
  const mine=main?++seq:0,r=await baseApi(url,...a);
  if(main&&mine===seq){cur=r;prev=null;setTimeout(mount);previous(r,mine)}
  return r;
};
async function previous(d,mine){
  if(d.from<'2000')return;
  const from=Date.parse(d.from),len=Date.parse(d.to)-from+DAY;
  try{const p=await baseApi(`/api/report?kind=range&from=${iso(from-len)}&to=${iso(from-DAY)}`);if(mine===seq){prev=p;mount()}}catch(e){/* comparison is optional */}
}
function card(label,key,now,goodUp){
  let note='';
  if(prev){const old=totals(prev)[key],diff=now[key]-old;
    note=diff===0?'আগের সময়ের সমান':`আগের চেয়ে ${money(Math.abs(diff))} ${diff>0?'বেশি':'কম'}`;
    note=`<div class="text-xs ${diff===0?'text-muted':(diff>0)===goodUp?'green':'red'}">${note}</div>`}
  return `<div class="min-w-0 rounded-2xl bg-soft p-3"><div class="text-xs text-muted">${label}</div><b class="break-words text-xl ${key==='profit'?(now.profit<0?'red':'green'):''}">${money(now[key])}</b>${note}</div>`;
}
function mount(){
  const host=document.getElementById('reportBox');if(!host||!cur)return;
  let box=document.getElementById('proPL');
  if(!box){box=document.createElement('section');box.id='proPL';host.before(box)}
  const now=totals(cur),byMonth=cur.byDay.length>62,groups={};
  cur.byDay.forEach(r=>{const k=byMonth?r.date.slice(0,7):r.date.slice(5),g=groups[k]||(groups[k]={income:0,expense:0});g.income+=r.income;g.expense+=r.expense});
  const top=cur.services.filter(s=>s.sales>0).slice(0,5),max=top[0]?.sales||1;
  box.innerHTML=`<h2>লাভ-ক্ষতি</h2><div class="grid gap-2 md:grid-cols-3">${card('মোট বিক্রি/আয়','income',now,true)}${card('মোট খরচ','expense',now,false)}${card(now.profit<0?'ক্ষতি':'লাভ','profit',now,true)}</div>
  ${cur.byDay.length?'<div class="relative mt-3 h-60"><canvas id="proRChart" role="img" aria-label="আয় ও খরচের চার্ট"></canvas></div>':''}
  ${top.length?'<h3 class="mb-2 mt-4 text-sm font-semibold text-muted">সেরা ৫ সার্ভিস/পণ্য</h3>'+top.map(s=>`<div class="mb-2"><div class="flex justify-between gap-2"><span class="min-w-0 break-words">${esc(s.service)}</span><b>${money(s.sales)}</b></div><div class="h-2 overflow-hidden rounded-full bg-soft"><div class="h-2 rounded-full bg-brand" style="width:${Math.round(s.sales/max*100)}%"></div></div></div>`).join(''):''}`;
  chart?.destroy();const cv=document.getElementById('proRChart');if(!cv||!window.Chart)return;
  Chart.defaults.color=css('--muted');Chart.defaults.borderColor=css('--border');
  chart=new Chart(cv,{type:'bar',data:{labels:Object.keys(groups),datasets:[['আয়','income','--success'],['খরচ','expense','--danger']].map(([label,k,v])=>({label,data:Object.values(groups).map(g=>g[k]),backgroundColor:css(v),borderRadius:5}))},
    options:{maintainAspectRatio:false,plugins:{tooltip:{callbacks:{label:c=>c.dataset.label+': '+money(c.raw)}}}}});
}
new MutationObserver(()=>{if(document.getElementById('proPL'))mount()}).observe(document.body,{attributes:true,attributeFilter:['class']});
})();
/* Stock: search, filters, sell value and reorder list. Read-only, quantities are never changed here. */
(function(){
const view=document.getElementById('view');let list=[],q='',only='all';
const money=v=>'৳'+Math.round(v).toLocaleString('bn-BD'),bn=v=>Number(v||0).toLocaleString('bn-BD');
const baseApi=window.api;
window.api=async function(url,...a){const r=await baseApi(url,...a);if(url==='/api/stock'&&!a[0]?.method&&Array.isArray(r))list=r;return r};
const need=()=>list.filter(s=>s.low);
const text=()=>'কিনতে হবে:\n'+need().map(s=>`• ${s.name}: আছে ${bn(s.quantity)} ${s.unit||''}${s.supplier?' ('+s.supplier+')':''}`).join('\n');
const match=s=>(only==='all'||(only==='low'?s.low&&s.quantity>0:s.quantity<=0))&&(s.name+' '+(s.supplier||'')).toLocaleLowerCase().includes(q.trim().toLocaleLowerCase());
function apply(){
  const rows=document.querySelectorAll('#stockForm ~ .tblwrap tbody tr');if(rows.length!==list.length)return;
  let n=0;rows.forEach((tr,i)=>{tr.hidden=!match(list[i]);if(!tr.hidden)n++});
  document.getElementById('proFound').textContent=n?bn(n)+'টা পণ্য':'কোনো পণ্য মিলল না';
}
function mount(){
  const form=document.getElementById('stockForm');if(!form||document.getElementById('proStock'))return;
  const sell=list.reduce((t,s)=>t+(s.quantity||0)*(s.sellingPrice||0),0);
  const margin=list.reduce((t,s)=>t+(s.sellingPrice>0?(s.quantity||0)*(s.sellingPrice-(s.purchasePrice||0)):0),0);
  const box=document.createElement('div');box.id='proStock';box.className='mb-4';
  const stat=(l,v)=>`<div class="min-w-0 rounded-2xl bg-soft p-3"><div class="text-xs text-muted">${l}</div><b class="break-words text-lg">${v}</b></div>`;
  box.innerHTML=`<div class="grid grid-cols-3 gap-2">${stat('বিক্রি দামে স্টক',money(sell))}${stat('সম্ভাব্য লাভ',money(margin))}${stat('শেষ হয়ে গেছে',bn(list.filter(s=>s.quantity<=0).length)+'টা')}</div>
  <input type="search" class="mt-3 w-full" placeholder="পণ্য বা সরবরাহকারী খোঁজো" aria-label="স্টক খোঁজো">
  <div class="mt-2 flex flex-wrap items-center gap-2">${[['all','সব'],['low','কম'],['out','শেষ']].map(([k,l])=>`<button type="button" data-only="${k}" aria-pressed="${only===k}" class="cursor-pointer rounded-full border border-solid border-line bg-surface px-3 py-1 text-ink aria-pressed:bg-brand aria-pressed:text-surface">${l}</button>`).join('')}${need().length?'<button type="button" data-buy class="cursor-pointer rounded-full border border-solid border-brand bg-soft px-3 py-1 text-ink">কেনার তালিকা কপি</button>':''}<span id="proFound" class="text-xs text-muted" aria-live="polite"></span></div>`;
  form.before(box);
  const input=box.querySelector('input');input.value=q;input.oninput=()=>{q=input.value;apply()};
  box.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.only){only=b.dataset.only;box.querySelectorAll('[data-only]').forEach(x=>x.setAttribute('aria-pressed',x===b));apply()}
    if('buy' in b.dataset)navigator.clipboard.writeText(text()).then(()=>toast('কপি হয়েছে'),()=>toast('কপি করা গেল না'));
  };
  apply();
}
new MutationObserver(mount).observe(view,{childList:true});
})();
/* Notifications (from real data), sidebar hide, app update notice. */
(function(){
const top=document.querySelector('.topbar .row');if(!top)return;
const bn=v=>Number(v).toLocaleString('bn-BD'),KEY='proRead';let items=[];
const readSet=()=>{try{return new Set(JSON.parse(localStorage.getItem(KEY))||[])}catch{return new Set()}};
const save=s=>{try{localStorage.setItem(KEY,JSON.stringify([...s].slice(-100)))}catch{}};
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka'}).format(new Date());
const make=(cls,label,text)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.title=label;b.setAttribute('aria-label',label);return b};
const bell=make('iconbtn','নোটিফিকেশন','🔔'),side=make('iconbtn pro-side','সাইডবার লুকাও/দেখাও','☰');
top.prepend(side,bell);
const badge=()=>{const n=items.filter(i=>!readSet().has(i.id)).length;bell.textContent=n?'🔔 '+bn(n):'🔔'};
async function load(){
  const [st,cu,cl]=await Promise.allSettled([api('/api/stock'),api('/api/customers'),api('/api/closings')]),d=day();items=[];
  if(st.status==='fulfilled'){const low=st.value.filter(s=>s.low);if(low.length)items.push({id:`stock-${d}-${low.length}`,tab:'stock',text:bn(low.length)+'টা পণ্যের স্টক কম'})}
  if(cu.status==='fulfilled'){const old=cu.value.filter(c=>!c.isWithdrawalKhata&&c.dueAmount>0&&c.ageDays>30);if(old.length)items.push({id:`due-${d}-${old.length}`,tab:'due',text:bn(old.length)+' জন গ্রাহকের বাকি ৩০ দিনের বেশি পুরনো'})}
  const hour=+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',hour:'2-digit',hourCycle:'h23'}).format(new Date());
  if(cl.status==='fulfilled'&&hour>=18&&!cl.value.some(c=>c.date===d))items.push({id:'close-'+d,tab:'cash',text:'আজকের ক্যাশ ক্লোজিং এখনো হয়নি'});
  badge();
}
bell.onclick=async()=>{
  await load();const read=readSet();
  openModal('<h2>নোটিফিকেশন</h2>'+(items.map((i,n)=>`<button type="button" data-note="${n}" class="mb-2 block w-full cursor-pointer rounded-2xl border border-solid border-line bg-soft p-3 text-left text-ink ${read.has(i.id)?'opacity-60':'font-semibold'}">${i.text}</button>`).join('')||'<p>এখন কোনো নোটিফিকেশন নেই।</p>')+'<div class="sheet-actions">'+(items.length?'<button type="button" class="btn" data-readall>সব পড়া হয়েছে</button>':'')+'<button type="button" class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>');
};
document.addEventListener('click',e=>{
  const n=e.target.closest('[data-note]'),all=e.target.closest('[data-readall]');if(!n&&!all)return;
  const read=readSet();(n?[items[n.dataset.note]]:items).forEach(i=>read.add(i.id));save(read);badge();closeModal();
  if(n)go(items[n.dataset.note].tab);
});
const wait=setInterval(()=>{if(document.getElementById('appLayout').style.display!=='none'&&typeof currentUser!=='undefined'&&currentUser){clearInterval(wait);load()}},1500);
try{document.body.classList.toggle('pro-side-hidden',localStorage.getItem('proSide')==='1')}catch{}
side.onclick=()=>{const off=document.body.classList.toggle('pro-side-hidden');try{localStorage.setItem('proSide',off?'1':'0')}catch{}};
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{
  const b=make('pro-fab pro-update','নতুন আপডেট','নতুন আপডেট এসেছে, রিলোড করো');b.onclick=()=>location.reload();document.body.appendChild(b);
},{once:true});
})();
/* Income/expense lists: category breakdown, sort, paging and CSV of the filtered result. Read-only. */
(function(){
const view=document.getElementById('view'),PAGE=20;let list=[];
const money=v=>'৳'+Number(v||0).toLocaleString('bn-BD');
const baseApi=window.api;
window.api=async function(url,...a){const r=await baseApi(url,...a);if(String(url).startsWith('/api/entries?type=')&&Array.isArray(r))list=r;return r};
const paid=e=>e.paidAmount??e.amount;
function csv(){
  const q=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
  const rows=[['তারিখ','ক্যাটাগরি','টাকা','জমা','মাধ্যম','বিবরণ'],...list.map(e=>[e.date,e.category,e.amount,paid(e),e.paymentMethod,e.note])];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));
  a.download='filtered-list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function mount(){
  const wrap=document.querySelector('#listBox .txnlist');if(!wrap||wrap.dataset.pro||wrap.children.length!==list.length)return;wrap.dataset.pro=1;
  const cards=[...wrap.children].map((el,i)=>({el,e:list[i],i}));let shown=PAGE;
  const cats={};list.filter(e=>!e.isCustomerPayment&&!e.isOwnerWithdrawal&&!e.isOwnerRepayment).forEach(e=>cats[e.category]=(cats[e.category]||0)+e.amount);
  const top=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5),max=top[0]?.[1]||1;
  const bar=document.createElement('div');bar.className='mb-3';
  bar.innerHTML=(top.length?'<details class="more"><summary>খাত অনুযায়ী</summary>'+top.map(([k,v])=>`<div class="mb-2"><div class="flex justify-between gap-2"><span class="min-w-0 break-words">${esc(k)}</span><b>${money(v)}</b></div><div class="h-2 overflow-hidden rounded-full bg-soft"><div class="h-2 rounded-full bg-brand" style="width:${Math.max(0,Math.round(v/max*100))}%"></div></div></div>`).join('')+'</details>':'')
   +'<div class="mt-2 flex flex-wrap items-center gap-2"><select aria-label="সাজাও" style="width:auto"><option value="">ডিফল্ট ক্রম</option><option value="high">বেশি টাকা আগে</option><option value="low">কম টাকা আগে</option></select><button type="button" class="btn gray">এই তালিকার CSV</button></div>';
  wrap.before(bar);
  const more=document.createElement('button');more.type='button';more.className='btn gray mt-3 w-full';wrap.after(more);
  const page=()=>{[...wrap.children].forEach((el,i)=>el.hidden=i>=shown);const left=cards.length-shown;more.hidden=left<=0;more.textContent='আরও দেখাও ('+left.toLocaleString('bn-BD')+'টা বাকি)'};
  more.onclick=()=>{shown+=PAGE;page()};
  bar.querySelector('button').onclick=csv;
  bar.querySelector('select').onchange=ev=>{const v=ev.target.value;
    wrap.append(...[...cards].sort((a,b)=>v==='high'?b.e.amount-a.e.amount:v==='low'?a.e.amount-b.e.amount:a.i-b.i).map(c=>c.el));shown=PAGE;page()};
  page();
}
new MutationObserver(mount).observe(view,{childList:true,subtree:true});
})();
/* Business insights (only from recorded data) and light/dark/system theme. */
(function(){
const view=document.getElementById('view');let data=null;
const money=v=>'৳'+Math.round(v).toLocaleString('bn-BD');
const baseApi=window.api;
window.api=async function(url,...a){const r=await baseApi(url,...a);if(String(url).startsWith('/api/dashboard')){data=r;setTimeout(mount)}return r};
function insights(){
  const out=[],days=data.last30||[],sum=(a,k)=>a.reduce((s,r)=>s+r[k],0);
  if(days.length>=14){const now=days.slice(-7),old=days.slice(-14,-7);
    [['income','বিক্রি',true],['expense','খরচ',false]].forEach(([k,l,upGood])=>{const a=sum(now,k),b=sum(old,k);if(!b)return;const p=Math.round((a-b)/b*100);
      if(p)out.push({good:(p>0)===upGood,text:`গত ৭ দিনে ${l} ${money(a)}, আগের ৭ দিনের চেয়ে ${Math.abs(p).toLocaleString('bn-BD')}% ${p>0?'বেশি':'কম'}।`})})}
  const best=o=>Object.entries(o||{}).sort((a,b)=>b[1]-a[1]).find(x=>x[1]>0);
  const inc=best(data.catIncome),exp=best(data.catExpense);
  if(inc)out.push({good:true,text:`এই মাসে সবচেয়ে বেশি আয়: ${inc[0]} (${money(inc[1])})।`});
  if(exp)out.push({text:`এই মাসে সবচেয়ে বেশি খরচ: ${exp[0]} (${money(exp[1])})।`});
  const spent=days.slice(0,-1).filter(r=>r.expense>0),today=days[days.length-1];
  if(spent.length>=5&&today){const avg=sum(spent,'expense')/spent.length;if(today.expense>avg*2)out.push({good:false,text:`আজকের খরচ ${money(today.expense)}, খরচের দিনের গড় ${money(avg)}-এর দ্বিগুণেরও বেশি।`})}
  return out;
}
function mount(){
  if(!data||currentTab!=='dash'||!view.querySelector('.dash-total')||document.getElementById('proInsight'))return;
  const list=insights();if(!list.length)return;
  const s=document.createElement('section');s.id='proInsight';
  s.innerHTML='<h2>ব্যবসার খবর</h2><div class="grid gap-2 md:grid-cols-2">'+list.map(i=>`<div class="rounded-2xl bg-soft p-3"><span class="${i.good===true?'green':i.good===false?'red':'text-muted'}" aria-hidden="true">${i.good===true?'▲':i.good===false?'!':'•'}</span> ${esc(i.text)}</div>`).join('')+'</div>';
  view.appendChild(s);
}
new MutationObserver(mount).observe(view,{childList:true});
/* theme */
const dark=matchMedia('(prefers-color-scheme: dark)'),get=()=>{try{return localStorage.getItem('proTheme')==='system'?'system':localStorage.getItem('dark')==='1'?'dark':localStorage.getItem('dark')==='0'?'light':'system'}catch{return'light'}};
function apply(mode){
  const on=mode==='system'?dark.matches:mode==='dark';
  try{localStorage.setItem('proTheme',mode==='system'?'system':'');localStorage.setItem('dark',on?'1':'0')}catch{}
  document.body.classList.toggle('dark',on);
  if(document.getElementById('appLayout').style.display!=='none')render();
}
document.body.classList.toggle('dark',get()==='dark'||(get()==='system'&&dark.matches));
dark.addEventListener('change',()=>{if(get()==='system')apply('system')});
const oldToggle=window.toggleDark;
window.toggleDark=()=>{try{localStorage.setItem('proTheme','')}catch{}oldToggle()};
const top=document.querySelector('.topbar .row');if(!top)return;
const b=document.createElement('button');b.type='button';b.className='iconbtn';b.textContent='◐';b.title='থিম';b.setAttribute('aria-label','থিম');top.prepend(b);
b.onclick=()=>{openModal('<h2>থিম</h2><div class="sheet-actions">'+[['light','লাইট'],['dark','ডার্ক'],['system','ফোনের মতো']].map(([k,l])=>`<button type="button" class="btn ${get()===k?'':'gray'}" data-theme-mode="${k}">${l}</button>`).join('')+'</div>')};
document.addEventListener('click',e=>{const t=e.target.closest('[data-theme-mode]');if(t){closeModal();apply(t.dataset.themeMode)}});
})();
/* Dashboard quick row */
(function(){
const view=document.getElementById('view');
const entry=type=>{go('add');let n=0;const t=setInterval(()=>{const s=document.getElementById('fType');if(s){s.value=type;s.dispatchEvent(new Event('change',{bubbles:true}))}if(s||++n>40)clearInterval(t)},100)};
const ACTIONS=[['৳','জমা',()=>entry('income')],['−','খরচ',()=>entry('expense')],['☷','টাকা গোনা',()=>document.querySelector('.pro-counter-open').click()],['✓','ক্লোজিং',()=>go('cash')]];
new MutationObserver(()=>{
  const hero=view.querySelector('.dash-hero');if(!hero||view.querySelector('.pro-quick'))return;
  const row=document.createElement('div');row.className='pro-quick';
  ACTIONS.forEach(([icon,label,run])=>{const b=document.createElement('button');b.type='button';b.innerHTML=`<b aria-hidden="true">${icon}</b>${label}`;b.onclick=run;row.appendChild(b)});
  hero.after(row);
}).observe(view,{childList:true,subtree:true});
})();

/* Customer khata page: credit limit, promise date, note, ageing and quick actions. */
(function(){
const view=document.getElementById('view'),money=v=>'৳'+Number(v||0).toLocaleString('bn-BD');let data=null;
const baseApi=window.api;
window.api=async function(url,...a){const r=await baseApi(url,...a);if(/^\/api\/customers\/[^/]+\/ledger$/.test(url))data=r;return r};
function edit(c){
  const admin=isAdminUser();
  openModal(`<h2>লিমিট ও তারিখ</h2><form id="proCredit">${admin?`<label>বাকির লিমিট (৳, ০ মানে সীমা নেই)</label><input name="creditLimit" type="number" min="0" step="any" value="${Number(c.creditLimit||0)}">`:''}<label>টাকা দেওয়ার তারিখ</label><input name="promiseDate" type="date" value="${esc(c.promiseDate||'')}"><label>নোট</label><textarea name="khataNote" rows="3" maxlength="500">${esc(c.khataNote||'')}</textarea><div class="sheet-actions"><button class="btn">সেভ করো</button><button type="button" class="btn gray" onclick="closeModal()">বন্ধ করো</button></div></form>`);
  document.getElementById('proCredit').onsubmit=async e=>{e.preventDefault();
    try{await api(`/api/customers/${c.id}/credit`,{method:'PUT',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});closeModal();toast('সেভ হয়েছে');openCustomerPage(c.id)}catch(err){toast(err.message)}};
}
function mount(){
  const head=view.querySelector('.custhead');if(!head||!data||view.querySelector('#proKhata'))return;
  const c=data.customer;if(c.isWithdrawalKhata)return;
  const limit=Number(c.creditLimit||0),due=Number(c.dueAmount||0),pct=limit?Math.min(100,Math.round(due/limit*100)):0;
  const ages=Object.entries(data.aging||{}).filter(x=>x[1]>0);
  const box=document.createElement('div');box.id='proKhata';
  box.innerHTML=`<div class="dash-hero"><div>মোট বাকি${limit&&pct>=80?' · ⚠ লিমিটের কাছে':''}</div><b class="block">${money(due)}</b>
  ${limit?`<div>লিমিট ${money(limit)} · ${due>limit?'পার হয়েছে '+money(due-limit):'আরো দেওয়া যাবে '+money(limit-due)}</div><div class="mt-2 h-2 overflow-hidden rounded-full" style="background:#ffffff33"><div class="h-2" style="width:${pct}%;background:#ffb547"></div></div>`:''}
  ${c.promiseDate?`<div class="mt-2">দেওয়ার কথা: ${esc(c.promiseDate)}</div>`:''}</div>
  <div class="pro-quick">${[['pay','↓','জমা নিন'],['add','↑','বাকি দিন'],['remind','✉','তাগাদা'],['print','⎙','স্টেটমেন্ট']].map(([k,i,l])=>`<button type="button" data-k="${k}"><b aria-hidden="true">${i}</b>${l}</button>`).join('')}</div>
  <button type="button" class="btn gray w-full" data-k="edit">লিমিট, তারিখ ও নোট</button>
  ${c.khataNote?`<p class="rounded-2xl bg-soft p-3">${esc(c.khataNote)}</p>`:''}
  ${ages.length?'<h3 class="mb-2 mt-3 text-sm text-muted">বাকির বয়স</h3>'+ages.map(([k,v])=>`<div class="mb-2"><div class="flex justify-between"><span>${k}</span><b>${money(v)}</b></div><div class="h-2 rounded-full bg-soft"><div class="h-2 rounded-full bg-brand" style="width:${Math.min(100,Math.round(v/(due||1)*100))}%"></div></div></div>`).join(''):''}`;
  head.after(box);
  view.querySelectorAll('.khata-meta,.dueactions').forEach(el=>el.hidden=true);
  box.onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;
    if(k==='pay')due>0?payDue(c.id):toast('বাকি নেই');
    if(k==='add')addDue(c.id);
    if(k==='print')printStatement(c.id);
    if(k==='edit')edit(c);
    if(k==='remind'){const text=`আসসালামু আলাইকুম ${c.name}, আপনার বাকি ${money(due)}।${c.promiseDate?' দেওয়ার তারিখ '+c.promiseDate+'।':''} ধন্যবাদ।`;
      navigator.clipboard.writeText(text).then(()=>toast('তাগাদা মেসেজ কপি হয়েছে'),()=>toast('কপি করা গেল না'))}
  };
}
new MutationObserver(mount).observe(view,{childList:true,subtree:true});
})();

/* New entry: multi-item calculator with discount, and a receipt offer after saving. */
(function(){
const view=document.getElementById('view'),money=v=>'৳'+Number(v||0).toLocaleString('bn-BD'),r2=n=>Math.round(n*100)/100;
function mount(){
  const amt=document.getElementById('fAmt'),form=document.getElementById('entryForm'),type=document.getElementById('fType');
  if(!amt||!form||!type)return;
  let box=document.getElementById('proCart');
  if(box){box.hidden=type.value!=='income';return}
  box=document.createElement('details');box.id='proCart';box.className='more mb-3';box.hidden=type.value!=='income';
  box.innerHTML=`<summary>অনেক পণ্য ও ছাড়</summary><div data-rows></div><button type="button" class="btn gray" data-add>+ পণ্য যোগ</button><label>ছাড় (৳)</label><input data-off type="number" min="0" step="any"><p>সর্বমোট <b data-total>৳০</b></p><button type="button" class="btn w-full" data-use>হিসাবে বসাও</button>`;
  form.before(box);
  const rows=box.querySelector('[data-rows]');
  const add=()=>rows.insertAdjacentHTML('beforeend','<div class="pro-item"><input placeholder="পণ্য/সেবা" aria-label="পণ্য"><input type="number" min="0" step="any" placeholder="কয়টা" aria-label="পরিমাণ"><input type="number" min="0" step="any" placeholder="দর" aria-label="দর"><button type="button" class="btn gray" data-del aria-label="বাদ দাও">×</button></div>');
  const calc=()=>{const items=[...rows.children].map(d=>{const [n,q,r]=d.querySelectorAll('input');return{n:n.value.trim(),q:+q.value||0,r:+r.value||0}}).filter(i=>i.q>0&&i.r>0);
    const sub=r2(items.reduce((s,i)=>s+i.q*i.r,0)),off=Math.min(sub,Math.max(0,+box.querySelector('[data-off]').value||0)),total=r2(sub-off);
    box.querySelector('[data-total]').textContent=money(total);return{items,off,total}};
  box.oninput=calc;
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if('add' in b.dataset)add();
    if('del' in b.dataset){b.parentNode.remove();calc()}
    if('use' in b.dataset){const c=calc();if(!c.total)return toast('পরিমাণ আর দর দাও');
      ['fQty','fRate'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});
      amt.value=c.total;amt.dispatchEvent(new Event('input',{bubbles:true}));
      const note=document.getElementById('fNote');
      note.value=c.items.map(i=>`${i.n||'পণ্য'} ${i.q}×${i.r}`).join(', ')+(c.off?`, ছাড় ${c.off}`:'');
      box.open=false;toast('হিসাবে বসানো হয়েছে')}
  };
  add();
}
new MutationObserver(mount).observe(view,{childList:true,subtree:true});
view.addEventListener('change',mount);view.addEventListener('click',()=>setTimeout(mount));
const baseApi=window.api;
window.api=async function(url,opts,...a){
  const r=await baseApi(url,opts,...a);
  if(url==='/api/entries'&&opts?.method==='POST'&&r?.type==='income'&&currentTab==='add')setTimeout(()=>{
    openModal(`<h2>সেভ হয়েছে</h2><p>${money(r.amount)}${r.dueAmount?' · বাকি '+money(r.dueAmount):''}</p><div class="sheet-actions"><button type="button" class="btn" id="proReceipt">রসিদ প্রিন্ট</button><button type="button" class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
    document.getElementById('proReceipt').onclick=()=>printReceipt(r)},400);
  return r;
};
})();
