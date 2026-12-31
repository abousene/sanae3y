\set ON_ERROR_STOP on
-- a و d عملاء، b صنايعي (نقاش)، c مدير عام
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active';
update public.admin_users set role_code = 'super_admin', is_active = true where user_id = '00000000-0000-0000-0000-00000000000c';
insert into public.t values ('bphone', null) on conflict do nothing;
create table public.tp as select phone from public.profile_private where user_id = '00000000-0000-0000-0000-00000000000b';
grant select on public.tp to authenticated;
set role authenticated;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare p jsonb := public.my_plan();
begin
  assert p->>'enabled' = 'false' and p->>'photo_limit' = '12' and p->>'quote_limit' is null and p->>'featured' = 'false', 'locked: all free';
  assert p->'plans' = '[]'::jsonb, 'no prices while locked';
  perform public.expect_error('select public.admin_billing()');
  perform public.expect_error('select public.admin_set_billing(true)');
  perform public.expect_error($q$insert into public.payments (artisan_id) values (auth.uid())$q$);
  perform public.expect_error('select * from public.subscriptions');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$ begin perform public.expect_error('select public.my_plan()'); end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
do $$ begin perform public.expect_error('select public.admin_billing()'); end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$
declare ph text := (select phone from public.tp); first_end text;
begin
  perform public.expect_error('select public.admin_set_billing(true)');
  perform public.admin_save_plan('pro', 'المميزة', 100, 1000, 30, null, true, true);
  perform public.expect_error($q$select public.admin_save_plan('free', 'المجانية', 5, 5, 12, 10, false, true)$q$);
  perform public.admin_set_billing(true);
  perform public.expect_error(format('select public.admin_grant_subscription(%L, %L, %L, 100)', ph, 'pro', 'month'));
  perform public.admin_grant_subscription(ph, 'pro', 'month', 100, 'cash', 'R-001');
  first_end := public.admin_billing()->'subscriptions'->0->>'ends_at';
  perform public.expect_error(format('select public.admin_grant_subscription(%L, %L, %L, 100, %L, %L)', ph, 'pro', 'month', 'cash', 'R-001'));
  assert jsonb_array_length(public.admin_billing()->'subscriptions') = 1, 'duplicate payment rolls back';
  perform public.admin_grant_subscription(ph, 'pro', 'month', 0);
  assert (select count(*) from jsonb_array_elements(public.admin_billing()->'subscriptions') s
    where (s->>'ends_at')::timestamptz > first_end::timestamptz) = 1, 'renewal extends';
  assert jsonb_array_length(public.admin_billing()->'payments') = 1, 'grant has no payment';
  perform public.admin_refund_payment((public.admin_billing()->'payments'->0->>'id')::uuid, 'استرداد للاختبار');
  perform public.admin_save_plan('free', 'المجانية', 0, 0, 12, 1, false, true);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare p jsonb := public.my_plan();
begin
  assert p->>'code' = 'pro' and p->>'photo_limit' = '30' and p->>'featured' = 'true' and p->>'quote_limit' is null, 'pro benefits';
  assert p->'payments'->0->>'status' = 'refunded', 'own payment history';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$
declare s jsonb;
begin
  for s in select * from jsonb_array_elements(public.admin_billing()->'subscriptions') loop
    perform public.admin_cancel_subscription((s->>'id')::uuid, 'إلغاء للاختبار');
  end loop;
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$ begin
  insert into public.t values ('plan_request', public.create_request('painter', 'giza', 'طلب للباقات', 'دهان غرفة كاملة', p_address => 'شارع 2'));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare r uuid := (select id from public.t where name = 'plan_request'); d date := (now() at time zone 'Africa/Cairo')::date + 2;
begin
  assert public.my_plan()->>'code' = 'free', 'back to free';
  perform public.expect_error(format('select public.submit_quotation(%L, 100, %L, 1, %L)', r, 'وصف العمل كاملا', d));
end $$;

reset role; update public.subscription_plans set monthly_quote_limit = 1000 where code = 'free';
set role authenticated;
do $$
declare r uuid := (select id from public.t where name = 'plan_request'); d date := (now() at time zone 'Africa/Cairo')::date + 2;
begin
  perform public.submit_quotation(r, 100, 'وصف العمل كاملا', 1, d);
end $$;
reset role; update public.subscription_plans set monthly_quote_limit = 1 where code = 'free';
set role authenticated;
do $$
declare r uuid := (select id from public.t where name = 'plan_request'); d date := (now() at time zone 'Africa/Cairo')::date + 2;
begin
  -- تعديل عرض موجود لا يُحسب
  perform public.submit_quotation(r, 120, 'وصف العمل كاملا', 1, d);
end $$;
reset role; set request.jwt.claims = '';
update public.billing_settings set enabled = false where id;
\echo PLAN TESTS PASSED
