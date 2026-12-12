/* Date-only arithmetic keeps the month grid independent of the device timezone. */
globalThis.PlannetCalendar=(()=>{
 const date=s=>new Date(s+'T12:00:00Z');
 const key=d=>d.toISOString().slice(0,10);
 function shift(day,days){const d=date(day);d.setUTCDate(d.getUTCDate()+days);return key(d);}
 function month(day,offset=0){const d=date(day.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+offset);return key(d);}
 function grid(day){const first=month(day),start=shift(first,-((date(first).getUTCDay()+6)%7));return Array.from({length:42},(_,i)=>shift(start,i));}
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 const diff=(a,b)=>(date(a)-date(b))/86400000;
 function offset(day,time,delta){
  const total=minutes(time)+delta,dayOffset=Math.floor(total/1440);
  const result=shift(day,dayOffset);
  if(!/^\d{4}-/.test(result))throw Error('Choose a date within the supported range.');
  return {day:result,time:clock(total-dayOffset*1440)};
 }
 function estimate(task){
  const s=task.timeSlot;
  if(!s?.start||s.end||!(task.hours>0)||(s.startDate||task.deadline)!==task.deadline)return null;
  const duration=Math.round(task.hours*60);
  if(!duration||Date.parse(task.deadline)+60000*(duration+minutes(s.start))>=Date.parse('9999-12-31')+86400000)return null;
  return offset(task.deadline,s.start,duration);
 }
 function range(task){
  if(!task.deadline)return null;
  const s=task.timeSlot,start=s?.startDate||task.deadline,estimated=estimate(task);
  let end=estimated?.day||task.deadline;
  if(s?.start&&(estimated?.time||s.end)==='00:00'&&start<end)end=shift(end,-1);
  return {start,end};
 }
 function onDay(task,day){const r=range(task);return !!r&&r.start<=day&&r.end>=day;}
 function compare(a,b){
  const stamp=t=>`${t.timeSlot?.startDate||t.deadline}T${t.timeSlot?.start||t.timeSlot?.end||'00:00'}`;
  return stamp(a).localeCompare(stamp(b))||a.title.localeCompare(b.title);
 }
 function dateOnly(task,day){
  const s=task.timeSlot;
  return onDay(task,day)&&(!s?.start&&(!s?.end||day!==task.deadline)||
   (s?.start&&!s.end&&!estimate(task)&&day!==(s.startDate||task.deadline)));
 }
 // Return a preview, leaving the saved task untouched until confirmation.
 function change(task,{source,day,minute=null,resize=false,zone}){
  const s=task.timeSlot,first=s?.startDate||task.deadline;
  const delta=diff(day,source);
  let date=shift(first,delta),start=s?.start||'',endDate=shift(task.deadline,delta),end=s?.end||'';
  if(resize){
   if(!start||minute==null)throw Error('Choose an end after the start.');
   date=first;
   const finish=offset(day,'00:00',minute);
   endDate=finish.day;end=finish.time;
  }else if(minute!=null){
   const target=offset(day,'00:00',minute);
   if(!start&&end){
    end=target.time;endDate=target.day;date=shift(endDate,diff(first,task.deadline));
   }else{
    // A continuation begins at midnight. Keep the grab point relative to that segment.
    const base=source===first&&start?minutes(start):0;
    const movement=delta*1440+minute-base;
    const moved=offset(first,start||'00:00',movement);
    date=moved.day;start=moved.time;
    if(end){
     const finish=offset(task.deadline,end,movement);
     endDate=finish.day;end=finish.time;
    }else endDate=shift(date,diff(task.deadline,first));
   }
  }
  const schedule=PlannetTimeSlot.fromFields({date,start,endDate,end,zone:s?.zone||zone,minutes:task.hours==null?null:Math.round(task.hours*60)});
  const next={...task,...schedule};
  if(task.repeat&&task.deadline!==next.deadline&&!task.nextOccurrenceId){
   next.repeat={...task.repeat};
   if(task.repeat.unit==='week'&&task.repeat.mode==='fixed')next.repeat.weekday=new Date(next.deadline+'T12:00:00Z').getUTCDay();
   if(['month','year'].includes(task.repeat.unit))next.repeat.anchorDate=next.deadline;
  }
  return next;
 }

 function bucket(tasks,days){const result=new Map(days.map(day=>[day,[]]));for(const task of tasks){const r=range(task);if(!r||r.end<days[0]||r.start>days.at(-1))continue;for(const day of days)if(r.start<=day&&r.end>=day)result.get(day).push(task);}for(const entries of result.values())entries.sort(compare);return result;}
 function week(day){const first=shift(day,-((date(day).getUTCDay()+6)%7));return Array.from({length:7},(_,i)=>shift(first,i));}
 function dayEvents(tasks,day){
  const events=tasks.filter(t=>onDay(t,day)&&!dateOnly(t,day)).map(task=>{
   const slot=task.timeSlot,estimated=estimate(task),deadlineOnly=!slot.start;
   const start=deadlineOnly?minutes(slot.end):(slot.startDate||task.deadline)<day?0:minutes(slot.start);
   const finish=estimated?.time||slot.end;
   const end=deadlineOnly||!finish?null:(estimated?.day||task.deadline)>day?1440:minutes(finish);
   return {task,start,end,deadlineOnly,estimated:!!estimated,canResize:!deadlineOnly&&day===range(task).end,
    displayEnd:Math.min(1440,Math.max(start+30,end??start+30)),lane:0,lanes:1};

  }).sort((a,b)=>a.start-b.start||b.displayEnd-a.displayEnd||a.task.title.localeCompare(b.task.title));
  let group=[],groupEnd=0,laneEnds=[];
  const finish=()=>{for(const event of group)event.lanes=laneEnds.length;group=[];laneEnds=[];};
  for(const event of events){if(group.length&&event.start>=groupEnd)finish();if(!group.length)groupEnd=0;let lane=laneEnds.findIndex(end=>end<=event.start);if(lane===-1)lane=laneEnds.length;laneEnds[lane]=event.displayEnd;event.lane=lane;group.push(event);groupEnd=Math.max(groupEnd,event.displayEnd);}finish();
  return events;
 }

 return {offset,estimate,dateOnly,change,shift,month,grid,week,dayEvents,range,onDay,compare,bucket};
})();

