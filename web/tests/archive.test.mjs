import test from 'node:test';import assert from 'node:assert/strict';import '../../static/recurrence.js';import {validatePlanner,emptyPlanner} from '../store.mjs';
const A=globalThis.PlannetArchive;
test('archive hides owned tasks, preserves borrowed tasks and links, and pauses only running timers',()=>{
 const data={tabs:[{id:'a',timed:true,schedule:{taskIds:['one','borrowed'],runtime:{startedAt:100,delayMs:0,pausedAt:null}}},{id:'b'}],tasks:[{id:'one',tabId:'a'},{id:'borrowed',tabId:'b'}],categories:[]};
 const tasks=structuredClone(data.tasks);A.set(data,'a',true,500);assert.deepEqual(A.tabs(data).map(t=>t.id),['b']);assert.deepEqual(A.tasks(data).map(t=>t.id),['borrowed']);assert.deepEqual(data.tasks,tasks);assert.deepEqual(data.tabs[0].schedule.taskIds,['one','borrowed']);assert.equal(data.tabs[0].schedule.runtime.pausedAt,500);
 A.set(data,'a',true,1000);assert.equal(data.tabs[0].schedule.runtime.pausedAt,500);A.set(data,'a',false,1500);assert.equal(data.tabs[0].schedule.runtime.pausedAt,500);assert.equal(A.tasks(data).length,2);PlannetTimer.toggle(data.tabs[0].schedule,2000);assert.equal(data.tabs[0].schedule.runtime.delayMs,1500);
 A.set(data,'b',true);assert.equal(data.tabs[1].schedule,undefined);
});
test('archive state survives JSON export and validation, including all tabs archived',()=>{
 const data=emptyPlanner();for(const tab of data.tabs)A.set(data,tab.id,true);
 const restored=validatePlanner(JSON.parse(JSON.stringify(data)));assert.equal(A.tabs(restored).length,0);assert.equal(restored.tabs.length,4);A.set(restored,restored.tabs[0].id,false);assert.equal(A.tabs(restored).length,1);
 restored.tabs[0].archived='true';assert.throws(()=>validatePlanner(restored),/Invalid tab/);
});
