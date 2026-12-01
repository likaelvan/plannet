-- Allow a scheduled start without an end. Existing task data is preserved.
create or replace function public.check_task_times() returns trigger
language plpgsql set search_path='' as $$
declare task jsonb; slot jsonb; start_date text; end_time text;
begin
 for task in select value from jsonb_array_elements(new.body->'tasks') loop
  slot:=task->'timeSlot';
  if slot is not null and slot <> 'null'::jsonb then
   start_date:=coalesce(slot->>'startDate',task->>'deadline');
   end_time:=coalesce(slot->>'end','');
   if jsonb_typeof(slot) is distinct from 'object'
    or coalesce(task->>'deadline','') !~ '^\d{4}-\d{2}-\d{2}$'
    or coalesce(slot->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or coalesce(start_date,'') !~ '^\d{4}-\d{2}-\d{2}$'
    or jsonb_typeof(slot->'zone') is distinct from 'string'
    or length(slot->>'zone') not between 1 and 100 then raise exception 'Invalid task time range'; end if;
   if to_char(start_date::date,'YYYY-MM-DD')<>start_date
    or to_char((task->>'deadline')::date,'YYYY-MM-DD')<>task->>'deadline'
    then raise exception 'Invalid task date'; end if;
   if end_time='' then
    if start_date<>task->>'deadline' then raise exception 'A start-only task must use its start date'; end if;
   elsif end_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or (task->>'deadline')||'T'||end_time <= start_date||'T'||(slot->>'start')
    then raise exception 'End must be later than Start'; end if;
  end if;
 end loop;
 return new;
end;$$;
revoke all on function public.check_task_times() from public,anon,authenticated;
-- Also repair a missing trigger if an earlier function-only migration was applied first.
do $$ begin
 if not exists (select 1 from pg_trigger where tgrelid='public.planners'::regclass and tgname='check_task_times' and not tgisinternal) then
  create trigger check_task_times before insert or update of body on public.planners for each row execute function public.check_task_times();
 end if;
end;$$;
