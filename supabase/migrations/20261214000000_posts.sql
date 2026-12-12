-- Blog articles written in the admin. They sit beside the articles in content/blog: a post here with the same
-- address replaces the file's version (including hiding it, if this one is a draft).
create table public.posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title        text not null check (char_length(title) between 1 and 120),
  description  text not null check (char_length(description) between 1 and 300),
  category     text not null check (char_length(category) between 1 and 40),
  author       text not null check (char_length(author) between 1 and 60),
  published_on text not null check (published_on ~ '^\d{4}-\d{2}-\d{2}$'),
  published    boolean not null default false,
  body         text not null default '' check (char_length(body) <= 60000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.posts enable row level security;
create policy public_read on public.posts for select using (published);
create policy admin_all on public.posts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.posts from anon, authenticated;
grant select on public.posts to anon;
grant select, insert, update, delete on public.posts to authenticated;
grant all on public.posts to service_role;

-- Addresses only, drafts included, so the site knows a file article has been replaced even by a draft.
-- Owned by the table's owner, so it is not held back by the row rules above.
create view public.post_slugs as select slug from public.posts;
revoke all on public.post_slugs from anon, authenticated;
grant select on public.post_slugs to anon, authenticated;
grant all on public.post_slugs to service_role;
