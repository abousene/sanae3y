\set ON_ERROR_STOP on
-- a عميل، b و e صنايعية، c إدارة، d عميل ثان. x طلب مغلق بين a و b.
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active', full_name = 'منى السيد' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set status = 'active';
update public.artisan_profiles set is_published = true;
set role authenticated;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$
declare r uuid := (select id from public.t where name = 'x');
begin
  perform public.expect_error(format('select public.submit_review(%L, 5, 5, 5, 5, 5)', r));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
begin
  perform public.expect_error(format('select public.submit_review(%L, 5, 5, 5, 5, 5)', (select id from public.t where name = 'x')));
  perform public.expect_error('update public.artisan_profiles set rating_avg = 5 where user_id = auth.uid()');
  perform public.expect_error('update public.artisan_profiles set is_verified = true where user_id = auth.uid()');
  perform public.expect_error('select public.set_favorite(''00000000-0000-0000-0000-00000000000e'', true)');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare x uuid := (select id from public.t where name = 'x'); open_request uuid; v uuid;
begin
  open_request := public.create_request('painter', 'giza', 'طلب لم يكتمل', 'وصف طويل بما يكفي');
  perform public.expect_error(format('select public.submit_review(%L, 5, 5, 5, 5, 5)', open_request));
  perform public.expect_error(format('select public.submit_review(%L, 6, 5, 5, 5, 5)', x));
  perform public.expect_error('insert into public.reviews (request_id, customer_id, artisan_id, stars, quality, punctuality, behavior, value) select request_id, customer_id, artisan_id, 5,5,5,5,5 from public.bookings limit 1');
  perform public.submit_review(x, 4, 5, 3, 5, 4, 'شغل كويس');
  perform public.submit_review(x, 2, 5, 3, 5, 4, 'عدلت رأيي');
  assert (select count(*) from public.reviews) = 1, 'one per request';
  select id into v from public.reviews;
  insert into public.t values ('rev', v);
  perform public.expect_error(format($q$select public.report_review(%L, 'fake')$q$, v));
  perform public.set_favorite('00000000-0000-0000-0000-00000000000b', true);
  perform public.set_favorite('00000000-0000-0000-0000-00000000000b', true);
  assert (select count(*) from public.favorites) = 1, 'no duplicate favorite';
  perform public.expect_error('select public.set_favorite(''00000000-0000-0000-0000-00000000000d'', true)');
end $$;

reset role; set role anon; set request.jwt.claims = '';
do $$
begin
  assert (select first_name from public.artisan_reviews('00000000-0000-0000-0000-00000000000b')) = 'منى', 'first name only';
  assert (select rating_avg = 2 and rating_count = 1 from public.artisan_profiles where user_id = '00000000-0000-0000-0000-00000000000b'), 'rating';
  perform public.expect_error('select * from public.reviews');
  perform public.expect_error('select * from public.favorites');
  perform public.expect_error('select * from public.verification_requests');
end $$;
reset role; set role authenticated;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e"}';
do $$
declare v uuid := (select id from public.t where name = 'rev');
begin
  assert (select count(*) from public.reviews) = 0, 'other artisan sees no raw review';
  perform public.expect_error(format($q$select public.reply_review(%L, 'ليس تقييمي')$q$, v));
  perform public.report_review(v, 'abuse');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare v uuid := (select id from public.t where name = 'rev'); r uuid; s record;
begin
  assert (select count(*) from public.favorites) = 0, 'artisan cannot see who saved him';
  assert exists (select 1 from public.notifications where type = 'review'), 'review notice';
  perform public.reply_review(v, 'شكرا على رأيك');
  perform public.expect_error(format($q$select public.reply_review(%L, 'رد ثان')$q$, v));

  r := public.start_verification('محمد أحمد علي حسن');
  insert into public.t values ('ver', r);
  perform public.expect_error(format('select public.send_verification(%L)', r));
  perform public.expect_error(format($q$select public.add_verification_document(%L, 'id_front', 'x/y/z.jpg')$q$, r));
  insert into storage.objects (bucket_id, name) values ('identity-docs', auth.uid() || '/' || r || '/a.jpg'), ('identity-docs', auth.uid() || '/' || r || '/b.jpg');
  perform public.add_verification_document(r, 'id_front', auth.uid() || '/' || r || '/a.jpg');
  perform public.add_verification_document(r, 'id_back', auth.uid() || '/' || r || '/b.jpg');
  perform public.send_verification(r);
  perform public.expect_error('select public.start_verification(''محمد أحمد علي حسن'')');
  perform public.expect_error(format($q$select public.review_verification(%L, 'verified')$q$, r));
  assert (select count(*) from storage.objects where bucket_id = 'identity-docs') = 0, 'owner cannot read documents back';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
begin
  perform public.expect_error(format('select public.submit_review(%L, 5, 5, 5, 5, 5)', (select id from public.t where name = 'x')));
  assert (select count(*) from public.verification_requests) = 0, 'customer sees no verification';
  assert (select count(*) from public.verification_documents) = 0, 'customer sees no documents';
  assert (select count(*) from storage.objects where bucket_id = 'identity-docs') = 0, 'customer sees no identity files';
  perform public.expect_error(format($q$select public.moderate_review(%L, true, 'سبب طويل بما يكفي')$q$, (select id from public.t where name = 'rev')));
end $$;

reset role;
update public.admin_users set role_code = 'admin';
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}';
do $$ begin perform public.expect_error(format($q$select public.review_verification(%L, 'verified')$q$, (select id from public.t where name = 'ver'))); end $$;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal2"}';
do $$
declare v uuid := (select id from public.t where name = 'ver');
begin
  assert (select count(*) from storage.objects where bucket_id = 'identity-docs') = 2, 'admin reads documents';
  perform public.expect_error(format($q$select public.review_verification(%L, 'rejected')$q$, v));
  perform public.review_verification(v, 'verified');
  perform public.moderate_review((select id from public.t where name = 'rev'), true, 'ألفاظ مخالفة للسياسة');
end $$;

reset role; set request.jwt.claims = '';
do $$
begin
  assert (select is_verified and rating_count = 0 and rating_avg is null from public.artisan_profiles where user_id = '00000000-0000-0000-0000-00000000000b'), 'verified, hidden review not counted';
  update public.profiles set full_name = 'اسم آخر' where id = '00000000-0000-0000-0000-00000000000b';
  assert not (select is_verified from public.artisan_profiles where user_id = '00000000-0000-0000-0000-00000000000b'), 'rename removes badge';
end $$;
\echo REVIEW TESTS PASSED
