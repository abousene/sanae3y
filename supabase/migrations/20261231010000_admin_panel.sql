-- المرحلة 10: لوحة الإدارة. كل دالة تتحقق من الصلاحية والمصادقة الثنائية وتسجل ما تغيّره.
insert into public.admin_permissions values
  ('admin','complaints.manage'), ('support','complaints.manage'), ('admin','reports.read'), ('finance_manager','reports.read');

create function private.need(p text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission(p) then raise exception 'not_allowed'; end if;
  return (select auth.uid());
end $$;

create function private.audit(p_action text, p_target text) returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_activity_logs (admin_id, action, target) values ((select auth.uid()), p_action, p_target);
$$;

-- دور المتصل الإداري (قبل المصادقة الثنائية أيضًا، لعرض صفحة إعدادها)، وصلاحياته
create function public.my_admin() returns table (role_code text, role_name text, permissions text[])
language sql stable security definer set search_path = '' as $$
  select a.role_code, r.name_ar,
    case when a.role_code = 'super_admin' then array(select distinct permission from public.admin_permissions) || 'admins.manage'::text
         else array(select permission from public.admin_permissions x where x.role_code = a.role_code) end
  from public.admin_users a join public.admin_roles r on r.code = a.role_code
  join public.profiles p on p.id = a.user_id and p.status = 'active'
  where a.user_id = (select auth.uid()) and a.is_active;
$$;

-- خدمة المصادقة تحتاج بريدًا لاسم الحساب داخل تطبيق المصادقة، وحساباتنا بالهاتف فقط.
-- يُضاف للمشرف وحده عنوان شكلي لا يستقبل رسائل.
create function public.prepare_admin_mfa() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.my_admin()) then raise exception 'not_allowed'; end if;
  update auth.users set email = coalesce(nullif(phone, ''), id::text) || '@sanae3y.invalid'
  where id = (select auth.uid()) and coalesce(email, '') = '';
end $$;

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'artisans', (select count(*) from public.profiles where role = 'artisan'),
    'published', (select count(*) from public.artisan_profiles where is_published),
    'verified', (select count(*) from public.artisan_profiles where is_verified),
    'requests', (select count(*) from public.service_requests),
    'active', (select count(*) from public.service_requests where status not in ('draft','completed','closed','cancelled')),
    'completed', (select count(*) from public.service_requests where status in ('completed','closed')),
    'cancelled', (select count(*) from public.service_requests where status = 'cancelled'),
    'new_7_days', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'disputes', (select count(*) from public.disputes where status in ('new','review','waiting')),
    'complaints', (select count(*) from public.complaints where status in ('new','review')),
    'review_reports', (select count(distinct review_id) from public.review_reports where status = 'new'),
    'deletions', (select count(*) from public.account_deletion_requests where status = 'pending'));
end $$;

