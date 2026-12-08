create policy "Chairpersons read member applications" on public.member_applications for select to authenticated
using (app_private.member_has_any_role(array['manager','vice_chairperson']));