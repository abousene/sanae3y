-- المرحلة 4: المدن والأحياء، نطاق الخدمة، الموقع (PostGIS)، البحث.
create extension if not exists postgis with schema extensions;

-- المدن من GeoNames (CC BY 4.0)، والأحياء أضيفت يدويًا. يديرها المدير لاحقًا.
alter table public.areas add column kind text not null default 'city' check (kind in ('city','district'));
with v(governorate, name_ar, kind) as (values
  ('alexandria','أبو قير','city'),
  ('alexandria','الإسكندرية','city'),
  ('alexandria','برج العرب','city'),
  ('alexandria','برج العرب الجديدة','city'),
  ('aswan','أبو سمبل','city'),
  ('aswan','السباعية','city'),
  ('aswan','أسوان','city'),
  ('aswan','إدفو','city'),
  ('asyut','أبنوب','city'),
  ('asyut','أبو تيج','city'),
  ('asyut','البداري','city'),
  ('asyut','الغنايم','city'),
  ('asyut','القوصية','city'),
  ('asyut','الساحل','city'),
  ('asyut','أسيوط','city'),
  ('asyut','ديروط','city'),
  ('asyut','منفلوط','city'),
  ('asyut','صدفا','city'),
  ('beheira','عزبة علي السيد','city'),
  ('beheira','أبو حمص','city'),
  ('beheira','الدلنجات','city'),
  ('beheira','المحمودية','city'),
  ('beheira','النوبارية','city'),
  ('beheira','الرحمانية','city'),
  ('beheira','دمنهور','city'),
  ('beheira','إدكو','city'),
  ('beheira','إيتاي البارود','city'),
  ('beheira','كفر الدوار','city'),
  ('beheira','كوم حماده','city'),
  ('beheira','مدينة وادي النطرون','city'),
  ('beheira','رشيد','city'),
  ('beheira','شبراخيت','city'),
  ('beni-suef','الفشن','city'),
  ('beni-suef','بني سويف','city'),
  ('beni-suef','ببا','city'),
  ('beni-suef','ناصر','city'),
  ('beni-suef','سمسطا الوقف','city'),
  ('cairo','القاهرة','city'),
  ('cairo','الشروق','city'),
  ('cairo','حلوان','city'),
  ('cairo','القاهرة الجديدة','city'),
  ('dakahlia','أجا','city'),
  ('dakahlia','الجمالية','city'),
  ('dakahlia','المنصورة','city'),
  ('dakahlia','المنزلة','city'),
  ('dakahlia','المطرية','city'),
  ('dakahlia','كفر الصلاحات','city'),
  ('dakahlia','السنبلاوين','city'),
  ('dakahlia','بلقاس','city'),
  ('dakahlia','دكرنس','city'),
  ('dakahlia','كفر الكردي','city'),
  ('dakahlia','محلة دمنة','city'),
  ('dakahlia','منية النصر','city'),
  ('dakahlia','ميت غمر','city'),
  ('dakahlia','ميت سلسيل','city'),
  ('dakahlia','نبروه','city'),
  ('dakahlia','شربين','city'),
  ('dakahlia','طلخا','city'),
  ('dakahlia','تمي الإمديد','city'),
  ('dakahlia','عزبة البرج','city'),
  ('damietta','السرو','city'),
  ('damietta','الزرقا','city'),
  ('damietta','دمياط','city'),
  ('damietta','دمياط الجديدة','city'),
  ('damietta','فارسكور','city'),
  ('damietta','كفر سعد','city'),
  ('damietta','كفر البطيخ','city'),
  ('damietta','ميت أبو غالب','city'),
  ('faiyum','الفيوم','city'),
  ('faiyum','إبشواي','city'),
  ('faiyum','إطسا','city'),
  ('gharbia','المحلة الكبرى','city'),
  ('gharbia','السنطه','city'),
  ('gharbia','كفر الزيات','city'),
  ('gharbia','قطور','city'),
  ('gharbia','سمنود','city'),
  ('gharbia','طنطا','city'),
  ('gharbia','زفتى','city'),
  ('giza','الباويطى','city'),
  ('giza','الصف','city'),
  ('giza','الشيخ زايد','city'),
  ('giza','أوسيم','city'),
  ('giza','الجيزة','city'),
  ('giza','كرداسة','city'),
  ('giza','منشية القناطر','city'),
  ('giza','سقارة','city'),
  ('ismailia','القنطرة','city'),
  ('ismailia','الإسماعيلية','city'),
  ('kafr-el-sheikh','البرج','city'),
  ('kafr-el-sheikh','الحامول','city'),
  ('kafr-el-sheikh','الرياض','city'),
  ('kafr-el-sheikh','بلطيم','city'),
  ('kafr-el-sheikh','بيلا','city'),
  ('kafr-el-sheikh','دسوق','city'),
  ('kafr-el-sheikh','فوة','city'),
  ('kafr-el-sheikh','كفر الشيخ','city'),
  ('kafr-el-sheikh','منشأة علي آغا','city'),
  ('kafr-el-sheikh','مطوبس','city'),
  ('kafr-el-sheikh','قلين','city'),
  ('kafr-el-sheikh','سيدي غازي','city'),
  ('kafr-el-sheikh','سيدي سالم','city'),
  ('luxor','البياضية','city'),
  ('luxor','الزينية قبلي','city'),
  ('luxor','الأقصر','city'),
  ('luxor','طود','city'),
  ('matrouh','الحمام','city'),
  ('matrouh','العلمين','city'),
  ('matrouh','النجيلة','city'),
  ('matrouh','السلوم','city'),
  ('matrouh','الضبعة','city'),
  ('matrouh','مرسى مطروح','city'),
  ('matrouh','سيدى برانى','city'),
  ('matrouh','واحة سيوة','city'),
  ('matrouh','زاوية أم الرخم','city'),
  ('minya','أبو قرقاص','city'),
  ('minya','العدوة','city'),
  ('minya','بني عبيد','city'),
  ('minya','بني مزار','city'),
  ('minya','دير مواس','city'),
  ('minya','مغاغة','city'),
  ('minya','ملوي','city'),
  ('minya','مطاي','city'),
  ('minya','المنيا','city'),
  ('minya','سمالوط','city'),
  ('monufia','الباجور','city'),
  ('monufia','الشهداء','city'),
  ('monufia','أشمون','city'),
  ('monufia','بركة السبع','city'),
  ('monufia','منوف','city'),
  ('monufia','قويسنا','city'),
  ('monufia','شبين الكوم','city'),
  ('monufia','سرس الليانة','city'),
  ('monufia','تلا','city'),
  ('new-valley','الخارجة','city'),
  ('new-valley','الطارف','city'),
  ('north-sinai','العريش','city'),
  ('north-sinai','الشيخ زويد','city'),
  ('north-sinai','بئر العبد','city'),
  ('north-sinai','رفح','city'),
  ('port-said','الضواحي','city'),
  ('port-said','الزهور','city'),
  ('port-said','بور فؤاد','city'),
  ('port-said','بورسعيد','city'),
  ('qalyubia','القناطر الخيرية','city'),
  ('qalyubia','العبور','city'),
  ('qalyubia','بنها','city'),
  ('qalyubia','قها','city'),
  ('qalyubia','قليوب','city'),
  ('qalyubia','شبين القناطر','city'),
  ('qalyubia','شبرا الخيمة','city'),
  ('qena','أبو تشت','city'),
  ('qena','الوقف','city'),
  ('qena','أرمنت','city'),
  ('qena','دشنا','city'),
  ('qena','إسنا','city'),
  ('qena','فرشوط','city'),
  ('qena','جراجوس','city'),
  ('qena','نجع حمادى','city'),
  ('qena','نقادة','city'),
  ('qena','قفط','city'),
  ('qena','قنا','city'),
  ('qena','قوص','city'),
  ('red-sea','القصير','city'),
  ('red-sea','الجونة','city'),
  ('red-sea','الغردقة','city'),
  ('red-sea','خليج مكادي','city'),
  ('red-sea','مرسى علم','city'),
  ('red-sea','سفاجا','city'),
  ('red-sea','الشلاتين','city'),
  ('red-sea','شلاتين','city'),
  ('sharqia','أبو حماد','city'),
  ('sharqia','أبو كبير','city'),
  ('sharqia','العاشر من رمضان','city'),
  ('sharqia','الحسينية','city'),
  ('sharqia','الإبراهيمية','city'),
  ('sharqia','القنايات','city'),
  ('sharqia','القصاصين','city'),
  ('sharqia','القرين','city'),
  ('sharqia','الصالحية الجديدة','city'),
  ('sharqia','التل الكبير','city'),
  ('sharqia','أولاد صقر','city'),
  ('sharqia','بلبيس','city'),
  ('sharqia','ديرب نجم','city'),
  ('sharqia','فاقوس','city'),
  ('sharqia','ههيا','city'),
  ('sharqia','كفر صقر','city'),
  ('sharqia','منيا القمح','city'),
  ('sharqia','منشأة أبو عمر','city'),
  ('sharqia','صان الحجر القبلية','city'),
  ('sharqia','الزقازيق','city'),
  ('sohag','أخميم','city'),
  ('sohag','البلينا','city'),
  ('sohag','المراغة','city'),
  ('sohag','المنشاة','city'),
  ('sohag','دار السلام','city'),
  ('sohag','جرجا','city'),
  ('sohag','جهينة','city'),
  ('sohag','ساقلتة','city'),
  ('sohag','سوهاج','city'),
  ('sohag','طهطا','city'),
  ('sohag','طما','city'),
  ('sohag','تونس','city'),
  ('south-sinai','دهب','city'),
  ('south-sinai','نويبع','city'),
  ('south-sinai','سانت كاترينا','city'),
  ('south-sinai','شرم الشيخ','city'),
  ('suez','العين السخنة','city'),
  ('suez','السويس','city'),
  ('cairo','مدينة نصر','district'),
  ('cairo','مصر الجديدة','district'),
  ('cairo','المعادي','district'),
  ('cairo','شبرا','district'),
  ('cairo','الزيتون','district'),
  ('cairo','حدائق القبة','district'),
  ('cairo','عين شمس','district'),
  ('cairo','المطرية','district'),
  ('cairo','المرج','district'),
  ('cairo','السلام','district'),
  ('cairo','النزهة','district'),
  ('cairo','العباسية','district'),
  ('cairo','وسط البلد','district'),
  ('cairo','الزمالك','district'),
  ('cairo','السيدة زينب','district'),
  ('cairo','المقطم','district'),
  ('cairo','دار السلام','district'),
  ('cairo','البساتين','district'),
  ('cairo','التجمع الخامس','district'),
  ('cairo','الرحاب','district'),
  ('cairo','مدينتي','district'),
  ('cairo','بدر','district'),
  ('giza','6 أكتوبر','district'),
  ('giza','الدقي','district'),
  ('giza','المهندسين','district'),
  ('giza','العجوزة','district'),
  ('giza','إمبابة','district'),
  ('giza','بولاق الدكرور','district'),
  ('giza','الهرم','district'),
  ('giza','فيصل','district'),
  ('giza','العمرانية','district'),
  ('giza','الوراق','district'),
  ('giza','حدائق الأهرام','district'),
  ('giza','البدرشين','district'),
  ('giza','العياط','district'),
  ('alexandria','المنتزه','district'),
  ('alexandria','سيدي جابر','district'),
  ('alexandria','سموحة','district'),
  ('alexandria','محرم بك','district'),
  ('alexandria','العجمي','district'),
  ('alexandria','ميامي','district'),
  ('alexandria','المندرة','district'),
  ('alexandria','سيدي بشر','district'),
  ('alexandria','العامرية','district'),
  ('alexandria','كرموس','district'),
  ('alexandria','اللبان','district'),
  ('alexandria','المنشية','district')
)
insert into public.areas (governorate_id, name_ar, kind)
select g.id, v.name_ar, v.kind from v join public.governorates g on g.slug = v.governorate
on conflict (governorate_id, name_ar) do nothing;

