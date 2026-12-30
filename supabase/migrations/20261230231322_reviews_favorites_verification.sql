-- المرحلة 8: التقييمات، المفضلة، التوثيق. الكتابة كلها عبر دوال تتحقق من صاحبها.
alter table public.artisan_profiles
  add column rating_avg numeric(3,2),
  add column rating_count integer not null default 0,
  add column is_verified boolean not null default false;
-- لا يملك أحد صلاحية تعديل هذه الأعمدة مباشرة (التعديل ممنوح لأعمدة محددة فقط).

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  quality smallint not null check (quality between 1 and 5),
  punctuality smallint not null check (punctuality between 1 and 5),
  behavior smallint not null check (behavior between 1 and 5),
  value smallint not null check (value between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  reply text check (char_length(reply) between 2 and 500),
  replied_at timestamptz,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.reviews (artisan_id, created_at desc);
create index on public.reviews (customer_id);

create table public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('fake','abuse','inappropriate','other')),
  status text not null default 'new' check (status in ('new','closed')),
  created_at timestamptz not null default now(),
  unique (review_id, reporter_id)
);

create function private.refresh_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a uuid := coalesce(new.artisan_id, old.artisan_id);
begin
  perform 1 from public.artisan_profiles where user_id = a for update;
  update public.artisan_profiles set
    rating_count = (select count(*) from public.reviews where artisan_id = a and status = 'published'),
    rating_avg = (select round(avg(stars), 2) from public.reviews where artisan_id = a and status = 'published')
  where user_id = a;
  return null;
end $$;
create trigger refresh_rating after insert or update or delete on public.reviews
  for each row execute function private.refresh_rating();

alter table public.notification_mutes drop constraint notification_mutes_category_check;
alter table public.notification_mutes add constraint notification_mutes_category_check
  check (category in ('new_requests','quotes','status','messages','disputes','reviews'));

