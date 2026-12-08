create or replace function public.get_member_voice_parts(p_user_ids uuid[])
returns table(user_id uuid, voice_part text)
language sql
security definer
set search_path = public, app_private
as $$
  select distinct on (a.user_id) a.user_id, a.voice_part
  from public.member_applications a
  join public.profiles p on p.id = a.user_id and p.member_status = 'active'
  where a.user_id = any(coalesce(p_user_ids, array[]::uuid[]))
    and a.status = 'approved'
    and app_private.is_active_member()
  order by a.user_id, a.reviewed_at desc nulls last, a.created_at desc;
$$;
grant execute on function public.get_member_voice_parts(uuid[]) to authenticated;

create or replace function app_private.add_leader_to_visitor_support_conversations()
returns trigger
language plpgsql
security definer
set search_path = public, app_private
as $$
begin
  if new.role_name in ('manager','vice_chairperson','secretary','publicity_media')
    and exists (select 1 from public.profiles p where p.id = new.user_id and p.member_status = 'active') then
    insert into public.conversation_members(conversation_id,user_id,member_role)
    select c.id,new.user_id,'admin'
    from public.conversations c
    where c.conversation_type = 'committee'
      and c.title = 'Jericho Breakers'
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists add_leader_to_visitor_support_conversations on public.user_roles;
create trigger add_leader_to_visitor_support_conversations
after insert or update of role_name on public.user_roles
for each row execute function app_private.add_leader_to_visitor_support_conversations();
