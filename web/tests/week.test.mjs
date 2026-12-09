import test from 'node:test';import assert from 'node:assert/strict';import '../../static/calendar.js';
const C=globalThis.PlannetCalendar;
const task=(id,start,end,extra={})=>({id,title:id,deadline:'2026-12-09',timeSlot:{startDate:'2026-12-09',start,end,zone:'Asia/Manila'},...extra});
test('week spans Monday through Sunday across years and leap days',()=>{
 assert.deepEqual(C.week('2027-01-01'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);assert.equal(C.week('2024-02-29')[0],'2024-02-26');
});
test('overlapping events share lanes, adjacent events reuse space, pins do not change time order',()=>{
 const tasks=[task('late','15:00','16:00',{pinned:true}),task('a','09:00','11:00'),task('b','09:30','10:00'),task('c','10:00','10:30'),task('d','11:00','12:00')];const before=structuredClone(tasks),events=C.dayEvents(tasks,'2026-12-09');
 assert.deepEqual(events.map(e=>e.task.id),['a','b','c','d','late']);assert.deepEqual(events.map(e=>[e.lane,e.lanes]),[[0,2],[1,2],[1,2],[0,1],[0,1]]);assert.deepEqual(tasks,before);
});
test('overnight events split by day and start-only markers do not invent saved durations',()=>{
 const overnight=task('night','23:00','01:00',{deadline:'2026-12-10'});assert.equal(C.dayEvents([overnight],'2026-12-09')[0].end,1440);assert.equal(C.dayEvents([overnight],'2026-12-10')[0].start,0);assert.equal(C.dayEvents([overnight],'2026-12-10')[0].end,60);
 const midnight=task('midnight','23:00','00:00',{deadline:'2026-12-10'});assert.equal(C.dayEvents([midnight],'2026-12-10').length,0);
 const open=task('open','23:55','');const e=C.dayEvents([open,{id:'date',deadline:'2026-12-09'}],'2026-12-09');assert.equal(e.length,1);assert.equal(e[0].end,null);assert.equal(e[0].displayEnd,1440);assert.equal(open.timeSlot.end,'');
});
