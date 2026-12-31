require('dotenv').config();
const express=require('express'),path=require('path'),crypto=require('crypto'),zlib=require('zlib'),fs=require('fs');
const {buildWorkbook,styles:XLS}=require('./xlsx');
const PWA_ICONS=require('./pwa-icons');
const app=express();
const APP_VERSION=124;
const escHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
app.disable('x-powered-by');
app.set('trust proxy',1);
// Async route errors must not crash the process / leak stack traces.
for(const m of['get','post','put','delete']){const orig=app[m].bind(app);
 app[m]=(route,...handlers)=>orig(route,...handlers.map(h=>typeof h==='function'&&h.length<4
  ?(req,res,next)=>Promise.resolve(h(req,res,next)).catch(next):h));}
// Same-origin app only: no CORS (a random website must not call this API),
// plus security headers. Inline script/style are used by the single-page UI,
// so CSP allows those but blocks external scripts/objects/framing.
app.use((req,res,next)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
 res.setHeader('Cross-Origin-Opener-Policy','same-origin');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
 if(req.secure)res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');
 if(req.path.startsWith('/api/'))res.setHeader('Cache-Control','no-store');
 next();});
app.use(express.json({limit:'25mb'})); // backup import: photos/history grow past 5MB
app.use((req,res,next)=>{ // body must be a plain object, never null/array/scalar
 if(req.body===undefined||req.body===null)req.body={};
 else if(typeof req.body!=='object'||Array.isArray(req.body))
  return res.status(400).json({error:'ভুল তথ্য পাঠানো হয়েছে'});
 next();});

// v86 perf: brotli/gzip text, ETag 304, immutable versioned assets. No new dependency.
const _encCache=new Map();
app.use((req,res,next)=>{
 const ae=req.headers['accept-encoding']||'';
 const enc=/\bbr\b/.test(ae)?'br':/\bgzip\b/.test(ae)?'gzip':null;
 if(!enc)return next();
 const origJson=res.json.bind(res);
 res.json=(body)=>{const raw=Buffer.from(JSON.stringify(body));
  if(raw.length<1024||res.headersSent)return origJson(body);
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Content-Encoding',enc);res.setHeader('Vary','Accept-Encoding');
  return res.end(enc==='br'?zlib.brotliCompressSync(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}}):zlib.gzipSync(raw,{level:6}));};
 if(req.method==='GET'&&(req.path==='/'||/\.(html|js|css|svg|webmanifest)$/.test(req.path))){
  const file=path.join(__dirname,'public',req.path==='/'?'index.html':path.normalize(req.path));
  if(file.startsWith(path.join(__dirname,'public'))&&fs.existsSync(file)&&fs.statSync(file).isFile()){
   const st=fs.statSync(file),mt=st.mtimeMs;
   const etag='"'+st.size.toString(36)+'-'+Math.floor(mt).toString(36)+'"';
   const versioned=/[?&]v=/.test(req.originalUrl);
   res.setHeader('ETag',etag);res.setHeader('Vary','Accept-Encoding');
   res.setHeader('Cache-Control',versioned?'public, max-age=31536000, immutable':/\.html$/.test(file)?'no-cache':'public, max-age=604800');
   if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end()}
   const key=file+':'+enc;let hit=_encCache.get(key);
   if(!hit||hit.mt!==mt){const raw=fs.readFileSync(file);
    hit={mt,buf:enc==='br'?zlib.brotliCompressSync(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:11}}):zlib.gzipSync(raw,{level:9})};
    _encCache.set(key,hit)}
   const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
   res.setHeader('Content-Type',types[path.extname(file)]||'text/plain');
   res.setHeader('Content-Encoding',enc);
   return res.end(hit.buf);
  }
 }
 next();
});
// PWA PNG icons live as base64 text (pwa-icons.js) for the UTF-8 snapshot push;
// serve them at the exact manifest/index URLs before static files.
app.get(Object.keys(PWA_ICONS),(req,res)=>{
 const buf=Buffer.from(PWA_ICONS[req.path],'base64');
 const etag='"'+crypto.createHash('sha256').update(buf).digest('hex').slice(0,32)+'"';
 res.setHeader('Content-Type','image/png');
 res.setHeader('Cache-Control','public, max-age=604800');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end()}
 return res.end(buf);});
app.use(express.static(path.join(__dirname,'public'),{dotfiles:'ignore',index:false,etag:true,maxAge:'7d',
 setHeaders:(res,file)=>{ // shell সবসময় fresh (SW cache সামলায়), icon/manifest long cache
  if(/\.html$/.test(file))res.setHeader('Cache-Control','no-cache');}}));
const INCOME_CATS=['ফটোকপি','প্রিন্ট (সাদা-কালো)','প্রিন্ট (কালার)','ছবি / পাসপোর্ট সাইজ','ছবি এডিটিং','চাকরির আবেদন','অনলাইন ফর্ম','ল্যামিনেশন','স্ক্যানিং','স্পাইরাল বাইন্ডিং','কম্পিউটার সার্ভিস','অন্যান্য আয়'];
const EXPENSE_CATS=['কাগজ','কালি / টোনার','বিদ্যুৎ বিল','দোকান ভাড়া','ইন্টারনেট','রক্ষণাবেক্ষণ','কর্মচারী বেতন','যন্ত্রপাতি কেনা','যাতায়াত','অন্যান্য খরচ'];
const TOTAL_ENTRY_CAT='মোট বিক্রি (একসাথে)';
const WITHDRAW_CAT='ব্যবসা থেকে নেওয়া',REPAY_CAT='ব্যবসায় ফেরত জমা';
const METHODS=['নগদ','bKash','Nagad','ব্যাংক','অন্যান্য'];
const BAKI_METHOD='বাকি'; // entry-only: জমা ০, পুরোটা গ্রাহকের বাকি খাতায়
const ENTRY_METHODS=[...METHODS,BAKI_METHOD];
const DEFAULT_PRICES=[
 {service:'ফটোকপি',unit:'পৃষ্ঠা',rate:2,cost:1,category:'প্রিন্ট',enabled:true},
 {service:'প্রিন্ট (সাদা-কালো)',unit:'পৃষ্ঠা',rate:10,cost:3,category:'প্রিন্ট',enabled:true},
 {service:'প্রিন্ট (কালার)',unit:'পৃষ্ঠা',rate:30,cost:10,category:'প্রিন্ট',enabled:true},
 {service:'ছবি / পাসপোর্ট সাইজ',unit:'কপি',rate:100,cost:30,category:'ছবি',enabled:true},
 {service:'ছবি এডিটিং',unit:'টা',rate:50,cost:0,category:'ছবি',enabled:true},
 {service:'চাকরির আবেদন',unit:'টা',rate:100,cost:10,category:'অনলাইন',enabled:true},
 {service:'অনলাইন ফর্ম',unit:'টা',rate:50,cost:5,category:'অনলাইন',enabled:true},
 {service:'ল্যামিনেশন',unit:'টা',rate:50,cost:15,category:'সার্ভিস',enabled:true},
 {service:'স্ক্যানিং',unit:'পৃষ্ঠা',rate:20,cost:2,category:'সার্ভিস',enabled:true},
 {service:'স্পাইরাল বাইন্ডিং',unit:'টা',rate:80,cost:30,category:'সার্ভিস',enabled:true},
 {service:'কম্পিউটার সার্ভিস',unit:'টা',rate:200,cost:0,category:'সার্ভিস',enabled:true}];
const DEFAULT_STOCK=[
 {name:'A4 কাগজ',unit:'রিম',quantity:0,lowLimit:1,purchasePrice:550,sellingPrice:0,supplier:'',movements:[]},
 {name:'ছবির কাগজ',unit:'প্যাকেট',quantity:0,lowLimit:1,purchasePrice:300,sellingPrice:0,supplier:'',movements:[]},
 {name:'প্রিন্টার কালি',unit:'বোতল',quantity:0,lowLimit:1,purchasePrice:400,sellingPrice:0,supplier:'',movements:[]},
 {name:'টোনার',unit:'টা',quantity:0,lowLimit:1,purchasePrice:1200,sellingPrice:0,supplier:'',movements:[]},
 {name:'ল্যামিনেশন শিট',unit:'প্যাকেট',quantity:0,lowLimit:1,purchasePrice:350,sellingPrice:0,supplier:'',movements:[]}];
let models={},usingMongo=false,dbError='',activeSession=null;
const demoExplicit=()=>/^(1|true|yes)$/i.test(process.env.DEMO_MODE||'');
const mem={entries:[],customers:[],prices:[],closings:[],stock:[],settings:{},history:[],recurring:[],adjustments:[],users:[],snapshots:[],statementShares:[]};
const uid=()=>crypto.randomUUID();
const todayStr=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
// ঢাকার তারিখ (YYYY-MM-DD) থেকে দিন যোগ/বিয়োগ, timezone ঝামেলা ছাড়া
const shiftDateStr=(ds,days)=>{const[y,m,d]=String(ds).split('-').map(Number);return new Date(Date.UTC(y,m-1,d+days)).toISOString().slice(0,10);};
const MAX_MONEY=100000000; // ১০ কোটির বেশি এক এন্ট্রিতে নয়
const bnDigits=v=>String(v??'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
const money=n=>{const x=typeof n==='string'?Number(bnDigits(n).replace(/[,\s৳]/g,'')):Number(n);if(!Number.isFinite(x))return 0;return Math.round(Math.max(-1e12,Math.min(1e12,x))*100)/100;};
const isFutureDate=d=>validDate(d)&&d>todayStr();
const futureErr='ভবিষ্যতের তারিখে হিসাব তোলা যাবে না, আজকের বা আগের তারিখ দাও';
const str=(v,max=200)=>String(v??'').trim().slice(0,max);
const validDate=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return false;const[y,m,dd]=d.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,dd));return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===dd;};
const qstr=(v,max=200)=>typeof v==='string'?v.slice(0,max):'';
const normBdPhone=v=>{let x=str(v,24).replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/[\s()\-]/g,'');if(!x)return'';if(x.startsWith('+880'))x='0'+x.slice(4);else if(x.startsWith('880'))x='0'+x.slice(3);return /^01[3-9]\d{8}$/.test(x)?x:null;}; // mobile optional: empty='', given-but-wrong=null, Bangla digits ok
// বাকির মেম্বারের WhatsApp/Messenger connect: WhatsApp নম্বর আলাদা হতে পারে,
// Messenger এ username বা m.me/facebook link দিলে শুধু username টা থাকে।
const normMessenger=v=>{let x=str(v,160);if(!x)return'';
 x=x.replace(/^https?:\/\/(www\.)?(m\.me|facebook\.com|messenger\.com)\//i,'').replace(/^@/,'');
 const m=x.match(/^([A-Za-z0-9._-]{2,80})(?:[/?#].*)?$/);return m?m[1]:null;};
function contactFields(b,old={}){ // undefined = আগেরটা থাকবে, '' = মুছে যাবে, ভুল = null
 const whatsapp=b.whatsapp!==undefined?normBdPhone(b.whatsapp):(old.whatsapp||'');
 const messenger=b.messenger!==undefined?normMessenger(b.messenger):(old.messenger||'');
 if(whatsapp===null)return{error:'WhatsApp নম্বর ঠিক নাই, 01 দিয়ে ১১ ডিজিটের নম্বর দাও'};
 if(messenger===null)return{error:'Messenger username/link ঠিক নাই, username অথবা m.me link দাও'};
 return{whatsapp,messenger};}
let txnSeq=0;
const txnId=()=>'DH-'+todayStr().replace(/-/g,'')+'-'+(++txnSeq).toString().padStart(4,'0')+'-'+crypto.randomBytes(2).toString('hex').toUpperCase();

async function initDb(){
 const uri=process.env.MONGODB_URI;
 if(uri&&!uri.startsWith('mongodb')&&!demoExplicit()){dbError='ডাটাবেসের ঠিকানা ঠিক নাই, হিসাব চালু করা যাচ্ছে না। মালিককে জানাও।';console.error('❌',dbError);return;}
 if(uri&&uri.startsWith('mongodb')){
  try{
   const mongoose=require('mongoose');
   await mongoose.connect(uri,{serverSelectionTimeoutMS:8000});
   const S=mongoose.Schema,Mixed=S.Types.Mixed;
   models.Entry=mongoose.model('Entry',new S({type:{type:String,enum:['income','expense'],required:true},category:String,amount:{type:Number,required:true},paidAmount:Number,dueAmount:Number,paymentStatus:String,quantity:Number,rate:Number,costAmount:Number,note:String,customerName:String,customerId:String,customerPhone:String,fullyReceived:Boolean,grossAmount:Number,waivedAmount:Number,paymentMethod:String,date:{type:String,required:true},txnId:String,operator:String,editedCount:Number,lastEditedBy:String,lastEditedAt:Date,discountAmount:Number,listAmount:Number,serviceId:String,recurringId:String,isCustomerPayment:Boolean,isTotalEntry:Boolean,dateFrom:String,dateTo:String,savedAt:Date,deletedAt:Date,createdAt:{type:Date,default:Date.now},updatedAt:Date},{strict:false}));
   models.Customer=mongoose.model('Customer',new S({name:{type:String,required:true},phone:String,address:String,dueAmount:{type:Number,default:0},note:String,lastDueDate:String,payments:[Mixed],createdAt:{type:Date,default:Date.now}},{strict:false}));
   models.Price=mongoose.model('Price',new S({service:String,unit:String,rate:Number,cost:Number,category:String,enabled:{type:Boolean,default:true}},{strict:false}));
   models.Closing=mongoose.model('Closing',new S({date:String,openingCash:Number,incomeCash:Number,expenseCash:Number,expectedCash:Number,closingCash:Number,difference:Number,note:String,createdAt:{type:Date,default:Date.now}},{strict:false}));
   models.Stock=mongoose.model('Stock',new S({name:String,unit:String,quantity:{type:Number,default:0},lowLimit:{type:Number,default:0},purchasePrice:Number,sellingPrice:Number,supplier:String,note:String,movements:[Mixed]},{strict:false}));
   models.Setting=mongoose.model('Setting',new S({key:{type:String,unique:true},value:Mixed}));
   models.History=mongoose.model('History',new S({action:String,entity:String,entityId:String,detail:String,operator:String,before:Mixed,after:Mixed,at:{type:Date,default:Date.now}},{strict:false}));
   models.Recurring=mongoose.model('Recurring',new S({category:String,description:String,amount:Number,paymentMethod:String,dayOfMonth:Number,enabled:{type:Boolean,default:true},lastGenerated:String,createdAt:{type:Date,default:Date.now}},{strict:false}));
   models.User=mongoose.model('User',new S({username:{type:String,unique:true,index:true},name:String,passwordHash:String,role:{type:String,enum:['admin','user'],default:'user'},disabled:{type:Boolean,default:false},createdAt:{type:Date,default:Date.now},lastLoginAt:Date},{strict:false}));
   models.Snapshot=mongoose.model('Snapshot',new S({reason:String,operator:String,counts:Mixed,sizeBytes:Number,data:Mixed,createdAt:{type:Date,default:Date.now}},{strict:false}));
   models.Adjustment=mongoose.model('Adjustment',new S({date:String,amount:Number,note:String,createdAt:{type:Date,default:Date.now}},{strict:false}));
   models.StatementShare=mongoose.model('StatementShare',new S({tokenHash:{type:String,unique:true,index:true},customerId:String,image:String,operator:String,expiresAt:Date,createdAt:{type:Date,default:Date.now}},{strict:false}));
   usingMongo=true;console.log('✅ MongoDB Atlas connected');
   if((await models.Price.countDocuments())===0)await models.Price.insertMany(DEFAULT_PRICES);
   if((await models.Stock.countDocuments())===0)await models.Stock.insertMany(DEFAULT_STOCK);
   return;
  }catch(e){
   if(!demoExplicit()){dbError='ডাটাবেসে যোগাযোগ হচ্ছে না, তাই হিসাব বন্ধ রাখা হয়েছে। একটু পরে আবার চেষ্টা করো।';console.error('❌ MongoDB connect failed, fail closed:',e.message);return;}
   console.warn('⚠️ MongoDB connect failed, explicit demo mode:',e.message);}
 }
 if(!demoExplicit()){dbError='ডাটাবেস সেট করা নাই, তাই হিসাব বন্ধ রাখা হয়েছে। মালিককে জানাও।';console.error('❌',dbError);return;}
 mem.prices=DEFAULT_PRICES.map(p=>({...p,id:uid()}));
 mem.stock=DEFAULT_STOCK.map(p=>({...p,id:uid()}));
 console.log('ℹ️ Demo mode (in-memory).');
}
// v123: old one-time data-clear removed; restore + restart can never clear accounting data.
const norm=d=>{const o=d.toObject?d.toObject():{...d};o.id=String(o._id||o.id);delete o._id;delete o.__v;return o;};
function coll(name,modelName){return{
 async list(sort){if(usingMongo)return(await models[modelName].find().session(activeSession).sort(sort||{createdAt:-1})).map(norm);return[...mem[name]];},
 async add(obj){const now=new Date();const withTime=name==='entries'?{...obj,savedAt:obj.savedAt||now,createdAt:obj.createdAt||now}:obj;if(usingMongo){const docs=await models[modelName].create([withTime],activeSession?{session:activeSession}:{});return norm(docs[0]);}const n={...withTime,id:uid(),createdAt:withTime.createdAt||now};mem[name].push(n);return n;},
 async get(id){if(usingMongo){try{const d=await models[modelName].findById(id).session(activeSession);return d&&norm(d);}catch{return null;}}return mem[name].find(x=>x.id===id)||null;},
 async update(id,obj){if(usingMongo){try{const d=await models[modelName].findByIdAndUpdate(id,obj,{new:true,session:activeSession});return d&&norm(d);}catch{return null;}}const i=mem[name].findIndex(x=>x.id===id);if(i<0)return null;mem[name][i]={...mem[name][i],...obj};return mem[name][i];},
 async remove(id){if(usingMongo){try{return!!(await models[modelName].findByIdAndDelete(id,{session:activeSession}));}catch{return false;}}const n=mem[name].length;mem[name]=mem[name].filter(x=>x.id!==id);return mem[name].length<n;},
 async clear(){if(usingMongo)await models[modelName].deleteMany({},{session:activeSession});else mem[name]=[];}
};}
const entries=coll('entries','Entry'),customers=coll('customers','Customer'),prices=coll('prices','Price'),
 closings=coll('closings','Closing'),stock=coll('stock','Stock'),history=coll('history','History'),
 recurring=coll('recurring','Recurring'),adjustments=coll('adjustments','Adjustment'),users=coll('users','User'),
 snapshots=coll('snapshots','Snapshot'),statementShares=coll('statementShares','StatementShare');
const _dbReady=initDb(); // v86 start DB connect early, listen does not wait
const snap=e=>e?{type:e.type,category:e.category,amount:e.amount,paidAmount:e.paidAmount,dueAmount:e.dueAmount,date:e.date,customerName:e.customerName||'',customerId:e.customerId||'',customerPhone:e.customerPhone||'',personName:e.personName||e.customerName||'',isOwnerWithdrawal:!!e.isOwnerWithdrawal,isOwnerRepayment:!!e.isOwnerRepayment,isPayable:!!e.isPayable,isPayablePayment:!!e.isPayablePayment,fullyReceived:!!e.fullyReceived,grossAmount:e.grossAmount,discountAmount:e.discountAmount,waivedAmount:e.waivedAmount,paymentMethod:e.paymentMethod||'',note:e.note||'',operator:e.operator||'',operatorId:e.operatorId||'',txnId:e.txnId||'',isTotalEntry:!!e.isTotalEntry,dateFrom:e.dateFrom||'',dateTo:e.dateTo||'',savedAt:e.savedAt||e.createdAt||null,deletedAt:e.deletedAt||null}:null;
async function logHistory(action,entity,entityId,detail,extra={}){try{await history.add({action,entity,entityId:String(entityId||''),detail:detail||'',operator:str(extra.operator,60),operatorId:str(extra.operatorId,80),before:extra.before||null,after:extra.after||null,at:new Date()});}catch{}}
async function getSetting(key,def){if(usingMongo){const d=await models.Setting.findOne({key}).session(activeSession);return d?d.value:def;}return key in mem.settings?mem.settings[key]:def;}
async function setSetting(key,value){if(usingMongo)await models.Setting.findOneAndUpdate({key},{key,value},{upsert:true,session:activeSession});else mem.settings[key]=value;return value;}

// ---- Login system + Admin panel ----
// Owner/admin: ADMIN_USERNAME (default "admin") + ADMIN_PASSWORD from env, never hardcoded.
// Other users are created by admin; passwords stored only as scrypt hashes with salt.
const DEFAULT_CONTROLS={lockEdit:false,lockDelete:false,maxDiscountPct:20,requireDeleteNote:false,
 shopOpenHour:8,shopCloseHour:22,operators:['অপারেটর ১','অপারেটর ২','অপারেটর ৩']};
async function getControls(){const c=await getSetting('adminControls',null);
 return{...DEFAULT_CONTROLS,...(c||{}),operators:(c&&Array.isArray(c.operators)&&c.operators.length?c.operators:DEFAULT_CONTROLS.operators).slice(0,10)};}
const adminUsername=()=>str(process.env.ADMIN_USERNAME||'admin',40).toLowerCase()||'admin';
// Owner display name: হিসাব/audit/login list-এ এই নাম উঠবে (username ভিতরে admin-ই থাকে)
const adminDisplayName=()=>str(process.env.ADMIN_DISPLAY_NAME||'SHAMIM',60)||'SHAMIM';
const adminPassword=()=>process.env.ADMIN_PASSWORD||'';
const sessionSecret=process.env.SESSION_SECRET||adminPassword()||crypto.randomBytes(32).toString('hex');
const SESSION_MS=7*24*60*60*1000;
function hashPassword(pw){const salt=crypto.randomBytes(16).toString('hex');
 const hash=crypto.scryptSync(String(pw),salt,64).toString('hex');
 return `scrypt$${salt}$${hash}`;}
function verifyPassword(pw,stored){try{
 const[algo,salt,hash]=String(stored||'').split('$');
 if(algo!=='scrypt'||!salt||!hash)return false;
 const calc=crypto.scryptSync(String(pw),salt,64);
 const exp=Buffer.from(hash,'hex');
 return calc.length===exp.length&&crypto.timingSafeEqual(calc,exp);}catch{return false;}}
function safeEqual(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));
 return x.length===y.length&&crypto.timingSafeEqual(x,y);}
const b64u=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const adminPwFingerprint=()=>crypto.createHash('sha256').update('adminpw:'+adminPassword()).digest('base64url').slice(0,16);
function makeToken(user){const payload={uid:user.id,username:user.username,name:user.name,
 role:user.role,tv:user.tokenVersion||0,
 fp:user.id==='env-admin'?adminPwFingerprint():'',exp:Date.now()+SESSION_MS};
 const body=b64u(payload);
 const sig=crypto.createHmac('sha256',sessionSecret).update(body).digest('base64url');
 return body+'.'+sig;}
function parseToken(token){try{
 const[body,sig]=String(token||'').split('.');
 if(!body||!sig)return null;
 const exp=crypto.createHmac('sha256',sessionSecret).update(body).digest('base64url');
 if(!safeEqual(sig,exp))return null;
 const payload=JSON.parse(Buffer.from(body,'base64url').toString());
 if(!payload.exp||payload.exp<Date.now())return null;
 return payload;}catch{return null;}}
const publicUser=u=>({id:u.id,username:u.username,name:u.name||u.username,
 role:u.role==='admin'?'admin':'user',disabled:!!u.disabled,
 isEnvAdmin:u.id==='env-admin',needsPasswordReset:!!u.needsPasswordReset,createdAt:u.createdAt||null,lastLoginAt:u.lastLoginAt||null});
async function findUserByUsername(username){
 const un=str(username,40).toLowerCase();
 return(await users.list()).find(u=>String(u.username||'').toLowerCase()===un)||null;}
async function sessionUser(req){
 const auth=req.headers.authorization||'';
 // Header or HttpOnly cookie; never URL. Cookie needs same-site fetch metadata/origin.
 let cookieToken='';
 const fetchSite=req.headers['sec-fetch-site'];
 const origin=req.headers.origin||'';
 const sameOrigin=!origin||origin===(req.protocol+'://'+req.get('host'));
 if((!fetchSite||fetchSite==='same-origin'||fetchSite==='none')&&sameOrigin){
  const m=String(req.headers.cookie||'').match(/(?:^|;\s*)dokanSession=([^;]+)/);
  if(m)try{cookieToken=decodeURIComponent(m[1]);}catch{}}
 const token=auth.startsWith('Bearer ')?auth.slice(7):(req.headers['x-auth-token']||cookieToken);
 const payload=parseToken(token);
 if(!payload)return null;
 if(payload.uid==='env-admin'){
  if(!adminPassword()||payload.username!==adminUsername()||payload.fp!==adminPwFingerprint())return null;
  const atv=Number(await getSetting('adminTokenVersion',0))||0;
  if((payload.tv||0)!==atv)return null;
  return{id:'env-admin',username:adminUsername(),name:adminDisplayName(),role:'admin',disabled:false,tokenVersion:atv};}
 const u=await users.get(payload.uid);
 if(!u||u.disabled)return null; // deleted/disabled user session stops working at once
 if((payload.tv||0)!==(u.tokenVersion||0))return null; // password/role reset revokes old sessions
 return publicUser(u);}
const isAdminReq=req=>!!(req.user&&req.user.role==='admin');
function requireAdmin(req,res,next){if(isAdminReq(req))return next();
 return res.status(401).json({error:'শুধু অ্যাডমিনের জন্য, অ্যাডমিন হিসেবে লগইন করো'});}
async function guardLock(req,res,kind){ // kind: 'edit'|'delete'
 if(isAdminReq(req))return true;
 const c=await getControls();
 if(kind==='edit'&&c.lockEdit){res.status(403).json({error:'🔒 এডিট লক করা আছে, অ্যাডমিন খুলতে পারবে'});return false;}
 if(kind==='delete'&&c.lockDelete){res.status(403).json({error:'🔒 ডিলিট লক করা আছে, অ্যাডমিন খুলতে পারবে'});return false;}
 return true;}
// Operator is ALWAYS the logged-in user, server enforced; client-sent name is ignored.
const operatorOf=req=>str(req.user?(req.user.name||req.user.username):'',60);
const operatorIdOf=req=>str(req.user?req.user.id:'',80);
// Full mobile only inside the customer khata/ledger; lists get masked.
const maskPhone=p=>{const x=normBdPhone(p);return x?x.slice(0,3)+'****'+x.slice(-3):'';};
const maskEntryPhone=e=>e&&e.customerPhone?{...e,customerPhone:maskPhone(e.customerPhone)}:e;
const maskCustPhone=c=>{if(!c)return c;const{whatsapp,messenger,...rest}=c;return{...rest,phone:maskPhone(c.phone),whatsapp:maskPhone(c.whatsapp)};};
const stripCost=e=>{if(!e)return e;const{costAmount,...rest}=e;return rest;};
async function canViewProfit(req){return (await permFor(req)).viewProfit;}
const clientRequestIdOf=b=>str(b&&b.clientRequestId,80);
async function findIdempotentEntry(req,b){const id=clientRequestIdOf(b);if(!id)return null;
 return (await entries.list()).find(e=>e.clientRequestId===id&&e.operatorId===operatorIdOf(req)&&!e.deletedAt)||null;}
const EDIT_WINDOW_MS=60*1000;
function guardEntryWindow(req,res,old){ // normal user: own entry, within 1 minute; admin anytime
 if(isAdminReq(req))return true;
 if(old.operatorId?old.operatorId!==operatorIdOf(req):!!old.operator){
  // Legacy rows without an ID were migrated only when the name was unique;
  // an unmapped row is never trusted by display name alone.
  res.status(403).json({error:'🔒 অন্যের তোলা হিসাব এডিট/ডিলিট করা যাবে না, অ্যাডমিন প্যানেল থেকে ঠিক করো'});return false;}
 const saved=Date.parse(old.savedAt||old.createdAt||'');
 if(saved&&Date.now()-saved<=EDIT_WINDOW_MS)return true;
 res.status(403).json({error:'🔒 ১ মিনিট পার হয়ে গেছে, এখন আর এডিট/ডিলিট করা যাবে না। দরকার হলে অ্যাডমিন প্যানেল থেকে ঠিক করো'});
 return false;}

async function guardStaffPermission(req,res,{amount=0,due=0,needEntry=true}={}){
 if(isAdminReq(req))return true;
 const perm=await permFor(req);
 if(needEntry&&!perm.addEntry){res.status(403).json({error:'🔒 হিসাব যোগের অনুমতি নাই, মালিকের কাছে চাও'});return false;}
 if(money(due)>0&&!perm.giveDue){res.status(403).json({error:'🔒 বাকি দেওয়ার অনুমতি নাই, মালিকের কাছে চাও'});return false;}
 if(perm.approvalAbove>0&&money(amount)>perm.approvalAbove){
  res.status(403).json({error:`🔒 ৳${perm.approvalAbove}+ হিসাব মালিকের অনুমোদন লাগবে`});return false;}
 return true;}
async function guardCreditLimit(req,res,customer,newDue,oldDue=0){
 if(isAdminReq(req)||!customer||!(customer.creditLimit>0)||!(money(newDue)>0))return true;
 const view=await customerView(customer);
 if(money(view.dueAmount-money(oldDue)+money(newDue))>customer.creditLimit){
  res.status(409).json({error:`বাকির লিমিট ৳${customer.creditLimit} পার হবে, মালিকের অনুমতি লাগবে`});return false;}
 return true;}
// Accounting definitions:
// amount = total sales (income) or expense. paidAmount = cash actually received/paid.
// isCustomerPayment entries = cash collection against old due, NOT new revenue (no double count).
const paidOf=e=>e.paidAmount!==undefined&&e.paidAmount!==null?money(e.paidAmount):money(e.amount);
// ব্যবসা থেকে টাকা নেওয়া: বিক্রি/খরচ নয়। ক্যাশ কমে, যে নিলো তার নামে পাওনা বাড়ে।
// ফেরত জমা: বিক্রি নয়। ক্যাশ বাড়ে, ওই নামের পাওনা কমে। মোট টাকা দুই ক্ষেত্রেই একই থাকে।
const isWithdrawal=e=>!!(e&&e.isOwnerWithdrawal&&!e.deletedAt);
const isRepayment=e=>!!(e&&e.isOwnerRepayment&&!e.deletedAt);
const isRevenue=e=>e.type==='income'&&!e.isCustomerPayment&&!e.isOwnerRepayment&&!e.isPayable&&!e.isPayablePayment&&!e.deletedAt;
const isExpense=e=>e.type==='expense'&&!e.isOwnerWithdrawal&&!e.isPayable&&!e.isPayablePayment&&!e.deletedAt;
// দেনা (payable): কেউ আমাদের কাছে টাকা পাবে। দেনা যোগে ক্যাশ বদলায় না,
// বিক্রি/খরচও নয়। পরিশোধের দিনই ক্যাশ থেকে টাকা কমে।
const isPayable=e=>!!(e&&e.isPayable&&!e.deletedAt);
const isPayablePayment=e=>!!(e&&e.isPayablePayment&&!e.deletedAt);
async function allEntries(){const l=await entries.list({date:-1,createdAt:-1});
 return l.sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)));}
async function liveEntries(){return(await allEntries()).filter(e=>!e.deletedAt);}
function summarize(list){
 const rev=list.filter(isRevenue),exp=list.filter(isExpense);
 const sales=money(rev.reduce((s,e)=>s+money(e.amount),0));
 const collected=money(list.filter(e=>e.type==='income'&&!e.isOwnerRepayment&&!e.deletedAt).reduce((s,e)=>s+paidOf(e),0));
 const expense=money(exp.reduce((s,e)=>s+money(e.amount),0));
 const expensePaid=money(exp.reduce((s,e)=>s+paidOf(e),0));
 const byCat={},expByCat={};
 rev.forEach(e=>byCat[e.category]=money((byCat[e.category]||0)+money(e.amount)));
 exp.forEach(e=>expByCat[e.category]=money((expByCat[e.category]||0)+money(e.amount)));
 const bakiGeche=money(rev.reduce((t,e)=>t+entryDueOf(e),0));
 // বিক্রি থেকে জমা = এই সময়ের বিক্রির সময়ই হাতে পাওয়া টাকা।
 // সূত্র: বিক্রি = বিক্রি থেকে জমা + বাকি গেছে;
 //        হাতে পেয়েছি = বিক্রি থেকে জমা + বাকি আদায় (পুরনো বাকির জমা)।
 const salesCollected=money(rev.reduce((t,e)=>t+paidOf(e),0));
 const bakiCollected=money(list.filter(e=>e.isCustomerPayment&&!e.isOwnerRepayment&&!e.deletedAt).reduce((t,e)=>t+paidOf(e),0));
 const personWithdrawn=money(list.filter(isWithdrawal).reduce((t,e)=>t+money(e.amount),0));
 const personRepaid=money(list.filter(isRepayment).reduce((t,e)=>t+paidOf(e),0));
 const payableAdded=money(list.filter(isPayable).reduce((t,e)=>t+money(e.amount),0));
 const payablePaid=money(list.filter(isPayablePayment).reduce((t,e)=>t+paidOf(e),0));
 // দিনের ক্যাশ থাকে = হাতে পেয়েছি − খরচ দেওয়া − ব্যবসা থেকে নেওয়া + ফেরত জমা।
 // নেওয়া/ফেরত শুধু ক্যাশ আর পাওনার মধ্যে যোগ-বিয়োগ হয়।
 const cashLeft=money(collected-expensePaid-personWithdrawn+personRepaid-payablePaid); // দেনা পরিশোধেই ক্যাশ কমে
 return{income:sales,sales,collected,expense,expensePaid,cashLeft,bakiGeche,salesCollected,bakiCollected,personWithdrawn,personRepaid,payableAdded,payablePaid,ownerWithdrawn:personWithdrawn,ownerRepaid:personRepaid,
  count:rev.length+exp.length,entryCount:list.filter(e=>!e.deletedAt).length,byCat,expByCat};
}
const inRange=(e,from,to)=>(!from||e.date>=from)&&(!to||e.date<=to);

