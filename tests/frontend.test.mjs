import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
function dom(){
 const nodes=new Map();
 const make=()=>({children:[],handlers:{},dataset:{},value:'',textContent:'',disabled:false,hidden:false,classList:{toggle:()=>true,remove(){}},addEventListener(name,cb){this.handlers[name]=cb},setAttribute(){},append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children},querySelectorAll(){return this.children.flatMap(n=>n.querySelectorAll?[n,...n.querySelectorAll()]:[]).filter(n=>n.tag==='button')},querySelector(selector){this.queries??=new Map();if(!this.queries.has(selector))this.queries.set(selector,make());return this.queries.get(selector)},focus(){}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 return {get,document:{getElementById:get,querySelector:get,querySelectorAll:()=>[],createElement:tag=>Object.assign(make(),{tag})}};
}
test('frontend starts a session only when needed and disables stale reservations on server failure',async()=>{
 const {get,document}=dom();const calls=[];let first=true,fail=false;
 const fetch=async(path,options)=>{
  calls.push([path,options.method||'GET']);
  if(fail)return new Response('unavailable',{status:503});
  if(first&&path==='/api/bookings'){first=false;return Response.json({error:'Please initialize'},{status:401});}
  if(path==='/api/session')return Response.json({ready:true},{status:201});
  return Response.json({bookings:[],limit:6});
 };
 const ctx=vm.createContext({document,fetch,Response,Date,Intl,AbortController,setTimeout,clearTimeout,console});
 vm.runInContext(readFileSync(new URL('../web/app.js',import.meta.url),'utf8'),ctx);
 for(let i=0;i<20&&get('refresh-bookings').disabled;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,[['/api/bookings','GET'],['/api/session','POST'],['/api/bookings','GET']]);
 assert.match(get('reservation-status').textContent,/Aún no tienes/);
 assert.equal(get('refresh-bookings').disabled,false);
 assert.equal(get('submit-booking').disabled,true);
 get('sample').handlers.click();assert.equal(get('submit-booking').disabled,false);
 fail=true;await get('refresh-bookings').handlers.click();
 assert.equal(get('submit-booking').disabled,true);
 assert.equal(get('refresh-bookings').disabled,false);
 assert.match(get('reservation-status').textContent,/No se pudo consultar/);
});
