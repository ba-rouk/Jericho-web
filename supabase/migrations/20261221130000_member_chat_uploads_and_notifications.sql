-- Jericho Breakers: light member UI data, direct-chat summaries, uploads and automatic notifications.
-- This migration is additive and safe to re-run.

alter table public.profiles
  add column if not exists avatar_thumb_url text;

alter table public.notifications
  add column if not exists actor_id uuid references public.profiles(id) on delete set null,
  add column if not exists actor_name text,
  add column if not exists link_url text,
  add column if not exists dedupe_key text;

alter table public.notifications
  drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
  check (kind = any (array[
    'announcement','event','contribution','system','chat','application','media'
  ]::text[]));

create unique index if not exists notifications_recipient_dedupe_key_uidx
  on public.notifications(recipient_id, dedupe_key)
  where dedupe_key is not null;

-- Only the service role writes originals; they are never exposed in public buckets.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('jericho-image-originals','jericho-image-originals',false,52428800,array['application/octet-stream'])
on conflict (id) do update
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array['application/octet-stream'];

-- New image uploads are decoded and written as WebP by the authenticated server route.
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/webp']
where id in (
  'jericho-avatars',
  'jericho-public-gallery',
  'jericho-member-gallery',
  'jericho-event-covers'
);

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = null
where id = 'jericho-music';

-- A single notification trigger supports events, announcements, gallery images,
-- audio uploads and repertoire documents. It excludes the author and creates one
-- row per recipient/content item. The Realtime publication delivers foreground updates.
create or replace function app_private.notify_member_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_actor uuid;
  v_item_id uuid;
  v_title text;
  v_body text;
  v_kind text := 'media';
  v_link text := '/gallery';
  v_related_table text := tg_table_name;
  v_dedupe text;
  v_media_path text;
  v_actor_name text;
  v_status text;
begin
  v_item_id := nullif(v_row->>'id','')::uuid;
  v_actor := coalesce(
    auth.uid(),
    nullif(v_row->>'updated_by','')::uuid,
    nullif(v_row->>'created_by','')::uuid,
    nullif(v_row->>'uploaded_by','')::uuid
  );

  if tg_table_name in ('events','announcements') then
    v_status := v_row->>'status';
    if v_status is distinct from 'published' then
      return new;
    end if;
    if tg_op = 'UPDATE' and (to_jsonb(old)->>'status') is not distinct from v_status then
      return new;
    end if;

    if tg_table_name = 'events' then
      v_kind := 'event';
      v_title := 'New choir event: ' || coalesce(nullif(v_row->>'title',''),'Jericho Breakers event');
      v_body := coalesce(nullif(v_row->>'description',''),'A new choir event has been published.');
      if nullif(v_row->>'location','') is not null then
        v_body := v_body || ' Location: ' || (v_row->>'location');
      end if;
      if nullif(v_row->>'starts_at','') is not null then
        v_body := v_body || ' Starts: ' || to_char((v_row->>'starts_at')::timestamptz at time zone 'UTC','DD Mon YYYY, HH24:MI') || ' UTC.';
      end if;
      v_link := '/events';
      v_dedupe := 'event:' || v_item_id::text;
    else
      v_kind := 'announcement';
      v_title := 'New choir announcement: ' || coalesce(nullif(v_row->>'title',''),'Jericho Breakers update');
      v_body := coalesce(nullif(v_row->>'body',''),'A new choir announcement has been published.');
      v_link := '/member/announcements';
      v_dedupe := 'announcement:' || v_item_id::text;
    end if;
  elsif tg_table_name in ('gallery_photos','gallery_items') then
    if tg_op = 'UPDATE' and (to_jsonb(old)->>'media_url') is not distinct from (v_row->>'media_url') then
      return new;
    end if;
    if coalesce((v_row->>'is_published')::boolean,false) is not true then
      return new;
    end if;
    v_media_path := coalesce(v_row->>'media_url','');
    if v_media_path = '' then return new; end if;
    v_title := 'New choir gallery photo';
    v_body := coalesce(nullif(v_row->>'caption',''),nullif(v_row->>'title',''),'A new photo was added to the choir gallery.');
    v_link := '/gallery';
    v_dedupe := 'gallery:' || md5(coalesce(v_row->>'visibility','public') || ':' || v_media_path);
  elsif tg_table_name = 'choir_rules' then
    if nullif(v_row->>'pdf_path','') is null then return new; end if;
    if tg_op = 'UPDATE' and (to_jsonb(old)->>'pdf_path') is not distinct from (v_row->>'pdf_path') then
      return new;
    end if;
    v_title := 'New choir document: ' || coalesce(nullif(v_row->>'title',''),'Choir document');
    v_body := 'A new choir document has been uploaded to the member area.';
    v_link := '/member/rules';
    v_dedupe := 'document:' || v_item_id::text || ':' || md5(v_row->>'pdf_path');
  elsif tg_table_name = 'choir_songs' then
    if nullif(v_row->>'audio_path','') is null and nullif(v_row->>'sheet_path','') is null then
      return new;
    end if;
    if tg_op = 'UPDATE'
       and (to_jsonb(old)->>'audio_path') is not distinct from (v_row->>'audio_path')
       and (to_jsonb(old)->>'sheet_path') is not distinct from (v_row->>'sheet_path') then
      return new;
    end if;
    v_title := 'New choir repertoire upload: ' || coalesce(nullif(v_row->>'title',''),'Choir material');
    v_body := case
      when nullif(v_row->>'audio_path','') is not null and nullif(v_row->>'sheet_path','') is not null then 'New audio and sheet music were added.'
      when nullif(v_row->>'audio_path','') is not null then 'New audio was added to the choir repertoire.'
      else 'New sheet music or a repertoire document was added.'
    end;
    v_link := '/songs';
    v_dedupe := 'repertoire:' || v_item_id::text || ':' || md5(coalesce(v_row->>'audio_path','') || ':' || coalesce(v_row->>'sheet_path',''));
  else
    return new;
  end if;

  if v_actor is not null then
    select p.full_name into v_actor_name
    from public.profiles p
    where p.id = v_actor;
  end if;

  insert into public.notifications
    (recipient_id,title,body,kind,related_table,related_id,actor_id,actor_name,link_url,dedupe_key)
  select
    p.id,
    left(v_title,180),
    left(v_body,260),
    v_kind,
    v_related_table,
    v_item_id,
    v_actor,
    coalesce(nullif(v_actor_name,''),'Choir team'),
    v_link,
    v_dedupe
  from public.profiles p
  where p.member_status in ('active','visitor','pending')
    and (v_actor is null or p.id <> v_actor)
  on conflict (recipient_id,dedupe_key)
    where dedupe_key is not null
    do nothing;

  return new;
