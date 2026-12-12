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

test('multi-day ranges retain both dates and shift together when repeated',()=>{
 const slot={startDate:'2026-12-01',start:'23:00',end:'01:00',zone:'Asia/Manila'};
 S.validate(slot,'2026-12-02');assert.equal(S.minutes(slot,'2026-12-02'),120);
 assert.equal(S.kind({deadline:'2026-12-02',timeSlot:slot},new Date('2026-12-01T15:30:00Z')),'today');
 assert.throws(()=>S.validate({...slot,startDate:'2026-12-03'},'2026-12-02'));
 const data={tasks:[{id:'a',deadline:'2026-12-02',timeSlot:slot,done:false,repeat:{unit:'day',mode:'fixed',interval:1,paused:false,weekday:1}}]};
 const next=PlannetRepeat.finish(data,'a',true,'2026-12-02',()=> 'b');assert.equal(next.deadline,'2026-12-03');assert.equal(next.timeSlot.startDate,'2026-12-02');
});

test('start-only tasks have no duration or automatic overdue state and repeat normally',()=>{
 const slot={startDate:'2026-12-01',start:'14:00',end:'',zone:'Asia/Manila'},task={id:'a',deadline:'2026-12-01',timeSlot:slot,done:false,repeat:{unit:'day',mode:'fixed',interval:1,paused:false,weekday:1}};
 S.validate(slot,task.deadline);assert.equal(S.minutes(slot,task.deadline),null);
 assert.equal(S.kind(task,new Date('2026-12-01T08:00:00Z')),'today');assert.equal(S.kind(task,new Date('2026-12-02T08:00:00Z')),'started');assert.match(S.label(slot,task.deadline),/No end time/);
 assert.throws(()=>S.validate({...slot,start:''},task.deadline));
 assert.throws(()=>S.validate(slot,'2026-11-30'));
 const datedEnd={...task,deadline:'2026-12-02'};
 S.validate(slot,datedEnd.deadline);
 assert.equal(S.kind(datedEnd,new Date('2026-12-02T15:59Z')),'today');
 assert.equal(S.kind(datedEnd,new Date('2026-12-02T16:00Z')),'overdue');
 const next=PlannetRepeat.finish({tasks:[task]},'a',true,'2026-12-01',()=> 'b');assert.equal(next.deadline,'2026-12-02');assert.equal(next.timeSlot.startDate,'2026-12-02');assert.equal(next.timeSlot.end,'');
});
