-- Supabase يمنح anon وauthenticated صلاحيات واسعة افتراضيًا: نسحبها ثم نمنح المطلوب فقط.
revoke all on public.profiles, public.profile_private, public.admins,
  public.governorates, public.areas, public.trades from anon, authenticated;

grant select on public.profiles, public.profile_private to authenticated;
grant update (full_name, governorate_id) on public.profiles to authenticated;
grant update (phone) on public.profile_private to authenticated;
grant select on public.governorates, public.areas, public.trades to anon, authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status = 'active')
  with check (id = (select auth.uid()));

create policy private_read on public.profile_private for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy private_update_own on public.profile_private for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = user_id and p.status = 'active')
  )
  with check (user_id = (select auth.uid()));

create policy governorates_read on public.governorates for select to anon, authenticated using (is_active);
create policy areas_read on public.areas for select to anon, authenticated using (is_active);
create policy trades_read on public.trades for select to anon, authenticated using (is_active);
