-- মাস্টার মাসুদ আলম কবিরাজ প্রচারণা ওয়েবসাইট — Supabase স্কিমা
-- Supabase Dashboard -> SQL Editor-এ পুরো ফাইলটি পেস্ট করে Run করুন।

create extension if not exists pgcrypto;

-- অ্যাডমিন তালিকা: শুধু এখানে থাকা ব্যবহারকারীরাই অ্যাডমিন কাজ করতে পারবেন।
create table if not exists public.admin_users (
  user_id uuid primary key,
  email text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- সাইটের সেটিংস ও অঙ্গীকার (key/value JSON)
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ছবি/ভিডিও
create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('photo', 'video')),
  category text not null default 'rally' check (category in ('rally', 'campaign', 'general')),
  title text default '',
  place text default '',
  date date,
  url text not null,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);

-- সংবাদ
create table if not exists public.news_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);

-- অভিযোগ (সাধারণ মানুষ জমা দেবে, শুধু অ্যাডমিন পড়তে পারবেন)
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text not null,
  area text not null,
  category text not null,
  details text not null,
  status text not null default 'নতুন',
  created_at timestamptz not null default now()
);

-- ভোটার তালিকা (সংবেদনশীল: সাধারণ ব্যবহারকারীর সরাসরি পড়ার অনুমতি নেই)
create table if not exists public.voters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  dob date,
  nid text default '',
  voter_no text default '',
  centre text default '',
  ward text default '২ নং ওয়ার্ড',
  created_at timestamptz not null default now()
);
create index if not exists voters_nid_idx on public.voters (nid);
create index if not exists voters_voter_no_idx on public.voters (voter_no);
create index if not exists voters_name_idx on public.voters (lower(name));

-- RLS চালু
alter table public.admin_users enable row level security;
alter table public.settings enable row level security;
alter table public.media_items enable row level security;
alter table public.news_posts enable row level security;
alter table public.complaints enable row level security;
alter table public.voters enable row level security;

-- admin_users: শুধু অ্যাডমিন নিজে দেখতে পারবেন (যোগ করা SQL Editor থেকে)
drop policy if exists admin_users_select on public.admin_users;
create policy admin_users_select on public.admin_users
  for select using (user_id = auth.uid());

-- settings: সবাই পড়তে পারবে, শুধু অ্যাডমিন বদলাতে পারবেন
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- media: দৃশ্যমানগুলো সবাই দেখবে, অ্যাডমিন সব পারবেন
drop policy if exists media_read on public.media_items;
create policy media_read on public.media_items
  for select using (visible = true or public.is_admin());
drop policy if exists media_admin_write on public.media_items;
create policy media_admin_write on public.media_items
  for all using (public.is_admin()) with check (public.is_admin());

-- news
drop policy if exists news_read on public.news_posts;
create policy news_read on public.news_posts
  for select using (visible = true or public.is_admin());
drop policy if exists news_admin_write on public.news_posts;
create policy news_admin_write on public.news_posts
  for all using (public.is_admin()) with check (public.is_admin());

-- complaints: সবাই জমা দিতে পারবে, শুধু অ্যাডমিন পড়তে/বদলাতে পারবেন
drop policy if exists complaints_insert on public.complaints;
create policy complaints_insert on public.complaints
  for insert with check (true);
drop policy if exists complaints_admin on public.complaints;
create policy complaints_admin on public.complaints
  for select using (public.is_admin());
drop policy if exists complaints_admin_update on public.complaints;
create policy complaints_admin_update on public.complaints
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists complaints_admin_delete on public.complaints;
create policy complaints_admin_delete on public.complaints
  for delete using (public.is_admin());

-- voters: সরাসরি শুধু অ্যাডমিন; সাধারণ খোঁজ নিচের ফাংশন দিয়ে
drop policy if exists voters_admin on public.voters;
create policy voters_admin on public.voters
  for all using (public.is_admin()) with check (public.is_admin());

-- ভোটার খোঁজার নিরাপদ ফাংশন: NID ঢাকা (শেষ ৪ সংখ্যা) অবস্থায় ফেরত দেয়,
-- একবারে সর্বোচ্চ ৫টি ফলাফল, পুরো তালিকা বের করা যায় না।
create or replace function public.voter_search(
  p_mode text,
  p_slip text default '',
  p_name text default '',
  p_dob date default null,
  p_nid text default ''
)
returns table (name text, voter_no text, nid_masked text, centre text, ward text)
language sql
stable
security definer
set search_path = public
as $$
  select
    v.name,
    v.voter_no,
    case when length(v.nid) >= 4 then '******' || right(v.nid, 4) else '' end,
    v.centre,
    v.ward
  from public.voters v
  where
    (p_mode = 'slip' and p_slip <> '' and v.voter_no = p_slip)
    or (p_mode = 'nid' and p_nid <> '' and regexp_replace(v.nid, '\D', '', 'g') = p_nid)
    or (p_mode = 'name' and p_name <> '' and p_dob is not null
        and lower(v.name) = lower(p_name) and v.dob = p_dob)
  limit 5;
$$;

revoke all on function public.voter_search(text, text, text, date, text) from public;
grant execute on function public.voter_search(text, text, text, date, text) to anon, authenticated;

-- Storage bucket (ছবি/ভিডিও): public পড়া, শুধু অ্যাডমিন আপলোড/মোছা
insert into storage.buckets (id, name, public)
values ('site-media', 'site-media', true)
on conflict (id) do nothing;

drop policy if exists site_media_read on storage.objects;
create policy site_media_read on storage.objects
  for select using (bucket_id = 'site-media');
drop policy if exists site_media_admin_insert on storage.objects;
create policy site_media_admin_insert on storage.objects
  for insert with check (bucket_id = 'site-media' and public.is_admin());
drop policy if exists site_media_admin_update on storage.objects;
create policy site_media_admin_update on storage.objects
  for update using (bucket_id = 'site-media' and public.is_admin());
drop policy if exists site_media_admin_delete on storage.objects;
create policy site_media_admin_delete on storage.objects
  for delete using (bucket_id = 'site-media' and public.is_admin());

-- ============================================================
-- অ্যাডমিন যোগ করা (আলাদা করে চালাতে হবে):
-- 1) Supabase Dashboard -> Authentication -> Users -> Add user
--    দিয়ে অ্যাডমিনের ইমেইল+পাসওয়ার্ড তৈরি করুন।
-- 2) সেই ব্যবহারকারীর UUID কপি করে নিচের লাইনটি চালান:
-- insert into public.admin_users (user_id, email)
-- values ('এখানে-UUID-বসান', 'admin@example.com');
-- ============================================================
