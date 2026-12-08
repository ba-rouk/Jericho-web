-- Tighten write checks and add storage policies for the member workspace.
drop policy if exists "Committee uploads member gallery images" on storage.objects;
drop policy if exists "Committee uploads public gallery images" on storage.objects;
drop policy if exists "Committee updates member gallery images" on storage.objects;
drop policy if exists "Committee updates public gallery images" on storage.objects;
drop policy if exists "Committee deletes member gallery images" on storage.objects;
drop policy if exists "Committee deletes public gallery images" on storage.objects;
drop policy if exists "Choir director manages repertoire" on public.choir_songs;
create policy "Music director creates repertoire" on public.choir_songs for insert to authenticated
with check (app_private.member_has_any_role(array['music_director']) and created_by=(select auth.uid()));
create policy "Music director edits repertoire" on public.choir_songs for update to authenticated
using (app_private.member_has_any_role(array['music_director']))
with check (app_private.member_has_any_role(array['music_director']));
create policy "Music director deletes repertoire" on public.choir_songs for delete to authenticated
using (app_private.member_has_any_role(array['music_director']));

drop policy if exists "Choir director manages rehearsal schedule" on public.rehearsals;
create policy "Music director creates rehearsals" on public.rehearsals for insert to authenticated
with check (app_private.member_has_any_role(array['music_director']) and created_by=(select auth.uid()));
create policy "Music director edits rehearsals" on public.rehearsals for update to authenticated
using (app_private.member_has_any_role(array['music_director']))
with check (app_private.member_has_any_role(array['music_director']));
create policy "Music director deletes rehearsals" on public.rehearsals for delete to authenticated
using (app_private.member_has_any_role(array['music_director']));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('jericho-avatars','jericho-avatars',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
create policy "Public profile avatars are readable" on storage.objects for select to anon,authenticated
using (bucket_id='jericho-avatars');
create policy "Members upload own profile avatar" on storage.objects for insert to authenticated
with check (bucket_id='jericho-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Members update own profile avatar" on storage.objects for update to authenticated
using (bucket_id='jericho-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='jericho-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Members delete own profile avatar" on storage.objects for delete to authenticated
using (bucket_id='jericho-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy "Publicity uploads choir gallery media" on storage.objects for insert to authenticated
with check (bucket_id in ('jericho-public-gallery','jericho-member-gallery') and app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));
create policy "Publicity deletes choir gallery media" on storage.objects for delete to authenticated
using (bucket_id in ('jericho-public-gallery','jericho-member-gallery') and app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));
