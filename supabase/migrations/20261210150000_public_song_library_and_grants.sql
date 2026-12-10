-- Make repertoire CRUD available through PostgREST while keeping row access
-- constrained by the existing choir_songs RLS policies.
grant select, insert, update, delete on table public.choir_songs to authenticated;

-- Expose only non-sensitive song metadata on the public Songs page. This
-- owner-rights view intentionally omits private Storage object paths and IDs.
create or replace view public.public_choir_songs
with (security_barrier = true)
as
select id, title, musical_key, tempo, voice_notes, lyrics, youtube_url, created_at
from public.choir_songs;

grant select on public.public_choir_songs to anon, authenticated;
comment on view public.public_choir_songs is
  'Public-safe repertoire projection; excludes private audio and sheet Storage paths.';
