-- ভোটার খোঁজা: শুধু জন্মতারিখ দিয়েও খোঁজা যাবে (2026-12-29)
create or replace function public.voter_search(
  p_mode text,
  p_slip text default '',
  p_name text default '',
  p_dob date default null,
  p_nid text default ''
)
returns table (name text, name_en text, serial int, gender text, father text, mother text, voter_no text, nid_masked text, centre text, ward text)
language sql
stable
security definer
set search_path = public
as $$
  select
    v.name,
    v.name_en,
    v.serial,
    v.gender,
    v.father,
    v.mother,
    v.voter_no,
    case when length(v.nid) >= 4 then '******' || right(v.nid, 4) else '' end,
    v.centre,
    v.ward
  from public.voters v
  where
    case
      when p_mode = 'slip' then
        v.voter_no = regexp_replace(coalesce(p_slip,''), '\D', '', 'g')
        or v.serial::text = regexp_replace(coalesce(p_slip,''), '\D', '', 'g')
      when p_mode = 'name' then
        (v.name ilike '%' || trim(p_name) || '%'
         or lower(v.name_en) like '%' || lower(trim(p_name)) || '%')
        and (p_dob is null or v.dob = p_dob)
      when p_mode = 'dob' then
        p_dob is not null and v.dob = p_dob
      when p_mode = 'nid' then
        v.nid = regexp_replace(coalesce(p_nid,''), '\D', '', 'g')
        or v.voter_no = regexp_replace(coalesce(p_nid,''), '\D', '', 'g')
      else false
    end
  order by v.gender, v.serial
  limit 20;
$$;

revoke all on function public.voter_search(text, text, text, date, text) from public;
grant execute on function public.voter_search(text, text, text, date, text) to anon, authenticated;
