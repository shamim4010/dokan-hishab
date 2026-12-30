// Dokan Hishab service worker v122: instant refresh on slow net.
// Shell = stale-while-revalidate (cache থেকে সাথে সাথে, background এ fresh),
// versioned asset = cache-first, API/accounting data NEVER cached in SW.
const CACHE='dokan-hishab-shell-v122';
const SHELL=['/','/index.html','/manifest.webmanifest','/icon.svg','/redesign.css?v=7','/tw.css?v=13','/pro.css?v=10','/pro.js?v=39','/features.js?v=7','/screenshot.css?v=36','/screenshot.js?v=5','/print.css?v=2','/export.js?v=13'];
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()).catch(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
  if(self.registration.navigationPreload)try{await self.registration.navigationPreload.enable()}catch{}
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
async function swr(e,cacheKey){
 const cache=await caches.open(CACHE);
 const cached=await cache.match(cacheKey||e.request,{ignoreSearch:false});
 const net=(async()=>{
  try{
   const preload=e.preloadResponse?await e.preloadResponse:null;
   const res=preload||await fetch(e.request);
   if(res&&res.ok&&new URL(e.request.url).origin===location.origin)
    await cache.put(cacheKey||e.request,res.clone());
   return res;
  }catch{return null}
 })();
 e.waitUntil(net);
 if(cached)return cached;               // refresh instant, net slow হলেও wait নাই
 const fresh=await net;
 return fresh||cache.match('/index.html')||Response.error();
}
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.pathname.startsWith('/api/'))return; // হিসাব সবসময় fresh server থেকে
 if(url.origin!==location.origin){
  // Google Fonts: cache-first, slow net এ font এর জন্য page আটকাবে না
  if(/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))
   e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(e.request);if(hit)return hit;
    const res=await fetch(e.request);if(res.ok)c.put(e.request,res.clone());return res;
   }).catch(()=>fetch(e.request)));
  return;
 }
 if(e.request.mode==='navigate'){e.respondWith(swr(e,'/index.html'));return}
 e.respondWith(swr(e)); // versioned asset cache-first কার্যত, background revalidate
});
