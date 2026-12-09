/* Date-only arithmetic keeps the month grid independent of the device timezone. */
globalThis.PlannetCalendar=(()=>{
 const date=s=>new Date(s+'T12:00:00Z');
 const key=d=>d.toISOString().slice(0,10);
 function shift(day,days){const d=date(day);d.setUTCDate(d.getUTCDate()+days);return key(d);}
 function month(day,offset=0){const d=date(day.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+offset);return key(d);}
 function grid(day){const first=month(day),start=shift(first,-((date(first).getUTCDay()+6)%7));return Array.from({length:42},(_,i)=>shift(start,i));}
 function range(task){
  if(!task.deadline)return null;
  const start=task.timeSlot?.startDate||task.deadline;
  // A range ending at midnight occupies the preceding day, not the following day.
  const end=task.timeSlot?.end==='00:00'&&start<task.deadline?shift(task.deadline,-1):task.deadline;
  return {start,end};
 }
 function onDay(task,day){const r=range(task);return !!r&&r.start<=day&&r.end>=day;}
 function compare(a,b){const stamp=t=>`${t.timeSlot?.startDate||t.deadline}T${t.timeSlot?.start||'00:00'}`;return stamp(a).localeCompare(stamp(b))||a.title.localeCompare(b.title);}
 function bucket(tasks,days){const result=new Map(days.map(day=>[day,[]]));for(const task of tasks){const r=range(task);if(!r||r.end<days[0]||r.start>days.at(-1))continue;for(const day of days)if(r.start<=day&&r.end>=day)result.get(day).push(task);}for(const entries of result.values())entries.sort(compare);return result;}
 function week(day){const first=shift(day,-((date(day).getUTCDay()+6)%7));return Array.from({length:7},(_,i)=>shift(first,i));}
 function dayEvents(tasks,day){
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const events=tasks.filter(t=>t.timeSlot&&onDay(t,day)).map(task=>{
   const slot=task.timeSlot,start=(slot.startDate||task.deadline)<day?0:minutes(slot.start);
   const end=slot.end?(task.deadline>day?1440:minutes(slot.end)):null;
   return {task,start,end,displayEnd:Math.min(1440,Math.max(start+30,end??start+30)),lane:0,lanes:1};
  }).sort((a,b)=>a.start-b.start||b.displayEnd-a.displayEnd||a.task.title.localeCompare(b.task.title));
  let group=[],groupEnd=0,laneEnds=[];
  const finish=()=>{for(const event of group)event.lanes=laneEnds.length;group=[];laneEnds=[];};
  for(const event of events){if(group.length&&event.start>=groupEnd)finish();if(!group.length)groupEnd=0;let lane=laneEnds.findIndex(end=>end<=event.start);if(lane===-1)lane=laneEnds.length;laneEnds[lane]=event.displayEnd;event.lane=lane;group.push(event);groupEnd=Math.max(groupEnd,event.displayEnd);}finish();
  return events;
 }

 return {shift,month,grid,week,dayEvents,range,onDay,compare,bucket};
})();
