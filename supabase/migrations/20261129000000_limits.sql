-- Limits that hold across every server. On Vercel each request may reach a different short-lived server,
-- so counting tries in memory let a determined visitor through.

create table public.rate_hits (
  key text not null,           -- what was tried and by whom: an IP is stored only as a keyed hash
  at  timestamptz not null default now()
);
create index rate_hits_key_at on public.rate_hits (key, at);
-- no policies: only the server key can reach it
alter table public.rate_hits enable row level security;
revoke all on public.rate_hits from public, anon, authenticated;
grant select, insert, delete on public.rate_hits to service_role;

-- Counts this try; true when it is over the limit (and then it is not counted).
create function public.hit_limit(p_key text, p_max int, p_window interval)
returns boolean
language plpgsql set search_path = '' as $$
declare
  n int;
begin
  -- one try at a time per key, so two at once cannot both slip under the limit
  perform pg_advisory_xact_lock(hashtext(p_key));
  -- shortcut: old tries are cleared here, fine at a few hundred a day; move to a scheduled job beyond that
  delete from public.rate_hits where at < now() - interval '2 days';
  select count(*) into n from public.rate_hits where key = p_key and at > now() - p_window;
  if n >= p_max then
    return true;
  end if;
  insert into public.rate_hits (key) values (p_key);
  return false;
end $$;

revoke execute on function public.hit_limit(text, int, interval) from public, anon, authenticated;
grant  execute on function public.hit_limit(text, int, interval) to service_role;
