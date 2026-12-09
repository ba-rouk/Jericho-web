-- Push-ready notifications for active members and application reviewers.
create or replace function app_private.notify_managers_about_new_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text;
begin
  v_body :=
    coalesce(nullif(new.full_name, ''), 'A new applicant') ||
    ' applied to join as ' || coalesce(nullif(new.voice_part, ''), 'Not specified') ||
    '. Phone: ' || coalesce(nullif(new.phone_number, ''), nullif(new.phone, ''), 'Not provided') ||
    '. WhatsApp: ' || coalesce(nullif(new.whatsapp_number, ''), 'Not provided') ||
    '. Review at /member/applications';

  insert into public.notifications (recipient_id, title, body, kind, related_table, related_id)
  select distinct p.id,
         'Jericho Breakers — New Member Application',
         v_body,
         'application',
         'member_applications',
         new.id
  from public.profiles p
  where p.member_status = 'active'
    and (
      lower(coalesce(p.email, '')) = 'jerichobreakersrw@gmail.com'
      or exists (
        select 1 from public.user_roles ur
        where ur.user_id = p.id
          and ur.role_name in ('manager','vice_chairperson')
      )
      or coalesce(p.roles, '{}'::text[]) && array['manager','vice_chairperson']::text[]
    );

  return new;
end;
$$;

drop trigger if exists member_application_manager_notification on public.member_applications;
create trigger member_application_manager_notification
after insert on public.member_applications
for each row
when (new.status = 'pending')
execute function app_private.notify_managers_about_new_application();

create or replace function app_private.notify_active_members_about_published_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_title text;
  v_body text;
  v_url text;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;
  if new.status <> 'published' then
    return new;
  end if;

  if tg_table_name = 'events' then
    v_kind := 'event';
    v_title := 'New choir event: ' || coalesce(new.title, 'Jericho Breakers event');
    v_body := coalesce(nullif(new.description, ''), 'A new choir event has been published.')
      || case when nullif(new.location, '') is not null then ' Location: ' || new.location else '' end
      || case when new.starts_at is not null then ' Starts: ' || to_char(new.starts_at at time zone 'UTC', 'DD Mon YYYY, HH24:MI') || ' UTC.' else '' end;
  else
    v_kind := 'announcement';
    v_title := 'New choir announcement: ' || coalesce(new.title, 'Jericho Breakers update');
    v_body := coalesce(nullif(new.body, ''), 'A new choir announcement has been published.');
  end if;

  v_url := case when v_kind = 'event' then '/events' else '/member/announcements' end;
  insert into public.notifications (recipient_id, title, body, kind, related_table, related_id)
  select p.id, v_title, left(v_body, 2000), v_kind, tg_table_name, new.id
  from public.profiles p
  where p.member_status = 'active';

  return new;
end;
$$;

drop trigger if exists events_notify_active_members on public.events;
create trigger events_notify_active_members
after insert or update of status on public.events
for each row
execute function app_private.notify_active_members_about_published_content();

drop trigger if exists announcements_notify_active_members on public.announcements;
create trigger announcements_notify_active_members
after insert or update of status on public.announcements
for each row
execute function app_private.notify_active_members_about_published_content();

-- Keep notification INSERTs in Supabase Realtime for open-app foreground alerts.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
