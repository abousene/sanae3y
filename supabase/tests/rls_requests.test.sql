\set ON_ERROR_STOP on
-- a عميل، d عميل ثان، b صنايعي (نقاش، الجيزة + القاهرة)، e صنايعي ثان، f صنايعي بمهنة أخرى
reset role; set request.jwt.claims = '';
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000e', '201500000011', '{"role":"artisan","full_name":"Artisan E","accepted_terms":"v1","profession":"painter","governorate":"giza"}'),
  ('00000000-0000-0000-0000-00000000000f', '201500000012', '{"role":"artisan","full_name":"Artisan F","accepted_terms":"v1","profession":"plumber","governorate":"giza"}');
update public.artisan_profiles set is_published = true;
create table public.t (name text primary key, id uuid);
grant all on public.t to authenticated;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid;
begin
  r := public.create_request('painter', 'giza', 'دهان غرفة', 'دهان غرفة نوم كاملة', p_address => 'شارع 1');
  insert into public.t values ('r', r);
  insert into public.t values ('draft', public.create_request('painter', 'aswan', 'دهان صالة', 'دهان الصالة كلها', p_publish => false));
  perform public.add_request_photo(r, auth.uid() || '/' || r || '/a.jpg');
  insert into storage.objects (bucket_id, name) values ('request-media', auth.uid() || '/' || r || '/a.jpg');
  perform public.expect_error(format('select public.add_request_photo(%L, %L)', r, 'x/y/a.jpg'));
  perform public.expect_error($q$select public.create_request('painter', 'giza', 'x', 'y')$q$);
  perform public.expect_error($q$select public.create_request('painter', 'giza', 'طلب قديم', 'وصف طويل بما يكفي', p_date => '2000-01-01')$q$);
  perform public.expect_error($q$insert into public.service_requests (customer_id, profession_id, governorate_id, title, description) values (auth.uid(), 1, 1, 'xxxxxx', 'xxxxxxxxxxxx')$q$);
  perform public.expect_error('update public.service_requests set status = ''completed''');
  assert (select count(*) from public.service_requests) = 2, 'own requests';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  assert (select count(*) from public.service_requests) = 0, 'other customer sees nothing';
  assert (select count(*) from storage.objects where bucket_id = 'request-media') = 0, 'photos private';
  perform public.expect_error(format('select public.cancel_request(%L)', r));
  perform public.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('request-media', %L)$q$, auth.uid() || '/' || r || '/b.jpg'));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000f"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  assert (select count(*) from public.service_requests) = 0, 'other profession';
  perform public.expect_error(format($q$select public.submit_quotation(%L, 100, 'وصف العمل كاملا', 2, current_date + 7)$q$, r));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  assert (select count(*) from public.service_requests) = 1, 'eligible sees published only, not drafts';
  assert (select count(*) from public.request_private) = 0, 'address hidden before acceptance';
  assert (select count(*) from storage.objects where bucket_id = 'request-media') = 1, 'eligible sees photos';
  insert into public.t values ('qb', public.submit_quotation(r, 900, 'دهان كامل مع المعجون', 3, current_date + 7));
  perform public.submit_quotation(r, 800, 'دهان كامل مع المعجون', 3, current_date + 7);
  assert (select count(*) from public.quotations) = 1, 'one per artisan';
  assert (select count(*) from public.quotation_revisions) = 1, 'revision kept';
  assert (select count(*) from public.booking_contact(r)) = 0, 'no contact yet';
  perform public.expect_error(format($q$select public.accept_quotation(%L, now())$q$, (select id from public.t where name = 'qb')));
  perform public.expect_error($q$update public.quotations set status = 'accepted'$q$);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  insert into public.t values ('qe', public.submit_quotation(r, 700, 'دهان بدون خامات', 2, current_date + 7));
  assert (select count(*) from public.quotations) = 1, 'cannot see competitor price';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid := (select id from public.t where name = 'r'); q public.quotations;
begin
  assert (select status from public.service_requests where id = r) = 'offers', 'status offers';
  assert (select count(*) from public.quotations) = 2, 'customer compares';
  select * into q from public.quotations where id = (select id from public.t where name = 'qb');
  perform public.expect_error(format($q$select public.accept_quotation(%L, %L)$q$, q.id, q.updated_at - interval '1 second'));
  perform public.accept_quotation(q.id, q.updated_at);
  assert (select count(*) from public.quotations where status = 'accepted') = 1, 'accepted';
  assert (select count(*) from public.quotations where status = 'rejected') = 1, 'others rejected';
  assert (select price from public.bookings) = 800, 'booking price';
  assert (select phone from public.booking_contact(r)) = '01112345678', 'artisan phone after acceptance';
  perform public.expect_error(format($q$select public.accept_quotation(%L, %L)$q$, (select id from public.t where name = 'qe'), now()));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  assert (select address from public.request_private) = 'شارع 1', 'winner sees address';
  assert (select phone from public.booking_contact(r)) = '01012345678', 'customer phone';
  perform public.expect_error(format($q$select public.submit_quotation(%L, 1, 'تعديل بعد القبول هنا', 1, current_date + 1)$q$, r));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  assert (select count(*) from public.request_private) = 0, 'loser no address';
  assert (select count(*) from public.booking_contact(r)) = 0, 'loser no phone';
  assert (select count(*) from public.bookings) = 0, 'loser no booking';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid := (select id from public.t where name = 'r');
begin
  perform public.cancel_request(r, 'تغيرت الخطة');
  assert (select count(*) from public.booking_contact(r)) = 0, 'contact hidden after cancel';
  perform public.expect_error(format('select public.publish_request(%L)', r));
  perform public.publish_request((select id from public.t where name = 'draft'));
end $$;

reset role; set role anon; set request.jwt.claims = '';
do $$ begin
  perform public.expect_error('select * from public.service_requests');
  perform public.expect_error($q$select public.create_request('painter', 'giza', 'xxxxxx', 'xxxxxxxxxxxx')$q$);
end $$;
reset role;
\echo REQUEST TESTS PASSED