create table public.artisan_areas (
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  area_id integer not null references public.areas (id),
  primary key (artisan_id, area_id)
);
create index on public.artisan_areas (area_id);

create table public.artisan_governorates (
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  governorate_id smallint not null references public.governorates (id),
  primary key (artisan_id, governorate_id)
);
create index on public.artisan_governorates (governorate_id);

-- الموقع لا يقرؤه إلا صاحبه؛ الزوار يحصلون على مسافة تقريبية فقط.
create table public.artisan_locations (
  artisan_id uuid primary key references public.artisan_profiles (user_id) on delete cascade,
  point extensions.geography(point, 4326) not null,
  radius_km smallint not null default 20 check (radius_km between 1 and 200),
  updated_at timestamptz not null default now()
);

alter table public.artisan_areas enable row level security;
alter table public.artisan_governorates enable row level security;
alter table public.artisan_locations enable row level security;
revoke all on public.artisan_areas, public.artisan_governorates, public.artisan_locations from anon, authenticated;
grant select on public.artisan_areas, public.artisan_governorates to anon, authenticated;
grant insert, delete on public.artisan_areas, public.artisan_governorates to authenticated;
grant select, insert, update, delete on public.artisan_locations to authenticated;

create policy artisan_areas_read on public.artisan_areas for select to anon, authenticated
  using (artisan_id = (select auth.uid()) or private.is_public_artisan(artisan_id));
