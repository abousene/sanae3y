# صنايعي (Sanae3y)

منصة مصرية تربط العملاء بالصنايعية الأفراد. **الحالة: المرحلة 2** (حسابات وقاعدة بيانات). الإعدادات العامة في `.env.development` و`.env.production`.

## التشغيل
يحتاج Node 22.12 أو أحدث.

```bash
npm install
npm run dev
npm run build
```

## النشر على Cloudflare
```bash
npm run build
npx wrangler deploy
```

## الوثائق
- [المعمارية](docs/ARCHITECTURE.md)
- [قاعدة البيانات](docs/DATABASE.md)
- [خطة المراحل](docs/ROADMAP.md)
- [تقرير المرحلة 1](docs/PHASE-1-REPORT.md)
- [تقرير المرحلة 2](docs/PHASE-2-REPORT.md)
