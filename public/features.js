/* v73 screenshot features: staff control, analytics, aday planner, kisti, mohajon, receipt QR.
   All data from /api/features/* — no mock numbers. */
(function(){
const money=v=>'৳'+Number(v||0).toLocaleString('bn-BD',{maximumFractionDigits:2});
const num=v=>Number(v||0).toLocaleString('bn-BD');
const hero=(label,val,sub)=>`<div class="dash-hero"><div>${label}</div><b class="block">${val}</b><div>${sub||''}</div></div>`;
const row=(avatar,title,sub,right)=>`<div class="txncard feature-row" style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:56px;height:56px;display:grid;place-items:center;font-size:22px;font-weight:700;flex:0 0 56px">${esc(String(avatar||'•').slice(0,1))}</span><span style="flex:1;min-width:0"><b>${esc(title)}</b><br><small>${esc(sub||'')}</small></span><b>${right||''}</b></div>`;
async function staffPage(){
 const d=await api('/api/features/permissions');
 openModal(`<h2>স্টাফ কন্ট্রোল</h2>${hero('আজ স্টাফের জমা',money(d.todayCollected),num(d.active)+' জন সক্রিয়')}
 ${d.staff.map(s=>row(s.name,s.name,`${num(s.todayCount)}টা হিসাব${s.lastAt?' · শেষ '+new Date(s.lastAt).toLocaleTimeString('bn-BD',{hour:'numeric',minute:'2-digit'}):''}`,`<span style="color:var(--success)">${money(s.todayCollected)}</span>`)).join('')||'<p class="empty">স্টাফ user নাই, অ্যাডমিন প্যানেল থেকে যোগ করো</p>'}
 ${d.staff.map(s=>`<section><h3>${esc(s.name)}ের অনুমতি</h3>${[['addEntry','হিসাব যোগ'],['giveDue','বাকি দেওয়া'],['deleteEntry','হিসাব মোছা'],['viewProfit','লাভ দেখা']].map(([k,l])=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0"><span>${l}</span><button type="button" class="toggle-switch ${s.permissions[k]?'is-on':'is-off'}" aria-pressed="${!!s.permissions[k]}" aria-label="${l} ${s.permissions[k]?'চালু, বন্ধ করতে চাপ দাও':'বন্ধ, চালু করতে চাপ দাও'}" data-on="${s.permissions[k]?'1':'0'}" data-perm="${esc(s.username)}|${k}"><span class="toggle-track" aria-hidden="true"><span class="toggle-knob"></span></span><span>${s.permissions[k]?'চালু':'বন্ধ'}</span></button></div>`).join('')}
 <label>${money(s.permissions.approvalAbove)}+ হলে অনুমোদন (০ মানে সীমা নেই)</label>
 <div style="display:flex;gap:8px"><input type="text" inputmode="decimal" min="0" value="${Number(s.permissions.approvalAbove||0)}" id="appr-${esc(s.username)}"><button type="button" class="btn small" data-appr="${esc(s.username)}">সেভ</button></div></section>`).join('')}
 <div class="sheet-actions"><button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
 document.querySelectorAll('[data-perm]').forEach(b=>b.onclick=async()=>{const[u,k]=b.dataset.perm.split('|');
  await api('/api/features/permissions/'+encodeURIComponent(u),{method:'PUT',body:JSON.stringify({[k]:b.dataset.on!=='1'})});staffPage();});
 document.querySelectorAll('[data-appr]').forEach(b=>b.onclick=async()=>{const u=b.dataset.appr;
  await api('/api/features/permissions/'+encodeURIComponent(u),{method:'PUT',body:JSON.stringify({approvalAbove:bnNum(document.getElementById('appr-'+u).value)||0})});toast('অনুমোদনের সীমা সেভ হয়েছে');});
}
async function analyticsPage(){
 const d=await api('/api/features/analytics'),max=Math.max(1,...d.hours.map(h=>h.sales));
 openModal(`<h2>ব্যবসার বিশ্লেষণ</h2>${hero('মাস শেষে সম্ভাব্য বিক্রি (অনুমান)',money(d.forecast),'এ পর্যন্ত দৈনিক গড় '+money(d.dailyAvg)+' থেকে হিসাব')}
 <section><h3>কোন সময়ে বেশি বিক্রি</h3><div style="display:flex;gap:8px;align-items:flex-end;height:150px">${d.hours.map(h=>`<div style="flex:1;text-align:center"><div title="${money(h.sales)}" style="height:${Math.max(8,h.sales/max*110)}px;border-radius:14px;background:${h.sales===max&&h.sales>0?'#5a4bff':'var(--primary-soft)'}"></div><small>${h.label}</small></div>`).join('')}</div></section>
 <section><h3>সেবা অনুযায়ী ${d.viewProfit?'লাভের হার':'বিক্রি'}</h3>${d.services.map(s=>{const pct=s.marginPct!=null?s.marginPct:Math.round(s.sales/Math.max(1,d.monthSales)*100);
  return `<div style="margin:12px 0"><div style="display:flex;justify-content:space-between"><span>${esc(s.service)}</span><b>${num(pct)}%</b></div><div class="pbar"><i style="width:${Math.min(100,pct)}%"></i></div><small>${money(s.sales)} · ${num(s.qty)}টা</small></div>`}).join('')||'<p class="empty">এই মাসে বিক্রি নাই</p>'}</section>
 ${d.lowStock.length?`<section>📦 স্টক কম: ${d.lowStock.map(s=>esc(s.name)+' '+num(s.quantity)+' '+esc(s.unit)).join(', ')}</section>`:''}
 <div class="sheet-actions"><button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
}
async function adayPage(bucket){
 const d=await api('/api/features/aday');bucket=bucket||'today';
 const rows=bucket==='today'?d.today:bucket==='missed'?d.missed:d.upcoming;
 openModal(`<h2>আদায় প্ল্যানার</h2>${hero('এই সপ্তাহে আসার কথা',money(d.weekTotal),num(d.weekCount)+' জন গ্রাহক · আদায় হয়েছে '+money(d.collectedWeek))}
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0">${[['today','আজ '+num(d.today.length)],['upcoming','আগামীকাল / আসছে'],['missed','মিস হয়েছে '+num(d.missed.length)]].map(([k,l])=>`<button type="button" class="chip ${bucket===k?'active':''}" data-bucket="${k}">${l}</button>`).join('')}</div>
 ${rows.map(r=>row(r.name,r.name,(r.promiseDate?'দেওয়ার কথা '+r.promiseDate:'তারিখ ঠিক নাই')+(r.ageDays!=null?' · '+num(r.ageDays)+' দিনের বাকি':''),`<span style="color:${r.bucket==='missed'?'var(--danger)':'inherit'}">${money(r.dueAmount)}</span>`)+`<div style="display:flex;gap:8px;margin:-4px 0 12px"><button type="button" class="btn small" data-kisti="${esc(r.id)}|${esc(r.name)}">কিস্তি প্ল্যান</button><button type="button" class="btn small gray" data-tagada="${esc(r.name)}|${r.dueAmount}|${esc(r.promiseDate)}">তাগাদা মেসেজ</button></div>`).join('')||'<p class="empty">এই তালিকায় কেউ নাই</p>'}
 <div class="sheet-actions"><button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
 document.querySelectorAll('[data-bucket]').forEach(b=>b.onclick=()=>adayPage(b.dataset.bucket));
 document.querySelectorAll('[data-kisti]').forEach(b=>b.onclick=()=>{const[id,name]=b.dataset.kisti.split('|');kistiPage(id,name);});
 document.querySelectorAll('[data-tagada]').forEach(b=>b.onclick=()=>{const[name,amt,date]=b.dataset.tagada.split('|');
  const text=`আসসালামু আলাইকুম, আপনার বাকি ${money(amt)}।${date?' আজ/তারিখে দেওয়ার কথা ছিল ('+date+')।':''} ধন্যবাদ।`;
  navigator.clipboard.writeText(text).then(()=>toast('তাগাদা মেসেজ কপি হয়েছে, SMS/WhatsApp এ পাঠাও'));});
}
async function kistiPage(customerId,name){
 const plans=await api('/api/features/installments?customerId='+encodeURIComponent(customerId));
 const plan=plans[0];
 if(!plan){openModal(`<h2>কিস্তি প্ল্যান</h2><p>${esc(name)}ের বাকি কিস্তিতে ভাগ করো</p>
  <label>কয় কিস্তি</label><input id="kCount" type="text" inputmode="decimal" min="2" max="24" value="4">
  <label>প্রথম কিস্তির তারিখ</label><input id="kFirst" type="date">
  <div class="sheet-actions"><button class="btn" id="kMake">প্ল্যান বানাও</button><button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
  document.getElementById('kMake').onclick=async()=>{await api('/api/features/installments',{method:'POST',
   body:JSON.stringify({customerId,count:bnNum(document.getElementById('kCount').value),firstDate:document.getElementById('kFirst').value})});
   toast('কিস্তি প্ল্যান হয়েছে');kistiPage(customerId,name);};return;}
 const left=plan.items.filter(i=>!i.paid),paidCount=plan.items.length-left.length;
 openModal(`<h2>কিস্তি প্ল্যান</h2><p class="muted">${esc(plan.customerName)} · মোট ${money(plan.total)}</p>
 ${hero('বাকি আছে',money(left.reduce((s,i)=>s+i.amount,0)),num(plan.items.length)+' কিস্তির '+num(paidCount)+'টা পরিশোধ')}
 ${plan.items.map((i,idx)=>row(i.paid?'✓':String(idx+1),i.date,i.paid?'রসিদ '+(i.receipt||''):idx===paidCount?'পরের কিস্তি':'আসছে',money(i.amount))).join('')}
 ${left.length?'<button class="btn" style="width:100%" id="kPay">কিস্তি জমা নিন</button>':'<p class="empty">সব কিস্তি পরিশোধ 🎉</p>'}
 <div class="sheet-actions">${isAdminUser()?'<button class="btn red" id="kDel">প্ল্যান মুছো</button>':''}<button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
 const kdel=document.getElementById('kDel');if(kdel)kdel.onclick=async()=>{
  if(!await uiDeleteConfirm('কিস্তি প্ল্যানটা মুছবা? জমা হওয়া টাকা বাকির খাতায় থাকবে।'))return;
  await api('/api/features/installments/'+plan.id,{method:'DELETE'});toast('কিস্তি প্ল্যান মুছে গেছে');closeModal();render();};
 const pay=document.getElementById('kPay');if(pay)pay.onclick=async()=>{
  const r=await api('/api/features/installments/'+plan.id+'/pay',{method:'POST',body:JSON.stringify({})});
  toast('কিস্তি জমা হয়েছে · রসিদ '+r.receipt);kistiPage(customerId,name);};
}
async function mohajonPage(){
 const d=await api('/api/features/suppliers'),open=d.suppliers.filter(s=>!s.paid);
 openModal(`<h2>মহাজন / দেনা</h2>${hero('আমাকে দিতে হবে',money(d.totalPayable),'পাওনা '+money(d.pawna)+' · নিট '+money(d.net))}
 ${open.map(s=>row(s.name,s.name,(s.dueDate?'দিতে হবে '+s.dueDate:'তারিখ নাই')+(s.recurringDay?' · প্রতি মাসের '+num(s.recurringDay)+' তারিখ':'')+(s.note?' · '+s.note:''),`<span style="color:var(--danger)">${money(s.amount)}</span>`)+`<div style="display:flex;gap:8px;margin:-4px 0 12px"><button type="button" class="btn small" data-suppay="${esc(s.id)}">পরিশোধ</button>${isAdminUser()?`<button type="button" class="btn small gray" data-supdel="${esc(s.id)}">মুছো</button>`:''}</div>`).join('')||'<p class="empty">মহাজনের দেনা নাই</p>'}
 <section><h3>+ কেনা / দেনা যোগ</h3><label>মহাজনের নাম</label><input id="supName" placeholder="যেমন: পেপার হাউস">
 <label>টাকার পরিমাণ</label><input id="supAmt" type="text" inputmode="decimal" min="0" step="any">
 <label>দেওয়ার তারিখ</label><input id="supDate" type="date">
 <label>প্রতি মাসে নিয়মিত হলে তারিখ (১-৩১, না হলে খালি)</label><input id="supRec" type="text" inputmode="decimal" min="0" max="31">
 <button class="btn" style="width:100%;margin-top:12px" id="supAdd">যোগ করো</button></section>
 <div class="sheet-actions"><button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
 document.querySelectorAll('[data-suppay]').forEach(b=>b.onclick=async()=>{
  const r=await api('/api/features/suppliers/'+b.dataset.suppay+'/pay',{method:'POST',body:JSON.stringify({})});
  toast('পরিশোধ হয়েছে · রসিদ '+r.receipt);mohajonPage();});
 document.querySelectorAll('[data-supdel]').forEach(b=>b.onclick=async()=>{
  if(!await uiDeleteConfirm('মহাজনের এই দেনা মুছবা?'))return;
  await api('/api/features/suppliers/'+b.dataset.supdel,{method:'DELETE'});toast('মুছে গেছে');mohajonPage();});
 document.getElementById('supAdd').onclick=async()=>{
  await api('/api/features/suppliers',{method:'POST',body:JSON.stringify({name:document.getElementById('supName').value,
   amount:bnNum(document.getElementById('supAmt').value),dueDate:document.getElementById('supDate').value,
   recurringDay:bnNum(document.getElementById('supRec').value)||0})});toast('মহাজন দেনা যোগ হয়েছে');mohajonPage();};
}
async function receiptPage(entry){
 const r=await api('/api/features/receipt/'+encodeURIComponent(entry.id||entry));
 let qrHtml='';try{if(!window.qrcode)await loadVendor('/vendor/qrcode.min.js');const qr=qrcode(0,'M');qr.addData(r.qrText);qr.make();
  qrHtml=qr.createSvgTag({cellSize:5,margin:8,scalable:true});}catch(e){}
 openModal(`<h2>রসিদ <span class="badge paid">সেভ হয়েছে</span></h2>
 <div class="receipt" id="receiptCard" style="text-align:center">
  <h2 style="font-size:30px;margin:4px">${esc(r.shopName)}</h2>
  <p class="muted">রসিদ #${esc(r.receiptNo)} · ${esc(r.date)}${r.customerName?' · '+esc(r.customerName):''}</p>
  <hr style="border:0;border-top:2px dashed var(--border)">
  <div style="text-align:left;line-height:2">
   <div style="display:flex;justify-content:space-between"><span>${esc(r.category)}${r.quantity>1?' '+num(r.quantity)+(r.rate?' × '+money(r.rate):''):''}</span><b>${money(r.gross)}</b></div>
   ${r.discount?`<div style="display:flex;justify-content:space-between"><span>ছাড়</span><b>−${money(r.discount)}</b></div>`:''}
   <div style="display:flex;justify-content:space-between"><span>সর্বমোট</span><b>${money(r.total)}</b></div>
   <div style="display:flex;justify-content:space-between"><span>জমা (${esc(r.method)})</span><b>${money(r.paid)}</b></div>
   <div style="display:flex;justify-content:space-between"><span>এই বাকি</span><b>${money(r.due)}</b></div>
   ${r.dueAfter!=null?`<div style="display:flex;justify-content:space-between"><span>মোট বাকি</span><b>${money(r.dueAfter)}</b></div>`:''}
  </div>
  <div style="width:190px;margin:16px auto;background:#fff;border-radius:16px;padding:6px">${qrHtml}</div>
  <p class="muted">QR স্ক্যানে রসিদের তথ্য · ধন্যবাদ</p></div>
 ${r.isBakiCustomer?msgSendRow(r.customerPhone,receiptMsg(r),'',{whatsapp:r.customerWhatsapp,messenger:r.customerMessenger,statementId:r.customerId}):''}
 <div class="pro-quick">
  <button type="button" id="rcPrint"><b>⎙</b>প্রিন্ট</button>
  <button type="button" id="rcShare"><b>↗</b>শেয়ার</button>
  <button type="button" id="rcPdf"><b>↓</b>PDF</button></div>
 <div class="sheet-actions"><button class="btn gray" onclick="closeModal()">বন্ধ করো</button></div>`);
 const text=receiptMsg(r);
 document.getElementById('rcPrint').onclick=()=>printReceiptDocument(r,qrHtml);
 document.getElementById('rcPdf').onclick=()=>printReceiptDocument(r,qrHtml);
 document.getElementById('rcShare').onclick=async()=>{if(navigator.share)await navigator.share({title:'রসিদ',text});
  else{navigator.clipboard.writeText(text);toast('রসিদের তথ্য কপি হয়েছে');}};
}
window.printReceipt=receiptPage;
/* Menu entries inside আরো (more) sheet */
new MutationObserver(()=>{
 const menu=document.querySelector('.moremenu');if(!menu||menu.dataset.features)return;menu.dataset.features='1';
 const add=(label,fn,adminOnly)=>{if(adminOnly&&!isAdminUser())return;
  const b=document.createElement('button');b.innerHTML='<span>✦</span>'+label;
  b.onclick=()=>{closeModal();fn().catch(e=>toast(e.message));};menu.appendChild(b);};
 add('স্টাফ কন্ট্রোল',staffPage,true);
 add('ব্যবসার বিশ্লেষণ',analyticsPage);
 add('আদায় প্ল্যানার',()=>adayPage());
 add('মহাজন / দেনা',mohajonPage);
}).observe(document.body,{childList:true,subtree:true});
})();
