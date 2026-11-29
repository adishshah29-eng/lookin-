-- Signing out ends an admin's powers at once. Supabase accepts a sign-in token until it expires (an hour),
-- so a copy of it would keep working after sign-out: also require the sign-in itself to still exist.
-- Fails here, changing nothing, if this database's owner may not read the sign-ins.
do $$ begin perform 1 from auth.sessions limit 1; end $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
     and exists (select 1 from auth.sessions where id = ((select auth.jwt()) ->> 'session_id')::uuid)
$$;
