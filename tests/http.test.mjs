import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {request} from 'node:http';
test('real local HTTP server: assets, session cookie, reservations endpoint and host validation',async()=>{
 const child=spawn(process.execPath,['scripts/local-server.mjs','--port','0'],{env:{...process.env,DEMO_DB:':memory:'},stdio:['ignore','pipe','pipe']});
 try{
  const addr=await new Promise((resolve,reject)=>{
   let buf='';const timer=setTimeout(()=>reject(new Error('Server did not start')),5000);
   child.once('error',e=>{clearTimeout(timer);reject(e)});
   child.once('exit',code=>{clearTimeout(timer);reject(new Error('Server exited '+code))});
   child.stdout.on('data',chunk=>{buf+=chunk;const m=buf.match(/puerto (\d+)/);if(m){clearTimeout(timer);resolve('http://127.0.0.1:'+m[1])}});
  });
  const page=await fetch(addr);assert.equal(page.status,200);assert.match(await page.text(),/LexAndes/);
  const asset=await fetch(addr+'/app.js');assert.equal(asset.status,200);assert.match(await asset.text(),/api\/session/);
  const session=await fetch(addr+'/api/session',{method:'POST',headers:{origin:addr,'content-type':'application/json'},body:'{}'});
  assert.equal(session.status,201);const cookie=session.headers.get('set-cookie').split(';')[0];
  const list=await fetch(addr+'/api/bookings',{headers:{cookie}});assert.equal(list.status,200);assert.deepEqual((await list.json()).bookings,[]);
  const reads=await Promise.all(Array.from({length:60},()=>fetch(addr+'/api/bookings',{headers:{cookie}})));
  for(const response of reads){assert.equal(response.status,200);assert.deepEqual((await response.json()).bookings,[]);}
  const rejected=await fetch(addr+'/api/session',{method:'POST',headers:{origin:'https://external.invalid','content-type':'application/json'},body:'{}'});assert.equal(rejected.status,403);
  const bad=await new Promise((resolve,reject)=>{const req=request(addr,{headers:{host:'example.invalid'}},res=>{res.resume();resolve(res.statusCode)});req.on('error',reject);req.end()});assert.equal(bad,400);
 }finally{if(child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill();await exited.catch(()=>{});}}
});
