import test from 'node:test';import assert from 'node:assert/strict';import '../../static/recurrence.js';
const S=globalThis.PlannetTimeSlot;
test('fixed times validate, calculate duration, and become overdue in their saved zone',()=>{
 const slot={start:'14:00',end:'15:00',zone:'Asia/Manila'},task={deadline:'2026-12-01',timeSlot:slot};
 assert.equal(S.minutes(S.validate(slot,task.deadline)),60);
 assert.equal(S.kind(task,new Date('2026-12-01T06:30:00Z')),'today');
 assert.equal(S.kind(task,new Date('2026-12-01T07:00:00Z')),'overdue');
 assert.equal(S.kind(task,new Date('2026-11-30T15:59:00Z')),'upcoming');
 assert.throws(()=>S.validate({...slot,end:'13:00'},task.deadline));assert.throws(()=>S.validate(slot,''));
 assert.throws(()=>S.validate({...slot,start:'25:00'},task.deadline));
 const data={tasks:[{...task,id:'a',repeat:{unit:'day',interval:1,weekday:1,mode:'fixed',paused:false},done:false}]};
 const next=PlannetRepeat.finish(data,'a',true,'2026-12-01',()=> 'b');assert.deepEqual(next.timeSlot,slot);assert.equal(next.deadline,'2026-12-02');
});
