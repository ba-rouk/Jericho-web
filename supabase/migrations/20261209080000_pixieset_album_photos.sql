-- Albums become first-class gallery collections; each photo is an independent row.
alter table public.gallery_albums
  add column if not exists event_date date;

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.gallery_albums(id) on delete cascade,
  media_url text not null,
  visibility text not null default 'public' check (visibility in ('public','members')),
  is_published boolean not null default true,
  sort_order integer not null default 0,
  uploaded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gallery_photos_album_media_unique unique (album_id, media_url)
);

create index if not exists gallery_photos_album_order_idx
  on public.gallery_photos(album_id, sort_order, created_at);

alter table public.gallery_photos enable row level security;
grant select on public.gallery_photos to anon, authenticated;
grant insert, update, delete on public.gallery_photos to authenticated;

drop policy if exists "Anyone reads published public gallery photos" on public.gallery_photos;
create policy "Anyone reads published public gallery photos"
on public.gallery_photos for select to anon, authenticated
using (is_published and visibility = 'public');

drop policy if exists "Active members read published member gallery photos" on public.gallery_photos;
create policy "Active members read published member gallery photos"
on public.gallery_photos for select to authenticated
using (is_published and visibility = 'members' and app_private.is_active_member());

drop policy if exists "Visitors read published member gallery photos" on public.gallery_photos;
create policy "Visitors read published member gallery photos"
on public.gallery_photos for select to authenticated
using (is_published and app_private.member_is_visitor());

drop policy if exists "Publicity and leadership manage gallery photos" on public.gallery_photos;
create policy "Publicity and leadership manage gallery photos"
on public.gallery_photos for all to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']))
with check (app_private.member_has_any_role(array['manager','vice_chairperson','publicity_media']));

-- Move the existing album images into the independent-photo model without
-- changing their Storage object paths. The old table is retained for rollback.
insert into public.gallery_photos
  (album_id, media_url, visibility, is_published, sort_order, uploaded_by, created_at)
select
  album_id, media_url, visibility, is_published, sort_order, uploaded_by, created_at
from public.gallery_items
where album_id is not null
  and media_type = 'image'
on conflict (album_id, media_url) do nothing;

-- Keep existing albums' cover paths where available; otherwise use their first photo.
update public.gallery_albums album
set cover_url = first_photo.media_url
from (
  select distinct on (album_id) album_id, media_url
  from public.gallery_photos
  order by album_id, sort_order asc, created_at asc
) first_photo
where album.id = first_photo.album_id
  and album.cover_url is null;

-- Seed the concert album. Its images are not copied from the inaccessible Pixieset
-- page; a member can import direct image URLs or upload the downloaded originals.
insert into public.gallery_albums
  (title, description, visibility, is_published, published_at, event_date, created_by)
select
  'JERICHO BREAKERS MINISTRIES YESU ARAKIZA LIVE CONCERT',
  '',
  'public',
  true,
  now(),
  date '2026-05-16',
  profile.id
from public.profiles profile
where lower(profile.email) = 'jerichobreakersrw@gmail.com'
  and profile.member_status = 'active'
  and not exists (
    select 1 from public.gallery_albums existing
    where lower(existing.title) = lower('JERICHO BREAKERS MINISTRIES YESU ARAKIZA LIVE CONCERT')
  );
