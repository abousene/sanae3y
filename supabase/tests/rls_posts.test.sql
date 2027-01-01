\set ON_ERROR_STOP on
-- a عميل، b صنايعي منشور، d عميل ثان
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active';
update public.artisan_profiles set is_published = true, primary_profession_id = (select id from public.professions where slug = 'plumber') where user_id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set governorate_id = (select id from public.governorates where slug = 'giza') where id = '00000000-0000-0000-0000-00000000000b';
delete from public.notifications; delete from public.blocks;
delete from public.t where name in ('offer', 'q', 'cm', 'pr');
set role authenticated;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare q uuid; r uuid;
begin
  perform public.expect_error($q$select public.create_post('offer', 'أقدم خدمة ممتازة جدا', 'خدمة عميل')$q$);
  perform public.expect_error($q$select public.create_post('question', 'كلمني على 010 1234 5678')$q$);
  perform public.expect_error($q$select public.create_post('question', 'رقمي ٠١٠١٢٣٤٥٦٧٨')$q$);
  perform public.expect_error($q$select public.create_post('post', 'صورة غيري', null, null, null, null, '00000000-0000-0000-0000-00000000000d/a.jpg')$q$);
  perform public.expect_error('select * from public.posts');
  perform public.expect_error('select * from public.content_reports');
  q := public.create_post('question', 'ما أفضل طريقة لعلاج رطوبة الحائط؟');
  insert into public.t values ('q', q);
  r := public.create_request('plumber', 'giza', 'طلب عام للعرض', 'وصف كامل للطلب العام', p_address => 'عنوان سري 9');
  insert into public.t values ('pr', r);
  assert not exists (select 1 from public.feed('services', p_id => r)), 'private by default';
  perform public.set_request_public(r, true);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare o uuid; c uuid; q uuid := (select id from public.t where name = 'q');
begin
  o := public.create_post('offer', 'تركيب وصيانة السباكة بالكامل', 'خدمة سباكة', p_price => 200);
  insert into public.t values ('offer', o);
  assert (select profession_slug from public.feed('services', p_id => o)) is not null, 'offer uses profile';
  assert (select can_quote from public.feed('services', p_id => (select id from public.t where name = 'pr'))), 'eligible can quote';
  c := public.add_comment(q, 'اعزل الحائط أولًا');
  insert into public.t values ('cm', c);
  perform public.expect_error(format($q$select public.add_comment(%L, 'تعليق على خدمة')$q$, o));
  perform public.expect_error(format($q$select public.delete_post(%L)$q$, q));
  perform public.expect_error(format($q$select public.set_request_public(%L, false)$q$, (select id from public.t where name = 'pr')));
end $$;

reset role; set request.jwt.claims = '';
set role anon;
do $$
declare r record;
begin
  select * into r from public.feed('services', p_id => (select id from public.t where name = 'pr'));
  assert r.kind = 'request' and not r.can_quote and not r.mine, 'public sees request';
  assert position(' ' in r.author_name) = 0, 'first name only';
  assert to_jsonb(r)::text not like '%عنوان سري%', 'address never in feed';
  assert (select count(*) from public.post_comments_list((select id from public.t where name = 'q'))) = 1, 'public comments';
  perform public.expect_error($q$select public.create_post('post', 'زائر')$q$);
  perform public.expect_error($q$select * from public.admin_content_reports()$q$);
end $$;

reset role;
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
begin
  assert (select count(*) from public.notifications where type = 'comment') = 1, 'author notified';
  assert (select can_delete from public.post_comments_list((select id from public.t where name = 'q'))), 'post owner moderates';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$
declare q uuid := (select id from public.t where name = 'q');
begin
  perform public.expect_error(format($q$select public.delete_comment(%L)$q$, (select id from public.t where name = 'cm')));
  perform public.report_content('post', q, 'محتوى مخالف');
  perform public.report_content('post', q, 'محتوى مخالف مرة أخرى');
  perform public.expect_error(format($q$select public.admin_resolve_content(%L, true)$q$, q));
end $$;

reset role; set request.jwt.claims = '';
do $$
begin
  assert (select count(*) from public.content_reports where target_id = (select id from public.t where name = 'q')) = 1, 'one report each';
end $$;
\echo POSTS TESTS PASSED
