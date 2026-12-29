-- মাসুদ আলম কবিরাজ প্রচারণা ওয়েবসাইট — সংবাদের মন্তব্য (2026-12-29)
-- Supabase Dashboard -> SQL Editor-এ পুরো ফাইলটি পেস্ট করে Run করুন।
-- মানুষ নাম দিয়ে মন্তব্য করতে পারবে; অ্যাডমিন (প্রধান ও সীমিত) লুকাতে/মুছতে পারবেন।

create table if not exists public.news_comments (
  id uuid primary key default gen_random_uuid(),
  news_id uuid not null references public.news_posts(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  body text not null check (char_length(trim(body)) between 1 and 1000),
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  check (body !~* 'https?://|www\.')
);
create index if not exists news_comments_news_idx
  on public.news_comments (news_id, created_at);

alter table public.news_comments enable row level security;

-- দৃশ্যমান মন্তব্য সবাই দেখবে; অ্যাডমিন লুকানোও দেখবেন
drop policy if exists news_comments_read on public.news_comments;
create policy news_comments_read on public.news_comments
  for select using (visible = true or public.can_edit_content());

-- সবাই মন্তব্য দিতে পারবে, শুধু প্রকাশিত সংবাদে, লুকানো অবস্থায় নয়
drop policy if exists news_comments_insert on public.news_comments;
create policy news_comments_insert on public.news_comments
  for insert with check (
    visible = true
    and exists (select 1 from public.news_posts n where n.id = news_id and n.visible = true)
  );

-- লুকানো/দেখানো ও মোছা শুধু অ্যাডমিন
drop policy if exists news_comments_admin_update on public.news_comments;
create policy news_comments_admin_update on public.news_comments
  for update using (public.can_edit_content()) with check (public.can_edit_content());
drop policy if exists news_comments_admin_delete on public.news_comments;
create policy news_comments_admin_delete on public.news_comments
  for delete using (public.can_edit_content());

grant select, insert on public.news_comments to anon, authenticated;
grant update, delete on public.news_comments to authenticated;
