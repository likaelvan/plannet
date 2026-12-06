import test from 'node:test';import assert from 'node:assert/strict';import '../../static/recurrence.js';import {emptyPlanner,validatePlanner} from '../store.mjs';
test('pins sort first without mutating stored order and survive archive/restore',()=>{
 const items=[{id:'a'},{id:'b',pinned:true},{id:'c',pinned:true},{id:'d',pinned:false}];assert.deepEqual(PlannetPin.sorted(items).map(t=>t.id),['b','c','a','d']);assert.deepEqual(items.map(t=>t.id),['a','b','c','d']);items[1].pinned=false;assert.deepEqual(PlannetPin.sorted(items).map(t=>t.id),['c','a','b','d']);
 const data={tabs:items,tasks:[]};PlannetArchive.set(data,'c',true);assert.equal(PlannetPin.sorted(PlannetArchive.tabs(data)).some(t=>t.id==='c'),false);PlannetArchive.set(data,'c',false);assert.equal(PlannetPin.sorted(PlannetArchive.tabs(data))[0].id,'c');
});
test('pins survive validation and repeat completion without changing schedule order',()=>{
 const data=emptyPlanner();data.tabs[0].pinned=true;const t={id:'a',title:'Repeat',tabId:data.tabs[0].id,categoryId:data.categories[0].id,parentId:null,done:false,notes:'',progress:'Not started',hours:1,deadline:'2026-12-06',pinned:true,repeat:{unit:'day',mode:'fixed',interval:1,weekday:0,paused:false}};data.tasks.push(t);data.tabs[0].schedule={date:'2026-12-06',start:'09:00',taskIds:['a']};
 const copy=validatePlanner(JSON.parse(JSON.stringify(data)));assert.equal(copy.tasks[0].pinned,true);const next=PlannetRepeat.finish(copy,'a',true,'2026-12-06',()=> 'b');assert.equal(next.pinned,true);assert.deepEqual(copy.tabs[0].schedule.taskIds,['a']);copy.tasks[0].pinned='yes';assert.throws(()=>validatePlanner(copy),/Invalid task pin/);copy.tasks[0].pinned=false;copy.tabs[0].pinned=1;assert.throws(()=>validatePlanner(copy),/Invalid tab/);
});
