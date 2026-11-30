-- Which homepage design the shop shows, chosen on the admin's Design page. The app decides which names exist
-- and shows the original for any other, so a new design needs no change here.
alter table public.settings
  add column home_layout text not null default 'classic' check (char_length(home_layout) <= 40);
