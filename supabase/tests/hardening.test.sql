\set ON_ERROR_STOP on
-- قواعد عامة تُفحص على كل جدول ودالة، حتى ما يُضاف لاحقًا
reset role; set request.jwt.claims = '';
drop table if exists public.t, public.tp;
do $$
declare bad text;
  -- دوال المشروع فقط، دون دوال الإضافات (PostGIS) ودوال المشغّلات
  -- anon: التقييمات، وعدّاد الدخول، والخلاصة العامة، ودوال الإشعارات المحمية بسر الخادم
begin
  select string_agg(c.relname, ', ') into bad from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
    and c.relname <> 'expect_log';
  assert bad is null, 'tables without RLS: ' || bad;

  select string_agg(p.proname, ', ') into bad from pg_proc p
  where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and not coalesce(p.proconfig::text like '%search_path=%', false);
  assert bad is null, 'definer without search_path: ' || bad;

  select string_agg(p.proname, ', ' order by p.proname) into bad from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prorettype <> 'trigger'::regtype
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and has_function_privilege('anon', p.oid, 'execute')
    and p.proname not in ('artisan_reviews', 'rate_limit_hit', 'expect_error', 'feed', 'post_comments_list', 'push_keys', 'push_claim', 'push_drop');
  assert bad is null, 'anon can run definer functions: ' || bad;

  select string_agg(id, ', ') into bad from storage.buckets where public and id not in ('artisan-media', 'post-media');
  assert bad is null, 'public buckets: ' || bad;
end $$;
\echo HARDENING TESTS PASSED