create function public.admin_users_list(p_query text default null, p_page integer default 1)
returns table (id uuid, full_name text, phone text, role public.user_role, status public.account_status,
  created_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(btrim(p_query), '');
begin
  perform private.need('users.read');
  return query
    select p.id, p.full_name, c.phone, p.role, p.status, p.created_at, count(*) over ()
    from public.profiles p left join public.profile_private c on c.user_id = p.id
    where q is null or strpos(lower(p.full_name), lower(q)) > 0 or strpos(coalesce(c.phone, ''), q) > 0
    order by p.created_at desc, p.id
    limit 20 offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * 20;
end $$;

create function public.admin_set_user_status(p_id uuid, p_suspend boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.need('users.suspend'); reason text := btrim(coalesce(p_reason, ''));
begin
  if char_length(reason) < 5 then raise exception 'reason_required'; end if;
  if p_id = v then raise exception 'not_allowed'; end if;
  -- حسابات المشرفين لا يوقفها إلا المدير العام
  if exists (select 1 from public.admin_users where user_id = p_id and is_active) and not public.has_permission('admins.manage') then
    raise exception 'not_allowed';
  end if;
  update public.profiles set status = case when p_suspend then 'suspended' else 'active' end::public.account_status where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform private.audit(case when p_suspend then 'user_suspended: ' else 'user_activated: ' end || left(reason, 200), p_id::text);
end $$;

create function public.admin_verifications()
returns table (id uuid, artisan_id uuid, legal_name text, account_name text, phone text, submitted_at timestamptz, documents jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('verification.manage');
  return query
    select r.id, r.artisan_id, r.legal_name, p.full_name, c.phone, r.submitted_at,
      (select coalesce(jsonb_agg(jsonb_build_object('kind', d.kind, 'path', d.path) order by d.kind), '[]'::jsonb)
         from public.verification_documents d where d.request_id = r.id)
    from public.verification_requests r
    join public.profiles p on p.id = r.artisan_id
    left join public.profile_private c on c.user_id = r.artisan_id
    where r.status = 'pending' order by r.submitted_at limit 50;
end $$;

-- بعد القبول أو الرفض تُحذف ملفات الهوية من المخزن، ثم سجلاتها هنا
create function public.admin_purge_documents(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('verification.manage');
  delete from public.verification_documents d using public.verification_requests r
  where d.request_id = p_id and r.id = p_id and r.status in ('verified','rejected');
  if found then perform private.audit('documents_purged', p_id::text); end if;
end $$;

create function public.admin_disputes()
returns table (id uuid, request_id uuid, request_number bigint, title text, reason text, details text, created_at timestamptz,
  customer text, artisan text, opened_by_customer boolean, notes jsonb, evidence jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('disputes.manage');
  return query
    select d.id, r.id, r.number, r.title, d.reason, d.details, d.created_at, c.full_name, a.full_name, d.opened_by = b.customer_id,
      (select coalesce(jsonb_agg(jsonb_build_object('customer', n.author_id = b.customer_id, 'body', n.body) order by n.id), '[]'::jsonb)
         from public.dispute_notes n where n.dispute_id = d.id),
      (select coalesce(jsonb_agg(e.path order by e.created_at), '[]'::jsonb) from public.dispute_evidence e where e.dispute_id = d.id)
    from public.disputes d
    join public.service_requests r on r.id = d.request_id
    join public.bookings b on b.request_id = r.id
    join public.profiles c on c.id = b.customer_id
    join public.profiles a on a.id = b.artisan_id
    where d.status in ('new','review','waiting') order by d.created_at limit 50;
end $$;

create function public.admin_complaints()
returns table (id uuid, reporter text, target_id uuid, target text, reason text, details text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('complaints.manage');
  return query
    select x.id, p.full_name, t.id, t.full_name, x.reason, x.details, x.status, x.created_at
    from public.complaints x
    join public.profiles p on p.id = x.reporter_id join public.profiles t on t.id = x.target_id
    where x.status in ('new','review') order by x.created_at limit 50;
end $$;

create function public.admin_set_complaint(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('complaints.manage');
  if p_status not in ('review','resolved','closed') then raise exception 'invalid'; end if;
  update public.complaints set status = p_status where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform private.audit('complaint_' || p_status, p_id::text);
end $$;

create function public.admin_reported_reviews()
returns table (id uuid, artisan_id uuid, artisan text, customer text, stars smallint, comment text, reply text,
  status text, reports bigint, reasons text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('reviews.manage');
  return query
    select v.id, v.artisan_id, a.full_name, c.full_name, v.stars, v.comment, v.reply, v.status, count(*), array_agg(distinct x.reason)
    from public.review_reports x
    join public.reviews v on v.id = x.review_id
    join public.profiles a on a.id = v.artisan_id join public.profiles c on c.id = v.customer_id
    where x.status = 'new'
    group by v.id, a.full_name, c.full_name order by count(*) desc limit 50;
end $$;

create function public.admin_requests(p_status text default null, p_page integer default 1)
returns table (number bigint, title text, status public.request_status, profession text, governorate text,
  customer text, artisan text, price numeric, created_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('users.read');
  return query
    select r.number, r.title, r.status, pr.name_ar, g.name_ar, c.full_name, a.full_name, b.price, r.created_at, count(*) over ()
    from public.service_requests r
    join public.professions pr on pr.id = r.profession_id
    join public.governorates g on g.id = r.governorate_id
    join public.profiles c on c.id = r.customer_id
    left join public.bookings b on b.request_id = r.id
    left join public.profiles a on a.id = b.artisan_id
    where nullif(p_status, '') is null or r.status::text = p_status
    order by r.created_at desc
    limit 20 offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * 20;
end $$;

create function public.admin_logs(p_page integer default 1)
returns table (id bigint, admin text, action text, target text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('logs.read');
  return query
    select l.id, p.full_name, l.action, l.target, l.created_at
    from public.admin_activity_logs l left join public.profiles p on p.id = l.admin_id
    order by l.id desc limit 50 offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * 50;
end $$;

-- تقرير فترة، مع تصفية اختيارية بالمحافظة والمهنة
create function public.admin_report(p_from date, p_to date, p_governorate text default null, p_profession text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare gov smallint; prof smallint; result jsonb;
begin
  perform private.need('reports.read');
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 731 then raise exception 'invalid'; end if;
  select id into gov from public.governorates where slug = nullif(p_governorate, '');
  select id into prof from public.professions where slug = nullif(p_profession, '');

  with users as (
    select p.role from public.profiles p left join public.artisan_profiles x on x.user_id = p.id
    where (p.created_at at time zone 'Africa/Cairo')::date between p_from and p_to
      and (gov is null or p.governorate_id = gov) and (prof is null or x.primary_profession_id = prof)
  ), req as (
    select r.* from public.service_requests r
    where r.status <> 'draft' and (r.created_at at time zone 'Africa/Cairo')::date between p_from and p_to
      and (gov is null or r.governorate_id = gov) and (prof is null or r.profession_id = prof)
  )
  select jsonb_build_object(
    'new_customers', (select count(*) from users where role = 'customer'),
    'new_artisans', (select count(*) from users where role = 'artisan'),
    'requests', (select count(*) from req),
    'completed', (select count(*) from req where status in ('completed','closed')),
    'cancelled', (select count(*) from req where status = 'cancelled'),
    'avg_quotes', (select coalesce(round(avg(n), 1), 0) from
      (select (select count(*) from public.quotations q where q.request_id = req.id) as n from req) t),
    'professions', (select coalesce(jsonb_agg(jsonb_build_object('name', name_ar, 'n', n) order by n desc), '[]'::jsonb) from
      (select pr.name_ar, count(*) n from req join public.professions pr on pr.id = req.profession_id
       group by pr.name_ar order by n desc limit 5) t),
    'governorates', (select coalesce(jsonb_agg(jsonb_build_object('name', name_ar, 'n', n) order by n desc), '[]'::jsonb) from
      (select g.name_ar, count(*) n from req join public.governorates g on g.id = req.governorate_id
       group by g.name_ar order by n desc limit 5) t),
    'top_rated', (select coalesce(jsonb_agg(jsonb_build_object('name', full_name, 'n', rating_avg) order by rating_avg desc, rating_count desc), '[]'::jsonb) from
      (select p.full_name, a.rating_avg, a.rating_count from public.artisan_profiles a join public.profiles p on p.id = a.user_id
       where a.rating_count > 0 and (gov is null or p.governorate_id = gov) and (prof is null or a.primary_profession_id = prof)
       order by a.rating_avg desc, a.rating_count desc limit 5) t)
  ) into result;
  return result;
end $$;

-- إدارة المشرفين: للمدير العام فقط (الصلاحية admins.manage لا تُمنح لغيره)
create function public.admin_list_admins()
returns table (user_id uuid, full_name text, phone text, role_code text, is_active boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('admins.manage');
  return query
    select a.user_id, p.full_name, c.phone, a.role_code, a.is_active
    from public.admin_users a join public.profiles p on p.id = a.user_id
    left join public.profile_private c on c.user_id = a.user_id order by p.full_name;
end $$;

create function public.admin_set_admin(p_phone text, p_role text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.need('admins.manage'); target uuid;
begin
  select user_id into target from public.profile_private where phone = btrim(p_phone);
  if target is null then raise exception 'not_found'; end if;
  if target = v then raise exception 'not_allowed'; end if;
  if not exists (select 1 from public.admin_roles where code = p_role) then raise exception 'invalid'; end if;
  insert into public.admin_users (user_id, role_code, is_active) values (target, p_role, p_active)
  on conflict (user_id) do update set role_code = excluded.role_code, is_active = excluded.is_active;
  perform private.audit('admin_set: ' || p_role || case when p_active then '' else ' (disabled)' end, target::text);
end $$;

revoke execute on function private.need(text), private.audit(text, text) from public;
do $$
declare f text;
begin
  foreach f in array array[
    'my_admin()', 'prepare_admin_mfa()', 'admin_stats()', 'admin_users_list(text,integer)', 'admin_set_user_status(uuid,boolean,text)',
    'admin_verifications()', 'admin_purge_documents(uuid)', 'admin_disputes()', 'admin_complaints()',
    'admin_set_complaint(uuid,text)', 'admin_reported_reviews()', 'admin_requests(text,integer)', 'admin_logs(integer)',
    'admin_report(date,date,text,text)', 'admin_list_admins()', 'admin_set_admin(text,text,boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
