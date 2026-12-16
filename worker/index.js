// The build injects ASSETS and JSONLD_HASH. No secrets or dependencies.
const SERVICES=new Set(['Civil','Familia','Laboral','Empresarial','Inmobiliario','General']);
const SLOTS=new Set(['09:00','10:00','11:30','14:00','15:30','17:00']);
const MODES=new Set(['Videollamada','Presencial']);
const COOKIE='__Host-lexandes';
const TOKEN=/^[a-f0-9]{64}$/;
const REF=/^DEMO-[A-F0-9]{32}$/;
const MAX_BYTES=2048;
const LIMIT=6;
const SESSION_TTL=30*86400000;
const SESSION_CAP=1000;
const SESSION_BURST=30;
const SESSION_WINDOW_MS=60000;
const CLIENT_WINDOW_MS=10*60000, CLIENT_LIMIT=8, SESSION_ATTEMPT_LIMIT=120;
const WRITE_WINDOW_MS=60000, OWNER_WRITE_LIMIT=20, GLOBAL_WRITE_LIMIT=180;

function randomHex(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');}
function dateRange(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const p=t=>Number(parts.find(x=>x.type===t).value);
 const start=new Date(Date.UTC(p('year'),p('month')-1,p('day')));
 return {today:start.toISOString().slice(0,10),last:new Date(start.getTime()+30*86400000).toISOString().slice(0,10)};
}
function validDate(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==v)return false;
 const {today,last}=dateRange();return v>today&&v<=last&&d.getUTCDay()>0&&d.getUTCDay()<6;
}
function headers(type,extra={}){
 return new Headers({
 'Content-Type':type,'Content-Security-Policy':"default-src 'none'; script-src 'self' 'sha256-"+JSONLD_HASH+"'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-src https://www.google.com https://maps.google.com; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'",
 'Cross-Origin-Resource-Policy':'same-origin','Cross-Origin-Opener-Policy':'same-origin','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
 'Strict-Transport-Security':'max-age=31536000','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store',...extra});
}
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:headers('application/json; charset=utf-8',extra)});
const fail=(message,status)=>json({error:message},status);
function cookie(req){
 const pairs=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));
 if(pairs.length!==1)return null;
 const token=pairs[0].slice(COOKIE.length+1);
 return TOKEN.test(token)?token:null;
}
async function ownerKey(token){
 const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
 return Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
}
async function activeOwner(req,db,now=Date.now()){
 const token=cookie(req);if(!token)return null;
 const owner=await ownerKey(token);
 const result=await db.prepare('SELECT owner FROM demo_sessions WHERE owner=? AND expires_at>?').bind(owner,now).all();
 return result.results.length===1?owner:null;
}
async function consumeRate(db,scope,windowMs,limit,now=Date.now()){
 const start=Math.floor(now/windowMs)*windowMs,end=start+windowMs;
 const result=await db.prepare('INSERT INTO demo_rate_limits(scope,window_start,expires_at,hits) VALUES (?,?,?,1) ON CONFLICT(scope,window_start) DO UPDATE SET hits=hits+1 WHERE hits<?').bind(scope,start,end,limit).run();
 return {allowed:result.meta.changes===1,retry:Math.max(1,Math.ceil((end-now)/1000))};
}
const limited=retry=>json({error:'Demasiadas solicitudes. Espera unos instantes y vuelve a intentar.'},429,{'Retry-After':String(retry)});
async function networkScope(req,env,now){
 // The hosting edge supplies this header. Never persist the address itself.
 const address=req.headers.get('cf-connecting-ip');
 if(!address)return null;
 if(typeof env.RATE_LIMIT_KEY!=='string'||env.RATE_LIMIT_KEY.length<32)throw new Error('Missing rate key');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.RATE_LIMIT_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const window=Math.floor(now/CLIENT_WINDOW_MS);
 const sign=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(window+'|'+address)));
 return 'client:'+Array.from(sign,b=>b.toString(16).padStart(2,'0')).join('');
}
async function issueSession(req,db){
 const now=Date.now();
 // Bound storage and session-issuance bursts for the anonymous demonstration.
 const token=randomHex(32),owner=await ownerKey(token);
 const result=await db.prepare('INSERT OR IGNORE INTO demo_sessions(owner,expires_at) SELECT ?,? WHERE (SELECT COUNT(*) FROM demo_sessions WHERE expires_at>?) < ? AND (SELECT COUNT(*) FROM demo_sessions WHERE expires_at>?) < ?').bind(owner,now+SESSION_TTL,now,SESSION_CAP,now+SESSION_TTL-SESSION_WINDOW_MS,SESSION_BURST).run();
 if(result.meta.changes!==1)return null;
 // Only successful issuance triggers bounded expiration cleanup.
 await db.prepare('DELETE FROM bookings WHERE date<=? OR NOT EXISTS (SELECT 1 FROM demo_sessions WHERE demo_sessions.owner=bookings.owner AND expires_at>?)').bind(dateRange().today,now).run();
 await db.prepare('DELETE FROM demo_sessions WHERE expires_at<=?').bind(now).run();
 await db.prepare('DELETE FROM demo_rate_limits WHERE expires_at<=?').bind(now).run();
 return COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000';
}
async function readJson(req){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')||''))throw new Error('Tipo de contenido no admitido.');
 const size=req.headers.get('content-length');
 if(size!==null&&(!/^\d+$/.test(size)||Number(size)>MAX_BYTES))throw new Error('Solicitud demasiado grande.');
 if(!req.body)throw new Error('Solicitud vacía.');
 const reader=req.body.getReader();let total=0;const chunks=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES){await reader.cancel();throw new Error('Solicitud demasiado grande.');}chunks.push(value);}}
 finally{reader.releaseLock();}
 const all=new Uint8Array(total);let pos=0;for(const b of chunks){all.set(b,pos);pos+=b.length;}
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));
 if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Solicitud inválida.');
 return data;
}
function exact(obj,keys){return Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));}
async function api(req,env,url){
 const allowed=url.pathname==='/api/bookings'?['GET','POST']:['/api/bookings/cancel','/api/session'].includes(url.pathname)?['POST']:null;
 if(!allowed)return fail('Ruta no encontrada.',404);
 if(!allowed.includes(req.method))return json({error:'Método no permitido.'},405,{Allow:allowed.join(', ')});
 if(['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')))return fail('Origen no permitido.',403);
 if(req.method==='POST'&&req.headers.get('origin')!==url.origin)return fail('Origen no permitido.',403);
 if(!env.DB)return fail('Base de datos no disponible.',503);
 const db=env.DB;
 if(url.pathname==='/api/session'){
  let body;try{body=await readJson(req);}catch{return fail('Solicitud inválida.',400);}
  if(!exact(body,[]))return fail('Solicitud inválida.',400);
  if(await activeOwner(req,db))return json({ready:true});
  const now=Date.now();
  const attempt=await consumeRate(db,'global:session-attempts',SESSION_WINDOW_MS,SESSION_ATTEMPT_LIMIT,now);
  if(!attempt.allowed)return limited(attempt.retry);
  await db.prepare('DELETE FROM demo_rate_limits WHERE expires_at<=?').bind(now).run();
  const scope=await networkScope(req,env,now);
  if(scope){const rate=await consumeRate(db,scope,CLIENT_WINDOW_MS,CLIENT_LIMIT,now);if(!rate.allowed)return limited(rate.retry);}
  const session=await issueSession(req,db);
  return session?json({ready:true},201,{'Set-Cookie':session}):limited(60);
 }
 if(!cookie(req))return fail('Recarga la página para iniciar tu espacio de prueba.',401);
 const owner=await activeOwner(req,db);
 if(!owner)return fail('Tu espacio ha expirado o no existe. Recarga la página.',401);
 if(url.pathname==='/api/bookings'&&req.method==='GET'){
  const {today}=dateRange();
  const rows=await db.prepare('SELECT id,date,slot,service,mode FROM bookings WHERE owner=? AND date>? ORDER BY date,slot LIMIT 6').bind(owner,today).all();
  return json({bookings:rows.results,limit:LIMIT,scope:'private-browser-demo'});
 }
 const now=Date.now(),ownerRate=await consumeRate(db,'owner:'+owner,WRITE_WINDOW_MS,OWNER_WRITE_LIMIT,now);
 if(!ownerRate.allowed)return limited(ownerRate.retry);
 const globalRate=await consumeRate(db,'global:writes',WRITE_WINDOW_MS,GLOBAL_WRITE_LIMIT,now);
 if(!globalRate.allowed)return limited(globalRate.retry);
 await db.prepare('DELETE FROM demo_rate_limits WHERE expires_at<=?').bind(now).run();
 let body;try{body=await readJson(req);}catch{return fail('Solicitud inválida o demasiado grande.',400);}
 if(url.pathname==='/api/bookings'){
  if(!exact(body,['date','slot','service','mode','consent'])||!validDate(body.date)||!SLOTS.has(body.slot)||!SERVICES.has(body.service)||!MODES.has(body.mode)||body.consent!==true)return fail('Datos de reserva inválidos.',400);
  const id='DEMO-'+randomHex(16).toUpperCase();
  const {today}=dateRange();
  // Atomic INSERT: both quota and unique slot enforced in SQLite, not in browser.
  const result=await db.prepare('INSERT OR IGNORE INTO bookings(id,owner,date,slot,service,mode,created_at) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM bookings WHERE owner=? AND date>?) < ? AND EXISTS (SELECT 1 FROM demo_sessions WHERE owner=? AND expires_at>?)').bind(id,owner,body.date,body.slot,body.service,body.mode,Date.now(),owner,today,LIMIT,owner,Date.now()).run();
  if(result.meta.changes!==1)return fail('Horario ocupado o límite de seis reservas alcanzado.',409);
  return json({booking:{id,date:body.date,slot:body.slot,service:body.service,mode:body.mode}},201);
 }
 if(url.pathname==='/api/bookings/cancel'){
  if(!exact(body,['id'])||typeof body.id!=='string'||!REF.test(body.id))return fail('Referencia inválida.',400);
  const result=await db.prepare('DELETE FROM bookings WHERE owner=? AND id=?').bind(owner,body.id).run();
  return result.meta.changes===1?json({cancelled:true}):fail('Reserva no encontrada en tu espacio.',404);
 }
 return fail('Ruta no encontrada.',404);
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  try{
   if(url.pathname.startsWith('/api/'))return await api(req,env,url);
   if(!['GET','HEAD'].includes(req.method))return json({error:'Método no permitido.'},405,{Allow:'GET, HEAD'});
   if(url.pathname==='/index.html')return new Response(null,{status:308,headers:headers('text/plain',{Location:'/'})});
   const item=ASSETS[url.pathname];if(!item)return fail('Página no encontrada.',404);
   const h=headers(item.type);
   if(!['/','/app.js'].includes(url.pathname))h.set('Cache-Control','public, max-age=3600');
   const data=item.base64?Uint8Array.from(atob(item.base64),c=>c.charCodeAt(0)):item.text;
   return new Response(req.method==='HEAD'?null:data,{headers:h});
  }catch{return fail('Servicio temporalmente no disponible. Intenta otra vez.',503);}
 }
};
