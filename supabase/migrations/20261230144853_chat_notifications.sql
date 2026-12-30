-- المرحلة 7: المحادثة الداخلية والإشعارات. القراءة للطرفين فقط، والكتابة عبر الدوال.
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  request_id uuid references public.service_requests (id) on delete set null,
  customer_read bigint not null default 0,
  artisan_read bigint not null default 0,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (customer_id, artisan_id),
  check (customer_id <> artisan_id)
);
create index on public.conversations (artisan_id);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text check (char_length(body) between 1 and 1000),
  image_path text unique,
  created_at timestamptz not null default now(),
  check (body is not null or image_path is not null)
);
create index on public.messages (conversation_id, id desc);
create index on public.messages (sender_id, created_at);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  request_id uuid references public.service_requests (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
create unique index one_unread_message_notice on public.notifications (user_id, conversation_id)
  where type = 'message' and read_at is null;

-- الأنواع التي أوقفها المستخدم
create table public.notification_mutes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('new_requests','quotes','status','messages','disputes')),
  primary key (user_id, category)
);

create function private.notify(p_user uuid, p_type text, p_category text, p_request uuid, p_conversation uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user is not distinct from (select auth.uid())
    or exists (select 1 from public.notification_mutes where user_id = p_user and category = p_category) then
    return;
  end if;
  insert into public.notifications (user_id, type, request_id, conversation_id)
  values (p_user, p_type, p_request, p_conversation)
  on conflict (user_id, conversation_id) where type = 'message' and read_at is null
  do update set created_at = now();
end $$;

-- أحداث الطلب المسجلة هي مصدر إشعارات تغيّر الحالة
create function private.notify_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; b public.bookings;
begin
  select * into r from public.service_requests where id = new.request_id;
  if new.type = 'published' then
    perform private.notify(a.user_id, 'new_request', 'new_requests', r.id)
      from (select user_id from public.artisan_profiles
            where (user_id = r.target_artisan_id or (r.target_artisan_id is null and primary_profession_id = r.profession_id))
              and private.is_eligible(user_id, r)
            limit 200) a;
  elsif new.type in ('quoted','quote_updated','quote_withdrawn') then
    perform private.notify(r.customer_id, new.type, 'quotes', r.id);
  elsif new.type in ('confirm','schedule','start','complete','close','cancelled','disputed','dispute_withdrawn','dispute_resolved') then
    select * into b from public.bookings where request_id = r.id;
    if found then
      perform private.notify(u, new.type, case when new.type like 'disput%' then 'disputes' else 'status' end, r.id)
        from unnest(array[b.customer_id, b.artisan_id]) u;
    end if;
  end if;
  return null;
end $$;
create trigger notify_event after insert on public.request_events
  for each row execute function private.notify_event();

create function private.notify_quote() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('accepted','rejected') then
    perform private.notify(new.artisan_id, 'quote_' || new.status, 'quotes', new.request_id);
  end if;
  return null;
end $$;
create trigger notify_quote after update of status on public.quotations
  for each row when (old.status is distinct from new.status) execute function private.notify_quote();

create function private.notify_note() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(u, 'dispute_note', 'disputes', d.request_id)
    from public.disputes d join public.bookings b on b.request_id = d.request_id, unnest(array[b.customer_id, b.artisan_id]) u
    where d.id = new.dispute_id;
  return null;
end $$;
create trigger notify_note after insert on public.dispute_notes
  for each row execute function private.notify_note();

create function private.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := (select auth.uid());
begin
  if not exists (select 1 from public.profiles where id = v and status = 'active') then raise exception 'not_allowed'; end if;
  return v;
end $$;

create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id, blocked_id) in ((a, b), (b, a)));
$$;

create function private.in_conversation(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations where id = p and (select auth.uid()) in (customer_id, artisan_id));
$$;

