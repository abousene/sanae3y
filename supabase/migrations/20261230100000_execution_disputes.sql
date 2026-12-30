-- المرحلة 6: تأكيد الاتفاق والتنفيذ والإلغاء والنزاعات والبلاغات.
alter table public.bookings
  add column confirmed_at timestamptz,
  add column scheduled_date date,
  add column started_at timestamptz,
  add column completed_at timestamptz,
  add column closed_at timestamptz;

-- من ألغى، ومتى، وما كانت الحالة
alter table public.service_requests
  add column cancelled_by uuid references public.profiles (id) on delete set null,
  add column cancelled_at timestamptz,
  add column cancelled_from public.request_status;

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  opened_by uuid not null references public.profiles (id) on delete cascade,
  previous_status public.request_status not null,
  reason text not null check (reason in ('quality','delay','price','no_show','behavior','other')),
  details text not null check (char_length(btrim(details)) between 10 and 2000),
  status text not null default 'new' check (status in ('new','review','waiting','resolved','closed')),
  resolution text check (char_length(resolution) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index on public.disputes (request_id);
create unique index one_open_dispute on public.disputes (request_id) where status in ('new','review','waiting');

create table public.dispute_notes (
  id bigint generated always as identity primary key,
  dispute_id uuid not null references public.disputes (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 2 and 1000),
  created_at timestamptz not null default now()
);
create index on public.dispute_notes (dispute_id, id);

create table public.dispute_evidence (
  id uuid primary key default gen_random_uuid(),
  dispute_id uuid not null references public.disputes (id) on delete cascade,
  uploader_id uuid not null references public.profiles (id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now()
);
create index on public.dispute_evidence (dispute_id);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('fake','fraud','abuse','inappropriate','other')),
  details text not null check (char_length(btrim(details)) between 10 and 1000),
  status text not null default 'new' check (status in ('new','review','resolved','closed')),
  created_at timestamptz not null default now()
);
create index on public.complaints (reporter_id);
create index on public.complaints (target_id);
create unique index one_open_complaint on public.complaints (reporter_id, target_id) where status in ('new','review');

-- سحب النزاع يعيد الطلب لحالته السابقة
create or replace function public.check_request_transition() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not (case old.status
    when 'draft' then new.status in ('published','cancelled')
    when 'published' then new.status in ('offers','cancelled')
    when 'offers' then new.status in ('published','selected','cancelled')
    when 'selected' then new.status in ('agreed','cancelled')
    when 'agreed' then new.status in ('scheduled','in_progress','cancelled','disputed')
    when 'scheduled' then new.status in ('in_progress','cancelled','disputed')
    when 'in_progress' then new.status in ('completed','disputed')
    when 'completed' then new.status in ('closed','disputed')
    when 'disputed' then new.status in ('agreed','scheduled','in_progress','completed','closed')
    else false end) then
    raise exception 'bad_transition';
  end if;
  return new;
end $$;

-- طلب يكون المتصل طرفًا فيه بعد قبول العرض، مع قفله
create function private.party(p uuid) returns public.service_requests
language plpgsql security definer set search_path = '' as $$
declare v uuid := (select auth.uid()); r public.service_requests;
begin
  if not exists (select 1 from public.profiles where id = v and status = 'active') then raise exception 'not_allowed'; end if;
  select * into r from public.service_requests where id = p for update;
  if not found or not exists (select 1 from public.bookings b where b.request_id = p and v in (b.customer_id, b.artisan_id)) then
    raise exception 'not_found';
  end if;
  return r;
end $$;

