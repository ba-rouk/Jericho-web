-- Restore the authenticated table privileges needed by the member directory.
-- RLS remains the row-level authorization boundary.
grant select, update, delete on table public.profiles to authenticated;

drop policy if exists "Leadership can read member profiles" on public.profiles;
create policy "Leadership can read member profiles"
on public.profiles for select to authenticated
using (
  app_private.member_has_any_role(array['manager','vice_chairperson','secretary','chaplain'])
);

drop policy if exists "Leadership can delete member profiles" on public.profiles;
create policy "Leadership can delete member profiles"
on public.profiles for delete to authenticated
using (
  id <> (select auth.uid())
  and app_private.can_edit_member_directory()
  and (
    app_private.member_has_any_role(array['manager'])
    or not exists (
      select 1 from public.user_roles target_role
      where target_role.user_id = profiles.id
        and target_role.role_name = 'manager'
    )
  )
);

-- Keep profile reads for the owner and active members, while explicitly allowing
-- the authorized directory leadership roles even if a member is not active.
drop policy if exists "Profiles visible to owner and active members" on public.profiles;
create policy "Profiles visible to owner active members and leadership"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or app_private.is_active_member()
  or app_private.member_has_any_role(array['manager','vice_chairperson','secretary','chaplain'])
);
