\set ON_ERROR_STOP on
-- يعتمد على حسابات rls_accounts.test.sql: a عميل، b صنايعي (سباك)
reset role;
update public.profiles set status = 'active' where id::text like '%0b';

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare n int; sub_ok int; sub_bad int; me uuid := auth.uid();
begin
  select s.id into sub_ok from public.profession_subcategories s join public.professions p on p.id = s.profession_id where p.slug = 'plumber' limit 1;
  select s.id into sub_bad from public.profession_subcategories s join public.professions p on p.id = s.profession_id where p.slug = 'painter' limit 1;
  insert into public.artisan_subcategories values (me, sub_ok);
  perform public.expect_error(format('insert into public.artisan_subcategories values (%L, %s)', me, sub_bad));
  update public.artisan_profiles set bio = 'نبذة', experience_years = 5, work_days = '{0,1}' where user_id = me;
  get diagnostics n = row_count; assert n = 1, 'edit own profile';
  insert into public.artisan_services (artisan_id, name, price_type, price) values (me, 'كشف تسريب', 'from', 100);
  perform public.expect_error(format($q$insert into public.artisan_services (artisan_id, name, price_type, price) values (%L, 'معاينة', 'inspection', 5)$q$, me));
  insert into public.portfolio_items (artisan_id, image_path) values (me, me || '/a.jpg');
  perform public.expect_error(format($q$insert into public.portfolio_items (artisan_id, image_path) values (%L, '00000000-0000-0000-0000-00000000000a/a.jpg')$q$, me));
  perform public.expect_error(format($q$update public.artisan_profiles set avatar_path = 'other/a.jpg' where user_id = %L$q$, me));
  insert into storage.objects (bucket_id, name) values ('artisan-media', me || '/a.jpg');
  perform public.expect_error($q$insert into storage.objects (bucket_id, name) values ('artisan-media', '00000000-0000-0000-0000-00000000000a/a.jpg')$q$);
  for i in 2..12 loop insert into public.portfolio_items (artisan_id, image_path) values (me, me || '/p' || i || '.jpg'); end loop;
  perform public.expect_error(format($q$insert into public.portfolio_items (artisan_id, image_path) values (%L, %L)$q$, me, me || '/p13.jpg'));
end $$;

-- غير منشور: لا يراه الزائر
reset role; set role anon; set request.jwt.claims = '';
do $$ begin
  assert (select count(*) from public.artisan_profiles) = 0, 'unpublished hidden';
  assert (select count(id) from public.profiles) = 0, 'no names';
  assert (select count(*) from public.artisan_services) = 0, 'services hidden';
  assert (select count(*) from public.portfolio_items) = 0, 'portfolio hidden';
end $$;

reset role; set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
update public.artisan_profiles set is_published = true where user_id = auth.uid();

reset role; set role anon; set request.jwt.claims = '';
do $$ begin
  assert (select count(*) from public.artisan_profiles) = 1, 'published visible';
  assert (select count(id) from public.profiles) = 1, 'only artisan name';
  assert (select count(*) from public.artisan_services) = 1, 'services visible';
  assert (select count(*) from public.portfolio_items) = 12, 'portfolio visible';
  perform public.expect_error('select status from public.profiles');
  perform public.expect_error('select * from public.profile_private');
  perform public.expect_error('delete from public.portfolio_items');
  perform public.expect_error($q$insert into storage.objects (bucket_id, name) values ('artisan-media', 'x/a.jpg')$q$);
end $$;

reset role; set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare n int; b uuid := '00000000-0000-0000-0000-00000000000b';
begin
  assert (select count(*) from public.profile_private) = 1, 'customer never sees artisan phone';
  update public.artisan_profiles set bio = 'x' where user_id = b; get diagnostics n = row_count; assert n = 0, 'no edit others';
  delete from public.artisan_services where artisan_id = b; get diagnostics n = row_count; assert n = 0, 'no delete services';
  delete from public.portfolio_items where artisan_id = b; get diagnostics n = row_count; assert n = 0, 'no delete portfolio';
  delete from storage.objects; get diagnostics n = row_count; assert n = 0, 'no delete media';
  perform public.expect_error(format($q$insert into public.artisan_services (artisan_id, name, price_type) values (%L, 'xx', 'agreement')$q$, b));
  perform public.expect_error($q$insert into storage.objects (bucket_id, name) values ('artisan-media', '00000000-0000-0000-0000-00000000000a/a.jpg')$q$);
end $$;

reset role;
update public.profiles set status = 'suspended' where id::text like '%0b';
set role anon; set request.jwt.claims = '';
do $$ begin assert (select count(*) from public.artisan_profiles) = 0, 'suspended hidden'; end $$;

reset role;
update public.profiles set status = 'active' where id::text like '%0b';
update public.artisan_profiles set primary_profession_id = (select id from public.professions where slug = 'painter');
do $$ begin assert (select count(*) from public.artisan_subcategories) = 0, 'subcategories cleared'; end $$;
\echo PROFILE RLS TESTS PASSED
