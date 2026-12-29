#!/usr/bin/env bash
# يشغّل الاختبارات على قاعدة PostgreSQL فارغة (متغيرات PG* تحدد الاتصال).
set -euo pipefail
cd "$(dirname "$0")/.."
for f in tests/00_stub_auth.sql migrations/*.sql seed.sql tests/rls_accounts.test.sql; do
  psql -v ON_ERROR_STOP=1 -q -f "$f"
done
