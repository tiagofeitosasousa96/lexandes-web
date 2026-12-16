import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {openDb} from './sqlite-adapter.mjs';
import worker from '../dist/server/index.js';
const env={DB:openDb(process.env.DEMO_DB||'lexandes-local.sqlite')};
const option=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};
const port=Number(option('--port',process.env.PORT||5173));
const listenHost=option('--host','127.0.0.1');
const server=createServer(async(req,res)=>{
 try{
  const proto=(req.headers['x-forwarded-proto']||'http').split(',')[0];
  const host=req.headers['x-forwarded-host']||req.headers.host;
  const url=new URL(req.url,proto+'://'+host);
  const init={method:req.method,headers:req.headers};
  if(!['GET','HEAD'].includes(req.method)){init.body=Readable.toWeb(req);init.duplex='half';}
  const response=await worker.fetch(new Request(url,init),env);
  res.writeHead(response.status,Object.fromEntries(response.headers.entries()));
  if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch{res.writeHead(500);res.end('Error de prueba local');}
});
server.listen(port,listenHost,()=>console.log('LexAndes local SQLite en puerto '+port));
