require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));
const INCOME_CATS = ['ফটোকপি','প্রিন্ট (সাদা-কালো)','প্রিন্ট (কালার)','ছবি / পাসপোর্ট সাইজ','চাকরির আবেদন','অনলাইন ফর্ম','ল্যামিনেশন','স্পাইরাল বাইন্ডিং','কম্পিউটার সার্ভিস','অন্যান্য আয়'];
const EXPENSE_CATS = ['কাগজ','কালি / টোনার','বিদ্যুৎ বিল','দোকান ভাড়া','ইন্টারনেট','যাতায়াত','অন্যান্য খরচ'];
const DEFAULT_PRICES = [
  { service:'ফটোকপি', unit:'পৃষ্ঠা', rate:2 }, { service:'প্রিন্ট (সাদা-কালো)', unit:'পৃষ্ঠা', rate:10 },
  { service:'প্রিন্ট (কালার)', unit:'পৃষ্ঠা', rate:30 }, { service:'ছবি / পাসপোর্ট সাইজ', unit:'কপি', rate:100 },
  { service:'চাকরির আবেদন', unit:'টা', rate:100 }, { service:'অনলাইন ফর্ম', unit:'টা', rate:50 },
  { service:'ল্যামিনেশন', unit:'টা', rate:50 }, { service:'স্পাইরাল বাইন্ডিং', unit:'টা', rate:80 },
  { service:'কম্পিউটার সার্ভিস', unit:'টা', rate:200 }
];
let models = {}, usingMongo = false;
const mem = { entries:[], customers:[], prices:[], closings:[], stock:[], settings:{}, history:[] };
const uid = () => crypto.randomUUID();
const todayStr = () => new Date().toISOString().slice(0,10);

async function initDb() {
  const uri = process.env.MONGODB_URI;
  if (uri && uri.startsWith('mongodb')) {
    try {
      const mongoose = require('mongoose');
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
      const S = mongoose.Schema;
      models.Entry = mongoose.model('Entry', new S({
        type:{type:String,enum:['income','expense'],required:true}, category:String,
        amount:{type:Number,required:true}, quantity:Number, rate:Number,
        note:String, customerName:String, customerId:String, paymentMethod:String,
        date:{type:String,required:true}, createdAt:{type:Date,default:Date.now}, updatedAt:Date
      }));
      models.Customer = mongoose.model('Customer', new S({
        name:{type:String,required:true}, phone:String, dueAmount:{type:Number,default:0},
        note:String, lastDueDate:String, payments:[{amount:Number,date:String,note:String}],
        createdAt:{type:Date,default:Date.now}
      }));
      models.Price = mongoose.model('Price', new S({ service:String, unit:String, rate:Number }));
      models.Closing = mongoose.model('Closing', new S({
        date:String, openingCash:Number, incomeCash:Number, expenseCash:Number,
        expectedCash:Number, closingCash:Number, difference:Number, note:String,
        createdAt:{type:Date,default:Date.now}
      }));
      models.Stock = mongoose.model('Stock', new S({
        name:String, unit:String, quantity:{type:Number,default:0}, lowLimit:{type:Number,default:0}, note:String
      }));
      models.Setting = mongoose.model('Setting', new S({ key:{type:String,unique:true}, value:S.Types.Mixed }));
      models.History = mongoose.model('History', new S({
        action:String, entity:String, entityId:String, detail:String, at:{type:Date,default:Date.now}
      }));
      usingMongo = true;
      console.log('✅ MongoDB Atlas connected');
      if ((await models.Price.countDocuments()) === 0) await models.Price.insertMany(DEFAULT_PRICES);
      return;
    } catch (e) { console.warn('⚠️ MongoDB connect failed, demo mode:', e.message); }
  }
  mem.prices = DEFAULT_PRICES.map(p => ({ ...p, id: uid() }));
  console.log('ℹ️ Demo mode (in-memory).');
}
const norm = d => { const o = d.toObject ? d.toObject() : { ...d }; o.id = String(o._id || o.id); delete o._id; delete o.__v; return o; };