// Pointer events work with both a mouse and a touch screen. A drag only creates a proposal.
globalThis.PlannetCalendarGestures=({root,getTask,getZone,canStart,describe,confirmChange})=>{
 const C=PlannetCalendar;
 let drag=null,frame=null,suppressClick=false;
 const floating=document.createElement('div');
 floating.className='calendar-floating';floating.hidden=true;
 document.body.append(floating);
 function clearTarget(){
  drag?.target?.classList.remove('calendar-drop');
  drag?.target?.style.removeProperty('--drop-y');
 }
 function reset(){
  if(!drag)return;
  cancelAnimationFrame(frame);
  clearTarget();
  drag.node.classList.remove('calendar-moving');
  floating.hidden=true;
  const {node,id,active}=drag;
  drag=null;
  if(node.hasPointerCapture(id))node.releasePointerCapture(id);
  if(active){suppressClick=true;setTimeout(()=>suppressClick=false,0);}
 }
 function preview(){
  const {x,y,task,source,resize,offset}=drag;
  clearTarget();drag.next=null;drag.target=null;
  const hit=document.elementFromPoint(x,y);
  const target=hit?.closest('[data-calendar-day],[data-week-day],[data-drop-date],.week-day');
  const column=target?.matches('.week-day');
  const day=target&&(target.dataset.calendarDay||target.dataset.weekDay||target.dataset.dropDate);
  let message=resize?'Drag to a later finish':'Drop on a date or time';
  if(day&&(!resize||column)){
   let minute=null;
   if(column){
    const box=target.getBoundingClientRect();
    const raw=(y-box.top-offset)*1440/box.height;
    minute=Math.max(0,Math.min(resize?1440:1425,Math.round(raw/15)*15));
    if(!resize&&drag.fromGrid&&Math.abs(raw-drag.original)<7.5)minute=drag.original;
    target.style.setProperty('--drop-y',minute/1440*100+'%');
   }
   drag.target=target;target.classList.add('calendar-drop');
   try{
    const next=C.change(task,{source,day,minute,resize,zone:getZone()});
    message=describe(next);
    if(task.deadline!==next.deadline||task.timeSlot?.start!==next.timeSlot?.start||task.timeSlot?.end!==next.timeSlot?.end||(task.timeSlot?.startDate||task.deadline)!==(next.timeSlot?.startDate||next.deadline)){drag.next=next;drag.day=day;}
   }catch(error){message=error.message;}
  }
  floating.textContent=message;
  floating.hidden=false;
  floating.style.left=Math.max(6,Math.min(innerWidth-floating.offsetWidth-6,x+12))+'px';
  floating.style.top=(y>floating.offsetHeight+30?y-floating.offsetHeight-16:y+20)+'px';
 }
 function autoScroll(){
  if(!drag?.active)return;
  const {x,y}=drag,scroll=root.querySelector('.week-scroll'),rect=scroll?.getBoundingClientRect();
  const nearWeek=rect&&x>=rect.left&&x<rect.right&&y>=rect.top&&y<rect.bottom;
  const area=nearWeek?scroll:document.scrollingElement;
  const top=nearWeek?rect.top:0,bottom=nearWeek?rect.bottom:innerHeight;
  const delta=y<top+30?-7:y>bottom-30?7:0;
  if(delta){const before=area.scrollTop;area.scrollTop+=delta;if(before!==area.scrollTop)preview();}
  frame=requestAnimationFrame(autoScroll);
 }
 root.addEventListener('pointerdown',e=>{
  const node=e.target.closest('[data-calendar-drag]');
  if(!node||drag||!canStart()||e.button!==0||!e.isPrimary)return;
  const task=getTask(node.dataset.calendarDrag);
  if(!task)return;
  const resize=!!e.target.closest('.week-resize'),fromGrid=node.matches('.week-event');
  const original=Number(node.dataset.minute);
  const offset=fromGrid&&!resize?e.clientY-node.getBoundingClientRect().top:0;
  drag={node,id:e.pointerId,task,source:node.dataset.sourceDay,resize,offset,original,fromGrid,
   originX:e.clientX,originY:e.clientY,x:e.clientX,y:e.clientY,active:false};
 });
 window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.node.isConnected)return reset();
  if(!drag.active){
   if(Math.hypot(e.clientX-drag.originX,e.clientY-drag.originY)<6)return;
   drag.active=true;
   drag.node.setPointerCapture(drag.id);
   drag.node.classList.add('calendar-moving');
   frame=requestAnimationFrame(autoScroll);
  }
  drag.x=e.clientX;drag.y=e.clientY;
  preview();
 });
 window.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.active){drag.x=e.clientX;drag.y=e.clientY;preview();}
  const {task,next,day,resize}=drag;
  reset();
  if(next)confirmChange(task,next,day,resize);
 },true);
 window.addEventListener('pointercancel',reset);
 window.addEventListener('blur',reset);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag){e.preventDefault();reset();}});
 root.addEventListener('click',e=>{
  if(suppressClick||e.target.closest('.week-resize,.agenda-move')){
   e.preventDefault();e.stopImmediatePropagation();suppressClick=false;
  }
 },true);
 return {busy:()=>!!drag};
};
