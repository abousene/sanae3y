-- الظهور المميز لأصحاب الباقة المدفوعة: يغيّر الترتيب فقط ولا يخفي أي نتيجة
create function private.is_featured(p_artisan uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select featured from private.plan_of(p_artisan)), false) $$;
revoke execute on function private.is_featured(uuid) from public;
grant execute on function private.is_featured(uuid) to anon, authenticated;

drop function public.search_artisans(text,integer,text,integer,double precision,double precision,integer,integer,numeric,boolean,boolean,boolean,text,integer,numeric,boolean);

create function public.search_artisans(
  p_profession text default null,
  p_subcategory integer default null,
  p_governorate text default null,
  p_area integer default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_max_km integer default null,
  p_min_years integer default null,
  p_max_price numeric default null,
  p_available boolean default false,
  p_accepting boolean default false,
  p_emergency boolean default false,
  p_sort text default null,
  p_page integer default 1,
  p_min_rating numeric default null,
  p_verified boolean default false
)
returns table (
  user_id uuid, full_name text, governorate text, area_name text, profession text, icon text,
  experience_years smallint, available_now boolean, emergency boolean, accepts_requests boolean,
  avatar_path text, min_price numeric, distance_km integer, in_radius boolean, total bigint, rating_avg numeric, rating_count integer, is_verified boolean, is_featured boolean
)
language sql stable security invoker set search_path = '' as $$
  select a.user_id, p.full_name, g.name_ar, a.area_name, pr.name_ar, pr.icon,
         a.experience_years, a.available_now, a.emergency, a.accepts_requests,
         a.avatar_path, s.min_price, d.km, d.in_radius, count(*) over (), a.rating_avg, a.rating_count, a.is_verified, f.featured
  from public.artisan_profiles a
  join public.profiles p on p.id = a.user_id
  join public.professions pr on pr.id = a.primary_profession_id
  left join public.governorates g on g.id = p.governorate_id
  left join lateral (
    select min(x.price) as min_price from public.artisan_services x
    where x.artisan_id = a.user_id and x.price_type in ('fixed', 'from')
  ) s on true
  left join lateral private.distance_to(a.user_id, p_lat, p_lng) d on true
  left join lateral (select private.is_featured(a.user_id) as featured) f on true
  where a.is_published and private.is_public_artisan(a.user_id)
    and (p_profession is null or pr.slug = p_profession)
    and (p_subcategory is null or exists (
      select 1 from public.artisan_subcategories x where x.artisan_id = a.user_id and x.subcategory_id = p_subcategory))
    and (p_governorate is null or g.slug = p_governorate or exists (
      select 1 from public.artisan_governorates x join public.governorates h on h.id = x.governorate_id
      where x.artisan_id = a.user_id and h.slug = p_governorate))
    and (p_area is null or exists (
      select 1 from public.artisan_areas x where x.artisan_id = a.user_id and x.area_id = p_area))
    and (p_max_km is null or d.km <= p_max_km)
    and (p_min_years is null or a.experience_years >= p_min_years)
    and (p_max_price is null or s.min_price <= p_max_price)
    and (not coalesce(p_available, false) or a.available_now)
    and (not coalesce(p_accepting, false) or a.accepts_requests)
    and (not coalesce(p_emergency, false) or a.emergency)
    and (p_min_rating is null or a.rating_avg >= p_min_rating)
    and (not coalesce(p_verified, false) or a.is_verified)
  order by
    -- الترويج المدفوع يتقدم في الترتيب الافتراضي فقط، ومميَّز بوضوح كإعلان
    case when coalesce(p_sort, '') = '' then f.featured end desc nulls last,
    case when p_sort = 'near' then d.km end asc nulls last,
    case when p_sort = 'rating' then a.rating_avg end desc nulls last,
    case when p_sort = 'rating' then a.rating_count end desc,
    case when p_sort = 'experience' then a.experience_years end desc nulls last,
    case when p_sort = 'price' then s.min_price end asc nulls last,
    a.available_now desc, a.created_at desc, a.user_id
  limit 20 offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * 20;
$$;

revoke execute on function public.search_artisans(text,integer,text,integer,double precision,double precision,integer,integer,numeric,boolean,boolean,boolean,text,integer,numeric,boolean) from public;
grant execute on function public.search_artisans(text,integer,text,integer,double precision,double precision,integer,integer,numeric,boolean,boolean,boolean,text,integer,numeric,boolean) to anon, authenticated;
