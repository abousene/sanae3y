-- المرحلة 5: طلبات الخدمة، عروض الأسعار، الاتفاق. كل تغيير يمر بدالة تتحقق من صاحبه وحالته.
create type public.request_status as enum
  ('draft','published','offers','selected','agreed','scheduled','in_progress','completed','cancelled','disputed','closed');

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  target_artisan_id uuid references public.artisan_profiles (user_id) on delete cascade,
  profession_id smallint not null references public.professions (id),
  subcategory_id integer references public.profession_subcategories (id),
  governorate_id smallint not null references public.governorates (id),
  area_id integer references public.areas (id),
  title text not null check (char_length(btrim(title)) between 5 and 100),
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  preferred_date date,
  preferred_time text not null default 'any' check (preferred_time in ('any','morning','afternoon','evening')),
  budget numeric(10,2) check (budget > 0 and budget <= 10000000),
  urgency text not null default 'normal' check (urgency in ('normal','urgent','emergency')),
  status public.request_status not null default 'draft',
  cancel_reason text check (char_length(cancel_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.service_requests (customer_id, created_at desc);
create index on public.service_requests (status, profession_id, governorate_id);
create index on public.service_requests (target_artisan_id);
create trigger service_requests_touch before update on public.service_requests
  for each row execute function public.touch_updated_at();

-- العنوان التفصيلي: لصاحب الطلب وللصنايعي المختار فقط
create table public.request_private (
  request_id uuid primary key references public.service_requests (id) on delete cascade,
  address text check (char_length(address) <= 300)
);

create table public.request_media (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now()
);
create index on public.request_media (request_id);

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  price numeric(10,2) not null check (price > 0 and price <= 10000000),
  work_description text not null check (char_length(btrim(work_description)) between 10 and 1500),
  materials text check (char_length(materials) <= 500),
  duration_days smallint not null check (duration_days between 1 and 365),
  start_date date,
  valid_until date not null,
  notes text check (char_length(notes) <= 500),
  status text not null default 'pending' check (status in ('pending','accepted','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, artisan_id)
);
create index on public.quotations (artisan_id, created_at desc);
create unique index one_accepted_quotation on public.quotations (request_id) where status = 'accepted';

create table public.quotation_revisions (
  id bigint generated always as identity primary key,
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  old jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.quotation_revisions (quotation_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests (id) on delete cascade,
  quotation_id uuid not null unique references public.quotations (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  price numeric(10,2) not null,
  scope text not null,
  start_date date,
  duration_days smallint not null,
  created_at timestamptz not null default now()
);
create index on public.bookings (artisan_id);
create index on public.bookings (customer_id);

create table public.request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.service_requests (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null,
  created_at timestamptz not null default now()
);
create index on public.request_events (request_id, id);

-- الانتقالات المسموحة فقط
create function public.check_request_transition() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not (case old.status
    when 'draft' then new.status in ('published','cancelled')
    when 'published' then new.status in ('offers','cancelled')
    when 'offers' then new.status in ('published','selected','cancelled')
    when 'selected' then new.status in ('agreed','cancelled')
    when 'agreed' then new.status in ('scheduled','in_progress','cancelled','disputed')
    when 'scheduled' then new.status in ('in_progress','cancelled','disputed')
    when 'in_progress' then new.status in ('completed','cancelled','disputed')
    when 'completed' then new.status in ('closed','disputed')
    when 'disputed' then new.status = 'closed'
    else false end) then
    raise exception 'bad_transition';
  end if;
  return new;
end $$;
create trigger request_transition before update of status on public.service_requests
  for each row when (old.status is distinct from new.status) execute function public.check_request_transition();

create function private.require_active(p_role public.user_role) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := (select auth.uid());
begin
  if not exists (select 1 from public.profiles where id = v and role = p_role and status = 'active') then
    raise exception 'not_allowed';
  end if;
  return v;
end $$;

-- صنايعي منشور، بنفس المهنة ويخدم المحافظة، أو موجه إليه الطلب
create function private.is_eligible(a uuid, r public.service_requests) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_public_artisan(a) and case
    when r.target_artisan_id is not null then r.target_artisan_id = a
    else exists (
      select 1 from public.artisan_profiles x join public.profiles p on p.id = x.user_id
      where x.user_id = a and x.primary_profession_id = r.profession_id
        and (p.governorate_id = r.governorate_id
          or exists (select 1 from public.artisan_governorates g where g.artisan_id = a and g.governorate_id = r.governorate_id)))
  end;
$$;

create function private.can_see_request(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.service_requests r where r.id = p and (
      r.customer_id = (select auth.uid())
      or exists (select 1 from public.quotations q where q.request_id = r.id and q.artisan_id = (select auth.uid()))
      or (r.status in ('published','offers') and private.is_eligible((select auth.uid()), r))
    )
  );
$$;

create function private.log(p uuid, p_type text) returns void
language sql security definer set search_path = '' as $$
  insert into public.request_events (request_id, actor_id, type) values (p, (select auth.uid()), p_type);
$$;

create function private.today() returns date language sql stable set search_path = '' as
  $$ select (now() at time zone 'Africa/Cairo')::date $$;

create function public.create_request(
  p_profession text, p_governorate text, p_title text, p_description text,
  p_subcategory integer default null, p_area integer default null, p_address text default null,
  p_date date default null, p_time text default 'any', p_budget numeric default null,
  p_urgency text default 'normal', p_target uuid default null, p_publish boolean default true
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := private.require_active('customer');
  v_profession smallint; v_governorate smallint; v_id uuid;
begin
  -- قفل الحساب يمنع تجاوز الحد بطلبات متزامنة
  perform 1 from public.profiles where id = v for update;
  if (select count(*) from public.service_requests where customer_id = v and status in ('draft','published','offers')) >= 10 then
    raise exception 'limit_reached';
  end if;
  select id into v_profession from public.professions where slug = p_profession and is_active and deleted_at is null;
  select id into v_governorate from public.governorates where slug = p_governorate and is_active;
  if v_profession is null or v_governorate is null then raise exception 'invalid'; end if;
  if p_subcategory is not null and not exists (select 1 from public.profession_subcategories where id = p_subcategory and profession_id = v_profession) then
    raise exception 'invalid';
  end if;
  if p_area is not null and not exists (select 1 from public.areas where id = p_area and governorate_id = v_governorate) then
    raise exception 'invalid';
  end if;
  if p_date < private.today() then raise exception 'past_date'; end if;
  if p_target is not null and not exists (
    select 1 from public.artisan_profiles where user_id = p_target and primary_profession_id = v_profession and private.is_public_artisan(p_target)
  ) then raise exception 'invalid'; end if;

  insert into public.service_requests (customer_id, target_artisan_id, profession_id, subcategory_id, governorate_id, area_id,
    title, description, preferred_date, preferred_time, budget, urgency, status)
  values (v, p_target, v_profession, p_subcategory, v_governorate, p_area, btrim(p_title), btrim(p_description),
    p_date, coalesce(p_time, 'any'), p_budget, coalesce(p_urgency, 'normal'),
    case when p_publish then 'published' else 'draft' end::public.request_status)
  returning id into v_id;
  insert into public.request_private values (v_id, nullif(btrim(p_address), ''));
  perform private.log(v_id, case when p_publish then 'published' else 'drafted' end);
  return v_id;
end $$;

create function private.own_request(p uuid) returns public.service_requests
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_active('customer'); r public.service_requests;
begin
  select * into r from public.service_requests where id = p and customer_id = v for update;
  if not found then raise exception 'not_found'; end if;
  return r;
end $$;

create function public.publish_request(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.own_request(p_id);
begin
  if r.status <> 'draft' then raise exception 'bad_transition'; end if;
  update public.service_requests set status = 'published' where id = p_id;
  perform private.log(p_id, 'published');
end $$;

create function public.cancel_request(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.own_request(p_id);
begin
  if r.status not in ('draft','published','offers','selected') then raise exception 'bad_transition'; end if;
  update public.service_requests set status = 'cancelled', cancel_reason = nullif(left(btrim(p_reason), 300), '') where id = p_id;
  update public.quotations set status = 'rejected', updated_at = now() where request_id = p_id and status = 'pending';
  perform private.log(p_id, 'cancelled');
end $$;

create function public.add_request_photo(p_id uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.own_request(p_id);
begin
  if r.status not in ('draft','published','offers') then raise exception 'bad_transition'; end if;
  if p_path !~ ('^' || r.customer_id || '/' || p_id || '/[a-z0-9-]+\.jpg$') then raise exception 'invalid'; end if;
  if (select count(*) from public.request_media where request_id = p_id) >= 4 then raise exception 'limit_reached'; end if;
  insert into public.request_media (request_id, path) values (p_id, p_path);
end $$;

create function public.submit_quotation(
  p_request uuid, p_price numeric, p_description text, p_duration integer, p_valid_until date,
  p_start date default null, p_materials text default null, p_notes text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := private.require_active('artisan');
  r public.service_requests; q public.quotations; v_id uuid;
begin
  select * into r from public.service_requests where id = p_request for update;
  if not found or r.status not in ('published','offers') or not private.is_eligible(v, r) then raise exception 'not_found'; end if;
  if p_valid_until < private.today() or p_start < private.today() then raise exception 'past_date'; end if;
  select * into q from public.quotations where request_id = p_request and artisan_id = v;
  if q.status = 'rejected' then raise exception 'not_allowed'; end if;
  if q.id is not null then
    insert into public.quotation_revisions (quotation_id, old) values (q.id, to_jsonb(q));
  end if;
  insert into public.quotations (request_id, artisan_id, price, work_description, duration_days, valid_until, start_date, materials, notes)
  values (p_request, v, p_price, btrim(p_description), p_duration, p_valid_until, p_start, nullif(btrim(p_materials), ''), nullif(btrim(p_notes), ''))
  on conflict (request_id, artisan_id) do update set price = excluded.price, work_description = excluded.work_description,
    duration_days = excluded.duration_days, valid_until = excluded.valid_until, start_date = excluded.start_date,
    materials = excluded.materials, notes = excluded.notes, status = 'pending', updated_at = clock_timestamp()
  returning id into v_id;
  if r.status = 'published' then update public.service_requests set status = 'offers' where id = p_request; end if;
  perform private.log(p_request, case when q.id is null then 'quoted' else 'quote_updated' end);
  return v_id;
end $$;

create function private.back_to_published(p uuid) returns void
language sql security definer set search_path = '' as $$
  update public.service_requests set status = 'published'
  where id = p and status = 'offers' and not exists (select 1 from public.quotations where request_id = p and status = 'pending');
$$;

create function public.withdraw_quotation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.require_active('artisan'); v_request uuid;
begin
  select request_id into v_request from public.quotations where id = p_id and artisan_id = v;
  perform 1 from public.service_requests where id = v_request for update;
  update public.quotations set status = 'withdrawn', updated_at = now() where id = p_id and artisan_id = v and status = 'pending';
  if not found then raise exception 'not_found'; end if;
  perform private.back_to_published(v_request);
  perform private.log(v_request, 'quote_withdrawn');
end $$;

create function public.reject_quotation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_request uuid; r public.service_requests;
begin
  select request_id into v_request from public.quotations where id = p_id;
  r := private.own_request(v_request);
  update public.quotations set status = 'rejected', updated_at = now() where id = p_id and status = 'pending';
  if not found then raise exception 'not_found'; end if;
  perform private.back_to_published(v_request);
  perform private.log(v_request, 'quote_rejected');
end $$;

-- p_seen: وقت آخر تعديل رآه العميل، فلا يقبل عرضًا تغيّر دون علمه
create function public.accept_quotation(p_id uuid, p_seen timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_request uuid; r public.service_requests; q public.quotations; v_id uuid;
begin
  select request_id into v_request from public.quotations where id = p_id;
  r := private.own_request(v_request);
  select * into q from public.quotations where id = p_id;
  if r.status <> 'offers' or q.status <> 'pending' then raise exception 'bad_transition'; end if;
  if q.updated_at <> p_seen then raise exception 'changed'; end if;
  if q.valid_until < private.today() then raise exception 'expired'; end if;
  if not private.is_public_artisan(q.artisan_id) then raise exception 'not_found'; end if;
  update public.quotations set status = 'accepted' where id = p_id;
  update public.quotations set status = 'rejected', updated_at = now() where request_id = r.id and status = 'pending';
  update public.service_requests set status = 'selected' where id = r.id;
  insert into public.bookings (request_id, quotation_id, customer_id, artisan_id, price, scope, start_date, duration_days)
  values (r.id, q.id, r.customer_id, q.artisan_id, q.price, q.work_description, q.start_date, q.duration_days)
  returning id into v_id;
  perform private.log(r.id, 'accepted');
  return v_id;
end $$;

-- بيانات التواصل للطرف الآخر، بعد قبول العرض فقط
create function public.booking_contact(p_request uuid) returns table (full_name text, phone text)
language sql stable security definer set search_path = '' as $$
  select p.full_name, c.phone
  from public.bookings b
  join public.service_requests r on r.id = b.request_id and r.status <> 'cancelled'
  join public.profiles p on p.id = case when b.customer_id = (select auth.uid()) then b.artisan_id else b.customer_id end
  join public.profile_private c on c.user_id = p.id
  where b.request_id = p_request and (select auth.uid()) in (b.customer_id, b.artisan_id);
$$;

revoke execute on function private.require_active(public.user_role), private.is_eligible(uuid, public.service_requests),
  private.can_see_request(uuid), private.log(uuid, text), private.today(), private.own_request(uuid), private.back_to_published(uuid) from public;
grant execute on function private.can_see_request(uuid) to authenticated;
revoke execute on function public.check_request_transition() from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'create_request(text,text,text,text,integer,integer,text,date,text,numeric,text,uuid,boolean)', 'publish_request(uuid)',
    'cancel_request(uuid,text)', 'add_request_photo(uuid,text)', 'submit_quotation(uuid,numeric,text,integer,date,date,text,text)',
    'withdraw_quotation(uuid)', 'reject_quotation(uuid)', 'accept_quotation(uuid,timestamptz)', 'booking_contact(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- القراءة فقط للجداول؛ لا إدراج ولا تعديل مباشر
alter table public.service_requests enable row level security;
alter table public.request_private enable row level security;
alter table public.request_media enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_revisions enable row level security;
alter table public.bookings enable row level security;
alter table public.request_events enable row level security;
revoke all on public.service_requests, public.request_private, public.request_media, public.quotations,
  public.quotation_revisions, public.bookings, public.request_events from anon, authenticated;
grant select on public.service_requests, public.request_private, public.request_media, public.quotations,
  public.quotation_revisions, public.bookings, public.request_events to authenticated;

create policy requests_read on public.service_requests for select to authenticated
  using (private.can_see_request(id));
create policy request_private_read on public.request_private for select to authenticated
  using (exists (select 1 from public.service_requests r where r.id = request_id and r.customer_id = (select auth.uid()))
    or exists (select 1 from public.bookings b join public.service_requests r on r.id = b.request_id
      where b.request_id = request_private.request_id and b.artisan_id = (select auth.uid()) and r.status <> 'cancelled'));
create policy request_media_read on public.request_media for select to authenticated
  using (private.can_see_request(request_id));
create policy quotations_read on public.quotations for select to authenticated
  using (artisan_id = (select auth.uid())
    or exists (select 1 from public.service_requests r where r.id = request_id and r.customer_id = (select auth.uid())));
create policy revisions_read on public.quotation_revisions for select to authenticated
  using (exists (select 1 from public.quotations q where q.id = quotation_id));
create policy bookings_read on public.bookings for select to authenticated
  using ((select auth.uid()) in (customer_id, artisan_id));
create policy events_read on public.request_events for select to authenticated
  using (exists (select 1 from public.service_requests r where r.id = request_id and r.customer_id = (select auth.uid()))
    or exists (select 1 from public.bookings b where b.request_id = request_events.request_id and b.artisan_id = (select auth.uid())));

-- صور الطلب: مخزن خاص، ومسارها {العميل}/{الطلب}/ملف
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-media', 'request-media', false, 1048576, array['image/jpeg']);

create policy request_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'request-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.service_requests r
      where r.id::text = (storage.foldername(name))[2] and r.customer_id = (select auth.uid()) and r.status in ('draft','published','offers'))
    and (select count(*) from public.request_media m where m.request_id::text = (storage.foldername(name))[2]) < 4);
create policy request_media_select on storage.objects for select to authenticated
  using (bucket_id = 'request-media' and exists (
    select 1 from public.service_requests r where r.id::text = (storage.foldername(name))[2]));
create policy request_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'request-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
