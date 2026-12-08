create policy "Visitors read published choir events" on public.events for select to authenticated
using (status='published' and app_private.member_is_visitor());

create policy "Visitors read published member gallery albums" on public.gallery_albums for select to authenticated
using (is_published and app_private.member_is_visitor());
create policy "Visitors read published member gallery items" on public.gallery_items for select to authenticated
using (is_published and app_private.member_is_visitor());

create policy "Visitors read member gallery media" on storage.objects for select to authenticated
using (bucket_id='jericho-member-gallery' and app_private.member_is_visitor());
