-- মাসুদ আলম কবিরাজ প্রচারণা ওয়েবসাইট — আপডেট মাইগ্রেশন (2026-12-26)
-- Supabase Dashboard -> SQL Editor-এ পুরো ফাইলটি পেস্ট করে Run করুন।
-- এতে আছে: সীমিত অ্যাডমিন (নাম+PIN), রিপোর্ট, অভিযোগ ট্র্যাকিং, কড়া RLS।
-- PIN ডেটাবেসে শুধু হ্যাশ আকারে থাকে (pgcrypto crypt)।

create extension if not exists pgcrypto with schema extensions;

-- ১) ভূমিকা (role): super = প্রধান অ্যাডমিন, editor = সীমিত অ্যাডমিন
alter table public.admin_users add column if not exists role text not null default 'super'
  check (role in ('super', 'editor'));
update public.admin_users set role = 'super' where role is null;

create or replace function public.is_super()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and role = 'super');
$$;
create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and role = 'editor');
$$;
create or replace function public.can_edit_content()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_super() or public.is_editor();
$$;
-- পুরনো is_admin() এখন শুধু প্রধান অ্যাডমিন বোঝাবে (settings/voters সুরক্ষিত থাকবে)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_super();
$$;

-- ২) সীমিত অ্যাডমিনদের নাম ও PIN (হ্যাশ)
create table if not exists public.editor_profiles (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.editor_profiles enable row level security;
drop policy if exists editor_profiles_super on public.editor_profiles;
create policy editor_profiles_super on public.editor_profiles
  for select using (public.is_super());

insert into public.editor_profiles (name, pin_hash, active) values
  ('Admin 1', '$2a$10$BJUpp/e7P5YWvLezaad87OGuSvQ8kIXNMIG7ymeHLIgBtVwJQfFim', true),
  ('Admin 2', '$2a$10$pDVvcbpQ39LWO1Ov350XuObc2OpNt9oRjZyIcDVO6QYcFsIyEbZt2', true),
  ('Admin 3', '$2a$10$i3mZv.KpbPLVBztxpThXVepejqsAsBfJp31M98k5t3Xj5pdem8L.W', true),
  ('Admin 4', '$2a$10$rfDuEF6tUM7cgGuyZok7p.mQA4fl2Lm7wuU3ACq4aUNLnGWegcf1u', true)
on conflict (name) do nothing;

-- PIN যাচাই: শুধু editor ভূমিকার লগইন করা ব্যবহারকারী, চালু নাম, সঠিক PIN
create or replace function public.verify_editor_pin(p_name text, p_pin text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_editor() and exists (
    select 1 from public.editor_profiles
    where name = p_name and active = true and pin_hash = extensions.crypt(p_pin, pin_hash)
  );
$$;
revoke all on function public.verify_editor_pin(text, text) from public;
grant execute on function public.verify_editor_pin(text, text) to authenticated;

-- প্রধান অ্যাডমিন: নাম যোগ/বাতিল/চালু/PIN বদল
create or replace function public.upsert_editor(p_name text, p_pin text, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception 'শুধু প্রধান অ্যাডমিন পারবেন'; end if;
  insert into public.editor_profiles (name, pin_hash, active)
  values (p_name, extensions.crypt(coalesce(p_pin, '0000'), extensions.gen_salt('bf')), coalesce(p_active, true))
  on conflict (name) do update set
    active = coalesce(p_active, public.editor_profiles.active),
    pin_hash = case when p_pin is null then public.editor_profiles.pin_hash
                    else extensions.crypt(p_pin, extensions.gen_salt('bf')) end;
end;
$$;
revoke all on function public.upsert_editor(text, text, boolean) from public;
grant execute on function public.upsert_editor(text, text, boolean) to authenticated;

-- ৩) কাজের রিপোর্ট (শুধু প্রধান অ্যাডমিন দেখবেন)
create sequence if not exists public.activity_seq start 1001;
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_name text not null,
  action text not null,
  tracking_no text not null,
  link text default '',
  details text default '',
  created_at timestamptz not null default now()
);
alter table public.activity_log enable row level security;
drop policy if exists activity_super_read on public.activity_log;
create policy activity_super_read on public.activity_log
  for select using (public.is_super());

create or replace function public.log_activity(
  p_actor text, p_action text, p_prefix text, p_link text default '', p_details text default '')
returns text language plpgsql security definer set search_path = public as $$
declare v_tracking text;
begin
  if not public.can_edit_content() then raise exception 'অনুমতি নেই'; end if;
  v_tracking := coalesce(nullif(p_prefix, ''), 'ACT') || '-' || nextval('public.activity_seq');
  insert into public.activity_log (actor_name, action, tracking_no, link, details)
  values (p_actor, p_action, v_tracking, coalesce(p_link, ''), coalesce(p_details, ''));
  return v_tracking;
end;
$$;
revoke all on function public.log_activity(text, text, text, text, text) from public;
grant execute on function public.log_activity(text, text, text, text, text) to authenticated;

-- ৪) অভিযোগ ট্র্যাকিং
create sequence if not exists public.complaint_seq start 1001;
alter table public.complaints add column if not exists tracking_no text unique;
alter table public.complaints add column if not exists admin_note text default '';
alter table public.complaints add column if not exists updated_at timestamptz not null default now();
update public.complaints set tracking_no = 'CMP-' || nextval('public.complaint_seq')
  where tracking_no is null;
