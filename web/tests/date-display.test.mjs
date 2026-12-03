import test from 'node:test';import assert from 'node:assert/strict';import '../../static/recurrence.js';
const S=globalThis.PlannetTimeSlot;
test('date display keeps each endpoint intact and avoids duplicate dates',()=>{
 const slot={startDate:'2026-12-03',start:'16:01',end:'16:01',zone:'Asia/Manila'};
 assert.deepEqual(S.display(slot,'2026-12-06','2026-12-03'),{lines:['Dec 3 · 4:01 PM','→ Dec 6 · 4:01 PM'],zone:'Manila'});
 assert.deepEqual(S.display({...slot,end:'18:01'},'2026-12-03','2026-12-03').lines,['Dec 3','4:01 PM – 6:01 PM']);
 assert.deepEqual(S.display({...slot,end:''},'2026-12-03','2026-12-03').lines,['Dec 3','4:01 PM · No end time']);
 const legacy={start:'00:00',end:'12:00',zone:'America/New_York'};
 assert.deepEqual(S.display(legacy,'2026-12-03','2026-12-03'),{lines:['Dec 3','12:00 AM – 12:00 PM'],zone:'New York'});
 assert.deepEqual(S.display({...slot,startDate:'2026-12-31'},'2027-01-01','2026-12-03').lines,['Dec 31, 2026 · 4:01 PM','→ Jan 1, 2027 · 4:01 PM']);
});
