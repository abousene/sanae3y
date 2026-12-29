# دليل النشر (يُنفَّذ في المرحلة 12 أو عند طلبك)

كل الخطوات من متصفح الهاتف.

1. **Vercel:** سجّل بحساب GitHub، ثم Add New ← Project، واختر `sanae3y`، ثم Deploy. الاستخدام التجاري يتطلب خطة Pro.
2. **المتغيرات:** Settings ← Environment Variables. أضف القيم الموجودة أسماؤها في `.env.example`. لا تضع المفاتيح السرية في المحادثة أو GitHub.
3. **Supabase:** Authentication ← URL Configuration: ضع رابط الموقع. واضبط SMTP خاصًا.
4. **الدومين:** Vercel ← Settings ← Domains، ثم أضف السجلات في Cloudflare DNS. SSL تلقائي.
5. **المراقبة والنسخ:** سجلات Vercel وSupabase، ونسخ يومية مع خطة Pro، وتجربة استعادة قبل الإطلاق.
6. **بعد النشر:** اختبر الرئيسية والبحث والتثبيت على الهاتف و`/sitemap.xml`.

لا بيانات اختبار في الإنتاج.
