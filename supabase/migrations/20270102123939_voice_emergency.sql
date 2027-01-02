-- رسالة صوتية في الطلب، وتنبيه الطوارئ لمن يستقبلها فقط
alter table public.service_requests add column voice_path text unique;

create function public.set_request_voice(p_id uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests := private.own_request(p_id);
begin
  if r.status not in ('draft','published','offers') or r.voice_path is not null then raise exception 'bad_transition'; end if;
  if p_path !~ ('^' || r.customer_id || '/' || p_id || '/[a-z0-9-]+\.(webm|m4a|ogg)$') then raise exception 'invalid'; end if;
  update public.service_requests set voice_path = p_path where id = p_id;
end $$;
revoke execute on function public.set_request_voice(uuid, text) from public, anon;
grant execute on function public.set_request_voice(uuid, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-voice', 'request-voice', false, 819200, array['audio/webm','audio/mp4','audio/ogg']);

create policy request_voice_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'request-voice' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.service_requests r
      where r.id::text = (storage.foldername(name))[2] and r.customer_id = (select auth.uid())
        and r.status in ('draft','published','offers') and r.voice_path is null));
create policy request_voice_select on storage.objects for select to authenticated
  using (bucket_id = 'request-voice' and exists (
    select 1 from public.service_requests r where r.id::text = (storage.foldername(name))[2]));
create policy request_voice_delete on storage.objects for delete to authenticated
  using (bucket_id = 'request-voice' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.service_requests r where r.voice_path = storage.objects.name));

-- ثلاثة طلبات طوارئ في اليوم تكفي، فلا يُساء استخدام التنبيه
create function private.limit_emergency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.service_requests
      where customer_id = new.customer_id and urgency = 'emergency' and created_at > now() - interval '1 day') >= 3 then
    raise exception 'emergency_limit';
  end if;
  return new;
end $$;
create trigger limit_emergency before insert on public.service_requests
  for each row when (new.urgency = 'emergency') execute function private.limit_emergency();

-- الطوارئ: المستقبلون للطوارئ أولًا (المتاحون ثم الباقون)، وإن لم يوجد أحد فكل المناسبين
create or replace function private.notify_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; b public.bookings; urgent boolean; willing boolean;
begin
  select * into r from public.service_requests where id = new.request_id;
  if new.type = 'published' then
    urgent := r.urgency = 'emergency' and r.target_artisan_id is null;
    willing := urgent and exists (select 1 from public.artisan_profiles
      where primary_profession_id = r.profession_id and emergency and private.is_eligible(user_id, r));
    perform private.notify(a.user_id, case when urgent then 'emergency_request' else 'new_request' end, 'new_requests', r.id)
      from (select user_id from public.artisan_profiles
            where (user_id = r.target_artisan_id or (r.target_artisan_id is null and primary_profession_id = r.profession_id))
              and (not willing or emergency)
              and private.is_eligible(user_id, r)
            order by available_now desc, user_id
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

-- عدد من وصلهم تنبيه الطوارئ، لصاحب الطلب فقط
create function public.alerted_count(p_id uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.notifications n
  join public.service_requests r on r.id = n.request_id and r.customer_id = (select auth.uid())
  where n.request_id = p_id and n.type = 'emergency_request';
$$;
revoke execute on function private.limit_emergency() from public;
revoke execute on function public.alerted_count(uuid) from public, anon;
grant execute on function public.alerted_count(uuid) to authenticated;