-- تقييم واحد لكل طلب أتمه العميل وأكد استلامه؛ يمكن تعديله 7 أيام ما لم يرد الصنايعي
create function public.submit_review(p_request uuid, p_stars integer, p_quality integer, p_punctuality integer,
  p_behavior integer, p_value integer, p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.own_request(p_request); b public.bookings; x public.reviews;
  v_comment text := nullif(btrim(p_comment), '');
begin
  select * into b from public.bookings where request_id = p_request;
  if not found or r.status <> 'closed' then raise exception 'bad_transition'; end if;
  select * into x from public.reviews where request_id = p_request;
  if found then
    if x.reply is not null or x.status <> 'published' or x.created_at < now() - interval '7 days' then raise exception 'review_locked'; end if;
    update public.reviews set stars = p_stars, quality = p_quality, punctuality = p_punctuality, behavior = p_behavior,
      value = p_value, comment = v_comment, updated_at = now() where id = x.id;
  else
    insert into public.reviews (request_id, customer_id, artisan_id, stars, quality, punctuality, behavior, value, comment)
    values (p_request, r.customer_id, b.artisan_id, p_stars, p_quality, p_punctuality, p_behavior, p_value, v_comment);
    perform private.notify(b.artisan_id, 'review', 'reviews', p_request);
  end if;
end $$;

create function public.reply_review(p_id uuid, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_active('artisan'); x public.reviews;
begin
  update public.reviews set reply = btrim(p_reply), replied_at = now()
  where id = p_id and artisan_id = v and status = 'published' and reply is null returning * into x;
  if not found then raise exception 'not_found'; end if;
  perform private.notify(x.customer_id, 'review_reply', 'reviews', x.request_id);
end $$;

create function public.report_review(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_user();
begin
  perform 1 from public.profiles where id = v for update;
  if not exists (select 1 from public.reviews where id = p_id and status = 'published' and customer_id <> v) then
    raise exception 'not_found';
  end if;
  if (select count(*) from public.review_reports where reporter_id = v and created_at > now() - interval '1 day') >= 10 then
    raise exception 'limit_reached';
  end if;
  insert into public.review_reports (review_id, reporter_id, reason) values (p_id, v, p_reason) on conflict do nothing;
end $$;

-- مراجعة المخالفات (واجهتها في المرحلة 10). الإخفاء لا الحذف.
insert into public.admin_permissions values
  ('admin','reviews.manage'), ('content_moderator','reviews.manage'), ('admin','verification.manage');

create function public.moderate_review(p_id uuid, p_hidden boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('reviews.manage') then raise exception 'not_allowed'; end if;
  if char_length(btrim(coalesce(p_note, ''))) < 10 then raise exception 'reason_required'; end if;
  update public.reviews set status = case when p_hidden then 'hidden' else 'published' end where id = p_id;
  if not found then raise exception 'not_found'; end if;
  update public.review_reports set status = 'closed' where review_id = p_id;
  insert into public.admin_activity_logs (admin_id, action, target)
  values ((select auth.uid()), case when p_hidden then 'review_hidden' else 'review_restored' end, p_id::text);
end $$;

-- التقييمات المعروضة للعامة: الاسم الأول فقط، دون رقم الطلب أو هوية العميل
create function public.artisan_reviews(p_artisan uuid, p_page integer default 1)
returns table (id uuid, first_name text, stars smallint, quality smallint, punctuality smallint, behavior smallint,
  value smallint, comment text, reply text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, split_part(btrim(p.full_name), ' ', 1), r.stars, r.quality, r.punctuality, r.behavior, r.value,
    r.comment, r.reply, r.created_at
  from public.reviews r join public.profiles p on p.id = r.customer_id
  where r.artisan_id = p_artisan and r.status = 'published'
    and (private.is_public_artisan(p_artisan) or p_artisan = (select auth.uid()))
  order by r.created_at desc, r.id
  limit 20 offset (greatest(1, least(coalesce(p_page, 1), 500)) - 1) * 20;
$$;

-- المفضلة
create table public.favorites (
  customer_id uuid not null references public.profiles (id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, artisan_id)
);

create function public.set_favorite(p_artisan uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_active('customer');
begin
  if not p_on then
    delete from public.favorites where customer_id = v and artisan_id = p_artisan;
    return;
  end if;
  if not private.is_public_artisan(p_artisan) then raise exception 'not_found'; end if;
  perform 1 from public.profiles where id = v for update;
  if (select count(*) from public.favorites where customer_id = v) >= 200 then raise exception 'limit_reached'; end if;
  insert into public.favorites (customer_id, artisan_id) values (v, p_artisan) on conflict do nothing;
end $$;

-- التوثيق
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  legal_name text not null check (char_length(btrim(legal_name)) between 8 and 100),
  status text not null default 'draft' check (status in ('draft','pending','verified','rejected','needs_info')),
  admin_note text check (char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);
create index on public.verification_requests (artisan_id, created_at desc);
create unique index one_open_verification on public.verification_requests (artisan_id) where status in ('draft','pending','needs_info');

create table public.verification_documents (
  request_id uuid not null references public.verification_requests (id) on delete cascade,
  kind text not null check (kind in ('id_front','id_back','selfie')),
  path text not null unique,
  created_at timestamptz not null default now(),
  primary key (request_id, kind)
);

create function public.start_verification(p_legal_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_active('artisan'); v_id uuid; v_status text;
begin
  perform 1 from public.profiles where id = v for update;
  if (select is_verified from public.artisan_profiles where user_id = v) then raise exception 'bad_transition'; end if;
  select id, status into v_id, v_status from public.verification_requests
    where artisan_id = v and status in ('draft','pending','needs_info');
  if v_status = 'pending' then raise exception 'bad_transition'; end if;
  if v_id is null then
    if (select count(*) from public.verification_requests where artisan_id = v and created_at > now() - interval '30 days') >= 5 then
      raise exception 'limit_reached';
    end if;
    insert into public.verification_requests (artisan_id, legal_name) values (v, btrim(p_legal_name)) returning id into v_id;
  else
    update public.verification_requests set legal_name = btrim(p_legal_name) where id = v_id;
  end if;
  return v_id;
end $$;

create function private.editable_verification(p uuid) returns public.verification_requests
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_active('artisan'); r public.verification_requests;
begin
  select * into r from public.verification_requests where id = p and artisan_id = v and status in ('draft','needs_info') for update;
  if not found then raise exception 'not_found'; end if;
  return r;
end $$;

create function public.add_verification_document(p_id uuid, p_kind text, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.verification_requests := private.editable_verification(p_id);
begin
  if p_path !~ ('^' || r.artisan_id || '/' || r.id || '/[a-z0-9-]+\.jpg$') then raise exception 'invalid'; end if;
  insert into public.verification_documents (request_id, kind, path) values (r.id, p_kind, p_path)
  on conflict (request_id, kind) do update set path = excluded.path, created_at = now();
end $$;

create function public.send_verification(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.verification_requests := private.editable_verification(p_id);
begin
  if (select count(*) from public.verification_documents where request_id = r.id and kind in ('id_front','id_back')) < 2 then
    raise exception 'documents_required';
  end if;
  update public.verification_requests set status = 'pending', submitted_at = now() where id = r.id;
end $$;

-- قرار الإدارة (واجهتها في المرحلة 10). يلزم صلاحية ومصادقة ثنائية.
create function public.review_verification(p_id uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.verification_requests; v_note text := nullif(btrim(p_note), '');
begin
  if not public.has_permission('verification.manage') then raise exception 'not_allowed'; end if;
  if p_decision not in ('verified','rejected','needs_info') then raise exception 'invalid'; end if;
  if p_decision <> 'verified' and v_note is null then raise exception 'reason_required'; end if;
  select * into r from public.verification_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  update public.verification_requests set status = p_decision, admin_note = v_note, reviewed_at = now(), reviewed_by = (select auth.uid())
  where id = r.id;
  update public.artisan_profiles set is_verified = (p_decision = 'verified') where user_id = r.artisan_id;
  insert into public.admin_activity_logs (admin_id, action, target) values ((select auth.uid()), 'verification_' || p_decision, r.id::text);
  perform private.notify(r.artisan_id, 'verification_' || p_decision, 'account', null);
end $$;

-- تغيير الاسم يسقط شارة التوثيق، فلا يُنقل التوثيق لاسم آخر
create function private.unverify_on_rename() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.artisan_profiles set is_verified = false where user_id = new.id and is_verified;
  return null;
end $$;
create trigger unverify_on_rename after update of full_name on public.profiles
  for each row when (old.full_name is distinct from new.full_name) execute function private.unverify_on_rename();

revoke execute on function private.refresh_rating(), private.editable_verification(uuid), private.unverify_on_rename() from public;
do $$
declare f text;
begin
  foreach f in array array[
    'submit_review(uuid,integer,integer,integer,integer,integer,text)', 'reply_review(uuid,text)', 'report_review(uuid,text)',
    'moderate_review(uuid,boolean,text)', 'set_favorite(uuid,boolean)', 'start_verification(text)',
    'add_verification_document(uuid,text,text)', 'send_verification(uuid)', 'review_verification(uuid,text,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.artisan_reviews(uuid, integer) from public;
grant execute on function public.artisan_reviews(uuid, integer) to anon, authenticated;

alter table public.reviews enable row level security;
alter table public.review_reports enable row level security;
alter table public.favorites enable row level security;
alter table public.verification_requests enable row level security;
alter table public.verification_documents enable row level security;
revoke all on public.reviews, public.review_reports, public.favorites, public.verification_requests, public.verification_documents
  from anon, authenticated;
grant select on public.reviews, public.review_reports, public.favorites, public.verification_requests, public.verification_documents
  to authenticated;

create policy reviews_read on public.reviews for select to authenticated
  using ((select auth.uid()) in (customer_id, artisan_id) or (select public.has_permission('reviews.manage')));
create policy review_reports_read on public.review_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.has_permission('reviews.manage')));
create policy favorites_read on public.favorites for select to authenticated using (customer_id = (select auth.uid()));
create policy verification_read on public.verification_requests for select to authenticated
  using (artisan_id = (select auth.uid()) or (select public.has_permission('verification.manage')));
create policy verification_documents_read on public.verification_documents for select to authenticated
  using (exists (select 1 from public.verification_requests r where r.id = request_id
    and (r.artisan_id = (select auth.uid()) or (select public.has_permission('verification.manage')))));

-- مستندات الهوية: مخزن خاص، يرفعها صاحبها ولا يقرؤها إلا مشرف مخوّل
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('identity-docs', 'identity-docs', false, 1048576, array['image/jpeg']);

create policy identity_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'identity-docs' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.verification_requests r where r.id::text = (storage.foldername(name))[2]
      and r.artisan_id = (select auth.uid()) and r.status in ('draft','needs_info')));
create policy identity_select on storage.objects for select to authenticated
  using (bucket_id = 'identity-docs' and (select public.has_permission('verification.manage')));
create policy identity_delete on storage.objects for delete to authenticated
  using (bucket_id = 'identity-docs' and (select public.has_permission('verification.manage')));
