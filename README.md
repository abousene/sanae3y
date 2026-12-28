# صنايعي (Sanae3y)

منصة مصرية تربط العملاء بالصنايعية الأفراد. **الحالة: المرحلة 1** (صفحات عامة، بلا قاعدة بيانات بعد).

## التشغيل
يحتاج Node 22.12 أو أحدث.

```bash
npm install
npm run dev
npm run build
```

بعد أول `npm install` احفظ `package-lock.json` في Git.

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
