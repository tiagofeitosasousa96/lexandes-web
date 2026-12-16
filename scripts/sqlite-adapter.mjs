import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
// The adapter uses real SQLite and the same migration/queries as D1.
// It's for local QA only, not deployed to the Worker.
export function openDb(file=':memory:'){
 const sqlite=new DatabaseSync(file);
 sqlite.exec('PRAGMA journal_mode=WAL;');
 const exists=sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bookings'").get();
 if(!exists) sqlite.exec(readFileSync(new URL('../drizzle/0000_booking.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('../drizzle/0001_demo_sessions.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('../drizzle/0002_rate_limits.sql',import.meta.url),'utf8'));
 return {close:()=>sqlite.close(),prepare(sql){
  const statement=sqlite.prepare(sql);
  function bind(...args){return {all:async()=>({results:statement.all(...args)}),run:async()=>({meta:{changes:Number(statement.run(...args).changes)}})};}
  return {bind};
 }};
}
