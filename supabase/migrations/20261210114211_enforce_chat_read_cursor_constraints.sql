-- Normalize an existing read cursor column when it predates the unread badge.
update public.conversation_members
set last_read_at = now()
where last_read_at is null;

alter table public.conversation_members
  alter column last_read_at set default now(),
  alter column last_read_at set not null;
