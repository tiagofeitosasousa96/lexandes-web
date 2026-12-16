import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb} from '../scripts/sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const origin='https://lexandes.test';
const call=(db,path,opts={})=>worker.fetch(new Request(origin+path,opts),{DB:db,RATE_LIMIT_KEY:'test-only-fake-rate-limit-key-123456789'});
async function session(db){
 const r=await post(db,'','/api/session',{});
 assert.equal(r.status,201);
 const c=r.headers.get('set-cookie');assert.match(c,/^__Host-lexandes=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000$/);
 return c.split(';')[0];
}
function post(db,c,path,data,opts={}){
 return call(db,path,{method:'POST',headers:{cookie:c,origin,'content-type':'application/json',...opts.headers},body:JSON.stringify(data)});
}
function list(db,c){return call(db,'/api/bookings',{headers:{cookie:c}});}
function nextBusinessDay(){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const get=t=>Number(p.find(x=>x.type===t).value);
 const d=new Date(Date.UTC(get('year'),get('month')-1,get('day')+1));while(d.getUTCDay()===0||d.getUTCDay()===6)d.setUTCDate(d.getUTCDate()+1);
 return d.toISOString().slice(0,10);
}
const payload={date:nextBusinessDay(),slot:'09:00',service:'Civil',mode:'Videollamada',consent:true};
test('HTTP security, SEO, assets and 404',async()=>{
 const db=openDb();try{
  const r=await call(db,'/');assert.equal(r.status,200);
  const h=r.headers,html=await r.text();
  for(const header of ['content-security-policy','x-content-type-options','x-frame-options','referrer-policy','permissions-policy','strict-transport-security','x-robots-tag','cross-origin-resource-policy','cross-origin-opener-policy'])assert.ok(h.has(header),header);
  assert.match(h.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.match(h.get('cache-control'),/no-store/);
  assert.match(html,/<html lang="es-CL">/);assert.match(html,/<meta name="description"/);assert.match(html,/<meta name="robots" content="noindex,nofollow"/);
  assert.match(html,/<link rel="canonical"/);assert.match(html,/property="og:title"/);assert.match(html,/name="twitter:card"/);
  const data=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.equal(JSON.parse(data)['@type'],'WebSite');
  assert.ok(h.get('content-security-policy').includes(createHash('sha256').update(data).digest('base64')));
  for(const path of ['/app.js','/style.css','/hero.webp','/favicon.svg','/robots.txt','/sitemap.xml'])assert.equal((await call(db,path)).status,200,path);
  assert.match(await (await call(db,'/robots.txt')).text(),/Disallow: \/api\//);
  assert.match(await (await call(db,'/sitemap.xml')).text(),/<urlset/);
  assert.equal((await call(db,'/not-found')).status,404);
  assert.equal((await call(db,'/index.html')).status,308);
 }finally{db.close();}
});
test('persistent booking across DB reopen; cancellation releases slot',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'lexandes-'));const file=join(dir,'bookings.sqlite');let db=openDb(file);
 try{
  const c=await session(db);const r=await post(db,c,'/api/bookings',payload);
  assert.equal(r.status,201);const {booking}=await r.json();assert.match(booking.id,/^DEMO-[A-F0-9]{32}$/);
  db.close();db=openDb(file);
  const persisted=await (await list(db,c)).json();assert.deepEqual(persisted.bookings,[booking]);
  assert.equal((await post(db,c,'/api/bookings',payload)).status,409);
  assert.equal((await post(db,c,'/api/bookings/cancel',{id:booking.id})).status,200);
  assert.equal((await (await list(db,c)).json()).bookings.length,0);
  assert.equal((await post(db,c,'/api/bookings',payload)).status,201);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
test('concurrent duplicate request only one success',async()=>{
 const db=openDb();try{
  const c=await session(db);const responses=await Promise.all([post(db,c,'/api/bookings',payload),post(db,c,'/api/bookings',payload)]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);
 }finally{db.close();}
});
test('authorization: visitor isolation, absent/invalid cookie, cross-origin and cross-site',async()=>{
 const db=openDb();try{
  const a=await session(db),b=await session(db);
  assert.equal((await list(db,'')).status,401);
  assert.equal((await list(db,'__Host-lexandes=garbage')).status,401);
  const {booking}=await (await post(db,a,'/api/bookings',payload)).json();
  assert.equal((await (await list(db,b)).json()).bookings.length,0);
  assert.equal((await post(db,b,'/api/bookings/cancel',{id:booking.id})).status,404);
  assert.equal((await (await list(db,a)).json()).bookings.length,1);
  assert.equal((await post(db,a,'/api/bookings',{...payload,slot:'10:00'},{headers:{origin:'https://other.test'}})).status,403);
  assert.equal((await call(db,'/api/bookings',{headers:{cookie:a,'sec-fetch-site':'cross-site'}})).status,403);
  assert.equal((await call(db,'/api/bookings',{headers:{cookie:a,'sec-fetch-site':'same-site'}})).status,403);
  assert.equal((await call(db,'/api/bookings',{method:'POST',headers:{cookie:a,'content-type':'application/json'},body:JSON.stringify(payload)})).status,403);
 }finally{db.close();}
});
test('server validation rejects invalid dates, slots, services, injection-like data, extra PII, large bodies and content types',async()=>{
 const db=openDb();try{
  const c=await session(db);
  for(const invalid of [{date:'2020-01-01'},{date:'9999-02-30'},{date:'9999-01-01'},{slot:'12:34'},{service:"<script>alert(1)</script>"},{service:"Civil'); DROP TABLE bookings;--"},{mode:'Other'},{consent:false},{email:'real@example.com'},{service:'a'.repeat(3000)}]){
   assert.equal((await post(db,c,'/api/bookings',{...payload,...invalid})).status,400,JSON.stringify(invalid).slice(0,100));
  }
  assert.equal((await post(db,c,'/api/bookings',payload,{headers:{'content-type':'text/plain'}})).status,400);
  assert.equal((await call(db,'/api/bookings',{method:'POST',headers:{cookie:c,origin,'content-type':'application/json'},body:'{' })).status,400);
  assert.equal((await (await list(db,c)).json()).bookings.length,0);
  assert.equal((await post(db,c,'/api/bookings',payload)).status,201);
 }finally{db.close();}
});
test('quota is enforced atomically; cancellation restores capacity',async()=>{
 const db=openDb();try{
  const c=await session(db);
  for(const slot of ['09:00','10:00','11:30','14:00','15:30','17:00'])assert.equal((await post(db,c,'/api/bookings',{...payload,slot})).status,201);
  const d=new Date(payload.date+'T00:00:00Z');do{d.setUTCDate(d.getUTCDate()+1)}while(d.getUTCDay()===0||d.getUTCDay()===6);
  const extra={...payload,date:d.toISOString().slice(0,10)};
  assert.equal((await post(db,c,'/api/bookings',extra)).status,409);
  const {bookings}=await (await list(db,c)).json();
  assert.equal((await post(db,c,'/api/bookings/cancel',{id:bookings[0].id})).status,200);
  assert.equal((await post(db,c,'/api/bookings',extra)).status,201);
 }finally{db.close();}
});
test('unavailable database yields a clear error; no false confirmation',async()=>{
 const c='__Host-lexandes='+'a'.repeat(64);
 assert.equal((await list(null,c)).status,503);
 assert.equal((await post(null,c,'/api/bookings',payload)).status,503);
});

test('server-issued sessions, expiration, method boundaries and capacity',async()=>{
 const db=openDb();try{
  const guessed='__Host-lexandes='+'a'.repeat(64);
  assert.equal((await list(db,guessed)).status,401);
  assert.equal((await post(db,guessed,'/api/bookings',payload)).status,401);
  assert.equal((await post(db,'','/api/session',{}, {headers:{origin:'https://other.test'}})).status,403);
  assert.equal((await call(db,'/api/session')).status,405);
  assert.equal((await call(db,'/api/does-not-exist')).status,404);
  const page=await call(db,'/');assert.equal(page.headers.get('set-cookie'),null);
  const c=await session(db);
  const reused=await post(db,c,'/api/session',{});assert.equal(reused.status,200);assert.equal(reused.headers.get('set-cookie'),null);
  assert.equal((await post(db,c,'/api/bookings',payload)).status,201);
  const owner=createHash('sha256').update(c.split('=')[1]).digest('hex');
  await db.prepare('UPDATE demo_sessions SET expires_at=? WHERE owner=?').bind(Date.now()-1,owner).run();
  assert.equal((await list(db,c)).status,401);
  const fresh=await session(db);assert.notEqual(fresh,c);
  assert.equal((await (await list(db,fresh)).json()).bookings.length,0);
  const stale=await db.prepare('SELECT id FROM bookings WHERE owner=?').bind(owner).all();assert.equal(stale.results.length,0);
  for(let i=0;i<999;i++) await db.prepare('INSERT INTO demo_sessions(owner,expires_at) VALUES (?,?)').bind(i.toString(16).padStart(64,'0'),Date.now()+60000).run();
  assert.equal((await post(db,'','/api/session',{})).status,429);
 }finally{db.close();}
});
test('request content must be valid JSON and session body empty',async()=>{
 const db=openDb();try{
  assert.equal((await post(db,'','/api/session',{unexpected:true})).status,400);
  assert.equal((await call(db,'/api/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{'})).status,400);
  const c=await session(db);
  assert.equal((await call(db,'/api/bookings/cancel',{headers:{cookie:c}})).status,405);
  assert.equal((await call(db,'/api/bookings/cancel',{method:'OPTIONS'})).headers.get('allow'),'POST');
 }finally{db.close();}
});

test('anonymous session creation has a global burst ceiling without blocking existing sessions',async()=>{
 const db=openDb();try{
  const c=await session(db);
  for(let i=0;i<29;i++)assert.equal((await post(db,'','/api/session',{})).status,201);
  assert.equal((await post(db,'','/api/session',{})).status,429);
  assert.equal((await post(db,c,'/api/session',{})).status,200);
  assert.equal((await list(db,c)).status,200);
  assert.match((await call(db,'/app.js?v=4')).headers.get('cache-control'),/no-store/);
 }finally{db.close();}
});

test('private network throttling, separate clients, no raw address stored, Retry-After',async t=>{
 const db=openDb();try{
  const now=Date.now();t.mock.method(Date,'now',()=>now);
  const options={headers:{'cf-connecting-ip':'192.0.2.10'}};
  const responses=await Promise.all(Array.from({length:10},()=>post(db,'','/api/session',{},options)));
  assert.equal(responses.filter(r=>r.status===201).length,8);
  assert.equal(responses.filter(r=>r.status===429).length,2);
  assert.ok(Number(responses.find(r=>r.status===429).headers.get('retry-after'))>0);
  assert.equal((await post(db,'','/api/session',{},{headers:{'cf-connecting-ip':'192.0.2.11'}})).status,201);
  const rows=(await db.prepare("SELECT scope FROM demo_rate_limits WHERE scope LIKE 'client:%'").bind().all()).results;
  assert.equal(rows.length,2);for(const row of rows)assert.match(row.scope,/^client:[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(rows).includes('192.0.2.'),false);
  const missing=await worker.fetch(new Request(origin+'/api/session',{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.10'},body:'{}'}),{DB:db});
  assert.equal(missing.status,503);
 }finally{db.close();}
});
test('concurrent mutation ceiling is atomic and existing reads remain available',async t=>{
 const db=openDb();try{
  const now=Date.now();t.mock.method(Date,'now',()=>now);
  const c=await session(db);
  const responses=await Promise.all(Array.from({length:25},()=>post(db,c,'/api/bookings',{...payload,consent:false})));
  assert.equal(responses.filter(r=>r.status===400).length,20);
  assert.equal(responses.filter(r=>r.status===429).length,5);
  assert.equal((await list(db,c)).status,200);
  assert.equal((await (await list(db,c)).json()).bookings.length,0);
 }finally{db.close();}
});
test('global mutation budget, expiration and recovery',async t=>{
 const db=openDb();try{
  let now=Date.now();t.mock.method(Date,'now',()=>now);
  const cookies=[];for(let i=0;i<10;i++)cookies.push(await session(db));
  const results=await Promise.all(cookies.flatMap(c=>Array.from({length:20},()=>post(db,c,'/api/bookings',{...payload,consent:false}))));
  assert.equal(results.filter(r=>r.status===400).length,180);
  assert.equal(results.filter(r=>r.status===429).length,20);
  now+=61000;
  assert.equal((await post(db,cookies[0],'/api/bookings',payload)).status,201);
  const expired=(await db.prepare('SELECT scope FROM demo_rate_limits WHERE expires_at<=?').bind(now).all()).results;assert.equal(expired.length,0);
 }finally{db.close();}
});

test('global session attempt budget bounds creation of network counter rows',async t=>{
 const db=openDb();try{const now=Date.now();t.mock.method(Date,'now',()=>now);
  const rs=await Promise.all(Array.from({length:125},(_,i)=>post(db,'','/api/session',{},{headers:{'cf-connecting-ip':'192.0.2.'+(i+1)}})));
  assert.equal(rs.filter(r=>r.status===201).length,30);
  assert.equal(rs.filter(r=>r.status===429).length,95);
  const rows=(await db.prepare("SELECT scope FROM demo_rate_limits WHERE scope LIKE 'client:%'").bind().all()).results;assert.equal(rows.length,120);
 }finally{db.close();}
});