-- خطوات التنفيذ: لكل خطوة صاحبها وحالتها السابقة
create function public.advance_request(p_id uuid, p_step text, p_date date default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.service_requests := private.party(p_id);
  b public.bookings;
  artisan boolean;
begin
  select * into b from public.bookings where request_id = p_id;
  artisan := b.artisan_id = (select auth.uid());
  if p_step = 'confirm' and artisan and r.status = 'selected' then
    update public.bookings set confirmed_at = now() where id = b.id;
    update public.service_requests set status = 'agreed' where id = p_id;
  elsif p_step = 'schedule' and artisan and r.status in ('agreed','scheduled') then
    if p_date is null or p_date < private.today() then raise exception 'past_date'; end if;
    update public.bookings set scheduled_date = p_date where id = b.id;
    update public.service_requests set status = 'scheduled' where id = p_id;
  elsif p_step = 'start' and artisan and r.status in ('agreed','scheduled') then
    update public.bookings set started_at = now() where id = b.id;
    update public.service_requests set status = 'in_progress' where id = p_id;
  elsif p_step = 'complete' and artisan and r.status = 'in_progress' then
    update public.bookings set completed_at = now() where id = b.id;
    update public.service_requests set status = 'completed' where id = p_id;
  elsif p_step = 'close' and not artisan and r.status = 'completed' then
    update public.bookings set closed_at = now() where id = b.id;
    update public.service_requests set status = 'closed' where id = p_id;
  else
    raise exception 'bad_transition';
  end if;
  perform private.log(p_id, p_step);
end $$;

-- الإلغاء: العميل قبل بدء العمل، والصنايعي المختار كذلك. السبب إلزامي بعد الاختيار.
create or replace function public.cancel_request(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v uuid := (select auth.uid());
  r public.service_requests;
  v_reason text := nullif(left(btrim(p_reason), 300), '');
begin
  if not exists (select 1 from public.profiles where id = v and status = 'active') then raise exception 'not_allowed'; end if;
  select * into r from public.service_requests where id = p_id for update;
  if not found or not (r.customer_id = v
    or exists (select 1 from public.bookings b where b.request_id = p_id and b.artisan_id = v)) then
    raise exception 'not_found';
  end if;
  if r.status not in ('draft','published','offers','selected','agreed','scheduled') then raise exception 'bad_transition'; end if;
  if r.status in ('selected','agreed','scheduled') and v_reason is null then raise exception 'reason_required'; end if;
  update public.service_requests set status = 'cancelled', cancel_reason = v_reason,
    cancelled_by = v, cancelled_at = now(), cancelled_from = r.status where id = p_id;
  update public.quotations set status = 'rejected', updated_at = now() where request_id = p_id and status = 'pending';
  perform private.log(p_id, 'cancelled');
end $$;

create function public.open_dispute(p_request uuid, p_reason text, p_details text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.party(p_request); v_id uuid;
begin
  if r.status not in ('agreed','scheduled','in_progress','completed') then raise exception 'bad_transition'; end if;
  insert into public.disputes (request_id, opened_by, previous_status, reason, details)
  values (p_request, (select auth.uid()), r.status, p_reason, btrim(p_details)) returning id into v_id;
  update public.service_requests set status = 'disputed' where id = p_request;
  perform private.log(p_request, 'disputed');
  return v_id;
end $$;

create function private.open_dispute_of(p uuid) returns public.disputes
language plpgsql security definer set search_path = '' as $$
declare d public.disputes;
begin
  select * into d from public.disputes where id = p;
  perform private.party(d.request_id);
  select * into d from public.disputes where id = p and status in ('new','review','waiting');
  if not found then raise exception 'not_found'; end if;
  return d;
end $$;

create function public.add_dispute_note(p_dispute uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.disputes := private.open_dispute_of(p_dispute);
begin
  if (select count(*) from public.dispute_notes where dispute_id = d.id and author_id = (select auth.uid())) >= 30 then
    raise exception 'limit_reached';
  end if;
  insert into public.dispute_notes (dispute_id, author_id, body) values (d.id, (select auth.uid()), btrim(p_body));
end $$;

create function public.add_dispute_evidence(p_dispute uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.disputes := private.open_dispute_of(p_dispute);
begin
  if p_path !~ ('^' || (select auth.uid()) || '/' || d.id || '/[a-z0-9-]+\.jpg$') then raise exception 'invalid'; end if;
  if (select count(*) from public.dispute_evidence where dispute_id = d.id and uploader_id = (select auth.uid())) >= 4 then
    raise exception 'limit_reached';
  end if;
  insert into public.dispute_evidence (dispute_id, uploader_id, path) values (d.id, (select auth.uid()), p_path);
end $$;

create function public.withdraw_dispute(p_dispute uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.disputes := private.open_dispute_of(p_dispute);
begin
  if d.opened_by <> (select auth.uid()) then raise exception 'not_allowed'; end if;
  update public.disputes set status = 'closed', resolved_at = now() where id = d.id;
  update public.service_requests set status = d.previous_status where id = d.request_id;
  perform private.log(d.request_id, 'dispute_withdrawn');
end $$;

-- قرار الإدارة (واجهتها في المرحلة 10). يلزم صلاحية ومصادقة ثنائية.
insert into public.admin_permissions values ('admin','disputes.manage'), ('support','disputes.manage');

create function public.resolve_dispute(p_dispute uuid, p_resolution text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.disputes;
begin
  if not public.has_permission('disputes.manage') then raise exception 'not_allowed'; end if;
  if char_length(btrim(coalesce(p_resolution, ''))) < 10 then raise exception 'reason_required'; end if;
  select * into d from public.disputes where id = p_dispute and status in ('new','review','waiting') for update;
  if not found then raise exception 'not_found'; end if;
  update public.disputes set status = 'resolved', resolution = btrim(p_resolution), resolved_at = now() where id = d.id;
  update public.service_requests set status = 'closed' where id = d.request_id;
  insert into public.admin_activity_logs (admin_id, action, target) values ((select auth.uid()), 'dispute_resolved', d.id::text);
  perform private.log(d.request_id, 'dispute_resolved');
end $$;

create function public.file_complaint(p_target uuid, p_reason text, p_details text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := (select auth.uid());
begin
  perform 1 from public.profiles where id = v and status = 'active' for update;
  if not found or p_target = v then raise exception 'not_allowed'; end if;
  if not private.is_public_artisan(p_target) then raise exception 'not_found'; end if;
  if (select count(*) from public.complaints where reporter_id = v and created_at > now() - interval '1 day') >= 5 then
    raise exception 'limit_reached';
  end if;
  insert into public.complaints (reporter_id, target_id, reason, details) values (v, p_target, p_reason, btrim(p_details));
end $$;

create function private.is_dispute_party(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.disputes d join public.bookings b on b.request_id = d.request_id
    where d.id = p and (select auth.uid()) in (b.customer_id, b.artisan_id)
  );
$$;

revoke execute on function private.party(uuid), private.open_dispute_of(uuid), private.is_dispute_party(uuid) from public;
grant execute on function private.is_dispute_party(uuid) to authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'advance_request(uuid,text,date)', 'open_dispute(uuid,text,text)', 'add_dispute_note(uuid,text)',
    'add_dispute_evidence(uuid,text)', 'withdraw_dispute(uuid)', 'resolve_dispute(uuid,text)', 'file_complaint(uuid,text,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

alter table public.disputes enable row level security;
alter table public.dispute_notes enable row level security;
alter table public.dispute_evidence enable row level security;
alter table public.complaints enable row level security;
revoke all on public.disputes, public.dispute_notes, public.dispute_evidence, public.complaints from anon, authenticated;
grant select on public.disputes, public.dispute_notes, public.dispute_evidence, public.complaints to authenticated;

create policy disputes_read on public.disputes for select to authenticated
  using (private.is_dispute_party(id) or (select public.has_permission('disputes.manage')));
create policy dispute_notes_read on public.dispute_notes for select to authenticated
  using (private.is_dispute_party(dispute_id) or (select public.has_permission('disputes.manage')));
create policy dispute_evidence_read on public.dispute_evidence for select to authenticated
  using (private.is_dispute_party(dispute_id) or (select public.has_permission('disputes.manage')));
create policy complaints_read on public.complaints for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.has_permission('users.read')));

-- أدلة النزاع: مخزن خاص، ومسارها {صاحب الملف}/{النزاع}/ملف
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dispute-evidence', 'dispute-evidence', false, 1048576, array['image/jpeg']);

create policy evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.disputes d where d.id::text = (storage.foldername(name))[2] and d.status in ('new','review','waiting'))
    and (select count(*) from public.dispute_evidence e
      where e.dispute_id::text = (storage.foldername(name))[2] and e.uploader_id = (select auth.uid())) < 4);
create policy evidence_select on storage.objects for select to authenticated
  using (bucket_id = 'dispute-evidence' and exists (
    select 1 from public.disputes d where d.id::text = (storage.foldername(name))[2]));
create policy evidence_delete on storage.objects for delete to authenticated
  using (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.dispute_evidence e where e.path = storage.objects.name));
