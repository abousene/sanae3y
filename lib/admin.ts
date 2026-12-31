export const sections = [
  ['/admin', 'الرئيسية', null],
  ['/admin/users', 'المستخدمون', 'users.read'],
  ['/admin/verifications', 'التوثيق', 'verification.manage'],
  ['/admin/disputes', 'النزاعات', 'disputes.manage'],
  ['/admin/moderation', 'البلاغات', 'complaints.manage'],
  ['/admin/requests', 'الطلبات', 'users.read'],
  ['/admin/billing', 'الاشتراكات', 'subscriptions.manage'],
  ['/admin/analytics', 'التقارير', 'reports.read'],
  ['/admin/admins', 'المشرفون', 'admins.manage'],
  ['/admin/logs', 'سجل الإجراءات', 'logs.read'],
] as const

export const roles = { super_admin: 'مدير عام', admin: 'مدير', support: 'دعم', content_moderator: 'مشرف محتوى', finance_manager: 'مدير مالي' } as const