update public.complaints set status = 'চলমান' where status = 'পড়া হয়েছে';
update public.complaints set status = 'সম্পন্ন' where status = 'সমাধান হয়েছে';

create table if not exists public.complaint_events (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  status text not null,
  note text default '',
  created_at timestamptz not null default now()
);
alter table public.complaint_events enable row level security;
drop policy if exists complaint_events_admin on public.complaint_events;
create policy complaint_events_admin on public.complaint_events
  for all using (public.can_edit_content()) with check (public.can_edit_content());

create or replace function public.submit_complaint(
  p_name text, p_mobile text, p_area text, p_category text, p_details text)
returns text language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_tracking text;
begin
  v_tracking := 'CMP-' || nextval('public.complaint_seq');
  insert into public.complaints (name, mobile, area, category, details, status, tracking_no)
  values (p_name, p_mobile, p_area, p_category, p_details, 'নতুন', v_tracking)
  returning id into v_id;
  insert into public.complaint_events (complaint_id, status, note)
  values (v_id, 'নতুন', 'অভিযোগ জমা হয়েছে');
  return v_tracking;
end;
$$;
revoke all on function public.submit_complaint(text, text, text, text, text) from public;
grant execute on function public.submit_complaint(text, text, text, text, text) to anon, authenticated;

create or replace function public.complaint_status(p_tracking text, p_mobile text)
returns table (tracking_no text, status text, admin_note text, timeline jsonb)
language sql stable security definer set search_path = public as $$
  select c.tracking_no, c.status, coalesce(c.admin_note, ''),
    coalesce((select jsonb_agg(jsonb_build_object(
        'status', e.status, 'note', e.note, 'created_at', e.created_at)
        order by e.created_at)
      from public.complaint_events e where e.complaint_id = c.id), '[]'::jsonb)
  from public.complaints c
  where upper(c.tracking_no) = upper(trim(p_tracking))
    and regexp_replace(c.mobile, '\D', '', 'g') = regexp_replace(p_mobile, '\D', '', 'g');
$$;
revoke all on function public.complaint_status(text, text) from public;
grant execute on function public.complaint_status(text, text) to anon, authenticated;

-- ৫) RLS কড়া করা: editor শুধু media/news/complaints/storage
drop policy if exists media_admin_write on public.media_items;
create policy media_admin_write on public.media_items
  for all using (public.can_edit_content()) with check (public.can_edit_content());
drop policy if exists media_read on public.media_items;
create policy media_read on public.media_items
  for select using (visible = true or public.can_edit_content());

drop policy if exists news_admin_write on public.news_posts;
create policy news_admin_write on public.news_posts
  for all using (public.can_edit_content()) with check (public.can_edit_content());
drop policy if exists news_read on public.news_posts;
create policy news_read on public.news_posts
  for select using (visible = true or public.can_edit_content());

drop policy if exists complaints_insert on public.complaints;
drop policy if exists complaints_admin on public.complaints;
create policy complaints_admin on public.complaints
  for select using (public.can_edit_content());
drop policy if exists complaints_admin_update on public.complaints;
create policy complaints_admin_update on public.complaints
  for update using (public.can_edit_content()) with check (public.can_edit_content());
