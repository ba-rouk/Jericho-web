-- Ensure directory readers can inspect assigned roles and keep voice-part data in sync.
create policy "Member directory editors read assigned roles" on public.user_roles for select to authenticated
using (app_private.can_edit_member_directory());

create or replace function app_private.sync_approved_member_voice_part()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 if new.status='approved' then
  if tg_op='INSERT' then
   update public.profiles set voice_part=new.voice_part, updated_at=now() where id=new.user_id;
  elsif old.status is distinct from new.status or old.voice_part is distinct from new.voice_part then
   update public.profiles set voice_part=new.voice_part, updated_at=now() where id=new.user_id;
  end if;
 end if;
 return new;
end;
$$;
drop trigger if exists sync_approved_member_voice_part on public.member_applications;
create trigger sync_approved_member_voice_part
after insert or update of status,voice_part on public.member_applications
for each row execute function app_private.sync_approved_member_voice_part();
update public.profiles p set voice_part=a.voice_part
from public.member_applications a
where a.user_id=p.id and a.status='approved'
and (p.voice_part is null or p.voice_part='');

-- Chairperson is not an attendance recorder under the requested permission matrix.
drop policy if exists "Attendance officers manage attendance" on public.attendance_records;
create policy "Attendance officers manage attendance" on public.attendance_records for all to authenticated
using (app_private.member_has_any_role(array['secretary','music_director','discipline_welfare']))
with check (app_private.member_has_any_role(array['secretary','music_director','discipline_welfare']) and recorded_by=(select auth.uid()));
