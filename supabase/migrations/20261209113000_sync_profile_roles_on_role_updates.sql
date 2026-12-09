-- Keep profiles.roles in sync for every user_roles mutation, including row updates.
create or replace function app_private.sync_profile_roles_from_user_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    update public.profiles
       set roles = app_private.profile_roles_for_user(old.user_id)
     where id = old.user_id;
  end if;

  v_user_id := case when tg_op = 'DELETE' then old.user_id else new.user_id end;

  update public.profiles
     set roles = app_private.profile_roles_for_user(v_user_id)
   where id = v_user_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists user_roles_sync_profile_roles on public.user_roles;
create trigger user_roles_sync_profile_roles
after insert or update or delete on public.user_roles
for each row execute function app_private.sync_profile_roles_from_user_roles();

update public.profiles p
   set roles = app_private.profile_roles_for_user(p.id)
 where p.roles is distinct from app_private.profile_roles_for_user(p.id);
