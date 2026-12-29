import type { ReactNode } from 'react'
import { RequireAuth } from './features/auth/RequireAuth'
import { Account } from './pages/Account'
import * as A from './pages/auth'
import { Home } from './pages/Home'
import * as P from './pages/public'

export const routes: { path: string; title: string; element: ReactNode }[] = [
  { path: '/', title: 'الرئيسية', element: <Home /> },
  { path: '/services', title: 'الخدمات', element: <P.Services /> },
  { path: '/how-it-works', title: 'كيف تعمل', element: <P.HowItWorks /> },
  { path: '/for-pros', title: 'للصنايعية', element: <P.ForPros /> },
  { path: '/about', title: 'من نحن', element: <P.About /> },
  { path: '/faq', title: 'الأسئلة الشائعة', element: <P.Faq /> },
  { path: '/contact', title: 'تواصل معنا', element: <P.Contact /> },
  { path: '/terms', title: 'الشروط والأحكام', element: <P.Terms /> },
  { path: '/privacy', title: 'الخصوصية', element: <P.Privacy /> },
  { path: '/login', title: 'تسجيل الدخول', element: <A.Login /> },
  { path: '/register', title: 'حساب جديد', element: <A.Register /> },
  { path: '/forgot-password', title: 'استعادة كلمة المرور', element: <A.ForgotPassword /> },
  { path: '/reset-password', title: 'كلمة مرور جديدة', element: <A.ResetPassword /> },
  { path: '/account', title: 'حسابي', element: <RequireAuth><Account /></RequireAuth> },
  { path: '*', title: 'غير موجودة', element: <P.NotFound /> },
]
