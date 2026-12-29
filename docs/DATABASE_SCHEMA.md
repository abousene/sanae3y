# تصميم قاعدة البيانات (الهدف)

> تصميم للمراجعة. المطبّق حاليًا في Supabase هو `supabase/migrations/0001..0003` فقط.

**اصطلاحات:** PK = `id uuid` ما لم يُذكر، ولكل جدول `created_at` و`updated_at`. SD = حذف منطقي `deleted_at`.
كل FK مفهرس. كل جدول عليه RLS.

## الهوية والأدوار
| الجدول | FK | فريد / فهارس | ملاحظات |
|---|---|---|---|
| profiles | id→auth.users | — | الاسم، الحالة، SD |
| user_roles | user_id→profiles | (user_id, role) | customer أو artisan |
| customer_profiles | PK=user_id | — | المحافظة والمنطقة |
| artisan_profiles | PK=user_id, district_id | slug؛ فهارس: التقييم، التوفر، GIST للموقع | النبذة، الخبرة، الإتاحة، SD |
| profile_private | PK=user_id | phone | الهاتف، لا يقرؤه إلا صاحبه |
| contact_settings | PK=user_id | — | إظهار الاتصال وواتساب |
| user_devices | user_id | token | Push |
| user_consents | user_id | (user_id, doc, version) | قبول السياسات |
| account_deletion_requests | user_id | طلب مفتوح واحد | |

## المهن والجغرافيا
| الجدول | FK | فريد / فهارس |
|---|---|---|
| professions (int) | — | slug؛ (is_active, sort) ؛ SD |
| profession_subcategories (int) | profession_id | (profession_id, slug)؛ SD |
| artisan_professions | artisan_id, profession_id, subcategory_id | فريد الثلاثة؛ رئيسية واحدة (فهرس جزئي) |
| governorates (int) | — | name_ar |
| cities (int) | governorate_id | (governorate_id, name_ar, kind: مدينة/مركز) |
| districts (int) | city_id | (city_id, name_ar)؛ GIST للمركز |
| artisan_service_areas | artisan_id, district_id/city_id | فريد؛ نطاق بالكيلومتر |

## الملف والأعمال
| الجدول | FK | ملاحظات |
|---|---|---|
| artisan_services | artisan_id, subcategory_id | نوع السعر، المبلغ، الوحدة، SD |
| working_hours | artisan_id | (artisan_id, weekday, from) |
| holidays | artisan_id | (artisan_id, date) |
| portfolio_items | artisan_id, service_id | نوع، مسار، مصغرة، ترتيب، SD |

## الطلبات والاتفاق
| الجدول | FK | فريد / فهارس |
|---|---|---|
| service_requests | customer_id, profession_id, subcategory_id, district_id | رقم متسلسل فريد؛ (status, profession_id, district_id)؛ SD |
| request_private | PK=request_id | العنوان والإحداثيات |
| service_request_media | request_id | |
| quotations | request_id, artisan_id | (request_id, artisan_id)؛ مقبول واحد: فهرس جزئي فريد |
| quotation_revisions | quotation_id | سجل التعديلات |
| bookings | request_id, quotation_id | فريد لكل منهما |
| booking_status_history | booking_id, actor_id | سجل لا يُعدَّل |
| cancellations | request_id, actor_id | السبب والحالة السابقة |

**انتقالات الطلب:** draft→published→selected→agreed→scheduled→in_progress→completed→closed.
الإلغاء من أي حالة قبل completed. النزاع من agreed حتى completed. disputed→closed.

## المحادثات والإشعارات
| الجدول | FK | فريد / فهارس |
|---|---|---|
| conversations | request_id (اختياري) | |
| conversation_participants | conversation_id, user_id | (conversation_id, user_id) |
| messages | conversation_id, sender_id | (conversation_id, created_at)؛ SD |
| message_attachments | message_id | |
| notifications | user_id | (user_id, read_at, created_at) |
| notification_preferences | user_id | (user_id, type, channel) |

## الثقة
| الجدول | FK | فريد |
|---|---|---|
| reviews | booking_id, customer_id, artisan_id | booking_id؛ 4 معايير + نجوم 1..5 |
| review_replies | review_id | review_id |
| review_reports | review_id, reporter_id | (review_id, reporter_id) |
| favorites | customer_id, artisan_id | (customer_id, artisan_id) |
| verification_requests | artisan_id | طلب مفتوح واحد؛ الحالة والسبب |
| verification_documents | request_id | bucket خاص |
| complaints | reporter_id, target_id | |
| disputes | booking_id, opened_by | نزاع مفتوح واحد لكل حجز |
| dispute_evidence | dispute_id, uploader_id | |
| support_tickets | user_id, assignee_id | |

## المال والترويج
| الجدول | FK | فريد |
|---|---|---|
| subscription_plans | — | code؛ SD |
| subscription_features | plan_id | (plan_id, key) |
| subscriptions | artisan_id, plan_id | فعّال واحد لكل صنايعي |
| payments | user_id, subscription_id/campaign_id | reference، idempotency_key |
| payment_events | payment_id | provider_event_id |
| promotion_campaigns | artisan_id | الفترة والحالة |
| promotion_impressions / clicks | campaign_id | (campaign_id, created_at) |

## الإدارة
| الجدول | FK | فريد |
|---|---|---|
| admin_users | user_id, role_id | user_id |
| admin_roles | — | code |
| admin_permissions | role_id | (role_id, permission) |
| admin_activity_logs | admin_id | إضافة فقط |
| platform_settings | — | key |
| content_pages / faqs / banners | — | slug |
| rate_limits / idempotency_keys | — | key |
