const messages: Record<string, string> = {
  invalid_credentials: 'البريد أو كلمة المرور غير صحيحة.',
  email_not_confirmed: 'أكّد بريدك الإلكتروني أولًا من الرسالة التي وصلتك.',
  user_already_exists: 'تعذّر إنشاء الحساب بهذا البريد.',
  weak_password: 'كلمة المرور ضعيفة. اختر كلمة أطول.',
  same_password: 'اختر كلمة مرور مختلفة عن الحالية.',
  over_email_send_rate_limit: 'تم إرسال رسائل كثيرة. حاول بعد قليل.',
  over_request_rate_limit: 'محاولات كثيرة. حاول بعد قليل.',
}

export const authError = (e: { code?: string }) => messages[e.code ?? ''] ?? 'حدث خطأ. حاول مرة أخرى.'
