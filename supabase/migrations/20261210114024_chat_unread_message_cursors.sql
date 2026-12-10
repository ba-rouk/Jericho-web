-- Per-member read cursors for direct-message unread counts.
alter table public.conversation_members
  add column if not exists last_read_at timestamptz not null default now();

-- RLS already permits a member to read only their own conversation messages
-- and conversation membership rows. Keep this count function SECURITY INVOKER.
create or replace function public.get_my_unread_message_count()
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::integer
  from public.messages m
  join public.conversation_members cm
    on cm.conversation_id = m.conversation_id
   and cm.user_id = (select auth.uid())
  where (select auth.uid()) is not null
    and m.sender_id <> (select auth.uid())
    and m.deleted_at is null
    and m.created_at > cm.last_read_at;
$$;

-- Only the internal updater needs SECURITY DEFINER because members do not
-- have direct UPDATE access to conversation_members. It is in app_private,
-- verifies the caller's identity, and can update only that caller's cursor.
create or replace function app_private.mark_conversation_read_internal(
  p_conversation_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_user_id is null or p_user_id <> auth.uid() then
    raise exception 'Authenticated conversation membership is required.';
  end if;

  update public.conversation_members
     set last_read_at = greatest(last_read_at, now())
   where conversation_id = p_conversation_id
     and user_id = p_user_id;

  if not found then
    raise exception 'Conversation membership was not found.';
  end if;
end;
$$;

-- Public RPC wrapper runs as invoker and delegates to the guarded private
-- function. The app_private schema is not exposed through the Data API.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security invoker
set search_path = public, app_private, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to mark a conversation as read.';
  end if;
  perform app_private.mark_conversation_read_internal(p_conversation_id, auth.uid());
end;
$$;

revoke all on function public.get_my_unread_message_count() from public;
revoke all on function public.mark_conversation_read(uuid) from public;
revoke all on function app_private.mark_conversation_read_internal(uuid, uuid) from public;
grant execute on function public.get_my_unread_message_count() to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant usage on schema app_private to authenticated;
grant execute on function app_private.mark_conversation_read_internal(uuid, uuid) to authenticated;
