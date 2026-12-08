-- Run once in Supabase SQL Editor after the first verified user signs up.
-- Replace the email below with the actual email of the person who will manage the choir.
-- Do not use the public choir contact address unless its owner is the intended administrator.
begin;

insert into public.user_roles (user_id, role_name)
select id, 'manager'
from public.profiles
where lower(email) = lower('REPLACE_WITH_MANAGER_LOGIN_EMAIL')
on conflict (user_id, role_name) do nothing;

commit;

-- Verify:
select p.email, p.full_name, ur.role_name
from public.profiles p
join public.user_roles ur on ur.user_id = p.id
where ur.role_name = 'manager';
