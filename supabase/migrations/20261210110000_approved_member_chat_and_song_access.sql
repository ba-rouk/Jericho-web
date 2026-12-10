-- Give every approved choir member read access to the shared repertoire,
-- keep song uploads restricted to the music director, and enable live direct messages.

drop policy if exists "Choir songs readable by assigned choir roles" on public.choir_songs;
create policy "Approved members read choir repertoire"
on public.choir_songs for select to authenticated
using (app_private.is_active_member());

drop policy if exists "Choir members read repertoire files" on storage.objects;
create policy "Approved members read repertoire files"
on storage.objects for select to authenticated
using (bucket_id = 'jericho-music' and app_private.is_active_member());

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
