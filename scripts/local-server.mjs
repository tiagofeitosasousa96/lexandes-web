import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {openDb} from './sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const env={DB:openDb(process.env.DEMO_DB||'lexandes-local.sqlite'),RATE_LIMIT_KEY:process.env.RATE_LIMIT_KEY||'local-demo-testing-key-not-for-production'};
const option=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};
const port=Number(option('--port',process.env.PORT||5173));
const listenHost=option('--host','127.0.0.1');
const server=createServer(async(req,res)=>{
 try{
  // Local-only server: do not trust client-supplied forwarded headers.
  const host=req.headers.host;
  if(!host||!/^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$|^\[::1\](?::\d+)?$/i.test(host)){res.writeHead(400);res.end('Host local inválido');return;}
  if(!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(400);res.end('Ruta inválida');return;}
  const url=new URL('http://'+host+req.url);
  const safeHeaders=new Headers(req.headers);safeHeaders.delete('cf-connecting-ip');safeHeaders.set('cf-connecting-ip',req.socket.remoteAddress||'local');
  const init={method:req.method,headers:safeHeaders};
  if(!['GET','HEAD'].includes(req.method)){init.body=Readable.toWeb(req);init.duplex='half';}
  const response=await worker.fetch(new Request(url,init),env);
  res.writeHead(response.status,Object.fromEntries(response.headers.entries()));
  if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch{res.writeHead(500);res.end('Error de prueba local');}
});
server.listen(port,listenHost,()=>console.log('LexAndes local SQLite en puerto '+server.address().port));