// generic CRUD over mongo model or memory array
function coll(name, modelName) {
  return {
    async list(sort) {
      if (usingMongo) return (await models[modelName].find().sort(sort || { createdAt: -1 })).map(norm);
      return [...mem[name]];
    },
    async add(obj) {
      if (usingMongo) return norm(await models[modelName].create(obj));
      const n = { ...obj, id: uid(), createdAt: new Date() }; mem[name].push(n); return n;
    },
    async get(id) {
      if (usingMongo) { try { const d = await models[modelName].findById(id); return d && norm(d); } catch { return null; } }
      return mem[name].find(x => x.id === id) || null;
    },
    async update(id, obj) {
      if (usingMongo) { try { const d = await models[modelName].findByIdAndUpdate(id, obj, { new: true }); return d && norm(d); } catch { return null; } }
      const i = mem[name].findIndex(x => x.id === id); if (i < 0) return null;
      mem[name][i] = { ...mem[name][i], ...obj }; return mem[name][i];
    },
    async remove(id) {
      if (usingMongo) { try { return !!(await models[modelName].findByIdAndDelete(id)); } catch { return false; } }
      const n = mem[name].length; mem[name] = mem[name].filter(x => x.id !== id); return mem[name].length < n;
    },
    async clear() { if (usingMongo) await models[modelName].deleteMany({}); else mem[name] = []; }
  };
}
const entries = coll('entries','Entry'), customers = coll('customers','Customer'),
  prices = coll('prices','Price'), closings = coll('closings','Closing'),
  stock = coll('stock','Stock'), history = coll('history','History');

async function logHistory(action, entity, entityId, detail) {
  try { await history.add({ action, entity, entityId: String(entityId||''), detail: detail||'', at: new Date() }); } catch {}
}
async function getSetting(key, def) {
  if (usingMongo) { const d = await models.Setting.findOne({ key }); return d ? d.value : def; }
  return key in mem.settings ? mem.settings[key] : def;
}
async function setSetting(key, value) {
  if (usingMongo) await models.Setting.findOneAndUpdate({ key }, { key, value }, { upsert: true });
  else mem.settings[key] = value;
  return value;
}

// PIN: env APP_PIN or saved setting pin
let savedPin = '';
app.use('/api', async (req, res, next) => {
  const pin = process.env.APP_PIN || savedPin;
  if (!pin || req.path === '/login') return next();
  if (req.headers['x-app-pin'] === pin) return next();
  res.status(401).json({ error: 'PIN lagbe' });
});
app.post('/api/login', (req, res) => {
  const pin = process.env.APP_PIN || savedPin;
  if (!pin || req.body.pin === pin) return res.json({ ok: true });
  res.status(401).json({ error: 'ভুল PIN' });
});
app.get('/api/meta', (req, res) => res.json({
  incomeCats: INCOME_CATS, expenseCats: EXPENSE_CATS,
  storage: usingMongo ? 'MongoDB Atlas' : 'Demo (memory)',
  pinRequired: !!(process.env.APP_PIN || savedPin)
}));
app.get('/api/settings', async (req, res) => res.json({
  monthlyGoal: await getSetting('monthlyGoal', 30000),
  shopName: await getSetting('shopName', 'দোকান হিসাব'),
  pinSet: !!(process.env.APP_PIN || savedPin)
}));
app.put('/api/settings', async (req, res) => {
  if (req.body.monthlyGoal !== undefined) await setSetting('monthlyGoal', Number(req.body.monthlyGoal) || 0);
  if (req.body.shopName !== undefined) await setSetting('shopName', String(req.body.shopName));
  if (req.body.pin !== undefined) { savedPin = String(req.body.pin || ''); await setSetting('pin', savedPin); }
  res.json({ ok: true });
});

