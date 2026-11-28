-- Only signed-in users need is_admin(): every policy that calls it is "to authenticated".
revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated, service_role;
