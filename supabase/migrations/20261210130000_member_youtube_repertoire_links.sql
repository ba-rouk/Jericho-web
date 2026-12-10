-- Allow approved members to submit YouTube-only repertoire entries.
alter table public.choir_songs
  add column if not exists youtube_url text;

-- Preserve full repertoire management for the Music Director while allowing
-- any approved member to contribute a YouTube link for the shared song library.
drop policy if exists "Music director creates repertoire" on public.choir_songs;
drop policy if exists "Music director creates full repertoire" on public.choir_songs;
drop policy if exists "Active members submit YouTube songs" on public.choir_songs;

create policy "Music director creates full repertoire"
on public.choir_songs for insert to authenticated
with check (
  app_private.member_has_any_role(array['music_director'])
  and created_by = (select auth.uid())
);

create policy "Active members submit YouTube songs"
on public.choir_songs for insert to authenticated
with check (
  app_private.is_active_member()
  and created_by = (select auth.uid())
  and youtube_url is not null
  and length(btrim(youtube_url)) > 0
  and youtube_url ~* '^https?://(www\\.)?(m\\.|music\\.)?(youtube\\.com|youtu\\.be|youtube-nocookie\\.com)(/|\\?|$)'
  and audio_path is null
  and sheet_path is null
);
