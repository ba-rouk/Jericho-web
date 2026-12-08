-- Role-aware choir messaging: approved-member directory, choir channels and visitor support.
create or replace function public.ensure_member_chat_channels()
returns void
language plpgsql
security definer
set search_path = public, app_private
as $$
declare
  v_user uuid := auth.uid();
  v_voice text;
  v_group uuid;
  v_role text;
  v_section_title text;
  v_member record;
begin
  if v_user is null or not exists (select 1 from public.profiles where id = v_user and member_status = 'active') then
    raise exception 'Approved choir membership is required.';
  end if;

  select a.voice_part into v_voice
  from public.member_applications a
  where a.user_id = v_user and a.status = 'approved'
  order by a.reviewed_at desc nulls last, a.created_at desc
  limit 1;

  select c.id into v_group from public.conversations c
  where c.conversation_type = 'group' and c.title = 'All Choir Members'
  order by c.created_at limit 1;
  if v_group is null then
    insert into public.conversations(title, conversation_type, created_by)
    values ('All Choir Members', 'group', v_user) returning id into v_group;
  end if;

  for v_member in
    select p.id,
      case when exists (
        select 1 from public.user_roles ur
        where ur.user_id = p.id and ur.role_name in ('soprano_leader','alto_leader','tenor_leader','bass_leader')
      ) then 'admin' else 'member' end as member_role
    from public.profiles p
    where p.member_status = 'active'
  loop
    insert into public.conversation_members(conversation_id,user_id,member_role)
    values (v_group,v_member.id,v_member.member_role)
    on conflict (conversation_id,user_id) do update set member_role = excluded.member_role;
  end loop;

  if v_voice in ('soprano','alto','tenor','bass') then
    v_section_title := initcap(v_voice) || ' Section';
    select c.id into v_group from public.conversations c
    where c.conversation_type = 'group' and c.title = v_section_title
    order by c.created_at limit 1;
    if v_group is null then
      insert into public.conversations(title, conversation_type, created_by)
      values (v_section_title, 'group', v_user) returning id into v_group;
    end if;

    for v_member in
      select p.id,
        case when exists (
          select 1 from public.user_roles ur
          where ur.user_id = p.id and ur.role_name = v_voice || '_leader'
        ) then 'admin' else 'member' end as member_role
      from public.profiles p
      where p.member_status = 'active'
        and exists (
          select 1 from public.member_applications a
          where a.user_id = p.id and a.status = 'approved' and a.voice_part = v_voice
        )
    loop
      insert into public.conversation_members(conversation_id,user_id,member_role)
      values (v_group,v_member.id,v_member.member_role)
      on conflict (conversation_id,user_id) do update set member_role = excluded.member_role;
    end loop;
  end if;
end;
$$;

create or replace function public.get_or_create_direct_conversation(p_other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public, app_private
as $$
declare
  v_user uuid := auth.uid();
  v_conversation uuid;
begin
  if v_user is null or p_other_user is null or p_other_user = v_user then
    raise exception 'Choose another approved member.';
  end if;
  if not exists (select 1 from public.profiles where id = v_user and member_status = 'active')
    or not exists (select 1 from public.profiles where id = p_other_user and member_status = 'active') then
    raise exception 'Direct messages are available to approved members only.';
  end if;

  select c.id into v_conversation
  from public.conversations c
  join public.conversation_members mine on mine.conversation_id = c.id and mine.user_id = v_user
  join public.conversation_members theirs on theirs.conversation_id = c.id and theirs.user_id = p_other_user
  where c.conversation_type = 'direct'
    and (select count(*) from public.conversation_members cm where cm.conversation_id = c.id) = 2
  order by c.updated_at desc
  limit 1;

  if v_conversation is null then
    insert into public.conversations(conversation_type, created_by)
    values ('direct',v_user) returning id into v_conversation;
    insert into public.conversation_members(conversation_id,user_id,member_role)
    values (v_conversation,v_user,'member'),(v_conversation,p_other_user,'member')
    on conflict do nothing;
  end if;
  return v_conversation;
end;
$$;

create or replace function public.get_or_create_choir_support_conversation()
returns uuid
language plpgsql
security definer
set search_path = public, app_private
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_conversation uuid;
begin
  if v_user is null then raise exception 'Sign in to contact the choir.'; end if;
  select member_status into v_status from public.profiles where id = v_user;
  if v_status not in ('visitor','pending') then
    raise exception 'This support inbox is for visitors and pending applicants.';
  end if;

  select id into v_conversation from public.conversations
  where created_by = v_user and conversation_type = 'committee' and title = 'Jericho Breakers'
  order by created_at limit 1;

  if v_conversation is null then
    insert into public.conversations(title,conversation_type,created_by)
    values ('Jericho Breakers','committee',v_user) returning id into v_conversation;
  end if;

  insert into public.conversation_members(conversation_id,user_id,member_role)
  values (v_conversation,v_user,'member')
  on conflict do nothing;

  insert into public.conversation_members(conversation_id,user_id,member_role)
  select v_conversation,ur.user_id,'admin'
  from public.user_roles ur
  join public.profiles p on p.id = ur.user_id and p.member_status = 'active'
  where ur.role_name in ('manager','vice_chairperson','secretary','publicity_media')
  on conflict do nothing;

  return v_conversation;
end;
$$;

grant execute on function public.ensure_member_chat_channels() to authenticated;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.get_or_create_choir_support_conversation() to authenticated;

drop policy if exists "Active conversation members send messages" on public.messages;
create policy "Approved members and visitor support can send messages"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and app_private.is_conversation_member(conversation_id)
  and (
    (
      app_private.is_active_member()
      and (
        exists (
          select 1 from public.conversations c
          where c.id = messages.conversation_id
            and c.conversation_type <> 'group'
        )
        or exists (
          select 1 from public.conversations c
          where c.id = messages.conversation_id
            and c.conversation_type = 'group'
            and c.title = 'All Choir Members'
        )
        or exists (
          select 1 from public.conversation_members cm
          where cm.conversation_id = messages.conversation_id
            and cm.user_id = (select auth.uid())
            and cm.member_role = 'admin'
        )
      )
    )
    or exists (
      select 1
      from public.conversations c
      join public.profiles p on p.id = (select auth.uid())
      where c.id = messages.conversation_id
        and c.conversation_type = 'committee'
        and c.title = 'Jericho Breakers'
        and p.member_status in ('visitor','pending')
    )
  )
);