// ---- Baki khata: due is DERIVED from live entries, never a drifting counter ----
// due = openingDue + sum(entry due) - sum(baki-joma payments) - write-offs.
// Full-receive tick entries have dueAmount 0, so they never enter baki.
// Payment entries are cash collection only (isCustomerPayment), not new sales.
const entryDueOf=e=>{
 if(!e||e.deletedAt||e.isOwnerRepayment||e.isPayable||e.isPayablePayment)return 0; // দেনা বাকির হিসাবে ঢুকবে না, আলাদা
 if(e.isOwnerWithdrawal)return money(e.amount); // নেওয়া পুরা টাকাই ওই নামে পাওনা
 if(e.isCustomerPayment||e.type!=='income'||e.fullyReceived)return 0;
 return money(e.dueAmount!==undefined&&e.dueAmount!==null?e.dueAmount:Math.max(0,money(e.amount)-paidOf(e)));};
const custMatch=(c,e,allIds)=>e.customerId===c.id||(!e.customerId&&!!e.customerName&&normCustName(e.customerName)===normCustName(c.name)&&(!e.customerPhone||!normBdPhone(c.phone)||normBdPhone(e.customerPhone)===normBdPhone(c.phone)));
const byDateAsc=(a,b)=>String(a.date).localeCompare(String(b.date))||String(a.savedAt||a.createdAt||'').localeCompare(String(b.savedAt||b.createdAt||''));
function customerDueCalc(c,list,allIds){
 const mine=list.filter(e=>!e.deletedAt&&custMatch(c,e,allIds));
 const sales=mine.filter(isRevenue), pays=mine.filter(e=>e.isCustomerPayment).sort(byDateAsc);
 const dueEntries=mine.filter(e=>entryDueOf(e)>0).sort(byDateAsc); // বিক্রির বাকি + ব্যবসা থেকে নেওয়া
 const entryDue=money(dueEntries.reduce((t,e)=>t+entryDueOf(e),0));
 const collected=money(pays.reduce((t,e)=>t+paidOf(e),0));
 const writeOffTotal=money((c.writeOffs||[]).reduce((t,w)=>t+money(w.amount),0));
 // Legacy/manual due with no entry behind it is preserved once as openingDue.
 const openingDue=c.openingDue!==undefined&&c.openingDue!==null?money(c.openingDue)
  :money(money(c.dueAmount||0)-(entryDue-collected-writeOffTotal));
 const raw=money(openingDue+entryDue-collected-writeOffTotal);
 const dueAmount=Math.max(0,raw), advance=Math.max(0,money(-raw));
 // FIFO: joma/write-off/negative-opening credits clear the oldest due first.
 let credit=money(collected+writeOffTotal+Math.max(0,-openingDue));
 const items=[];
 if(openingDue>0)items.push({id:'opening',date:(c.openingDueDate||c.lastDueDate||String(c.createdAt||'').slice(0,10)||todayStr()),
  category:'শুরুর বাকি',amount:openingDue,paidAmount:0,dueAmount:openingDue,note:'আগের হিসাব থেকে',isOpening:true});
 dueEntries.forEach(e=>items.push({id:e.id,txnId:e.txnId||'',date:e.date,savedAt:e.savedAt||e.createdAt||null,
  category:e.category,amount:money(e.grossAmount??e.amount),salesAmount:e.isOwnerWithdrawal?0:money(e.amount),
  paidAmount:e.isOwnerWithdrawal?0:paidOf(e),isOwnerWithdrawal:!!e.isOwnerWithdrawal,personName:e.personName||e.customerName||'',
  dueAmount:entryDueOf(e),waivedAmount:money(e.waivedAmount||0),note:e.note||'',operator:e.operator||'',
  quantity:e.quantity||null,rate:e.rate||null,paymentMethod:e.paymentMethod||'নগদ'}));
 items.sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.savedAt||'').localeCompare(String(b.savedAt||'')));
 items.forEach(it=>{const used=Math.min(credit,it.dueAmount);it.allocated=money(used);
  it.remaining=money(it.dueAmount-used);credit=money(credit-used);
  it.ageDays=Math.max(0,Math.floor((Date.parse(todayStr())-Date.parse(it.date))/864e5));});
 const remainingItems=items.filter(x=>x.remaining>0);
 const aging={'০-৭ দিন':0,'৮-৩০ দিন':0,'৩১-৯০ দিন':0,'৯০+ দিন':0};
 remainingItems.forEach(it=>{const k=it.ageDays<=7?'০-৭ দিন':it.ageDays<=30?'৮-৩০ দিন':it.ageDays<=90?'৩১-৯০ দিন':'৯০+ দিন';
  aging[k]=money(aging[k]+it.remaining);});
 const oldest=remainingItems[0]||null;
 const payableTotal=money(mine.filter(isPayable).reduce((t,e)=>t+money(e.amount),0));
 const payablePaidTotal=money(mine.filter(isPayablePayment).reduce((t,e)=>t+paidOf(e),0));
 const payableDue=Math.max(0,money(payableTotal-payablePaidTotal));
 const purchases=money(sales.reduce((t,e)=>t+money(e.amount),0));
 const paidAtSale=money(sales.reduce((t,e)=>t+paidOf(e),0));
 return{mine,sales,pays,dueEntries:items,remainingItems,entryDue,collected,writeOffTotal,openingDue,
  dueAmount,advance,aging,oldestDueDate:oldest?oldest.date:'',
  lastDueDate:dueEntries.length?dueEntries[dueEntries.length-1].date:(openingDue>0?(c.lastDueDate||''):'' ),
  ageDays:oldest?oldest.ageDays:null,
  ageBucket:!oldest?'—':oldest.ageDays<=7?'০-৭ দিন':oldest.ageDays<=30?'৮-৩০ দিন':oldest.ageDays<=90?'৩১-৯০ দিন':'৯০+ দিন',
  totalPurchases:purchases,paidAtSale,totalPaid:money(paidAtSale+collected),
  personWithdrawn:money(mine.filter(isWithdrawal).reduce((t,e)=>t+money(e.amount),0)),
  personRepaid:money(mine.filter(isRepayment).reduce((t,e)=>t+paidOf(e),0)),
  withdrawalOutstanding:money(items.filter(x=>x.isOwnerWithdrawal).reduce((t,x)=>t+x.remaining,0)),
  payableTotal,payablePaidTotal,payableDue};
}
const normCustName=v=>str(v,80).trim().replace(/\s+/g,' ').toLowerCase();
const custKey=c=>{const ph=normBdPhone(c&&c.phone);return ph&&normCustName(c&&c.name)?normCustName(c.name)+'|'+ph:'';};
let _mergingCustomers=false;
async function mergeDuplicateCustomers(){ // same name + same mobile = ONE khata
 if(_mergingCustomers)return;_mergingCustomers=true;
 try{
  const custs=await customers.list(),groups=new Map();
  custs.forEach(c=>{const k=custKey(c);if(!k)return;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c);});
  for(const group of groups.values()){
   if(group.length<2)continue;
   group.sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
   const keeper=group[0],dups=group.slice(1),dupIds=new Set(dups.map(c=>c.id));
   const live=await liveEntries(),allIds=new Set(custs.map(c=>c.id));
   let openingDue=0;const writeOffs=[],payments=[];
   for(const c of group){
    openingDue=money(openingDue+(c.openingDue!==undefined&&c.openingDue!==null?money(c.openingDue)
      :customerDueCalc(c,live,allIds).openingDue));
    writeOffs.push(...(c.writeOffs||[]));payments.push(...(c.payments||[]));}
   const all=await allEntries();
   for(const e of all){
    const byId=dupIds.has(e.customerId);
    const byNamePhone=!e.customerId&&normCustName(e.customerName)===normCustName(keeper.name)
      &&(!e.customerPhone||normBdPhone(e.customerPhone)===normBdPhone(keeper.phone));
    if(byId||byNamePhone)await entries.update(e.id,{customerId:keeper.id,customerName:keeper.name,customerPhone:normBdPhone(keeper.phone)||e.customerPhone||''});}
   const firstNonEmpty=f=>{for(const c of group)if(str(c[f]))return c[f];return keeper[f]||'';};
   const maxNum=f=>Math.max(0,...group.map(c=>money(c[f]||0)));
   const earliest=f=>group.map(c=>c[f]||'').filter(validDate).sort()[0]||keeper[f]||'';
   await customers.update(keeper.id,{openingDue,writeOffs,payments,
    address:firstNonEmpty('address'),note:firstNonEmpty('note'),photo:firstNonEmpty('photo'),
    whatsapp:firstNonEmpty('whatsapp'),messenger:firstNonEmpty('messenger'),
    khataNote:firstNonEmpty('khataNote'),creditLimit:maxNum('creditLimit'),
    promiseDate:earliest('promiseDate'),openingDueDate:earliest('openingDueDate'),
    lastDueDate:group.map(c=>c.lastDueDate||'').sort().pop()||keeper.lastDueDate||''});
   for(const d of dups)await customers.remove(d.id);
   await logHistory('গ্রাহক খাতা এক করা','customer',keeper.id,
    `${keeper.name} ${normBdPhone(keeper.phone)||''} — একই নাম+মোবাইলের ${group.length}টা খাতা এক করা হয়েছে`,
    {operator:'system'});
  }
 }finally{_mergingCustomers=false;}}
async function findCustomerMerged(id){ // resolve an id that may have been merged away
 const before=await customers.get(id);if(!before)return null;
 const key=custKey(before);await mergeDuplicateCustomers();
 return await customers.get(id)||(key?(await customers.list()).find(c=>custKey(c)===key):null)||null;}
async function syncCustomerDue(c,list,allIds){
 if(!c)return null;
 const calc=customerDueCalc(c,list||await liveEntries(),allIds);
 const patch={dueAmount:calc.dueAmount,payableAmount:calc.payableDue,openingDue:calc.openingDue,
  lastDueDate:calc.lastDueDate||c.lastDueDate||'',oldestDueDate:calc.oldestDueDate};
 const changed=Object.keys(patch).some(k=>String(c[k]??'')!==String(patch[k]??''));
 const saved=changed?await customers.update(c.id,patch):c;
 return{customer:{...saved,...patch},calc};
}
async function syncedCustomers(list){
 await mergeDuplicateCustomers();
 const custs=await customers.list(),entriesList=list||await liveEntries();
 const allIds=new Set(custs.map(c=>c.id)),out=[];
 for(const c of custs){const r=await syncCustomerDue(c,entriesList,allIds);
  out.push({...r.customer,totalPurchases:r.calc.totalPurchases,paidAtSale:r.calc.paidAtSale,
   collectedDue:r.calc.collected,totalPaid:r.calc.totalPaid,entryDue:r.calc.entryDue,
   writeOffTotal:r.calc.writeOffTotal,advance:r.calc.advance,aging:r.calc.aging,
   personWithdrawn:r.calc.personWithdrawn,personRepaid:r.calc.personRepaid,withdrawalOutstanding:r.calc.withdrawalOutstanding,
   payableTotal:r.calc.payableTotal,payablePaidTotal:r.calc.payablePaidTotal,payableDue:r.calc.payableDue,
   dueEntries:r.calc.dueEntries,remainingDueEntries:r.calc.remainingItems,
   ageDays:r.calc.ageDays,ageBucket:r.calc.ageBucket});}
 return out.sort((a,b)=>(b.dueAmount||0)-(a.dueAmount||0));
}
async function syncCustomerByRef(ref){
 if(!ref||(!ref.customerId&&!ref.customerName))return;
 await mergeDuplicateCustomers();
 const custs=await customers.list(),allIds=new Set(custs.map(c=>c.id));
 const c=custs.find(x=>x.id===ref.customerId)
  ||custs.find(x=>custKey(x)&&custKey(x)===custKey({name:ref.customerName,phone:ref.customerPhone}))
  ||custs.find(x=>normCustName(x.name)===normCustName(ref.customerName)&&(!ref.customerPhone||!normBdPhone(x.phone)||normBdPhone(x.phone)===normBdPhone(ref.customerPhone)));
 if(c)await syncCustomerDue(c,await liveEntries(),allIds);
}

async function unmatchedDueCalc(list,custs){
 const matched=new Set();custs.forEach(c=>(c.dueEntries||[]).forEach(it=>{if(it.id&&it.id!=='opening')matched.add(it.id);}));
 const custIds=new Set(custs.map(c=>c.id));
 const refKey=e=>e.customerId||(normCustName(e.customerName)+'|'+(normBdPhone(e.customerPhone)||''));
 const groups=new Map();
 list.forEach(e=>{
  if(entryDueOf(e)>0&&!matched.has(e.id)){const k=refKey(e);if(!groups.has(k))groups.set(k,{dues:[],credit:0});groups.get(k).dues.push(e);}
  if(e.isCustomerPayment&&!custIds.has(e.customerId)){const k=refKey(e);if(!groups.has(k))groups.set(k,{dues:[],credit:0});groups.get(k).credit=money(groups.get(k).credit+paidOf(e));}});
 let total=0;const byDate={},names=new Set();
 groups.forEach(g=>{let credit=g.credit;g.dues.sort(byDateAsc).forEach(e=>{
  const used=Math.min(credit,entryDueOf(e));credit=money(credit-used);
  const rem=money(entryDueOf(e)-used);
  if(rem>0){total=money(total+rem);byDate[e.date]=money((byDate[e.date]||0)+rem);names.add(normCustName(e.customerName)||e.id);}});});
 return{total,byDate,count:names.size};}
// ---- ব্যবসা থেকে টাকা নেওয়া: প্রতিটা login user এর আলাদা পাওনা account ----
// খাতা withdrawalUsername দিয়ে বাঁধা, তাই একই নামের গ্রাহকের বাকির সাথে মিশবে না।
async function loginUserAccounts(){
 const db=(await users.list()).filter(u=>!u.disabled)
  .map(u=>({id:u.id,username:String(u.username||'').toLowerCase(),name:u.name||u.username,role:u.role==='admin'?'admin':'user'}))
  .filter(u=>u.username&&u.username!==adminUsername());
 const list=adminPassword()?[{id:'env-admin',username:adminUsername(),name:adminDisplayName(),role:'admin'},...db]:db;
 return list;
}
async function withdrawalUserAccounts(custViews){
 const views=custViews||await syncedCustomers();
 const accounts=await loginUserAccounts();
 return accounts.map(a=>{
  const c=views.find(x=>x.isWithdrawalKhata&&((x.withdrawalUserId&&x.withdrawalUserId===a.id)||(!x.withdrawalUserId&&String(x.withdrawalUsername||'').toLowerCase()===a.username)));
  return{...a,customerId:c?c.id:null,
   dueAmount:c?money(c.dueAmount||0):0,
   personWithdrawn:c?money(c.personWithdrawn||0):0,
   personRepaid:c?money(c.personRepaid||0):0,
   withdrawalOutstanding:c?money(c.withdrawalOutstanding||0):0};
 });
}
async function resolveWithdrawalAccount(req,create){
 const accounts=await loginUserAccounts();
 let username=str(req.body.username||req.body.withdrawalUsername||'',40).toLowerCase();
 if(username==='shamim')username=adminUsername();
 if(!username)username=str(req.user&&req.user.username||'',40).toLowerCase();
 const account=accounts.find(a=>a.username===username);
 if(!account)return{error:'যে টাকা নিলো, তার login user নামটা বেছে নাও'};
 await mergeDuplicateCustomers();
 let c=(await customers.list()).find(x=>x.isWithdrawalKhata&&((x.withdrawalUserId&&x.withdrawalUserId===account.id)||(!x.withdrawalUserId&&String(x.withdrawalUsername||'').toLowerCase()===username)));
 if(!c&&!create)return{error:account.name+' এর পাওনা account এ এখনো কোনো টাকা নেওয়া নাই'};
 if(!c)c=await customers.add({name:account.name,phone:'',address:'',dueAmount:0,openingDue:0,
  note:'Login user এর টাকা নেওয়ার পাওনা account',payments:[],lastDueDate:'',
  isWithdrawalKhata:true,withdrawalUsername:username,withdrawalUserId:account.id});
 else if(c.name!==account.name||c.withdrawalUserId!==account.id||c.withdrawalUsername!==username)c=await customers.update(c.id,{name:account.name,withdrawalUserId:account.id,withdrawalUsername:username});
 return{account,customer:c};
}


// v123 legacy identity migration: map a display name/username to a user ID
// only when exactly one login account matches. Ambiguous names stay unmapped
// and staff cannot edit/delete them by name alone.
async function migrateOperatorIds(){
 try{
  const accounts=await loginUserAccounts();
  const byName=new Map(),byUsername=new Map();
  for(const a of accounts){
   const n=String(a.name||'').trim().toLowerCase();
   if(n)byName.set(n,[...(byName.get(n)||[]),a]);
   byUsername.set(String(a.username||'').toLowerCase(),a);}
  const resolve=v=>{
   const x=String(v||'').trim().toLowerCase();if(!x)return'';
   if(byUsername.has(x))return byUsername.get(x).id;
   const m=byName.get(x)||[];return m.length===1?m[0].id:'';};
  for(const e of await entries.list()){
   const patch={};
   if(!e.operatorId&&resolve(e.operator))patch.operatorId=resolve(e.operator);
   if(!e.lastEditedById&&resolve(e.lastEditedBy))patch.lastEditedById=resolve(e.lastEditedBy);
   if(!e.deletedById&&resolve(e.deletedBy))patch.deletedById=resolve(e.deletedBy);
   if(e.isWithdrawalKhata||e.withdrawalUsername){
    const a=byUsername.get(String(e.withdrawalUsername||'').toLowerCase());
    if(a&&!e.withdrawalUserId)patch.withdrawalUserId=a.id;}
   if(Object.keys(patch).length)await entries.update(e.id,patch);}
  for(const h of await history.list())
   if(!h.operatorId&&resolve(h.operator))await history.update(h.id,{operatorId:resolve(h.operator)});
  for(const c of await customers.list()){
   const patch={};
   if(!c.createdById&&resolve(c.createdBy))patch.createdById=resolve(c.createdBy);
   if(c.isWithdrawalKhata&&!c.withdrawalUserId){
    const a=byUsername.get(String(c.withdrawalUsername||'').toLowerCase());
    if(a)patch.withdrawalUserId=a.id;}
   if(Object.keys(patch).length)await customers.update(c.id,patch);}
 }catch(e){console.warn('operator ID migration:',e.message);}
}

// Health check: শুধু ok, ভিতরের সংখ্যা/তথ্য বাইরে যাবে না
app.get('/api/health',async(req,res)=>{try{await _dbReady}catch{}
 if(dbError)return res.status(503).json({ok:false,error:dbError,version:APP_VERSION});
 res.json({ok:true,version:APP_VERSION,storage:usingMongo?'mongodb':'demo'});});
app.use('/api',async(req,res,next)=>{try{await _dbReady}catch{}
 if(dbError&&req.path!=='/health')return res.status(503).json({error:dbError});
 next()});

// v111 direct chat: statement image gets an unguessable 7-day link inside the
// prefilled WhatsApp/Messenger message. No share sheet, no public listing;
// only the random token in that customer's chat can open the image.
const statementTokenHash=t=>crypto.createHash('sha256').update(String(t||'')).digest('hex');
app.get(['/statement/:token.png','/statement/:token.jpg'],async(req,res)=>{
 try{await _dbReady}catch{}
 const token=String(req.params.token||'');
 if(!/^[A-Za-z0-9_-]{32,80}$/.test(token))return res.status(404).send('Not found');
 const hash=statementTokenHash(token);
 const share=usingMongo?await models.StatementShare.findOne({tokenHash:hash}).then(d=>d&&norm(d))
  :(await statementShares.list()).find(x=>x.tokenHash===hash);
 if(!share||!share.image||new Date(share.expiresAt).getTime()<=Date.now()){
  if(share)await statementShares.remove(share.id);
  return res.status(404).send('Statement link expired');}
 const isJpg=String(share.image).startsWith('data:image/jpeg');
 const buf=Buffer.from(String(share.image).replace(/^data:image\/(png|jpeg);base64,/,''),'base64');
 res.setHeader('Content-Type',isJpg?'image/jpeg':'image/png');
 res.setHeader('Content-Disposition','inline; filename="statement.'+(isJpg?'jpg':'png')+'"');
 res.setHeader('Cache-Control','public, max-age=3600');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 return res.end(buf);});


// v113: statement page with OG tags so Messenger/WhatsApp show the photo
// preview beside the link in chat; the .png route above serves the image.
app.get('/statement/:token',async(req,res)=>{
 try{await _dbReady}catch{}
 const token=String(req.params.token||'');
 if(!/^[A-Za-z0-9_-]{32,80}$/.test(token))return res.status(404).send('Not found');
 const hash=statementTokenHash(token);
 const share=usingMongo?await models.StatementShare.findOne({tokenHash:hash}).then(d=>d&&norm(d))
  :(await statementShares.list()).find(x=>x.tokenHash===hash);
 if(!share||!share.image||new Date(share.expiresAt).getTime()<=Date.now())
  return res.status(404).send('Statement link expired');
 const base=req.protocol+'://'+req.get('host');
 const isJpg=String(share.image).startsWith('data:image/jpeg');
 const img=base+'/statement/'+token+(isJpg?'.jpg':'.png');
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('Cache-Control','public, max-age=3600');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 const shopNm=await getSetting('shopName','DIGITAL POINT');
 return res.send('<!doctype html><html lang="bn"><head><meta charset="utf-8">'
  +'<meta name="viewport" content="width=device-width,initial-scale=1">'
  +'<title>বাকির স্টেটমেন্ট</title>'
  +'<meta property="og:type" content="website">'
  +'<meta property="og:title" content="বাকির স্টেটমেন্ট">'
  +'<meta property="og:description" content="'+escHtml(shopNm)+' থেকে আপনার বাকির স্টেটমেন্ট">'
  +'<meta property="og:url" content="'+escHtml(base+'/statement/'+token)+'">'
  +'<meta property="og:image" content="'+escHtml(img)+'">'
  +'<meta property="og:image:secure_url" content="'+escHtml(img)+'">'
  +'<meta property="og:image:type" content="'+(String(share.image).startsWith('data:image/jpeg')?'image/jpeg':'image/png')+'">'
  +'<meta property="og:image:width" content="720">'
  +'<meta property="og:image:height" content="660">'
  +'<meta property="og:image:alt" content="বাকির স্টেটমেন্ট">'
  +'<meta name="twitter:card" content="summary_large_image">'
  +'<meta name="twitter:image" content="'+escHtml(img)+'">'
  +'</head><body style="margin:0;background:#eef0f7;font-family:sans-serif">'
  +'<img src="'+escHtml(img)+'" alt="স্টেটমেন্ট" style="display:block;width:100%;max-width:720px;margin:0 auto">'
  +'</body></html>');});

