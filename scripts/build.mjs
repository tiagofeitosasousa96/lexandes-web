import {readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read = name=>readFileSync(new URL('../web/'+name,import.meta.url));
const root=new URL('../',import.meta.url);
const html=read('index.html').toString();
const jsonld=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
if(!jsonld) throw Error('Missing JSON-LD');
const hash=createHash('sha256').update(jsonld).digest('base64');
const files={
 '/':{type:'text/html; charset=utf-8',text:html},
 '/app.js':{type:'text/javascript; charset=utf-8',text:read('app.js').toString()},
 '/style.css':{type:'text/css; charset=utf-8',text:read('style.css').toString()},
 '/favicon.svg':{type:'image/svg+xml',text:read('favicon.svg').toString()},
 '/hero.webp':{type:'image/webp',base64:read('hero.webp').toString('base64')},
 '/robots.txt':{type:'text/plain; charset=utf-8',text:read('robots.txt').toString()},
 '/sitemap.xml':{type:'application/xml; charset=utf-8',text:read('sitemap.xml').toString()}
};
rmSync(new URL('dist/',root),{recursive:true,force:true});
mkdirSync(new URL('dist/server/',root),{recursive:true});
mkdirSync(new URL('dist/.openai/',root),{recursive:true});
const code=readFileSync(new URL('worker/index.js',root),'utf8');
writeFileSync(new URL('dist/server/index.js',root), 'const ASSETS='+JSON.stringify(files)+';\nconst JSONLD_HASH='+JSON.stringify(hash)+';\n'+code);
copyFileSync(new URL('.openai/hosting.json',root),new URL('dist/.openai/hosting.json',root));
console.log('Worker built with '+Object.keys(files).length+' assets');
