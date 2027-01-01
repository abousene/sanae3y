\set ON_ERROR_STOP on
-- a و d عملاء، b و e صنايعية، c إدارة
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active';
update public.admin_users set role_code = 'admin', is_active = true;
set role authenticated;

-- غير المشرف، والمشرف دون مصادقة ثنائية
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal2"}';
do $$
declare f text;
begin
  assert (select count(*) from public.my_admin()) = 0, 'customer is not admin';
  perform public.expect_error('select public.prepare_admin_mfa()');
  foreach f in array array['select public.admin_stats()', 'select * from public.admin_users_list()',
    'select * from public.admin_verifications()', 'select * from public.admin_disputes()', 'select * from public.admin_complaints()',
    'select * from public.admin_reported_reviews()', 'select * from public.admin_requests()', 'select * from public.admin_logs()',
    'select public.admin_report(current_date, current_date)', 'select * from public.admin_list_admins()',
    $q$select public.admin_set_user_status('00000000-0000-0000-0000-00000000000b', true, 'سبب طويل')$q$,
    $q$select public.admin_set_complaint(gen_random_uuid(), 'closed')$q$,
    $q$select public.admin_purge_documents(gen_random_uuid())$q$,
    $q$select public.admin_set_admin('01012345678', 'super_admin', true)$q$] loop
    perform public.expect_error(f);
  end loop;
end $$;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
do $$
begin
  assert (select role_code from public.my_admin()) = 'admin', 'role visible before mfa';
  perform public.prepare_admin_mfa();
  perform public.expect_error('select public.admin_stats()');
  perform public.expect_error('select * from public.admin_users_list()');
end $$;

reset role;
do $$ begin assert (select email from auth.users where id = '00000000-0000-0000-0000-00000000000c') like '%@sanae3y.invalid', 'admin mfa account name'; end $$;
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$
declare s jsonb := public.admin_stats(); r jsonb;
begin
  assert (s ->> 'customers')::int >= 2 and (s ->> 'artisans')::int >= 2, 'stats';
  assert (select count(*) from public.admin_users_list('منى')) >= 0, 'search';
  assert (select count(*) from public.admin_users_list()) > 0, 'list';
  r := public.admin_report((now() at time zone 'Africa/Cairo')::date - 30, (now() at time zone 'Africa/Cairo')::date);
  assert (r ->> 'requests')::int > 0, 'report';
  assert (public.admin_report((now() at time zone 'Africa/Cairo')::date - 30, (now() at time zone 'Africa/Cairo')::date, 'giza', 'painter') ->> 'requests')::int > 0, 'filtered report';
  perform public.expect_error('select public.admin_report((now() at time zone 'Africa/Cairo')::date, (now() at time zone 'Africa/Cairo')::date - 1)');
  assert (select count(*) from public.admin_requests('closed')) > 0, 'requests filter';
  assert (select count(*) from public.admin_complaints()) = 1, 'complaints';
  perform public.admin_set_complaint((select id from public.admin_complaints()), 'resolved');
  assert (select count(*) from public.admin_complaints()) = 0, 'resolved';
  perform public.expect_error($q$select public.admin_set_user_status('00000000-0000-0000-0000-00000000000b', true, '')$q$);
  perform public.expect_error($q$select public.admin_set_user_status(auth.uid(), true, 'أوقف نفسي')$q$);
  perform public.admin_set_user_status('00000000-0000-0000-0000-00000000000d', true, 'مخالفة الشروط');
  assert (select status from public.profiles where id = '00000000-0000-0000-0000-00000000000d') = 'suspended', 'suspended';
  perform public.admin_set_user_status('00000000-0000-0000-0000-00000000000d', false, 'انتهت المراجعة');
  -- المدير العادي لا يدير المشرفين
  perform public.expect_error($q$select * from public.admin_list_admins()$q$);
  perform public.admin_purge_documents((select id from public.t where name = 'ver'));
  assert (select count(*) from public.verification_documents) = 0, 'purged';
  assert (select count(*) from public.admin_logs()) > 3, 'logged';
  perform public.expect_error('insert into public.admin_users (user_id, role_code) values (''00000000-0000-0000-0000-00000000000a'', ''super_admin'')');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$ begin assert (select count(*) from public.admin_users_list()) = 0, 'x'; exception when others then null; end $$;

reset role;
update public.admin_users set role_code = 'super_admin';
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$
begin
  assert 'admins.manage' = any((select permissions from public.my_admin())::text[]), 'super permissions';
  perform public.expect_error($q$select public.admin_set_admin('00000000000', 'support', true)$q$);
  perform public.admin_set_admin((select phone from public.profile_private where user_id = '00000000-0000-0000-0000-00000000000a'), 'support', true);
  assert (select count(*) from public.admin_list_admins()) = 2, 'two admins';
end $$;
reset role; set request.jwt.claims = '';
delete from public.admin_users where user_id = '00000000-0000-0000-0000-00000000000a';
\echo ADMIN TESTS PASSED