create policy artisan_areas_write on public.artisan_areas for all to authenticated
  using (artisan_id = (select auth.uid()) and (select private.is_active_artisan()))
  with check (artisan_id = (select auth.uid()) and (select private.is_active_artisan()));
create policy artisan_governorates_read on public.artisan_governorates for select to anon, authenticated
  using (artisan_id = (select auth.uid()) or private.is_public_artisan(artisan_id));
create policy artisan_governorates_write on public.artisan_governorates for all to authenticated
  using (artisan_id = (select auth.uid()) and (select private.is_active_artisan()))
  with check (artisan_id = (select auth.uid()) and (select private.is_active_artisan()));
create policy location_own on public.artisan_locations for all to authenticated
  using (artisan_id = (select auth.uid()) and (select private.is_active_artisan()))
  with check (artisan_id = (select auth.uid()) and (select private.is_active_artisan()));

-- يحفظ الموقع مقربًا إلى نحو كيلومتر
create function public.set_my_location(p_lat double precision, p_lng double precision, p_radius smallint)
returns void language sql security invoker set search_path = '' as $$
  insert into public.artisan_locations (artisan_id, point, radius_km)
  values (
    (select auth.uid()),
    extensions.st_setsrid(extensions.st_makepoint(round(p_lng::numeric, 2)::float8, round(p_lat::numeric, 2)::float8), 4326)::extensions.geography,
    p_radius
  )
  on conflict (artisan_id) do update set point = excluded.point, radius_km = excluded.radius_km, updated_at = now();