end;
$$;

drop trigger if exists events_notify_active_members on public.events;
create trigger events_notify_active_members
after insert or update of status on public.events
for each row execute function app_private.notify_member_content();

drop trigger if exists announcements_notify_active_members on public.announcements;
create trigger announcements_notify_active_members
after insert or update of status on public.announcements
for each row execute function app_private.notify_member_content();

drop trigger if exists gallery_photos_notify_members on public.gallery_photos;
create trigger gallery_photos_notify_members
after insert or update of media_url on public.gallery_photos
for each row execute function app_private.notify_member_content();

drop trigger if exists gallery_items_notify_members on public.gallery_items;
create trigger gallery_items_notify_members
after insert or update of media_url on public.gallery_items
for each row execute function app_private.notify_member_content();

drop trigger if exists choir_rules_notify_members on public.choir_rules;
create trigger choir_rules_notify_members
after insert or update of pdf_path on public.choir_rules
for each row execute function app_private.notify_member_content();

drop trigger if exists choir_songs_notify_members on public.choir_songs;
create trigger choir_songs_notify_members
after insert or update of audio_path,sheet_path on public.choir_songs
for each row execute function app_private.notify_member_content();

revoke all on function app_private.notify_member_content() from public;

-- Returns every approved member, including those with no existing conversation.
-- Conversation content is exposed only for a direct chat that includes auth.uid().
create or replace function public.get_member_direct_chat_list()
returns table (
  other_user_id uuid,
  full_name text,
  avatar_url text,
  avatar_thumb_url text,
  voice_part text,
  conversation_id uuid,
  latest_message_text text,
  latest_message_at timestamptz,
  unread_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sign in to view member conversations.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user and p.member_status = 'active'
  ) then
    raise exception 'Approved membership is required to use member chat.';
  end if;

  return query
  select
    p.id,
    coalesce(nullif(p.full_name,''),'Choir member'),
    p.avatar_url,
    p.avatar_thumb_url,
    p.voice_part,
    convo.id,
    case
      when latest.id is null then null
      when latest.message_type = 'image' then 'Photo'
      when latest.message_type = 'audio' then 'Audio'
      when latest.message_type = 'video' then 'Video'
      when latest.message_type = 'file' then 'File'
      when latest.message_type = 'system' then 'Choir update'
      else coalesce(latest.body,'Message')
    end,
    latest.created_at,
    coalesce(unread.total,0)::bigint
  from public.profiles p
  left join lateral (
    select c.id, mine.last_read_at
    from public.conversations c
    join public.conversation_members mine
      on mine.conversation_id = c.id and mine.user_id = v_user
    join public.conversation_members theirs
      on theirs.conversation_id = c.id and theirs.user_id = p.id
    where c.conversation_type = 'direct'
    order by c.updated_at desc, c.created_at desc
    limit 1
  ) convo on true
  left join lateral (
    select m.id,m.body,m.message_type,m.created_at
    from public.messages m
    where m.conversation_id = convo.id
      and m.deleted_at is null
    order by m.created_at desc
    limit 1
  ) latest on true
  left join lateral (
    select count(*) as total
    from public.messages m
    where m.conversation_id = convo.id
      and m.sender_id <> v_user
      and m.deleted_at is null
      and m.created_at > coalesce(convo.last_read_at,'-infinity'::timestamptz)
  ) unread on true
  where p.member_status = 'active'
    and p.id <> v_user
  order by latest.created_at desc nulls last, lower(coalesce(p.full_name,'')) asc;
end;
$$;

revoke all on function public.get_member_direct_chat_list() from public;
grant execute on function public.get_member_direct_chat_list() to authenticated;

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
