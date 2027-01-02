\set ON_ERROR_STOP on
-- a و d عميلان
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active';
delete from public.notifications; delete from public.push_subscriptions;
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
begin
  perform public.expect_error($q$select public.save_push('https://evil.example/x')$q$);
  perform public.expect_error($q$select public.save_push('http://fcm.googleapis.com/x')$q$);
  perform public.expect_error('select * from public.push_config');
  perform public.expect_error('select * from public.push_subscriptions');
  perform public.expect_error($q$select * from public.push_claim('wrong')$q$);
  perform public.expect_error($q$select * from public.push_keys('wrong')$q$);
  for i in 1..7 loop perform public.save_push('https://fcm.googleapis.com/fcm/send/a' || i); end loop;
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$ begin perform public.remove_push('https://fcm.googleapis.com/fcm/send/a1'); end $$;

reset role; set request.jwt.claims = '';
do $$
begin
  assert (select count(*) from public.push_subscriptions) = 5, 'five devices, others cannot remove';
  insert into public.notifications (user_id, type) values ('00000000-0000-0000-0000-00000000000a', 'comment');
  perform set_config('test.secret', (select secret from public.push_config), false);
end $$;
set role anon;
do $$
declare s text := current_setting('test.secret');
begin
  assert (select public_key from public.push_keys(s)) is null, 'no keys yet';
  assert (select public_key from public.push_keys(s, 'pub', 'priv')) = 'pub', 'first keys stored';
  assert (select public_key from public.push_keys(s, 'other', 'other')) = 'pub', 'keys never replaced';
  assert (select count(*) from public.push_claim(s)) = 5, 'claim devices';
  assert (select count(*) from public.push_claim(s)) = 0, 'claimed once';
  perform public.push_drop(s, 'https://fcm.googleapis.com/fcm/send/a1');
end $$;
reset role;
do $$ begin assert (select count(*) from public.push_subscriptions) = 4, 'dropped'; end $$;
update public.push_config set public_key = null, private_key = null;
\echo PUSH TESTS PASSED
