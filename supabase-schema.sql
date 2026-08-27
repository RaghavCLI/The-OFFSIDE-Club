-- ============================================================
--  The Offside Club: Supabase setup
--  Run this ONCE in your Supabase dashboard: SQL Editor > New query > Run.
--  Safe to re-run; every statement is guarded.
-- ============================================================

-- ------------------------------------------------------------
-- 1. TABLES
-- ------------------------------------------------------------

-- Editable text/labels across the site. One row per editable field.
create table if not exists public.content (
  key         text primary key,
  value       text not null default '',
  updated_at  timestamptz not null default now()
);

-- Gallery photos.
create table if not exists public.photos (
  id          uuid primary key default gen_random_uuid(),
  path        text not null,             -- object path inside the 'media' bucket
  caption     text default '',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists photos_sort_idx on public.photos (sort_order, created_at desc);

-- ------------------------------------------------------------
-- 2. ROW LEVEL SECURITY
--    This is the important part. The anon key is PUBLIC and ships
--    inside your JavaScript, so the database itself must enforce
--    that visitors can only read, never write.
-- ------------------------------------------------------------

alter table public.content enable row level security;
alter table public.photos  enable row level security;

-- Anyone (including logged-out visitors) may READ.
drop policy if exists "content readable by everyone" on public.content;
create policy "content readable by everyone"
  on public.content for select
  to anon, authenticated
  using (true);

drop policy if exists "photos readable by everyone" on public.photos;
create policy "photos readable by everyone"
  on public.photos for select
  to anon, authenticated
  using (true);

-- Only a signed-in admin may WRITE. anon is deliberately excluded.
drop policy if exists "content writable by authenticated" on public.content;
create policy "content writable by authenticated"
  on public.content for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "photos writable by authenticated" on public.photos;
create policy "photos writable by authenticated"
  on public.photos for all
  to authenticated
  using (true)
  with check (true);

-- ------------------------------------------------------------
-- 3. STORAGE BUCKET for images
-- ------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

-- Public read of the bucket, authenticated-only write.
drop policy if exists "media readable by everyone" on storage.objects;
create policy "media readable by everyone"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "media writable by authenticated" on storage.objects;
create policy "media writable by authenticated"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'media');

drop policy if exists "media updatable by authenticated" on storage.objects;
create policy "media updatable by authenticated"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'media');

drop policy if exists "media deletable by authenticated" on storage.objects;
create policy "media deletable by authenticated"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'media');

-- ------------------------------------------------------------
-- 4. Keep updated_at honest
-- ------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists content_touch on public.content;
create trigger content_touch
  before update on public.content
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 5. PAGES
--    Which pages the site has, what they are called in the nav,
--    what order they sit in, and whether they are switched on.
--    Built-in pages map to the .html files that ship with the
--    site. Custom pages are created from the admin panel and are
--    served by page.html at /p/<slug>.
-- ------------------------------------------------------------

create table if not exists public.pages (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,      -- 'about', or 'summer-league' for a custom page
  label       text not null,             -- what the nav link says
  builtin     boolean not null default false,
  visible     boolean not null default true,
  nav_order   int     not null default 0,
  in_nav      boolean not null default true,
  title       text default '',           -- custom pages: big heading
  lede        text default '',           -- custom pages: sentence under it
  tag         text default '',           -- custom pages: small red line
  blocks      jsonb   not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists pages_order_idx on public.pages (nav_order, created_at);

alter table public.pages enable row level security;

drop policy if exists "pages readable by everyone" on public.pages;
create policy "pages readable by everyone"
  on public.pages for select
  to anon, authenticated
  using (true);

drop policy if exists "pages writable by authenticated" on public.pages;
create policy "pages writable by authenticated"
  on public.pages for all
  to authenticated
  using (true)
  with check (true);

drop trigger if exists pages_touch on public.pages;
create trigger pages_touch
  before update on public.pages
  for each row execute function public.touch_updated_at();

-- The five pages that ship as .html files. Inserted once; re-running this
-- file will not overwrite labels or visibility the admin has since changed.
insert into public.pages (slug, label, builtin, nav_order) values
  ('index',         'Home',          true, 10),
  ('about',         'About',         true, 20),
  ('gallery',       'Gallery',       true, 30),
  ('register-team', 'Register Team', true, 40),
  ('join',          'Join',          true, 50)
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- 6. LINKS
--    Every button on the site that points somewhere else:
--    WhatsApp, Instagram, and anything added later. The label,
--    the address and the order are all editable from the admin
--    panel, and new ones can be added without touching the HTML.
--
--    slot  'footer'  the row of buttons at the bottom of every page
--          'join'    the big button on the Join page
-- ------------------------------------------------------------

create table if not exists public.links (
  id          uuid primary key default gen_random_uuid(),
  slot        text not null default 'footer',
  label       text not null,
  url         text not null,
  sort_order  int  not null default 0,
  visible     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Which platform mark the button shows. Left null, icons.js works it out
-- from the address; set by hand when the guess needs overriding.
alter table public.links add column if not exists platform text default null;

create index if not exists links_slot_idx on public.links (slot, sort_order, created_at);

alter table public.links enable row level security;

drop policy if exists "links readable by everyone" on public.links;
create policy "links readable by everyone"
  on public.links for select to anon, authenticated using (true);

drop policy if exists "links writable by authenticated" on public.links;
create policy "links writable by authenticated"
  on public.links for all to authenticated using (true) with check (true);

drop trigger if exists links_touch on public.links;
create trigger links_touch
  before update on public.links
  for each row execute function public.touch_updated_at();

-- the buttons currently written into the HTML, so the admin panel opens
-- showing what the site actually says rather than empty boxes
insert into public.links (slot, label, url, sort_order)
select * from (values
  ('footer', 'Join WhatsApp', 'https://chat.whatsapp.com/CTaRtjwTQTb9jP2LODt9ru', 10),
  ('footer', 'Instagram',     'https://instagram.com/offsideclub.toc',            20),
  ('join',   'Message on WhatsApp', 'https://chat.whatsapp.com/CTaRtjwTQTb9jP2LODt9ru?s=cl&p=a&ilr=1', 10)
) as v(slot, label, url, sort_order)
where not exists (select 1 from public.links);

-- ============================================================
--  AFTER RUNNING THIS:
--  1. Authentication > Users > "Add user" -> create your admin
--     email + password. Tick "Auto Confirm User".
--  2. Authentication > Providers > Email: turn OFF "Enable sign ups"
--     so nobody can register themselves an admin account.
--  3. Open /admin.html on the site and log in.
-- ============================================================
