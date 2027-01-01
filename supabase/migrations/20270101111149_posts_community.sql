-- المنشورات والمجتمع: خدمات الصنايعية، الأسئلة والمنشورات، والطلبات التي اختار صاحبها عرضها للعامة.
-- لا وصول مباشر للجداول؛ القراءة والكتابة عبر دوال تتحقق من صاحبها.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('offer','post','question')),
  title text check (char_length(title) between 5 and 100),
  body text not null check (char_length(body) between 2 and 2000),
  profession_id smallint references public.professions (id),
  governorate_id smallint references public.governorates (id),
  price numeric(10,2) check (price > 0 and price <= 10000000),
  image_path text unique,
  status text not null default 'visible' check (status in ('visible','hidden')),
  created_at timestamptz not null default now(),
  check (kind <> 'offer' or (title is not null and profession_id is not null and governorate_id is not null))
);
create index on public.posts (kind, created_at desc) where status = 'visible';
create index on public.posts (author_id, created_at desc);
create index on public.posts (profession_id);
create index on public.posts (governorate_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.post_comments (post_id, created_at);
create index on public.post_comments (author_id, created_at);

-- العرض العام للطلب اختيار من صاحبه؛ الطلبات السابقة تبقى خاصة
alter table public.service_requests
  add column is_public boolean not null default false,
  add column public_blocked boolean not null default false;
create index on public.service_requests (created_at desc) where is_public;

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('post','comment','request')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 5 and 300),
  status text not null default 'new' check (status in ('new','resolved')),
  created_at timestamptz not null default now()
);
create unique index on public.content_reports (reporter_id, target_id) where status = 'new';
create index on public.content_reports (status, created_at);

alter table public.posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.content_reports enable row level security;
revoke all on public.posts, public.post_comments, public.content_reports from anon, authenticated;

alter table public.notifications add column post_id uuid references public.posts (id) on delete cascade;
create index on public.notifications (post_id);
alter table public.notification_mutes drop constraint notification_mutes_category_check;
alter table public.notification_mutes add constraint notification_mutes_category_check
  check (category in ('new_requests','quotes','status','messages','disputes','reviews','community'));