// ---- Auth routes (only these two are public) ----
const loginAttempts=new Map(); // key -> {count,until}
const DUMMY_HASH=hashPassword(crypto.randomBytes(16).toString('hex')); // timing equaliser
app.get('/api/auth/users',async(req,res)=>{
 const list=(await users.list()).filter(u=>!u.disabled)
  .map(u=>({username:u.username,name:u.name||u.username}));
 // মালিক সবার আগে, নাম SHAMIM (username ভিতরে admin)
 const rest=list.filter(u=>u.username!==adminUsername());
 if(adminPassword())rest.unshift({username:adminUsername(),name:adminDisplayName()});
 return res.json(rest);
});
app.post('/api/auth/login',async(req,res)=>{
 let username=str(req.body.username,40).toLowerCase();const password=String(req.body.password||'').slice(0,200);
 if(username==='shamim')username=adminUsername(); // SHAMIM নামেও মালিকের লগইন চলবে
 if(!username||!password)return res.status(400).json({error:'নাম বেছে পাসওয়ার্ড দাও'});
 const key=req.ip+'|'+username,now=Date.now();
 if(loginAttempts.size>5000)for(const[k,v]of loginAttempts)if(v.until<now&&v.count<10)loginAttempts.delete(k);
 const att=loginAttempts.get(key);
 if(att&&att.until>now&&att.count>=10)
  return res.status(429).json({error:'অনেকবার ভুল পাসওয়ার্ড, ১৫ মিনিট পর আবার চেষ্টা করো'});
 const fail=async()=>{const a=loginAttempts.get(key)||{count:0,until:0};
  a.count++;if(a.count>=10)a.until=now+15*60*1000;loginAttempts.set(key,a);
  await logHistory('লগইন ব্যর্থ','user','',username,{operator:username});
  return res.status(401).json({error:'ভুল পাসওয়ার্ড'});};
 let user=null;
 if(username===adminUsername()&&adminPassword()&&safeEqual(password,adminPassword())){
  user={id:'env-admin',username,name:adminDisplayName(),role:'admin',disabled:false,tokenVersion:Number(await getSetting('adminTokenVersion',0))||0};
 }else{
  const u=await findUserByUsername(username);
  // Always run scrypt (dummy hash if no such user) so timing cannot
  // reveal whether a username exists / is the env admin.
  const pwOk=verifyPassword(password,u&&!u.disabled?u.passwordHash:DUMMY_HASH);
  if(!u||u.disabled||!pwOk)return fail();
  user={...publicUser(u),tokenVersion:u.tokenVersion||0};
  await users.update(u.id,{lastLoginAt:new Date()});
 }
 loginAttempts.delete(key);
 await logHistory('লগইন','user',user.id,`${user.username} (${user.role})`,
  {operator:user.name||user.username,operatorId:user.id});
 const token=makeToken(user);
 res.setHeader('Set-Cookie','dokanSession='+encodeURIComponent(token)+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(SESSION_MS/1000)+(req.secure?'; Secure':''));
 res.json({ok:true,token,user:publicUser(user),expiresInDays:7});
});
// Everything else under /api requires login
app.use('/api',async(req,res,next)=>{
 if(req.path==='/auth/users'||req.path==='/auth/login'||req.path==='/admin/drive/callback')return next();
 const user=await sessionUser(req);
 if(!user)return res.status(401).json({error:'আগে লগইন করো'});
 req.user=user;next();
});
app.get('/api/auth/me',(req,res)=>res.json({user:publicUser(req.user)}));
app.post('/api/auth/logout',async(req,res)=>{
 // Revoke this session server-side: copied tokens die at logout.
 if(req.user.id==='env-admin')await setSetting('adminTokenVersion',(Number(await getSetting('adminTokenVersion',0))||0)+1);
 else{const u=await users.get(req.user.id);if(u)await users.update(u.id,{tokenVersion:(u.tokenVersion||0)+1});}
 await logHistory('লগআউট','user',req.user.id,req.user.username,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.setHeader('Set-Cookie','dokanSession=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'+(req.secure?'; Secure':''));
 res.json({ok:true});});
app.get('/api/meta',async(req,res)=>{const c=await getControls();
 const svc=(await prices.list()).filter(x=>x.enabled!==false).map(x=>x.service).filter(Boolean);
 const incomeCats=[...new Set([...(svc.length?svc:INCOME_CATS),'অন্যান্য আয়',TOTAL_ENTRY_CAT])];
 const expSeen=[...new Set([...EXPENSE_CATS,...(await recurring.list()).map(x=>x.category).filter(Boolean),...(await liveEntries()).filter(e=>e.type==='expense').map(e=>e.category).filter(Boolean)])];
 res.json({incomeCats,expenseCats:expSeen,totalEntryCat:TOTAL_ENTRY_CAT,paymentMethods:METHODS,entryPaymentMethods:ENTRY_METHODS,
 storage:usingMongo?'MongoDB Atlas':'Demo (memory)',pinRequired:false,version:APP_VERSION,user:publicUser(req.user),adminName:adminDisplayName(),
 operators:c.operators,lockEdit:c.lockEdit,lockDelete:c.lockDelete,requireDeleteNote:c.requireDeleteNote,
 maxDiscountPct:c.maxDiscountPct,adminConfigured:!!adminPassword()});});
const PROFILE_KEYS=['shopName','ownerName','phone','address','logo','currency','dateFormat','monthlyGoal'];
app.get('/api/settings',async(req,res)=>{
 const o={monthlyGoal:await getSetting('monthlyGoal',30000),shopName:await getSetting('shopName','দোকান হিসাব'),
  ownerName:await getSetting('ownerName',''),phone:await getSetting('phone',''),address:await getSetting('address',''),
  logo:await getSetting('logo',''),currency:await getSetting('currency','৳'),dateFormat:await getSetting('dateFormat','YYYY-MM-DD'),
  lastBackupAt:await getSetting('lastBackupAt',''),pinSet:false};
 res.json(o);
});
app.put('/api/settings',requireAdmin,async(req,res)=>{
 if(req.body.logo!==undefined&&req.body.logo!==''
   &&!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(String(req.body.logo)))
  return res.status(400).json({error:'লোগো শুধু ছবি (PNG/JPG/WebP/GIF) হতে পারবে'});
 if(req.body.dateFormat!==undefined&&!['YYYY-MM-DD','DD/MM/YYYY'].includes(req.body.dateFormat))
  return res.status(400).json({error:'তারিখের ফরম্যাট ঠিক নাই'});
 for(const k of PROFILE_KEYS)if(req.body[k]!==undefined)
   await setSetting(k,k==='monthlyGoal'?Math.max(0,money(req.body[k])):str(req.body[k],k==='logo'?200000:200));
 await logHistory('সেটিংস','settings','','profile updated',{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true});
});

// Entries / transactions
app.get('/api/entries',async(req,res)=>{
 let list=await liveEntries();
 const from=qstr(req.query.from,10),to=qstr(req.query.to,10),type=qstr(req.query.type,20),
  category=qstr(req.query.category,80),q=qstr(req.query.q,80),status=qstr(req.query.status,20),method=qstr(req.query.method,20);
 list=list.filter(e=>inRange(e,from,to));
 if(type)list=list.filter(e=>e.type===type);
 if(category)list=list.filter(e=>e.category===category);
 if(method)list=list.filter(e=>(e.paymentMethod||'নগদ')===method);
 if(status)list=list.filter(e=>(e.paymentStatus||(paidOf(e)>=money(e.amount)?'paid':'due'))===status);
 if(q){const s=q.toLowerCase();list=list.filter(e=>JSON.stringify({...e,customerPhone:''}).toLowerCase().includes(s));}
 const vp=await canViewProfit(req);
 res.json(list.slice(0,1000).map(e=>vp?maskEntryPhone(e):stripCost(maskEntryPhone(e))));
});
function validateEntry(b){
 const isTotal=b.isTotalEntry===true||b.isTotalEntry==='true'||str(b.category,80)===TOTAL_ENTRY_CAT;
 const isExpense=!isTotal&&b.type==='expense'; // simple expense: reason + amount only
 const qty=(isTotal||isExpense)?0:money(b.quantity),rate=(isTotal||isExpense)?0:money(b.rate);
 if(qty<0||rate<0||qty>1000000||rate>MAX_MONEY)return{error:'পরিমাণ/রেট ঠিক নাই'};
 if(b.costAmount!==undefined&&b.costAmount!==''&&(money(b.costAmount)<0||money(b.costAmount)>MAX_MONEY))return{error:'খরচের পরিমাণ ঠিক নাই'};
 const amount=money(b.amount)>0?money(b.amount):money(qty*rate);
 if(!isTotal&&!['income','expense'].includes(b.type))return{error:'ধরন ঠিক নাই'};
 if(!(amount>0)||amount>MAX_MONEY)return{error:'পরিমাণ ঠিক নাই'};
 const dateFrom=isTotal?(validDate(b.dateFrom)?b.dateFrom:(validDate(b.date)?b.date:'')):'';
 const dateTo=isTotal?(validDate(b.dateTo)?b.dateTo:(validDate(b.date)?b.date:'')):'';
 if(isTotal&&(!dateFrom||!dateTo))return{error:'মোট বিক্রির তারিখের range দাও (থেকে / পর্যন্ত)'};
 if(isTotal&&dateFrom>dateTo)return{error:'শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না'};
 const date=isTotal?dateTo:b.date;
 if(!validDate(date))return{error:'তারিখ ঠিক নাই'};
 if(isFutureDate(date)||isFutureDate(dateFrom))return{error:futureErr};
 const isBakiMethod=b.paymentMethod===BAKI_METHOD;
 if(isBakiMethod&&(isTotal||isExpense))return{error:'বাকি মাধ্যম শুধু আয়ের হিসাবে হবে'};
 let paid=isBakiMethod?0:(isTotal||isExpense)?amount:(b.paidAmount===undefined||b.paidAmount==='' ? amount : money(b.paidAmount));
 if(paid<0||paid>amount)return{error:'জমা মোটের বেশি হতে পারবে না'};
 const fullyReceived=!isBakiMethod&&!isTotal&&b.type==='income'&&(b.fullyReceived===true||b.fullyReceived==='true'||b.fullyReceived==='on');
 const grossAmount=amount, waivedAmount=fullyReceived?money(amount-paid):0;
 const effAmount=fullyReceived?paid:amount; // tick: sales/cash count only received, rest is discount, never baki
 const customerName=(isTotal||isExpense)?'':str(b.customerName,80), customerId=(isTotal||isExpense)?'':str(b.customerId,80);
 // Mobile is OPTIONAL for baki: empty is fine (add later from khata edit).
 // A masked number (019****466 from customer lists) or a known customerId
 // must never block the entry — the real number is derived from the khata.
 const rawPhone=str(b.customerPhone,24);
 const customerPhone=(isTotal||isExpense||customerId||rawPhone.includes('*'))?'':normBdPhone(rawPhone);
 if(customerPhone===null)return{error:'মোবাইল নম্বর ঠিক নাই, 01 দিয়ে ১১ ডিজিটের নম্বর দাও'};
 const contact=(isTotal||isExpense)?{whatsapp:'',messenger:''}:contactFields({whatsapp:b.customerWhatsapp,messenger:b.customerMessenger});
 if(contact.error)return{error:contact.error};
 if(!isTotal&&b.type==='income'&&!fullyReceived&&money(amount-paid)>0&&!customerName&&!customerId)
  return{error:isBakiMethod?'বাকি মাধ্যমে গ্রাহক বেছে নাও, অথবা নতুন গ্রাহকের নাম দাও':'বাকি থাকলে গ্রাহক বেছে নাও, অথবা নতুন গ্রাহকের নাম দাও'};
 const method=ENTRY_METHODS.includes(b.paymentMethod)?b.paymentMethod:'নগদ';
 return{value:{type:isTotal?'income':b.type,category:isTotal?TOTAL_ENTRY_CAT:(str(b.category,80)||'অন্যান্য'),amount:effAmount,paidAmount:paid,
  grossAmount,waivedAmount:waivedAmount||undefined,fullyReceived,
  dueAmount:fullyReceived?0:money(amount-paid),paymentStatus:fullyReceived||paid>=amount?'paid':paid>0?'partial':'due',
  quantity:qty||null,rate:rate||null,costAmount:(isTotal||isExpense)?null:(money(b.costAmount)||null),
  note:str(b.note),customerName,customerId,customerPhone,customerWhatsapp:contact.whatsapp,customerMessenger:contact.messenger,
  serviceId:(isTotal||isExpense)?'':str(b.serviceId,80),paymentMethod:method,date,operator:'',
  isTotalEntry:isTotal,dateFrom:dateFrom||undefined,dateTo:dateTo||undefined}};
}
async function discountCheck(req,res,v){
 const list=money(Math.max((v.quantity||0)*(v.rate||0),v.fullyReceived?(v.grossAmount||0):0));
 const discount=list>v.amount?money(list-v.amount):money(v.waivedAmount||0);
 const pct=list>0?discount/list*100:0;
 const c=await getControls();
 if(v.type==='income'&&pct>c.maxDiscountPct&&!isAdminReq(req)){
  res.status(403).json({error:`🔒 ${Math.round(pct)}% ছাড় দেওয়া যাবে না, সর্বোচ্চ ${c.maxDiscountPct}% (অ্যাডমিন ঠিক করতে পারবে)`});
  return null;}
 return{listAmount:list||undefined,discountAmount:discount||undefined};
}
async function resolveEntryCustomer(v){
 if(v.isTotalEntry||(!v.customerId&&!v.customerName))return{customer:null};
 await mergeDuplicateCustomers();
 const custs=await customers.list();let c=null;
 if(v.customerId)c=custs.find(x=>x.id===v.customerId);
 if(!c&&v.customerName&&v.customerPhone) // same name + same mobile = existing khata, baki adds there
  c=custs.find(x=>custKey(x)===custKey({name:v.customerName,phone:v.customerPhone}));
 if(!c&&v.customerName&&!v.customerPhone)
  c=custs.find(x=>normCustName(x.name)===normCustName(v.customerName)&&!normBdPhone(x.phone));
 if(!c&&v.customerId&&!v.customerName)return{error:'বেছে নেওয়া গ্রাহক পাওয়া যায় নাই, আবার বেছে নাও'};
 if(c&&c.isWithdrawalKhata)return{error:'আমাদের হিসাবের খাতায় বিক্রির বাকি উঠবে না'};
 if(!c)c=await customers.add({name:v.customerName,phone:v.customerPhone||'',whatsapp:v.customerWhatsapp||'',messenger:v.customerMessenger||'',address:'',dueAmount:0,openingDue:0,note:'',payments:[],lastDueDate:v.dueAmount>0?v.date:''});
 else{const patch={};if(v.customerPhone&&!normBdPhone(c.phone))patch.phone=v.customerPhone;
  if(v.customerWhatsapp)patch.whatsapp=v.customerWhatsapp;
  if(v.customerMessenger)patch.messenger=v.customerMessenger;
  if(Object.keys(patch).length)c=await customers.update(c.id,patch);}
 v.customerId=c.id;v.customerName=c.name;v.customerPhone=normBdPhone(c.phone)||v.customerPhone||'';
 return{customer:c};}
async function adjustCustomerDue(entry){await syncCustomerByRef(entry);} // derived sync, edit/delete/payment-safe
app.post('/api/entries',async(req,res)=>{
 const dup=await findIdempotentEntry(req,req.body);if(dup)return res.status(200).json(dup);
 const perm=await permFor(req);
 if(!perm.addEntry)return res.status(403).json({error:'🔒 হিসাব যোগের অনুমতি নাই, মালিকের কাছে চাও'});
 const v=validateEntry(req.body);if(v.error)return res.status(400).json({error:v.error});
 if(!await guardStaffPermission(req,res,{amount:v.value.grossAmount??v.value.amount,due:v.value.dueAmount}))return;
 const dc=await discountCheck(req,res,v.value);if(!dc)return;
 const rc=await resolveEntryCustomer(v.value);if(rc.error)return res.status(400).json({error:rc.error});
 if(v.value.type==='income'&&!await guardCreditLimit(req,res,rc.customer,v.value.dueAmount))return;
 v.value.operator=operatorOf(req);v.value.operatorId=operatorIdOf(req);
 await syncCustomerByRef(v.value); // lock legacy openingDue before this entry lands
 delete v.value.customerWhatsapp;delete v.value.customerMessenger; // connect তথ্য শুধু খাতার profile এ
 const savedAt=new Date();const e=await entries.add({...v.value,...dc,clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),editedCount:0,savedAt,createdAt:savedAt});
 await adjustCustomerDue(e); // tick/full-received has due 0, so nothing enters baki khata
 await logHistory(e.isTotalEntry?'মোট বিক্রি যোগ':'যোগ','entry',e.id,`${e.txnId} ${e.isTotalEntry?'[মোট বিক্রি '+e.dateFrom+' থেকে '+e.dateTo+'] ':''}${e.category} হিসাব ৳${e.grossAmount??e.amount} জমা/বিক্রি ৳${e.amount}${e.waivedAmount?' ছাড় ৳'+e.waivedAmount+' (সম্পূর্ণ রিসিভ, বাকি নাই)':e.dueAmount?' বাকি ৳'+e.dueAmount:''}${e.customerName?' গ্রাহক '+e.customerName+(e.customerPhone?' '+e.customerPhone:''):''}`,{operator:e.operator,operatorId:e.operatorId||'',after:snap(e)});
 res.status(201).json(e);
});
app.put('/api/entries/:id',async(req,res)=>{
 if(!await guardLock(req,res,'edit'))return;
 const old=await entries.get(req.params.id);
 if(!old||old.deletedAt)return res.status(404).json({error:'pawa jay ni'});
 if(!guardEntryWindow(req,res,old))return;
 if(old.isOwnerWithdrawal||old.isOwnerRepayment||old.isPayable||old.isPayablePayment){ // টাকা নেওয়া/ফেরত/দেনা edit: পরিমাণ/তারিখ/মাধ্যম/বিবরণ, বিক্রি/খরচ হবে না
  const amount=money(req.body.amount!==undefined?req.body.amount:old.amount);
  if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'পরিমাণ ঠিক নাই'}); if(req.body.date&&isFutureDate(req.body.date))return res.status(400).json({error:futureErr});
  if(!await guardStaffPermission(req,res,{amount,due:old.isOwnerWithdrawal?amount:0}))return;
  if(old.isOwnerRepayment||old.isPayablePayment){
   const custs0=await customers.list(),c0=custs0.find(x=>x.id===old.customerId);
   if(c0){const r0=await syncCustomerDue(c0,await liveEntries(),new Set(custs0.map(x=>x.id)));
    const cap=old.isPayablePayment?money(r0.calc.payableDue+money(old.amount)):money(r0.calc.dueAmount+money(old.amount));
    if(amount>cap)return res.status(400).json({error:old.isPayablePayment?'দেনার চেয়ে বেশি পরিশোধ দেওয়া যাবে না':'পাওনার চেয়ে বেশি ফেরত জমা দেওয়া যাবে না'});}}
  if(old.isPayable){
   const custs0=await customers.list(),c0=custs0.find(x=>x.id===old.customerId);
   if(c0){const r0=await syncCustomerDue(c0,await liveEntries(),new Set(custs0.map(x=>x.id)));
    if(money(r0.calc.payableTotal-money(old.amount)+amount)<r0.calc.payablePaidTotal)
     return res.status(400).json({error:'পরিশোধ হয়ে যাওয়া টাকার চেয়ে দেনা কমানো যাবে না'});}}
  const editor0=operatorOf(req);
  await syncCustomerByRef(old);
  const u0=await entries.update(req.params.id,{amount,paidAmount:old.isPayable?0:amount,
   dueAmount:old.isOwnerWithdrawal?amount:0,paymentStatus:(old.isOwnerWithdrawal||old.isPayable)?'due':'paid',
   date:validDate(req.body.date)?req.body.date:old.date,
   paymentMethod:METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:(old.paymentMethod||'নগদ'),
   note:req.body.note!==undefined?str(req.body.note):old.note,
   editedCount:(old.editedCount||0)+1,lastEditedBy:editor0,lastEditedById:operatorIdOf(req),lastEditedAt:new Date(),updatedAt:new Date()});
  await syncCustomerByRef(u0);
  await logHistory(old.isPayable?'দেনা ঠিক':old.isPayablePayment?'দেনা পরিশোধ ঠিক':old.isOwnerWithdrawal?'টাকা নেওয়া ঠিক':'ফেরত জমা ঠিক','entry',u0.id,
   `${old.personName||old.customerName||''} ৳${old.amount} → ৳${u0.amount}`,{operator:editor0,before:snap(old),after:snap(u0)});
  return res.json(u0);}
 if(old.isCustomerPayment){ // baki joma edit: amount/date/method/note only, never becomes a sale
  const amount=money(req.body.amount!==undefined?req.body.amount:old.amount);
  if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'জমার পরিমাণ ঠিক নাই'}); if(req.body.date&&isFutureDate(req.body.date))return res.status(400).json({error:futureErr});
  if(!await guardStaffPermission(req,res,{amount,due:0}))return;
  const custs0=await customers.list(),c0=custs0.find(x=>x.id===old.customerId)||custs0.find(x=>x.name===old.customerName);
  if(c0){const r0=await syncCustomerDue(c0,await liveEntries(),new Set(custs0.map(x=>x.id)));
   if(amount>money(r0.calc.dueAmount+money(old.amount)))return res.status(400).json({error:'বাকির চেয়ে বেশি জমা দেওয়া যাবে না'});}
  const editor0=operatorOf(req);
  const u0=await entries.update(req.params.id,{amount,paidAmount:amount,dueAmount:0,paymentStatus:'paid',
   date:validDate(req.body.date)?req.body.date:old.date,
   paymentMethod:METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:(old.paymentMethod||'নগদ'),
   note:req.body.note!==undefined?str(req.body.note):old.note,
   editedCount:(old.editedCount||0)+1,lastEditedBy:editor0,lastEditedById:operatorIdOf(req),lastEditedAt:new Date(),updatedAt:new Date()});
  await syncCustomerByRef(u0);
  await logHistory('বাকি জমা ঠিক','entry',u0.id,`${old.customerName||''} ৳${old.amount} → ৳${u0.amount}`,{operator:editor0,before:snap(old),after:snap(u0)});
  return res.json(u0);}
 const v=validateEntry({...old,...req.body,amount:req.body.amount!==undefined?req.body.amount:(old.grossAmount??old.amount)});if(v.error)return res.status(400).json({error:v.error});
 if(!await guardStaffPermission(req,res,{amount:v.value.grossAmount??v.value.amount,due:v.value.dueAmount}))return;
 const dc=await discountCheck(req,res,v.value);if(!dc)return;
 const rc=await resolveEntryCustomer(v.value);if(rc.error)return res.status(400).json({error:rc.error});
 if(v.value.type==='income'&&!await guardCreditLimit(req,res,rc.customer,v.value.dueAmount,
   rc.customer&&old.customerId===rc.customer.id?money(old.dueAmount||0):0))return;
 const editor=operatorOf(req);
 delete v.value.customerWhatsapp;delete v.value.customerMessenger;
 await syncCustomerByRef(old);await syncCustomerByRef(v.value);
 const u=await entries.update(req.params.id,{...v.value,...dc,operator:old.operator||editor,operatorId:old.operatorId||operatorIdOf(req),
  editedCount:(old.editedCount||0)+1,lastEditedBy:editor,lastEditedById:operatorIdOf(req),lastEditedAt:new Date(),updatedAt:new Date()});
 await syncCustomerByRef(old);await syncCustomerByRef(u);
 await logHistory('ঠিক','entry',u.id,`${old.category} ৳${old.amount} → ${u.category} ৳${u.amount}${u.waivedAmount?' ছাড় ৳'+u.waivedAmount+' (সম্পূর্ণ রিসিভ, বাকি নাই)':u.dueAmount?' বাকি ৳'+u.dueAmount:''}`, 
  {operator:editor,before:snap(old),after:snap(u)});
 res.json(u);
});
app.delete('/api/entries/:id',async(req,res)=>{ // soft delete
 if(!(await permFor(req)).deleteEntry)return res.status(403).json({error:'🔒 হিসাব মোছার অনুমতি নাই, মালিকের কাছে চাও'});
 if(!await guardLock(req,res,'delete'))return;
 const old=await entries.get(req.params.id);
 if(!old||old.deletedAt)return res.json({ok:false});
 if(!guardEntryWindow(req,res,old))return;
 const c=await getControls(),note=str((req.body&&req.body.note)||req.query.note||'');
 if(c.requireDeleteNote&&!note&&!isAdminReq(req))
  return res.status(400).json({error:'মোছার কারণ লিখতে হবে (অ্যাডমিন নিয়ম)'});
 await syncCustomerByRef(old);
 await entries.update(req.params.id,{deletedAt:new Date(),deletedBy:operatorOf(req),deletedById:operatorIdOf(req),deleteNote:note});
 await syncCustomerByRef(old); // deleted sale leaves baki; deleted joma brings due back
 await logHistory('মোছা (soft)','entry',req.params.id,
  `${old.txnId||''} ${old.category} ৳${old.amount}${note?' — কারণ: '+note:''}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:snap(old)});
 res.json({ok:true});
});
app.get('/api/history',async(req,res)=>{
 let list=(await history.list({at:-1})).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
 if(!isAdminReq(req))list=list.filter(h=>h.operatorId&&h.operatorId===operatorIdOf(req)); // audit is admin's; staff see own only, by ID
 res.json(list.slice(0,300));
});

// Dashboard + insights
app.get('/api/dashboard',async(req,res)=>{
 await autoDailySnapshot();
 const list=await liveEntries(),today=todayStr(),month=today.slice(0,7);
 const days=Math.min(90,Math.max(1,Number(req.query.days)||30));
 const last30=[];
 for(let i=days-1;i>=0;i--){
  const d=shiftDateStr(today,-i);
  const s=summarize(list.filter(e=>e.date===d));
  last30.push({date:d,income:s.sales,expense:s.expense,collected:s.collected});
 }
 const months=[];
 for(let i=11;i>=0;i--){
  const[y0,m0]=today.slice(0,7).split('-').map(Number);
  const d=new Date(Date.UTC(y0,m0-1-i,1));
  const m=d.toISOString().slice(0,7),s=summarize(list.filter(e=>e.date.startsWith(m)));
  months.push({month:m,income:s.sales,expense:s.expense,collected:s.collected});
 }
 const monthList=list.filter(e=>e.date.startsWith(month)),monthSum=summarize(monthList);
 const best=Object.entries(monthSum.byCat).sort((a,b)=>b[1]-a[1])[0]||null;
 const custs=await syncedCustomers();
 const dueList=custs.filter(c=>(c.dueAmount||0)>0).sort((a,b)=>(b.dueAmount||0)-(a.dueAmount||0));
 const allSum=summarize(list);
 // ক্লোজ হয়ে যাওয়া বাকি dashboard card এ থাকবে না: শুধু এখনো পাওনা
 // (জমা/মাফ FIFO তে বাদ দেওয়ার পর remaining) দেখাবে, দিন অনুযায়ী ভাগ করে।
 const outstandingByDate={},matchedDueIds=new Set();
 custs.forEach(c=>{
  (c.dueEntries||[]).forEach(it=>{if(it.id&&it.id!=='opening')matchedDueIds.add(it.id);});
  (c.remainingDueEntries||[]).forEach(it=>{
   if(it.remaining>0)outstandingByDate[it.date]=money((outstandingByDate[it.date]||0)+it.remaining);});
 });
 // খাতা ছাড়া (গ্রাহক মোছা/legacy) বাকি entry থাকলে সেটাও এখনো পাওনা,
 // তবে ওই খাতার বাকি জমা FIFO তে বাদ দিয়ে, ক্লোজ অংশ ফিরে আসবে না।
 let unmatchedDue=0;const unmatchedNames=new Set();
 const custIds=new Set(custs.map(c=>c.id));
 const refKey=e=>e.customerId||(normCustName(e.customerName)+'|'+(normBdPhone(e.customerPhone)||''));
 const unmatchedGroups=new Map();
 list.forEach(e=>{
  if(entryDueOf(e)>0&&!matchedDueIds.has(e.id)){
   const k=refKey(e);if(!unmatchedGroups.has(k))unmatchedGroups.set(k,{dues:[],credit:0});
   unmatchedGroups.get(k).dues.push(e);}
  if(e.isCustomerPayment&&!custIds.has(e.customerId)){
   const k=refKey(e);if(!unmatchedGroups.has(k))unmatchedGroups.set(k,{dues:[],credit:0});
   unmatchedGroups.get(k).credit=money(unmatchedGroups.get(k).credit+paidOf(e));}
 });
 unmatchedGroups.forEach(g=>{
  let credit=g.credit;
  g.dues.sort(byDateAsc).forEach(e=>{
   const used=Math.min(credit,entryDueOf(e));credit=money(credit-used);
   const remaining=money(entryDueOf(e)-used);
   if(remaining>0){unmatchedDue=money(unmatchedDue+remaining);
    outstandingByDate[e.date]=money((outstandingByDate[e.date]||0)+remaining);
    unmatchedNames.add(normCustName(e.customerName)||e.id);}});});
 const outstandingOn=date=>money(outstandingByDate[date]||0);
 // আজকের হিসাব: শুধু ঢাকার আজকের তারিখের (e.date===today) entry, গতকালেরটা ঢুকবে না।
 const todayList=list.filter(e=>e.date===today),todaySum=summarize(todayList);
 // শেষ ৭ দিন আলাদা আলাদা দিন হিসেবে (আজ প্রথমে, তারপর গতকাল...):
 // dashboard এ scroll করে প্রতিদিনের হিসাব দেখা যায়, ৭ দিনের মোট একসাথে নয়।
 // দিনের card এ "বাকি গেছে" = ওই দিনের বিক্রি থেকে যত টাকা বাকি হয়েছে
 // (s.bakiGeche), এখনো পাওনা (bakiOutstanding) নয়। দুইটা আলাদা অঙ্ক:
 // বাকি পরে জমা হয়ে গেলেও ওই দিনে বাকি গেছিল কত, সেটাই card এ থাকবে।
 const last7Days=[];
 for(let i=0;i<7;i++){
  const date=shiftDateStr(today,-i),s=summarize(list.filter(e=>e.date===date));
  const bakiOutstanding=outstandingOn(date);
  last7Days.push({date,daysAgo:i,sales:s.sales,collected:s.collected,
   salesCollected:s.salesCollected,
   bakiGeche:s.bakiGeche,bakiOutstanding,bakiCollected:s.bakiCollected,
   personWithdrawn:s.personWithdrawn,personRepaid:s.personRepaid,payableAdded:s.payableAdded,payablePaid:s.payablePaid,
   expense:s.expense,expensePaid:s.expensePaid,cashLeft:s.cashLeft,count:s.count});
 }
 const adjustmentTotal=money((await adjustments.list()).reduce((t,a)=>t+money(a.amount),0));
 const totalDue=money(custs.reduce((t,c)=>t+(c.dueAmount||0),0)+unmatchedDue);
 const withdrawalOutstanding=money(custs.reduce((t,c)=>t+(c.withdrawalOutstanding||0),0));
 const userAccounts=await withdrawalUserAccounts(custs);
 // ক্যাশ = হাতে পাওয়া − খরচ + adjustment − ব্যবসা থেকে নেওয়া + ফেরত জমা।
 // নেওয়ার সময় পাওনা সমান বাড়ে বলে সব মিলিয়ে মোট টাকা বদলায় না।
 const totalPayable=money(custs.filter(c=>!c.isWithdrawalKhata).reduce((t,c)=>t+Math.max(0,money(c.payableDue)),0));
 const payableCount=custs.filter(c=>!c.isWithdrawalKhata&&money(c.payableDue)>0).length;
 const cashInHand=money(allSum.collected-allSum.expensePaid+adjustmentTotal-allSum.personWithdrawn+allSum.personRepaid-allSum.payablePaid);
 const simple={
  // Top box: cash in hand + customer pawna, exactly as shown on dashboard.
  grandTotal:money(cashInHand+totalDue-totalPayable), // ক্যাশ + পাওনা − দেনা
  cashInHand,
  totalDue,customerDue:money(totalDue-withdrawalOutstanding),dueCount:dueList.length+unmatchedNames.size,totalPayable,payableCount,payableAdded:allSum.payableAdded,payablePaid:allSum.payablePaid,
  totalSales:allSum.sales,
  cashReceived:allSum.collected,
  // মোট পাওনা = এখনো বাকি আছে যতটা (totalDue)। bakiGeche আলাদা:
  // শুরু থেকে বিক্রিতে মোট যত টাকা বাকি গেছে (জমা হয়ে গেলেও এই অঙ্ক থাকে)।
  bakiGeche:allSum.bakiGeche,bakiOutstanding:totalDue,
  salesCollected:allSum.salesCollected,
  bakiCollected:allSum.bakiCollected,
  personWithdrawn:allSum.personWithdrawn,personRepaid:allSum.personRepaid,
  withdrawalOutstanding,userAccounts,
  totalExpense:allSum.expense,
  expensePaid:allSum.expensePaid,adjustmentTotal,
  // Dashboard cards: আজকের হিসাব (ঢাকার তারিখ অনুযায়ী)।
  date:today,
  todaySales:todaySum.sales,
  todayCollected:todaySum.collected,
  todaySalesCollected:todaySum.salesCollected,
  // আজকে বাকি গেছে = আজকের বিক্রি থেকে বাকি হওয়া টাকা;
  // todayBakiOutstanding = আজকের বাকি থেকে এখনো পাওনা (আলাদা অঙ্ক)।
  todayBakiGeche:todaySum.bakiGeche,todayBakiOutstanding:outstandingOn(today),
  todayBakiCollected:todaySum.bakiCollected,
  todayPersonWithdrawn:todaySum.personWithdrawn,todayPersonRepaid:todaySum.personRepaid,todayPayableAdded:todaySum.payableAdded,todayPayablePaid:todaySum.payablePaid,
  todayExpense:todaySum.expense,todayExpensePaid:todaySum.expensePaid,
  todayCashLeft:todaySum.cashLeft,last7Days};
 const stockList=await stock.list();const vpDash=await canViewProfit(req);const pubE=e=>vpDash?maskEntryPhone(e):stripCost(maskEntryPhone(e));
 const goal=await getSetting('monthlyGoal',30000);
 const prevMonth=summarize(list.filter(e=>e.date.startsWith(shiftDateStr(today.slice(0,8)+'01',-1).slice(0,7))));
 res.json({simple,last7Days,today:todaySum,month:monthSum,prevMonth,all:allSum,
  last30,months,catIncome:monthSum.byCat,catExpense:monthSum.expByCat,
  bestService:best?{name:best[0],amount:best[1]}:null,
  totalDue,
  totalCollection:money(list.filter(e=>e.isCustomerPayment).reduce((s,e)=>s+paidOf(e),0)),
  dueReminders:dueList.slice(0,10).map(maskCustPhone),viewProfit:vpDash,
  // সাম্প্রতিক লেনদেন: default শুধু আজকে, scroll করে গতকাল থেকে
  // শেষ ৩০ দিন পর্যন্ত প্রতিদিন আলাদা, শেষে ১ মাসের মোট view (frontend
  // recentDays মিলিয়ে বানায়, তাই month entries আবার পাঠানো হয় না)।
  recent:todayList.map(pubE),
  recentByType:{all:todayList.map(pubE),
   income:todayList.filter(e=>e.type==='income'&&!e.isCustomerPayment).map(pubE),
   expense:todayList.filter(e=>e.type==='expense'&&!e.isOwnerWithdrawal&&!e.isPayable&&!e.isPayablePayment).map(pubE),
   payment:todayList.filter(e=>e.isCustomerPayment&&!e.isOwnerRepayment).map(pubE),
   owner:todayList.filter(e=>e.isOwnerWithdrawal||e.isOwnerRepayment).map(pubE)},
  recentDays:Array.from({length:30},(_,i)=>{
   const date=shiftDateStr(today,-i);
   return{date,daysAgo:i,entries:list.filter(e=>e.date===date).map(pubE)};}),
  recentMonth:{from:shiftDateStr(today,-29),to:today,days:30},
  recentPayments:list.filter(e=>e.isCustomerPayment).slice(0,10).map(pubE),
  lowStock:stockList.filter(s=>(s.quantity||0)<=(s.lowLimit||0)),
  goal,goalProgress:goal>0?Math.min(100,Math.round(monthSum.sales/goal*100)):0,
  backup:await backupStatus(),
  storage:usingMongo?'MongoDB Atlas':'Demo (memory)'});
});
app.get('/api/insights',async(req,res)=>{
 const list=await liveEntries(),today=todayStr(),month=today.slice(0,7);
 const all=summarize(list),m=summarize(list.filter(e=>e.date.startsWith(month)));
 const prev=summarize(list.filter(e=>e.date.startsWith(shiftDateStr(today.slice(0,8)+'01',-1).slice(0,7))));
 const custs=await syncedCustomers();
 const totalDue=money(custs.reduce((s,c)=>s+(c.dueAmount||0),0));
 const bestSvc=Object.entries(all.byCat).sort((a,b)=>b[1]-a[1])[0];
 const topExp=Object.entries(all.expByCat).sort((a,b)=>b[1]-a[1])[0];
 const activeDays=new Set(list.filter(isRevenue).map(e=>e.date)).size||1;
 const diff=prev.sales>0?Math.round((m.sales-prev.sales)/prev.sales*100):null;
 const items=[];
 if(bestSvc)items.push(`সবচেয়ে বেশি আয় আসে "${bestSvc[0]}" থেকে, মোট ৳${bestSvc[1]}।`);
 items.push(`এখন মোট বাকি পাওনা ৳${totalDue}, ${custs.filter(c=>c.dueAmount>0).length} জন গ্রাহকের কাছে।`);
 if(topExp)items.push(`সবচেয়ে বেশি খরচ "${topExp[0]}" খাতে, মোট ৳${topExp[1]}।`);
 items.push(`কাজের দিনে গড় আয় ৳${money(all.sales/activeDays)}।`);
 if(diff!==null)items.push(`এই মাসের আয় আগের মাসের চেয়ে ${Math.abs(diff)}% ${diff>=0?'বেশি':'কম'}।`);
 items.push(`মোট বিক্রি ৳${all.sales}, হাতে পাওয়া ৳${all.collected}, খরচ ৳${all.expense}।`);
 res.json({items,totalDue,bestService:bestSvc?{name:bestSvc[0],amount:bestSvc[1]}:null,
  topExpense:topExp?{name:topExp[0],amount:topExp[1]}:null,dailyAvg:money(all.sales/activeDays),monthDiffPct:diff});
});

// Reports
function periodRange(kind,from,to){
 const today=todayStr();
 if(validDate(from)&&validDate(to))return from<=to?[from,to]:[to,from];
 if(validDate(from))return[from,from]; // একটা তারিখ বাছলেই ওই দিনের রিপোর্ট
 if(kind==='daily'||kind==='today')return[today,today];
 if(kind==='yesterday'){const y=shiftDateStr(today,-1);return[y,y];}
 if(kind==='weekly'||kind==='last7')return[shiftDateStr(today,-6),today];
 if(kind==='yearly')return[today.slice(0,4)+'-01-01',today];
 if(kind==='all')return['0000-01-01','9999-12-31']; // শুরু থেকে সব হিসাব
 return[today.slice(0,8)+'01',today]; // monthly default
}
app.get('/api/report',async(req,res)=>{
 let[from,to]=periodRange(qstr(req.query.kind,20),qstr(req.query.from,10),qstr(req.query.to,10));
 const allList=await liveEntries();
 const list=allList.filter(e=>inRange(e,from,to));
 if(req.query.kind==='all'&&!validDate(req.query.from)){ // দেখানোর জন্য আসল প্রথম/শেষ তারিখ
  const dates=allList.map(e=>e.date).filter(validDate).sort();
  from=dates[0]||todayStr();to=dates[dates.length-1]||todayStr();}
 const byDay={};
 list.forEach(e=>{byDay[e.date]=byDay[e.date]||{date:e.date,income:0,expense:0,expensePaid:0,collected:0,salesCollected:0,bakiGeche:0,bakiCollected:0,personWithdrawn:0,personRepaid:0,payableAdded:0,payablePaid:0};
  if(isRevenue(e)){byDay[e.date].income=money(byDay[e.date].income+money(e.amount));
   byDay[e.date].salesCollected=money(byDay[e.date].salesCollected+paidOf(e));
   byDay[e.date].bakiGeche=money(byDay[e.date].bakiGeche+entryDueOf(e));}
  if(isExpense(e)){byDay[e.date].expense=money(byDay[e.date].expense+money(e.amount));
   byDay[e.date].expensePaid=money(byDay[e.date].expensePaid+paidOf(e));}
  if(e.isCustomerPayment&&!e.isOwnerRepayment)byDay[e.date].bakiCollected=money(byDay[e.date].bakiCollected+paidOf(e));
  if(isWithdrawal(e))byDay[e.date].personWithdrawn=money(byDay[e.date].personWithdrawn+money(e.amount));
  if(isRepayment(e))byDay[e.date].personRepaid=money(byDay[e.date].personRepaid+paidOf(e));
  if(isPayable(e))byDay[e.date].payableAdded=money(byDay[e.date].payableAdded+money(e.amount));
  if(isPayablePayment(e))byDay[e.date].payablePaid=money(byDay[e.date].payablePaid+paidOf(e));
  if(e.type==='income'&&!e.isOwnerRepayment)byDay[e.date].collected=money(byDay[e.date].collected+paidOf(e));});
 const custs=await syncedCustomers(),stockList=await stock.list(),svc=await serviceStats(list);
 // বর্তমান মোট বাকি = আদায়ের পর এখন যা পাওনা (শুধু বাকির গ্রাহক, আমাদের হিসাব বাদ)।
 // সকল হিসাবে এইটাই দেখাবে, শুরু থেকে মোট কত বাকি গেছে সেইটা না।
 const unmatched=await unmatchedDueCalc(allList,custs);
 const currentDue=money(custs.filter(c=>!c.isWithdrawalKhata).reduce((t,c)=>t+Math.max(0,money(c.dueAmount)),0)+unmatched.total);
 const currentPayable=money(custs.filter(c=>!c.isWithdrawalKhata).reduce((t,c)=>t+Math.max(0,money(c.payableDue)),0));
 const withdrawalDue=money(custs.filter(c=>c.isWithdrawalKhata).reduce((t,c)=>t+Math.max(0,money(c.dueAmount)),0));
 const vpRep=await canViewProfit(req);
 const isAll=req.query.kind==='all'&&!validDate(req.query.from);
 res.json({from,to,kind:isAll?'all':(qstr(req.query.kind,20)||'custom'),isAll,currentDue,currentPayable,summary:{...summarize(list),currentDue,currentPayable},
  byDay:Object.values(byDay).sort((a,b)=>a.date.localeCompare(b.date)),
  entries:list.map(e=>vpRep?maskEntryPhone(e):stripCost(maskEntryPhone(e))),services:vpRep?svc:svc.map(({cost,...x})=>x),viewProfit:vpRep,unmatchedDue:unmatched.total,withdrawalDue,totalPawna:money(currentDue+withdrawalDue),
  dueReport:custs.filter(c=>!c.isWithdrawalKhata&&c.dueAmount>0).sort((a,b)=>b.dueAmount-a.dueAmount).map(maskCustPhone),
  payableReport:custs.filter(c=>!c.isWithdrawalKhata&&money(c.payableDue)>0).sort((a,b)=>b.payableDue-a.payableDue).map(maskCustPhone),
  inventory:vpRep?stockList.map(s=>({...s,value:money((s.quantity||0)*(s.purchasePrice||0))})):stockList.map(({purchasePrice,sellingPrice,...s})=>s),
  inventoryValue:vpRep?money(stockList.reduce((t,s)=>t+(s.quantity||0)*(s.purchasePrice||0),0)):null});
});
async function serviceStats(list){
 const svcList=await prices.list(),map={};
 svcList.forEach(p=>map[p.service]={service:p.service,rate:p.rate||0,cost:p.cost||0,enabled:p.enabled!==false,
  category:p.category||'',unit:p.unit||'',qty:0,sales:0,count:0});
 list.filter(e=>isRevenue(e)&&!e.isTotalEntry).forEach(e=>{
  if(!map[e.category])map[e.category]={service:e.category,rate:e.rate||0,cost:0,enabled:true,category:'',unit:'',qty:0,sales:0,count:0};
  const m=map[e.category],q=e.quantity||1;
  m.qty+=q;m.sales=money(m.sales+money(e.amount));m.count++;
 });
 return Object.values(map).sort((a,b)=>b.sales-a.sales);
}
app.get('/api/services/stats',async(req,res)=>{
 const list=(await liveEntries()).filter(e=>inRange(e,req.query.from,req.query.to));
 const svc=await serviceStats(list);
 res.json((await canViewProfit(req))?svc:svc.map(({cost,...x})=>x));
});


// ---- Backup safety: full export + auto snapshots (last 30, separate collection) ----
// NOTE: snapshots live in the SAME database, so they protect against accidental
// delete/edit, not against losing Atlas itself. External JSON download copy is essential.
const DEFAULT_BACKUP_CFG={autoSnapshot:true,autoDrive:true,keep:30,beforeRestore:true};
async function getBackupCfg(){const c=await getSetting('backupSettings',null)||{};
 return{autoSnapshot:c.autoSnapshot!==false,autoDrive:c.autoDrive!==false,
  keep:Math.min(60,Math.max(5,Number(c.keep)||30)),beforeRestore:c.beforeRestore!==false};}
const stableStringify=v=>{
 if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(stableStringify).join(',')+']';
 return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined)
  .map(k=>JSON.stringify(k)+':'+stableStringify(v[k])).join(',')+'}';};
const sha256Text=t=>crypto.createHash('sha256').update(t).digest('hex');
const backupChecksum=d=>{const{checksum,...rest}=d||{};return sha256Text(stableStringify(rest));};
const withBackupId=list=>(list||[]).map(x=>({...x,backupId:x.backupId||x.id||''}));
async function buildBackup(){
 const [ents,custs,prs,cls,stk,rec,adj,hist,feat,ctrl,usrs,cfg]=await Promise.all([
  allEntries(),syncedCustomers(),prices.list(),closings.list(),stock.list(),recurring.list(),
  adjustments.list(),history.list(),getSetting('featuresV73',null),getControls(),users.list(),getBackupCfg()]);
 const data={format:'dokan-hishab-backup',schemaVersion:9,exportedAt:new Date().toISOString(),
  app:'dokan-hishab',version:9,source:'DIGITAL POINT Dokan Hishab',
  // Full shop data. Password hashes, Drive tokens and secrets are NEVER in a backup.
  entries:withBackupId(ents),customers:withBackupId(custs),prices:withBackupId(prs),
  closings:withBackupId(cls),stock:withBackupId(stk),recurring:withBackupId(rec),
  adjustments:withBackupId(adj),history:withBackupId(hist),
  features:feat||{permissions:{},installments:[],suppliers:[]},controls:ctrl,
  users:usrs.map(u=>({username:u.username,name:u.name,role:u.role,disabled:!!u.disabled})),
  backupSettings:cfg,
  counts:{entries:ents.length,customers:custs.length,prices:prs.length,closings:cls.length,
   stock:stk.length,recurring:rec.length,adjustments:adj.length,history:hist.length,
   installments:((feat||{}).installments||[]).length,suppliers:((feat||{}).suppliers||[]).length},
  settings:{monthlyGoal:await getSetting('monthlyGoal',30000),shopName:await getSetting('shopName','DIGITAL POINT'),
   ownerName:await getSetting('ownerName',''),phone:await getSetting('phone',''),address:await getSetting('address',''),
   currency:await getSetting('currency','৳'),dateFormat:await getSetting('dateFormat','YYYY-MM-DD'),
   logo:await getSetting('logo','')}};
 const jsonData=JSON.parse(JSON.stringify(data)); // checksum over exact JSON file content
 jsonData.checksum=backupChecksum(jsonData);
 return jsonData;
}
// Third-party / older backup compatibility: unwrap common containers and map
// common English table/field names into this app's backup shape. Unknown or
// secret fields are still dropped later by the whitelist sanitizers.
const firstArr=(o,keys)=>{for(const k of keys)if(Array.isArray(o&&o[k]))return o[k];return[];};
const pick=(o,keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null&&o[k]!=='')return o[k];return undefined;};
function genericDate(v){
 if(!v)return'';
 const t=String(v).trim();
 if(validDate(t.slice(0,10)))return t.slice(0,10);
 const m=t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
 if(m){const d=`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;if(validDate(d))return d;}
 const ms=Date.parse(t);return isNaN(ms)?'':new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka'}).format(new Date(ms));}
function genericEntry(e,forcedType){
 if(!e||typeof e!=='object')return e;
 const rawType=String(pick(e,['type','transactionType','kind','entryType','ধরন'])||forcedType||'').toLowerCase();
 const type=forcedType||(/expense|purchase|debit|out|খরচ|কেনা/.test(rawType)?'expense':'income');
 const amount=Math.abs(Number(pick(e,['amount','total','grandTotal','totalAmount','হিসাবের মোট (৳)','মোট','টাকা']))||0);
 let paid=pick(e,['paidAmount','paid','received','receivedAmount','জমা (৳)','জমা']);
 const due=pick(e,['dueAmount','due','balance','বাকি (৳)','বাকি']);
 if(paid===undefined&&due!==undefined)paid=Math.max(0,amount-Math.abs(Number(due)||0));
 const cat=String(pick(e,['category','service','item','title','name','ক্যাটাগরি','কাজ / বিবরণ'])||'অন্যান্য');
 const flags={isCustomerPayment:/বাকি জমা|customer payment|due collection/i.test(rawType+' '+cat),
  isPayable:/^দেনা$|payable(?! payment)/i.test(rawType+' '+cat),
  isPayablePayment:/দেনা পরিশোধ|payable payment/i.test(rawType+' '+cat),
  isOwnerWithdrawal:/ব্যবসা থেকে নেওয়া|withdrawal/i.test(rawType+' '+cat),
  isOwnerRepayment:/ফেরত জমা|repayment/i.test(rawType+' '+cat)};
 return{...e,...flags,type,amount,paidAmount:paid===undefined?amount:Math.abs(Number(paid)||0),
  category:cat,date:genericDate(pick(e,['date','transactionDate','createdAt','savedAt','তারিখ'])),
  note:pick(e,['note','description','details','নোট','বিবরণ'])||'',
  customerName:pick(e,['customerName','customer','clientName','client','গ্রাহক'])||'',
  customerPhone:pick(e,['customerPhone','phone','mobile','গ্রাহকের মোবাইল'])||'',
  customerId:pick(e,['customerId','customer_id','clientId','client_id'])||'',
  paymentMethod:pick(e,['paymentMethod','method','পেমেন্ট মাধ্যম'])||'নগদ',
  quantity:pick(e,['quantity','qty','পরিমাণ']),rate:pick(e,['rate','price','রেট']),
  operator:pick(e,['operator','createdBy','অপারেটর'])||'',
  txnId:pick(e,['txnId','receipt','invoiceNo','রসিদ','Txn ID'])||'',
  backupId:pick(e,['backupId','id','_id','uuid'])||''};}
function normalizeBackup(raw){
 if(Array.isArray(raw))raw={entries:raw,source:'third-party-array'};
 if(!raw||typeof raw!=='object')throw new Error('ভুল backup file');
 let d=raw;
 for(const k of['data','backup','tables','collections','database'])
  if(d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k])&&!Array.isArray(d.entries)){d={...d,...d[k]};break;}
 let entries=firstArr(d,['entries','transactions','records','ledger','hishab','হিসাব']);
 if(!entries.length){
  entries=[...firstArr(d,['sales','incomes','income']).map(e=>genericEntry(e,'income')),
   ...firstArr(d,['expenses','expenditures','expense','purchases']).map(e=>genericEntry(e,'expense'))];
 }else entries=entries.map(e=>genericEntry(e));
 const customers=firstArr(d,['customers','clients','parties','contacts','গ্রাহক']).map(c=>({...c,
  name:pick(c,['name','customerName','clientName','partyName','গ্রাহক'])||'',
  phone:pick(c,['phone','mobile','contact','customerPhone','মোবাইল'])||'',
  address:pick(c,['address','area','ঠিকানা'])||'',
  openingDue:pick(c,['openingDue','openingBalance'])!==undefined?pick(c,['openingDue','openingBalance'])
   :(entries.length?undefined:pick(c,['dueAmount','due','balance','বাকি'])),
  backupId:pick(c,['backupId','id','_id','uuid'])||''}));
 const stockList=firstArr(d,['stock','products','items','inventory','স্টক']).map(x=>({...x,
  name:pick(x,['name','productName','itemName','আইটেম'])||'',
  quantity:pick(x,['quantity','stock','qty','পরিমাণ'])||0,
  purchasePrice:pick(x,['purchasePrice','costPrice','buyPrice','কেনা দাম'])||0,
  sellingPrice:pick(x,['sellingPrice','salePrice','price','বিক্রির দাম'])||0,
  backupId:pick(x,['backupId','id','_id','uuid'])||''}));
 const priceList=firstArr(d,['prices','services','servicePrices','সার্ভিস']).map(x=>({...x,
  service:pick(x,['service','name','serviceName','সার্ভিস'])||'',
  rate:pick(x,['rate','price','amount','দাম'])||0,cost:pick(x,['cost','costPrice'])||0,
  backupId:pick(x,['backupId','id','_id','uuid'])||''}));
 return{...d,entries,customers,stock:stockList,prices:priceList,
  closings:firstArr(d,['closings','cashClosings','dayClosings']),
  recurring:firstArr(d,['recurring','recurringEntries','subscriptions']),
  adjustments:firstArr(d,['adjustments','cashAdjustments']),
  history:firstArr(d,['history','auditLogs','audit','logs']),
  settings:(d.settings&&typeof d.settings==='object')?d.settings:
   ((d.shop&&typeof d.shop==='object')?{shopName:d.shop.name||d.shop.shopName,ownerName:d.shop.ownerName||'',phone:d.shop.phone||'',address:d.shop.address||''}:{}),
  source:d.source||d.app||'third-party'};}