// Entries
async function listEntriesSorted() {
  const list = await entries.list({ date: -1, createdAt: -1 });
  return list.sort((a,b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));
}
app.get('/api/entries', async (req, res) => {
  let list = await listEntriesSorted();
  const { from, to, type, category, q } = req.query;
  if (from) list = list.filter(e => e.date >= from);
  if (to) list = list.filter(e => e.date <= to);
  if (type) list = list.filter(e => e.type === type);
  if (category) list = list.filter(e => e.category === category);
  if (q) { const s = q.toLowerCase(); list = list.filter(e => JSON.stringify(e).toLowerCase().includes(s)); }
  res.json(list);
});
app.post('/api/entries', async (req, res) => {
  const b = req.body;
  const qty = Number(b.quantity) || 0, rate = Number(b.rate) || 0;
  const amount = Number(b.amount) > 0 ? Number(b.amount) : qty * rate;
  if (!['income','expense'].includes(b.type) || !(amount > 0) || !b.date)
    return res.status(400).json({ error: 'type, amount, date lagbe' });
  const e = await entries.add({
    type: b.type, category: b.category || 'অন্যান্য', amount, quantity: qty || undefined,
    rate: rate || undefined, note: b.note || '', customerName: b.customerName || '',
    customerId: b.customerId || '', paymentMethod: b.paymentMethod || 'নগদ', date: b.date
  });
  await logHistory('যোগ', 'entry', e.id, `${e.category} ৳${amount}`);
  res.status(201).json(e);
});
app.put('/api/entries/:id', async (req, res) => {
  const old = await entries.get(req.params.id);
  const b = req.body;
  const u = await entries.update(req.params.id, {
    type: b.type, category: b.category, amount: Number(b.amount),
    quantity: Number(b.quantity) || undefined, rate: Number(b.rate) || undefined,
    note: b.note, customerName: b.customerName, date: b.date, updatedAt: new Date()
  });
  if (!u) return res.status(404).json({ error: 'pawa jay ni' });
  await logHistory('ঠিক', 'entry', u.id, `${old ? old.category + ' ৳' + old.amount : ''} → ${u.category} ৳${u.amount}`);
  res.json(u);
});
app.delete('/api/entries/:id', async (req, res) => {
  const old = await entries.get(req.params.id);
  const ok = await entries.remove(req.params.id);
  if (ok) await logHistory('মোছা', 'entry', req.params.id, old ? `${old.category} ৳${old.amount}` : '');
  res.json({ ok });
});
app.get('/api/history', async (req, res) => {
  const list = await history.list({ at: -1 });
  res.json(list.sort((a,b) => String(b.at).localeCompare(String(a.at))).slice(0, 200));
});

// Dashboard / analytics
function summarize(list) {
  const income = list.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0);
  const expense = list.filter(e=>e.type==='expense').reduce((s,e)=>s+e.amount,0);
  const byCat = {};
  list.forEach(e => { byCat[e.category] = (byCat[e.category]||0) + (e.type==='income' ? e.amount : -e.amount); });
  return { income, expense, profit: income - expense, count: list.length, byCat };
}
app.get('/api/dashboard', async (req, res) => {
  const list = await listEntriesSorted();
  const today = todayStr(), month = today.slice(0,7);
  const last30 = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i*864e5).toISOString().slice(0,10);
    const day = list.filter(e=>e.date===d);
    last30.push({ date: d,
      income: day.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0),
      expense: day.filter(e=>e.type==='expense').reduce((s,e)=>s+e.amount,0) });
  }
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const m = d.toISOString().slice(0,7);
    const ml = list.filter(e => e.date.startsWith(m));
    const s = summarize(ml);
    months.push({ month: m, income: s.income, expense: s.expense, profit: s.profit });
  }
  const monthList = list.filter(e => e.date.startsWith(month));
  const catIncome = {};
  monthList.filter(e=>e.type==='income').forEach(e => catIncome[e.category] = (catIncome[e.category]||0) + e.amount);
  const best = Object.entries(catIncome).sort((a,b)=>b[1]-a[1])[0] || null;
  const custs = await customers.list();
  const dueList = custs.filter(c => (c.dueAmount||0) > 0)
    .sort((a,b) => (b.dueAmount||0) - (a.dueAmount||0));
  const stockList = await stock.list();
  const goal = await getSetting('monthlyGoal', 30000);
  const monthSum = summarize(monthList);
  res.json({
    today: summarize(list.filter(e=>e.date===today)), month: monthSum, all: summarize(list),
    last30, months, catIncome,
    bestService: best ? { name: best[0], amount: best[1] } : null,
    totalDue: custs.reduce((s,c)=>s+(c.dueAmount||0),0), dueReminders: dueList.slice(0,10),
    lowStock: stockList.filter(s => (s.quantity||0) <= (s.lowLimit||0)),
    goal, goalProgress: goal > 0 ? Math.min(100, Math.round(monthSum.income / goal * 100)) : 0,
    storage: usingMongo ? 'MongoDB Atlas' : 'Demo (memory)'
  });
});
app.get('/api/report', async (req, res) => {
  let list = await listEntriesSorted();
  const { from, to } = req.query;
  if (from) list = list.filter(e=>e.date>=from);
  if (to) list = list.filter(e=>e.date<=to);
  const byDay = {};
  list.forEach(e => { byDay[e.date] = byDay[e.date] || { date: e.date, income: 0, expense: 0 }; byDay[e.date][e.type] += e.amount; });
  res.json({ summary: summarize(list), byDay: Object.values(byDay).sort((a,b)=>a.date.localeCompare(b.date)), entries: list });
});

