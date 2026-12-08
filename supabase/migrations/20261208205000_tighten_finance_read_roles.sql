drop policy if exists "Finance roles read contribution campaigns" on public.contribution_campaigns;
create policy "Finance roles read contribution campaigns" on public.contribution_campaigns for select to authenticated
using (app_private.can_manage_choir_finance());

drop policy if exists "Finance roles and contributor read payments" on public.contribution_payments;
create policy "Finance roles and contributor read payments" on public.contribution_payments for select to authenticated
using (app_private.can_manage_choir_finance());

drop policy if exists "Finance roles and contributor read own record" on public.contributors;
create policy "Finance roles and contributor read own record" on public.contributors for select to authenticated
using (app_private.can_manage_choir_finance());
