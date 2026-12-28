\set ON_ERROR_STOP on

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', '{"role":"client","full_name":"Client A"}'),
  ('00000000-0000-0000-0000-00000000000b', '{"role":"pro","full_name":"Pro B"}'),
  ('00000000-0000-0000-0000-00000000000c', '{"role":"admin","full_name":"x"}');

do $$ begin
  assert (select role from public.profiles where id::text like '%0b') = 'pro', 'pro role';
  assert (select role from public.profiles where id::text like '%0c') = 'client', 'admin role must be refused';
  assert (select count(*) from public.profile_private) = 3, 'private rows';
end $$;

-- ينفّذ أمرًا ويتوقع رفضه بسبب الصلاحيات
create function public.expect_denied(q text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'ALLOWED: %', q;
exception when insufficient_privilege then null;
end $$;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';

do $$
declare n int;
begin
  assert (select count(*) from public.profiles) = 1, 'reads own profile only';
  assert (select count(*) from public.profile_private) = 1, 'reads own phone only';
  assert (select count(*) from public.governorates) = 27, 'governorates';
  assert (select count(*) from public.trades) = 8, 'trades';

  update public.profiles set full_name = 'New Name', governorate_id = 1 where id = auth.uid();
  get diagnostics n = row_count; assert n = 1, 'updates own';
  update public.profiles set full_name = 'Hacked' where id::text like '%0b';
  get diagnostics n = row_count; assert n = 0, 'cannot update others';
  update public.profile_private set phone = '01012345678' where user_id::text like '%0b';
  get diagnostics n = row_count; assert n = 0, 'cannot update others phone';

  perform public.expect_denied($q$update public.profiles set role = 'pro'$q$);
  perform public.expect_denied($q$update public.profiles set status = 'active'$q$);
  perform public.expect_denied($q$delete from public.profiles$q$);
  perform public.expect_denied($q$insert into public.admins values (auth.uid())$q$);
  perform public.expect_denied($q$select * from public.admins$q$);
  perform public.expect_denied($q$delete from public.trades$q$);

  begin
    update public.profile_private set phone = '123' where user_id = auth.uid();
    raise exception 'bad phone accepted';
  exception when check_violation then null;
  end;
end $$;

-- الحساب الموقوف لا يعدّل
reset role;
update public.profiles set status = 'suspended' where id::text like '%0a';
set role authenticated;
do $$
declare n int;
begin
  update public.profiles set full_name = 'Again' where id = auth.uid();
  get diagnostics n = row_count; assert n = 0, 'suspended cannot update';
  update public.profile_private set phone = '01012345678' where user_id = auth.uid();
  get diagnostics n = row_count; assert n = 0, 'suspended cannot update phone';
end $$;

-- المدير يحتاج aal2
reset role;
insert into public.admins values ('00000000-0000-0000-0000-00000000000c');
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
do $$ begin assert (select count(*) from public.profiles) = 1, 'admin without 2FA'; end $$;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$ begin assert (select count(*) from public.profiles) = 3, 'admin with 2FA'; end $$;

-- الزائر
reset role;
set role anon;
set request.jwt.claims = '';
do $$ begin
  assert (select count(*) from public.trades) = 8, 'anon reads trades';
  perform public.expect_denied('select * from public.profiles');
  perform public.expect_denied('select * from public.profile_private');
end $$;

reset role;
\echo ALL RLS TESTS PASSED
