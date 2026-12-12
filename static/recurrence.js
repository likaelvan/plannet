/* Shared by the desktop and web builds. Calendar math uses UTC date-only values. */
globalThis.PlannetRepeat=(()=>{
 const dayMs=86400000;
 function date(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Choose a valid first due date.');const d=new Date(value+'T00:00:00Z');if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==value)throw Error('Choose a valid first due date.');return d;}
 const iso=d=>d.toISOString().slice(0,10);
 function validate(rule){if(!rule||!['day','week','month','year'].includes(rule.unit)||!['fixed','after'].includes(rule.mode)||!Number.isInteger(rule.interval)||rule.interval<1||rule.interval>365||typeof rule.paused!=='boolean'||!Number.isInteger(rule.weekday)||rule.weekday<0||rule.weekday>6)throw Error('Invalid repeat settings.');return rule;}
 function align(value,rule){validate(rule);const d=date(value);if(rule.unit==='week'&&rule.mode==='fixed')d.setUTCDate(d.getUTCDate()+(rule.weekday-d.getUTCDay()+7)%7);return iso(d);}
 function nextDate(deadline,rule,completed){validate(rule);if(['month','year'].includes(rule.unit)){
 const base=date(rule.mode==='after'?completed:deadline),anchor=date(rule.mode==='after'?completed:(rule.anchorDate||deadline)),now=date(completed);
 const step=rule.interval*(rule.unit==='year'?12:1);let count=1,next;
 do{next=new Date(base);next.setUTCDate(1);next.setUTCMonth(base.getUTCMonth()+step*count++);const last=new Date(Date.UTC(next.getUTCFullYear(),next.getUTCMonth()+1,0)).getUTCDate();next.setUTCDate(Math.min(anchor.getUTCDate(),last));}while(rule.mode==='fixed'&&next<=now);
 return iso(next);
 }const step=rule.interval*(rule.unit==='week'?7:1);const base=date(rule.mode==='after'?completed:deadline),now=date(completed);let next=base.valueOf()+step*dayMs;if(rule.mode==='fixed'&&next<=now.valueOf())next+= (Math.floor((now.valueOf()-next)/(step*dayMs))+1)*step*dayMs;return iso(new Date(next));}
 function finish(data,id,done,completed,newId,skip=false){
  const task=data.tasks.find(t=>t.id===id);if(!task)throw Error('Task no longer exists.');const wasDone=task.done;task.done=done;
  if(!done){delete task.completedOn;delete task.skipped;return null;}
  task.completedOn=completed;if(skip)task.skipped=true;
  if(wasDone||!task.repeat||task.repeat.paused||task.nextOccurrenceId)return null;
  if(['month','year'].includes(task.repeat.unit)&&!task.repeat.anchorDate)task.repeat.anchorDate=task.deadline;
  const next={...structuredClone(task),id:newId(),done:false,progress:'Not started',deadline:nextDate(task.deadline,task.repeat,completed),seriesId:task.seriesId||task.id};
  if(next.timeSlot?.startDate){const d=new Date(next.timeSlot.startDate+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+(Date.parse(next.deadline)-Date.parse(task.deadline))/86400000);next.timeSlot.startDate=d.toISOString().slice(0,10);}
  delete next.nextOccurrenceId;delete next.completedOn;delete next.skipped;
  task.seriesId=next.seriesId;task.nextOccurrenceId=next.id;data.tasks.push(next);
  // New occurrences belong to the task's tab, but don't extend a dated timed schedule automatically.
  return next;
 }
 function label(task){const r=task.repeat;if(!r)return '';const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];const text=r.interval===1?{day:'Daily',week:'Weekly',month:'Monthly',year:'Yearly'}[r.unit]:`Every ${r.interval} ${r.unit}s`;return `${task.skipped?'Skipped · ':''}${text}${r.unit==='week'&&r.mode==='fixed'?` · ${days[r.weekday]}`:''}${r.mode==='after'?' after completion':''}${r.paused?' · Paused':''}`;}
 return {validate,align,nextDate,finish,label};
})();

globalThis.PlannetTimer={
 rows(plan,tasks,now=Date.now()){
  const run=plan.runtime;if(!run)return [];
  let cursor=run.startedAt+run.delayMs,unknown=false;
  return plan.taskIds.map(id=>tasks.find(t=>t.id===id)).filter(Boolean).map(task=>{
   const start=cursor;if(task.hours==null)unknown=true;else cursor+=Math.round(task.hours*3600000);
   return {task,start,end:cursor,unknown,overdue:!task.done&&!unknown&&(run.pausedAt??now)>cursor};
  });
 },
 toggle(plan,now=Date.now()){
  if(!plan.runtime){plan.runtime={startedAt:now,delayMs:0,pausedAt:null};return;}
  const run=plan.runtime;if(run.pausedAt==null)run.pausedAt=now;
  else {run.delayMs+=Math.max(0,now-run.pausedAt);run.pausedAt=null;}
 }
};