// Backup restore: whitelist + validate every field. A crafted backup file
// must not inject flags (isOwnerWithdrawal), operators, __proto__, huge
// amounts or script-y settings into the database.
const cleanStr=(v,max=200)=>typeof v==='string'?v.slice(0,max):'';
const cleanNum=(v,max=MAX_MONEY)=>{const x=Number(v);return Number.isFinite(x)?Math.max(-max,Math.min(max,money(x))):0;};
const cleanBool=v=>v===true;
function sanitizeBackupEntry(e){
 if(!e||typeof e!=='object'||!['income','expense'].includes(e.type))return null;
 const amount=cleanNum(e.amount);if(!(amount>0)||!validDate(e.date))return null;
 const paid=e.paidAmount===undefined?amount:Math.max(0,Math.min(amount,cleanNum(e.paidAmount)));
 const out={type:e.type,category:cleanStr(e.category,80)||'অন্যান্য',amount,paidAmount:paid,
  dueAmount:Math.max(0,money(amount-paid)),
  paymentStatus:paid>=amount?'paid':paid>0?'partial':'due',
  quantity:e.quantity?Math.max(0,cleanNum(e.quantity,1000000)):null,
  rate:e.rate?Math.max(0,cleanNum(e.rate)):null,
  costAmount:e.costAmount?Math.max(0,cleanNum(e.costAmount)):null,
  note:cleanStr(e.note),customerName:cleanStr(e.customerName,80),
  customerId:cleanStr(e.customerId,80),
  customerPhone:normBdPhone(e.customerPhone)||'',
  fullyReceived:cleanBool(e.fullyReceived),
  grossAmount:e.grossAmount?Math.max(0,cleanNum(e.grossAmount)):amount,
  waivedAmount:Math.max(0,cleanNum(e.waivedAmount||0)),
  discountAmount:Math.max(0,cleanNum(e.discountAmount||0)),
  listAmount:Math.max(0,cleanNum(e.listAmount||0)),
  paymentMethod:ENTRY_METHODS.includes(e.paymentMethod)?e.paymentMethod:'নগদ',
  date:e.date,txnId:cleanStr(e.txnId,40),backupId:cleanStr(e.backupId||e.id,80),operator:cleanStr(e.operator,60),operatorId:cleanStr(e.operatorId,80),
  editedCount:Math.max(0,Math.min(10000,Number(e.editedCount)||0)),
  lastEditedBy:cleanStr(e.lastEditedBy,60),lastEditedById:cleanStr(e.lastEditedById,80),
  serviceId:cleanStr(e.serviceId,80),recurringId:cleanStr(e.recurringId,80),
  isCustomerPayment:cleanBool(e.isCustomerPayment),
  isOwnerWithdrawal:cleanBool(e.isOwnerWithdrawal),
  isOwnerRepayment:cleanBool(e.isOwnerRepayment),isPayable:cleanBool(e.isPayable),isPayablePayment:cleanBool(e.isPayablePayment),
  personName:cleanStr(e.personName,80),withdrawalUsername:cleanStr(e.withdrawalUsername,40).toLowerCase(),withdrawalUserId:cleanStr(e.withdrawalUserId,80),
  isTotalEntry:cleanBool(e.isTotalEntry),
  dateFrom:validDate(e.dateFrom)?e.dateFrom:undefined,
  dateTo:validDate(e.dateTo)?e.dateTo:undefined};
 if(out.fullyReceived)out.dueAmount=0;
 if(out.isOwnerWithdrawal)out.dueAmount=amount;
 if(out.isCustomerPayment||out.isOwnerRepayment||out.isPayable||out.isPayablePayment)out.dueAmount=0;
 if(out.isPayable)out.paidAmount=0;
 const saved=e.savedAt||e.createdAt;
 if(saved&&!isNaN(Date.parse(saved))){out.savedAt=new Date(saved);out.createdAt=new Date(saved);}
 if(e.deletedAt&&!isNaN(Date.parse(e.deletedAt))){out.deletedAt=new Date(e.deletedAt);
  out.deletedBy=cleanStr(e.deletedBy,60);out.deletedById=cleanStr(e.deletedById,80);out.deleteNote=cleanStr(e.deleteNote);}
 return out;}
function sanitizeBackupCustomer(c){
 if(!c||typeof c!=='object'||!cleanStr(c.name,80))return null;
 const writeOffs=(Array.isArray(c.writeOffs)?c.writeOffs:[]).slice(0,1000)
  .filter(w=>w&&Number(w.amount)>0).map(w=>({amount:cleanNum(w.amount),
   date:validDate(w.date)?w.date:todayStr(),note:cleanStr(w.note),operator:cleanStr(w.operator,60)}));
 const payments=(Array.isArray(c.payments)?c.payments:[]).slice(0,5000)
  .filter(w=>w&&Number(w.amount)>0).map(w=>({amount:cleanNum(w.amount),
   date:validDate(w.date)?w.date:todayStr(),note:cleanStr(w.note),
   paymentMethod:METHODS.includes(w.paymentMethod)?w.paymentMethod:'নগদ',
   entryId:cleanStr(w.entryId,80),operator:cleanStr(w.operator,60),operatorId:cleanStr(w.operatorId,80)}));
 return{backupId:cleanStr(c.backupId||c.id,80),name:cleanStr(c.name,80),phone:normBdPhone(c.phone)||'',whatsapp:normBdPhone(c.whatsapp)||'',messenger:normMessenger(c.messenger)||'',
  address:cleanStr(c.address),dueAmount:cleanNum(c.dueAmount||0),
  openingDue:c.openingDue===undefined?undefined:cleanNum(c.openingDue),
  openingDueDate:validDate(c.openingDueDate)?c.openingDueDate:'',
  note:cleanStr(c.note),payments,writeOffs,
  photo:/^data:image\/(png|jpeg|webp);base64,/.test(String(c.photo||''))&&String(c.photo).length<=200000?String(c.photo):'',
  lastDueDate:validDate(c.lastDueDate)?c.lastDueDate:'',
  creditLimit:Math.max(0,cleanNum(c.creditLimit||0)),promiseDate:validDate(c.promiseDate)?c.promiseDate:'',
  isWithdrawalKhata:cleanBool(c.isWithdrawalKhata),createdBy:cleanStr(c.createdBy,60),createdById:cleanStr(c.createdById,80),
  withdrawalUsername:cleanStr(c.withdrawalUsername,40).toLowerCase(),withdrawalUserId:cleanStr(c.withdrawalUserId,80)};}
const fpFields=(o,fields)=>sha256Text(stableStringify(Object.fromEntries(fields.map(k=>[k,o&&o[k]!==undefined?o[k]:null]))));
const entryContentFp=e=>fpFields(e,['type','category','amount','paidAmount','quantity','rate','costAmount','note',
 'customerName','customerPhone','fullyReceived','grossAmount','waivedAmount','discountAmount','listAmount',
 'paymentMethod','date','txnId','operator','isCustomerPayment','isOwnerWithdrawal','isOwnerRepayment',
 'isPayable','isPayablePayment','personName','withdrawalUsername','isTotalEntry','dateFrom','dateTo']);
const genericFp=o=>sha256Text(stableStringify(o));
function prepareBackup(raw){
 const d=normalizeBackup(raw);
 if(d.checksum&&backupChecksum(raw)!==d.checksum&&backupChecksum(d)!==d.checksum)
  throw new Error('Backup file checksum মিলে নাই, file নষ্ট বা বদলানো হয়েছে');
 if(d.entries.length>20000||d.customers.length>5000||d.stock.length>5000||d.history.length>20000)
  throw new Error('backup file অনেক বড়');
 const entriesClean=d.entries.map(sanitizeBackupEntry);
 const customersClean=d.customers.map(sanitizeBackupCustomer);
 if(!entriesClean.some(Boolean)&&!customersClean.some(Boolean)&&!d.stock.length&&!d.prices.length)
  throw new Error('Backup এ যোগ করার মতো ঠিক data নাই');
 return{d,entries:entriesClean.filter(Boolean),invalidEntries:entriesClean.filter(x=>!x).length,
  customers:customersClean.filter(Boolean),invalidCustomers:customersClean.filter(x=>!x).length,
  checksumValid:!!d.checksum};}
async function backupPreview(raw){
 const p=prepareBackup(raw),d=p.d;
 const [curE,curC,curS,curP]=await Promise.all([allEntries(),customers.list(),stock.list(),prices.list()]);
 const ids=new Set(curE.flatMap(e=>[e.id,e.backupId].filter(Boolean).map(String)));
 const counts=new Map();curE.forEach(e=>{const f=entryContentFp(sanitizeBackupEntry({...e,backupId:''})||e);
  counts.set(f,(counts.get(f)||0)+1);});
 let newEntries=0,dupEntries=0;
 for(const e of p.entries){
  if(e.backupId&&ids.has(String(e.backupId))){dupEntries++;continue;}
  const f=entryContentFp(e),n=counts.get(f)||0;
  if(n>0){counts.set(f,n-1);dupEntries++;}else newEntries++;}
 const custIds=new Set(curC.flatMap(c=>[c.id,c.backupId].filter(Boolean).map(String)));
 const custKeys=new Set(curC.map(c=>c.isWithdrawalKhata?'w:'+String(c.withdrawalUsername||'').toLowerCase()
  :(custKey(c)||('n:'+normCustName(c.name)+'|'+normCustName(c.address)))));
 let newCustomers=0,dupCustomers=0;
 for(const c of p.customers){const k=c.isWithdrawalKhata?'w:'+String(c.withdrawalUsername||'').toLowerCase()
   :(custKey(c)||('n:'+normCustName(c.name)+'|'+normCustName(c.address)));
  if((c.backupId&&custIds.has(String(c.backupId)))||custKeys.has(k))dupCustomers++;else{newCustomers++;custKeys.add(k);}}
 const stockNames=new Set(curS.map(x=>normCustName(x.name)+'|'+normCustName(x.unit)));
 const priceNames=new Set(curP.map(x=>normCustName(x.service)));
 const n=k=>Array.isArray(d[k])?d[k].length:0;
 return{ok:true,app:d.app||'',source:d.source||'',format:d.format||'compatible-json',
  version:d.schemaVersion||d.version||0,exportedAt:d.exportedAt||'',checksumValid:p.checksumValid,
  counts:{entries:p.entries.length,customers:p.customers.length,prices:n('prices'),closings:n('closings'),
   stock:n('stock'),recurring:n('recurring'),adjustments:n('adjustments'),history:n('history'),
   installments:Array.isArray(d.features&&d.features.installments)?d.features.installments.length:0,
   suppliers:Array.isArray(d.features&&d.features.suppliers)?d.features.suppliers.length:0,users:n('users')},
  smart:{newEntries,duplicateEntries:dupEntries,newCustomers,duplicateCustomers:dupCustomers,
   invalidEntries:p.invalidEntries,invalidCustomers:p.invalidCustomers,
   duplicateStock:d.stock.filter(x=>stockNames.has(normCustName(x.name)+'|'+normCustName(x.unit||'টা'))).length,
   duplicatePrices:d.prices.filter(x=>priceNames.has(normCustName(x.service))).length},
  shopName:(d.settings&&d.settings.shopName)||''};}
async function applyBackupInternal(raw,replace,p){
 const d=p.d;
 if(!p.entries.length&&!p.customers.length&&!d.stock.length&&!d.prices.length)
  throw new Error('Backup এ যোগ করার মতো ঠিক data নাই');
 const stats={};const stat=k=>stats[k]=stats[k]||{added:0,skipped:0};
 ['entries','customers','closings','stock','recurring','adjustments','prices','history','installments','suppliers','users'].forEach(stat);
 stats.entries.skipped+=p.invalidEntries;stats.customers.skipped+=p.invalidCustomers;
 // Read current state BEFORE any mutation; all validation already done above.
 let [curEntries,curCustomers,curClosings,curStock,curRecurring,curAdjustments,curPrices,curHistory,curFeatures]=
  await Promise.all([allEntries(),customers.list(),closings.list(),stock.list(),recurring.list(),
   adjustments.list(),prices.list(),history.list(),getSetting('featuresV73',null)]);
 if(replace){await entries.clear();await customers.clear();await closings.clear();
  await stock.clear();await recurring.clear();await adjustments.clear();await prices.clear();await history.clear();
  curEntries=[];curCustomers=[];curClosings=[];curStock=[];curRecurring=[];curAdjustments=[];curPrices=[];curHistory=[];}
 // Customers first: same backupId / withdrawal user / name+mobile / name+address = same khata.
 const custIdMap=new Map(),custByIdentity=new Map();
 const custIdentity=c=>c.isWithdrawalKhata?'w:'+String(c.withdrawalUsername||'').toLowerCase()
  :(custKey(c)||('n:'+normCustName(c.name)+'|'+normCustName(c.address)));
 curCustomers.forEach(c=>{custByIdentity.set(custIdentity(c),c);
  if(c.id)custByIdentity.set('id:'+c.id,c);if(c.backupId)custByIdentity.set('id:'+c.backupId,c);});
 const importedCustById=new Map(d.customers.map(c=>[String(c.id||c.backupId||''),c]));
 for(const rawC of d.customers){
  const r=sanitizeBackupCustomer(rawC);if(!r)continue;
  const oldId=String(rawC.id||rawC.backupId||r.backupId||'');
  let existing=(r.backupId&&custByIdentity.get('id:'+r.backupId))||custByIdentity.get(custIdentity(r));
  if(existing){
   if(oldId)custIdMap.set(oldId,existing.id);
   stats.customers.skipped++;
   if(!replace){ // fill blanks only, never overwrite current khata / opening balance
    const patch={};
    for(const f of['phone','whatsapp','messenger','address','note','photo','promiseDate'])
     if(!existing[f]&&r[f])patch[f]=r[f];
    if(!existing.creditLimit&&r.creditLimit)patch.creditLimit=r.creditLimit;
    const payFp=x=>genericFp({amount:x.amount,date:x.date,note:x.note,method:x.paymentMethod,entryId:x.entryId});
    const oldPays=existing.payments||[],seenP=new Set(oldPays.map(payFp));
    const addPays=(r.payments||[]).filter(x=>!seenP.has(payFp(x)));
    if(addPays.length)patch.payments=[...oldPays,...addPays];
    const woFp=x=>genericFp({amount:x.amount,date:x.date,note:x.note});
    const oldWo=existing.writeOffs||[],seenW=new Set(oldWo.map(woFp));
    const addWo=(r.writeOffs||[]).filter(x=>!seenW.has(woFp(x)));
    if(addWo.length)patch.writeOffs=[...oldWo,...addWo];
    const hasExistingEntry=curEntries.some(e=>e.customerId===existing.id);
    if(!hasExistingEntry&&!money(existing.openingDue)&&r.openingDue!==undefined&&money(r.openingDue))
     patch.openingDue=r.openingDue;
    if(Object.keys(patch).length){existing=await customers.update(existing.id,patch);
     custByIdentity.set(custIdentity(existing),existing);}}
   continue;}
  if(r.openingDue===undefined)r.openingDue=0; // entry due is derived, never negative legacy opening
  const createdAt=rawC.createdAt&&!isNaN(Date.parse(rawC.createdAt))?new Date(rawC.createdAt):undefined;
  const nc=await customers.add(createdAt?{...r,createdAt}:r);
  if(oldId)custIdMap.set(oldId,nc.id);
  custByIdentity.set(custIdentity(nc),nc);if(nc.backupId)custByIdentity.set('id:'+nc.backupId,nc);
  curCustomers.push(nc);stats.customers.added++;}
 // Entries: identity first, then multiset content match against pre-restore rows.
 const entryIds=new Set(curEntries.flatMap(e=>[e.id,e.backupId].filter(Boolean).map(String)));
 const entryCounts=new Map();
 curEntries.forEach(e=>{const clean=sanitizeBackupEntry({...e,backupId:''});if(!clean)return;
  const f=entryContentFp(clean);entryCounts.set(f,(entryCounts.get(f)||0)+1);});
 const seenImportedIds=new Set();
 for(const r0 of p.entries){
  const r={...r0};
  if(r.customerId&&custIdMap.has(String(r.customerId)))r.customerId=custIdMap.get(String(r.customerId));
  else if(r.customerId&&replace)r.customerId='';
  else if(r.customerId&&!curCustomers.some(c=>c.id===r.customerId)){
   const src=importedCustById.get(String(r.customerId));
   const match=src&&custByIdentity.get(custIdentity(sanitizeBackupCustomer(src)||src));
   r.customerId=match?match.id:'';}
  if(!r.customerId&&r.customerName){const match=custByIdentity.get(custKey({name:r.customerName,phone:r.customerPhone})||'')
   ||curCustomers.find(c=>!c.isWithdrawalKhata&&normCustName(c.name)===normCustName(r.customerName)&&(!r.customerPhone||!normBdPhone(c.phone)||normBdPhone(c.phone)===normBdPhone(r.customerPhone)));
   if(match)r.customerId=match.id;}
  if(r.backupId&&(entryIds.has(String(r.backupId))||seenImportedIds.has(String(r.backupId)))){
   stats.entries.skipped++;continue;}
  if(r.backupId)seenImportedIds.add(String(r.backupId));
  if(!replace){const f=entryContentFp(r0),n=entryCounts.get(f)||0;
   if(n>0){entryCounts.set(f,n-1);stats.entries.skipped++;continue;}}
  await entries.add(r);stats.entries.added++;}
 const addUnique=async(key,coll,items,existing,make,fp)=>{
  const ids=new Set(existing.flatMap(x=>[x.id,x.backupId].filter(Boolean).map(String)));
  const counts=new Map();existing.forEach(x=>{const f=fp(x);counts.set(f,(counts.get(f)||0)+1);});
  const seen=new Set();
  for(const rawItem of items){const obj=make(rawItem);if(!obj){stats[key].skipped++;continue;}
   const bid=String(rawItem.backupId||rawItem.id||obj.backupId||'');
   if(bid&&(ids.has(bid)||seen.has(bid))){stats[key].skipped++;continue;}
   if(bid)seen.add(bid);
   if(!replace){const f=fp(obj),n=counts.get(f)||0;
    if(n>0){counts.set(f,n-1);stats[key].skipped++;continue;}}
   await coll.add(bid?{...obj,backupId:bid}:obj);stats[key].added++;}};
 await addUnique('closings',closings,(d.closings||[]).slice(0,5000),curClosings,c=>
  c&&validDate(c.date)?{date:c.date,openingCash:cleanNum(c.openingCash),incomeCash:cleanNum(c.incomeCash),
   expenseCash:cleanNum(c.expenseCash),expectedCash:cleanNum(c.expectedCash),closingCash:cleanNum(c.closingCash),
   difference:cleanNum(c.difference),note:cleanStr(c.note),operator:cleanStr(c.operator,60),operatorId:cleanStr(c.operatorId,80)}:null,
  x=>genericFp(x));
 // Stock: same name+unit already present = current quantity wins, no double stock.
 const stockKeys=new Set(curStock.map(x=>normCustName(x.name)+'|'+normCustName(x.unit)));
 for(const st of(d.stock||[]).slice(0,1000)){
  if(!st||!cleanStr(st.name,80)){stats.stock.skipped++;continue;}
  const obj={name:cleanStr(st.name,80),unit:cleanStr(st.unit,20)||'টা',
   quantity:Math.max(0,cleanNum(st.quantity,1000000)),lowLimit:Math.max(0,cleanNum(st.lowLimit,1000000)),
   purchasePrice:Math.max(0,cleanNum(st.purchasePrice)),sellingPrice:Math.max(0,cleanNum(st.sellingPrice)),
   supplier:cleanStr(st.supplier,80),note:cleanStr(st.note),backupId:cleanStr(st.backupId||st.id,80),
   movements:(Array.isArray(st.movements)?st.movements:[]).slice(-200)
    .filter(m=>m&&typeof m==='object').map(m=>({date:validDate(m.date)?m.date:todayStr(),
     delta:cleanNum(m.delta,1000000),quantity:Math.max(0,cleanNum(m.quantity,1000000)),
     note:cleanStr(m.note),operator:cleanStr(m.operator,60),operatorId:cleanStr(m.operatorId,80)}))};
  const k=normCustName(obj.name)+'|'+normCustName(obj.unit);
  if(stockKeys.has(k)){stats.stock.skipped++;continue;}
  stockKeys.add(k);await stock.add(obj);stats.stock.added++;}
 await addUnique('recurring',recurring,(d.recurring||[]).slice(0,500),curRecurring,r=>
  r&&cleanStr(r.category,80)&&Number(r.amount)>0?{category:cleanStr(r.category,80),
   description:cleanStr(r.description),amount:cleanNum(r.amount),
   paymentMethod:METHODS.includes(r.paymentMethod)?r.paymentMethod:'নগদ',
   dayOfMonth:Math.min(28,Math.max(1,Number(r.dayOfMonth)||1)),enabled:r.enabled!==false,
   lastGenerated:/^\d{4}-\d{2}$/.test(r.lastGenerated||'')?r.lastGenerated:''}:null,x=>genericFp(x));
 await addUnique('adjustments',adjustments,(d.adjustments||[]).slice(0,5000),curAdjustments,a=>
  a&&validDate(a.date)?{date:a.date,amount:cleanNum(a.amount),note:cleanStr(a.note),
   operator:cleanStr(a.operator,60),operatorId:cleanStr(a.operatorId,80)}:null,x=>genericFp(x));
 const haveSvc=new Set(curPrices.map(x=>normCustName(x.service)));
 for(const pr of(d.prices||[]).slice(0,500)){
  if(!pr||!cleanStr(pr.service,80)){stats.prices.skipped++;continue;}
  const svc=cleanStr(pr.service,80);
  if(haveSvc.has(normCustName(svc))){stats.prices.skipped++;continue;}
  await prices.add({service:svc,unit:cleanStr(pr.unit,20)||'টা',backupId:cleanStr(pr.backupId||pr.id,80),
   rate:Math.max(0,cleanNum(pr.rate)),cost:Math.max(0,cleanNum(pr.cost)),
   category:cleanStr(pr.category,40),enabled:pr.enabled!==false});
  haveSvc.add(normCustName(svc));stats.prices.added++;}
 if(replace&&d.settings&&typeof d.settings==='object')
  for(const k of PROFILE_KEYS)if(d.settings[k]!==undefined){
   if(k==='logo'&&d.settings[k]&&!/^data:image\/(png|jpeg|webp|gif);base64,/.test(String(d.settings[k])))continue;
   await setSetting(k,k==='monthlyGoal'?Math.max(0,cleanNum(d.settings[k]))
    :cleanStr(d.settings[k],k==='logo'?200000:200));}
 await addUnique('history',history,(d.history||[]).slice(0,20000),curHistory,h=>
  h&&cleanStr(h.action,80)?{action:cleanStr(h.action,80),entity:cleanStr(h.entity,40),
   entityId:cleanStr(h.entityId,80),detail:cleanStr(h.detail,500),operator:cleanStr(h.operator,60),operatorId:cleanStr(h.operatorId,80),
   before:null,after:null,at:h.at&&!isNaN(Date.parse(h.at))?new Date(h.at):new Date()}:null,
  x=>genericFp({...x,at:x.at?new Date(x.at).toISOString():''}));
 if(d.features&&typeof d.features==='object'){
  const srcP=(d.features.permissions&&typeof d.features.permissions==='object')?d.features.permissions:{};
  const cleanPerms={};
  for(const[un,v]of Object.entries(srcP).slice(0,50)){if(!v||typeof v!=='object')continue;
   cleanPerms[cleanStr(un,40).toLowerCase()]={addEntry:v.addEntry!==false&&v.canEntry!==false,
    giveDue:v.giveDue!==false&&v.canBaki!==false,
    deleteEntry:v.deleteEntry!==false&&v.canDelete!==false,
    viewProfit:v.viewProfit!==false&&v.canSeeProfit!==false,
    approvalAbove:Math.max(0,cleanNum(v.approvalAbove||0))};}
  const inst=(Array.isArray(d.features.installments)?d.features.installments:[]).slice(0,2000)
   .filter(x=>x&&typeof x==='object').map(x=>({id:cleanStr(x.id,80)||uid(),
    customerId:custIdMap.get(String(x.customerId||''))||(replace?'':cleanStr(x.customerId,80)),
    customerName:cleanStr(x.customerName,80),total:Math.max(0,cleanNum(x.total||0)),
    months:Math.min(60,Math.max(1,Number(x.months)||1)),createdAt:cleanStr(x.createdAt,40),
    items:(Array.isArray(x.items)?x.items:[]).slice(0,60).map(it=>({date:validDate(it&&it.date)?it.date:todayStr(),
     amount:Math.max(0,cleanNum(it&&it.amount||0)),paid:cleanBool(it&&it.paid),
     paidAt:cleanStr(it&&it.paidAt,40),receipt:cleanStr(it&&it.receipt,40)}))}))
   .filter(x=>x.customerId&&x.total>0);
  const supp=(Array.isArray(d.features.suppliers)?d.features.suppliers:[]).slice(0,2000)
   .filter(x=>x&&cleanStr(x.name,80)&&Number(x.amount)>0).map(x=>({id:cleanStr(x.id,80)||uid(),
    name:cleanStr(x.name,80),amount:cleanNum(x.amount),dueDate:validDate(x.dueDate)?x.dueDate:'',
    recurring:cleanBool(x.recurring),paid:cleanBool(x.paid),paidAt:cleanStr(x.paidAt,40),
    receipt:cleanStr(x.receipt,40),createdAt:cleanStr(x.createdAt,40)}));
  if(replace){await setSetting('featuresV73',{permissions:cleanPerms,installments:inst,suppliers:supp});
   stats.installments.added=inst.length;stats.suppliers.added=supp.length;}
  else{const cur=curFeatures||{permissions:{},installments:[],suppliers:[]};
   const union=(oldList,newList,key)=>{const seen=new Set((oldList||[]).map(x=>x.id||genericFp(x)));
    const out=[...(oldList||[])];let added=0,skipped=0;
    for(const x of newList){const k=x.id||genericFp(x);
     if(seen.has(k)||(oldList||[]).some(y=>genericFp({...y,id:''})===genericFp({...x,id:''}))){skipped++;continue;}
     seen.add(k);out.push(x);added++;}
    stats[key].added+=added;stats[key].skipped+=skipped;return out;};
   await setSetting('featuresV73',{permissions:cur.permissions||{},
    installments:union(cur.installments,inst,'installments'),
    suppliers:union(cur.suppliers,supp,'suppliers')});}}
 if(replace&&d.controls&&typeof d.controls==='object'){
  const c=d.controls;await setSetting('adminControls',{lockEdit:cleanBool(c.lockEdit),
   lockDelete:cleanBool(c.lockDelete),requireDeleteNote:cleanBool(c.requireDeleteNote),
   maxDiscountPct:Math.min(100,Math.max(0,Number(c.maxDiscountPct)||20)),
   shopOpenHour:Math.min(23,Math.max(0,Number(c.shopOpenHour)||8)),
   shopCloseHour:Math.min(24,Math.max(1,Number(c.shopCloseHour)||22)),
   operators:(Array.isArray(c.operators)?c.operators:[]).slice(0,10).map(x=>cleanStr(x,60)).filter(Boolean)});}
 if(replace&&d.backupSettings&&typeof d.backupSettings==='object')
  await setSetting('backupSettings',{autoSnapshot:d.backupSettings.autoSnapshot!==false,
   autoDrive:d.backupSettings.autoDrive!==false,
   keep:Math.min(60,Math.max(5,Number(d.backupSettings.keep)||30)),
   beforeRestore:d.backupSettings.beforeRestore!==false});
 // Staff accounts restore WITHOUT passwords: created disabled, admin sets a
 // new password from Admin Panel (reset-password enables). Existing users untouched.
 for(const ru of(Array.isArray(d.users)?d.users:[]).slice(0,50)){
  const un=cleanStr(ru&&ru.username,40).toLowerCase();
  if(!/^[a-z0-9_.-]{2,40}$/.test(un)||un===adminUsername()||un==='shamim'){stats.users.skipped++;continue;}
  if(await findUserByUsername(un)){stats.users.skipped++;continue;}
  await users.add({username:un,name:cleanStr(ru.name,60)||un,passwordHash:'',
   role:ru.role==='admin'?'admin':'user',disabled:true,needsPasswordReset:true,tokenVersion:0});
  stats.users.added++;}
 await syncedCustomers(); // baki re-derived from restored entries
 const skippedTotal=Object.values(stats).reduce((t,x)=>t+x.skipped,0);
 return{added:stats.entries.added,skipped:skippedTotal,stats,mode:replace?'full':'smart'};}

