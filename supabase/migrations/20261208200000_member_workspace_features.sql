-- Role-scoped member workspace tables and policies.
update public.choir_roles set display_name='Chairperson' where role_name='manager';
alter table public.profiles add column if not exists voice_part text check (voice_part in ('soprano','alto','tenor','bass','other'));
alter table public.announcements add column if not exists category text not null default 'general';
alter table public.events add column if not exists dress_code text;
alter table public.events add column if not exists equipment_checklist text;

create table if not exists public.choir_songs (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 musical_key text,
 tempo integer check (tempo is null or tempo between 20 and 300),
 voice_notes text not null default '',
 lyrics text not null default '',
 audio_path text,
 sheet_path text,
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.rehearsals (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 starts_at timestamptz not null,
 venue text,
 focus_songs text[] not null default '{}',
 notes text not null default '',
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.choir_rules (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 body text not null default '',
 pdf_path text,
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create or replace function app_private.member_has_any_role(p_roles text[])
returns boolean language sql stable security definer set search_path = ''
as $$
 select exists(select 1 from public.user_roles ur join public.profiles p on p.id=ur.user_id where ur.user_id=(select auth.uid()) and p.member_status='active' and ur.role_name=any(coalesce(p_roles,'{}'::text[])));
$$;
create or replace function app_private.member_is_visitor()
returns boolean language sql stable security definer set search_path = ''
as $$
 select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.member_status='visitor');
$$;
create or replace function app_private.can_manage_choir_finance()
returns boolean language sql stable security definer set search_path = ''
as $$
 select app_private.member_has_any_role(array['manager','vice_chairperson','treasurer']);
$$;
create or replace function app_private.can_edit_member_directory()
returns boolean language sql stable security definer set search_path = ''
as $$
 select app_private.member_has_any_role(array['manager','vice_chairperson','secretary','chaplain']);
$$;
create or replace function app_private.can_publish_choir_announcements(p_category text default 'general')
returns boolean language sql stable security definer set search_path = ''
as $$
 select app_private.member_has_any_role(array['manager','vice_chairperson','secretary','music_director','publicity_media','events_logistics','chaplain'])
   or (app_private.member_has_any_role(array['treasurer']) and lower(coalesce(p_category,''))='payment');
$$;

alter table public.choir_songs enable row level security;
alter table public.rehearsals enable row level security;
alter table public.choir_rules enable row level security;

drop policy if exists "Choir songs readable by music roles" on public.choir_songs;
create policy "Choir songs readable by assigned choir roles" on public.choir_songs for select to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','music_director','soprano_leader','alto_leader','tenor_leader','bass_leader','singer','chaplain']));
create policy "Choir director manages repertoire" on public.choir_songs for all to authenticated
using (app_private.member_has_any_role(array['music_director']))
with check (app_private.member_has_any_role(array['music_director']) and created_by=(select auth.uid()));

drop policy if exists "Rehearsal schedule readable by choir" on public.rehearsals;
create policy "Rehearsal schedule readable by choir" on public.rehearsals for select to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','music_director','soprano_leader','alto_leader','tenor_leader','bass_leader','singer','chaplain']));
create policy "Choir director manages rehearsal schedule" on public.rehearsals for all to authenticated
using (app_private.member_has_any_role(array['music_director']))
with check (app_private.member_has_any_role(array['music_director']) and created_by=(select auth.uid()));

create policy "Choir rules readable by members and visitors" on public.choir_rules for select to authenticated
using (app_private.is_active_member() or app_private.member_is_visitor());
create policy "Secretary and leadership create choir rules" on public.choir_rules for insert to authenticated
with check (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']) and created_by=(select auth.uid()));
create policy "Secretary and leadership edit choir rules" on public.choir_rules for update to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
create policy "Secretary and leadership delete choir rules" on public.choir_rules for delete to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));

-- Replace broad legacy content policies with the requested role matrix.
drop policy if exists "Committee manages announcements" on public.announcements;
create policy "Authorized roles publish announcements" on public.announcements for insert to authenticated
with check (app_private.can_publish_choir_announcements(category) and created_by=(select auth.uid()));
create policy "Authorized roles edit announcements" on public.announcements for update to authenticated
using (app_private.can_publish_choir_announcements(category))
with check (app_private.can_publish_choir_announcements(category));
create policy "Authorized roles delete announcements" on public.announcements for delete to authenticated
using (app_private.can_publish_choir_announcements(category));

drop policy if exists "Committee manages events" on public.events;
create policy "Events officer and leadership manage events" on public.events for all to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','events_logistics']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','events_logistics']));

drop policy if exists "Committee manages gallery albums" on public.gallery_albums;
create policy "Publicity and leadership manage gallery albums" on public.gallery_albums for all to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));
drop policy if exists "Committee manages gallery items" on public.gallery_items;
create policy "Publicity and leadership manage gallery items" on public.gallery_items for all to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));

