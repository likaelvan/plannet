const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data, revision, saving=false, view='overview', editingTask=null, editingTab=null, editingCategory=null;
let collapsed=new Set();try{collapsed=new Set(JSON.parse(localStorage.getItem('plan-net-folds')||'[]'));}catch{}
const uid=()=>crypto.randomUUID();
let selectedZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
try{const savedZone=localStorage.getItem('plannet-timezone');if(savedZone){new Intl.DateTimeFormat('en',{timeZone:savedZone}).format();selectedZone=savedZone;}}catch{}
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:selectedZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=t=>parts.find(p=>p.type===t).value;return `${part('year')}-${part('month')}-${part('day')}`;};
let displayName='',greetingLanguage='auto';
try{displayName=localStorage.getItem('plannet-name')||'';greetingLanguage=localStorage.getItem('plannet-language')||'auto';}catch{}
function languageForZone(zone){
 if(zone==='Asia/Manila')return 'fil';
 if(zone==='Asia/Tokyo')return 'ja';
 if(['Asia/Shanghai','Asia/Chongqing','Asia/Chungking','Asia/Harbin','Asia/Hong_Kong','Asia/Macau','Asia/Macao','Asia/Taipei','Asia/Urumqi'].includes(zone))return 'zh';
 if(/^(Europe\/Madrid|Africa\/Ceuta|Atlantic\/Canary|America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Hermosillo|Mazatlan|Bahia_Banderas|Tijuana|Bogota|Lima|Santiago|Punta_Arenas|Caracas|Argentina\/.*|Buenos_Aires|Cordoba|Mendoza|Jujuy|Catamarca|La_Paz|Asuncion|Montevideo|Guayaquil|Guatemala|El_Salvador|Managua|Tegucigalpa|Costa_Rica|Panama|Havana|Santo_Domingo|Puerto_Rico)|Pacific\/(Galapagos|Easter))$/.test(zone))return 'es';
 return 'en';
}
function greetingFor(language,hour,name){
 const period=hour>=5&&hour<12?0:hour>=12&&hour<18?1:2;
 const greetings={en:['Good morning','Good afternoon','Good evening'],fil:['Magandang umaga','Magandang hapon','Magandang gabi'],ja:['おはようございます','こんにちは','こんばんは'],zh:['早上好','下午好','晚上好'],es:['Buenos días','Buenas tardes','Buenas noches']};
 const greeting=(greetings[language]||greetings.en)[period];
 return name?language==='ja'?`${name}さん、${greeting}`:language==='zh'?`${greeting}，${name}`:`${greeting}, ${name}`:greeting;
}
function updateClock(){
 const now=new Date();const language=greetingLanguage==='auto'?languageForZone(selectedZone):greetingLanguage;
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:selectedZone,hour:'numeric',hourCycle:'h23'}).format(now));
 $('#greeting').textContent=greetingFor(language,hour,displayName);$('#greeting').lang=language;
 $('#today-label').textContent=now.toLocaleDateString(undefined,{timeZone:selectedZone,weekday:'long',month:'long',day:'numeric'}).toUpperCase();
 const city=selectedZone.split('/').pop().replaceAll('_',' ');
 const timeParts=new Intl.DateTimeFormat('en-US',{timeZone:selectedZone,hour:'numeric',minute:'2-digit',hour12:true}).formatToParts(now);
 const time=timeParts.filter(p=>p.type!=='dayPeriod').map(p=>p.value).join('').trim();const period=timeParts.find(p=>p.type==='dayPeriod')?.value||'';
 $('#clock-button').innerHTML=`<span class="clock-face">${esc(time)}<small>${esc(period)}</small></span><span class="clock-place">${esc(city)}</span>`;
 $('#clock-button').setAttribute('aria-label',`${time} ${period}, ${city}`);$('#timezone').textContent=selectedZone;
}

