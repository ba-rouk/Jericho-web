create or replace function app_private.apply_membership_review()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if old.status is distinct from new.status and new.status = 'approved' then
    if new.approved_role = 'manager' and not app_private.has_role('manager') then
      raise exception 'Only the chairperson can assign the chairperson role'
        using errcode = '42501';
    end if;

    update public.profiles
      set member_status = 'active'
      where id = new.user_id;

    insert into public.user_roles (user_id, role_name, assigned_by)
    values (new.user_id, new.approved_role, coalesce(new.reviewed_by, (select auth.uid())))
    on conflict (user_id, role_name) do nothing;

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
