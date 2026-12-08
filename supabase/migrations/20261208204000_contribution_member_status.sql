create table if not exists public.contribution_member_status (
 campaign_id uuid not null references public.contribution_campaigns(id) on delete cascade,
 contributor_id uuid not null references public.contributors(id) on delete cascade,
 status text not null default 'unpaid' check (status in ('paid','unpaid')),
 amount_paid numeric not null default 0 check (amount_paid>=0),
 notes text not null default '',
 updated_by uuid references public.profiles(id),
 updated_at timestamptz not null default now(),
 primary key(campaign_id,contributor_id)
);
alter table public.contribution_member_status enable row level security;
create policy "Finance team manages member contribution status" on public.contribution_member_status for all to authenticated
using (app_private.can_manage_choir_finance())
with check (app_private.can_manage_choir_finance() and updated_by=(select auth.uid()));
drop policy if exists "Contributors read own contribution status" on public.contribution_member_status;
create policy "Finance team reads member contribution status" on public.contribution_member_status for select to authenticated
using (app_private.can_manage_choir_finance());
