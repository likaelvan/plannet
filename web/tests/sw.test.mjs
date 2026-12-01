import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
test('callback navigation serves canonical shell without redirected response metadata',async()=>{
 const source=(await fs.readFile(new URL('../sw.js',import.meta.url),'utf8')).replace('__CACHE_VERSION__','test').replace('__ASSETS__',JSON.stringify(['/']));
 const handlers={};const cached=new Response('planner shell',{headers:{'Content-Type':'text/html'}});Object.defineProperty(cached,'redirected',{value:true});
 const sandbox={URL,Response,self:{location:{origin:'https://plannet.test'},addEventListener:(name,fn)=>handlers[name]=fn},caches:{open:async name=>{assert.equal(name,'plannet-shell-test');return {match:async path=>{assert.equal(path,'/');return cached;}};}},fetch:()=>assert.fail('Cached navigation must work offline')};
 vm.runInNewContext(source,sandbox);let response;
 handlers.fetch({request:{url:'https://plannet.test/?code=synthetic',method:'GET',mode:'navigate'},respondWith:p=>response=p});
 const result=await response;assert.equal(result.redirected,false);assert.equal(await result.text(),'planner shell');assert.equal(result.headers.get('Content-Type'),'text/html');
});
