#!/usr/bin/env bash
# يشغّل الاختبارات على قاعدة PostgreSQL فارغة (متغيرات PG* تحدد الاتصال).
set -euo pipefail
cd "$(dirname "$0")/.."
for f in tests/00_stub_auth.sql migrations/*.sql tests/rls_accounts.test.sql tests/rls_profiles.test.sql tests/rls_search.test.sql tests/rls_requests.test.sql tests/rls_execution.test.sql tests/rls_chat.test.sql tests/rls_reviews.test.sql tests/rls_admin.test.sql tests/rls_plans.test.sql tests/rls_posts.test.sql tests/rls_push.test.sql tests/rls_voice.test.sql tests/hardening.test.sql; do
  psql -v ON_ERROR_STOP=1 -q -f "$f"
done