async function applyBackup(raw,replace){
 const p=prepareBackup(raw); // validate + checksum before any snapshot/mutation
 if(!p.entries.length&&!p.customers.length&&!p.d.stock.length&&!p.d.prices.length)
  throw new Error('Backup এ যোগ করার মতো ঠিক data নাই');
 const rollbackData=await buildBackup();
 if(usingMongo){
  let session=null;
  try{
   const mongoose=require('mongoose');
   session=await mongoose.startSession();
   session.startTransaction();
   activeSession=session;
   const result=await applyBackupInternal(raw,replace,p);
   await session.commitTransaction();
   activeSession=null;await session.endSession();
   return result;
  }catch(e){
   activeSession=null;
   if(session){try{await session.abortTransaction();}catch{}try{await session.endSession();}catch{}}
   const unsupported=/transaction|replica set|session/i.test(String(e&&e.message||''));
   if(!unsupported)throw new Error('Restore হয় নাই, আগের হিসাব ঠিক আছে: '+(e.message||e));
   console.warn('Mongo transaction unavailable, staged rollback restore:',e.message);
  }
 }
 try{
  return await applyBackupInternal(raw,replace,p);
 }catch(e){
  try{
   const rp=prepareBackup(rollbackData);
   await applyBackupInternal(rollbackData,true,rp);
  }catch(rb){console.error('Restore rollback failed:',rb.message);
   throw new Error('Restore মাঝপথে আটকেছে আর আগের অবস্থায় ফেরানো যায় নাই, safety snapshot থেকে restore করো');}
  throw new Error('Restore হয় নাই, আগের হিসাব ফিরিয়ে দেওয়া হয়েছে: '+(e.message||e));
 }
}
const snapshotMeta=s=>({id:s.id,createdAt:s.createdAt,reason:s.reason||'',operator:s.operator||'',
 counts:s.counts||{},sizeBytes:s.sizeBytes||0});
async function listSnapshots(){
 const list=await snapshots.list({createdAt:-1});
 return list.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
}
async function createSnapshot(reason,operator){
 const data=await buildBackup();
 const counts=data.counts||{entries:data.entries.length,customers:data.customers.length};
 const snap=await snapshots.add({reason:reason||'manual',operator:operator||'',
  counts,sizeBytes:Buffer.byteLength(JSON.stringify(data)),data});
 const all=await listSnapshots(); // keep last 30 only
 const cfg=await getBackupCfg();for(const old of all.slice(cfg.keep))await snapshots.remove(old.id);
 await setSetting('lastSnapshotAt',new Date().toISOString());
 return snap;
}
async function backupStatus(){
 const lastBackupAt=await getSetting('lastBackupAt','');
 const snaps=await listSnapshots().catch(()=>[]);
 const lastSnapshotAt=snaps.length?String(snaps[0].createdAt):'';
 const ageDays=lastBackupAt?Math.floor((Date.now()-Date.parse(lastBackupAt))/864e5):null;
 const drv=await getDriveCfg().catch(()=>({}));
 return{lastBackupAt,lastSnapshotAt,snapshotCount:snaps.length,settings:await getBackupCfg(),
  externalBackupAgeDays:ageDays,reminder:ageDays===null||ageDays>=7,
  driveConfigured:driveConfigured(),driveConnected:!!drv.refreshTokenEnc,
  driveLastBackupAt:drv.lastBackupAt||'',driveFolderName:drv.folderName||DRIVE_FOLDER_NAME};
}
const dhakaDateStr=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka'}).format(new Date());
let lastAutoCheck=0;
async function autoDailySnapshot(force=false){
 // Render free tier ঘুমিয়ে থাকে, তাই startup + ৬ ঘণ্টা interval-এর পাশাপাশি
 // dashboard/admin খুললেও (ঘণ্টায় সর্বোচ্চ ১বার check) আজকের snapshot নিশ্চিত করা হয়।
 if(!force&&Date.now()-lastAutoCheck<60*60*1000)return;
 lastAutoCheck=Date.now();
 try{
  const cfg=await getBackupCfg();if(!cfg.autoSnapshot){autoDailyDriveBackup();return;}
  const snaps=await listSnapshots();
  const todayDhaka=dhakaDateStr();
  const hasToday=snaps.some(s=>s.reason==='auto-daily'&&
   new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka'}).format(new Date(s.createdAt))===todayDhaka);
  if(!hasToday){await createSnapshot('auto-daily','system');
   console.log('💾 Auto daily backup snapshot তৈরি হয়েছে');}
 }catch(e){console.warn('⚠️ Auto snapshot হয় নাই:',e.message);}
 autoDailyDriveBackup();
}
// Daily summary text (share/copy) + quick search
app.get('/api/daily-summary',async(req,res)=>{
 const date=validDate(req.query.date)?req.query.date:todayStr();
 const list=(await liveEntries()).filter(e=>e.date===date);
 const s=summarize(list);
 const custs=await syncedCustomers();
 const totalDue=money(custs.reduce((t,c)=>t+(c.dueAmount||0),0)+(await unmatchedDueCalc(await liveEntries(),custs)).total);
 const shop=await getSetting('shopName','দোকান হিসাব');
 const byOp={};
 list.forEach(e=>{const n=(e.operator==='admin')?adminDisplayName():(e.operator||'অজানা');
  byOp[n]=byOp[n]||[];byOp[n].push(e);});
 const opLines=Object.entries(byOp).map(([n,v])=>{
  const o=summarize(v);return `👤 ${n}: বিক্রি ৳${o.sales}, হাতে ৳${o.collected}, খরচ ৳${o.expense}`;});
 const text=[`🖨️ ${shop} — ${date} এর হিসাব`,
  `💰 বিক্রি: ৳${s.sales}`,`💵 হাতে পাওয়া: ৳${s.collected}`,
  ...(s.personWithdrawn?[`💸 ব্যবসা থেকে নেওয়া: ৳${s.personWithdrawn}`]:[]),
  ...(s.personRepaid?[`↩️ ফেরত জমা: ৳${s.personRepaid}`]:[]),
  `🧾 খরচ: ৳${s.expense}`,
  `📒 মোট বাকি পাওনা: ৳${totalDue}`,
  ...(opLines.length?['— কে কত তুললো —',...opLines]:[])].join('\n');
 res.json({date,summary:s,totalDue,text});
});
app.get('/api/search',async(req,res)=>{
 const q=str(req.query.q,80).toLowerCase();
 if(q.length<2)return res.json({entries:[],customers:[],services:[]});
 const list=await liveEntries();
 const found=list.filter(e=>JSON.stringify({...e,customerPhone:''}).toLowerCase().includes(q)).slice(0,20);
 const custs=(await syncedCustomers(list))
  .filter(c=>JSON.stringify({...c,phone:'',whatsapp:'',messenger:''}).toLowerCase().includes(q)).slice(0,10);
 const svcs=(await prices.list())
  .filter(p=>String(p.service).toLowerCase().includes(q)).slice(0,10);
 const vpS=await canViewProfit(req);
 res.json({entries:found.map(e=>vpS?maskEntryPhone(e):stripCost(maskEntryPhone(e))),customers:custs.map(maskCustPhone),
  services:vpS?svcs:svcs.map(({cost,...x})=>x)});
});

// Export / backup / import
app.get('/api/export.csv',requireAdmin,async(req,res)=>{
 const list=(await liveEntries()).filter(e=>inRange(e,req.query.from,req.query.to));
 const esc=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t; // CSV formula injection guard
  return `"${t.replace(/"/g,'""')}"`;};
 const rows=[['Txn ID','তারিখ','সেভের সময় (ঢাকা)','ধরন','ক্যাটাগরি','মোট বিক্রি কিনা','তারিখ থেকে','তারিখ পর্যন্ত','পরিমাণ','রেট','হিসাবের মোট (৳)','বিক্রি/জমা (৳)','জমা (৳)','ছাড় (৳)','বাকি (৳)','পেমেন্ট মাধ্যম','গ্রাহক','গ্রাহকের মোবাইল','অপারেটর','নোট'],
  ...list.map(e=>[e.txnId||'',e.date,(e.savedAt||e.createdAt)?new Date(e.savedAt||e.createdAt).toLocaleString('en-GB',{timeZone:'Asia/Dhaka'}):'',e.isPayable?'দেনা':e.isPayablePayment?'দেনা পরিশোধ':e.isOwnerWithdrawal?'ব্যবসা থেকে নেওয়া':e.isOwnerRepayment?'ফেরত জমা':e.isCustomerPayment?'বাকি জমা':e.type==='income'?'আয়':'খরচ',e.category,
   e.isTotalEntry?'হ্যাঁ':'',e.dateFrom||'',e.dateTo||'',e.quantity||'',e.rate||'',e.grossAmount??e.amount,e.amount,paidOf(e),e.discountAmount||e.waivedAmount||0,e.dueAmount!==undefined?e.dueAmount:money(money(e.amount)-paidOf(e)),e.paymentMethod||'নগদ',e.customerName||'',e.customerPhone||'',e.operator||'',e.note||''])];
 res.setHeader('Content-Type','text/csv; charset=utf-8');
 res.setHeader('Content-Disposition','attachment; filename="dokan-hishab.csv"');
 res.send('\uFEFF'+rows.map(r=>r.map(esc).join(',')).join('\n'));
});

// ---- Designed Excel (.xlsx) exports: Nikosh Bangla, shop header, KPI cards,
// coloured tables, formula totals, filters/freeze panes and A4 print setup.
// CSV endpoints stay for compatibility; the UI now offers Excel first.
async function shopProfile(){
 return{name:await getSetting('shopName','দোকান হিসাব'),ownerName:await getSetting('ownerName',''),
  phone:await getSetting('phone',''),address:await getSetting('address',''),
  logo:await getSetting('logo',''),currency:await getSetting('currency','৳')};}
function sendXlsx(res,filename,workbook){
 res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 res.setHeader('Content-Disposition',`attachment; filename="${filename}"`);
 res.setHeader('Cache-Control','no-store');
 return res.send(workbook);}
const entryTypeText=e=>e.isPayable?'দেনা':e.isPayablePayment?'দেনা পরিশোধ':e.isOwnerWithdrawal?'ব্যবসা থেকে নেওয়া':e.isOwnerRepayment?'ফেরত জমা':e.isCustomerPayment?'বাকি জমা':e.type==='income'?'আয়':'খরচ';
const entryStatusText=e=>e.isPayable?'দেনা বাকি':e.isPayablePayment?'পরিশোধ':e.isOwnerWithdrawal?'পাওনা':e.isOwnerRepayment?'ফেরত':e.fullyReceived?'পুরো রিসিভ':paidOf(e)>=money(e.amount)?'জমা':paidOf(e)>0?'আংশিক':'বাকি';
const statusCell=e=>({v:entryStatusText(e),s:entryStatusText(e)==='বাকি'||entryStatusText(e)==='পাওনা'?XLS.statusDue:entryStatusText(e)==='আংশিক'?XLS.statusPartial:XLS.statusPaid});
const exportStamp=()=>new Date().toLocaleString('bn-BD',{timeZone:'Asia/Dhaka',dateStyle:'full',timeStyle:'short'});
function entrySheet(list,title,subtitle,summary,currentDue){
 return{name:'সব হিসাব',title,subtitle,tabColor:'FF4A3BD6',orientation:'landscape',
  kpis:summary?[['মোট বিক্রি',summary.sales],['হাতে পেয়েছি',summary.collected,'green'],
   currentDue!==undefined?['বর্তমান মোট বাকি',currentDue,'amber']:['বাকি গেছে',summary.bakiGeche,'amber'],
   ['মোট খরচ',summary.expense,'red']]:[],
  headers:['তারিখ','ধরন','কাজ / বিবরণ','গ্রাহক','মোট','জমা','বাকি','অবস্থা','রসিদ'],
  widths:[13,14,42,22,15,15,15,13,18],
  kinds:['date','center','text','text','money','money','money','center','latin'],
  rows:list.map(e=>[e.date,entryTypeText(e),
   [e.category||'',e.quantity&&e.rate?`${e.quantity} × ${e.rate}`:'',e.note||'',
    (e.waivedAmount||e.discountAmount)?`ছাড় ৳${money(e.waivedAmount||e.discountAmount)}`:''].filter(Boolean).join(' • '),
   e.customerName||'',money(e.grossAmount??e.amount),paidOf(e),entryDueOf(e),statusCell(e),e.txnId||'']),
  note:'আলাদা মোট উপরের KPI তে: বিক্রি, হাতে পেয়েছি, বাকি আর খরচ আলাদা, একসাথে যোগ করা হয় না। বাকি জমা নতুন বিক্রি নয়।'};}
function filteredExportEntries(list,req){
 const from=qstr(req.query.from,10),to=qstr(req.query.to,10),type=qstr(req.query.type,20),
  category=qstr(req.query.category,80),q=qstr(req.query.q,80),status=qstr(req.query.status,20),method=qstr(req.query.method,20);
 let out=list.filter(e=>inRange(e,from,to));
 if(type)out=out.filter(e=>e.type===type);
 if(category)out=out.filter(e=>e.category===category);
 if(method)out=out.filter(e=>(e.paymentMethod||'নগদ')===method);
 if(status)out=out.filter(e=>(e.paymentStatus||(paidOf(e)>=money(e.amount)?'paid':'due'))===status);
 if(q){const needle=q.toLowerCase();out=out.filter(e=>JSON.stringify(e).toLowerCase().includes(needle));}
 return out;}
