create unique index if not exists contributors_profile_id_unique on public.contributors(profile_id) where profile_id is not null;

create or replace function app_private.sync_active_profile_contributor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 if new.member_status='active' then
  update public.contributors
     set full_name=new.full_name,email=new.email,phone=new.phone,updated_at=now()
   where profile_id=new.id;
  if not found then
   insert into public.contributors(profile_id,full_name,email,phone,created_by)
   values(new.id,new.full_name,new.email,new.phone,new.id)
   on conflict (profile_id) where profile_id is not null
   do update set full_name=excluded.full_name,email=excluded.email,phone=excluded.phone,updated_at=now();
  end if;
 end if;
 return new;
end;
$$;
drop trigger if exists sync_active_profile_contributor on public.profiles;
create trigger sync_active_profile_contributor
after insert or update of full_name,email,phone,member_status on public.profiles
for each row execute function app_private.sync_active_profile_contributor();

insert into public.contributors(profile_id,full_name,email,phone,created_by)
select p.id,p.full_name,p.email,p.phone,p.id
from public.profiles p
where p.member_status='active'
and not exists(select 1 from public.contributors c where c.profile_id=p.id);
