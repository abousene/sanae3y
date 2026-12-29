# مواصفات الـ API

الأساس `/api/v1`. JSON بترميز UTF-8. المصادقة: `Authorization: Bearer <token>`.
النجاح `{ "data": ... }`، والخطأ `{ "error": { "code", "message" } }`.

## المنفذ الآن (المرحلة 1، بيانات ثابتة)
| المسار | الوصف |
|---|---|
| GET /professions | المهن |
| GET /governorates | المحافظات |

## المخطط
| المجموعة | المسارات | المرحلة |
|---|---|---|
| auth | register, verify-phone, login, refresh, logout, logout-all, password/reset | 2 |
| me | GET/PATCH me, DELETE (طلب حذف), devices | 2–3 |
| artisans | GET artisans/:slug, PATCH me/artisan, services, portfolio | 3 |
| search | GET search/artisans?profession&sub&governorate&district&lat&lng&radius&rating&experience&price&verified&available&emergency&sort&cursor | 4 |
| requests | CRUD requests, publish, media | 5 |
| quotations | POST requests/:id/quotations, PATCH, POST :id/accept | 5 |
| bookings | GET, start, complete, confirm, cancel; disputes, complaints | 6 |
| chat | conversations, messages (cursor) ; notifications, preferences | 7 |
| trust | reviews, replies, reports, favorites, verification | 8 |
| billing | plans, subscriptions, payments, webhooks/:provider, campaigns | 9 |
| admin | users, artisans, content, reports, settings | 10 |

قواعد: ترقيم بالمؤشر، حد أقصى للصفحة 50، `Idempotency-Key` للمدفوعات وقبول العروض، وحدود للمعدل على الدخول والبحث وكشف الأرقام.