function timedOverdue(task){return data&&activeTabs().some(tab=>tab.timed&&tab.schedule?.runtime&&PlannetTimer.rows(tab.schedule,activeTasks()).some(r=>r.task.id===task.id&&r.overdue));}
const alertFor=t=>t.done?'complete':timedOverdue(t)?'overdue':t.timeSlot?PlannetTimeSlot.kind(t):!t.deadline?'undated':t.deadline===today()?'today':t.deadline<today()?'overdue':'upcoming';
const status=t=>t.done?'Complete':(timedOverdue(t)||(t.timeSlot&&PlannetTimeSlot.kind(t)==='overdue'))?'Overdue':t.progress;
const activeTabs=()=>PlannetPin.sorted(PlannetArchive.tabs(data));
const activeTasks=()=>PlannetArchive.tasks(data);
const byId=id=>data.tasks.find(t=>t.id===id);
function descendants(id, source=data){const found=new Set([id]);let size;do{size=found.size;source.tasks.forEach(t=>{if(found.has(t.parentId))found.add(t.id);});}while(size!==found.size);return found;}
function notify(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('#toast').hidden=true,5000);}
function updateSaveVisibility(){const el=$('#save-state');el.hidden=['● All changes saved','Synced to your account'].includes(el.textContent);}
new MutationObserver(updateSaveVisibility).observe($('#save-state'),{childList:true,characterData:true,subtree:true});
async function load(){const r=await fetch('/api/state');if(!r.ok)throw Error('Could not open your planner.');const payload=await r.json();data=payload.data;revision=payload.revision;$('#save-state').textContent='● All changes saved';render();}
async function commit(change){
 if(saving){notify('Finishing the previous save. Please try again in a moment.');return false;}
 saving=true;$('#save-state').textContent='Saving…';const next=structuredClone(data);
 try{change(next);for(const plan of [...(next.dayPlans||[]),...next.tabs.map(t=>t.schedule).filter(Boolean)])plan.taskIds=plan.taskIds.filter(id=>next.tasks.some(t=>t.id===id));const r=await fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,data:next})});const result=await r.json();if(!r.ok){if(r.status===409)await load();throw Error(result.error||'Could not save.');}data=result.data;revision=result.revision;$('#save-state').textContent='● All changes saved';render();return true;}
 catch(e){$('#save-state').textContent='Save failed — try again';notify(e.message);return false;}
 finally{saving=false;}
}
function order(a,b){const rank={today:0,overdue:1,upcoming:2,started:2,undated:3,complete:4};return PlannetPin.compare(a,b)||rank[alertFor(a)]-rank[alertFor(b)]||(a.deadline||'9999').localeCompare(b.deadline||'9999')||data.tasks.indexOf(a)-data.tasks.indexOf(b);}
function matches(t){const q=$('#search').value.trim().toLowerCase();const s=$('#status-filter').value;return (!q||`${t.title} ${t.notes}`.toLowerCase().includes(q))&&(s==='all'||status(t)===s)&&($('#show-done').checked||s==='Complete'||view==='complete'||!t.done);}
function dateLabel(t){if(!t.deadline)return '';const d=new Date(t.deadline+'T12:00:00');const kind=alertFor(t);return kind==='today'?(t.timeSlot?'Today':'Due today'):`${kind==='overdue'?'Overdue · ':''}${d.toLocaleDateString(undefined,{month:'short',day:'numeric',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})})}`;}
function taskDateCell(t){
 if(!t.deadline)return '<span class="cell-empty">—</span>';
 if(!t.timeSlot)return `<span class="badge ${alertFor(t)}">${esc(dateLabel(t))}</span>`;
 const display=PlannetTimeSlot.display(t.timeSlot,t.deadline,today());
 return `<span class="schedule-display ${alertFor(t)}" title="${esc(PlannetTimeSlot.label(t.timeSlot,t.deadline))}">${display.lines.map(line=>`<span>${esc(line)}</span>`).join('')}${t.timeSlot.zone!==selectedZone?`<small>${esc(display.zone)}</small>`:''}</span>`;
}
async function deleteTask(id){
 const task=byId(id);if(!task)return;
 const ids=descendants(id);
 if(await confirmDelete('Delete this task?',`“${task.title}”${ids.size>1?` and its ${ids.size-1} subtask(s)`:''} will be deleted from Overview, Calendar, and every schedule. This cannot be undone.`)){
  if(await commit(d=>d.tasks=d.tasks.filter(t=>!ids.has(t.id))))notify('Task deleted from your planner.');
 }
}
function taskPinButton(task){return `<button type="button" class="pin-button" data-pin-task="${esc(task.id)}" title="${task.pinned?'Unpin task':'Pin task'}" aria-label="${task.pinned?'Unpin':'Pin'} ${esc(task.title)}" aria-pressed="${task.pinned===true}"><svg class="small-icon pin-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3h8l-1 7 4 4v2H5v-2l4-4-1-7ZM12 16v6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pin-task]');if(!b)return;const id=b.dataset.pinTask;await commit(d=>{const task=d.tasks.find(t=>t.id===id);if(task)task.pinned=!task.pinned;});});
$('#pin-tab').onclick=async()=>{const id=view;await commit(d=>{const tab=d.tabs.find(t=>t.id===id);if(tab)tab.pinned=!tab.pinned;});};
function taskProgressControl(t){
 const value=t.done?'Complete':t.progress;
 return `<select class="inline-progress ${t.done?'status-complete':t.progress==='In progress'?'status-active':t.progress==='Waiting'?'status-waiting':''}" data-task-progress="${esc(t.id)}" aria-label="Progress for ${esc(t.title)}" >${['Not started','In progress','Waiting','On hold','Complete'].map(p=>`<option ${p===value?'selected':''}>${p}</option>`).join('')}</select>${status(t)==='Overdue'?'<span class="progress-overdue">Overdue</span>':''}`;
}
document.addEventListener('change',async e=>{
 const control=e.target.closest('[data-task-progress]');if(!control)return;
 const id=control.dataset.taskProgress,value=control.value;
 if(!['Not started','In progress','Waiting','On hold','Complete'].includes(value))return;
 if(saving){render();return;}
 control.disabled=true;
 if(value==='Complete')await completeTask(id,true);
 else await commit(d=>{const task=d.tasks.find(t=>t.id===id);if(!task)return;if(task.done)PlannetRepeat.finish(d,id,false,today(),uid);task.progress=value;});
 render();
});
function taskRow(t,depth=0,flat=false,context=false){
 const children=data.tasks.filter(c=>c.parentId===t.id);const expanded=!collapsed.has(t.id);const tab=data.tabs.find(x=>x.id===t.tabId);const category=data.categories.find(x=>x.id===t.categoryId);const parent=byId(t.parentId);
 const visibleChildren=children.filter(c=>matches(c)||[...descendants(c.id)].some(id=>matches(byId(id))));
 const openChildren=children.filter(c=>!c.done).length;
 return `<article class="task ${t.done?'is-done':''} ${context?'context-task':''}" style="--depth:${Math.min(depth,8)}"><div class="task-main"><div class="task-leading">${children.length&&!flat?`<button class="fold" data-action="fold" data-id="${esc(t.id)}" aria-label="${expanded?'Collapse':'Expand'} subtasks" aria-expanded="${expanded}"><span class="triangle ${expanded?'':'right'}" aria-hidden="true"></span></button>`:'<span class="fold-space"></span>'}<input type="checkbox" class="task-check" data-action="done" data-id="${esc(t.id)}" ${t.done?'checked':''} aria-label="Complete ${esc(t.title)}"></div><div class="task-body">${flat?`<div class="breadcrumb"><i style="background:${esc(tab.color)}"></i>${esc(tab.name)} <span>/</span> ${esc(category.name)}${parent?` <span>/</span> ${esc(parent.title)}`:''}</div>`:''}<button class="task-title" data-action="edit" data-id="${esc(t.id)}">${esc(t.title)}</button>${t.repeat?`<span class="repeat-tag">↻ ${esc(PlannetRepeat.label(t))}</span>`:''}${t.notes?`<p class="task-note">${esc(t.notes)}</p>`:''}${children.length?`<span class="child-count">${children.length-openChildren}/${children.length} subtasks</span>`:''}</div><div class="task-status">${taskProgressControl(t)}</div><div class="task-deadline">${taskDateCell(t)}</div><div class="task-hours">${t.hours!==null?durationLabel(Math.round(t.hours*60)):'<span class="cell-empty">—</span>'}</div><div class="task-actions">${taskPinButton(t)}<button data-action="edit" data-id="${esc(t.id)}" title="Edit task" aria-label="Edit ${esc(t.title)}"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z" stroke-linejoin="round"/></svg></button><button class="delete-icon" data-action="delete" data-id="${esc(t.id)}" title="Delete task" aria-label="Delete ${esc(t.title)}">×</button></div></div>${!flat&&expanded?visibleChildren.sort(order).map(c=>taskRow(c,depth+1,false,!matches(c))).join(''):''}</article>`;
}
function render(){
 if(!data)return;
 if(!['overview','calendar','today','overdue','open','complete'].includes(view)&&!activeTabs().some(t=>t.id===view))view='overview';
 updateClock();
 for(const k of ['today','overdue'])$(`#count-${k}`).textContent=activeTasks().filter(t=>alertFor(t)===k).length;
 $('#count-open').textContent=activeTasks().filter(t=>!t.done).length;$('#count-complete').textContent=activeTasks().filter(t=>t.done).length;
 document.querySelectorAll('.stat').forEach(b=>b.classList.toggle('selected',b.dataset.view===view));
 $('#tabs').innerHTML=`<button class="tab ${['overview','today','overdue','open','complete'].includes(view)?'selected':''}" data-tab="overview"><span>◫</span> Overview</button><button class="tab ${view==='calendar'?'selected':''}" data-tab="calendar"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/></svg> Calendar</button><span class="tab-divider"></span>${activeTabs().map(t=>`<button class="tab ${view===t.id?'selected':''}" data-tab="${esc(t.id)}"><i style="background:${esc(t.color)}"></i>${esc(t.name)}${t.pinned===true?'<svg class="small-icon pin-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3h8l-1 7 4 4v2H5v-2l4-4-1-7ZM12 16v6" stroke-linecap="round" stroke-linejoin="round"/></svg>':''}${t.timed?'<span class="timed-clock" title="Timed tab"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2" stroke-linecap="round"/></svg></span>':''}<small>${data.tasks.filter(x=>x.tabId===t.id&&!x.done).length}</small></button>`).join('')}<button class="tab archive-nav" data-tab="archives" title="Archived tabs" aria-label="Archived tabs"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 8v13h16V8M3 3h18v5H3zM9 12h6" stroke-linecap="round" stroke-linejoin="round"/></svg>${data.tabs.some(t=>t.archived===true)?`<small>${data.tabs.filter(t=>t.archived===true).length}</small>`:''}</button><button class="tab add-tab" data-tab="new" title="New tab" aria-label="New tab"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg></button>`;
 const tab=data.tabs.find(t=>t.id===view);$('#manage-tab').hidden=!tab;$('#pin-tab').hidden=!tab;$('#pin-tab').setAttribute('aria-pressed',String(tab?.pinned===true));$('#pin-tab').title=tab?.pinned?'Unpin tab':'Pin tab';$('#pin-tab').setAttribute('aria-label',tab?.pinned?'Unpin tab':'Pin tab');$('#archive-tab').hidden=!tab;$('#remove-tab').hidden=!tab;$('#new-category').hidden=!tab;
 $('.workspace-head').hidden=['overview','calendar'].includes(view);$('.workspace').classList.toggle('no-heading',['overview','calendar'].includes(view));$('#view-caption').hidden=true;const scheduled=!!tab?.timed;
 $('.filters').hidden=scheduled;$('#day-plan').hidden=!scheduled;$('#task-list').hidden=scheduled||view==='calendar';$('#calendar-view').hidden=view!=='calendar';$('#new-category').hidden=!tab||scheduled;
 if(view==='calendar'){renderCalendar();return;}
 if(scheduled){$('#view-title').textContent=tab.name;$('#view-caption').textContent='Timed schedule · plan as far ahead as you need.';renderDayPlan();return;}
 const names={overview:'The bigger picture',today:'A little focus for today',overdue:'Time to catch up',open:'Everything in motion',complete:'Look how far you’ve come'};
 $('#view-title').textContent=tab?tab.name:names[view];$('#view-caption').textContent=tab?'Your tasks, organized into a little more clarity.':'Tasks and subtasks across all your spaces. Today comes first.';
 const candidates=activeTasks().filter(t=>tab?t.tabId===tab.id:view==='today'?alertFor(t)==='today':view==='overdue'?alertFor(t)==='overdue':view==='open'?!t.done:view==='complete'?t.done:true);
 const visible=candidates.filter(matches);$('#result-count').textContent=`${visible.length} item${visible.length===1?'':'s'}`;
 if(tab){const categories=data.categories.filter(c=>c.tabId===tab.id);$('#task-list').innerHTML=categories.length?categories.map(c=>{const roots=data.tasks.filter(t=>t.categoryId===c.id&&!t.parentId).filter(t=>matches(t)||[...descendants(t.id)].some(id=>matches(byId(id))));const open=data.tasks.filter(t=>t.categoryId===c.id&&!t.done).length;const folded=collapsed.has(c.id);return `<section class="category"><div class="category-head"><button class="category-name" data-action="fold" data-id="${esc(c.id)}" aria-expanded="${!folded}"><span class="triangle ${folded?'right':''}" aria-hidden="true"></span>${esc(c.name)}<small>${open} open</small></button><div><button class="text-button" data-action="new-in-category" data-id="${esc(c.id)}">＋ Task</button><button class="icon-button" data-action="edit-category" data-id="${esc(c.id)}" aria-label="Edit category ${esc(c.name)}">•••</button></div></div>${folded?'':roots.length?roots.sort(order).map(t=>taskRow(t,0,false,!matches(t))).join(''):`<button class="category-empty" data-action="new-in-category" data-id="${esc(c.id)}">${data.tasks.some(t=>t.categoryId===c.id)?'No tasks match this view.':'A little room for something new.'} <span>＋ Add a task</span></button>`}</section>`;}).join(''):'<div class="empty"><div class="empty-symbol">＋</div><h3>Give this space a starting point.</h3><p>Add a category above, then your first task.</p></div>';}
 else $('#task-list').innerHTML=visible.length?`<div class="overview-list">${visible.sort(order).map(t=>taskRow(t,0,true)).join('')}</div>`:`<div class="empty"><div class="empty-symbol">✳</div><h3>${view==='today'?'A little breathing room.':'Nothing here just yet.'}</h3><p>${view==='today'?'No unfinished tasks are due today.':'Add a task or adjust your filters to see more.'}</p></div>`;
 $('#task-list').insertAdjacentHTML('afterbegin','<div class="task-column-head" aria-hidden="true"><span></span><span>Task</span><span>Status</span><span>Date / time</span><span>Duration</span><span class="actions-heading">Actions</span></div>');
}
function options(items,selected){return items.map(x=>`<option value="${esc(x.id)}" ${x.id===selected?'selected':''}>${esc(x.name||x.title)}</option>`).join('');}
function taskCategories(selected){$('#task-category').innerHTML=options(data.categories.filter(c=>c.tabId===$('#task-tab').value),selected);taskParents();}
function taskParents(selected){const excluded=editingTask?descendants(editingTask):new Set();$('#task-parent').innerHTML='<option value="">None — standalone task</option>'+options(data.tasks.filter(t=>t.tabId===$('#task-tab').value&&t.categoryId===$('#task-category').value&&!excluded.has(t.id)),selected);}
function openTask(id=null,parentId=null,categoryId=null){
 if(!activeTabs().length){notify('Add a tab first to give your task a home.');openTab();return;}
 const t=id?byId(id):null,parent=parentId?byId(parentId):null;editingTask=id;
 const tabId=t?.tabId||parent?.tabId||data.categories.find(c=>c.id===categoryId)?.tabId||(activeTabs().some(x=>x.id===view)?view:activeTabs()[0].id);
 $('#task-form').reset();$('#task-pinned').checked=t?.pinned===true;$('#task-add-subtask').hidden=!t;$('#task-dialog-title').textContent=t?'Edit task':parent?'New subtask':'New task';$('#task-title').value=t?.title||'';
 $('#task-tab').innerHTML=options(activeTabs(),tabId);taskCategories(t?.categoryId||parent?.categoryId||categoryId);taskParents(t?.parentId||parentId||'');
 loadSchedule(t);
 $('#task-progress').value=t?.progress||'Not started';$('#task-notes').value=t?.notes||'';setupRepeatForm(t);
 $('#task-form-note').textContent=t&&descendants(t.id).size>1?'Moving this task also moves its subtasks to the selected tab and category.':'Subtasks have their own deadlines and completion status.';
 if(!$('#task-category').options.length){notify('Add a category in this tab first.');view=tabId;render();openCategory();return;}
 $('#task-dialog').showModal();$('#task-title').focus();
}
function openTab(id=null){editingTab=id;const t=data.tabs.find(x=>x.id===id);$('#tab-dialog-title').textContent=t?'Edit tab':'New tab';$('#tab-name').value=t?.name||'';$('#tab-color').value=t?.color||'#db754b';$('#tab-timed').checked=!!t?.timed;$('#tab-pinned').checked=t?.pinned===true;$('#delete-tab').hidden=!t;$('#tab-reorder').hidden=!t;$('#move-left').disabled=!t||data.tabs.indexOf(t)===0;$('#move-right').disabled=!t||data.tabs.indexOf(t)===data.tabs.length-1;$('#tab-dialog').showModal();$('#tab-name').focus();}
function openCategory(id=null){editingCategory=id;const c=data.categories.find(x=>x.id===id);$('#category-dialog-title').textContent=c?'Edit category':'New category';$('#category-name').value=c?.name||'';$('#delete-category').hidden=!c;$('#category-dialog').showModal();$('#category-name').focus();}
function confirmDelete(title,text){$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;$('#confirm-dialog').showModal();return new Promise(resolve=>{let handled=false;const finish=v=>{if(handled)return;handled=true;$('#confirm-dialog').close();resolve(v);};$('#confirm-delete').onclick=()=>finish(true);$('#confirm-cancel').onclick=()=>finish(false);$('#confirm-dialog').oncancel=e=>{e.preventDefault();finish(false);};});}

