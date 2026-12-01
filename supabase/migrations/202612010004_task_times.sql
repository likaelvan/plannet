-- Validate optional fixed task times. Existing date-only tasks are unchanged.
create or replace function public.check_task_times() returns trigger
language plpgsql set search_path='' as $$
declare task jsonb; slot jsonb;
begin
 for task in select value from jsonb_array_elements(new.body->'tasks') loop
  slot:=task->'timeSlot';
  if slot is not null and slot <> 'null'::jsonb then
   if jsonb_typeof(slot) is distinct from 'object' or coalesce(task->>'deadline','')=''
    or coalesce(slot->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or coalesce(slot->>'end','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or slot->>'end' <= slot->>'start' or jsonb_typeof(slot->'zone') is distinct from 'string'
    or length(slot->>'zone') not between 1 and 100 then raise exception 'Invalid task time range'; end if;
  end if;
 end loop;
 return new;
end;$$;
revoke all on function public.check_task_times() from public,anon,authenticated;
create trigger check_task_times before insert or update of body on public.planners for each row execute function public.check_task_times();
