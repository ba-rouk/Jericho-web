-- Per-member read cursors for private chat unread counts.
alter table public.conversation_members
  add column if not exists last_read_at timestamptz not null default now();

create or replace function public.get_my_unread_message_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.messages m
  join public.conversation_members cm
    on cm.conversation_id = m.conversation_id
   and cm.user_id = (select auth.uid())
  where m.sender_id <> (select auth.uid())
    and m.deleted_at is null
    and m.created_at > cm.last_read_at;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.conversation_members
     set last_read_at = greatest(last_read_at, now())
   where conversation_id = p_conversation_id
     and user_id = (select auth.uid());
$$;

revoke all on function public.get_my_unread_message_count() from public;
revoke all on function public.mark_conversation_read(uuid) from public;
grant execute on function public.get_my_unread_message_count() to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
