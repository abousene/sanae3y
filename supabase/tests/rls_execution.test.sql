\set ON_ERROR_STOP on
-- a عميل، b و e صنايعية (نقاش، الجيزة)، c إدارة، d عميل ثان
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active';
update public.artisan_profiles set is_published = true;

create function public.new_booking(p_name text) returns void language plpgsql as $$
declare r uuid;
begin
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
  r := public.create_request('painter', 'giza', 'طلب ' || p_name, 'وصف طويل بما يكفي');
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', false);
  perform public.submit_quotation(r, 500, 'وصف العمل كاملا', 2, current_date + 7);
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
  perform public.accept_quotation(q.id, q.updated_at) from public.quotations q where q.request_id = r;
  insert into public.t values (p_name, r);
end $$;
grant execute on function public.new_booking(text) to authenticated;

set role authenticated;
select public.new_booking('x');
select public.new_booking('y');

do $$
declare r uuid := (select id from public.t where name = 'x');
begin
  perform public.expect_error(format($q$select public.advance_request(%L, 'confirm')$q$, r));
  perform public.expect_error(format($q$select public.advance_request(%L, 'start')$q$, r));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e"}';
do $$
declare r uuid := (select id from public.t where name = 'x');
begin
  perform public.expect_error(format($q$select public.advance_request(%L, 'confirm')$q$, r));
  perform public.expect_error(format($q$select public.cancel_request(%L, 'سبب')$q$, r));
  perform public.expect_error(format($q$select public.open_dispute(%L, 'other', 'تفاصيل طويلة كفاية')$q$, r));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare r uuid := (select id from public.t where name = 'x'); d uuid;
begin
  perform public.advance_request(r, 'confirm');
  perform public.expect_error(format($q$select public.advance_request(%L, 'schedule', '2000-01-01')$q$, r));
  perform public.advance_request(r, 'schedule', current_date + 1);
  perform public.expect_error(format($q$select public.advance_request(%L, 'complete')$q$, r));
  perform public.advance_request(r, 'start');
  perform public.expect_error(format($q$select public.cancel_request(%L, 'سبب')$q$, r));
  perform public.expect_error(format($q$select public.advance_request(%L, 'close')$q$, r));
  d := public.open_dispute(r, 'price', 'خلاف على السعر المتفق عليه');
  insert into public.t values ('d', d);
  perform public.add_dispute_note(d, 'هذا ردي');
  insert into storage.objects (bucket_id, name) values ('dispute-evidence', auth.uid() || '/' || d || '/a.jpg');
  perform public.add_dispute_evidence(d, auth.uid() || '/' || d || '/a.jpg');
  perform public.expect_error(format($q$select public.advance_request(%L, 'complete')$q$, r));
  perform public.expect_error(format($q$select public.open_dispute(%L, 'other', 'نزاع ثان على نفس الطلب')$q$, r));
  perform public.expect_error(format($q$select public.resolve_dispute(%L, 'قرار من غير صلاحية')$q$, d));
  perform public.expect_error('update public.disputes set status = ''resolved''');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$
declare d uuid := (select id from public.t where name = 'd');
begin
  assert (select count(*) from public.disputes) = 0, 'outsider no dispute';
  assert (select count(*) from public.dispute_notes) = 0, 'outsider no notes';
  assert (select count(*) from storage.objects where bucket_id = 'dispute-evidence') = 0, 'outsider no evidence';
  perform public.expect_error(format($q$select public.add_dispute_note(%L, 'دخيل')$q$, d));
  perform public.expect_error(format($q$select public.withdraw_dispute(%L)$q$, d));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid := (select id from public.t where name = 'x'); d uuid := (select id from public.t where name = 'd');
begin
  assert (select count(*) from storage.objects where bucket_id = 'dispute-evidence') = 1, 'other party sees evidence';
  perform public.expect_error(format($q$select public.withdraw_dispute(%L)$q$, d));
  perform public.add_dispute_note(d, 'رد العميل');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare r uuid := (select id from public.t where name = 'x');
begin
  perform public.withdraw_dispute((select id from public.t where name = 'd'));
  assert (select status from public.service_requests where id = r) = 'in_progress', 'restored';
  perform public.advance_request(r, 'complete');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid := (select id from public.t where name = 'x'); y uuid := (select id from public.t where name = 'y');
begin
  perform public.advance_request(r, 'close');
  perform public.expect_error(format($q$select public.open_dispute(%L, 'other', 'بعد الإغلاق لا يصح')$q$, r));
  perform public.expect_error(format('select public.cancel_request(%L)', y));
  perform public.cancel_request(y, 'غيرت رأيي');
  assert (select cancelled_from::text || (cancelled_by = auth.uid())::text from public.service_requests where id = y) = 'selectedtrue', 'cancel record';

  perform public.file_complaint('00000000-0000-0000-0000-00000000000b', 'fake', 'بيانات الملف غير صحيحة');
  perform public.expect_error($q$select public.file_complaint('00000000-0000-0000-0000-00000000000b', 'fake', 'بلاغ مكرر على نفس الشخص')$q$);
  perform public.expect_error($q$select public.file_complaint('00000000-0000-0000-0000-00000000000d', 'fake', 'لا يبلغ عن حساب غير منشور')$q$);
  assert (select count(*) from public.complaints) = 1, 'own complaint';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$ begin assert (select count(*) from public.complaints) = 0, 'target cannot see complaint'; end $$;

-- قرار الإدارة
select public.new_booking('z');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare r uuid := (select id from public.t where name = 'z');
begin
  perform public.advance_request(r, 'confirm');
  insert into public.t values ('dz', public.open_dispute(r, 'other', 'تفاصيل النزاع الثاني'));
end $$;
reset role;
update public.admin_users set role_code = 'support';
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
do $$ begin perform public.expect_error(format($q$select public.resolve_dispute(%L, 'قرار بدون مصادقة ثنائية')$q$, (select id from public.t where name = 'dz'))); end $$;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$
begin
  perform public.resolve_dispute((select id from public.t where name = 'dz'), 'تم الاتفاق على إنهاء الطلب');
  assert (select count(*) from public.disputes where status = 'resolved') = 1, 'resolved';
end $$;

reset role; set role anon; set request.jwt.claims = '';
do $$ begin
  perform public.expect_error('select * from public.disputes');
  perform public.expect_error($q$select public.advance_request(gen_random_uuid(), 'start')$q$);
end $$;
reset role;
\echo EXECUTION TESTS PASSED