// Export / import backup
app.get('/api/export.csv', async (req, res) => {
  let list = await listEntriesSorted();
  const { from, to } = req.query;
  if (from) list = list.filter(e=>e.date>=from);
  if (to) list = list.filter(e=>e.date<=to);
  const esc = v => `"${String(v ?? '').replace(/"/g,'""')}"`;
  const rows = [['তারিখ','ধরন','ক্যাটাগরি','পরিমাণ','রেট','মোট (৳)','গ্রাহক','নোট'],
    ...list.map(e=>[e.date, e.type==='income'?'আয়':'খরচ', e.category, e.quantity||'', e.rate||'', e.amount, e.customerName||'', e.note||''])];
  res.setHeader('Content-Type','text/csv; charset=utf-8');
  res.setHeader('Content-Disposition','attachment; filename="dokan-hishab.csv"');
  res.send('\uFEFF' + rows.map(r=>r.map(esc).join(',')).join('\n'));
});
app.get('/api/backup.json', async (req, res) => {
  const data = {
    exportedAt: new Date().toISOString(), app: 'dokan-hishab', version: 2,
    entries: await listEntriesSorted(), customers: await customers.list(),
    prices: await prices.list(), closings: await closings.list(), stock: await stock.list(),
    settings: { monthlyGoal: await getSetting('monthlyGoal', 30000), shopName: await getSetting('shopName', 'দোকান হিসাব') }
  };
  res.setHeader('Content-Disposition','attachment; filename="dokan-hishab-backup.json"');
  res.json(data);
});
app.post('/api/import', async (req, res) => {
  const d = req.body || {};
  if (!Array.isArray(d.entries)) return res.status(400).json({ error: 'ভুল backup file' });
  const replace = req.query.replace === '1';
  if (replace) { await entries.clear(); await customers.clear(); await closings.clear(); await stock.clear(); }
  let added = 0;
  for (const e of d.entries) {
    const { id, _id, createdAt, ...rest } = e;
    if (rest.type && Number(rest.amount) > 0 && rest.date) { await entries.add(rest); added++; }
  }
  for (const c of (d.customers || [])) { const { id, _id, createdAt, ...rest } = c; if (rest.name) await customers.add(rest); }
  for (const c of (d.closings || [])) { const { id, _id, createdAt, ...rest } = c; await closings.add(rest); }
  for (const s of (d.stock || [])) { const { id, _id, createdAt, ...rest } = s; if (rest.name) await stock.add(rest); }
  if (d.settings && d.settings.monthlyGoal) await setSetting('monthlyGoal', Number(d.settings.monthlyGoal));
  await logHistory('Import', 'backup', '', `${added} entries`);
  res.json({ ok: true, added });
});

// Prices
app.get('/api/prices', async (req, res) => res.json(await prices.list()));
app.post('/api/prices', async (req, res) => {
  if (!req.body.service) return res.status(400).json({ error: 'service lagbe' });
  res.status(201).json(await prices.add({ service: req.body.service, unit: req.body.unit || 'টা', rate: Number(req.body.rate) || 0 }));
});
app.put('/api/prices/:id', async (req, res) => {
  const u = await prices.update(req.params.id, { service: req.body.service, unit: req.body.unit, rate: Number(req.body.rate) || 0 });
  if (!u) return res.status(404).json({ error: 'pawa jay ni' });
  res.json(u);
});
app.delete('/api/prices/:id', async (req, res) => res.json({ ok: await prices.remove(req.params.id) }));

// Daily cash closing
app.get('/api/closings', async (req, res) => {
  const list = await closings.list({ date: -1 });
  res.json(list.sort((a,b) => String(b.date).localeCompare(String(a.date))));
});
app.post('/api/closings', async (req, res) => {
  const date = req.body.date || todayStr();
  const openingCash = Number(req.body.openingCash) || 0;
  const closingCash = Number(req.body.closingCash) || 0;
  const day = (await listEntriesSorted()).filter(e => e.date === date);
  const incomeCash = day.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0);
  const expenseCash = day.filter(e=>e.type==='expense').reduce((s,e)=>s+e.amount,0);
  const expectedCash = openingCash + incomeCash - expenseCash;
  const c = await closings.add({
    date, openingCash, incomeCash, expenseCash, expectedCash, closingCash,
    difference: closingCash - expectedCash, note: req.body.note || ''
  });
  await logHistory('Cash closing', 'closing', c.id, `${date} difference ৳${c.difference}`);
  res.status(201).json(c);
});
app.delete('/api/closings/:id', async (req, res) => res.json({ ok: await closings.remove(req.params.id) }));