-- أرقام الهواتف لا تُنشر للعامة: التواصل بالمراسلة
create function private.has_phone(t text) returns boolean
language sql immutable set search_path = '' as $$
  select regexp_replace(translate(coalesce(t, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[\s().+_-]', '', 'g') ~ '[0-9]{10,}';
$$;

create function public.create_post(
  p_kind text, p_body text, p_title text default null, p_profession text default null,
  p_governorate text default null, p_price numeric default null, p_image text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := private.require_user();
  v_title text := nullif(btrim(p_title), ''); v_body text := btrim(coalesce(p_body, ''));
  v_profession smallint; v_governorate smallint; v_id uuid;
begin
  if p_kind not in ('offer','post','question') or p_kind is null then raise exception 'invalid'; end if;
  perform 1 from public.profiles where id = v for update;
  if (select count(*) from public.posts where author_id = v and created_at > now() - interval '1 day') >= 10 then
    raise exception 'post_limit';
  end if;
  if private.has_phone(v_title) or private.has_phone(v_body) then raise exception 'phone_not_allowed'; end if;
  if p_kind = 'offer' then
    if not private.is_public_artisan(v) then raise exception 'artisan_unpublished'; end if;
    -- المهنة والمحافظة من الملف المهني، لا من المدخلات
    select x.primary_profession_id, p.governorate_id into v_profession, v_governorate
      from public.artisan_profiles x join public.profiles p on p.id = x.user_id where x.user_id = v;
    if v_title is null or char_length(v_body) < 10 then raise exception 'invalid'; end if;
  else
    select id into v_profession from public.professions where slug = p_profession and is_active and deleted_at is null;
    select id into v_governorate from public.governorates where slug = p_governorate and is_active;
  end if;
  if p_image is not null and p_image !~ ('^' || v || '/[a-z0-9-]+\.jpg$') then raise exception 'invalid'; end if;
  insert into public.posts (author_id, kind, title, body, profession_id, governorate_id, price, image_path)
  values (v, p_kind, v_title, v_body, v_profession, v_governorate, case when p_kind = 'offer' then p_price end, p_image)
  returning id into v_id;
  return v_id;
end $$;

-- يعيد مسار الصورة ليحذفها الخادم من المخزن
create function public.delete_post(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user(); v_image text;
begin
  delete from public.posts where id = p_id and author_id = v returning image_path into v_image;
  if not found then raise exception 'not_found'; end if;
  delete from public.content_reports where target_id = p_id;
  return v_image;
end $$;

create function public.set_request_public(p_id uuid, p_public boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.own_request(p_id);
begin
  if p_public then
    if r.public_blocked or r.target_artisan_id is not null then raise exception 'not_allowed'; end if;
    if private.has_phone(r.title) or private.has_phone(r.description) then raise exception 'phone_not_allowed'; end if;
  end if;
  update public.service_requests set is_public = coalesce(p_public, false) where id = p_id;
end $$;

create function public.add_comment(p_post uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user(); v_owner uuid; v_id uuid; v_body text := btrim(coalesce(p_body, ''));
begin
  select author_id into v_owner from public.posts where id = p_post and status = 'visible' and kind in ('post','question');
  if not found then raise exception 'not_found'; end if;
  if private.is_blocked(v, v_owner) then raise exception 'not_allowed'; end if;
  if private.has_phone(v_body) then raise exception 'phone_not_allowed'; end if;
  perform 1 from public.profiles where id = v for update;
  if (select count(*) from public.post_comments where author_id = v and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_fast';
  end if;
  insert into public.post_comments (post_id, author_id, body) values (p_post, v, v_body) returning id into v_id;
  if v_owner <> v and not exists (select 1 from public.notification_mutes where user_id = v_owner and category = 'community')
    and not exists (select 1 from public.notifications where user_id = v_owner and post_id = p_post and read_at is null) then
    insert into public.notifications (user_id, type, post_id) values (v_owner, 'comment', p_post);
  end if;
  return v_id;
end $$;

create function public.delete_comment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user();
begin
  delete from public.post_comments c using public.posts p
  where c.id = p_id and p.id = c.post_id and v in (c.author_id, p.author_id);
  if not found then raise exception 'not_found'; end if;
  delete from public.content_reports where target_id = p_id;
end $$;

-- الخلاصة العامة. p_scope: services (طلبات وخدمات) أو community (أسئلة ومنشورات).
-- الطلب يظهر باسم العميل الأول فقط، دون عنوان تفصيلي أو صور أو رقم.
create function public.feed(
  p_scope text, p_kind text default null, p_id uuid default null, p_page integer default 1, p_limit integer default 10
) returns table (
  kind text, id uuid, author_id uuid, author_name text, avatar_path text, is_artisan boolean,
  title text, body text, image_path text, profession text, profession_slug text, governorate text, area text,
  price numeric, urgency text, preferred_date date, created_at timestamptz, comments bigint,
  mine boolean, can_quote boolean, total bigint
) language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  items as (
    select p.kind, p.id, p.author_id, p.title, p.body, p.image_path, p.profession_id, p.governorate_id,
      null::integer as area_id, p.price, null::text as urgency, null::date as preferred_date, p.created_at,
      false as can_quote
    from public.posts p
    where p.status = 'visible' and case p_scope when 'community' then p.kind in ('post','question') else p.kind = 'offer' end
    union all
    select 'request', r.id, r.customer_id, r.title, r.description, null, r.profession_id, r.governorate_id,
      r.area_id, r.budget, r.urgency, r.preferred_date, r.created_at,
      coalesce(private.is_eligible((select me.id from me), r), false)
    from public.service_requests r
    where p_scope = 'services' and r.is_public and not r.public_blocked and r.target_artisan_id is null
      and r.status in ('published','offers')
  )
  select i.kind, i.id, i.author_id,
    case when i.kind = 'request' then split_part(u.full_name, ' ', 1) else u.full_name end,
    a.avatar_path, u.role = 'artisan', i.title, i.body, i.image_path,
    pr.name_ar, pr.slug, g.name_ar, ar.name_ar, i.price, i.urgency, i.preferred_date, i.created_at,
    (select count(*) from public.post_comments c where c.post_id = i.id),
    i.author_id is not distinct from me.id, i.can_quote, count(*) over ()
  from items i
  cross join me
  join public.profiles u on u.id = i.author_id and u.status = 'active'
  left join public.artisan_profiles a on a.user_id = i.author_id and a.is_published
  left join public.professions pr on pr.id = i.profession_id
  left join public.governorates g on g.id = i.governorate_id
  left join public.areas ar on ar.id = i.area_id
  where (p_id is null or i.id = p_id) and (nullif(p_kind, '') is null or i.kind = p_kind)
    and (i.kind <> 'offer' or a.user_id is not null)
    and (me.id is null or not private.is_blocked(me.id, i.author_id))
  order by i.created_at desc, i.id
  limit greatest(1, least(coalesce(p_limit, 10), 20))
  offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * greatest(1, least(coalesce(p_limit, 10), 20));
$$;

create function public.post_comments_list(p_post uuid) returns table (
  id uuid, author_id uuid, author_name text, avatar_path text, body text, created_at timestamptz, mine boolean, can_delete boolean
) language sql stable security definer set search_path = '' as $$
  select c.id, c.author_id, u.full_name, a.avatar_path, c.body, c.created_at,
    c.author_id is not distinct from me.id,
    coalesce(me.id in (c.author_id, p.author_id), false)
  from (select (select auth.uid()) as id) me
  join public.posts p on p.id = p_post and p.status = 'visible'
  join public.post_comments c on c.post_id = p.id
  join public.profiles u on u.id = c.author_id and u.status = 'active'
  left join public.artisan_profiles a on a.user_id = c.author_id and a.is_published
  where me.id is null or not private.is_blocked(me.id, c.author_id)
  order by c.created_at, c.id
  limit 200;
$$;

create function public.report_content(p_kind text, p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user(); v_reason text := btrim(coalesce(p_reason, ''));
begin
  if char_length(v_reason) < 5 or char_length(v_reason) > 300 then raise exception 'invalid'; end if;
  if not (case p_kind
    when 'post' then exists (select 1 from public.posts where id = p_id and status = 'visible' and author_id <> v)
    when 'comment' then exists (select 1 from public.post_comments where id = p_id and author_id <> v)
    when 'request' then exists (select 1 from public.service_requests where id = p_id and is_public and customer_id <> v)
    else false end) then raise exception 'not_found'; end if;
  perform 1 from public.profiles where id = v for update;
  if (select count(*) from public.content_reports where reporter_id = v and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too_fast';
  end if;
  insert into public.content_reports (reporter_id, kind, target_id, reason) values (v, p_kind, p_id, v_reason)
  on conflict (reporter_id, target_id) where status = 'new' do nothing;
end $$;

create function public.admin_content_reports() returns table (
  id uuid, kind text, author text, content text, image_path text, reports bigint, reasons text[]
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('complaints.manage');
  return query
    with open as (
      select (array_agg(x.id))[1] as id, x.kind, x.target_id, count(*) as n, array_agg(x.reason) as reasons, min(x.created_at) as first
      from public.content_reports x where x.status = 'new' group by x.kind, x.target_id
    )
    select o.id, o.kind, u.full_name, coalesce(nullif(concat_ws(' — ', p.title, p.body), ''), c.body, concat_ws(' — ', r.title, r.description)),
      p.image_path, o.n, o.reasons
    from open o
    left join public.posts p on o.kind = 'post' and p.id = o.target_id
    left join public.post_comments c on o.kind = 'comment' and c.id = o.target_id
    left join public.service_requests r on o.kind = 'request' and r.id = o.target_id
    join public.profiles u on u.id = coalesce(p.author_id, c.author_id, r.customer_id)
    order by o.first limit 50;
end $$;

-- يعيد مسار صورة المنشور المحذوف ليزيلها الخادم
create function public.admin_resolve_content(p_report uuid, p_remove boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.need('complaints.manage'); x public.content_reports; v_image text;
begin
  select * into x from public.content_reports where id = p_report and status = 'new';
  if not found then raise exception 'not_found'; end if;
  if p_remove then
    if x.kind = 'post' then update public.posts set status = 'hidden' where id = x.target_id returning image_path into v_image;
    elsif x.kind = 'comment' then delete from public.post_comments where id = x.target_id;
    else update public.service_requests set is_public = false, public_blocked = true where id = x.target_id;
    end if;
  end if;
  update public.content_reports set status = 'resolved' where target_id = x.target_id and status = 'new';
  perform private.audit(case when p_remove then 'content_removed' else 'content_kept' end || ': ' || x.kind, x.target_id::text);
  return v_image;
end $$;

revoke execute on function private.has_phone(text) from public;
do $$
declare f text;
begin
  foreach f in array array[
    'create_post(text,text,text,text,text,numeric,text)', 'delete_post(uuid)', 'set_request_public(uuid,boolean)',
    'add_comment(uuid,text)', 'delete_comment(uuid)', 'report_content(text,uuid,text)', 'admin_content_reports()',
    'admin_resolve_content(uuid,boolean)', 'feed(text,text,uuid,integer,integer)', 'post_comments_list(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- القراءة العامة للزوار
grant execute on function public.feed(text,text,uuid,integer,integer), public.post_comments_list(uuid) to anon;

-- صور المنشورات: عامة، وكل مستخدم يكتب في مجلده فقط
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 1048576, array['image/jpeg']);

create function private.post_media_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects
  where bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
create function private.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and status = 'active');
$$;
revoke execute on function private.post_media_count(), private.is_active_user() from public;
grant execute on function private.post_media_count(), private.is_active_user() to authenticated;

create policy post_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_user()) and private.post_media_count() < 100);
create policy post_media_read on storage.objects for select to authenticated
  using (bucket_id = 'post-media' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.has_permission('complaints.manage'))));
create policy post_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.has_permission('complaints.manage'))));