app.get('/api/export.xlsx',requireAdmin,async(req,res)=>{
 const all=await liveEntries();
 const list=filteredExportEntries(all,req).slice().sort(byDateAsc);
 const summary=summarize(list);
 const dates=list.map(e=>e.date).filter(validDate).sort();
 const from=validDate(req.query.from)?req.query.from:(dates[0]||todayStr());
 const to=validDate(req.query.to)?req.query.to:(dates[dates.length-1]||todayStr());
 const subtitle=`${from} থেকে ${to} • ${list.length}টা হিসাব • তৈরি: ${exportStamp()}`;
 const byDay={};
 list.forEach(e=>{byDay[e.date]=byDay[e.date]||{date:e.date,sales:0,collected:0,bakiGeche:0,bakiCollected:0,expense:0,withdrawn:0,repaid:0};
  const d=byDay[e.date];
  if(isRevenue(e)){d.sales=money(d.sales+money(e.amount));d.bakiGeche=money(d.bakiGeche+entryDueOf(e));}
  if(isExpense(e))d.expense=money(d.expense+money(e.amount));
  if(e.type==='income'&&!e.isOwnerRepayment)d.collected=money(d.collected+paidOf(e));
  if(e.isCustomerPayment&&!e.isOwnerRepayment)d.bakiCollected=money(d.bakiCollected+paidOf(e));
  if(isWithdrawal(e))d.withdrawn=money(d.withdrawn+money(e.amount));
  if(isRepayment(e))d.repaid=money(d.repaid+paidOf(e));});
 const services=await serviceStats(list);
 const custs=(await syncedCustomers()).filter(c=>!c.isWithdrawalKhata);
 const currentDue=money(custs.reduce((t,c)=>t+Math.max(0,money(c.dueAmount)),0)+(await unmatchedDueCalc(all,custs)).total);
 const allDates=all.map(e=>e.date).filter(validDate).sort();
 const isAllRange=!allDates.length||(from<=allDates[0]&&to>=allDates[allDates.length-1]);
 const stockList=await stock.list();
 const shop=await shopProfile();
 const workbook=buildWorkbook({shop,title:`${shop.name} হিসাব রিপোর্ট`,sheets:[
  {name:'সারাংশ',title:'হিসাব সারাংশ',subtitle,tabColor:'FF172554',orientation:'portrait',
   kpis:[['মোট বিক্রি',summary.sales],['হাতে পেয়েছি',summary.collected,'green'],
    isAllRange?['বর্তমান মোট বাকি',currentDue,'amber']:['বাকি গেছে',summary.bakiGeche,'amber'],
    ['মোট খরচ',summary.expense,'red']],
   headers:['বিবরণ','টাকা'],widths:[36,22],kinds:['text','money'],
   rows:isAllRange?[
    ['মোট বিক্রি',summary.sales],
    ['হাতে পেয়েছি',summary.collected],
    ['বর্তমান মোট বাকি',currentDue],
    ['মোট খরচ',summary.expense],
    ['ক্যাশ থাকে',summary.cashLeft]]:[
    ['মোট বিক্রি',summary.sales],
    ['হাতে পেয়েছি',summary.collected],
    ['বাকি গেছে',summary.bakiGeche],
    ['বাকি আদায়',summary.bakiCollected],
    ['মোট খরচ',summary.expense],
    ['ক্যাশ থাকে',summary.cashLeft],
    ['বর্তমান মোট বাকি',currentDue]],
   note:`বাকি পাওনা ${custs.filter(c=>c.dueAmount>0).length} জন গ্রাহকের কাছে • বিস্তারিত পরের sheet গুলোতে`},
  entrySheet(list,'সব হিসাব',subtitle,summary,isAllRange?currentDue:undefined),
  {name:'দিন অনুযায়ী',title:'দিন অনুযায়ী হিসাব',subtitle,tabColor:'FF0F766E',orientation:'landscape',
   headers:['তারিখ','বিক্রি','হাতে পেয়েছি','বাকি গেছে','বাকি আদায়','খরচ'],
   widths:[15,17,17,17,17,17],kinds:['date','money','money','money','money','money'],
   rows:Object.values(byDay).sort((a,b)=>a.date.localeCompare(b.date)).map(d=>[d.date,d.sales,d.collected,d.bakiGeche,d.bakiCollected,d.expense]),
   totalLabel:'সর্বমোট',totalCols:[1,2,3,4,5]},
  {name:'সার্ভিস বিক্রি',title:'সার্ভিস অনুযায়ী বিক্রি',subtitle,tabColor:'FF7C3AED',orientation:'portrait',
   headers:['সার্ভিস','পরিমাণ','হিসাব সংখ্যা','মোট বিক্রি'],
   widths:[38,16,16,20],kinds:['text','number','number','money'],
   rows:services.filter(x=>x.sales>0).map(x=>[x.service,x.qty,x.count,x.sales]),
   totalLabel:'সর্বমোট',totalCols:[1,2,3]},
  {name:'খাতে খরচ',title:'খাত অনুযায়ী খরচ',subtitle,tabColor:'FFC92A2A',orientation:'portrait',
   headers:['খরচের খাত','টাকা'],widths:[42,20],kinds:['text','money'],
   rows:Object.entries(summary.expByCat||{}).sort((a,b)=>b[1]-a[1]),
   totalLabel:'সর্বমোট',totalCols:[1]},
  {name:'বাকি তালিকা',title:'গ্রাহকের বাকি তালিকা',subtitle:`তৈরি: ${exportStamp()} • মোবাইল masked`,tabColor:'FFB45309',orientation:'landscape',
   kpis:[['মোট বাকি',money(custs.reduce((t,c)=>t+money(c.dueAmount),0)),'amber'],['বাকি আছে',custs.filter(c=>c.dueAmount>0).length],['শূন্য বাকি',custs.filter(c=>!(c.dueAmount>0)).length,'green']],
   headers:['গ্রাহক','মোবাইল','মোট কেনাকাটা','মোট জমা','বর্তমান বাকি','শেষ বাকি'],
   widths:[28,16,17,17,17,15],kinds:['text','latin','money','money','money','date'],
   rows:custs.map(c=>[c.name,maskPhone(c.phone),money(c.totalPurchases),money(c.totalPaid),money(c.dueAmount),c.lastDueDate||'']),
   totalLabel:'সর্বমোট',totalCols:[2,3,4]},
  {name:'স্টক',title:'স্টক তালিকা',subtitle:`তৈরি: ${exportStamp()}`,tabColor:'FF087F5B',orientation:'landscape',
   headers:['আইটেম','পরিমাণ','কেনা দাম','বিক্রির দাম','স্টকের মূল্য','অবস্থা'],
   widths:[32,14,15,15,17,14],kinds:['text','number','money','money','money','center'],
   rows:stockList.map(x=>[x.name,money(x.quantity),money(x.purchasePrice),money(x.sellingPrice),money((x.quantity||0)*(x.purchasePrice||0)),(x.lowLimit&&money(x.quantity)<=money(x.lowLimit))?'কম আছে':'ঠিক আছে']),
   totalLabel:'সর্বমোট',totalCols:[4]}
 ]});
 await logHistory('Excel export','export','',`${list.length} entries ${from}..${to}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 return sendXlsx(res,`dokan-hishab-${from}-to-${to}.xlsx`,workbook);});
app.get('/api/customers.xlsx',async(req,res)=>{
 const custs=(await syncedCustomers()).filter(c=>!c.isWithdrawalKhata);
 const shop=await shopProfile();
 const workbook=buildWorkbook({shop,title:'বাকি তালিকা',sheets:[{
  name:'বাকি তালিকা',title:'গ্রাহকের বাকি তালিকা',subtitle:`তৈরি: ${exportStamp()} • মোবাইল masked`,
  tabColor:'FFB45309',orientation:'landscape',
  kpis:[['মোট বাকি',money(custs.reduce((t,c)=>t+money(c.dueAmount),0)),'amber'],['বাকি আছে',custs.filter(c=>c.dueAmount>0).length],['শূন্য বাকি',custs.filter(c=>!(c.dueAmount>0)).length,'green']],
  headers:['গ্রাহক','মোবাইল','মোট কেনাকাটা','মোট জমা','বর্তমান বাকি','শেষ বাকি'],
  widths:[28,16,17,17,17,15],kinds:['text','latin','money','money','money','date'],
  rows:custs.map(c=>[c.name,maskPhone(c.phone),money(c.totalPurchases),money(c.totalPaid),money(c.dueAmount),c.lastDueDate||'']),
  totalLabel:'সর্বমোট',totalCols:[2,3,4]}]});
 return sendXlsx(res,'baki-list.xlsx',workbook);});
app.get('/api/closings.xlsx',async(req,res)=>{
 const rows=(await closings.list()).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const shop=await shopProfile();
 const workbook=buildWorkbook({shop,title:'ক্যাশ ক্লোজিং রিপোর্ট',sheets:[{
  name:'ক্যাশ ক্লোজিং',title:'ক্যাশ ক্লোজিং রিপোর্ট',subtitle:`তৈরি: ${exportStamp()}`,
  tabColor:'FF0F766E',orientation:'landscape',
  headers:['তারিখ','হিসাবে থাকার কথা','গোনা ক্যাশ','পার্থক্য','বিবরণ'],
  widths:[15,20,17,15,42],kinds:['date','money','money','money','text'],
  rows:rows.map(c=>[c.date,money(c.expectedCash),money(c.closingCash),money(c.difference),c.note||'']),
  totalLabel:'মোট পার্থক্য',totalCols:[3],
  note:'হিসাবে থাকার কথা আর গোনা ক্যাশ দিন অনুযায়ী, যোগ করা হয় না; শুধু পার্থক্যের মোট দেখানো হয়েছে'}]});
 return sendXlsx(res,'cash-closing.xlsx',workbook);});
app.get('/api/customers/:id/statement.xlsx',async(req,res)=>{
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'গ্রাহক পাওয়া যায় নাই'});
 const list=await liveEntries(),custs=await customers.list(),allIds=new Set(custs.map(x=>x.id));
 const view=await customerView(c,list),calc=customerDueCalc(view,list,allIds);
 let balance=money(view.openingDue||0);
 const woRows=(view.writeOffs||[]).map(w=>({date:w.date,isWriteOff:true,amount:money(w.amount),note:w.note||''}));
 const ledger=[...calc.mine,...woRows].sort(byDateAsc).map(e=>{
  if(e.isWriteOff){balance=money(balance-money(e.amount));
   return[e.date,'বাকি মাফ'+(e.note?' • '+e.note:''),0,money(e.amount),Math.max(0,balance),''];}
  if(isRevenue(e))balance=money(balance+entryDueOf(e));
  if(e.isCustomerPayment)balance=money(balance-paidOf(e));
  return[e.date,[e.isCustomerPayment?'বাকি জমা':(e.category||entryTypeText(e)),e.note||''].filter(Boolean).join(' • '),
   money(e.grossAmount??e.amount),paidOf(e),Math.max(0,balance),e.txnId||''];});
 const shop=await shopProfile();
 const subtitle=`গ্রাহক: ${view.name}${view.phone?' • '+view.phone:''} • তৈরি: ${exportStamp()}`;
 const workbook=buildWorkbook({shop,title:`${view.name} এর স্টেটমেন্ট`,sheets:[
  {name:'স্টেটমেন্ট',title:'গ্রাহক স্টেটমেন্ট',subtitle,tabColor:'FF172554',orientation:'portrait',
   kpis:[['মোট কেনাকাটা',money(view.totalPurchases)],['মোট জমা',money(view.totalPaid),'green'],['বর্তমান বাকি',money(view.dueAmount),'amber']],
   headers:['তারিখ','কাজ / বিবরণ','মোট','জমা','বাকি ব্যালেন্স','রসিদ'],
   widths:[14,44,16,16,17,18],
   kinds:['date','text','money','money','money','latin'],
   rows:ledger,
   note:'মোট কেনাকাটা, মোট জমা আর বর্তমান বাকি উপরের KPI তে আলাদা; বাকি ব্যালেন্স প্রতিটা হিসাবের পরের অবস্থা'}]});
 return sendXlsx(res,'customer-statement.xlsx',workbook);});
app.get('/api/admin/audit.xlsx',requireAdmin,async(req,res)=>{
 const list=await auditList(req.query),shop=await shopProfile();
 const workbook=buildWorkbook({shop,title:'অডিট লগ',sheets:[{
  name:'অডিট লগ',title:'অডিট লগ',subtitle:`তৈরি: ${exportStamp()}`,tabColor:'FF495057',orientation:'landscape',
  headers:['সময়','অপারেটর','কাজ','ধরন','বিবরণ'],
  widths:[22,18,24,16,72],kinds:['latin','text','text','center','text'],
  rows:list.map(h=>[new Date(h.at).toLocaleString('en-GB',{timeZone:'Asia/Dhaka'}),h.operator||'',h.action||'',h.entity||'',h.detail||''])}]});
 return sendXlsx(res,'audit-log.xlsx',workbook);});
app.put('/api/admin/backup/settings',requireAdmin,async(req,res)=>{
 const cur=await getBackupCfg(),next={...cur};
 if(req.body.autoSnapshot!==undefined)next.autoSnapshot=!!req.body.autoSnapshot;
 if(req.body.autoDrive!==undefined)next.autoDrive=!!req.body.autoDrive;
 if(req.body.beforeRestore!==undefined)next.beforeRestore=!!req.body.beforeRestore;
 if(req.body.keep!==undefined)next.keep=Math.min(60,Math.max(5,Number(req.body.keep)||30));
 await setSetting('backupSettings',next);
 await logHistory('Backup setting','backup','',JSON.stringify(next),{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true,settings:next,status:await backupStatus()});});

// Standard portable bundle: ZIP (stored, no dependency) with manifest,
// full JSON, and plain CSV tables any third-party tool can read/import.
const CRC_TABLE=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;
 for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=buf=>{let c=0xFFFFFFFF;for(const b of buf)c=CRC_TABLE[(c^b)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;};
function makeZip(files){
 const locals=[],centrals=[];let offset=0;
 for(const f of files){const name=Buffer.from(f.name),data=Buffer.isBuffer(f.data)?f.data:Buffer.from(String(f.data));
  const crc=crc32(data),local=Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);
  local.writeUInt16LE(0,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);
  local.writeUInt32LE(data.length,22);local.writeUInt16LE(name.length,26);
  locals.push(local,name,data);
  const cen=Buffer.alloc(46);cen.writeUInt32LE(0x02014b50,0);cen.writeUInt16LE(20,4);
  cen.writeUInt16LE(20,6);cen.writeUInt16LE(0x800,8);cen.writeUInt32LE(crc,16);
  cen.writeUInt32LE(data.length,20);cen.writeUInt32LE(data.length,24);
  cen.writeUInt16LE(name.length,28);cen.writeUInt32LE(offset,42);
  centrals.push(cen,name);offset+=30+name.length+data.length;}
 const cenSize=centrals.reduce((t,b)=>t+b.length,0),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);
 end.writeUInt32LE(cenSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,...centrals,end]);}
const csvCell=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;
 return '"'+t.replace(/"/g,'""')+'"';};
const toCsv=(headers,rows)=>'\uFEFF'+[headers,...rows].map(r=>r.map(csvCell).join(',')).join('\n');
async function buildBackupZip(){
 const d=await buildBackup();
 const manifest={format:'dokan-hishab-backup-bundle',schemaVersion:9,exportedAt:d.exportedAt,
  shopName:d.settings.shopName,checksum:d.checksum,counts:d.counts,
  files:['backup.json','entries.csv','customers.csv','stock.csv','prices.csv','README.txt']};
 return{data:d,zip:makeZip([
  {name:'manifest.json',data:JSON.stringify(manifest,null,2)},
  {name:'backup.json',data:JSON.stringify(d,null,2)},
  {name:'entries.csv',data:toCsv(['id','date','type','category','amount','paidAmount','dueAmount','customerName','customerPhone','paymentMethod','quantity','rate','note','operator','txnId'],
   d.entries.map(e=>[e.backupId,e.date,e.type,e.category,e.amount,e.paidAmount,e.dueAmount,e.customerName,e.customerPhone,e.paymentMethod,e.quantity,e.rate,e.note,e.operator,e.txnId]))},
  {name:'customers.csv',data:toCsv(['id','name','phone','whatsapp','messenger','address','openingDue','dueAmount','creditLimit','promiseDate','note'],
   d.customers.map(c=>[c.backupId,c.name,c.phone,c.whatsapp,c.messenger,c.address,c.openingDue,c.dueAmount,c.creditLimit,c.promiseDate,c.note]))},
  {name:'stock.csv',data:toCsv(['id','name','unit','quantity','lowLimit','purchasePrice','sellingPrice','supplier','note'],
   d.stock.map(x=>[x.backupId,x.name,x.unit,x.quantity,x.lowLimit,x.purchasePrice,x.sellingPrice,x.supplier,x.note]))},
  {name:'prices.csv',data:toCsv(['id','service','unit','rate','cost','category','enabled'],
   d.prices.map(x=>[x.backupId,x.service,x.unit,x.rate,x.cost,x.category,x.enabled]))},
  {name:'README.txt',data:'DIGITAL POINT Dokan Hishab standard backup bundle\n\nbackup.json = full restore file (schemaVersion 9, SHA-256 checksum inside).\nentries.csv / customers.csv / stock.csv / prices.csv = plain tables for Excel or third-party import.\nRestore: Admin > Backup > file choose > Smart Restore (duplicates are skipped automatically).\nPasswords and Drive tokens are never included.\n'}])};}
app.post('/api/admin/backup/validate',requireAdmin,async(req,res)=>{
 try{res.json(await backupPreview(req.body||{}));}catch(e){res.status(400).json({error:e.message});}});
app.post('/api/admin/backup/full-now',requireAdmin,async(req,res)=>{
 const snap=await createSnapshot('manual',operatorOf(req));
 let drive=null,driveError='';
 const cfg=await getDriveCfg().catch(()=>({}));
 if(driveConfigured()&&cfg.refreshTokenEnc){
  try{drive=await driveUploadBackup(operatorOf(req),'manual-full');}
  catch(e){driveError=e.message;await saveDriveCfg({lastError:e.message}).catch(()=>{});}}
 await logHistory('Full backup','backup',snap.id,
  `${snap.counts.entries||0} entries${drive?' + Drive':''}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json({ok:true,snapshot:snapshotMeta(snap),drive,driveError,
  driveConnected:!!cfg.refreshTokenEnc});});
app.get('/api/backup.json',requireAdmin,async(req,res)=>{
 const data=await buildBackup();
 await setSetting('lastBackupAt',data.exportedAt);
 await logHistory('Backup download','backup','',`${data.entries.length} entries`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.setHeader('Content-Disposition',
  `attachment; filename="dokan-hishab-backup-${todayStr()}.json"`);
 res.json(data);
});
app.get('/api/backup.zip',requireAdmin,async(req,res)=>{
 const{data,zip}=await buildBackupZip();
 await setSetting('lastBackupAt',data.exportedAt);
 await logHistory('Backup ZIP download','backup','',`${data.entries.length} entries`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.setHeader('Content-Type','application/zip');
 res.setHeader('Content-Disposition',`attachment; filename="dokan-hishab-backup-${todayStr()}.zip"`);
 res.send(zip);});
app.post('/api/import',requireAdmin,async(req,res)=>{
 const replace=req.query.replace==='1';
 try{
  prepareBackup(req.body||{}); // invalid/tampered file must not evict snapshots
  if((await getBackupCfg()).beforeRestore)await createSnapshot('pre-restore',operatorOf(req));
  const result=await applyBackup(req.body||{},replace);
  await logHistory('Import','backup','',
   `${result.added} entries added, ${result.skipped} duplicate/invalid skipped (${result.mode})`,
   {operator:operatorOf(req),operatorId:operatorIdOf(req)});
  res.json({ok:true,...result});
 }catch(e){res.status(400).json({error:e.message});}
});
// ---- Snapshot admin routes ----
app.get('/api/admin/snapshots',requireAdmin,async(req,res)=>{
 const list=await listSnapshots();
 res.json({snapshots:list.map(snapshotMeta),status:await backupStatus(),
  note:'Snapshot একই database এ থাকে, ভুলে মোছা/বদল থেকে বাঁচায়। Atlas পুরা নষ্ট হলে বাঁচতে বাইরে JSON backup file রাখতেই হবে।'});
});
app.post('/api/admin/snapshots',requireAdmin,async(req,res)=>{
 const snap=await createSnapshot('manual',operatorOf(req));
 await logHistory('Snapshot তৈরি','backup',snap.id,`${snap.counts.entries} entries`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json(snapshotMeta(snap));
});
app.get('/api/admin/snapshots/:id.json',requireAdmin,async(req,res)=>{
 const snap=await snapshots.get(req.params.id);
 if(!snap)return res.status(404).json({error:'Snapshot পাওয়া যায় নাই'});
 await setSetting('lastBackupAt',new Date().toISOString()); // external copy taken
 const d=String(snap.createdAt).slice(0,10);
 res.setHeader('Content-Disposition',`attachment; filename="dokan-hishab-backup-${d}.json"`);
 res.json(snap.data);
});
app.post('/api/admin/snapshots/:id/restore',requireAdmin,async(req,res)=>{
 const snap=await snapshots.get(req.params.id);
 if(!snap)return res.status(404).json({error:'Snapshot পাওয়া যায় নাই'});
 try{
  prepareBackup(snap.data);
  if((await getBackupCfg()).beforeRestore)await createSnapshot('pre-restore',operatorOf(req));
  const result=await applyBackup(snap.data,true);
  await logHistory('Snapshot restore','backup',snap.id,
   `${String(snap.createdAt).slice(0,10)} এর snapshot থেকে ${result.added} entries, ${result.skipped} skipped`,
   {operator:operatorOf(req),operatorId:operatorIdOf(req)});
  res.json({ok:true,...result});
 }catch(e){res.status(400).json({error:e.message});}
});
app.delete('/api/admin/snapshots/:id',requireAdmin,async(req,res)=>{
 const ok=await snapshots.remove(req.params.id);
 await logHistory('Snapshot মোছা','backup',req.params.id,'',{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok});
});


// ---- Google Drive auto-backup (OAuth, admin only) ----
// Refresh token is encrypted (AES-256-GCM, key from SESSION_SECRET/ADMIN_PASSWORD)
// and stored server-side in settings; it is NEVER sent to the client.
// Scope drive.file: app can only see/manage files & folders it created itself.
const DRIVE_FOLDER_NAME='Dokan Hishab Backup';
const driveClientId=()=>process.env.GOOGLE_CLIENT_ID||'';
const driveClientSecret=()=>process.env.GOOGLE_CLIENT_SECRET||'';
const driveConfigured=()=>!!(driveClientId()&&driveClientSecret());
const driveAuthBase=()=>process.env.GOOGLE_AUTH_URL||'https://accounts.google.com/o/oauth2/v2/auth';
const driveTokenUrl=()=>process.env.GOOGLE_TOKEN_URL||'https://oauth2.googleapis.com/token';
const driveApiBase=()=>(process.env.DRIVE_API_BASE||'https://www.googleapis.com/drive/v3').replace(/\/$/,'');
const driveUploadBase=()=>(process.env.DRIVE_UPLOAD_BASE||'https://www.googleapis.com/upload/drive/v3').replace(/\/$/,'');
const driveRedirectUri=req=>process.env.GOOGLE_REDIRECT_URI||
 `${req.protocol}://${req.get('host')}/api/admin/drive/callback`;
function driveKey(){return crypto.createHash('sha256').update('drive:'+sessionSecret).digest();}
function encryptSecret(plain){const iv=crypto.randomBytes(12);
 const c=crypto.createCipheriv('aes-256-gcm',driveKey(),iv);
 const enc=Buffer.concat([c.update(String(plain),'utf8'),c.final()]);
 return ['gcm',iv.toString('base64url'),c.getAuthTag().toString('base64url'),enc.toString('base64url')].join('$');}
function decryptSecret(stored){try{
 const[algo,iv,tag,enc]=String(stored||'').split('$');
 if(algo!=='gcm')return '';
 const d=crypto.createDecipheriv('aes-256-gcm',driveKey(),Buffer.from(iv,'base64url'));
 d.setAuthTag(Buffer.from(tag,'base64url'));
 return Buffer.concat([d.update(Buffer.from(enc,'base64url')),d.final()]).toString('utf8');
 }catch{return '';}}
async function getDriveCfg(){return await getSetting('googleDrive',null)||{};}
async function saveDriveCfg(patch){const cur=await getDriveCfg();
 const next={...cur,...patch};await setSetting('googleDrive',next);return next;}
let driveTokenCache={token:'',exp:0};
async function driveAccessToken(){
 if(driveTokenCache.token&&driveTokenCache.exp>Date.now()+60000)return driveTokenCache.token;
 const cfg=await getDriveCfg();
 const refresh=decryptSecret(cfg.refreshTokenEnc||'');
 if(!driveConfigured())throw new Error('Google Drive setup করা নাই (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET নাই)');
 if(!refresh)throw new Error('Google Drive connect করা নাই, Admin Panel থেকে connect করো');
 const r=await fetch(driveTokenUrl(),{method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({client_id:driveClientId(),client_secret:driveClientSecret(),
   refresh_token:refresh,grant_type:'refresh_token'})});
 const j=await r.json().catch(()=>({}));
 if(!r.ok||!j.access_token)throw new Error('Drive token পাওয়া যায় নাই: '+(j.error_description||j.error||r.status));
 driveTokenCache={token:j.access_token,exp:Date.now()+(Number(j.expires_in)||3600)*1000};
 return driveTokenCache.token;}
async function driveApi(path,opts={}){
 const token=await driveAccessToken();
 const r=await fetch(driveApiBase()+path,{...opts,headers:{
  Authorization:'Bearer '+token,...(opts.headers||{})}});
 const text=await r.text();
 let j=null;try{j=JSON.parse(text);}catch{}
 if(!r.ok)throw new Error('Drive error '+r.status+': '+((j&&j.error&&j.error.message)||text.slice(0,200)));
 return j;}
async function driveEnsureFolder(){
 const cfg=await getDriveCfg();
 if(cfg.folderId){
  try{const f=await driveApi('/files/'+encodeURIComponent(cfg.folderId)+'?fields=id,name,trashed');
   if(f&&!f.trashed)return f;}catch{/* folder gone, recreate below */}
 }
 const created=await driveApi('/files',{method:'POST',
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({name:cfg.folderName||DRIVE_FOLDER_NAME,
   mimeType:'application/vnd.google-apps.folder'})});
 await saveDriveCfg({folderId:created.id,folderName:created.name||DRIVE_FOLDER_NAME});
 return created;}
let driveUploadInFlight=null;
function driveUploadBackup(operator,reason){
 if(driveUploadInFlight)return driveUploadInFlight; // no duplicate concurrent uploads
 driveUploadInFlight=driveUploadBackupInner(operator,reason)
  .finally(()=>{driveUploadInFlight=null;});
 return driveUploadInFlight;}
async function driveUploadBackupInner(operator,reason){
 const folder=await driveEnsureFolder();
 const data=await buildBackup();
 const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,16);
 const name=`dokan-hishab-backup-${dhakaDateStr()}-${stamp.slice(11)}.json`;
 const boundary='dh'+crypto.randomBytes(12).toString('hex');
 const meta=JSON.stringify({name,parents:[folder.id],mimeType:'application/json',
  description:'Dokan Hishab auto backup '+(reason||'')});
 const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`+
  `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data)}\r\n--${boundary}--`;
 const token=await driveAccessToken();
 const r=await fetch(driveUploadBase()+'/files?uploadType=multipart&fields=id,name,size,createdTime',
  {method:'POST',headers:{Authorization:'Bearer '+token,
   'Content-Type':'multipart/related; boundary='+boundary},body});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error('Drive upload হয় নাই: '+((j.error&&j.error.message)||r.status));
 const now=new Date().toISOString();
 await saveDriveCfg({lastBackupAt:now,lastBackupFile:j.name||name,lastBackupId:j.id||'',lastError:''});
 try{const keep=(await getBackupCfg()).keep;
  const q=encodeURIComponent(`'${folder.id}' in parents and trashed=false`);
  const list=await driveApi(`/files?q=${q}&fields=files(id,name,createdTime)&orderBy=createdTime desc&pageSize=100`);
  for(const old of(list.files||[]).slice(keep))
   await driveApi('/files/'+encodeURIComponent(old.id),{method:'DELETE'}).catch(()=>{});
 }catch{}
 await setSetting('lastBackupAt',now); // external copy exists now
 await logHistory('Drive backup','backup',j.id||'',
  `${j.name||name} (${data.entries.length} entries, ${reason||'manual'})`,{operator:operator||''});
 return{id:j.id,name:j.name||name,size:j.size||null,createdTime:j.createdTime||now,
  entries:data.entries.length,folderId:folder.id,folderName:folder.name};}
let lastDriveAutoTry=0;
async function autoDailyDriveBackup(){
 try{
  const cfg=await getDriveCfg();
  if(!driveConfigured()||!cfg.refreshTokenEnc||cfg.autoDaily===false||!(await getBackupCfg()).autoDrive)return;
  const today=dhakaDateStr();
  const lastDay=cfg.lastBackupAt?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka'})
   .format(new Date(cfg.lastBackupAt)):'';
  if(lastDay===today)return;
  if(Date.now()-lastDriveAutoTry<60*60*1000)return; // retry at most hourly on failure
  lastDriveAutoTry=Date.now();
  const up=await driveUploadBackup('system','auto-daily');
  console.log('☁️ Google Drive auto backup হয়েছে:',up.name);
 }catch(e){
  console.warn('⚠️ Drive auto backup হয় নাই:',e.message);
  try{await saveDriveCfg({lastError:e.message,lastErrorAt:new Date().toISOString()});}catch{}
 }}
const driveSetupSteps=req=>[
 '১) console.cloud.google.com এ যাও, নতুন project বানাও (নাম: Dokan Hishab)',
 '২) APIs & Services → Library → Google Drive API চালু (Enable) করো',
 '৩) APIs & Services → OAuth consent screen: External, app name Dokan Hishab, নিজের email দাও; Test users এ নিজের Gmail যোগ করো',
 '৪) APIs & Services → Credentials → Create credentials → OAuth client ID → Web application',
 '৫) Authorized redirect URI তে হুবহু এইটা বসাও: '+driveRedirectUri(req),
 '৬) Client ID আর Client Secret কপি করে Render dashboard → dokan-hishab → Environment এ GOOGLE_CLIENT_ID আর GOOGLE_CLIENT_SECRET নামে বসাও, save/deploy করো',
 '৭) তারপর এই Admin Panel এ এসে "Google Drive Connect করো" চাপো, নিজের Drive account বেছে Allow দাও'];
async function driveStatus(req){
 const cfg=await getDriveCfg();
 return{configured:driveConfigured(),connected:!!cfg.refreshTokenEnc,
  email:cfg.email||'',folderId:cfg.folderId||'',folderName:cfg.folderName||DRIVE_FOLDER_NAME,
  folderLink:cfg.folderLink||'',autoDaily:cfg.autoDaily!==false,
  lastBackupAt:cfg.lastBackupAt||'',lastBackupFile:cfg.lastBackupFile||'',
  lastError:cfg.lastError||'',connectedAt:cfg.connectedAt||'',
  redirectUri:driveRedirectUri(req),
  setupSteps:driveConfigured()?[]:driveSetupSteps(req)};}
app.get('/api/admin/drive/status',requireAdmin,async(req,res)=>{
 autoDailyDriveBackup();
 res.json(await driveStatus(req));});
app.get('/api/admin/drive/connect',requireAdmin,(req,res)=>{
 if(!driveConfigured())return res.status(503).json({
  error:'Google Drive setup করা নাই। আগে Google Cloud থেকে Client ID/Secret বানিয়ে Render Environment এ GOOGLE_CLIENT_ID আর GOOGLE_CLIENT_SECRET বসাও।',
  setupSteps:driveSetupSteps(req),redirectUri:driveRedirectUri(req)});
 const stateBody=b64u({uid:req.user.id,username:req.user.username,exp:Date.now()+10*60*1000});
 const state=stateBody+'.'+crypto.createHmac('sha256',sessionSecret).update('drive:'+stateBody).digest('base64url');
 const params=new URLSearchParams({client_id:driveClientId(),
  redirect_uri:driveRedirectUri(req),response_type:'code',
  scope:'https://www.googleapis.com/auth/drive.file openid email',
  access_type:'offline',prompt:'consent',state});
 res.json({url:driveAuthBase()+'?'+params.toString()});});
app.get('/api/admin/drive/callback',async(req,res)=>{
 const fail=msg=>res.redirect('/?drive=error&msg='+encodeURIComponent(msg));
 try{
  const{ code,state,error}=req.query;
  if(error)return fail('Google অনুমতি দেয় নাই: '+error);
  const[body,sig]=String(state||'').split('.');
  const exp=crypto.createHmac('sha256',sessionSecret).update('drive:'+body).digest('base64url');
  if(!body||!safeEqual(sig||'',exp))return fail('ভুল/মেয়াদ শেষ link, Admin Panel থেকে আবার connect করো');
  const payload=JSON.parse(Buffer.from(body,'base64url').toString());
  if(!payload.exp||payload.exp<Date.now())return fail('Link এর মেয়াদ শেষ, আবার connect করো');
  if(payload.uid!=='env-admin'){
   const su=await users.get(payload.uid).catch(()=>null);
   if(!su||su.disabled||su.role!=='admin')return fail('শুধু অ্যাডমিন Drive connect করতে পারবে');}
  if(!code)return fail('Google code পাঠায় নাই');
  const r=await fetch(driveTokenUrl(),{method:'POST',
   headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({code:String(code),client_id:driveClientId(),
    client_secret:driveClientSecret(),redirect_uri:driveRedirectUri(req),
    grant_type:'authorization_code'})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!j.access_token)return fail('Token পাওয়া যায় নাই: '+(j.error_description||j.error||r.status));
  const prev=await getDriveCfg();
  const refresh=j.refresh_token||decryptSecret(prev.refreshTokenEnc||'');
  if(!refresh)return fail('Refresh token আসে নাই, Google account এর third-party access সরিয়ে আবার connect করো');
  let email='';
  try{const u=await fetch((process.env.GOOGLE_USERINFO_URL||'https://openidconnect.googleapis.com/v1/userinfo'),
   {headers:{Authorization:'Bearer '+j.access_token}});
   const uj=await u.json().catch(()=>({}));email=uj.email||'';}catch{}
  driveTokenCache={token:j.access_token,exp:Date.now()+(Number(j.expires_in)||3600)*1000};
  await saveDriveCfg({refreshTokenEnc:encryptSecret(refresh),email,
   connectedAt:new Date().toISOString(),autoDaily:true,lastError:''});
  const folder=await driveEnsureFolder().catch(()=>null);
  await logHistory('Drive connect','backup','',email||'Google Drive connected',{operator:adminDisplayName()});
  // first backup right away so owner sees it working
  driveUploadBackup(adminDisplayName(),'first-connect').catch(async e=>{
   try{await saveDriveCfg({lastError:e.message});}catch{}});
  return res.redirect('/?drive=connected');
 }catch(e){return fail(e.message);}});
app.post('/api/admin/drive/disconnect',requireAdmin,async(req,res)=>{
 const cfg=await getDriveCfg();
 const refresh=decryptSecret(cfg.refreshTokenEnc||'');
 if(refresh)fetch(process.env.GOOGLE_REVOKE_URL||'https://oauth2.googleapis.com/revoke',
  {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({token:refresh})}).catch(()=>{});
 driveTokenCache={token:'',exp:0};
 await saveDriveCfg({refreshTokenEnc:'',email:'',connectedAt:''});
 await logHistory('Drive disconnect','backup','','',{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true});});
app.put('/api/admin/drive/settings',requireAdmin,async(req,res)=>{
 const patch={};
 if(req.body.autoDaily!==undefined)patch.autoDaily=!!req.body.autoDaily;
 if(req.body.folderLink!==undefined){
  const link=str(req.body.folderLink,500);
  if(link&&!/^https:\/\/(drive|docs)\.google\.com\//.test(link))
   return res.status(400).json({error:'শুধু Google Drive এর link দাও'});
  patch.folderLink=link;}
 if(req.body.folderName!==undefined)patch.folderName=str(req.body.folderName,80)||DRIVE_FOLDER_NAME;
 await saveDriveCfg(patch);
 res.json(await driveStatus(req));});
app.get('/api/admin/drive/folders',requireAdmin,async(req,res)=>{
 try{
  const q=encodeURIComponent("mimeType='application/vnd.google-apps.folder' and trashed=false");
  const j=await driveApi(`/files?q=${q}&fields=files(id,name,createdTime)&orderBy=name&pageSize=100`);
  const cfg=await getDriveCfg();
  res.json({folders:j.files||[],selectedId:cfg.folderId||'',
   note:'App শুধু নিজের বানানো folder দেখতে পায় (drive.file permission), তাই backup folder app দিয়েই বানাও।'});
 }catch(e){res.status(400).json({error:e.message});}});
app.post('/api/admin/drive/folders',requireAdmin,async(req,res)=>{
 try{
  const name=str(req.body.name,80)||DRIVE_FOLDER_NAME;
  const created=await driveApi('/files',{method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder'})});
  await saveDriveCfg({folderId:created.id,folderName:created.name||name});
  await logHistory('Drive folder','backup',created.id,created.name||name,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
  res.status(201).json({id:created.id,name:created.name||name});
 }catch(e){res.status(400).json({error:e.message});}});
app.post('/api/admin/drive/folder',requireAdmin,async(req,res)=>{
 try{
  const id=str(req.body.folderId,120);
  if(!id)return res.status(400).json({error:'folder বেছে দাও'});
  const f=await driveApi('/files/'+encodeURIComponent(id)+'?fields=id,name,mimeType,trashed');
  if(!f||f.trashed||f.mimeType!=='application/vnd.google-apps.folder')
   return res.status(400).json({error:'এইটা ঠিক folder না'});
  await saveDriveCfg({folderId:f.id,folderName:f.name});
  res.json({ok:true,folderId:f.id,folderName:f.name});
 }catch(e){res.status(400).json({error:e.message});}});
app.post('/api/admin/drive/backup-now',requireAdmin,async(req,res)=>{
 try{res.status(201).json(await driveUploadBackup(operatorOf(req),'manual'));}
 catch(e){await saveDriveCfg({lastError:e.message}).catch(()=>{});
  res.status(400).json({error:e.message});}});
app.get('/api/admin/drive/backups',requireAdmin,async(req,res)=>{
 try{
  const folder=await driveEnsureFolder();
  const q=encodeURIComponent(`'${folder.id}' in parents and trashed=false`);
  const j=await driveApi(`/files?q=${q}&fields=files(id,name,size,createdTime,modifiedTime)&orderBy=createdTime desc&pageSize=100`);
  res.json({folder:{id:folder.id,name:folder.name},backups:j.files||[],
   status:await driveStatus(req)});
 }catch(e){res.status(400).json({error:e.message});}});
app.post('/api/admin/drive/backups/:id/restore',requireAdmin,async(req,res)=>{
 try{
  const token=await driveAccessToken();
  const r=await fetch(driveApiBase()+'/files/'+encodeURIComponent(req.params.id)+'?alt=media',
   {headers:{Authorization:'Bearer '+token}});
  if(!r.ok)throw new Error('Drive থেকে backup নামানো যায় নাই ('+r.status+')');
  const data=await r.json().catch(()=>null);
  if(!data||typeof data!=='object')throw new Error('Drive backup file ঠিক নাই');
  const replace=req.body&&req.body.replace===false?false:true;
  prepareBackup(data);
  if((await getBackupCfg()).beforeRestore)await createSnapshot('pre-restore',operatorOf(req));
  const result=await applyBackup(data,replace);
  await logHistory('Drive restore','backup',req.params.id,
   `${result.added} entries added, ${result.skipped} skipped (${result.mode})`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
  res.json({ok:true,...result});
 }catch(e){res.status(400).json({error:e.message});}});
app.delete('/api/admin/drive/backups/:id',requireAdmin,async(req,res)=>{
 try{await driveApi('/files/'+encodeURIComponent(req.params.id),{method:'DELETE'});
  await logHistory('Drive backup মোছা','backup',req.params.id,'',{operator:operatorOf(req),operatorId:operatorIdOf(req)});
  res.json({ok:true});}
 catch(e){res.status(400).json({error:e.message});}});

// Services (prices extended)
app.get('/api/prices',async(req,res)=>{const l=await prices.list();res.json((await canViewProfit(req))?l:l.map(({cost,...x})=>x));});
app.post('/api/prices',requireAdmin,async(req,res)=>{
 if(!str(req.body.service))return res.status(400).json({error:'service lagbe'});
 res.status(201).json(await prices.add({service:str(req.body.service,80),unit:str(req.body.unit,20)||'টা',
  rate:Math.max(0,money(req.body.rate)),cost:Math.max(0,money(req.body.cost)),category:str(req.body.category,40),enabled:req.body.enabled!==false}));
});
app.put('/api/prices/:id',requireAdmin,async(req,res)=>{
 if(!await guardLock(req,res,'edit'))return;
 const old=await prices.get(req.params.id);if(!old)return res.status(404).json({error:'pawa jay ni'});
 const u=await prices.update(req.params.id,{service:str(req.body.service,80)||old.service,
  unit:str(req.body.unit,20)||old.unit,rate:req.body.rate!==undefined?Math.max(0,money(req.body.rate)):old.rate,
  cost:req.body.cost!==undefined?Math.max(0,money(req.body.cost)):old.cost||0,
  category:req.body.category!==undefined?str(req.body.category,40):old.category||'',
  enabled:req.body.enabled!==undefined?!!req.body.enabled:old.enabled!==false});
 res.json(u);
});
app.delete('/api/prices/:id',requireAdmin,async(req,res)=>{if(!await guardLock(req,res,'delete'))return;const old=await prices.get(req.params.id);const ok=await prices.remove(req.params.id);await logHistory('মোছা','service',req.params.id,old?old.service:'',{operator:operatorOf(req),operatorId:operatorIdOf(req)});res.json({ok})});

// Recurring expenses (idempotent per month)
app.get('/api/recurring',async(req,res)=>res.json(await recurring.list()));
app.post('/api/recurring',requireAdmin,async(req,res)=>{
 if(!str(req.body.category)||!(money(req.body.amount)>0))return res.status(400).json({error:'category, amount lagbe'});
 res.status(201).json(await recurring.add({category:str(req.body.category,80),description:str(req.body.description),
  amount:money(req.body.amount),paymentMethod:METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ',
  dayOfMonth:Math.min(28,Math.max(1,Number(req.body.dayOfMonth)||1)),enabled:true,lastGenerated:''}));
});
app.put('/api/recurring/:id',requireAdmin,async(req,res)=>{
 const old=await recurring.get(req.params.id);if(!old)return res.status(404).json({error:'pawa jay ni'});
 const b=req.body,patch={}; // whitelist only, no mass assignment
 if(b.category!==undefined)patch.category=str(b.category,80)||old.category;
 if(b.description!==undefined)patch.description=str(b.description);
 if(b.amount!==undefined){if(!(money(b.amount)>0))return res.status(400).json({error:'পরিমাণ ঠিক নাই'});patch.amount=money(b.amount);}
 if(b.paymentMethod!==undefined)patch.paymentMethod=METHODS.includes(b.paymentMethod)?b.paymentMethod:'নগদ';
 if(b.dayOfMonth!==undefined)patch.dayOfMonth=Math.min(28,Math.max(1,Number(b.dayOfMonth)||1));
 if(b.enabled!==undefined)patch.enabled=!!b.enabled;
 res.json(await recurring.update(req.params.id,patch));
});
app.delete('/api/recurring/:id',requireAdmin,async(req,res)=>{if(!await guardLock(req,res,'delete'))return;res.json({ok:await recurring.remove(req.params.id)})});
app.post('/api/recurring/generate',requireAdmin,async(req,res)=>{
 const month=req.body.month||todayStr().slice(0,7);
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return res.status(400).json({error:'মাস ঠিক নাই'});
 const made=[];
 for(const r of await recurring.list()){
  if(r.enabled===false||r.lastGenerated===month)continue;
  const date=`${month}-${String(r.dayOfMonth||1).padStart(2,'0')}`;
  const e=await entries.add({type:'expense',category:r.category,amount:r.amount,paidAmount:r.amount,dueAmount:0,
   paymentStatus:'paid',note:r.description||'নিয়মিত খরচ',paymentMethod:r.paymentMethod||'নগদ',date,txnId:txnId(),recurringId:r.id,operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
  await recurring.update(r.id,{lastGenerated:month});made.push(e);
 }
 await logHistory('Recurring','expense','',`${month}: ${made.length}টা`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true,created:made.length,entries:made});
});

// Cash management
app.get('/api/cash',async(req,res)=>{
 const list=(await liveEntries()).filter(e=>inRange(e,req.query.from,req.query.to));
 const byMethod={};
 METHODS.forEach(m=>byMethod[m]={method:m,income:0,expense:0,net:0});
 list.forEach(e=>{
  const m=METHODS.includes(e.paymentMethod)?e.paymentMethod:'নগদ';
  if(e.type==='income')byMethod[m].income=money(byMethod[m].income+paidOf(e));
  else byMethod[m].expense=money(byMethod[m].expense+paidOf(e));
 });
 Object.values(byMethod).forEach(m=>m.net=money(m.income-m.expense));
 const adj=(await adjustments.list()).filter(a=>inRange(a,req.query.from,req.query.to));
 const today=todayStr();
 const cashSum=summarize(list);
 const userAccounts=await withdrawalUserAccounts();
 res.json({byMethod:Object.values(byMethod),
  personWithdrawn:cashSum.personWithdrawn,personRepaid:cashSum.personRepaid,userAccounts,
  personEntries:list.filter(e=>e.isOwnerWithdrawal||e.isOwnerRepayment).slice(0,30),
  adjustments:adj.sort((a,b)=>String(b.date).localeCompare(String(a.date))),
  adjustmentTotal:money(adj.reduce((s,a)=>s+money(a.amount),0)),
  todayCash:summarize(list.filter(e=>e.date===today)),
  closings:(await closings.list()).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,30)});
});
app.post('/api/cash/adjust',requireAdmin,async(req,res)=>{
 if(!validDate(req.body.date||todayStr()))return res.status(400).json({error:'তারিখ ঠিক নাই'});
 const a=await adjustments.add({date:req.body.date||todayStr(),amount:money(req.body.amount),note:str(req.body.note),operator:operatorOf(req),operatorId:operatorIdOf(req)});
 await logHistory('Cash adjustment','cash',a.id,`৳${a.amount} ${a.note}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json(a);
});
app.delete('/api/cash/adjust/:id',requireAdmin,async(req,res)=>{if(!await guardLock(req,res,'delete'))return;const old=(await adjustments.list()).find(a=>a.id===req.params.id);const ok=await adjustments.remove(req.params.id);await logHistory('মোছা','cash-adjustment',req.params.id,old?`৳${old.amount} ${old.note||''}`:'',{operator:operatorOf(req),operatorId:operatorIdOf(req)});res.json({ok})});
app.get('/api/closings',async(req,res)=>res.json((await closings.list()).sort((a,b)=>String(b.date).localeCompare(String(a.date)))));
// Shared by closing save and live preview, so both always use the same calculation.
async function dayCash(date,openingCash){
 const day=(await liveEntries()).filter(e=>e.date===date&&(e.paymentMethod||'নগদ')==='নগদ');
 const incomeCash=money(day.filter(e=>e.type==='income').reduce((s,e)=>s+paidOf(e),0));
 const expenseCash=money(day.filter(e=>e.type==='expense').reduce((s,e)=>s+paidOf(e),0));
 const adjustmentCash=money((await adjustments.list()).filter(a=>a.date===date).reduce((s,a)=>s+money(a.amount),0));
 const expectedCash=money(openingCash+incomeCash-expenseCash+adjustmentCash);
 return{incomeCash,expenseCash,adjustmentCash,expectedCash};
}
app.get('/api/closings/preview',async(req,res)=>{
 const date=req.query.date||todayStr();
 if(!validDate(date))return res.status(400).json({error:'তারিখ ঠিক নাই'});
 res.json(await dayCash(date,money(req.query.openingCash)));
});
app.post('/api/closings',async(req,res)=>{
 const date=req.body.date||todayStr();
 if(!validDate(date))return res.status(400).json({error:'তারিখ ঠিক নাই'});
 if(isFutureDate(date))return res.status(400).json({error:'ভবিষ্যতের তারিখে ক্যাশ ক্লোজিং দেওয়া যাবে না'});
 const openingCash=money(req.body.openingCash),closingCash=money(req.body.closingCash);
 if(openingCash<0||closingCash<0||openingCash>MAX_MONEY||closingCash>MAX_MONEY)
  return res.status(400).json({error:'ক্যাশের পরিমাণ ঠিক নাই, ঋণাত্মক হবে না'});
 const existing=(await closings.list()).find(c=>c.date===date);
 if(existing&&!isAdminReq(req))return res.status(409).json({error:'এই দিনের ক্লোজিং আগেই দেওয়া আছে, বদলাতে অ্যাডমিন লাগবে'});
 if(existing)await closings.remove(existing.id);
 const {incomeCash,expenseCash,adjustmentCash,expectedCash}=await dayCash(date,openingCash);
 const c=await closings.add({date,openingCash,incomeCash,expenseCash,adjustmentCash,expectedCash,closingCash,
  difference:money(closingCash-expectedCash),note:str(req.body.note),operator:operatorOf(req),operatorId:operatorIdOf(req)});
 await logHistory('Cash closing','closing',c.id,`${date} difference ৳${c.difference}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json(c);
});
app.delete('/api/closings/:id',requireAdmin,async(req,res)=>{if(!await guardLock(req,res,'delete'))return;const old=(await closings.list()).find(a=>a.id===req.params.id);const ok=await closings.remove(req.params.id);await logHistory('মোছা','closing',req.params.id,old?`${old.date} difference ৳${old.difference}`:'',{operator:operatorOf(req),operatorId:operatorIdOf(req)});res.json({ok})});

// ব্যবসা থেকে টাকা নেওয়া / ফেরত জমা (শুধু অ্যাডমিন তুলবে, পাওনা login user এর নামে)
app.get('/api/withdrawals/people',async(req,res)=>{
 const userAccounts=await withdrawalUserAccounts();
 res.json({userAccounts,
  withdrawalOutstanding:money(userAccounts.reduce((t,a)=>t+a.withdrawalOutstanding,0)),
  personWithdrawn:money(userAccounts.reduce((t,a)=>t+a.personWithdrawn,0)),
  personRepaid:money(userAccounts.reduce((t,a)=>t+a.personRepaid,0))});
});
app.post('/api/withdrawals/withdraw',requireAdmin,async(req,res)=>{
 const dupW=await findIdempotentEntry(req,req.body);if(dupW)return res.json({entry:dupW,duplicate:true});
 const amount=money(req.body.amount);
 if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'কয় টাকা নিলো, পরিমাণটা দাও'});
 const date=validDate(req.body.date)?req.body.date:todayStr();
 if(isFutureDate(date))return res.status(400).json({error:futureErr});
 const r=await resolveWithdrawalAccount(req,true);if(r.error)return res.status(400).json({error:r.error});
 const c=r.customer,method=METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ';
 await customerView(c); // openingDue lock
 const before=await customerView(c);
 const e=await entries.add({type:'expense',isOwnerWithdrawal:true,category:WITHDRAW_CAT,
  amount,paidAmount:amount,dueAmount:amount,paymentStatus:'due',
  note:str(req.body.note)||'ব্যবসা থেকে টাকা নিলো',customerName:c.name,customerId:c.id,customerPhone:'',
  personName:r.account.name,withdrawalUsername:r.account.username,withdrawalUserId:r.account.id,
  paymentMethod:method,date,clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 const u=await customerView(await customers.get(c.id));
 await logHistory('ব্যবসা থেকে টাকা নেওয়া','entry',e.id,
  `${r.account.name} নিলো ৳${amount} (${method}), ক্যাশ কমলো, ${r.account.name} এর নামে পাওনা ৳${before.dueAmount} → ৳${u.dueAmount}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{dueAmount:before.dueAmount},after:snap(e)});
 res.status(201).json({entry:e,customer:u,userAccounts:await withdrawalUserAccounts()});
});
app.post('/api/withdrawals/repay',requireAdmin,async(req,res)=>{
 const dupW=await findIdempotentEntry(req,req.body);if(dupW)return res.json({entry:dupW,duplicate:true});
 const amount=money(req.body.amount);
 if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'কয় টাকা ফেরত দিলো, পরিমাণটা দাও'});
 const date=validDate(req.body.date)?req.body.date:todayStr();
 if(isFutureDate(date))return res.status(400).json({error:futureErr});
 const r=await resolveWithdrawalAccount(req,false);if(r.error)return res.status(400).json({error:r.error});
 const c=r.customer,method=METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ';
 const before=await customerView(c);
 if(amount>money(before.dueAmount))
  return res.status(400).json({error:r.account.name+' এর পাওনার চেয়ে বেশি ফেরত দেওয়া যাবে না, বর্তমান পাওনা ৳'+before.dueAmount});
 const e=await entries.add({type:'income',isCustomerPayment:true,isOwnerRepayment:true,category:REPAY_CAT,
  amount,paidAmount:amount,dueAmount:0,paymentStatus:'paid',
  note:str(req.body.note)||'ব্যবসায় ফেরত জমা',customerName:c.name,customerId:c.id,customerPhone:'',
  personName:r.account.name,withdrawalUsername:r.account.username,withdrawalUserId:r.account.id,
  paymentMethod:method,date,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 const payments=[...(c.payments||[]),{amount,date,note:str(req.body.note),paymentMethod:method,
  entryId:e.id,at:new Date(),operator:operatorOf(req),operatorId:operatorIdOf(req)}];
 await customers.update(c.id,{payments});
 const u=await customerView(await customers.get(c.id));
 await logHistory('ব্যবসায় ফেরত জমা','entry',e.id,
  `${r.account.name} ফেরত দিলো ৳${amount} (${method}), ক্যাশ বাড়লো, পাওনা ৳${before.dueAmount} → ৳${u.dueAmount}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{dueAmount:before.dueAmount},after:snap(e)});
 res.status(201).json({entry:e,customer:u,userAccounts:await withdrawalUserAccounts()});
});

// Stock / inventory
app.get('/api/stock',async(req,res)=>{
 const list=await stock.list(),vp=await canViewProfit(req);
 res.json(list.map(s=>vp?{...s,value:money((s.quantity||0)*(s.purchasePrice||0)),low:(s.quantity||0)<=(s.lowLimit||0)}
  :(()=>{const{purchasePrice,sellingPrice,...rest}=s;return{...rest,value:null,low:(s.quantity||0)<=(s.lowLimit||0)}})()));
});
app.post('/api/stock',async(req,res)=>{
 if(!str(req.body.name))return res.status(400).json({error:'name lagbe'});
 if([req.body.quantity,req.body.lowLimit,req.body.purchasePrice,req.body.sellingPrice].some(v=>money(v)<0||money(v)>MAX_MONEY))
  return res.status(400).json({error:'স্টকের পরিমাণ/দাম ঠিক নাই'});
 res.status(201).json(await stock.add({name:str(req.body.name,80),unit:str(req.body.unit,20)||'টা',
  quantity:money(req.body.quantity),lowLimit:money(req.body.lowLimit),
  purchasePrice:money(req.body.purchasePrice),sellingPrice:money(req.body.sellingPrice),
  supplier:str(req.body.supplier,80),note:str(req.body.note),movements:[]}));
});
app.put('/api/stock/:id',async(req,res)=>{
 const old=await stock.get(req.params.id);if(!old)return res.status(404).json({error:'pawa jay ni'});
 if([req.body.quantity,req.body.lowLimit,req.body.purchasePrice,req.body.sellingPrice].some(v=>v!==undefined&&(money(v)<0||money(v)>MAX_MONEY)))
  return res.status(400).json({error:'স্টকের পরিমাণ/দাম ঠিক নাই'});
 const u=await stock.update(req.params.id,{name:str(req.body.name,80)||old.name,unit:str(req.body.unit,20)||old.unit,
  quantity:req.body.quantity!==undefined?money(req.body.quantity):old.quantity,
  lowLimit:req.body.lowLimit!==undefined?money(req.body.lowLimit):old.lowLimit,
  purchasePrice:req.body.purchasePrice!==undefined?money(req.body.purchasePrice):old.purchasePrice||0,
  sellingPrice:req.body.sellingPrice!==undefined?money(req.body.sellingPrice):old.sellingPrice||0,
  supplier:req.body.supplier!==undefined?str(req.body.supplier,80):old.supplier||'',
  note:req.body.note!==undefined?str(req.body.note):old.note||''});
 res.json(u);
});
app.post('/api/stock/:id/adjust',async(req,res)=>{
 const s=await stock.get(req.params.id);if(!s)return res.status(404).json({error:'pawa jay ni'});
 const delta=Math.max(-1000000,Math.min(1000000,money(req.body.delta)));
 if(req.body.date&&!validDate(req.body.date))return res.status(400).json({error:'তারিখ ঠিক নাই'});
 if(money((s.quantity||0)+delta)<0)return res.status(400).json({error:'স্টকে এতটা নাই, ঋণাত্মক স্টক হবে না'});
 const q=money((s.quantity||0)+delta);
 const movements=[...(s.movements||[]).slice(-199),{date:req.body.date||todayStr(),delta,quantity:q,
  type:delta>=0?'in':'out',note:str(req.body.note),supplier:str(req.body.supplier,80),operator:operatorOf(req),operatorId:operatorIdOf(req)}];
 res.json(await stock.update(req.params.id,{quantity:q,movements}));
});
app.delete('/api/stock/:id',requireAdmin,async(req,res)=>{if(!await guardLock(req,res,'delete'))return;const old=await stock.get(req.params.id);const ok=await stock.remove(req.params.id);await logHistory('মোছা','stock',req.params.id,old?old.name:'',{operator:operatorOf(req),operatorId:operatorIdOf(req)});res.json({ok})});

// Customers / baki khata
async function customerView(c,list){
 const custs=await customers.list(),allIds=new Set(custs.map(x=>x.id));
 const r=await syncCustomerDue(c,list||await liveEntries(),allIds),calc=r.calc;
 return{...r.customer,totalPurchases:calc.totalPurchases,paidAtSale:calc.paidAtSale,
  collectedDue:calc.collected,totalPaid:calc.totalPaid,entryDue:calc.entryDue,
  writeOffTotal:calc.writeOffTotal,advance:calc.advance,aging:calc.aging,
  personWithdrawn:calc.personWithdrawn,personRepaid:calc.personRepaid,withdrawalOutstanding:calc.withdrawalOutstanding,
  payableTotal:calc.payableTotal,payablePaidTotal:calc.payablePaidTotal,payableDue:calc.payableDue,
  dueEntries:calc.dueEntries,remainingDueEntries:calc.remainingItems,
  ageDays:calc.ageDays,ageBucket:calc.ageBucket};
}
const areaOf=c=>String((c&&c.address)||'').split(',')[0].trim();
app.get('/api/customers/areas',async(req,res)=>{
 let views=(await syncedCustomers()).filter(c=>!c.isWithdrawalKhata);
 if(req.query.due==='1')views=views.filter(c=>(c.dueAmount||0)>0);
 const map=new Map();
 views.forEach(c=>{const a=areaOf(c);if(!a)return;
  const k=a.toLowerCase(),cur=map.get(k)||{area:a,count:0,dueAmount:0};
  cur.count++;cur.dueAmount+=(c.dueAmount||0);map.set(k,cur);});
 res.json([...map.values()].sort((a,b)=>b.count-a.count||a.area.localeCompare(b.area)));
});
app.get('/api/customers',async(req,res)=>{
 let views=await syncedCustomers();
 if(req.query.q){
  // Search by name (partial, case-insensitive) or mobile (partial digits).
  // Bangla digits, +880/880 prefix, spaces and hyphens in the query all match.
  const raw=String(req.query.q).trim().toLowerCase();
  const bn2en=t=>t.replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
  const qText=bn2en(raw);
  let qDigits=qText.replace(/\D/g,'');
  if(qDigits.startsWith('880'))qDigits='0'+qDigits.slice(3);
  views=views.filter(c=>{
   const name=String(c.name||'').toLowerCase();
   const addr=String(c.address||'').toLowerCase();
   const phone=String(c.phone||'').replace(/\D/g,'');
   return name.includes(qText)||addr.includes(qText)||(qDigits.length>=11&&phone===qDigits);
  });
 }
 if(req.query.area){const a=String(req.query.area).trim().toLowerCase();
  views=views.filter(c=>areaOf(c).toLowerCase()===a);}
 if(req.query.due==='1')views=views.filter(c=>(c.dueAmount||0)>0);
 res.json(views.map(maskCustPhone));
});
app.post('/api/customers',async(req,res)=>{
 if(!str(req.body.name))return res.status(400).json({error:'name lagbe'});
 const phone=normBdPhone(req.body.phone);if(phone===null)return res.status(400).json({error:'মোবাইল নম্বর ঠিক নাই, 01 দিয়ে ১১ ডিজিটের নম্বর দাও'});
 const contact=contactFields(req.body);if(contact.error)return res.status(400).json({error:contact.error});
 const opening=money(req.body.dueAmount!==undefined?req.body.dueAmount:req.body.openingDue);
 if(Math.abs(opening)>MAX_MONEY)return res.status(400).json({error:'বাকির পরিমাণ ঠিক নাই'});
 if(opening!==0&&!await guardStaffPermission(req,res,{amount:Math.abs(opening),due:Math.max(0,opening)}))return;
 await mergeDuplicateCustomers();
 const key=custKey({name:req.body.name,phone});
 const existing=key?(await customers.list()).find(c=>custKey(c)===key):null;
 if(existing){ // same name + mobile: no new khata, baki goes to the existing one
  if(!await guardCreditLimit(req,res,existing,Math.max(0,opening)))return;
  const view=await customerView(existing);
  const u0=await customers.update(existing.id,{openingDue:money((view.openingDue||0)+opening),
   whatsapp:contact.whatsapp||existing.whatsapp||'',messenger:contact.messenger||existing.messenger||'',
   address:str(req.body.address)||existing.address||'',note:str(req.body.note)||existing.note||'',
   openingDueDate:existing.openingDueDate||(opening>0?todayStr():''),
   lastDueDate:opening>0?todayStr():(existing.lastDueDate||'')});
  const u=await customerView(u0);
  await logHistory('গ্রাহক খাতায় বাকি যোগ','customer',u.id,
   `${u.name} ${phone} — আগের খাতাতেই বাকি যোগ ৳${opening}, এখন মোট বাকি ৳${u.dueAmount}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
  return res.json({...u,merged:true});}
 res.status(201).json(await customers.add({name:str(req.body.name,80),phone,whatsapp:contact.whatsapp,messenger:contact.messenger,createdBy:operatorOf(req),createdById:operatorIdOf(req),
  address:str(req.body.address),dueAmount:opening,openingDue:opening,openingDueDate:opening>0?todayStr():'',
  note:str(req.body.note),payments:[],lastDueDate:opening>0?todayStr():'',oldestDueDate:opening>0?todayStr():''}));
});
app.put('/api/customers/:id',async(req,res)=>{
 const pre=await customers.get(req.params.id);
 if(pre&&pre.isWithdrawalKhata&&!isAdminReq(req))
  return res.status(403).json({error:'আমাদের হিসাব শুধু অ্যাডমিন বদলাতে পারবে'});
 if(req.body.dueAmount!==undefined&&!isAdminReq(req))
  return res.status(403).json({error:'বাকির পরিমাণ হাতে বদলানো শুধু অ্যাডমিন পারবে'});
 if(!await guardLock(req,res,'edit'))return;
 const old=await customers.get(req.params.id);if(!old)return res.status(404).json({error:'pawa jay ni'});
 const phone=req.body.phone!==undefined?normBdPhone(req.body.phone):old.phone;
 if(phone===null)return res.status(400).json({error:'মোবাইল নম্বর ঠিক নাই, 01 দিয়ে ১১ ডিজিটের নম্বর দাও'});
 const contact=contactFields(req.body,old);if(contact.error)return res.status(400).json({error:contact.error});
 const before=await customerView(old);
 let openingDue=before.openingDue;
 if(req.body.dueAmount!==undefined) // manual total-due set = opening adjustment, entries stay truth
  openingDue=money(money(req.body.dueAmount)-(before.entryDue-before.collectedDue-before.writeOffTotal));
 if(req.body.photo!==undefined&&req.body.photo!==''
   &&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(String(req.body.photo)))
  return res.status(400).json({error:'ছবি ঠিক নাই'});
 if(req.body.photo!==undefined&&String(req.body.photo).length>200000)
  return res.status(400).json({error:'ছবি অনেক বড়'});
 const u0=await customers.update(req.params.id,{name:str(req.body.name,80)||old.name,
  phone,whatsapp:contact.whatsapp,messenger:contact.messenger,openingDue,
  address:req.body.address!==undefined?str(req.body.address):old.address||'',
  photo:req.body.photo!==undefined?String(req.body.photo):old.photo||'',
  note:req.body.note!==undefined?str(req.body.note):old.note});
 await mergeDuplicateCustomers();
 const keeper=await findCustomerMerged(u0.id);
 const u=await customerView(keeper||u0);
 if(money(before.dueAmount)!==money(u.dueAmount))
  await logHistory('বাকি বদল (manual)','customer',u.id,`${u.name} বাকি ৳${before.dueAmount} → ৳${u.dueAmount}`,
   {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{dueAmount:before.dueAmount},after:{dueAmount:u.dueAmount}});
 else if(before.name!==u.name||(before.phone||'')!==(u.phone||'')||(before.address||'')!==(u.address||'')||(before.note||'')!==(u.note||''))
  await logHistory('গ্রাহক প্রোফাইল ঠিক','customer',u.id,
   `${before.name}${before.phone?' '+before.phone:''} → ${u.name}${u.phone?' '+u.phone:''}`,
   {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{name:before.name,phone:before.phone||'',address:before.address||'',note:before.note||''},
    after:{name:u.name,phone:u.phone||'',address:u.address||'',note:u.note||''}});
 res.json(u);
});
app.delete('/api/customers/:id',async(req,res)=>{
 const found=await findCustomerMerged(req.params.id);
 if(!found)return res.status(404).json({error:'গ্রাহক পাওয়া যায় নাই'});
 if(!isAdminReq(req)){
  if(found.isWithdrawalKhata)return res.status(403).json({error:'আমাদের হিসাবের খাতা মোছা যাবে না'});
  if(found.createdById?found.createdById!==operatorIdOf(req):!!found.createdBy)
   return res.status(403).json({error:'🔒 অন্যের তৈরি খাতা মোছা যাবে না'});
  if(!await guardLock(req,res,'delete'))return;
  const created=Date.parse(found.createdAt||'');
  if(!created||Date.now()-created>EDIT_WINDOW_MS)
   return res.status(403).json({error:'🔒 গ্রাহক তৈরির ১ মিনিট পার হয়ে গেছে, এখন শুধু অ্যাডমিন মুছতে পারবে'});}
 const view=await customerView(found);
 if(money(view.dueAmount)>0||money(view.payableDue)>0||money(view.advance)>0)
  return res.status(409).json({error:'এই খাতায় এখনো হিসাব বাকি আছে (বাকি ৳'+money(view.dueAmount)+', দেনা ৳'+money(view.payableDue)+')। আগে জমা/পরিশোধ/মাফ করে শূন্য করো, তারপর খাতা মুছো, টাকা হারাবে না।'});
 const linked=(await allEntries()).filter(e=>e.customerId===found.id);
 const ok=await customers.remove(found.id);
 if(!ok)return res.status(404).json({error:'গ্রাহক পাওয়া যায় নাই'});
 // Entries stay as historical sales/cash records; only the khata is removed.
 // Their customerId keeps pointing at the deleted khata, so a later same-name
 // customer can never inherit this due/history.
 await logHistory('গ্রাহক খাতা মোছা','customer',found.id,
  `${view.name}${view.phone?' '+view.phone:''} — বাকি ৳${view.dueAmount}${view.advance?' অগ্রিম ৳'+view.advance:''}, ${linked.length}টা হিসাব এন্ট্রি ইতিহাসে রয়ে গেছে, মুছেছে ${operatorOf(req)}${isAdminReq(req)?' (অ্যাডমিন)':' (১ মিনিটের ভিতরে)'}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{name:view.name,phone:view.phone||'',address:view.address||'',
   dueAmount:view.dueAmount,advance:view.advance,openingDue:view.openingDue,
   totalPurchases:view.totalPurchases,totalPaid:view.totalPaid,entryCount:linked.length,
   createdAt:view.createdAt||null}});
 res.json({ok:true,dueAmount:view.dueAmount,advance:view.advance,entryCount:linked.length});});
app.get('/api/customers/:id/ledger',async(req,res)=>{
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'pawa jay ni'});
 const list=await liveEntries(),custs=await customers.list(),allIds=new Set(custs.map(x=>x.id));
 const view=await customerView(c,list),calc=customerDueCalc(view,list,allIds);
 let balance=money(view.openingDue||0),payBal=0;
 const woLedger=(view.writeOffs||[]).map(w=>({id:'wo-'+w.date+'-'+w.amount,date:w.date,isWriteOff:true,
  category:'বাকি মাফ',amount:money(w.amount),paidAmount:money(w.amount),note:w.note||'',operator:w.operator||''}));
 const rows=[...calc.mine,...woLedger].sort(byDateAsc).map(e=>{
  if(e.isWriteOff)balance=money(balance-money(e.amount));
  if(isRevenue(e))balance=money(balance+entryDueOf(e));
  if(e.isCustomerPayment&&!e.isWriteOff)balance=money(balance-paidOf(e));
  if(isPayable(e))payBal=money(payBal+money(e.amount));
  if(isPayablePayment(e))payBal=money(payBal-paidOf(e));
  return{...e,dueOfEntry:entryDueOf(e),balanceAfter:Math.max(0,balance),advanceAfter:Math.max(0,money(-balance)),payableAfter:Math.max(0,payBal)};
 });
 const payments=calc.pays.slice().reverse().map(e=>({id:e.id,amount:paidOf(e),date:e.date,
  savedAt:e.savedAt||e.createdAt||null,note:e.note||'',paymentMethod:e.paymentMethod||'নগদ',operator:e.operator||'',txnId:e.txnId||'',
  isOwnerRepayment:!!e.isOwnerRepayment,category:e.category||''}));
 res.json({customer:view,rows,payments,dueEntries:calc.dueEntries,
  remainingDueEntries:calc.remainingItems,aging:calc.aging,
  writeOffs:(view.writeOffs||[]).slice().reverse()});
});
const statementShareAttempts=new Map();
app.post('/api/customers/:id/statement-share',async(req,res)=>{
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'গ্রাহক পাওয়া যায় নাই'});
 const key=String(req.user.id||req.ip),now=Date.now();
 const recent=(statementShareAttempts.get(key)||[]).filter(t=>now-t<60*60*1000);
 if(recent.length>=60)return res.status(429).json({error:'একটু পরে আবার চেষ্টা করো'});
 recent.push(now);statementShareAttempts.set(key,recent);
 const image=String(req.body.image||'');
 const m=image.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=\s]+)$/);
 if(!m||m[2].length>2200000)return res.status(400).json({error:'স্টেটমেন্ট ছবি ঠিক নাই'});
 const buf=Buffer.from(m[2],'base64');
 const isPng=buf.subarray(0,8).toString('hex')==='89504e470d0a1a0a',isJpg=buf[0]===0xff&&buf[1]===0xd8;
 if(buf.length<1000||buf.length>1600000||(m[1]==='png'?!isPng:!isJpg))
  return res.status(400).json({error:'স্টেটমেন্ট ছবি ঠিক নাই'});
 if(usingMongo)await models.StatementShare.deleteMany({expiresAt:{$lte:new Date(now)}});
 else for(const x of await statementShares.list())
  if(new Date(x.expiresAt).getTime()<=now)await statementShares.remove(x.id);
 const token=crypto.randomBytes(32).toString('base64url');
 const expiresAt=new Date(now+7*24*60*60*1000);
 await statementShares.add({tokenHash:statementTokenHash(token),customerId:c.id,
  image:'data:image/'+m[1]+';base64,'+buf.toString('base64'),operator:operatorOf(req),operatorId:operatorIdOf(req),expiresAt});
 return res.json({ok:true,path:'/statement/'+token,expiresAt:expiresAt.toISOString()});});
app.post('/api/customers/:id/pay',async(req,res)=>{
 const dupE=await findIdempotentEntry(req,req.body);if(dupE)return res.json(await customerView(await findCustomerMerged(req.params.id)));
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'pawa jay ni'});
 if(c.isWithdrawalKhata&&!isAdminReq(req))
  return res.status(403).json({error:'ফেরত জমা শুধু অ্যাডমিন তুলবে'});
 const amount=money(req.body.amount);
 if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'জমার পরিমাণ ঠিক নাই'}); if(req.body.date&&isFutureDate(req.body.date))return res.status(400).json({error:futureErr});
 const before=await customerView(c);
 if(amount>money(before.dueAmount))return res.status(400).json({error:'বাকির চেয়ে বেশি জমা দেওয়া যাবে না, বর্তমান বাকি ৳'+before.dueAmount});
 const date=validDate(req.body.date)?req.body.date:todayStr();
 if(isFutureDate(date))return res.status(400).json({error:futureErr});
 const method=METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ';
 // cash collection only, NOT new revenue (sales unchanged, cash collected increases)
 const isPersonKhata=!!c.isWithdrawalKhata;
 const payEntry=await entries.add({type:'income',isCustomerPayment:true,isOwnerRepayment:isPersonKhata,
  category:isPersonKhata?REPAY_CAT:'বাকি জমা',amount,paidAmount:amount,
  dueAmount:0,paymentStatus:'paid',note:str(req.body.note)||(isPersonKhata?'ফেরত জমা':'বাকি জমা'),
  customerName:c.name,customerId:c.id,personName:isPersonKhata?c.name:'',withdrawalUsername:c.withdrawalUsername||'',withdrawalUserId:c.withdrawalUserId||'',
  customerPhone:c.phone||'',paymentMethod:method,date,clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 const payments=[...(c.payments||[]),{amount,date,note:str(req.body.note),paymentMethod:method,
  entryId:payEntry.id,at:new Date(),operator:operatorOf(req),operatorId:operatorIdOf(req)}];
 await customers.update(c.id,{payments});
 const u=await customerView(await customers.get(c.id));
 await logHistory(isPersonKhata?'ফেরত জমা':'বাকি জমা','customer',c.id,`${c.name} ৳${amount} (${method}) পাওনা/বাকি ৳${before.dueAmount} → ৳${u.dueAmount}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{dueAmount:before.dueAmount},after:{dueAmount:u.dueAmount}});
 res.json(u);
});
// Credit control: limit, promise date and khata note. Never touches balances or entries.
app.put('/api/customers/:id/credit',async(req,res)=>{
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'পাওয়া যায়নি'});
 if(c.isWithdrawalKhata)return res.status(400).json({error:'এই খাতায় লিমিট চলে না'});
 const patch={};
 if(req.body.creditLimit!==undefined){
  if(!isAdminReq(req))return res.status(403).json({error:'লিমিট শুধু অ্যাডমিন বদলাতে পারবে'});
  const n=money(req.body.creditLimit);if(!(n>=0))return res.status(400).json({error:'লিমিট ঠিক নাই'});patch.creditLimit=n;}
 if(req.body.promiseDate!==undefined){
  if(req.body.promiseDate&&!validDate(req.body.promiseDate))return res.status(400).json({error:'তারিখ ঠিক নাই'});
  patch.promiseDate=req.body.promiseDate||'';}
 if(req.body.khataNote!==undefined)patch.khataNote=str(req.body.khataNote,500);
 await customers.update(c.id,patch);
 await logHistory('Credit control','customer',c.id,`${c.name}: ${JSON.stringify(patch)}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true,...patch});
});
app.post('/api/customers/:id/add-due',async(req,res)=>{
 const dupE=await findIdempotentEntry(req,req.body);if(dupE)return res.json(await customerView(await findCustomerMerged(req.params.id)));
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'pawa jay ni'});
 if(c.isWithdrawalKhata)return res.status(400).json({error:'আমাদের হিসাবের খাতায় বিক্রির বাকি উঠবে না, টাকা নিলাম বাটন ব্যবহার করো'});
 const amount=money(req.body.amount),paid=money(req.body.paidAmount||0);
 if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'পরিমাণ ঠিক নাই'}); if(req.body.date&&isFutureDate(req.body.date))return res.status(400).json({error:futureErr});
 if(paid<0||paid>amount)return res.status(400).json({error:'জমা মোটের বেশি হতে পারবে না'});
 if(!await guardStaffPermission(req,res,{amount,due:money(amount-paid)}))return;
 const date=validDate(req.body.date)?req.body.date:todayStr();
 if(isFutureDate(date))return res.status(400).json({error:futureErr});
 const now=await customerView(c); // lock openingDue first
 if(!await guardCreditLimit(req,res,c,money(amount-paid)))return;
 // record as a sale on due so revenue + ledger stay consistent
 await entries.add({type:'income',category:str(req.body.category,80)||'অন্যান্য আয়',amount,paidAmount:paid,
  dueAmount:money(amount-paid),paymentStatus:paid>=amount?'paid':paid>0?'partial':'due',
  note:str(req.body.note)||'বাকিতে কাজ',customerName:c.name,customerId:c.id,customerPhone:c.phone||'',
  paymentMethod:METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ',
  date,clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 const u=await customerView(await customers.get(c.id));
 await logHistory('বাকি যোগ','customer',c.id,`${c.name} মোট ৳${amount} জমা ৳${paid} বাকি ৳${money(amount-paid)}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json(u);
});