drop policy if exists "Music leadership manages attendance" on public.attendance_records;
create policy "Attendance officers manage attendance" on public.attendance_records for all to authenticated
using (app_private.member_has_any_role(array['manager','secretary','music_director','discipline_welfare']))
with check (app_private.member_has_any_role(array['manager','secretary','music_director','discipline_welfare']) and recorded_by=(select auth.uid()));
create policy "Section leaders manage own section attendance" on public.attendance_records for all to authenticated
using (
 app_private.member_has_any_role(array['soprano_leader','alto_leader','tenor_leader','bass_leader'])
 and exists(select 1 from public.profiles target where target.id=member_id and target.voice_part=(
  select case ur.role_name when 'soprano_leader' then 'soprano' when 'alto_leader' then 'alto' when 'tenor_leader' then 'tenor' when 'bass_leader' then 'bass' end
  from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role_name in ('soprano_leader','alto_leader','tenor_leader','bass_leader') limit 1
 ))
)
with check (
 app_private.member_has_any_role(array['soprano_leader','alto_leader','tenor_leader','bass_leader'])
 and recorded_by=(select auth.uid())
 and exists(select 1 from public.profiles target where target.id=member_id and target.voice_part=(
  select case ur.role_name when 'soprano_leader' then 'soprano' when 'alto_leader' then 'alto' when 'tenor_leader' then 'tenor' when 'bass_leader' then 'bass' end
  from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role_name in ('soprano_leader','alto_leader','tenor_leader','bass_leader') limit 1
 ))
);

drop policy if exists "Managers and vice chair update member status" on public.profiles;
drop policy if exists "Directory editors update member profiles" on public.profiles;
create policy "Directory editors update member profiles" on public.profiles for update to authenticated
using (app_private.can_edit_member_directory() and (app_private.member_has_any_role(array['manager']) or not exists(select 1 from public.user_roles target_role where target_role.user_id=profiles.id and target_role.role_name='manager')))
with check (app_private.can_edit_member_directory() and (app_private.member_has_any_role(array['manager']) or not exists(select 1 from public.user_roles target_role where target_role.user_id=profiles.id and target_role.role_name='manager')));

drop policy if exists "Managers assign roles" on public.user_roles;
drop policy if exists "Managers revoke roles" on public.user_roles;
create policy "Directory editors assign permitted roles" on public.user_roles for insert to authenticated
with check (
 app_private.can_edit_member_directory()
 and assigned_by=(select auth.uid())
 and (role_name<>'manager' or app_private.member_has_any_role(array['manager']))
);
create policy "Directory editors revoke permitted roles" on public.user_roles for delete to authenticated
using (app_private.can_edit_member_directory() and (role_name<>'manager' or app_private.member_has_any_role(array['manager'])));

drop policy if exists "Finance roles manage contribution campaigns" on public.contribution_campaigns;
drop policy if exists "Finance roles manage payments" on public.contribution_payments;
drop policy if exists "Finance roles manage contributors" on public.contributors;
create policy "Treasurer and leadership manage campaigns" on public.contribution_campaigns for all to authenticated
using (app_private.can_manage_choir_finance())
with check (app_private.can_manage_choir_finance() and created_by=(select auth.uid()));
create policy "Treasurer and leadership manage payments" on public.contribution_payments for all to authenticated
using (app_private.can_manage_choir_finance())
with check (app_private.can_manage_choir_finance() and recorded_by=(select auth.uid()));
create policy "Treasurer and leadership manage contributors" on public.contributors for all to authenticated
using (app_private.can_manage_choir_finance())
with check (app_private.can_manage_choir_finance());

create policy "Finance roles send payment reminders" on public.notifications for insert to authenticated
with check (app_private.can_manage_choir_finance() and kind='contribution');

-- Dedicated private storage for audio/sheet music and rulebook PDFs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('jericho-music','jericho-music',false,52428800,array['audio/mpeg','audio/mp4','audio/wav','audio/ogg','application/pdf','image/png','image/jpeg'])
on conflict (id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('jericho-rules','jericho-rules',false,20971520,array['application/pdf'])
on conflict (id) do nothing;
drop policy if exists "Music director uploads repertoire files" on storage.objects;
create policy "Music director uploads repertoire files" on storage.objects for insert to authenticated
with check (bucket_id='jericho-music' and app_private.member_has_any_role(array['music_director']));
create policy "Choir members read repertoire files" on storage.objects for select to authenticated
using (bucket_id='jericho-music' and app_private.member_has_any_role(array['manager','vice_chairperson','music_director','soprano_leader','alto_leader','tenor_leader','bass_leader','singer','chaplain']));
create policy "Music director deletes repertoire files" on storage.objects for delete to authenticated
using (bucket_id='jericho-music' and app_private.member_has_any_role(array['music_director']));
create policy "Rules editors upload rulebooks" on storage.objects for insert to authenticated
with check (bucket_id='jericho-rules' and app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
create policy "Members and visitors read rulebooks" on storage.objects for select to authenticated
using (bucket_id='jericho-rules' and (app_private.is_active_member() or app_private.member_is_visitor()));
create policy "Rules editors delete rulebooks" on storage.objects for delete to authenticated
using (bucket_id='jericho-rules' and app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
