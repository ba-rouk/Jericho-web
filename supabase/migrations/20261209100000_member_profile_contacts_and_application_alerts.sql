-- Separate contact channels and profile details for choir members and applicants.
alter table public.profiles
  add column if not exists phone_number text,
  add column if not exists whatsapp_number text,
  add column if not exists bio text,
  add column if not exists scripture_verse text,
  add column if not exists alerts_enabled boolean not null default false;

update public.profiles
set phone_number = phone
where phone_number is null and phone is not null;

create or replace function app_private.sync_profile_phone_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.phone_number := coalesce(new.phone_number, new.phone);
    new.phone := coalesce(new.phone, new.phone_number);
  elsif new.phone_number is distinct from old.phone_number then
    new.phone := new.phone_number;
  elsif new.phone is distinct from old.phone then
    new.phone_number := new.phone;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_sync_phone_fields on public.profiles;
create trigger profiles_sync_phone_fields
before insert or update of phone, phone_number on public.profiles
for each row execute function app_private.sync_profile_phone_fields();

alter table public.member_applications
  add column if not exists email text,
  add column if not exists phone_number text,
  add column if not exists whatsapp_number text,
  add column if not exists rules_agreed boolean not null default false,
  add column if not exists rules_agreed_at timestamptz,
  add column if not exists rules_agreement text;

update public.member_applications ma
set phone_number = coalesce(ma.phone_number, ma.phone),
    email = coalesce(ma.email, p.email)
from public.profiles p
where p.id = ma.user_id
  and (ma.phone_number is null or ma.email is null);

alter table public.notifications
  drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
  check (kind = any (array['announcement','event','contribution','system','chat','application']));

create index if not exists member_applications_pending_created_idx
  on public.member_applications (status, created_at desc);
create index if not exists user_roles_manager_user_idx
  on public.user_roles (role_name, user_id);

-- The trigger runs with its owner's privileges so applicants cannot insert
-- notifications for arbitrary users or enumerate manager accounts themselves.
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
  select p.id,
         'Jericho Breakers — New Member Application',
         v_body,
         'application',
         'member_applications',
         new.id
  from public.profiles p
  left join public.user_roles ur on ur.user_id = p.id and ur.role_name = 'manager'
  where (ur.user_id is not null or lower(coalesce(p.email, '')) = 'jerichobreakersrw@gmail.com')
    and p.member_status = 'active';

  return new;
end;
$$;

drop trigger if exists member_application_manager_notification on public.member_applications;
create trigger member_application_manager_notification
after insert on public.member_applications
for each row
when (new.status = 'pending')
execute function app_private.notify_managers_about_new_application();

-- Enable foreground manager notifications while the member workspace is open.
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