$('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;if(b.dataset.tab==='new')return openTab();if(b.dataset.tab==='archives')return openArchives();view=b.dataset.tab;$('#status-filter').value='all';render();};
document.querySelectorAll('.stat').forEach(b=>b.onclick=()=>{view=b.dataset.view;$('#status-filter').value='all';render();});
$('.brand').onclick=e=>{e.preventDefault();view='overview';render();};
for(const id of ['search','status-filter','show-done'])$('#'+id).addEventListener('input',render);
$('#new-task').onclick=()=>view==='calendar'?addCalendarTask():openTask();$('#new-category').onclick=()=>openCategory();$('#manage-tab').onclick=()=>openTab(view);$('#help').onclick=()=>{$('#zone-dialog').close();$('#help-dialog').showModal();};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#task-tab').onchange=()=>taskCategories();$('#task-category').onchange=()=>taskParents();
$('#task-list').onclick=async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;const {action,id}=b.dataset;
 if(action==='fold'){collapsed.has(id)?collapsed.delete(id):collapsed.add(id);try{localStorage.setItem('plan-net-folds',JSON.stringify([...collapsed]));}catch{}render();}
 if(action==='edit')openTask(id);
 if(action==='subtask')openTask(null,id);
 if(action==='new-in-category')openTask(null,null,id);
 if(action==='edit-category')openCategory(id);
 if(action==='done'){const value=b.checked;const ok=await completeTask(id,value);if(!ok)render();}
 if(action==='delete')await deleteTask(id);
};
$('#task-form').onsubmit=async e=>{
 e.preventDefault();const addSubtask=e.submitter?.id==='task-add-subtask';const title=$('#task-title').value.trim();if(!title)return notify('Give your task a description.');
 const task={...(editingTask?byId(editingTask):{}),id:editingTask||uid(),title,pinned:$('#task-pinned').checked,tabId:$('#task-tab').value,categoryId:$('#task-category').value,parentId:$('#task-parent').value||null,progress:$('#task-progress').value,notes:$('#task-notes').value.trim(),done:editingTask?byId(editingTask).done:false};
 try{
  Object.assign(task,PlannetTimeSlot.fromFields(scheduleValues()));
  task.repeat=readRepeatForm();
  if(task.repeat){
   const prior=task.deadline;
   task.deadline=PlannetRepeat.align(prior,task.repeat);
   if(task.timeSlot?.startDate){
    const delta=(Date.parse(task.deadline)-Date.parse(prior))/86400000;
    task.timeSlot.startDate=PlannetCalendar.shift(task.timeSlot.startDate,delta);
   }
  }
 }catch(error){
  const summary=$('#schedule-summary');
  summary.classList.add('invalid');summary.textContent=error.message;
  summary.scrollIntoView({block:'nearest'});return;
 }
 if(!task.categoryId)return notify('Choose a category first.');
 const sourceView=view;const ok=await commit(d=>PlannetTaskEdit.save(d,task,sourceView));
 if(ok){$('#task-dialog').close();if(task.parentId)collapsed.delete(task.parentId);collapsed.delete(task.categoryId);render();notify(editingTask?'Task updated.':'A new plan, ready when you are.');if(addSubtask)openTask(null,task.id);}
};
$('#tab-form').onsubmit=async e=>{e.preventDefault();const name=$('#tab-name').value.trim();if(!name)return;const id=editingTab||uid(),color=$('#tab-color').value,timed=$('#tab-timed').checked,pinned=$('#tab-pinned').checked;const ok=await commit(d=>{let tab=d.tabs.find(t=>t.id===id);if(tab)Object.assign(tab,{name,color,timed,pinned});else{tab={id,name,color,timed,pinned};d.tabs.push(tab);d.categories.push({id:uid(),tabId:id,name:'General'});}if(timed&&!tab.schedule)tab.schedule={date:today(),start:'09:00',taskIds:d.tasks.filter(t=>t.tabId===id&&!t.done&&!t.parentId).map(t=>t.id)};});if(ok){view=id;render();$('#tab-dialog').close();}};
for(const [sel,delta] of [['move-left',-1],['move-right',1]])$('#'+sel).onclick=async()=>{const ok=await commit(d=>{const i=d.tabs.findIndex(t=>t.id===editingTab),j=i+delta;if(j>=0&&j<d.tabs.length)[d.tabs[i],d.tabs[j]]=[d.tabs[j],d.tabs[i]];});if(ok){const i=data.tabs.findIndex(t=>t.id===editingTab);$('#move-left').disabled=i===0;$('#move-right').disabled=i===data.tabs.length-1;}};
async function deleteTab(id){const t=data.tabs.find(t=>t.id===id),count=data.tasks.filter(t=>t.tabId===id).length;if(await confirmDelete('Delete this tab?',`“${t.name}” and all its categories and ${count} task(s), including subtasks, will be removed.`)){if(await commit(d=>{d.tabs=d.tabs.filter(t=>t.id!==id);d.categories=d.categories.filter(c=>c.tabId!==id);d.tasks=d.tasks.filter(t=>t.tabId!==id);})){view='overview';render();$('#tab-dialog').close();}}}
$('#delete-tab').onclick=()=>deleteTab(editingTab);
$('#remove-tab').onclick=()=>deleteTab(view);
$('#category-form').onsubmit=async e=>{e.preventDefault();const name=$('#category-name').value.trim();if(!name)return;const ok=await commit(d=>{if(editingCategory)d.categories.find(c=>c.id===editingCategory).name=name;else d.categories.push({id:uid(),tabId:view,name});});if(ok)$('#category-dialog').close();};
$('#delete-category').onclick=async()=>{const id=editingCategory,c=data.categories.find(c=>c.id===id),count=data.tasks.filter(t=>t.categoryId===id).length;if(await confirmDelete('Delete this category?',`“${c.name}” and ${count} task(s), including subtasks, will be removed.`)){if(await commit(d=>{d.categories=d.categories.filter(c=>c.id!==id);d.tasks=d.tasks.filter(t=>t.categoryId!==id);}))$('#category-dialog').close();}};
$('#backup').onclick=()=>{if(!data)return;const blob=new Blob([JSON.stringify({app:'Plannet',exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`plannet-backup-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Backup downloaded.');};
const zones=[...new Set(['UTC',selectedZone,...(Intl.supportedValuesOf?Intl.supportedValuesOf('timeZone'):['Asia/Manila','Asia/Tokyo','Europe/London','America/New_York','Australia/Sydney'])])].sort();
$('#zone-options').innerHTML=zones.map(z=>`<option value="${esc(z)}">${esc(z.split('/').pop().replaceAll('_',' '))}</option>`).join('');
function openPreferences(){$('#zone-input').value=selectedZone;$('#user-name').value=displayName;$('#greeting-language').value=greetingLanguage;$('#zone-error').textContent='';$('#zone-dialog').showModal();}
$('#profile-button').onclick=openPreferences;
$('#device-zone').onclick=()=>{$('#zone-input').value=Intl.DateTimeFormat().resolvedOptions().timeZone;$('#zone-error').textContent='';};
$('#zone-form').onsubmit=e=>{e.preventDefault();const raw=$('#zone-input').value.trim();const normalized=raw.toLowerCase().replaceAll(' ','_');const aliases={philippines:'Asia/Manila',japan:'Asia/Tokyo',uk:'Europe/London'};let zone=aliases[normalized]||zones.find(z=>z.toLowerCase()===normalized)||zones.find(z=>z.toLowerCase().split('/').pop()===normalized);if(!zone){try{zone=new Intl.DateTimeFormat('en',{timeZone:raw}).resolvedOptions().timeZone;}catch{}}if(!zone){$('#zone-error').textContent='Choose a time zone from the suggestions, or enter a city such as Manila.';return;}selectedZone=zone;displayName=$('#user-name').value.trim();greetingLanguage=$('#greeting-language').value;try{localStorage.setItem('plannet-timezone',zone);localStorage.setItem('plannet-name',displayName);localStorage.setItem('plannet-language',greetingLanguage);}catch{}lastDay=today();render();$('#zone-dialog').close();notify('Profile preferences saved.');};
let lastDay=today();updateClock();setInterval(()=>{updateClock();if(data&&!saving&&!dragState&&!calendarGestures.busy()&&!document.activeElement?.matches('[data-task-progress]')&&!document.querySelector('dialog[open]')&&(today()!==lastDay||activeTabs().some(t=>t.schedule?.runtime)||activeTasks().some(t=>t.timeSlot))){lastDay=today();render();}},15000);


function durationLabel(minutes){const h=Math.floor(minutes/60),m=minutes%60;return [h?`${h}h`:'',m?`${m}m`:''].filter(Boolean).join(' ')||'0m';}
function currentPlan(){return data.tabs.find(t=>t.id===view)?.schedule;}
function scheduleRows(plan){let cursor=Number(plan.start.slice(0,2))*60+Number(plan.start.slice(3));let missing=0;const rows=plan.taskIds.map(id=>byId(id)).filter(t=>t&&activeTabs().some(tab=>tab.id===t.tabId)).map(task=>{const start=cursor;if(task.hours==null)missing++;else cursor+=Math.round(task.hours*60);return {task,start,end:cursor,unknown:missing>0};});return {rows,finish:cursor,missing,total:rows.reduce((n,r)=>n+Math.round((r.task.hours||0)*60),0)};}
function planTime(minutes){const day=Math.floor(minutes/1440),m=minutes%1440,h=Math.floor(m/60);return `${h%12||12}:${String(m%60).padStart(2,'0')} ${h<12?'AM':'PM'}${day?` (+${day} day${day===1?'':'s'})`:''}`;}
async function changePlan(fn){const tabId=view;await commit(d=>{const tab=d.tabs.find(t=>t.id===tabId);if(tab?.schedule)fn(tab.schedule);});}
function scheduleStamp(minutes,date){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+Math.floor(minutes/1440));return `${d.toLocaleDateString(undefined,{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})} · ${planTime(minutes%1440)}`;}
$('#plan-new').onclick=()=>openTask();
function liveStamp(ms){return new Intl.DateTimeFormat(undefined,{timeZone:selectedZone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(ms);}
$('#plan-run').onclick=async()=>{const p=currentPlan();if(!p.runtime&&(!scheduleRows(p).rows.length||scheduleRows(p).missing))return notify('Add tasks and set all durations before starting.');await changePlan(p=>PlannetTimer.toggle(p));};
function renderDayPlan(){
 const plan=currentPlan(),schedule=scheduleRows(plan);const live=PlannetTimer.rows(plan,activeTasks());const run=plan.runtime;$('#plan-complete').hidden=!schedule.rows.length||!schedule.rows.every(r=>r.task.done);$('#plan-run').textContent=!run?'Start':run.pausedAt==null?'Pause':'Continue';$('#plan-run-status').textContent=!run?'Ready · Start begins the timeline now':run.pausedAt==null?'Running · unfinished tasks turn overdue after their finish time':'Paused · Continue shifts the timeline by the pause duration';$('#plan-date').disabled=!!run;$('#plan-start').disabled=!!run;const startParts=run?new Intl.DateTimeFormat('en-CA',{timeZone:selectedZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(run.startedAt):null;const part=k=>startParts.find(p=>p.type===k).value;$('#plan-date').value=run?`${part('year')}-${part('month')}-${part('day')}`:plan.date;$('#plan-start').value=run?`${part('hour')}:${part('minute')}`:plan.start;$('#plan-zone').textContent=selectedZone;
 $('#plan-total').textContent=durationLabel(schedule.total);$('#plan-finish').textContent=schedule.missing?'Add missing durations':run&&live.length?liveStamp(live.at(-1).end):scheduleStamp(schedule.finish,plan.date);
 $('#plan-hint').textContent=schedule.missing?`${schedule.missing} task(s) need a duration before the finish estimate is complete.`:'Add or edit tasks anytime; durations and order recalculate the timeline. Pause first if you want to plan without the timer advancing. Calendar deadlines remain independent.';
 const available=activeTasks().filter(t=>!t.done&&!plan.taskIds.includes(t.id));$('#plan-task').innerHTML='<option value="">Choose a task from any tab…</option>'+available.map(t=>`<option value="${esc(t.id)}">${esc(data.tabs.find(x=>x.id===t.tabId)?.name)} / ${esc(t.title)}</option>`).join('');$('#plan-add').disabled=!available.length;
 $('#plan-rows').innerHTML=schedule.rows.length?schedule.rows.map((r,i)=>`<div class="plan-row ${live[i]?.overdue?'schedule-overdue':''}" data-task-id="${esc(r.task.id)}"><button class="drag-handle" data-drag-id="${esc(r.task.id)}" aria-label="Reorder ${esc(r.task.title)}" title="Drag to reorder · use arrow keys when focused"><svg class="small-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="8" cy="5" r="1.6"/><circle cx="16" cy="5" r="1.6"/><circle cx="8" cy="12" r="1.6"/><circle cx="16" cy="12" r="1.6"/><circle cx="8" cy="19" r="1.6"/><circle cx="16" cy="19" r="1.6"/></svg></button><input type="checkbox" data-plan-action="done" data-id="${esc(r.task.id)}" ${r.task.done?'checked':''} aria-label="Complete ${esc(r.task.title)}"><button class="task-title ${r.task.done?'plan-done':''}" data-plan-action="edit" data-id="${esc(r.task.id)}">${esc(r.task.title)}${r.task.timeSlot?`<span class="task-slot">Fixed: ${esc(PlannetTimeSlot.label(r.task.timeSlot,r.task.deadline))}</span>`:''}</button><span>${r.task.hours==null?'—':durationLabel(Math.round(r.task.hours*60))}</span><span class="plan-slot">${r.unknown?'Awaiting duration':live[i]?`${liveStamp(live[i].start)} → ${liveStamp(live[i].end)}`:`${scheduleStamp(r.start,plan.date)} → ${scheduleStamp(r.end,plan.date)}`}${live[i]?.overdue?'<span class="schedule-alert">Overdue</span>':''}</span><div class="plan-buttons">${taskPinButton(r.task)}<button data-plan-action="remove" data-id="${esc(r.task.id)}" title="Remove from schedule only — keep task" aria-label="Remove ${esc(r.task.title)} from schedule only"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 12h8" stroke-linecap="round"/><circle cx="12" cy="12" r="9"/></svg></button><button data-plan-action="delete" data-id="${esc(r.task.id)}" title="Delete task everywhere" aria-label="Delete ${esc(r.task.title)}"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div>`).join(''):'<p class="plan-empty">Add a new task to start this schedule, or include an existing task from another tab.</p>';

 const outside=data.tasks.filter(t=>t.tabId===view&&!plan.taskIds.includes(t.id)).sort(order);
 if(outside.length)$('#plan-rows').insertAdjacentHTML('beforeend',`<section class="outside-schedule"><h3>Outside this schedule <small>${outside.length}</small></h3><p>These tasks still belong to this tab. Add them back to the schedule, or delete them from your planner.</p>${outside.map(t=>`<div class="outside-task"><button class="task-title" data-plan-action="edit" data-id="${esc(t.id)}">${esc(t.title)}${t.done?' <small>Complete</small>':''}</button><div class="plan-buttons">${taskPinButton(t)}<button data-plan-action="add" data-id="${esc(t.id)}" title="Add to schedule" aria-label="Add ${esc(t.title)} to schedule">＋</button><button data-plan-action="delete" data-id="${esc(t.id)}" title="Delete task everywhere" aria-label="Delete ${esc(t.title)}"><svg class="small-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div>`).join('')}</section>`);
}
$('#plan-date').onchange=()=>{if(!$('#plan-date').value)return;const date=$('#plan-date').value;changePlan(p=>p.date=date);};
$('#plan-start').onchange=()=>{const start=$('#plan-start').value;if(start)changePlan(p=>p.start=start);};
$('#plan-add').onclick=()=>{const id=$('#plan-task').value;if(id)changePlan(p=>{if(!p.taskIds.includes(id))p.taskIds.push(id);});};
$('#plan-rows').onclick=async e=>{const b=e.target.closest('[data-plan-action]');if(!b)return;const {planAction:action,id}=b.dataset;if(action==='edit')return openTask(id);if(action==='done')return completeTask(id,b.checked);if(action==='delete')return deleteTask(id);await changePlan(p=>{if(action==='remove')p.taskIds=p.taskIds.filter(x=>x!==id);if(action==='add'&&!p.taskIds.includes(id))p.taskIds.push(id);});if(action==='remove')notify('Removed from this schedule only. The task is still in your planner.');};


function reordered(ids,id,target,after=false){const next=ids.filter(x=>x!==id);if(!ids.includes(id)||!next.includes(target))return [...ids];next.splice(next.indexOf(target)+(after?1:0),0,id);return next;}
let dragState=null;
const planRows=$('#plan-rows');
function clearDrag(){document.querySelectorAll('.dragging,.drop-before,.drop-after').forEach(el=>el.classList.remove('dragging','drop-before','drop-after'));dragState=null;}
planRows.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-drag-id]');if(!handle||e.button!==0||saving)return;dragState={id:handle.dataset.dragId,tabId:view,x:e.clientX,y:e.clientY,active:false,target:null,after:false};handle.setPointerCapture(e.pointerId);});
planRows.addEventListener('pointermove',e=>{if(!dragState)return;if(!dragState.active&&Math.hypot(e.clientX-dragState.x,e.clientY-dragState.y)<5)return;dragState.active=true;e.preventDefault();const rows=[...planRows.querySelectorAll('.plan-row')];rows.forEach(row=>{row.classList.remove('drop-before','drop-after');row.classList.toggle('dragging',row.dataset.taskId===dragState.id);});const candidates=rows.filter(row=>row.dataset.taskId!==dragState.id);const target=candidates.reduce((best,row)=>{const rect=row.getBoundingClientRect(),distance=Math.abs(e.clientY-(rect.top+rect.height/2));return !best||distance<best.distance?{row,rect,distance}:best;},null);if(target){dragState.target=target.row.dataset.taskId;dragState.after=e.clientY>target.rect.top+target.rect.height/2;target.row.classList.add(dragState.after?'drop-after':'drop-before');}if(e.clientY<80)window.scrollBy(0,-12);else if(e.clientY>innerHeight-80)window.scrollBy(0,12);});
planRows.addEventListener('pointerup',async()=>{const move=dragState;clearDrag();if(move?.active&&move.target&&move.tabId===view){await changePlan(p=>p.taskIds=reordered(p.taskIds,move.id,move.target,move.after));notify('Task order saved.');}});
planRows.addEventListener('pointercancel',clearDrag);
planRows.addEventListener('keydown',async e=>{const handle=e.target.closest('[data-drag-id]');if(!handle)return;if(e.key==='Escape'){clearDrag();return;}if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const id=handle.dataset.dragId,ids=currentPlan().taskIds,i=ids.indexOf(id),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=ids.length)return;await changePlan(p=>p.taskIds=reordered(p.taskIds,id,ids[j],j>i));[...planRows.querySelectorAll('[data-drag-id]')].find(h=>h.dataset.dragId===id)?.focus();});


const scheduleInputs={
 date:$('#task-date'),start:$('#task-start-time'),endDate:$('#task-end-date'),end:$('#task-end-time'),
 hours:$('#task-hours'),minutes:$('#task-minutes')
};
function scheduleValues(){
 const {date,start,endDate,end,hours,minutes}=scheduleInputs;
 return {date:date.value,start:start.value,endDate:endDate.value,end:end.value,
  minutes:hours.value===''&&minutes.value===''?null:Number(hours.value)*60+Number(minutes.value),
  zone:$('#task-time-zone').dataset.zone||selectedZone};
}
function setDuration(minutes){
 scheduleInputs.hours.value=minutes==null?'':Math.floor(minutes/60);
 scheduleInputs.minutes.value=minutes==null?'':minutes%60;
}
function loadSchedule(t){
 const s=t?.timeSlot,date=s?.startDate||t?.deadline||'';
 scheduleInputs.date.value=date;
 scheduleInputs.start.value=s?.start||'';
 scheduleInputs.endDate.value=t?.deadline&&t.deadline!==date?t.deadline:'';
 scheduleInputs.end.value=s?.end||'';
 setDuration(t?.hours==null?null:Math.round(t.hours*60));
 $('#task-time-zone').dataset.zone=s?.zone||selectedZone;
}
function updateTimeFields(changed=''){
 const fields=scheduleValues(),{date,start,endDate,end,minutes,zone}=fields;
 const repeat=!!$('#task-repeat').value,summary=$('#schedule-summary');
 const durationEdit=changed==='hours'||changed==='minutes';
 $('#task-date-caption').textContent=repeat?'First date':'Date';
 $('#task-time-zone').textContent=start||end?zone.split('/').pop().replaceAll('_',' '):'Optional';
 $('#clear-schedule').hidden=!(date||start||endDate||end);
 scheduleInputs.date.required=(repeat||!!start||!!end)&&!endDate;
 scheduleInputs.endDate.min=date;
 summary.classList.remove('invalid');
 try{
  if(durationEdit&&start&&end&&(date||endDate)&&minutes>0&&Number.isInteger(minutes)&&minutes<=6000000){
   const first=date||endDate;
   const finish=PlannetCalendar.offset(first,start,minutes);
   scheduleInputs.date.value=first;
   scheduleInputs.endDate.value=finish.day===first?'':finish.day;
   scheduleInputs.end.value=finish.time;
  }
  const current=scheduleValues();
  const task=PlannetTimeSlot.fromFields(current);
  if(start&&end){
   const total=Math.round(task.hours*60);
   if(!durationEdit)setDuration(total);
   summary.textContent=durationEdit&&!minutes?'Clear the end time to remove the duration.':'Changing duration updates the end time.';
  }else if(start&&minutes>0&&PlannetCalendar.estimate(task)){
   const finish=PlannetCalendar.estimate(task);
   summary.textContent=`Estimated finish · ${calendarDateLabel(finish.day,{month:'short',day:'numeric'})} at ${formatClock(finish.time)}`;
  }else if(end&&!start)summary.textContent='Due at the end time. Duration is an estimate.';
  else if(start&&endDate&&date&&endDate!==date)summary.textContent='Due by the end of the last day. Duration is an estimate.';
  else if(start)summary.textContent='Add a duration to see an estimated finish.';
  else summary.textContent='Leave times blank for a date-only task.';
  if(repeat&&$('#task-repeat').value==='week'&&['date','endDate'].includes(changed)&&task.deadline)
   $('#repeat-weekday').value=new Date(task.deadline+'T12:00:00Z').getUTCDay();
 }catch(error){summary.classList.add('invalid');summary.textContent=error.message;}
}
function formatClock(time){
 const [h,m]=time.split(':');return `${Number(h)%12||12}:${m} ${Number(h)<12?'AM':'PM'}`;
}
for(const [name,input] of Object.entries(scheduleInputs)){
 input.oninput=()=>updateTimeFields(name);
}
$('#estimated-duration').onfocusout=event=>{
 if(!event.currentTarget.contains(event.relatedTarget)&&!scheduleValues().minutes&&scheduleInputs.start.value&&scheduleInputs.end.value)updateTimeFields();
};
$('#clear-schedule').onclick=()=>{
 for(const name of ['date','start','endDate','end'])scheduleInputs[name].value='';
 updateTimeFields();
};

function updateRepeatFields(){const enabled=!!$('#task-repeat').value;$('#repeat-details').hidden=!enabled;$('#repeat-weekday-label').hidden=!enabled||$('#task-repeat').value!=='week'||$('#repeat-mode').value!=='fixed';if(enabled&&!$('#task-date').value&&!$('#task-end-date').value)$('#task-date').value=today();updateTimeFields();}
function setupRepeatForm(t){const r=t?.repeat;$('#task-repeat').value=r?.unit||'';$('#repeat-interval').value=r?.interval||1;$('#repeat-mode').value=r?.mode||'fixed';$('#repeat-weekday').value=r?.weekday??new Date((t?.deadline||today())+'T12:00:00Z').getUTCDay();$('#repeat-paused').checked=!!r?.paused;$('#repeat-skip').hidden=!r||!!t?.done;$('#repeat-next').hidden=!t?.nextOccurrenceId||!byId(t.nextOccurrenceId);$('#repeat-history-note').hidden=!t?.nextOccurrenceId;updateRepeatFields();}
function readRepeatForm(){if(!$('#task-repeat').value)return null;const old=editingTask?byId(editingTask):null;return PlannetRepeat.validate({...((old?.deadline===($('#task-end-date').value||$('#task-date').value)&&old?.repeat?.unit===$('#task-repeat').value&&old?.repeat?.anchorDate)?{anchorDate:old.repeat.anchorDate}:{}),unit:$('#task-repeat').value,interval:Number($('#repeat-interval').value),mode:$('#repeat-mode').value,weekday:Number($('#repeat-weekday').value),paused:$('#repeat-paused').checked});}
$('#task-repeat').onchange=()=>{
 updateRepeatFields();
 const deadline=scheduleInputs.endDate.value||scheduleInputs.date.value;
 if($('#task-repeat').value==='week'&&deadline)$('#repeat-weekday').value=new Date(deadline+'T12:00:00Z').getUTCDay();
};
$('#repeat-mode').onchange=updateRepeatFields;
async function completeTask(id,value,skip=false){let next;const ok=await commit(d=>next=PlannetRepeat.finish(d,id,value,today(),uid,skip));if(ok&&next)notify(`${skip?'Skipped':'Completed'}. Next occurrence: ${next.deadline}.`);return ok;}
$('#repeat-skip').onclick=async()=>{if(editingTask&&await completeTask(editingTask,true,true))$('#task-dialog').close();};
$('#repeat-next').onclick=()=>{const next=byId(editingTask)?.nextOccurrenceId;if(next&&byId(next)){ $('#task-dialog').close();openTask(next);}};
let theme='light';try{theme=localStorage.getItem('plannet-theme')||'light';}catch{}
function applyTheme(value){theme=['light','dark','sage'].includes(value)?value:'light';document.documentElement.dataset.theme=theme;const names={light:'Light',dark:'Dark',sage:'Sage'};$('#theme-toggle').textContent={light:'☀',dark:'☾',sage:'❧'}[theme];$('#theme-toggle').title=`Theme: ${names[theme]}. Switch theme`;$('#theme-toggle').setAttribute('aria-label',`Theme: ${names[theme]}. Switch theme`);document.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===theme)));try{localStorage.setItem('plannet-theme',theme);}catch{}}
$('#theme-toggle').onclick=()=>applyTheme(['light','dark','sage'][(['light','dark','sage'].indexOf(theme)+1)%3]);
document.querySelectorAll('[data-theme-choice]').forEach(b=>b.onclick=()=>applyTheme(b.dataset.themeChoice));applyTheme(theme);
window.addEventListener('plannet-profile-updated',e=>{displayName=e.detail.name;$('#user-name').value=displayName;updateClock();});

let calendarDay=today(),calendarMonth=PlannetCalendar.month(calendarDay),calendarTab='',calendarMode='month';
try{if(localStorage.getItem('plannet-calendar-mode')==='week')calendarMode='week';}catch{}
const calendarDateLabel=(day,options)=>new Intl.DateTimeFormat(undefined,{timeZone:'UTC',...options}).format(new Date(day+'T12:00:00Z'));
function calendarTime(task,day){
 if(!task.timeSlot)return 'Date only';
 if(!task.timeSlot.start)return task.timeSlot.end&&task.deadline===day?'By '+formatClock(task.timeSlot.end):'Date only';
 if((task.timeSlot.startDate||task.deadline)<day)return 'Continues';
 const [h,m]=task.timeSlot.start.split(':');return `${Number(h)%12||12}:${m} ${Number(h)<12?'AM':'PM'}`;
}
function renderCalendar(){
 if(calendarTab&&!activeTabs().some(t=>t.id===calendarTab))calendarTab='';
 const active=document.activeElement,focusDay=active?.dataset.calendarDay,focusTask=active?.dataset.calendarTask;
 const isWeek=calendarMode==='week',weekDays=PlannetCalendar.week(calendarDay);
 $('#calendar-month').textContent=isWeek?`${calendarDateLabel(weekDays[0],{month:'short',day:'numeric',year:'numeric'})} – ${calendarDateLabel(weekDays[6],{month:'short',day:'numeric',year:'numeric'})}`:calendarDateLabel(calendarMonth,{month:'long',year:'numeric'});
 $('#calendar-drag-hint').hidden=isWeek;$('#calendar-grid').hidden=isWeek;$('.calendar-weekdays').hidden=isWeek;$('#calendar-week').hidden=!isWeek;for(const mode of ['month','week'])$('#calendar-mode-'+mode).setAttribute('aria-pressed',String(calendarMode===mode));for(const [id,label] of [['calendar-prev','Previous'],['calendar-next','Next']])$('#'+id).setAttribute('aria-label',label+(isWeek?' week':' month'));
 $('#calendar-tab-filter').innerHTML='<option value="">All tabs</option>'+options(activeTabs(),calendarTab);$('#calendar-tab-filter').value=calendarTab;
 const candidates=activeTasks().filter(t=>(!calendarTab||t.tabId===calendarTab)&&matches(t));
 const days=PlannetCalendar.grid(calendarMonth),buckets=PlannetCalendar.bucket(candidates,days);
 const inMonth=candidates.filter(t=>{const r=PlannetCalendar.range(t);return r&&r.start<PlannetCalendar.month(calendarMonth,1)&&r.end>=calendarMonth;});
 $('#result-count').textContent=`${inMonth.length} dated task${inMonth.length===1?'':'s'} this month`;
 $('#calendar-grid').innerHTML=days.map(day=>{const tasks=PlannetPin.sorted(buckets.get(day)),isToday=day===today();return `<button type="button" class="calendar-day ${day.slice(0,7)!==calendarMonth.slice(0,7)?'outside-month':''} ${isToday?'is-today':''} ${day===calendarDay?'selected':''}" data-calendar-day="${day}" aria-pressed="${day===calendarDay}" ${isToday?'aria-current="date"':''} aria-label="${esc(calendarDateLabel(day,{weekday:'long',month:'long',day:'numeric',year:'numeric'}))}, ${tasks.length} task${tasks.length===1?'':'s'}"><span class="calendar-day-number">${Number(day.slice(-2))}</span><span class="calendar-previews" aria-hidden="true">${tasks.slice(0,2).map(t=>`<span data-calendar-drag="${esc(t.id)}" data-source-day="${day}" class="calendar-preview ${t.done?'is-complete':''}"><i style="background:${esc(data.tabs.find(tab=>tab.id===t.tabId)?.color||'#6751c5')}"></i><span>${esc(calendarTime(t,day))} · ${esc(t.title)}</span></span>`).join('')}${tasks.length>2?`<span class="calendar-more">+${tasks.length-2} more</span>`:''}</span>${tasks.length?`<span class="calendar-mobile-count" aria-hidden="true">${tasks.length}</span>`:''}</button>`;}).join('');
 if(isWeek){renderCalendarWeek(candidates);const count=candidates.filter(t=>{const r=PlannetCalendar.range(t);return r&&r.start<=weekDays[6]&&r.end>=weekDays[0];}).length;$('#result-count').textContent=`${count} dated task${count===1?'':'s'} this week`;}
 const tasks=candidates.filter(t=>PlannetCalendar.onDay(t,calendarDay)).sort((a,b)=>(isWeek?0:PlannetPin.compare(a,b))||PlannetCalendar.compare(a,b));
 $('#calendar-day-title').textContent=calendarDateLabel(calendarDay,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
 $('#calendar-agenda').innerHTML=tasks.length?tasks.map(t=>{const tab=data.tabs.find(x=>x.id===t.tabId),category=data.categories.find(x=>x.id===t.categoryId);return `<article class="calendar-entry ${t.done?'is-complete':''}"><input type="checkbox" data-calendar-task="${esc(t.id)}" ${t.done?'checked':''} aria-label="Complete ${esc(t.title)}"><button type="button" data-calendar-edit="${esc(t.id)}"><span class="agenda-move" aria-hidden="true" title="Drag to another day or time" data-calendar-drag="${esc(t.id)}" data-source-day="${calendarDay}">⠿</span><span class="calendar-entry-title">${esc(t.title)}</span><span class="calendar-entry-meta"><i style="background:${esc(tab?.color||'#6751c5')}"></i>${esc(tab?.name)} · ${esc(category?.name)}${t.parentId?' · Subtask':''}</span><span class="calendar-entry-time">${t.timeSlot?esc(PlannetTimeSlot.label(t.timeSlot,t.deadline)):'Date only'}${t.repeat?' · '+esc(PlannetRepeat.label(t)):''}</span></button><div class="calendar-progress">${taskPinButton(t)}${taskProgressControl(t)}</div></article>`;}).join(''):'<p class="calendar-empty">No tasks for this day match your filters.</p>';
 $('#calendar-note').textContent='Dates and times follow each task’s saved time zone. Tasks without dates and timed-tab estimates stay in their tabs. Repeating tasks appear as each occurrence is created.';
 if(focusDay)document.querySelector(`[data-calendar-day="${focusDay}"]`)?.focus({preventScroll:true});
 if(focusTask)[...document.querySelectorAll('[data-calendar-task]')].find(e=>e.dataset.calendarTask===focusTask)?.focus({preventScroll:true});
}
function renderCalendarWeek(candidates){
 const days=PlannetCalendar.week(calendarDay),previous=$('#calendar-week-scroll'),oldScroll=previous?.scrollTop;
 const hourLabel=h=>`${h%12||12} ${h<12?'AM':'PM'}`;
 const timeLabel=m=>`${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,'0')} ${m<720?'AM':'PM'}`;
 const events=new Map(days.map(day=>[day,PlannetCalendar.dayEvents(candidates,day)]));
 $('#calendar-week').innerHTML=`<div class="week-head"><span class="week-axis-heading">Time</span>${days.map(day=>`<button type="button" data-week-day="${day}" class="${day===calendarDay?'selected':''} ${day===today()?'is-today':''}" aria-pressed="${day===calendarDay}" aria-label="${esc(calendarDateLabel(day,{weekday:'long',month:'long',day:'numeric'}))}"><span>${esc(calendarDateLabel(day,{weekday:'short'}))}</span><strong>${Number(day.slice(-2))}</strong></button>`).join('')}</div><div class="week-allday"><span class="week-axis-heading">Date only</span>${days.map(day=>{const tasks=candidates.filter(t=>PlannetCalendar.dateOnly(t,day)).sort(PlannetCalendar.compare);return `<div data-drop-date="${day}" class="week-all-day-cell ${day===calendarDay?'selected-day':''}">${tasks.map(t=>`<button type="button" data-calendar-drag="${esc(t.id)}" data-source-day="${day}" class="week-date-task ${t.done?'is-complete':''}" data-week-edit="${esc(t.id)}" title="${esc(t.title)}">${esc(t.title)}</button>`).join('')||'<span class="week-none">—</span>'}</div>`;}).join('')}</div><div id="calendar-week-scroll" class="week-scroll"><div class="week-time-grid"><div class="week-axis">${Array.from({length:24},(_,h)=>`<span style="top:${h*48}px">${hourLabel(h)}</span>`).join('')}</div>${days.map(day=>`<div data-drop-date="${day}" class="week-day ${day===calendarDay?'selected-day':''}" aria-label="${esc(calendarDateLabel(day,{weekday:'long',month:'long',day:'numeric'}))}">${Array.from({length:24},(_,h)=>`<button type="button" class="week-hour" style="top:${h*48}px" data-week-add="${day}" data-hour="${h}" aria-label="Add task ${day} at ${hourLabel(h)}"></button>`).join('')}${events.get(day).map(event=>{const t=event.task,zone=t.timeSlot.zone.split('/').pop().replaceAll('_',' ');return `<button type="button" data-calendar-drag="${esc(t.id)}" data-source-day="${day}" data-minute="${event.start}" class="week-event ${event.estimated?'estimate':''} ${t.done?'is-complete':''}" data-week-edit="${esc(t.id)}" style="top:${event.start*.8}px;height:${(event.displayEnd-event.start)*.8}px;left:calc(${event.lane/event.lanes*100}% + 2px);width:calc(${100/event.lanes}% - 4px);--event-color:${esc(data.tabs.find(tab=>tab.id===t.tabId)?.color||'#6751c5')}" title="${esc(t.title+' · '+PlannetTimeSlot.label(t.timeSlot,t.deadline))}" aria-label="Edit ${esc(t.title)}, ${esc(PlannetTimeSlot.label(t.timeSlot,t.deadline))}"><strong>${esc(t.title)}</strong><span>${event.deadlineOnly?'Due by ':''}${timeLabel(event.start)}${event.end===null?(event.deadlineOnly?'':' · No end time'):event.end===1440?' → midnight':' – '+timeLabel(event.end)}${event.estimated?' est.':''}${t.timeSlot.zone!==selectedZone?' · '+esc(zone):''}</span>${event.canResize?'<i class="week-resize" aria-hidden="true" title="Drag to change end time"></i>':''}</button>`;}).join('')}</div>`).join('')}</div></div><p class="week-hint">Drag a task to a time or weekday. Drag its bottom edge to set the end. Times snap to 15 minutes. Tap a task to edit or an empty hour to add one.</p>`;
 const scroll=$('#calendar-week-scroll');$('#calendar-week').style.setProperty('--week-gutter',`${Math.max(0,scroll.offsetWidth-scroll.clientWidth-2)}px`);
 if(oldScroll!==undefined)scroll.scrollTop=oldScroll;
 else {const selected=events.get(calendarDay);scroll.scrollTop=Math.max(0,((selected[0]?.start??480)-60)*.8);}
}
$('#calendar-week').onclick=e=>{
 const edit=e.target.closest('[data-week-edit]');if(edit)return openTask(edit.dataset.weekEdit);
 const day=e.target.closest('[data-week-day]');if(day)return selectCalendarDay(day.dataset.weekDay);
 const slot=e.target.closest('[data-week-add]');if(slot){selectCalendarDay(slot.dataset.weekAdd);addCalendarTask();if($('#task-dialog').open){$('#task-start-time').value=String(slot.dataset.hour).padStart(2,'0')+':00';updateTimeFields();}}
};
for(const mode of ['month','week'])$('#calendar-mode-'+mode).onclick=()=>{calendarMode=mode;try{localStorage.setItem('plannet-calendar-mode',mode);}catch{}render();};

function selectCalendarDay(day){calendarDay=day;calendarMonth=PlannetCalendar.month(day);render();}
function addCalendarTask(){openTask();if(!$('#task-dialog').open)return;$('#task-date').value=calendarDay;$('#task-start-time').value='';$('#task-end-time').value='';updateTimeFields();}
$('#calendar-prev').onclick=()=>selectCalendarDay(calendarMode==='week'?PlannetCalendar.shift(calendarDay,-7):PlannetCalendar.month(calendarMonth,-1));
$('#calendar-next').onclick=()=>selectCalendarDay(calendarMode==='week'?PlannetCalendar.shift(calendarDay,7):PlannetCalendar.month(calendarMonth,1));
$('#calendar-today').onclick=()=>selectCalendarDay(today());
$('#calendar-tab-filter').onchange=e=>{calendarTab=e.target.value;render();};
$('#calendar-add').onclick=addCalendarTask;
$('#calendar-grid').onclick=e=>{const b=e.target.closest('[data-calendar-day]');if(b)selectCalendarDay(b.dataset.calendarDay);};
$('#calendar-grid').onkeydown=e=>{const b=e.target.closest('[data-calendar-day]'),delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(!b||!delta)return;e.preventDefault();selectCalendarDay(PlannetCalendar.shift(b.dataset.calendarDay,delta));document.querySelector(`[data-calendar-day="${calendarDay}"]`)?.focus();};
$('#calendar-agenda').onclick=async e=>{const edit=e.target.closest('[data-calendar-edit]');if(edit)return openTask(edit.dataset.calendarEdit);const check=e.target.closest('[data-calendar-task]');if(check){const ok=await completeTask(check.dataset.calendarTask,check.checked);if(!ok)render();}};


function describeSchedule(task){
 const s=task.timeSlot;
 const finish=PlannetCalendar.estimate(task);
 const label=finish?PlannetTimeSlot.label({...s,end:finish.time},finish.day)+' (estimated)':s?PlannetTimeSlot.label(s,task.deadline):calendarDateLabel(task.deadline,{month:'short',day:'numeric',year:'numeric'})+' · Date only';
 return label+(task.hours!=null?' · '+durationLabel(Math.round(task.hours*60)):'');
}
function confirmScheduleChange(task,next,day,resize){
 const dialog=$('#reschedule-dialog');
 $('#reschedule-title').textContent=resize?'Change finish time?':'Move task?';
 $('#reschedule-save').textContent=resize?'Confirm change':'Confirm move';
 $('#reschedule-name').textContent=task.title;
 $('#reschedule-before').textContent=describeSchedule(task);
 $('#reschedule-after').textContent=describeSchedule(next);
 $('#reschedule-repeat').hidden=!task.repeat;
 $('#reschedule-repeat').textContent=task.nextOccurrenceId?'Only this occurrence will change.':'Future occurrences will follow the updated schedule. '+PlannetRepeat.label(next);
 dialog.returnValue='';
 dialog.onclose=async()=>{
  if(dialog.returnValue!=='confirm')return;
  if(byId(task.id)!==task)return notify('The task changed. Please review it again.');
  const ok=await commit(d=>{
   const target=d.tasks.find(t=>t.id===task.id);
   Object.assign(target,{deadline:next.deadline,timeSlot:next.timeSlot,hours:next.hours});
   if(next.repeat)target.repeat=next.repeat;
  });
  if(ok){
   selectCalendarDay(PlannetCalendar.onDay(next,day)?day:PlannetCalendar.range(next).start);
   notify('Schedule updated.');
  }
 };
 dialog.showModal();
}
const calendarGestures=PlannetCalendarGestures({
 root:$('#calendar-view'),getTask:byId,getZone:()=>selectedZone,canStart:()=>!saving,
 describe:describeSchedule,confirmChange:confirmScheduleChange
});

function renderArchives(){
 const tabs=data.tabs.filter(t=>t.archived===true);
 $('#archive-list').innerHTML=tabs.length?tabs.map(tab=>{const tasks=data.tasks.filter(t=>t.tabId===tab.id);return `<div class="archive-entry"><div><strong>${esc(tab.name)}</strong><span>${tab.timed?'Timed tab':'Tab'} · ${tasks.length} task${tasks.length===1?'':'s'} · ${tasks.filter(t=>t.done).length} complete</span></div><button type="button" class="secondary" data-restore-tab="${esc(tab.id)}" aria-label="Restore ${esc(tab.name)}">Restore</button></div>`;}).join(''):'<p class="form-note">No archived tabs yet.</p>';
}
function openArchives(){renderArchives();$('#archive-dialog').showModal();}
async function archiveTab(id){
 if(!id)return;
 if(await commit(d=>PlannetArchive.set(d,id,true))){view='overview';render();notify('Tab archived. Restore it from Archived tabs.');}
}
$('#archive-tab').onclick=()=>archiveTab(view);
$('#archive-complete-tab').onclick=()=>archiveTab(view);
$('#archive-list').onclick=async e=>{const b=e.target.closest('[data-restore-tab]');if(!b)return;const id=b.dataset.restoreTab;b.disabled=true;if(await commit(d=>PlannetArchive.set(d,id,false))){$('#archive-dialog').close();view=id;render();notify('Tab restored. Paused timers stay paused until you Continue.');}else renderArchives();};

load().catch(e=>{$('#save-state').textContent='Not connected';$('#task-list').innerHTML='<div class="empty"><h3>Could not open your planner.</h3><p>Make sure the Plannet server is running, then refresh this page.</p></div>';notify(e.message);});
