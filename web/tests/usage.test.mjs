import test from 'node:test';import assert from 'node:assert/strict';import {plannerUsage} from '../usage.mjs';
test('storage estimate counts Unicode bytes and structural spaces without changing note punctuation',()=>{
 const data={notes:'日本語, colon: and "quotes"',tasks:[]};
 const text=JSON.stringify(data).replace(',"tasks":',', "tasks": ').replace('{"notes":','{"notes": ');
 assert.equal(plannerUsage(data).bytes,new TextEncoder().encode(text).length);
 assert.equal(plannerUsage(data).limit,1000000);
 assert.ok(plannerUsage({notes:'x'.repeat(1000000)}).percent>100);
});
