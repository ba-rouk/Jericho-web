-- Public membership rules, leadership review permissions, and event poster storage.
alter table public.choir_rules
  add column if not exists is_active boolean not null default true,
  add column if not exists sort_order integer not null default 0;

grant select on table public.choir_rules to anon, authenticated;
grant insert, update, delete on table public.choir_rules to authenticated;
grant select, insert, update on table public.member_applications to authenticated;
grant select, insert, delete on table public.user_roles to authenticated;

alter table public.choir_rules enable row level security;
alter table public.member_applications enable row level security;
alter table public.user_roles enable row level security;

-- Public applicants must be able to read the currently active checklist.
-- Rule editors can also see inactive rules in the member dashboard.
drop policy if exists "Choir rules readable by members and visitors" on public.choir_rules;
drop policy if exists "Public reads active choir rules" on public.choir_rules;
drop policy if exists "Rules editors read all choir rules" on public.choir_rules;
create policy "Public reads active choir rules"
on public.choir_rules for select to anon, authenticated
using (is_active);
create policy "Rules editors read all choir rules"
on public.choir_rules for select to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));

drop policy if exists "Secretary and leadership create choir rules" on public.choir_rules;
drop policy if exists "Secretary and leadership edit choir rules" on public.choir_rules;
drop policy if exists "Secretary and leadership delete choir rules" on public.choir_rules;
create policy "Secretary and leadership create choir rules"
on public.choir_rules for insert to authenticated
with check (
  app_private.member_has_any_role(array['manager','vice_chairperson','secretary'])
  and created_by = (select auth.uid())
);
create policy "Secretary and leadership edit choir rules"
on public.choir_rules for update to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
create policy "Secretary and leadership delete choir rules"
on public.choir_rules for delete to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));

-- Secretaries can now review the application row associated with a Visitor/Pending profile.
drop policy if exists "Directory leaders read pending member applications" on public.member_applications;
drop policy if exists "Directory leaders review membership applications" on public.member_applications;
create policy "Directory leaders read pending member applications"
on public.member_applications for select to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
create policy "Directory leaders review membership applications"
on public.member_applications for update to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));

-- Seed the editable checklist once so applications remain usable immediately
-- on installations where the choir rules table is currently empty.
with starter_rules(sort_order,title,body) as (
  values
    (1,'Be on time','Arrive early enough to settle, warm up and be ready when rehearsal or an event begins.'),
    (2,'Come prepared','Learn assigned music, bring required materials and practise your part before rehearsals.'),
    (3,'Listen to the director','Follow musical direction, rehearsal instructions and agreed choir arrangements.'),
    (4,'Phones on silent','Keep phones silent and avoid distractions during rehearsals, worship and performances.'),
    (5,'Dress code','Follow the agreed dress code for services, performances, travel and official choir activities.'),
    (6,'Look after your voice','Warm up appropriately, stay hydrated, rest when needed and communicate vocal strain.'),
    (7,'Respect one another','Treat every member with dignity; welcome differences and resolve disagreements respectfully.'),
    (8,'Pay contributions on time','Meet agreed choir contributions by deadlines or communicate privately if support is needed.'),
    (9,'Read announcements','Check official choir announcements regularly and respond when a reply is requested.'),
    (10,'Represent the choir well','Act responsibly and respectfully when wearing the choir identity or representing the group.')
),
manager as (
  select ur.user_id
  from public.user_roles ur
  join public.profiles p on p.id=ur.user_id and p.member_status='active'
  where ur.role_name='manager'
  order by ur.assigned_at asc
  limit 1
)
insert into public.choir_rules(title,body,created_by,is_active,sort_order)
select starter_rules.title,starter_rules.body,manager.user_id,true,starter_rules.sort_order
from starter_rules cross join manager
where not exists (select 1 from public.choir_rules);

-- Public event posters are delivered from a dedicated public bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'jericho-event-covers',
  'jericho-event-covers',
  true,
  12582912,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Event officers upload event covers" on storage.objects;
drop policy if exists "Event officers update event covers" on storage.objects;
drop policy if exists "Event officers delete event covers" on storage.objects;
create policy "Event officers upload event covers"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'jericho-event-covers'
  and app_private.member_has_any_role(array['manager','vice_chairperson','events_logistics'])
);
create policy "Event officers update event covers"
on storage.objects for update to authenticated
using (
  bucket_id = 'jericho-event-covers'
  and app_private.member_has_any_role(array['manager','vice_chairperson','events_logistics'])
)
with check (
  bucket_id = 'jericho-event-covers'
  and app_private.member_has_any_role(array['manager','vice_chairperson','events_logistics'])
);
create policy "Event officers delete event covers"
on storage.objects for delete to authenticated
using (
  bucket_id = 'jericho-event-covers'
  and app_private.member_has_any_role(array['manager','vice_chairperson','events_logistics'])
);

-- Keep private rulebook PDFs writable only by rule editors, with signed reads
-- available to members/visitors in the authenticated workspace.
drop policy if exists "Rules editors upload rulebooks" on storage.objects;
drop policy if exists "Rules editors update rulebooks" on storage.objects;
drop policy if exists "Members and visitors read rulebooks" on storage.objects;
drop policy if exists "Rules editors delete rulebooks" on storage.objects;
create policy "Rules editors upload rulebooks"
on storage.objects for insert to authenticated
with check (bucket_id='jericho-rules' and app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
create policy "Rules editors update rulebooks"
on storage.objects for update to authenticated
using (bucket_id='jericho-rules' and app_private.member_has_any_role(array['manager','vice_chairperson','secretary']))
with check (bucket_id='jericho-rules' and app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));
create policy "Members and visitors read rulebooks"
on storage.objects for select to authenticated
using (bucket_id='jericho-rules' and (app_private.is_active_member() or app_private.member_is_visitor()));
create policy "Rules editors delete rulebooks"
on storage.objects for delete to authenticated
using (bucket_id='jericho-rules' and app_private.member_has_any_role(array['manager','vice_chairperson','secretary']));

create index if not exists choir_rules_active_order_idx
on public.choir_rules (is_active, sort_order, created_at);