// দেনা: কেউ আমাদের কাছে টাকা পাবে। যোগে ক্যাশ বদলায় না, পরিশোধে ক্যাশ কমে।
app.post('/api/customers/:id/add-payable',async(req,res)=>{
 const dupE=await findIdempotentEntry(req,req.body);if(dupE)return res.json(await customerView(await findCustomerMerged(req.params.id)));
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'pawa jay ni'});
 if(c.isWithdrawalKhata)return res.status(400).json({error:'আমাদের হিসাবের খাতায় দেনা উঠবে না'});
 const amount=money(req.body.amount);
 if(!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'দেনার পরিমাণ ০ এর বেশি হতে হবে'});
 const date=validDate(req.body.date)?req.body.date:todayStr();
 if(isFutureDate(date))return res.status(400).json({error:futureErr});
 const before=await customerView(c);
 await entries.add({type:'expense',isPayable:true,category:'দেনা',amount,paidAmount:0,
  dueAmount:0,paymentStatus:'due',note:str(req.body.note)||'আমাদের কাছে পাবে',
  customerName:c.name,customerId:c.id,customerPhone:c.phone||'',paymentMethod:'নগদ',
  date,clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 const u=await customerView(await customers.get(c.id));
 await logHistory('দেনা যোগ','customer',c.id,`${c.name} দেনা ৳${amount}, এখন মোট দেনা ৳${u.payableDue} (ক্যাশ বদলায় নাই)`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{payableDue:before.payableDue},after:{payableDue:u.payableDue}});
 res.json(u);
});
app.post('/api/customers/:id/pay-payable',async(req,res)=>{
 const dupE=await findIdempotentEntry(req,req.body);if(dupE)return res.json(await customerView(await findCustomerMerged(req.params.id)));
 const c=await findCustomerMerged(req.params.id);if(!c)return res.status(404).json({error:'pawa jay ni'});
 if(c.isWithdrawalKhata)return res.status(400).json({error:'আমাদের হিসাবের খাতায় দেনা পরিশোধ হবে না'});
 const amount=money(req.body.amount);
 if(!(amount>0))return res.status(400).json({error:'পরিশোধের পরিমাণ ০ এর বেশি হতে হবে'});
 const before=await customerView(c);
 if(amount>money(before.payableDue))return res.status(400).json({error:'দেনার চেয়ে বেশি পরিশোধ দেওয়া যাবে না, বর্তমান দেনা ৳'+before.payableDue});
 const date=validDate(req.body.date)?req.body.date:todayStr();
 if(isFutureDate(date))return res.status(400).json({error:futureErr});
 const method=METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ';
 await entries.add({type:'expense',isPayablePayment:true,category:'দেনা পরিশোধ',amount,paidAmount:amount,
  dueAmount:0,paymentStatus:'paid',note:str(req.body.note)||'দেনা পরিশোধ',
  customerName:c.name,customerId:c.id,customerPhone:c.phone||'',paymentMethod:method,
  date,clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 const u=await customerView(await customers.get(c.id));
 await logHistory('দেনা পরিশোধ','customer',c.id,`${c.name} ৳${amount} (${method}) দেনা ৳${before.payableDue} → ৳${u.payableDue}, ক্যাশ কমলো ৳${amount}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:{payableDue:before.payableDue},after:{payableDue:u.payableDue}});
 res.json(u);
});

// ---- v73 features: staff permissions, analytics, aday planner, kisti, mohajon, receipt ----
// Stored in one Setting doc so existing data/models stay untouched.
const DEFAULT_PERM={addEntry:true,giveDue:true,deleteEntry:false,viewProfit:false,approvalAbove:5000};
async function getFeatures(){const f=await getSetting('featuresV73',null);
 return{permissions:(f&&f.permissions)||{},installments:(f&&f.installments)||[],suppliers:(f&&f.suppliers)||[]};}
async function setFeatures(f){await setSetting('featuresV73',f);return f;}
async function permFor(req){if(isAdminReq(req))return{addEntry:true,giveDue:true,deleteEntry:true,viewProfit:true,approvalAbove:0};
 const f=await getFeatures();return{...DEFAULT_PERM,...(f.permissions[String(req.user.username||'').toLowerCase()]||{})};}
app.get('/api/features/permissions',requireAdmin,async(req,res)=>{
 const f=await getFeatures(),list=await users.list(),today=todayStr();
 const entriesToday=(await liveEntries()).filter(e=>e.date===today);
 const staff=list.filter(u=>u.role!=='admin').map(u=>{const mine=entriesToday.filter(e=>e.operatorId&&e.operatorId===u.id);
  return{username:u.username,name:u.name||u.username,disabled:!!u.disabled,
   todayCount:mine.length,todayCollected:money(mine.reduce((s,e)=>s+(e.type==='income'?paidOf(e):0),0)),
   lastAt:mine.map(e=>e.savedAt||e.createdAt).sort().pop()||null,
   permissions:{...DEFAULT_PERM,...(f.permissions[String(u.username).toLowerCase()]||{})}};});
 res.json({staff,todayCollected:money(staff.reduce((s,x)=>s+x.todayCollected,0)),active:staff.filter(x=>!x.disabled).length});});
app.put('/api/features/permissions/:username',requireAdmin,async(req,res)=>{
 const un=str(req.params.username,40).toLowerCase(),f=await getFeatures();
 const cur={...DEFAULT_PERM,...(f.permissions[un]||{})};
 for(const k of['addEntry','giveDue','deleteEntry','viewProfit'])if(req.body[k]!==undefined)cur[k]=!!req.body[k];
 if(req.body.approvalAbove!==undefined)cur.approvalAbove=Math.max(0,money(req.body.approvalAbove));
 f.permissions[un]=cur;await setFeatures(f);
 await logHistory('স্টাফ অনুমতি','user',un,JSON.stringify(cur),{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true,username:un,permissions:cur});});
app.get('/api/features/analytics',async(req,res)=>{
 const list=await liveEntries(),today=todayStr(),month=today.slice(0,7);
 const m=list.filter(e=>e.date.startsWith(month)&&isRevenue(e));
 const days=new Set(m.map(e=>e.date)).size||1,dayOfMonth=Number(today.slice(8,10));
 const daysInMonth=new Date(Number(today.slice(0,4)),Number(today.slice(5,7)),0).getDate();
 const sales=money(m.reduce((s,e)=>s+money(e.amount),0));
 const forecast=money(sales/days*daysInMonth);
 const hours=Array.from({length:7},(_,i)=>({hour:9+i*2,label:['৯টা','১১টা','১টা','৩টা','৫টা','৭টা','৯টা রাত'][i],sales:0,count:0}));
 for(const e of m){const t=new Date(e.savedAt||e.createdAt||e.date);const h=t.toLocaleString('en-GB',{timeZone:'Asia/Dhaka',hour:'numeric',hour12:false});
  const idx=Math.min(6,Math.max(0,Math.floor((Number(h)-9)/2)));hours[idx].sales=money(hours[idx].sales+money(e.amount));hours[idx].count++;}
 const svc=await serviceStats(m),perm=await permFor(req);
 const services=svc.filter(s=>s.sales>0).map(s=>({service:s.service,sales:s.sales,qty:s.qty,
  marginPct:perm.viewProfit&&s.rate>0?Math.max(0,Math.round((s.rate-(s.cost||0))/s.rate*100)):null}));
 const stockList=await stock.list();
 const lowStock=stockList.filter(s=>(s.quantity||0)<=(s.lowLimit||0)).map(s=>({name:s.name,quantity:s.quantity||0,unit:s.unit||''}));
 res.json({monthSales:sales,forecast,dailyAvg:money(sales/days),hours,services,lowStock,viewProfit:perm.viewProfit});});
app.get('/api/features/aday',async(req,res)=>{
 const custs=(await syncedCustomers()).filter(c=>!c.isWithdrawalKhata&&c.dueAmount>0);
 const today=todayStr(),weekEnd=shiftDateStr(today,6);
 const rows=custs.map(c=>{const pays=(c.payments||[]).filter(p=>p.date);
  const kept=c.promiseDate&&c.promiseDate>=today?null:null;
  return{id:c.id,name:c.name,phone:maskPhone(c.phone),dueAmount:money(c.dueAmount),
   promiseDate:c.promiseDate||'',ageDays:c.ageDays??null,
   bucket:!c.promiseDate?'none':c.promiseDate<today?'missed':c.promiseDate===today?'today':'upcoming'};})
  .sort((a,b)=>(a.promiseDate||'9999').localeCompare(b.promiseDate||'9999')||b.dueAmount-a.dueAmount);
 const week=rows.filter(r=>r.promiseDate&&r.promiseDate>=today&&r.promiseDate<=weekEnd);
 const collectedWeek=money((await liveEntries()).filter(e=>e.isCustomerPayment&&!e.isOwnerRepayment&&e.date>=shiftDateStr(today,-6)&&e.date<=today).reduce((s,e)=>s+paidOf(e),0));
 res.json({rows,weekTotal:money(week.reduce((s,r)=>s+r.dueAmount,0)),weekCount:week.length,collectedWeek,
  today:rows.filter(r=>r.bucket==='today'),missed:rows.filter(r=>r.bucket==='missed'),upcoming:rows.filter(r=>r.bucket==='upcoming'||r.bucket==='none')});});
app.get('/api/features/installments',async(req,res)=>{const f=await getFeatures();
 res.json(f.installments.filter(x=>!req.query.customerId||x.customerId===req.query.customerId));});
app.post('/api/features/installments',async(req,res)=>{
 const f0=await getFeatures(),rid=clientRequestIdOf(req.body);
 if(rid){const ex=f0.installments.find(x=>x.clientRequestId===rid);if(ex)return res.status(200).json(ex);}
 const c=await findCustomerMerged(str(req.body.customerId,60));if(!c)return res.status(404).json({error:'গ্রাহক পাওয়া যায় নাই'});
 const count=Math.min(24,Math.max(2,Math.round(Number(req.body.count)||4)));
 const view=await customerView(c),total=money(req.body.total||view.dueAmount);
 if(!(total>0)||total>MAX_MONEY)return res.status(400).json({error:'কিস্তির মোট টাকা ঠিক নাই'});
 const first=validDate(req.body.firstDate)?req.body.firstDate:shiftDateStr(todayStr(),30);
 const each=Math.floor(total/count*100)/100,items=[];
 for(let i=0;i<count;i++){const[y,m,d]=first.split('-').map(Number);
  const dt=new Date(Date.UTC(y,m-1+i,Math.min(d,28))).toISOString().slice(0,10);
  items.push({date:dt,amount:i===count-1?money(total-each*(count-1)):each,paid:false,paidAt:'',receipt:''});}
 const plan={id:uid(),clientRequestId:clientRequestIdOf(req.body)||undefined,customerId:c.id,customerName:c.name,total,items,createdAt:new Date(),createdBy:operatorOf(req),createdById:operatorIdOf(req)};
 const f=await getFeatures();f.installments=f.installments.filter(x=>x.customerId!==c.id);f.installments.push(plan);await setFeatures(f);
 await customers.update(c.id,{promiseDate:items[0].date});
 await logHistory('কিস্তি প্ল্যান','customer',c.id,`${c.name} ৳${total} ${count} কিস্তি`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json(plan);});
app.post('/api/features/installments/:id/pay',async(req,res)=>{
 const dupI=await findIdempotentEntry(req,req.body);
 if(dupI)return res.json({ok:true,duplicate:true,receipt:dupI.txnId,amount:money(dupI.amount)});
 const f=await getFeatures(),plan=f.installments.find(x=>x.id===req.params.id);
 if(!plan)return res.status(404).json({error:'কিস্তি প্ল্যান পাওয়া যায় নাই'});
 const item=plan.items.find(i=>!i.paid);if(!item)return res.status(400).json({error:'সব কিস্তি পরিশোধ হয়ে গেছে'});
 const c=await findCustomerMerged(plan.customerId);if(!c)return res.status(404).json({error:'গ্রাহক পাওয়া যায় নাই'});
 const view=await customerView(c),amount=Math.min(money(item.amount),money(view.dueAmount));
 if(!(amount>0))return res.status(400).json({error:'বাকি নাই, কিস্তি জমা হবে না'});
 const method=METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ';
 const payEntry=await entries.add({type:'income',isCustomerPayment:true,category:'বাকি জমা',amount,paidAmount:amount,
  dueAmount:0,paymentStatus:'paid',note:'কিস্তি জমা',customerName:c.name,customerId:c.id,customerPhone:c.phone||'',
  paymentMethod:method,date:todayStr(),clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 item.paid=true;item.paidAt=todayStr();item.receipt=payEntry.txnId;item.paidAmount=amount;
 const next=plan.items.find(i=>!i.paid);await customers.update(c.id,{promiseDate:next?next.date:''});
 await setFeatures(f);
 await logHistory('কিস্তি জমা','customer',c.id,`${c.name} ৳${amount} ${payEntry.txnId}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true,plan,receipt:payEntry.txnId,amount});});
app.delete('/api/features/installments/:id',requireAdmin,async(req,res)=>{
 const f=await getFeatures(),plan=f.installments.find(x=>x.id===req.params.id);
 if(!plan)return res.status(404).json({error:'কিস্তি প্ল্যান পাওয়া যায় নাই'});
 f.installments=f.installments.filter(x=>x.id!==req.params.id);await setFeatures(f);
 await logHistory('কিস্তি প্ল্যান মোছা','customer',plan.customerId,`${plan.customerName||''} ৳${plan.total}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true});});
app.get('/api/features/suppliers',async(req,res)=>{const f=await getFeatures();
 const custs=await syncedCustomers(),pawna=money(custs.filter(c=>!c.isWithdrawalKhata).reduce((s,c)=>s+Math.max(0,c.dueAmount||0),0));
 const open=f.suppliers.filter(s=>!s.paid);
 res.json({suppliers:f.suppliers.slice().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')),
  totalPayable:money(open.reduce((s,x)=>s+money(x.amount),0)),pawna,net:money(pawna-open.reduce((s,x)=>s+money(x.amount),0))});});
app.post('/api/features/suppliers',async(req,res)=>{
 const f0=await getFeatures(),rid=clientRequestIdOf(req.body);
 if(rid){const ex=f0.suppliers.find(x=>x.clientRequestId===rid);if(ex)return res.status(200).json(ex);}
 const name=str(req.body.name,80),amount=money(req.body.amount);
 if(!name||!(amount>0)||amount>MAX_MONEY)return res.status(400).json({error:'মহাজনের নাম আর টাকার পরিমাণ ঠিক করে দাও'});
 const s={id:uid(),clientRequestId:clientRequestIdOf(req.body)||undefined,name,amount,dueDate:validDate(req.body.dueDate)?req.body.dueDate:'',
  note:str(req.body.note,200),recurringDay:Math.min(31,Math.max(0,Math.round(Number(req.body.recurringDay)||0))),
  paid:false,paidAt:'',createdAt:new Date(),createdBy:operatorOf(req),createdById:operatorIdOf(req)};
 const f=await getFeatures();f.suppliers.push(s);await setFeatures(f);
 await logHistory('মহাজন দেনা যোগ','supplier',s.id,`${name} ৳${amount}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json(s);});
app.post('/api/features/suppliers/:id/pay',async(req,res)=>{
 const dupS=await findIdempotentEntry(req,req.body);
 if(dupS)return res.json({ok:true,duplicate:true,receipt:dupS.txnId});
 const f=await getFeatures(),s=f.suppliers.find(x=>x.id===req.params.id);
 if(!s)return res.status(404).json({error:'মহাজন পাওয়া যায় নাই'});if(s.paid)return res.status(400).json({error:'আগেই পরিশোধ হয়েছে'});
 const method=METHODS.includes(req.body.paymentMethod)?req.body.paymentMethod:'নগদ';
 const e=await entries.add({type:'expense',category:'মহাজন পরিশোধ',amount:money(s.amount),paidAmount:money(s.amount),
  dueAmount:0,paymentStatus:'paid',note:s.name+(s.note?' · '+s.note:''),paymentMethod:method,date:todayStr(),
  clientRequestId:clientRequestIdOf(req.body)||undefined,txnId:txnId(),operator:operatorOf(req),operatorId:operatorIdOf(req),savedAt:new Date(),createdAt:new Date()});
 s.paid=true;s.paidAt=todayStr();s.receipt=e.txnId;
 if(s.recurringDay){const[y,m]=todayStr().split('-').map(Number);
  const next=new Date(Date.UTC(y,m,Math.min(s.recurringDay,28))).toISOString().slice(0,10);
  f.suppliers.push({...s,id:uid(),paid:false,paidAt:'',receipt:'',dueDate:next,createdAt:new Date()});}
 await setFeatures(f);
 await logHistory('মহাজন পরিশোধ','supplier',s.id,`${s.name} ৳${s.amount} ${e.txnId}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true,supplier:s,receipt:e.txnId});});
app.delete('/api/features/suppliers/:id',requireAdmin,async(req,res)=>{
 const f=await getFeatures();f.suppliers=f.suppliers.filter(x=>x.id!==req.params.id);await setFeatures(f);res.json({ok:true});});
app.get('/api/features/receipt/:id',async(req,res)=>{
 const e=await entries.get(req.params.id);if(!e||e.deletedAt)return res.status(404).json({error:'রসিদ পাওয়া যায় নাই'});
 let dueAfter=null,customerPhone=maskPhone(e.customerPhone),customerWhatsapp='',customerMessenger='';
 if(e.customerId){const c=await findCustomerMerged(e.customerId);if(c){dueAfter=money((await customerView(c)).dueAmount);
  customerPhone=maskPhone(c.phone||e.customerPhone);customerWhatsapp=maskPhone(c.whatsapp);}}
 res.json({receiptNo:e.txnId||e.id,date:e.date,category:e.category,quantity:e.quantity||1,rate:e.rate||null,
  gross:money(e.grossAmount??e.amount),discount:money(e.discountAmount||e.waivedAmount||0),
  total:money(e.amount),paid:money(e.paidAmount??e.amount),due:money(e.dueAmount||0),dueAfter,
  method:e.paymentMethod||'নগদ',customerName:e.customerName||'',customerPhone,customerWhatsapp,customerMessenger,
  isBakiCustomer:!!e.customerId&&(money(e.dueAmount||0)>0||Number(dueAfter)>0),note:e.note||'',operator:e.operator||'',
  shopName:await getSetting('shopName','দোকান হিসাব'),shopAddress:await getSetting('address',''),shopPhone:await getSetting('phone',''),ownerName:await getSetting('ownerName',''),logo:await getSetting('logo',''),
  qrText:`${await getSetting('shopName','দোকান হিসাব')} | রসিদ ${e.txnId||e.id} | ${e.date} | মোট ৳${money(e.amount)} | জমা ৳${money(e.paidAmount??e.amount)} | বাকি ৳${money(e.dueAmount||0)}`});});


// ================= ADMIN PANEL =================
// Admin access comes from the login session role; no second password for admin user.
app.post('/api/admin/login',requireAdmin,(req,res)=>
 res.json({ok:true,token:'session',user:publicUser(req.user)}));
app.post('/api/admin/logout',requireAdmin,(req,res)=>res.json({ok:true}));

// ---- User management (admin only) ----
const validUsername=u=>/^[a-z0-9_.-]{2,40}$/.test(u);
app.get('/api/admin/users',requireAdmin,async(req,res)=>{
 const list=(await users.list()).map(publicUser)
  .sort((a,b)=>String(a.username).localeCompare(String(b.username)));
 if(adminPassword()&&!list.some(u=>u.username===adminUsername()))
  list.unshift({id:'env-admin',username:adminUsername(),name:adminDisplayName(),
   role:'admin',disabled:false,isEnvAdmin:true,createdAt:null,lastLoginAt:null});
 res.json(list);
});
app.post('/api/admin/users',requireAdmin,async(req,res)=>{
 const username=str(req.body.username,40).toLowerCase();
 const name=str(req.body.name,60)||username;
 const password=String(req.body.password||'');
 const role=req.body.role==='admin'?'admin':'user';
 if(!validUsername(username))
  return res.status(400).json({error:'ইউজারনেম ইংরেজি ছোট হাতের অক্ষর/সংখ্যায় দাও (২-৪০)'});
 if(username===adminUsername()||username==='shamim')
  return res.status(400).json({error:'এই ইউজারনেমটা মালিকের (SHAMIM), অন্য নাম দাও'});
 if(password.length<6)return res.status(400).json({error:'পাসওয়ার্ড অন্তত ৬ অক্ষরের দাও'});
 if(await findUserByUsername(username))
  return res.status(400).json({error:'এই ইউজারনেম আগেই আছে'});
 const u=await users.add({username,name,passwordHash:hashPassword(password),role,disabled:false,tokenVersion:0});
 await logHistory('ইউজার তৈরি (অ্যাডমিন)','user',u.id,`${username} (${role})`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.status(201).json(publicUser(u));
});
app.put('/api/admin/users/:id',requireAdmin,async(req,res)=>{
 if(req.params.id==='env-admin')
  return res.status(400).json({error:'মালিকের অ্যাকাউন্ট বদলানো যাবে না, Render env থেকে পাসওয়ার্ড বদলাও'});
 const old=await users.get(req.params.id);
 if(!old)return res.status(404).json({error:'ইউজার পাওয়া যায় নাই'});
 const patch={};
 if(req.body.name!==undefined)patch.name=str(req.body.name,60)||old.name;
 if(req.body.role!==undefined)patch.role=req.body.role==='admin'?'admin':'user';
 if(req.body.disabled!==undefined)patch.disabled=!!req.body.disabled;
 if(req.body.username!==undefined){
  const username=str(req.body.username,40).toLowerCase();
  if(!validUsername(username)||username===adminUsername()||username==='shamim')
   return res.status(400).json({error:'ইউজারনেম ঠিক নাই'});
  const clash=await findUserByUsername(username);
  if(clash&&clash.id!==old.id)return res.status(400).json({error:'এই ইউজারনেম আগেই আছে'});
  patch.username=username;}
 if(patch.role!==undefined&&patch.role!==old.role||patch.disabled||patch.username)
  patch.tokenVersion=(old.tokenVersion||0)+1; // revoke sessions on role/disable/rename
 if(old.id===req.user.id&&(patch.disabled||patch.role==='user'))
  return res.status(400).json({error:'নিজেকে বন্ধ/সাধারণ user করা যাবে না'});
 const u=await users.update(old.id,patch);
 await logHistory('ইউজার বদল (অ্যাডমিন)','user',u.id,
  `${u.username} role=${u.role} disabled=${!!u.disabled}`,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json(publicUser(u));
});
app.post('/api/admin/users/:id/reset-password',requireAdmin,async(req,res)=>{
 if(req.params.id==='env-admin')
  return res.status(400).json({error:'মালিকের পাসওয়ার্ড Render env (ADMIN_PASSWORD) থেকে বদলাও'});
 const old=await users.get(req.params.id);
 if(!old)return res.status(404).json({error:'ইউজার পাওয়া যায় নাই'});
 const password=String(req.body.password||'');
 if(password.length<6)return res.status(400).json({error:'পাসওয়ার্ড অন্তত ৬ অক্ষরের দাও'});
 await users.update(old.id,{passwordHash:hashPassword(password),tokenVersion:(old.tokenVersion||0)+1,needsPasswordReset:false,disabled:old.needsPasswordReset?false:old.disabled});
 await logHistory('পাসওয়ার্ড রিসেট (অ্যাডমিন)','user',old.id,old.username,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true});
});
app.delete('/api/admin/users/:id',requireAdmin,async(req,res)=>{
 if(req.params.id==='env-admin')
  return res.status(400).json({error:'মালিকের অ্যাকাউন্ট মোছা যাবে না'});
 if(req.params.id===req.user.id)
  return res.status(400).json({error:'নিজের অ্যাকাউন্ট মোছা যাবে না'});
 const old=await users.get(req.params.id);
 if(!old)return res.status(404).json({error:'ইউজার পাওয়া যায় নাই'});
 await users.remove(old.id);
 await logHistory('ইউজার মোছা (অ্যাডমিন)','user',old.id,old.username,{operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json({ok:true});
});
app.get('/api/admin/controls',requireAdmin,async(req,res)=>res.json(await getControls()));
app.put('/api/admin/controls',requireAdmin,async(req,res)=>{
 const cur=await getControls(),b=req.body||{};
 const next={...cur,
  lockEdit:!!b.lockEdit,lockDelete:!!b.lockDelete,requireDeleteNote:!!b.requireDeleteNote,
  maxDiscountPct:Math.min(100,Math.max(0,Number(b.maxDiscountPct??cur.maxDiscountPct)||0)),
  shopOpenHour:Math.min(23,Math.max(0,Number(b.shopOpenHour??cur.shopOpenHour)||0)),
  shopCloseHour:Math.min(24,Math.max(1,Number(b.shopCloseHour??cur.shopCloseHour)||22)),
  operators:(Array.isArray(b.operators)?b.operators.map(x=>str(x,40)).filter(Boolean):cur.operators).slice(0,10)};
 if(!next.operators.length)next.operators=cur.operators;
 await setSetting('adminControls',next);
 await logHistory('অ্যাডমিন নিয়ম বদল','admin','',
  `editLock=${next.lockEdit} deleteLock=${next.lockDelete} maxDiscount=${next.maxDiscountPct}% deleteNote=${next.requireDeleteNote}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req)});
 res.json(next);
});
// (Old plaintext PIN endpoint removed: admin access is session-role based.)
async function auditList(q={}){
 let list=(await history.list({at:-1})).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
 if(q.from)list=list.filter(h=>String(h.at).slice(0,10)>=q.from);
 if(q.to)list=list.filter(h=>String(h.at).slice(0,10)<=q.to);
 if(q.operator)list=list.filter(h=>(h.operator||'')===q.operator||(h.operatorId||'')===q.operator);
 if(q.action)list=list.filter(h=>(h.action||'').includes(q.action));
 if(q.q){const s=String(q.q).toLowerCase();list=list.filter(h=>JSON.stringify(h).toLowerCase().includes(s));}
 return list;
}
app.get('/api/admin/audit',requireAdmin,async(req,res)=>
 res.json((await auditList(req.query)).slice(0,1000)));
