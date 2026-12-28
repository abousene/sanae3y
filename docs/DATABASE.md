# تصميم قاعدة البيانات (Supabase PostgreSQL)

> تصميم للمراجعة. ملفات SQL تُكتب وتُختبر ابتداءً من المرحلة 2.

## الأنواع (enums)
- `user_role`: `client`, `pro` (لا يوجد `admin` هنا عمدًا)
- `account_status`: `active`, `suspended`
- `verification_status`: `unsubmitted`, `pending`, `approved`, `rejected`
- `request_status`: `open`, `assigned`, `in_progress`, `completed`, `cancelled`
- `offer_status`: `pending`, `accepted`, `rejected`, `withdrawn`

## الجداول

| الجدول | أهم الأعمدة | المرحلة |
|---|---|---|
| `profiles` | id (= auth.users), role, full_name, avatar_path, status | 2 |
| `profile_private` | user_id, phone | 2 |
| `admins` | user_id, level | 2 |
| `governorates`, `areas` | id, name_ar, is_active | 2 |
| `trades` | id, slug, name_ar, icon, is_active | 2 |
| `pro_profiles` | user_id, bio, years_experience, verification_status, is_available, rating_avg, rating_count | 3 |
| `pro_trades`, `pro_areas` | pro_id + trade_id / area_id | 3 |
| `portfolio_items` | pro_id, image_path, caption | 3 |
| `verification_documents` | pro_id, doc_type, file_path, reviewed_by, reviewed_at | 3 |
| `service_requests` | client_id, trade_id, area_id, title, description, status, preferred_at, accepted_offer_id | 4 |
| `request_private` | request_id, address, contact_phone | 4 |
| `request_photos` | request_id, image_path | 4 |
| `offers` | request_id, pro_id, price_egp, message, status — فريد (request_id, pro_id) | 4 |
| `reviews` | request_id (فريد), client_id, pro_id, rating 1..5, comment | 4 |
| `conversations` | request_id, client_id, pro_id — فريد (request_id, pro_id) | 5 |
| `messages` | conversation_id, sender_id, body, attachment_path, read_at | 5 |
| `notifications` | user_id, type, payload, read_at | 5 |
| `device_tokens` | user_id, platform, token (لإشعارات الهاتف) | 5 |
| `reports` | reporter_id, target_type, target_id, reason, status | 6 |
| `admin_audit_log` | admin_id, action, target, details, created_at | 6 |

## العلاقات
```
auth.users 1─1 profiles 1─0..1 pro_profiles ─< pro_trades >─ trades
profiles 1─< service_requests 1─< offers >─1 pro_profiles
service_requests 1─0..1 reviews
service_requests 1─< conversations 1─< messages
governorates 1─< areas
```

## الصلاحيات (RLS)

| الجدول | القراءة | الكتابة |
|---|---|---|
| `profiles` | صاحبه، طرف العلاقة، الإدارة | صاحبه (الاسم والصورة فقط) |
| `profile_private` | صاحبه، الإدارة | صاحبه |
| `pro_profiles` | الجميع للموثقين النشطين | صاحبه، عدا التوثيق والتقييم |
| `verification_documents` | صاحبه، الإدارة | صاحبه يرفع، الإدارة تراجع |
| `service_requests` | صاحبه، الصنايعية الموثقون المطابقون للمفتوح، المقبول عرضه | صاحبه عبر قيود الحالة |
| `request_private` | صاحب الطلب، الصنايعي المقبول | صاحب الطلب |
| `offers` | مقدمه، صاحب الطلب | الصنايعي الموثق على طلب مفتوح |
| `messages` | طرفا المحادثة | المرسل طرف في المحادثة |
| `reviews` | الجميع | عبر `submit_review` فقط |
| `admins`, `admin_audit_log` | الإدارة | لا كتابة من العميل |

بيانات المستخدم في `user_metadata` قابلة للتعديل من صاحبها، لذلك لا تُبنى عليها أي صلاحية.
الدور يُنسخ مرة واحدة عند التسجيل (trigger يقبل `client` أو `pro` فقط) ثم لا يتغير.

## دوال RPC
`accept_offer`, `start_request`, `complete_request`, `cancel_request`, `submit_review`,
`admin_review_verification`, `admin_set_account_status`.
كلها تتحقق من `auth.uid()` والحالة داخل معاملة واحدة.

## التخزين
| Bucket | النوع |
|---|---|
| `avatars`, `portfolio` | قراءة عامة، كتابة في مجلد المستخدم |
| `request-photos`, `chat-attachments` | خاص، روابط موقعة |
| `verification-docs` | خاص جدًا: صاحبه والإدارة |

## Realtime
`messages`, `notifications`, `offers` مع تطبيق RLS.

## الخصوصية
البيانات تشمل هوية وهاتفًا وعنوانًا. يلزم مراجعة قانونية وفق قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 قبل الإطلاق.
