\set ON_ERROR_STOP on

-- a: عميل، b: صنايعي، c: حساب بلا هاتف يطلب دور مدير، d: عميل ثانٍ
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', '201012345678', '{"role":"customer","full_name":"Customer A","accepted_terms":"v1"}'),
  ('00000000-0000-0000-0000-00000000000b', '201112345678', '{"role":"artisan","full_name":"Artisan B","accepted_terms":"v1","profession":"plumber","governorate":"giza","area":"الهرم"}'),
  ('00000000-0000-0000-0000-00000000000c', null, '{"role":"super_admin","full_name":"x"}'),
  ('00000000-0000-0000-0000-00000000000d', '201212345678', '{"full_name":"Customer D","accepted_terms":"v1"}');

create function public.expect_error(q text) returns void language plpgsql as $$
declare failed boolean := false;
begin
  begin execute q; exception when others then failed := true; end;
  if not failed then raise exception 'ALLOWED: %', q; end if;
end $$;

do $$ begin
  assert (select role::text from public.profiles where id::text like '%0b') = 'artisan', 'artisan role';
  assert (select role::text from public.profiles where id::text like '%0c') = 'customer', 'admin role refused';
  assert (select phone from public.profile_private where user_id::text like '%0a') = '01012345678', 'phone synced';
  assert (select count(*) from public.artisan_profiles) = 1, 'artisan profile';
  assert (select count(*) from public.user_consents) = 6, 'consents';
  assert (select count(*) from public.professions) = 24, 'professions';
  assert (select count(*) from public.governorates) = 27, 'governorates';
  perform public.expect_error($q$insert into auth.users values (gen_random_uuid(), '201500000001', '{"full_name":"no terms"}')$q$);
  perform public.expect_error($q$insert into auth.users values (gen_random_uuid(), '201500000002', '{"role":"artisan","accepted_terms":"v1","governorate":"giza"}')$q$);
  perform public.expect_error($q$insert into auth.users values (gen_random_uuid(), '15550001111', '{"accepted_terms":"v1"}')$q$);
end $$;
update auth.users set phone = '201512345678' where id::text like '%0d';
do $$ begin assert (select phone from public.profile_private where user_id::text like '%0d') = '01512345678', 'phone change'; end $$;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare n int;
begin
  assert (select count(*) from public.profiles) = 1, 'own profile only';
  assert (select count(*) from public.profile_private) = 1, 'own phone only';
  assert (select count(*) from public.artisan_profiles) = 0, 'no other artisan';
  update public.artisan_profiles set area_name = 'x'; get diagnostics n = row_count; assert n = 0, 'customer cannot edit artisan';
  update public.profiles set full_name = 'Hacked' where id <> auth.uid(); get diagnostics n = row_count; assert n = 0, 'others';
  update public.profiles set full_name = 'New Name' where id = auth.uid(); get diagnostics n = row_count; assert n = 1, 'own';
  update public.profile_private set contact_email = 'a@b.co' where user_id = auth.uid(); get diagnostics n = row_count; assert n = 1, 'email';
  insert into public.account_deletion_requests (user_id) values (auth.uid());
  perform public.expect_error('insert into public.account_deletion_requests (user_id) values (auth.uid())');
  perform public.expect_error($q$insert into public.account_deletion_requests (user_id) values ('00000000-0000-0000-0000-00000000000b')$q$);
  perform public.expect_error($q$update public.profile_private set phone = '01099999999'$q$);
  perform public.expect_error($q$update public.profiles set role = 'artisan'$q$);
  perform public.expect_error($q$update public.profiles set status = 'active'$q$);
  perform public.expect_error($q$insert into public.admin_users (user_id, role_code) values (auth.uid(), 'super_admin')$q$);
  perform public.expect_error('select * from public.admin_users');
  perform public.expect_error('select * from public.rate_limits');
  perform public.expect_error('delete from public.professions');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare n int;
begin
  assert (select count(*) from public.profiles) = 1, 'artisan sees no customer';
  update public.artisan_profiles set area_name = 'فيصل'; get diagnostics n = row_count; assert n = 1, 'artisan edits own';
end $$;

reset role;
update public.profiles set status = 'suspended' where id::text like '%0b';
set role authenticated;
do $$
declare n int;
begin
  update public.artisan_profiles set area_name = 'y'; get diagnostics n = row_count; assert n = 0, 'suspended';
end $$;

-- الأدوار الإدارية
reset role;
insert into public.admin_users (user_id, role_code) values ('00000000-0000-0000-0000-00000000000c', 'finance_manager');
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$ begin assert (select count(*) from public.profiles) = 1, 'finance cannot read users'; end $$;
reset role;
update public.admin_users set role_code = 'support';
set role authenticated;
do $$ begin assert (select count(*) from public.profiles) = 4, 'support reads users'; end $$;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
do $$ begin assert (select count(*) from public.profiles) = 1, 'needs 2FA'; end $$;

reset role;
set role anon;
set request.jwt.claims = '';
do $$
begin
  assert (select count(*) from public.professions) = 24, 'anon professions';
  perform public.expect_error('select * from public.profiles');
  assert (select count(*) from public.artisan_profiles) = 0, 'unpublished artisan hidden';
  for i in 1..10 loop assert public.rate_limit_hit('k'), 'within limit'; end loop;
  assert not public.rate_limit_hit('k'), 'limit reached';
end $$;

reset role;
\echo ALL RLS TESTS PASSED