// Stock
app.get('/api/stock', async (req, res) => res.json(await stock.list()));
app.post('/api/stock', async (req, res) => {
  if (!req.body.name) return res.status(400).json({ error: 'name lagbe' });
  res.status(201).json(await stock.add({
    name: req.body.name, unit: req.body.unit || 'টা',
    quantity: Number(req.body.quantity) || 0, lowLimit: Number(req.body.lowLimit) || 0, note: req.body.note || ''
  }));
});
app.put('/api/stock/:id', async (req, res) => {
  const u = await stock.update(req.params.id, {
    name: req.body.name, unit: req.body.unit,
    quantity: Number(req.body.quantity) || 0, lowLimit: Number(req.body.lowLimit) || 0, note: req.body.note
  });
  if (!u) return res.status(404).json({ error: 'pawa jay ni' });
  res.json(u);
});
app.post('/api/stock/:id/adjust', async (req, res) => {
  const s = await stock.get(req.params.id);
  if (!s) return res.status(404).json({ error: 'pawa jay ni' });
  const q = Math.max(0, (s.quantity || 0) + (Number(req.body.delta) || 0));
  res.json(await stock.update(req.params.id, { quantity: q }));
});
app.delete('/api/stock/:id', async (req, res) => res.json({ ok: await stock.remove(req.params.id) }));

// Customers / due
app.get('/api/customers', async (req, res) => {
  let list = await customers.list();
  if (req.query.q) { const s = req.query.q.toLowerCase(); list = list.filter(c=>JSON.stringify(c).toLowerCase().includes(s)); }
  if (req.query.due === '1') list = list.filter(c => (c.dueAmount||0) > 0);
  res.json(list.sort((a,b) => (b.dueAmount||0) - (a.dueAmount||0)));
});
app.post('/api/customers', async (req, res) => {
  const { name, phone, dueAmount, note } = req.body;
  if (!name) return res.status(400).json({ error: 'name lagbe' });
  res.status(201).json(await customers.add({
    name, phone: phone || '', dueAmount: Number(dueAmount) || 0, note: note || '',
    payments: [], lastDueDate: Number(dueAmount) > 0 ? todayStr() : ''
  }));
});
app.put('/api/customers/:id', async (req, res) => {
  const u = await customers.update(req.params.id, {
    name: req.body.name, phone: req.body.phone,
    dueAmount: Number(req.body.dueAmount) || 0, note: req.body.note
  });
  if (!u) return res.status(404).json({ error: 'pawa jay ni' });
  res.json(u);
});
app.delete('/api/customers/:id', async (req, res) => res.json({ ok: await customers.remove(req.params.id) }));
app.post('/api/customers/:id/pay', async (req, res) => {
  const c = await customers.get(req.params.id);
  if (!c) return res.status(404).json({ error: 'pawa jay ni' });
  const amount = Number(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'amount lagbe' });
  const date = req.body.date || todayStr();
  const payments = [...(c.payments || []), { amount, date, note: req.body.note || '' }];
  const dueAmount = Math.max(0, (c.dueAmount || 0) - amount);
  const u = await customers.update(req.params.id, { payments, dueAmount });
  await entries.add({ type:'income', category:'অন্যান্য আয়', amount, note:'বাকি জমা', customerName: c.name, customerId: c.id, date });
  await logHistory('বাকি জমা', 'customer', c.id, `${c.name} ৳${amount}`);
  res.json(u);
});
app.post('/api/customers/:id/add-due', async (req, res) => {
  const c = await customers.get(req.params.id);
  if (!c) return res.status(404).json({ error: 'pawa jay ni' });
  const amount = Number(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'amount lagbe' });
  res.json(await customers.update(req.params.id, {
    dueAmount: (c.dueAmount || 0) + amount, lastDueDate: todayStr()
  }));
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
const PORT = process.env.PORT || 3000;
initDb().then(async () => {
  savedPin = String(await getSetting('pin', '') || '');
  app.listen(PORT, () => console.log(`🖨️ Dokan Hishab running: http://localhost:${PORT}`));
});
