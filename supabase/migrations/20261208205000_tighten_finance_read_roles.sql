drop policy if exists "Finance roles read contribution campaigns" on public.contribution_campaigns;
create policy "Finance roles read contribution campaigns" on public.contribution_campaigns for select to authenticated
using (app_private.can_manage_choir_finance() or (visibility='members' and app_private.is_active_member()));

drop policy if exists "Finance roles and contributor read payments" on public.contribution_payments;
create policy "Finance roles and contributor read payments" on public.contribution_payments for select to authenticated
using (
 app_private.can_manage_choir_finance()
 or exists(select 1 from public.contributors c where c.id=contributor_id and c.profile_id=(select auth.uid()))
);

drop policy if exists "Finance roles and contributor read own record" on public.contributors;
create policy "Finance roles and contributor read own record" on public.contributors for select to authenticated
using (app_private.can_manage_choir_finance() or profile_id=(select auth.uid()));
