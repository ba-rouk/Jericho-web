-- Store all assigned choir roles as a synchronized profile array while keeping
-- user_roles as the permission source of truth.
alter table public.profiles
  add column if not exists roles text[] not null default '{}'::text[];

alter table public.member_applications
  add column if not exists approved_roles text[] not null default array['singer']::text[];

update public.profiles p
set roles = coalesce((
  select array_agg(ur.role_name order by ur.role_name)
  from public.user_roles ur
  where ur.user_id = p.id
), '{}'::text[]);

create or replace function app_private.profile_roles_for_user(p_user_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(ur.role_name order by ur.role_name), '{}'::text[])
  from public.user_roles ur
  where ur.user_id = p_user_id;
$$;

create or replace function app_private.sync_profile_roles_from_user_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  v_user_id := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
  update public.profiles
  set roles = app_private.profile_roles_for_user(v_user_id)
  where id = v_user_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists user_roles_sync_profile_roles on public.user_roles;
create trigger user_roles_sync_profile_roles
after insert or delete on public.user_roles
for each row execute function app_private.sync_profile_roles_from_user_roles();

-- Do not let profile owners or directory editors forge the display array.
-- The array must always match the actual role-assignment rows.
drop policy if exists "Users update only their own profile" on public.profiles;
create policy "Users update only their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (
  id = (select auth.uid())
  and roles = app_private.profile_roles_for_user(id)
);

drop policy if exists "Directory editors update member profiles" on public.profiles;
create policy "Directory editors update member profiles"
on public.profiles for update to authenticated
using (
  app_private.can_edit_member_directory()
  and (
    app_private.member_has_any_role(array['manager']::text[])
    or not exists (
      select 1 from public.user_roles target_role
      where target_role.user_id = profiles.id
        and target_role.role_name = 'manager'
    )
  )
)
with check (
  app_private.can_edit_member_directory()
  and (
    app_private.member_has_any_role(array['manager']::text[])
    or not exists (
      select 1 from public.user_roles target_role
      where target_role.user_id = profiles.id
        and target_role.role_name = 'manager'
    )
  )
  and roles = app_private.profile_roles_for_user(id)
);

-- Approvals accept multiple role choices. The existing approved_role column
-- remains synchronized for older screens/integrations.
create or replace function app_private.apply_membership_review()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  selected_roles text[];
begin
  if old.status is distinct from new.status and new.status = 'approved' then
    select coalesce(array_agg(distinct role_name order by role_name), '{}'::text[])
      into selected_roles
    from unnest(coalesce(new.approved_roles, array[new.approved_role]::text[])) as chosen(role_name)
    where nullif(btrim(role_name), '') is not null;

    if coalesce(cardinality(selected_roles), 0) = 0 then
      raise exception 'Select at least one choir role'
        using errcode = '22023';
    end if;

    if exists (
      select 1 from unnest(selected_roles) as chosen(role_name)
      where not exists (
        select 1 from public.choir_roles cr where cr.role_name = chosen.role_name
      )
    ) then
      raise exception 'One or more selected choir roles are invalid'
        using errcode = '22023';
    end if;

    if 'manager' = any(selected_roles) and not app_private.has_role('manager') then
      raise exception 'Only the chairperson can assign the chairperson role'
        using errcode = '42501';
    end if;

    if exists (
      select 1 from public.user_roles existing
      where existing.user_id = new.user_id and existing.role_name = 'manager'
    ) and not app_private.has_role('manager') and not ('manager' = any(selected_roles)) then
      raise exception 'Only the chairperson can remove the chairperson role'
        using errcode = '42501';
    end if;

    update public.profiles
      set member_status = 'active'
      where id = new.user_id;

    delete from public.user_roles
      where user_id = new.user_id;

    insert into public.user_roles (user_id, role_name, assigned_by)
    select new.user_id, chosen.role_name, coalesce(new.reviewed_by, (select auth.uid()))
    from unnest(selected_roles) as chosen(role_name)
    on conflict (user_id, role_name) do nothing;

    new.approved_roles := selected_roles;
    new.approved_role := selected_roles[1];
    new.reviewed_at = coalesce(new.reviewed_at, now());
    new.reviewed_by = coalesce(new.reviewed_by, (select auth.uid()));
  elsif old.status is distinct from new.status and new.status = 'rejected' then
    update public.profiles
      set member_status = case
        when exists (
          select 1 from public.member_applications ma
          where ma.user_id = new.user_id and ma.id <> new.id and ma.status = 'approved'
        ) then 'active'
        else 'visitor'
      end
      where id = new.user_id;
    new.reviewed_at = coalesce(new.reviewed_at, now());
    new.reviewed_by = coalesce(new.reviewed_by, (select auth.uid()));
  end if;
  return new;
end;
$function$;

create index if not exists profiles_roles_gin_idx on public.profiles using gin (roles);
