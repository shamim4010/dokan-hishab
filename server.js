require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const INCOME_CATS = ['ফটোকপি','প্রিন্ট (সাদা-কালো)','প্রিন্ট (কালার)','ছবি / পাসপোর্ট সাইজ','চাকরির আবেদন','অনলাইন ফর্ম','ল্যামিনেশন','স্পাইরাল বাইন্ডিং','কম্পিউটার সার্ভিস','অন্যান্য আয়'];
const EXPENSE_CATS = ['কাগজ','কালি / টোনার','বিদ্যুৎ বিল','দোকান ভাড়া','ইন্টারনেট','যাতায়াত','অন্যান্য খরচ'];

// ---------- Storage: MongoDB Atlas if MONGODB_URI set, else in-memory demo ----------
let Entry, Customer, usingMongo = false;
let memEntries = [], memCustomers = [];
const uid = () => crypto.randomUUID();

async function initDb() {
  const uri = process.env.MONGODB_URI;
  if (uri && uri.startsWith('mongodb')) {
    try {
      const mongoose = require('mongoose');
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
      const entrySchema = new mongoose.Schema({
        type: { type: String, enum: ['income','expense'], required: true },
        category: String, amount: { type: Number, required: true },
        note: String, customerName: String,
        date: { type: String, required: true }, // YYYY-MM-DD
        createdAt: { type: Date, default: Date.now }
      });
      const customerSchema = new mongoose.Schema({
        name: { type: String, required: true }, phone: String,
        dueAmount: { type: Number, default: 0 }, note: String,
        payments: [{ amount: Number, date: String, note: String }],
        createdAt: { type: Date, default: Date.now }
      });
      Entry = mongoose.model('Entry', entrySchema);
      Customer = mongoose.model('Customer', customerSchema);
      usingMongo = true;
      console.log('✅ MongoDB Atlas connected');
      return;
    } catch (e) {
      console.warn('⚠️ MongoDB connect failed, demo mode:', e.message);
    }
  }
  console.log('ℹ️ Demo mode (in-memory). MONGODB_URI dile Atlas e save hobe.');
}

// normalize mongo doc -> plain with id
const norm = d => { const o = d.toObject ? d.toObject() : { ...d }; o.id = String(o._id || o.id); delete o._id; delete o.__v; return o; };

const store = {
  async listEntries() { return usingMongo ? (await Entry.find().sort({ date: -1, createdAt: -1 })).map(norm) : [...memEntries].sort((a,b)=>b.date.localeCompare(a.date)); },
  async addEntry(e) { if (usingMongo) return norm(await Entry.create(e)); const n = { ...e, id: uid(), createdAt: new Date() }; memEntries.push(n); return n; },
  async updateEntry(id, e) { if (usingMongo) { const d = await Entry.findByIdAndUpdate(id, e, { new: true }); return d && norm(d); } const i = memEntries.findIndex(x=>x.id===id); if(i<0) return null; memEntries[i] = { ...memEntries[i], ...e }; return memEntries[i]; },
  async deleteEntry(id) { if (usingMongo) return !!(await Entry.findByIdAndDelete(id)); const n = memEntries.length; memEntries = memEntries.filter(x=>x.id!==id); return memEntries.length < n; },
  async listCustomers() { return usingMongo ? (await Customer.find().sort({ createdAt: -1 })).map(norm) : [...memCustomers]; },
  async addCustomer(c) { if (usingMongo) return norm(await Customer.create(c)); const n = { ...c, id: uid(), payments: c.payments||[], createdAt: new Date() }; memCustomers.push(n); return n; },
  async updateCustomer(id, c) { if (usingMongo) { const d = await Customer.findByIdAndUpdate(id, c, { new: true }); return d && norm(d); } const i = memCustomers.findIndex(x=>x.id===id); if(i<0) return null; memCustomers[i] = { ...memCustomers[i], ...c }; return memCustomers[i]; },
  async deleteCustomer(id) { if (usingMongo) return !!(await Customer.findByIdAndDelete(id)); const n = memCustomers.length; memCustomers = memCustomers.filter(x=>x.id!==id); return memCustomers.length < n; },
  async getCustomer(id) { if (usingMongo) { const d = await Customer.findById(id); return d && norm(d); } return memCustomers.find(x=>x.id===id) || null; }
};

// ---------- Optional PIN ----------
const PIN = process.env.APP_PIN || '';
app.use('/api', (req, res, next) => {
  if (!PIN) return next();
  if (req.path === '/login') return next();
  if (req.headers['x-app-pin'] === PIN) return next();
  res.status(401).json({ error: 'PIN lagbe' });
});
app.post('/api/login', (req, res) => {
  if (!PIN || req.body.pin === PIN) return res.json({ ok: true });
  res.status(401).json({ error: 'ভুল PIN' });
});

app.get('/api/meta', (req, res) => res.json({ incomeCats: INCOME_CATS, expenseCats: EXPENSE_CATS, storage: usingMongo ? 'MongoDB Atlas' : 'Demo (memory)', pinRequired: !!PIN }));

