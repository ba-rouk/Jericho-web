-- Keep public reads separate from signed-in album/member reads and leadership writes.
drop policy if exists "Anyone reads published public gallery photos" on public.gallery_photos;
drop policy if exists "Active members read published member gallery photos" on public.gallery_photos;
drop policy if exists "Visitors read published member gallery photos" on public.gallery_photos;
drop policy if exists "Publicity and leadership manage gallery photos" on public.gallery_photos;

create policy "Public gallery photos are readable"
on public.gallery_photos for select to anon
using (is_published and visibility='public');

create policy "Signed-in users read permitted gallery photos"
on public.gallery_photos for select to authenticated
using (
  (is_published and visibility='public')
  or (is_published and visibility='members' and (app_private.is_active_member() or app_private.member_is_visitor()))
  or app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media'])
);

create policy "Publicity and leadership upload gallery photos"
on public.gallery_photos for insert to authenticated
with check (
  app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media'])
  and uploaded_by=(select auth.uid())
);

create policy "Publicity and leadership update gallery photos"
on public.gallery_photos for update to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));

create policy "Publicity and leadership delete gallery photos"
on public.gallery_photos for delete to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));

create index if not exists gallery_photos_uploaded_by_idx
  on public.gallery_photos(uploaded_by);
create index if not exists gallery_albums_public_event_date_idx
  on public.gallery_albums(is_published, visibility, event_date desc, created_at desc);
