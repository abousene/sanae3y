-- إشعارات الموبايل (Web Push). الإرسال من خادم التطبيق بعد كل إجراء.
-- secret يُنسخ مرة واحدة من لوحة Supabase إلى متغير PUSH_SECRET في الخادم.
create table public.push_config (
  id smallint primary key default 1 check (id = 1),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  public_key text,
  private_key text
);
insert into public.push_config default values;

create table public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) <= 500 and endpoint ~
    '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

alter table public.push_config enable row level security;
alter table public.push_subscriptions enable row level security;
revoke all on public.push_config, public.push_subscriptions from anon, authenticated;

alter table public.notifications add column pushed_at timestamptz;
update public.notifications set pushed_at = now();
create index on public.notifications (created_at) where pushed_at is null;

-- رسالة جديدة في محادثة لها إشعار غير مقروء تُرسل من جديد
create or replace function private.notify(p_user uuid, p_type text, p_category text, p_request uuid, p_conversation uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user is not distinct from (select auth.uid())
    or exists (select 1 from public.notification_mutes where user_id = p_user and category = p_category) then
    return;
  end if;
  insert into public.notifications (user_id, type, request_id, conversation_id)
  values (p_user, p_type, p_request, p_conversation)
  on conflict (user_id, conversation_id) where type = 'message' and read_at is null
  do update set created_at = now(), pushed_at = null;
end $$;

create function public.save_push(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user();
begin
  insert into public.push_subscriptions (endpoint, user_id) values (p_endpoint, v)
  on conflict (endpoint) do update set user_id = v, created_at = now();
  delete from public.push_subscriptions where user_id = v and endpoint not in
    (select endpoint from public.push_subscriptions where user_id = v order by created_at desc, endpoint limit 5);
end $$;

create function public.remove_push(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = (select auth.uid());
$$;

-- الدوال التالية لخادم التطبيق فقط: ترفض كل من لا يعرف السر
create function private.check_push(p_secret text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.push_config where secret = p_secret) then raise exception 'not_allowed'; end if;
end $$;

create function public.push_keys(p_secret text, p_public text default null, p_private text default null)
returns table (public_key text, private_key text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_push(p_secret);
  if p_public is not null and p_private is not null then
    update public.push_config c set public_key = p_public, private_key = p_private where c.public_key is null;
  end if;
  return query select c.public_key, c.private_key from public.push_config c;
end $$;

-- يعلّم الإشعارات الجديدة كمرسلة ويعيد أجهزة أصحابها
create function public.push_claim(p_secret text) returns table (endpoint text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_push(p_secret);
  return query
    with claimed as (
      update public.notifications n set pushed_at = now()
      where n.pushed_at is null and n.read_at is null and n.created_at > now() - interval '1 hour'
      returning n.user_id
    )
    select s.endpoint from public.push_subscriptions s
    join public.profiles p on p.id = s.user_id and p.status = 'active'
    where s.user_id in (select c.user_id from claimed c)
    limit 300;
end $$;

create function public.push_drop(p_secret text, p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_push(p_secret);
  delete from public.push_subscriptions s where s.endpoint = p_endpoint;
end $$;

revoke execute on function private.check_push(text) from public;
revoke execute on function public.save_push(text), public.remove_push(text),
  public.push_keys(text, text, text), public.push_claim(text), public.push_drop(text, text) from public, anon;
grant execute on function public.save_push(text), public.remove_push(text) to authenticated;
grant execute on function public.push_keys(text, text, text), public.push_claim(text), public.push_drop(text, text) to anon, authenticated;
