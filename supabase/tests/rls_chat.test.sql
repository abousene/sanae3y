\set ON_ERROR_STOP on
-- a عميل، b و e صنايعية، d عميل ثان
reset role; set request.jwt.claims = '';
update public.profiles set status = 'active';
delete from public.notifications;
set role authenticated;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
begin
  -- الصنايعي لا يبادر بمراسلة عميل دون عرض على طلبه
  perform public.expect_error($q$select public.start_conversation('00000000-0000-0000-0000-00000000000a')$q$);
  perform public.expect_error($q$select public.start_conversation('00000000-0000-0000-0000-00000000000d', (select id from public.t where name = 'x'))$q$);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare c uuid;
begin
  perform public.expect_error($q$select public.start_conversation('00000000-0000-0000-0000-00000000000d')$q$);
  c := public.start_conversation('00000000-0000-0000-0000-00000000000b');
  assert c = public.start_conversation('00000000-0000-0000-0000-00000000000b'), 'one per pair';
  insert into public.t values ('c', c);
  perform public.send_message(c, 'السلام عليكم');
  perform public.send_message(c, 'متى تقدر تيجي؟');
  perform public.expect_error(format($q$select public.send_message(%L, '   ')$q$, c));
  perform public.expect_error(format($q$select public.send_message(%L, null, 'x/y/z.jpg')$q$, c));
  insert into storage.objects (bucket_id, name) values ('chat-media', auth.uid() || '/' || c || '/a.jpg');
  perform public.send_message(c, null, auth.uid() || '/' || c || '/a.jpg');
  perform public.expect_error('insert into public.messages (conversation_id, sender_id, body) select id, customer_id, ''x'' from public.conversations');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
do $$
declare c uuid := (select id from public.t where name = 'c');
begin
  assert (select count(*) from public.conversations) = 0, 'outsider no conversations';
  assert (select count(*) from public.messages) = 0, 'outsider no messages';
  assert (select count(*) from public.notifications) = 0, 'outsider no notifications';
  assert (select count(*) from public.my_conversations(c)) = 0, 'outsider no head';
  assert (select count(*) from storage.objects where bucket_id = 'chat-media') = 0, 'outsider no chat media';
  perform public.expect_error(format($q$select public.send_message(%L, 'دخيل')$q$, c));
  perform public.expect_error(format($q$select public.read_conversation(%L)$q$, c));
  perform public.expect_error(format($q$select public.set_block(%L, true)$q$, c));
  perform public.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('chat-media', '00000000-0000-0000-0000-00000000000d/%s/a.jpg')$q$, c));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare c uuid := (select id from public.t where name = 'c'); s record;
begin
  assert (select messages from public.unread_counts()) = 3, 'unread 3';
  assert (select count(*) from public.notifications where type = 'message') = 1, 'message notices merge';
  assert (select unread from public.my_conversations()) = 3, 'list unread';
  select * into s from public.read_conversation(c);
  assert s.last_id > 0 and s.other_read = s.last_id, 'read state';
  assert (select messages from public.unread_counts()) = 0, 'read';
  perform public.set_notification_mutes(array['messages']);
  perform public.expect_error($q$select public.set_notification_mutes(array['bogus'])$q$);
  perform public.send_message(c, 'وعليكم السلام');
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare c uuid := (select id from public.t where name = 'c'); r uuid;
begin
  perform public.read_conversation(c);
  perform public.send_message(c, 'تمام');
  r := public.create_request('painter', 'giza', 'طلب للإشعارات', 'وصف طويل بما يكفي');
  insert into public.t values ('n', r);
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare c uuid := (select id from public.t where name = 'c'); r uuid := (select id from public.t where name = 'n');
begin
  assert not exists (select 1 from public.notifications where type = 'message' and read_at is null), 'muted';
  assert exists (select 1 from public.notifications where type = 'new_request' and request_id = r), 'eligible artisan told';
  perform public.submit_quotation(r, 100, 'وصف العمل كاملا', 1, current_date + 7);
  perform public.set_block(c, true);
  perform public.expect_error(format($q$select public.send_message(%L, 'بعد الحظر')$q$, c));
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare c uuid := (select id from public.t where name = 'c'); r uuid := (select id from public.t where name = 'n');
begin
  perform public.expect_error(format($q$select public.send_message(%L, 'محظور')$q$, c));
  assert (select blocked and not blocked_by_me from public.my_conversations(c)), 'blocked flag';
  perform public.set_block(c, false);
  perform public.expect_error(format($q$select public.send_message(%L, 'لا أستطيع رفع حظر غيري')$q$, c));
  assert exists (select 1 from public.notifications where type = 'quoted' and request_id = r), 'customer told';
  perform public.accept_quotation(q.id, q.updated_at) from public.quotations q where q.request_id = r;
  perform public.mark_notifications_read();
  assert (select notifications from public.unread_counts()) = 0, 'all read';
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare c uuid := (select id from public.t where name = 'c'); r uuid := (select id from public.t where name = 'n'); i int;
begin
  assert exists (select 1 from public.notifications where type = 'quote_accepted' and request_id = r), 'artisan told';
  perform public.set_block(c, false);
  perform public.advance_request(r, 'confirm');
  begin
    for i in 1..25 loop perform public.send_message(c, 'تكرار'); end loop;
    raise exception 'no rate limit';
  exception when others then
    assert sqlerrm = 'too_fast', sqlerrm;
  end;
end $$;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
begin
  assert exists (select 1 from public.notifications where type = 'confirm' and read_at is null), 'status notice';
  assert not exists (select 1 from public.notifications where type = 'quoted' and read_at is null), 'no self notice';
end $$;

set role anon; set request.jwt.claims = '';
select public.expect_error('select * from public.messages');
select public.expect_error('select * from public.unread_counts()');
reset role;
\echo CHAT TESTS PASSED