app.get('/api/admin/audit.csv',requireAdmin,async(req,res)=>{
 const list=await auditList(req.query);
 const esc=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t; // CSV formula injection guard
  return `"${t.replace(/"/g,'""')}"`;};
 const rows=[['সময়','অপারেটর','কাজ','ধরন','বিবরণ','আগে','পরে'],
  ...list.map(h=>[new Date(h.at).toISOString(),h.operator||'',h.action,h.entity,h.detail||'',
   h.before?JSON.stringify(h.before):'',h.after?JSON.stringify(h.after):''])];
 res.setHeader('Content-Type','text/csv; charset=utf-8');
 res.setHeader('Content-Disposition','attachment; filename="audit-log.csv"');
 res.send('\uFEFF'+rows.map(r=>r.map(esc).join(',')).join('\n'));
});
app.get('/api/admin/deleted',requireAdmin,async(req,res)=>
 res.json((await allEntries()).filter(e=>e.deletedAt)));
// Admin: ANY entry (live or deleted) can be managed from Admin Panel.
app.get('/api/admin/entries',requireAdmin,async(req,res)=>{
 let list=await allEntries();
 const{status,q,type,from,to}=req.query;
 if(status==='live')list=list.filter(e=>!e.deletedAt);
 else if(status==='deleted')list=list.filter(e=>e.deletedAt);
 if(type==='payment')list=list.filter(e=>e.isCustomerPayment&&!e.isOwnerRepayment);
 else if(type==='owner')list=list.filter(e=>e.isOwnerWithdrawal||e.isOwnerRepayment);
 else if(type)list=list.filter(e=>e.type===type&&!e.isCustomerPayment&&!e.isOwnerWithdrawal);
 list=list.filter(e=>inRange(e,from,to));
 if(q){const t=String(q).toLowerCase();list=list.filter(e=>JSON.stringify(e).toLowerCase().includes(t));}
 res.json(list.slice(0,1000));
});
app.post('/api/admin/entries/:id/remove',requireAdmin,async(req,res)=>{ // soft delete, admin bypasses locks
 const old=await entries.get(req.params.id);
 if(!old)return res.status(404).json({error:'pawa jay ni'});
 if(old.deletedAt)return res.status(400).json({error:'এই এন্ট্রি আগেই মোছা আছে'});
 const note=str((req.body&&req.body.note)||'');
 await syncCustomerByRef(old);
 const u=await entries.update(req.params.id,{deletedAt:new Date(),deletedBy:operatorOf(req),deletedById:operatorIdOf(req),deleteNote:note});
 await syncCustomerByRef(old); // baki re-derived without this entry
 await logHistory('রিমুভ (অ্যাডমিন)','entry',req.params.id,
  `${old.txnId||''} ${old.category} ৳${old.amount}${old.customerName?' গ্রাহক '+old.customerName:''}${old.dueAmount?' বাকি ছিল ৳'+old.dueAmount:''}${note?' — কারণ: '+note:''}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:snap(old),after:snap(u)});
 res.json(u);
});
app.post('/api/admin/entries/:id/restore',requireAdmin,async(req,res)=>{
 const old=await entries.get(req.params.id);
 if(!old||!old.deletedAt)return res.status(404).json({error:'মোছা এন্ট্রি পাওয়া যায় নাই'});
 await syncCustomerByRef(old);
 const u=await entries.update(req.params.id,{deletedAt:null,deletedBy:'',deleteNote:''});
 await syncCustomerByRef(u);
 await logHistory('Restore (অ্যাডমিন)','entry',u.id,`${u.txnId||''} ${u.category} ৳${u.amount}`,{operator:operatorOf(req),operatorId:operatorIdOf(req),after:snap(u)});
 res.json(u);
});
app.delete('/api/admin/entries/:id/permanent',requireAdmin,async(req,res)=>{
 const old=await entries.get(req.params.id);
 if(!old)return res.status(404).json({error:'pawa jay ni'});
 await syncCustomerByRef(old);
 await entries.remove(req.params.id);
 await syncCustomerByRef(old);
 await logHistory('স্থায়ী মোছা (অ্যাডমিন)','entry',req.params.id,
  `${old.txnId||''} ${old.category} ৳${old.amount}${old.note?' বিবরণ: '+old.note:''}${old.customerName?' গ্রাহক '+old.customerName:''}${old.dueAmount?' বাকি ছিল ৳'+old.dueAmount:''}${old.deletedAt?' (আগে রিমুভ করা ছিল)':' (চালু হিসাব থেকে সরাসরি)'}`,
  {operator:operatorOf(req),operatorId:operatorIdOf(req),before:snap(old)});
 res.json({ok:true});
});
app.post('/api/admin/customers/:id/write-off',requireAdmin,async(req,res)=>{
 const c=await customers.get(req.params.id);if(!c)return res.status(404).json({error:'pawa jay ni'});
 const amount=money(req.body.amount),note=str(req.body.note);
 const before=await customerView(c);
 if(!(amount>0)||amount>money(before.dueAmount))return res.status(400).json({error:'বাকির মধ্যে পরিমাণ দাও'});
 if(!note)return res.status(400).json({error:'কারণ লিখতে হবে'});
 const writeOffs=[...(c.writeOffs||[]),{amount,date:todayStr(),at:new Date(),note,operator:operatorOf(req),operatorId:operatorIdOf(req)}];
 await customers.update(req.params.id,{writeOffs});
 const u=await customerView(await customers.get(req.params.id));
 await logHistory('বাকি মাফ / write-off (অ্যাডমিন)','customer',c.id,
  `${c.name} ৳${amount} মাফ — ${note}`,{operator:operatorOf(req),operatorId:operatorIdOf(req),before:{dueAmount:before.dueAmount},after:{dueAmount:u.dueAmount}});
 res.json(u);
});
const dhakaHour=d=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',hour:'2-digit',hour12:false}).format(new Date(d)));
async function gormilList(from,to){
 const controls=await getControls();
 const all=(await allEntries()).filter(e=>inRange(e,from,to));
 const hist=await auditList({from,to});
 const svcList=await prices.list(),rateOf={};
 svcList.forEach(p=>rateOf[p.service]=p.rate);
 const out=[];
 const push=(type,severity,title,detail,e)=>out.push({type,severity,title,detail,
  date:e?e.date:'',operator:e?(e.operator||e.lastEditedBy||e.deletedBy||''):'',
  entryId:e?e.id:'',txnId:e?(e.txnId||''):'',amount:e?e.amount:null,
  at:e?(e.lastEditedAt||e.deletedAt||e.createdAt||''):''});
 for(const e of all){
  if(e.deletedAt)push('deleted','high','মোছা এন্ট্রি',
   `${e.category} ৳${e.amount} মুছে ফেলা হয়েছে${e.deleteNote?' — কারণ: '+e.deleteNote:''}`,e);
  if((e.editedCount||0)>0)push('edited','medium','এডিট করা এন্ট্রি',
   `${e.category} ৳${e.amount}, ${e.editedCount} বার বদলানো, শেষে ${e.lastEditedBy||'—'}`,e);
  const createdDate=e.createdAt?new Date(e.createdAt).toISOString().slice(0,10):'';
  if(!e.isTotalEntry&&createdDate&&e.date<createdDate)push('backdated','medium','পেছনের তারিখে এন্ট্রি',
   `${e.category} ৳${e.amount}, এন্ট্রির তারিখ ${e.date} কিন্তু তোলা ${createdDate}`,e);
  if(e.date>todayStr())push('future','medium','ভবিষ্যতের তারিখে এন্ট্রি',
   `${e.category} ৳${e.amount}, তারিখ ${e.date}`,e);
  if(e.createdAt){const h=dhakaHour(e.createdAt);
   if(h<controls.shopOpenHour||h>=controls.shopCloseHour)
    push('outside-hours','medium','দোকানের সময়ের বাইরে এন্ট্রি',
     `${e.category} ৳${e.amount}, তোলা হয়েছে রাত/ভোর ${h}টার দিকে (ঢাকা সময়)`,e);}
  const list=money(Math.max(e.listAmount||0,(e.quantity||0)*(e.rate||0),e.fullyReceived?(e.grossAmount||0):0));
  if(e.type==='income'&&list>e.amount){
   const pct=Math.round((list-e.amount)/list*100);
   if(pct>controls.maxDiscountPct)push('discount','high','বেশি ছাড়',
    `${e.category}: হিসাব ৳${list}, নেওয়া ৳${e.amount} (${pct}% ছাড়)`,e);}
  if(e.type==='income'&&e.rate&&rateOf[e.category]!==undefined&&money(e.rate)!==money(rateOf[e.category]))
   push('price-override','medium','রেট বদলে নেওয়া',
    `${e.category}: ঠিক করা রেট ৳${rateOf[e.category]}, নেওয়া রেট ৳${e.rate}`,e);
 }
 // amount changes from audit before/after
 for(const h of hist){
  if(h.before&&h.after&&h.before.amount!==undefined&&h.after.amount!==undefined
     &&money(h.before.amount)!==money(h.after.amount))
   out.push({type:'amount-change',severity:'high',title:'পরিমাণ বদল',
    detail:`${h.detail} (${h.operator||'অপারেটর অজানা'})`,date:String(h.at).slice(0,10),
    operator:h.operator||'',entryId:h.entityId||'',txnId:'',amount:h.after.amount,at:h.at});
  if((h.action||'').includes('write-off')||(h.action||'').includes('বাকি বদল'))
   out.push({type:'due-change',severity:'high',title:h.action,detail:h.detail,
    date:String(h.at).slice(0,10),operator:h.operator||'',entryId:h.entityId||'',txnId:'',amount:null,at:h.at});
 }
 // duplicates: same date+type+category+amount
 const groups={};
 all.filter(e=>!e.deletedAt).forEach(e=>{
  const k=[e.date,e.dateFrom||'',e.dateTo||'',e.type,e.category,e.amount].join('|');
  (groups[k]=groups[k]||[]).push(e);});
 Object.values(groups).filter(g=>g.length>1).forEach(g=>
  push('duplicate','low','একই রকম এন্ট্রি বারবার',
   `${g[0].date} ${g[0].category} ৳${g[0].amount} মোট ${g.length} বার (${g.map(x=>x.operator||'—').join(', ')})`,g[0]));
 // cash closing differences
 const cls=(await closings.list()).filter(c=>inRange(c,from,to)&&money(c.difference)!==0);
 cls.forEach(c=>out.push({type:'cash-difference',severity:'high',title:'ক্যাশ ক্লোজিংয়ে গরমিল',
  detail:`${c.date}: থাকার কথা ৳${c.expectedCash}, গুনে ৳${c.closingCash}, পার্থক্য ৳${c.difference}`,
  date:c.date,operator:c.operator||'',entryId:c.id,txnId:'',amount:c.difference,at:c.createdAt||''}));
 const sev={high:0,medium:1,low:2};
 return out.sort((a,b)=>sev[a.severity]-sev[b.severity]||String(b.at||b.date).localeCompare(String(a.at||a.date)));
}
app.get('/api/admin/gormil',requireAdmin,async(req,res)=>
 res.json(await gormilList(req.query.from,req.query.to)));
async function operatorSummary(date){
 const list=(await liveEntries()).filter(e=>!date||e.date===date);
 const accounts=await loginUserAccounts();
 const byId=new Map(accounts.map(a=>[a.id,a]));
 const groups=new Map();
 for(const e of list){
  const key=e.operatorId?('id:'+e.operatorId):('legacy:'+(e.operator||'অজানা'));
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(e);}
 return[...groups.entries()].map(([key,mine])=>{
  const id=key.startsWith('id:')?key.slice(3):'';
  const account=byId.get(id);
  const s=summarize(mine);
  return{operator:account?account.name:(mine[0].operator||'অজানা'),operatorId:id||null,
   username:account?account.username:null,date:date||'সব',entries:mine.length,sales:s.sales,collected:s.collected,
   expense:s.expense,edited:mine.filter(e=>(e.editedCount||0)>0).length};
 }).filter(r=>r.entries>0);
}
app.get('/api/admin/operators',requireAdmin,async(req,res)=>
 res.json(await operatorSummary(req.query.date||todayStr())));
app.get('/api/admin/overview',requireAdmin,async(req,res)=>{
 await autoDailySnapshot();
 const date=req.query.date||todayStr();
 const[gormil,deleted,audit,operators,controls]=await Promise.all([
  gormilList(req.query.from,req.query.to),
  allEntries().then(l=>l.filter(e=>e.deletedAt)),
  auditList({}),operatorSummary(date),getControls()]);
 res.json({controls,date,operators,
  gormilCount:gormil.length,
  gormilHigh:gormil.filter(g=>g.severity==='high').length,
  gormil:gormil.slice(0,100),deletedCount:deleted.length,deleted:deleted.slice(0,100),
  audit:audit.slice(0,200),
  lastBackupAt:await getSetting('lastBackupAt',''),backup:await backupStatus()});
});

app.get('/privacy',(req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');
 res.send(`<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy Policy — Dokan Hishab</title></head>
<body style="font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.7">
<h1>Privacy Policy — Dokan Hishab</h1>
<p>Dokan Hishab is a private shop accounting app used by the shop owner and staff.</p>
<h2>Data we store</h2><p>Shop accounts, customer names, mobile numbers, baki/dena records, entries, stock and settings entered by the shop. Login passwords are stored only as secure hashes.</p>
<h2>Google Drive backup</h2><p>If the owner connects Google Drive, backups are uploaded only to a folder this app creates in the owner's Drive (drive.file scope). The app cannot see other Drive files. Disconnecting in the Admin Panel revokes access.</p>
<h2>Sharing</h2><p>Data is never sold. Statement links are private, random and expire in 7 days. Customer mobile numbers are masked in lists.</p>
<h2>Contact</h2><p>For questions or data deletion, contact the shop owner.</p>
</body></html>`);});
app.get('*',(req,res)=>{if(req.path.startsWith('/api/')||/\.[a-z0-9]+$/i.test(req.path))
  return res.status(404).json({error:'পাওয়া যায় নাই'});
 res.sendFile(path.join(__dirname,'public','index.html'));});
app.use((err,req,res,next)=>{ // no stack traces / internal details to client
 if(err&&err.type==='entity.parse.failed')return res.status(400).json({error:'ভুল JSON পাঠানো হয়েছে'});
 if(err&&err.type==='entity.too.large')return res.status(413).json({error:'File অনেক বড়'});
 console.error('Server error:',err&&err.message);
 if(!res.headersSent)res.status(500).json({error:'সার্ভারে সমস্যা হয়েছে, আবার চেষ্টা করো'});});
const PORT=process.env.PORT||3000;
// v86: listen immediately so Render cold start answers shell/health fast;
// DB connect + snapshot finish in background, /api waits on _dbReady.
app.listen(PORT,()=>console.log(`🖨️ Dokan Hishab v124 running: http://localhost:${PORT}`));
_dbReady.then(async()=>{
 if(dbError)return;
 await migrateOperatorIds();
 await setSetting('pin','').catch(()=>{}); // wipe any old plaintext PIN
 await autoDailySnapshot(true);
 setInterval(()=>autoDailySnapshot(true),6*60*60*1000).unref();
}).catch(e=>console.error('DB init:',e&&e.message));
