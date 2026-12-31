-- المرحلة 9: الباقات والاشتراكات والمدفوعات اليدوية. مقفلة عند الإطلاق: الكل مجاني
-- حتى يفعّلها المدير العام. لا بوابة دفع بعد (تحتاج حساب تاجر).
insert into public.admin_permissions values
  ('admin','subscriptions.manage'), ('finance_manager','subscriptions.manage');

create table public.subscription_plans (
  code text primary key check (code ~ '^[a-z0-9_]{2,30}$'),
  name_ar text not null check (char_length(name_ar) between 2 and 40),
  price_month numeric(10,2) check (price_month >= 0),
  price_year numeric(10,2) check (price_year >= 0),
  photo_limit int not null check (photo_limit between 1 and 60),
  monthly_quote_limit int check (monthly_quote_limit between 1 and 1000),
  featured boolean not null default false,
  is_active boolean not null default true
);
-- حدود مبدئية يعدّلها المدير، والسعر لم يُحدد بعد
insert into public.subscription_plans values
  ('free', 'المجانية', 0, 0, 12, 10, false, true),
  ('pro', 'المميزة', null, null, 30, null, true, true);

create table public.billing_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false
);
insert into public.billing_settings default values;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles (id) on delete cascade,
  plan_code text not null references public.subscription_plans (code),
  period text not null check (period in ('month','year')),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  cancelled_at timestamptz,
  cancel_reason text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.subscriptions (artisan_id, ends_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  method text not null check (method in ('cash','wallet','instapay','bank')),
  reference text not null check (char_length(reference) between 3 and 80),
  status text not null default 'confirmed' check (status in ('confirmed','refunded')),
  refund_reason text,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  -- نفس العملية لا تُسجل مرتين
  unique (method, reference)
);

-- لا قراءة ولا كتابة مباشرة: كل شيء عبر الدوال
alter table public.subscription_plans enable row level security;
alter table public.billing_settings enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
revoke all on public.subscription_plans, public.billing_settings, public.subscriptions, public.payments from anon, authenticated;

-- الباقة السارية. والباقات مقفلة: الحدود الحالية للجميع بلا ظهور مميز.
create function private.plan_of(p_artisan uuid)
returns table (code text, name_ar text, photo_limit int, quote_limit int, featured boolean, ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.code, p.name_ar,
    case when b.enabled then p.photo_limit else 12 end,
    case when b.enabled then p.monthly_quote_limit end,
    b.enabled and p.featured,
    s.ends_at
  from public.billing_settings b
  left join lateral (
    select x.plan_code, x.ends_at from public.subscriptions x
    where x.artisan_id = p_artisan and x.cancelled_at is null and x.starts_at <= now() and x.ends_at > now()
    order by x.ends_at desc limit 1
  ) s on true
  join public.subscription_plans p on p.code = coalesce(s.plan_code, 'free');
$$;

create function private.quotes_this_month(p_artisan uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.quotations
  where artisan_id = p_artisan
    and created_at >= date_trunc('month', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
$$;

-- حد الصور من الباقة. انتهاء الاشتراك لا يحذف شيئًا، يمنع الإضافة فقط.
create function public.enforce_portfolio_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.artisan_profiles where user_id = new.artisan_id for update;
  if (select count(*) from public.portfolio_items where artisan_id = new.artisan_id)
     >= (select photo_limit from private.plan_of(new.artisan_id)) then
    raise exception 'limit_reached';
  end if;
  return new;
end $$;
drop trigger portfolio_limit on public.portfolio_items;
create trigger portfolio_limit before insert on public.portfolio_items
  for each row execute function public.enforce_portfolio_limit();

-- حد العروض الشهري. تعديل عرض موجود لا يُحسب عرضًا جديدًا.
create function public.enforce_quote_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lim int;
begin
  perform 1 from public.artisan_profiles where user_id = new.artisan_id for update;
  if exists (select 1 from public.quotations where request_id = new.request_id and artisan_id = new.artisan_id) then
    return new;
  end if;
  select quote_limit into lim from private.plan_of(new.artisan_id);
  if lim is not null and private.quotes_this_month(new.artisan_id) >= lim then raise exception 'quote_limit'; end if;
  return new;
end $$;
create trigger quote_limit before insert on public.quotations
  for each row execute function public.enforce_quote_limit();

create function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := private.require_active('artisan'); on_ boolean;
begin
  select enabled into on_ from public.billing_settings;
  return (
    select jsonb_build_object(
      'enabled', on_, 'code', x.code, 'name', x.name_ar, 'photo_limit', x.photo_limit, 'quote_limit', x.quote_limit,
      'featured', x.featured, 'ends_at', x.ends_at, 'quotes_used', private.quotes_this_month(v),
      'plans', case when on_ then (select jsonb_agg(to_jsonb(p) - 'is_active' order by p.price_month nulls last)
        from public.subscription_plans p where p.is_active) else '[]'::jsonb end,
      'payments', (select coalesce(jsonb_agg(jsonb_build_object('amount', y.amount, 'method', y.method, 'status', y.status,
        'created_at', y.created_at) order by y.created_at desc), '[]'::jsonb) from public.payments y where y.artisan_id = v))
    from private.plan_of(v) x);
end $$;

create function public.admin_billing() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('subscriptions.manage');
  return jsonb_build_object(
    'enabled', (select enabled from public.billing_settings),
    'plans', (select jsonb_agg(to_jsonb(p) order by p.price_month nulls last) from public.subscription_plans p),
    'subscriptions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb) from
      (select s.id, p.full_name as artisan, l.name_ar as plan, s.ends_at, s.created_at,
         s.cancelled_at is null and s.ends_at > now() as active
       from public.subscriptions s join public.profiles p on p.id = s.artisan_id
       join public.subscription_plans l on l.code = s.plan_code order by s.created_at desc limit 50) t),
    'payments', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb) from
      (select y.id, p.full_name as artisan, y.amount, y.method, y.reference, y.status, y.created_at
       from public.payments y join public.profiles p on p.id = y.artisan_id order by y.created_at desc limit 50) t));