// ---------- Entries ----------
app.get('/api/entries', async (req, res) => {
  let list = await store.listEntries();
  const { from, to, type, category, q } = req.query;
  if (from) list = list.filter(e => e.date >= from);
  if (to) list = list.filter(e => e.date <= to);
  if (type) list = list.filter(e => e.type === type);
  if (category) list = list.filter(e => e.category === category);
  if (q) { const s = q.toLowerCase(); list = list.filter(e => JSON.stringify(e).toLowerCase().includes(s)); }
  res.json(list);
});
app.post('/api/entries', async (req, res) => {
  const { type, category, amount, note, customerName, date } = req.body;
  if (!['income','expense'].includes(type) || !(Number(amount) > 0) || !date)
    return res.status(400).json({ error: 'type, amount, date lagbe' });
  res.status(201).json(await store.addEntry({ type, category: category||'অন্যান্য', amount: Number(amount), note: note||'', customerName: customerName||'', date }));
});
app.put('/api/entries/:id', async (req, res) => {
  const { type, category, amount, note, customerName, date } = req.body;
  const updated = await store.updateEntry(req.params.id, { type, category, amount: Number(amount), note, customerName, date });
  if (!updated) return res.status(404).json({ error: 'pawa jay ni' });
  res.json(updated);
});
app.delete('/api/entries/:id', async (req, res) => {
  res.json({ ok: await store.deleteEntry(req.params.id) });
});

// ---------- Dashboard / reports ----------
function summarize(list) {
  const income = list.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0);
  const expense = list.filter(e=>e.type==='expense').reduce((s,e)=>s+e.amount,0);
  const byCat = {};
  list.forEach(e => { byCat[e.category] = (byCat[e.category]||0) + (e.type==='income' ? e.amount : -e.amount); });
  return { income, expense, profit: income - expense, count: list.length, byCat };
}
app.get('/api/dashboard', async (req, res) => {
  const list = await store.listEntries();
  const today = new Date().toISOString().slice(0,10);
  const month = today.slice(0,7);
  const last30 = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i*864e5).toISOString().slice(0,10);
    const day = list.filter(e=>e.date===d);
    last30.push({ date: d, income: day.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0),
                  expense: day.filter(e=>e.type==='expense').reduce((s,e)=>s+e.amount,0) });
  }
  const customers = await store.listCustomers();
  res.json({
    today: summarize(list.filter(e=>e.date===today)),
    month: summarize(list.filter(e=>e.date.startsWith(month))),
    all: summarize(list), last30,
    totalDue: customers.reduce((s,c)=>s+(c.dueAmount||0),0),
    storage: usingMongo ? 'MongoDB Atlas' : 'Demo (memory)'
  });
});
app.get('/api/report', async (req, res) => {
  let list = await store.listEntries();
  const { from, to } = req.query;
  if (from) list = list.filter(e=>e.date>=from);
  if (to) list = list.filter(e=>e.date<=to);
  const byDay = {};
  list.forEach(e => { byDay[e.date] = byDay[e.date] || { date: e.date, income: 0, expense: 0 };
    byDay[e.date][e.type] += e.amount; });
  res.json({ summary: summarize(list), byDay: Object.values(byDay).sort((a,b)=>a.date.localeCompare(b.date)), entries: list });
});

// ---------- CSV export ----------
app.get('/api/export.csv', async (req, res) => {
  let list = await store.listEntries();
  const { from, to } = req.query;
  if (from) list = list.filter(e=>e.date>=from);
  if (to) list = list.filter(e=>e.date<=to);
  const esc = v => `"${String(v ?? '').replace(/"/g,'""')}"`;
  const rows = [['তারিখ','ধরন','ক্যাটাগরি','পরিমাণ (৳)','গ্রাহক','নোট'],
    ...list.map(e=>[e.date, e.type==='income'?'আয়':'খরচ', e.category, e.amount, e.customerName||'', e.note||''])];
  res.setHeader('Content-Type','text/csv; charset=utf-8');
  res.setHeader('Content-Disposition','attachment; filename="dokan-hishab.csv"');
  res.send('\uFEFF' + rows.map(r=>r.map(esc).join(',')).join('\n'));
});

// ---------- Customers (baki/due) ----------
app.get('/api/customers', async (req, res) => {
  let list = await store.listCustomers();
  if (req.query.q) { const s = req.query.q.toLowerCase(); list = list.filter(c=>JSON.stringify(c).toLowerCase().includes(s)); }
  res.json(list);
});
app.post('/api/customers', async (req, res) => {
  const { name, phone, dueAmount, note } = req.body;
  if (!name) return res.status(400).json({ error: 'name lagbe' });
  res.status(201).json(await store.addCustomer({ name, phone: phone||'', dueAmount: Number(dueAmount)||0, note: note||'', payments: [] }));
});
app.put('/api/customers/:id', async (req, res) => {
  const { name, phone, dueAmount, note } = req.body;
  const u = await store.updateCustomer(req.params.id, { name, phone, dueAmount: Number(dueAmount)||0, note });
  if (!u) return res.status(404).json({ error: 'pawa jay ni' });
  res.json(u);
});
app.delete('/api/customers/:id', async (req, res) => res.json({ ok: await store.deleteCustomer(req.params.id) }));
app.post('/api/customers/:id/pay', async (req, res) => {
  const c = await store.getCustomer(req.params.id);
  if (!c) return res.status(404).json({ error: 'pawa jay ni' });
  const amount = Number(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'amount lagbe' });
  const payments = [...(c.payments||[]), { amount, date: req.body.date || new Date().toISOString().slice(0,10), note: req.body.note||'' }];
  const dueAmount = Math.max(0, (c.dueAmount||0) - amount);
  res.json(await store.updateCustomer(req.params.id, { payments, dueAmount }));
});
app.post('/api/customers/:id/add-due', async (req, res) => {
  const c = await store.getCustomer(req.params.id);
  if (!c) return res.status(404).json({ error: 'pawa jay ni' });
  const amount = Number(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'amount lagbe' });
  res.json(await store.updateCustomer(req.params.id, { dueAmount: (c.dueAmount||0) + amount }));
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const PORT = process.env.PORT || 3000;
initDb().then(() => app.listen(PORT, () => console.log(`🖨️ Dokan Hishab running: http://localhost:${PORT}`)));
