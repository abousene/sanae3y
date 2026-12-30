\set ON_ERROR_STOP on
-- يعتمد على الحسابات السابقة: a عميل، b صنايعي منشور (نقاش بعد الاختبار السابق)
reset role;
do $$ begin
  assert (select count(*) from public.areas) > 200, 'areas';
  assert (select count(distinct governorate_id) from public.areas) = 27, 'every governorate has areas';
end $$;
update public.artisan_profiles set experience_years = 5, is_published = true;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare me uuid := auth.uid();
begin
  perform public.set_my_location(30.0131, 31.2089, 10::smallint);
  insert into public.artisan_areas select me, id from public.areas where name_ar = 'الهرم';
  insert into public.artisan_governorates select me, id from public.governorates where slug = 'cairo';
  assert (select count(*) from public.artisan_locations) = 1, 'own location';
  assert (select round(extensions.st_x(point::extensions.geometry)::numeric, 4) from public.artisan_locations) = 31.21, 'rounded';
  perform public.expect_error($q$insert into public.artisan_areas values ('00000000-0000-0000-0000-00000000000a', 1)$q$);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare n int;
begin
  assert (select count(*) from public.artisan_locations) = 0, 'customer cannot read location';
  delete from public.artisan_areas; get diagnostics n = row_count; assert n = 0, 'no delete others';
  perform public.expect_error('select public.set_my_location(30, 31, 5::smallint)');
end $$;

reset role; set role anon; set request.jwt.claims = '';
do $$
declare r record;
begin
  perform public.expect_error('select * from public.artisan_locations');
  perform public.expect_error('select public.set_my_location(30, 31, 5::smallint)');
  assert (select count(*) from public.search_artisans()) = 1, 'all';
  assert (select count(*) from public.search_artisans(p_profession => 'painter', p_governorate => 'giza')) = 1, 'home governorate';
  assert (select count(*) from public.search_artisans(p_governorate => 'cairo')) = 1, 'extra governorate';
  assert (select count(*) from public.search_artisans(p_governorate => 'aswan')) = 0, 'other governorate';
  assert (select count(*) from public.search_artisans(p_profession => 'plumber')) = 0, 'other profession';
  assert (select count(*) from public.search_artisans(p_area => (select id from public.areas where name_ar = 'الهرم'))) = 1, 'area';
  assert (select count(*) from public.search_artisans(p_min_years => 6)) = 0, 'years';
  assert (select count(*) from public.search_artisans(p_max_price => 100)) = 1, 'price';
  assert (select count(*) from public.search_artisans(p_max_price => 99)) = 0, 'price low';
  select * into r from public.search_artisans(p_lat => 30.05, p_lng => 31.21, p_sort => 'near');
  assert r.distance_km between 4 and 6 and r.in_radius and r.total = 1, 'distance ' || r.distance_km;
  select * into r from public.search_artisans(p_lat => 31.2, p_lng => 29.9);
  assert r.distance_km > 150 and not r.in_radius, 'far';
  assert (select count(*) from public.search_artisans(p_lat => 31.2, p_lng => 29.9, p_max_km => 50)) = 0, 'max km';
end $$;

reset role;
update public.artisan_profiles set is_published = false;
set role anon;
do $$ begin
  assert (select count(*) from public.search_artisans()) = 0, 'unpublished never returned';
  assert (select count(*) from public.artisan_areas) = 0, 'areas hidden';
end $$;
reset role;
\echo SEARCH TESTS PASSED
