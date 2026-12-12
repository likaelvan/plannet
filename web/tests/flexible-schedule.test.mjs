import test from 'node:test';
import assert from 'node:assert/strict';
import '../../static/recurrence.js';
import '../../static/calendar.js';
import {validatePlanner,emptyPlanner} from '../store.mjs';
const C=PlannetCalendar,S=PlannetTimeSlot,zone='Asia/Manila',date='2026-12-12';
const make=fields=>({title:'Test',...S.fromFields({date,zone,start:'',end:'',endDate:'',minutes:null,...fields})});
test('start estimates cross midnight without creating an overdue deadline',()=>{
 const t=make({start:'23:45',minutes:60});
 assert.equal(t.hours,1);
 assert.deepEqual(C.range(t),{start:date,end:'2026-12-13'});
 assert.equal(C.dayEvents([t],'2026-12-13')[0].end,45);
 assert.equal(S.kind(t,new Date('2026-12-13T17:00Z')),'started');
 assert.equal(C.range(make({start:'23:00',minutes:60})).end,date);
});
test('due time alone is a deadline and an estimate does not create a start',()=>{
 const t=make({end:'15:00',minutes:45});
 assert.equal(t.timeSlot.start,'');
 assert.equal(S.kind(t,new Date('2026-12-12T07:00Z')),'overdue');
 assert.equal(C.dayEvents([t],date)[0].start,900);
 const moved=C.change(t,{source:date,day:date,minute:600});
 assert.equal(moved.timeSlot.end,'10:00');assert.equal(moved.hours,.75);
 assert.throws(()=>make({date:'',end:'10:00'}));
});
test('date-only range remains in the date strip, then moves as a unit',()=>{
 const t=make({endDate:'2026-12-14',minutes:30});
 assert.equal(C.dateOnly(t,'2026-12-13'),true);
 assert.deepEqual(C.dayEvents([t],date),[]);
 const next=C.change(t,{source:'2026-12-13',day:'2026-12-14'});
 assert.deepEqual(C.range(next),{start:'2026-12-13',end:'2026-12-15'});
 assert.equal(next.hours,.5);
 assert.throws(()=>make({endDate:'2026-12-11'}));
});
test('calendar preview preserves the original task, timezone, range and minutes until resized',()=>{
 const t=make({start:'23:30',end:'01:10',endDate:'2026-12-13'});
 const original=structuredClone(t);
 const next=C.change(t,{source:date,day:'2026-12-15',minute:600,zone:'UTC'});
 assert.deepEqual(t,original);assert.equal(next.deadline,'2026-12-15');
 assert.equal(next.timeSlot.end,'11:40');assert.equal(next.timeSlot.zone,zone);
 assert.equal(next.hours,t.hours);
 const resized=C.change(next,{source:next.deadline,day:next.deadline,minute:720,resize:true});
 assert.equal(resized.hours,2);assert.equal(resized.timeSlot.start,'10:00');
 assert.throws(()=>C.change(next,{source:next.deadline,day:next.deadline,minute:500,resize:true}));
});
test('drop a dated task into a week slot and resize its estimate to a fixed end',()=>{
 const t=make({minutes:45});
 const scheduled=C.change(t,{source:date,day:date,minute:840,zone});
 assert.equal(scheduled.timeSlot.start,'14:00');assert.equal(scheduled.timeSlot.end,'');
 assert.equal(C.dayEvents([scheduled],date)[0].end,885);
 const fixed=C.change(scheduled,{source:date,day:date,minute:1440,resize:true});
 assert.equal(fixed.deadline,'2026-12-13');assert.equal(fixed.timeSlot.end,'00:00');
 assert.equal(fixed.hours,10);
});
test('cloud planner accepts new schedules and rejects malformed or reversed ones',()=>{
 const p=emptyPlanner();
 p.tasks=[{...make({end:'13:00'}),id:'one',tabId:'tab-0',categoryId:'category-0',notes:'',done:false,progress:'Not started'}];
 validatePlanner(p);
 const slot=p.tasks[0].timeSlot;
 for(const start of ['25:00','14:00',false,null]){slot.start=start;assert.throws(()=>validatePlanner(p));}
});
