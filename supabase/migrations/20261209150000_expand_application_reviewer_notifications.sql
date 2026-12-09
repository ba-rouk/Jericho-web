-- Expand new-application alerts to every role authorized to review applications.
create or replace function app_private.notify_managers_about_new_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text;
begin
  v_body :=
    coalesce(nullif(new.full_name, ''), 'A new applicant') ||
    ' applied to join as ' || coalesce(nullif(new.voice_part, ''), 'Not specified') ||
    '. Phone: ' || coalesce(nullif(new.phone_number, ''), nullif(new.phone, ''), 'Not provided') ||
    '. WhatsApp: ' || coalesce(nullif(new.whatsapp_number, ''), 'Not provided') ||
    '. Review at /member/applications';

  insert into public.notifications (recipient_id, title, body, kind, related_table, related_id)
  select distinct p.id,
         'Jericho Breakers — New Member Application',
         v_body,
         'application',
         'member_applications',
         new.id
  from public.profiles p
  where p.member_status = 'active'
    and (
      lower(coalesce(p.email, '')) = 'jerichobreakersrw@gmail.com'
      or exists (
        select 1 from public.user_roles ur
        where ur.user_id = p.id
          and ur.role_name = any(array['manager','vice_chairperson','secretary']::text[])
      )
      or coalesce(p.roles,'{}'::text[]) && array['manager','vice_chairperson','secretary']::text[]
    );

  return new;
end;
$$;