$$;
revoke execute on function public.set_my_location(double precision, double precision, smallint) from public, anon;
grant execute on function public.set_my_location(double precision, double precision, smallint) to authenticated;

create function private.distance_to(a uuid, p_lat double precision, p_lng double precision)
returns table (km integer, in_radius boolean)
language sql stable security definer set search_path = '' as $$
  select greatest(1, ceil(d.m / 1000))::int, d.m <= l.radius_km * 1000
  from public.artisan_locations l
  cross join lateral (
    select extensions.st_distance(l.point, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography) as m
  ) d
  where l.artisan_id = a and p_lat is not null and p_lng is not null and private.is_public_artisan(a);
$$;
revoke execute on function private.distance_to(uuid, double precision, double precision) from public;
grant execute on function private.distance_to(uuid, double precision, double precision) to anon, authenticated;

-- البحث بصلاحيات المتصل، فتطبق RLS كما هي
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
  p_page integer default 1
)
returns table (
  user_id uuid, full_name text, governorate text, area_name text, profession text, icon text,
  experience_years smallint, available_now boolean, emergency boolean, accepts_requests boolean,
  avatar_path text, min_price numeric, distance_km integer, in_radius boolean, total bigint
)
language sql stable security invoker set search_path = '' as $$
  select a.user_id, p.full_name, g.name_ar, a.area_name, pr.name_ar, pr.icon,
         a.experience_years, a.available_now, a.emergency, a.accepts_requests,
         a.avatar_path, s.min_price, d.km, d.in_radius, count(*) over ()
  from public.artisan_profiles a
  join public.profiles p on p.id = a.user_id
  join public.professions pr on pr.id = a.primary_profession_id
  left join public.governorates g on g.id = p.governorate_id
  left join lateral (
    select min(x.price) as min_price from public.artisan_services x
    where x.artisan_id = a.user_id and x.price_type in ('fixed', 'from')
  ) s on true
  left join lateral private.distance_to(a.user_id, p_lat, p_lng) d on true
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
  order by
    case when p_sort = 'near' then d.km end asc nulls last,
    case when p_sort = 'experience' then a.experience_years end desc nulls last,
    case when p_sort = 'price' then s.min_price end asc nulls last,
    a.available_now desc, a.created_at desc, a.user_id
  limit 20 offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * 20;
$$;