// Dates use calendar arithmetic in the task's saved zone, independent of the device.
globalThis.PlannetTimeSlot={
 validate(slot,date){
  const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const first=slot?.startDate??date;
  if(!slot||!validDate(date)||!validDate(first)||first>date)throw Error('Choose an end date on or after the first date.');
  if((slot.start!==''&&!validTime(slot.start))||(slot.end!=null&&slot.end!==''&&!validTime(slot.end))||
     (!slot.start&&!slot.end&&first===date)||typeof slot.zone!=='string'||!slot.zone||slot.zone.length>100)throw Error('Check the schedule dates and times.');
  if(slot.start&&slot.end&&first===date&&slot.end<=slot.start)throw Error('End must be later than start. Choose a later end date for an overnight task.');
  new Intl.DateTimeFormat('en',{timeZone:slot.zone});
  return slot;
 },
 minutes(slot,date){
  if(!slot.start||!slot.end)return null;
  const m=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
  return (slot.startDate&&date?(Date.parse(date)-Date.parse(slot.startDate))/60000:0)+m(slot.end)-m(slot.start);
 },
 fromFields({date,start,endDate,end,minutes,zone}){
  const deadline=endDate||date;
  if((start||end)&&!deadline)throw Error('Choose a date for this time.');
  if(minutes!=null&&(!Number.isInteger(minutes)||minutes<0||minutes>6000000))throw Error('Enter a duration of up to 100,000 hours.');
  const startDate=date||deadline;
  const timeSlot=start||end||startDate!==deadline?this.validate({startDate,start,end,zone},deadline):null;
  const total=(timeSlot&&this.minutes(timeSlot,deadline))??minutes;
  if(total>6000000)throw Error('Choose a shorter time range.');
  return {deadline,timeSlot,hours:total==null?null:total/60};
 },
 kind(task,now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:task.timeSlot.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);const v=k=>parts.find(p=>p.type===k).value;
  const date=`${v('year')}-${v('month')}-${v('day')}`,time=`${v('hour')}:${v('minute')}`;
  const slot=task.timeSlot,first=slot.startDate||task.deadline;
  if(!slot.end&&first===task.deadline)return task.deadline===date?'today':task.deadline<date?'started':'upcoming';
  return task.deadline<date||(task.deadline===date&&slot.end&&time>=slot.end)?'overdue':date>=first?'today':'upcoming';
 },

 display(slot,endDate,referenceDate=new Date().toISOString().slice(0,10)){
  const startDate=slot.startDate||endDate;
  const includeYear=startDate.slice(0,4)!==referenceDate.slice(0,4)||endDate.slice(0,4)!==referenceDate.slice(0,4);
  const date=d=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',...(includeYear?{year:'numeric'}:{})}).format(new Date(d+'T12:00:00Z'));
  const time=s=>{const h=Number(s.slice(0,2));return `${h%12||12}:${s.slice(3)} ${h<12?'AM':'PM'}`;};
  const zone=slot.zone.split('/').pop().replaceAll('_',' ');
  if(startDate!==endDate)return {lines:[date(startDate)+(slot.start?' · '+time(slot.start):''),'→ '+date(endDate)+(slot.end?' · '+time(slot.end):'')],zone};
  if(!slot.start)return {lines:[date(endDate),'Due by '+time(slot.end)],zone};
  if(!slot.end)return {lines:[date(startDate),`${time(slot.start)} · No end time`],zone};
  return {lines:[date(startDate),`${time(slot.start)} – ${time(slot.end)}`],zone};
 },
 label(slot,endDate){const display=this.display(slot,endDate||slot.startDate);return [...display.lines,display.zone].join(' · ');}
};

// Archiving preserves tasks and schedule links; restoring never restarts a timer.
globalThis.PlannetArchive={
 tabs(data){return data.tabs.filter(t=>t.archived!==true);},
 tasks(data){const archived=new Set(data.tabs.filter(t=>t.archived===true).map(t=>t.id));return data.tasks.filter(t=>!archived.has(t.tabId));},
 set(data,id,archived,now=Date.now()){
  const tab=data.tabs.find(t=>t.id===id);if(!tab)throw Error('Tab no longer exists.');
  tab.archived=archived;
  if(archived&&tab.schedule?.runtime&&tab.schedule.runtime.pausedAt==null)tab.schedule.runtime.pausedAt=now;
 }
};

globalThis.PlannetPin={
 compare(a,b){return Number(b.pinned===true)-Number(a.pinned===true);},
 sorted(items){return [...items].sort(this.compare);}
};

globalThis.PlannetTaskEdit={
 save(data,task,contextTabId=null){
  const previous=data.tasks.find(t=>t.id===task.id);
  if(!previous){data.tasks.push(task);const tab=data.tabs.find(t=>t.id===task.tabId);if(tab?.timed&&tab.schedule&&!tab.schedule.taskIds.includes(task.id))tab.schedule.taskIds.push(task.id);return;}
  const moved=new Set([task.id]);let size;
  do{size=moved.size;for(const t of data.tasks)if(moved.has(t.parentId))moved.add(t.id);}while(size!==moved.size);
  data.tasks=data.tasks.map(t=>t.id===task.id?task:moved.has(t.id)?{...t,tabId:task.tabId,categoryId:task.categoryId}:t);
  if(previous.tabId===task.tabId)return;
  // A tab move also removes the task tree from its old timeline and the timeline being edited.
  // Other schedules that explicitly include the task remain intact.
  for(const tab of data.tabs)if(tab.id!==task.tabId&&(tab.id===previous.tabId||tab.id===contextTabId)&&tab.schedule)tab.schedule.taskIds=tab.schedule.taskIds.filter(id=>!moved.has(id));
  const destination=data.tabs.find(t=>t.id===task.tabId);
  if(destination?.timed&&destination.schedule)for(const id of moved)if(!destination.schedule.taskIds.includes(id))destination.schedule.taskIds.push(id);
 }
};