-- العميل يراسل أي صنايعي منشور. الصنايعي لا يبدأ إلا مع صاحب طلب قدّم له عرضًا.
create function public.start_conversation(p_other uuid, p_request uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v uuid := private.require_user();
  v_role public.user_role;
  v_customer uuid; v_artisan uuid; v_id uuid;
begin
  select role into v_role from public.profiles where id = v;
  if v_role = 'customer' then v_customer := v; v_artisan := p_other;
  else v_customer := p_other; v_artisan := v; end if;
  if p_request is not null and not exists (
    select 1 from public.service_requests r where r.id = p_request and r.customer_id = v_customer
      and (r.target_artisan_id = v_artisan
        or exists (select 1 from public.quotations q where q.request_id = r.id and q.artisan_id = v_artisan and q.status in ('pending','accepted')))
  ) then p_request := null; end if;
  select id into v_id from public.conversations where customer_id = v_customer and artisan_id = v_artisan;
  if v_id is null then
    if v_role = 'customer' and not private.is_public_artisan(v_artisan) and p_request is null then raise exception 'not_found'; end if;
    if v_role <> 'customer' and p_request is null then raise exception 'not_allowed'; end if;
    if private.is_blocked(v_customer, v_artisan) then raise exception 'blocked'; end if;
    perform 1 from public.profiles where id = v for update;
    if (select count(*) from public.conversations where v in (customer_id, artisan_id) and created_at > now() - interval '1 day') >= 20 then
      raise exception 'limit_reached';
    end if;
    insert into public.conversations (customer_id, artisan_id, request_id) values (v_customer, v_artisan, p_request)
    on conflict (customer_id, artisan_id) do update set request_id = coalesce(excluded.request_id, public.conversations.request_id)
    returning id into v_id;
  elsif p_request is not null then
    update public.conversations set request_id = p_request where id = v_id;
  end if;
  return v_id;
end $$;

create function public.send_message(p_conversation uuid, p_body text default null, p_image text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v uuid := private.require_user();
  c public.conversations; v_other uuid; v_id bigint;
  v_body text := nullif(btrim(p_body), '');
begin
  select * into c from public.conversations where id = p_conversation and v in (customer_id, artisan_id);
  if not found then raise exception 'not_found'; end if;
  v_other := case when c.customer_id = v then c.artisan_id else c.customer_id end;
  if private.is_blocked(v, v_other) then raise exception 'blocked'; end if;
  if not exists (select 1 from public.profiles where id = v_other and status = 'active') then raise exception 'not_found'; end if;
  if p_image is not null and p_image !~ ('^' || v || '/' || c.id || '/[a-z0-9-]+\.jpg$') then raise exception 'invalid'; end if;
  -- حد الإزعاج
  perform 1 from public.profiles where id = v for update;
  if (select count(*) from public.messages where sender_id = v and created_at > now() - interval '1 minute') >= 20
    or (select count(*) from public.messages where sender_id = v and created_at > now() - interval '1 day') >= 500 then
    raise exception 'too_fast';
  end if;
  insert into public.messages (conversation_id, sender_id, body, image_path) values (c.id, v, v_body, p_image) returning id into v_id;
  update public.conversations set last_message_at = now(),
    customer_read = case when customer_id = v then v_id else customer_read end,
    artisan_read = case when artisan_id = v then v_id else artisan_read end
  where id = c.id;
  perform private.notify(v_other, 'message', 'messages', c.request_id, c.id);
  return v_id;
end $$;

-- يعلّم المحادثة مقروءة ويعيد آخر رسالة وما قرأه الطرف الآخر
create function public.read_conversation(p_conversation uuid) returns table (last_id bigint, other_read bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v uuid := (select auth.uid()); v_last bigint;
begin
  if not private.in_conversation(p_conversation) then raise exception 'not_found'; end if;
  select coalesce(max(id), 0) into v_last from public.messages where conversation_id = p_conversation;
  update public.conversations set
    customer_read = case when customer_id = v then v_last else customer_read end,
    artisan_read = case when artisan_id = v then v_last else artisan_read end
  where id = p_conversation and ((customer_id = v and customer_read < v_last) or (artisan_id = v and artisan_read < v_last));
  update public.notifications set read_at = now()
  where user_id = v and conversation_id = p_conversation and type = 'message' and read_at is null;
  return query select v_last, case when c.customer_id = v then c.artisan_read else c.customer_read end
    from public.conversations c where c.id = p_conversation;
end $$;

-- قائمة المحادثات مع اسم الطرف الآخر فقط
create function public.my_conversations(p_id uuid default null)
returns table (id uuid, other_id uuid, other_name text, request_id uuid, other_read bigint,
  last_body text, last_at timestamptz, unread bigint, blocked_by_me boolean, blocked boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, p.id, p.full_name, c.request_id,
    case when c.customer_id = me.id then c.artisan_read else c.customer_read end,
    (select coalesce(m.body, 'صورة') from public.messages m where m.conversation_id = c.id order by m.id desc limit 1),
    c.last_message_at,
    (select count(*) from public.messages m where m.conversation_id = c.id and m.sender_id <> me.id
      and m.id > case when c.customer_id = me.id then c.customer_read else c.artisan_read end),
    exists (select 1 from public.blocks b where b.blocker_id = me.id and b.blocked_id = p.id),
    private.is_blocked(me.id, p.id)
  from (select (select auth.uid()) as id) me
  join public.conversations c on me.id in (c.customer_id, c.artisan_id)
  join public.profiles p on p.id = case when c.customer_id = me.id then c.artisan_id else c.customer_id end
  where case when p_id is null then c.last_message_at is not null else c.id = p_id end
  order by c.last_message_at desc nulls last
  limit 100;
$$;

create function public.set_block(p_conversation uuid, p_block boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user(); v_other uuid;
begin
  select case when customer_id = v then artisan_id else customer_id end into v_other
    from public.conversations where id = p_conversation and v in (customer_id, artisan_id);
  if v_other is null then raise exception 'not_found'; end if;
  if p_block then insert into public.blocks values (v, v_other) on conflict do nothing;
  else delete from public.blocks where blocker_id = v and blocked_id = v_other; end if;
end $$;

create function public.unread_counts() returns table (messages bigint, notifications bigint)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.messages m join public.conversations c on c.id = m.conversation_id
      where (select auth.uid()) in (c.customer_id, c.artisan_id) and m.sender_id <> (select auth.uid())
        and m.id > case when c.customer_id = (select auth.uid()) then c.customer_read else c.artisan_read end),
    (select count(*) from public.notifications n
      where n.user_id = (select auth.uid()) and n.read_at is null and n.type <> 'message');
$$;

create function public.mark_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = (select auth.uid()) and read_at is null;
$$;

create function public.set_notification_mutes(p_muted text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user();
begin
  delete from public.notification_mutes where user_id = v;
  insert into public.notification_mutes select distinct v, x from unnest(coalesce(p_muted, '{}')) x;
end $$;

revoke execute on function private.notify(uuid, text, text, uuid, uuid), private.notify_event(), private.notify_quote(),
  private.notify_note(), private.require_user(), private.is_blocked(uuid, uuid), private.in_conversation(uuid) from public;
grant execute on function private.in_conversation(uuid) to authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'start_conversation(uuid,uuid)', 'send_message(uuid,text,text)', 'read_conversation(uuid)', 'my_conversations(uuid)',
    'set_block(uuid,boolean)', 'unread_counts()', 'mark_notifications_read()', 'set_notification_mutes(text[])'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_mutes enable row level security;
revoke all on public.conversations, public.messages, public.blocks, public.notifications, public.notification_mutes from anon, authenticated;
grant select on public.conversations, public.messages, public.blocks, public.notifications, public.notification_mutes to authenticated;

create policy conversations_read on public.conversations for select to authenticated
  using ((select auth.uid()) in (customer_id, artisan_id));
create policy messages_read on public.messages for select to authenticated
  using (private.in_conversation(conversation_id));
create policy blocks_read on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy notifications_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy mutes_read on public.notification_mutes for select to authenticated using (user_id = (select auth.uid()));

-- صور المحادثة: مخزن خاص، ومسارها {المرسل}/{المحادثة}/ملف
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 1048576, array['image/jpeg']);

create policy chat_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.conversations c where c.id::text = (storage.foldername(name))[2])
    and (select count(*) from public.messages m where m.sender_id = (select auth.uid())
      and m.image_path is not null and m.created_at > now() - interval '1 day') < 50);
create policy chat_media_select on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and exists (
    select 1 from public.conversations c where c.id::text = (storage.foldername(name))[2]));
create policy chat_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.messages m where m.image_path = storage.objects.name));