drop policy if exists complaints_admin_delete on public.complaints;
create policy complaints_admin_delete on public.complaints
  for delete using (public.can_edit_content());

-- settings ও voters: শুধু প্রধান অ্যাডমিন (is_admin এখন super)
drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings
  for all using (public.is_super()) with check (public.is_super());
drop policy if exists voters_admin on public.voters;
create policy voters_admin on public.voters
  for all using (public.is_super()) with check (public.is_super());

drop policy if exists site_media_admin_insert on storage.objects;
create policy site_media_admin_insert on storage.objects
  for insert with check (bucket_id = 'site-media' and public.can_edit_content());
drop policy if exists site_media_admin_update on storage.objects;
create policy site_media_admin_update on storage.objects
  for update using (bucket_id = 'site-media' and public.can_edit_content());
drop policy if exists site_media_admin_delete on storage.objects;
create policy site_media_admin_delete on storage.objects
  for delete using (bucket_id = 'site-media' and public.can_edit_content());

-- ৬) সমাবেশের ৬ ছবি ও মনোনয়ন ভিডিও (ডেটাবেসেও বসানো; সাইটে ডিফল্ট হিসেবেও আছে)
insert into public.media_items (kind, category, title, url, visible)
select 'photo', 'rally', 'সমাবেশের ছবি', '/images/rally-' || n || '.jpg', true
from generate_series(1, 6) as n
where not exists (select 1 from public.media_items m where m.url = '/images/rally-' || n || '.jpg');
insert into public.media_items (kind, category, title, url, visible)
select 'video', 'campaign', 'মনোনয়ন সংক্রান্ত ভিডিও',
  'https://www.facebook.com/reel/2208240406467013/', true
where not exists (select 1 from public.media_items
  where url = 'https://www.facebook.com/reel/2208240406467013/');

-- ============================================================
-- শেষ ধাপ (আলাদা করে, editor auth user তৈরির পর):
-- 1) Authentication -> Users -> Add user: masudalompost@gmail.com
--    + সবার একই পাসওয়ার্ড (প্রধান অ্যাডমিন নিজে বসাবেন), Auto confirm চালু।
-- 2) তারপর নিচের লাইনটি চালান:
-- insert into public.admin_users (user_id, email, role)
-- select id, email, 'editor' from auth.users
-- where email = 'masudalompost@gmail.com'
-- on conflict (user_id) do update set role = 'editor';
-- ============================================================

-- Table privileges (auto-expose off থাকলে দরকার; RLS সারি নিয়ন্ত্রণ করে)
grant select on public.settings, public.media_items, public.news_posts to anon, authenticated;
grant insert on public.complaints to anon, authenticated;
grant select, insert, update, delete on public.settings, public.media_items, public.news_posts, public.complaints, public.voters, public.admin_users to authenticated;

-- পুরনো অভিযোগ পরিষ্কার: ৩০ দিনের পুরনো, অথবা সম্পন্ন হওয়ার ৭ দিন পর মুছে যাবে
create or replace function public.cleanup_complaints()
returns void language sql security definer set search_path = public as $$
  delete from public.complaints
  where created_at < now() - interval '30 days'
     or (status = 'সম্পন্ন' and coalesce(updated_at, created_at) < now() - interval '7 days');
$$;
grant execute on function public.cleanup_complaints() to anon, authenticated;

-- ভিজিটর কাউন্টার: মোট ও আজকের
create table if not exists public.site_visits (
  day date primary key,
  count bigint not null default 0
);
alter table public.site_visits enable row level security;
create or replace function public.increment_visit()
returns table (total bigint, today bigint)
language plpgsql security definer set search_path = public as $$
begin
  insert into public.site_visits (day, count) values (current_date, 1)
  on conflict (day) do update set count = public.site_visits.count + 1;
  return query select
    (select coalesce(sum(count), 0)::bigint from public.site_visits),
    (select coalesce((select count from public.site_visits where day = current_date), 0)::bigint);
end $$;
create or replace function public.get_visits()
returns table (total bigint, today bigint)
language sql stable security definer set search_path = public as $$
  select (select coalesce(sum(count), 0)::bigint from public.site_visits),
         (select coalesce((select count from public.site_visits where day = current_date), 0)::bigint);
$$;
grant execute on function public.increment_visit() to anon, authenticated;
grant execute on function public.get_visits() to anon, authenticated;
