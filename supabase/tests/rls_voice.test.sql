\set ON_ERROR_STOP on
-- a عميل، e نقاش (b غيّر مهنته في اختبار سابق)
reset role; set request.jwt.claims = '';
delete from public.service_requests;
delete from public.notification_mutes;
update public.artisan_profiles set emergency = (user_id = '00000000-0000-0000-0000-00000000000e'), is_published = true;
update public.profiles set status = 'active';
delete from public.blocks;

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid; p text;
begin
  r := public.create_request('painter', 'giza', 'طوارئ دهان', 'طلب طوارئ عاجل جدا', p_urgency => 'emergency');
  insert into public.t values ('em', r);
  assert public.alerted_count(r) = 1, 'only the emergency artisan';
  p := auth.uid() || '/' || r || '/v.webm';
  insert into storage.objects (bucket_id, name) values ('request-voice', p);
  perform public.expect_error(format('select public.set_request_voice(%L, %L)', r, 'x/y/v.webm'));
  perform public.expect_error(format('select public.set_request_voice(%L, %L)', r, auth.uid() || '/' || r || '/v.exe'));
  perform public.set_request_voice(r, p);
  perform public.expect_error(format('select public.set_request_voice(%L, %L)', r, p));
  perform public.create_request('painter', 'giza', 'طوارئ ثانية', 'طلب طوارئ عاجل جدا', p_urgency => 'emergency');
  perform public.create_request('painter', 'giza', 'طوارئ ثالثة', 'طلب طوارئ عاجل جدا', p_urgency => 'emergency');
  perform public.expect_error($q$select public.create_request('painter', 'giza', 'طوارئ رابعة', 'طلب طوارئ عاجل جدا', p_urgency => 'emergency')$q$);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e"}';
do $$
begin
  assert (select count(*) from public.notifications where type = 'emergency_request') = 3, 'emergency artisan alerted';
  assert (select count(*) from storage.objects where bucket_id = 'request-voice') = 1, 'eligible hears voice';
  assert public.alerted_count((select id from public.t where name = 'em')) = 0, 'count is for owner only';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$ begin
  assert (select count(*) from public.notifications where type = 'emergency_request') = 0, 'not willing, not alerted';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000f"}';
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'request-voice') = 0, 'other profession cannot hear';
end $$;

-- لا أحد يستقبل الطوارئ: يصل التنبيه لكل المناسبين
reset role; set request.jwt.claims = '';
delete from public.service_requests;
update public.artisan_profiles set emergency = false;
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare r uuid;
begin
  r := public.create_request('painter', 'giza', 'طوارئ دهان', 'طلب طوارئ عاجل جدا', p_urgency => 'emergency');
  assert public.alerted_count(r) = 1, 'fallback to all eligible';
end $$;
reset role; set request.jwt.claims = '';
\echo VOICE TESTS PASSED