end $$;

-- التفعيل يعني تحصيل أموال: للمدير العام فقط، وبعد تحديد الأسعار
create function public.admin_set_billing(p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('admins.manage');
  if p_enabled and exists (select 1 from public.subscription_plans where is_active and (price_month is null or price_year is null)) then
    raise exception 'price_missing';
  end if;
  update public.billing_settings set enabled = p_enabled where id;
  perform private.audit(case when p_enabled then 'billing_enabled' else 'billing_disabled' end, null);
end $$;

create function public.admin_save_plan(p_code text, p_name text, p_price_month numeric, p_price_year numeric,
  p_photo_limit int, p_quote_limit int, p_featured boolean, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('subscriptions.manage');
  if p_code = 'free' and (coalesce(p_price_month, 0) <> 0 or coalesce(p_price_year, 0) <> 0 or not p_active) then
    raise exception 'invalid';
  end if;
  if p_code <> 'free' and (p_price_month <= 0 or p_price_year <= 0) then raise exception 'invalid'; end if;
  if (select enabled from public.billing_settings) and p_active and (p_price_month is null or p_price_year is null) then
    raise exception 'price_missing';
  end if;
  insert into public.subscription_plans
  values (p_code, btrim(p_name), p_price_month, p_price_year, p_photo_limit, p_quote_limit, p_featured, p_active)
  on conflict (code) do update set name_ar = excluded.name_ar, price_month = excluded.price_month,
    price_year = excluded.price_year, photo_limit = excluded.photo_limit, monthly_quote_limit = excluded.monthly_quote_limit,
    featured = excluded.featured, is_active = excluded.is_active;
  perform private.audit('plan_saved', p_code);
end $$;

-- اشتراك أو تجديد. المبلغ صفر = منحة بلا دفعة. تجديد نفس الباقة يبدأ من نهاية الحالية.
create function public.admin_grant_subscription(p_phone text, p_plan text, p_period text, p_amount numeric,
  p_method text default null, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := private.need('subscriptions.manage'); target uuid; from_ timestamptz; id_ uuid;
begin
  select c.user_id into target from public.profile_private c join public.profiles p on p.id = c.user_id
  where c.phone = btrim(p_phone) and p.role = 'artisan';
  if target is null then raise exception 'not_found'; end if;
  if p_plan = 'free' or not exists (select 1 from public.subscription_plans where code = p_plan and is_active)
     or p_period not in ('month','year') or p_amount is null or p_amount < 0 then
    raise exception 'invalid';
  end if;
  if p_amount > 0 and (p_method is null or char_length(btrim(coalesce(p_reference, ''))) < 3) then raise exception 'invalid'; end if;
  perform 1 from public.profiles where id = target for update;
  select greatest(now(), coalesce(max(ends_at), now())) into from_ from public.subscriptions
  where artisan_id = target and plan_code = p_plan and cancelled_at is null;
  -- الانتقال لباقة أخرى ينهي السابقة
  update public.subscriptions set cancelled_at = now(), cancel_reason = 'تغيير الباقة'
  where artisan_id = target and plan_code <> p_plan and cancelled_at is null and ends_at > now();
  insert into public.subscriptions (artisan_id, plan_code, period, starts_at, ends_at, created_by)
  values (target, p_plan, p_period, from_, from_ + case when p_period = 'year' then interval '1 year' else interval '1 month' end, v)
  returning id into id_;
  if p_amount > 0 then
    begin
      insert into public.payments (artisan_id, subscription_id, amount, method, reference, recorded_by)
      values (target, id_, p_amount, p_method, btrim(p_reference), v);
    exception when unique_violation then raise exception 'duplicate_payment';
    end;
  end if;
  perform private.audit('subscription_granted: ' || p_plan || ' ' || p_period, target::text);
end $$;

create function public.admin_cancel_subscription(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('subscriptions.manage');
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required'; end if;
  update public.subscriptions set cancelled_at = now(), cancel_reason = left(btrim(p_reason), 200)
  where id = p_id and cancelled_at is null and ends_at > now();
  if not found then raise exception 'not_found'; end if;
  perform private.audit('subscription_cancelled: ' || left(btrim(p_reason), 200), p_id::text);
end $$;

-- تسجيل استرداد تم خارج الموقع. لا يلغي الاشتراك تلقائيًا.
create function public.admin_refund_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('subscriptions.manage');
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required'; end if;
  update public.payments set status = 'refunded', refund_reason = left(btrim(p_reason), 200) where id = p_id and status = 'confirmed';
  if not found then raise exception 'not_found'; end if;
  perform private.audit('payment_refunded: ' || left(btrim(p_reason), 200), p_id::text);
end $$;

revoke execute on function private.plan_of(uuid), private.quotes_this_month(uuid) from public;
do $$
declare f text;
begin
  foreach f in array array[
    'my_plan()', 'admin_billing()', 'admin_set_billing(boolean)',
    'admin_save_plan(text,text,numeric,numeric,int,int,boolean,boolean)',
    'admin_grant_subscription(text,text,text,numeric,text,text)', 'admin_cancel_subscription(uuid,text)',
    'admin_refund_payment(uuid,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
