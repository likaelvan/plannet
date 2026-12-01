import test from 'node:test';import assert from 'node:assert/strict';import '../../static/calendar.js';
const C=globalThis.PlannetCalendar;
test('month grids cover leap days, Monday starts and year boundaries',()=>{
 assert.equal(C.month('2026-12-31',1),'2027-01-01');assert.equal(C.month('2026-01-31',-1),'2025-12-01');
 const days=C.grid('2024-02-20');assert.equal(days.length,42);assert.equal(days[0],'2024-01-29');assert.ok(days.includes('2024-02-29'));assert.equal(days.at(-1),'2024-03-10');
 assert.equal(C.grid('2026-06-20')[0],'2026-06-01');
});
test('dated tasks span days, exclude midnight end dates and omit undated tasks',()=>{
 const overnight={id:'a',title:'Overnight',deadline:'2026-12-02',timeSlot:{startDate:'2026-12-01',start:'23:00',end:'01:00'}};
 assert.ok(C.onDay(overnight,'2026-12-01'));assert.ok(C.onDay(overnight,'2026-12-02'));assert.equal(C.onDay(overnight,'2026-12-03'),false);
 const midnight={...overnight,timeSlot:{...overnight.timeSlot,end:'00:00'}};assert.equal(C.onDay(midnight,'2026-12-02'),false);
 const legacy={id:'b',title:'Date only',deadline:'2026-12-01'};const oldSlot={...overnight,timeSlot:{start:'09:00',end:'10:00'}};
 assert.equal(C.onDay(oldSlot,'2026-12-01'),false);assert.ok(C.onDay(oldSlot,'2026-12-02'));
 const buckets=C.bucket([overnight,legacy,{id:'c',title:'Undated',deadline:''}],C.grid('2026-12-01'));
 assert.deepEqual(buckets.get('2026-12-01').map(t=>t.id),['b','a']);assert.deepEqual(buckets.get('2026-12-02').map(t=>t.id),['a']);
});

test('start-only tasks occupy just the start date',()=>{
 const task={title:'Call',deadline:'2026-12-01',timeSlot:{startDate:'2026-12-01',start:'14:00',end:''}};
 assert.ok(C.onDay(task,'2026-12-01'));assert.equal(C.onDay(task,'2026-12-02'),false);
});
