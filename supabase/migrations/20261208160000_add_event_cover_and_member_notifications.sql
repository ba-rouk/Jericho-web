alter table public.events
  add column if not exists cover_image_url text;

create or replace function public.notify_members_about_event(p_event_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
  v_count integer;
begin
  if auth.uid() is null or not app_private.can_manage_content() then
    raise exception 'You are not allowed to notify members about events';
  end if;

  select * into v_event
  from public.events
  where id = p_event_id and status = 'published';

  if not found then
    raise exception 'Publish the event before notifying members';
  end if;

  insert into public.notifications (recipient_id, title, body, kind, related_table, related_id)
  select p.id,
         'New choir event: ' || v_event.title,
         coalesce(nullif(v_event.description, ''), 'A new choir event has been published.')
           || case when v_event.location is not null and v_event.location <> '' then ' Location: ' || v_event.location else '' end
           || ' Starts: ' || to_char(v_event.starts_at at time zone 'UTC', 'DD Mon YYYY, HH24:MI') || ' UTC.',
         'event',
         'events',
         v_event.id
  from public.profiles p
  where p.member_status = 'active';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.notify_members_about_event(uuid) from public;
grant execute on function public.notify_members_about_event(uuid) to authenticated;
