import type { ReactNode } from 'react'
import { Home } from './pages/Home'
import * as P from './pages/public'

export const routes: Record<string, { title: string; element: ReactNode }> = {
  '/': { title: 'الرئيسية', element: <Home /> },
  '/services': { title: 'الخدمات', element: <P.Services /> },
  '/how-it-works': { title: 'كيف تعمل', element: <P.HowItWorks /> },
  '/for-pros': { title: 'للصنايعية', element: <P.ForPros /> },
  '/about': { title: 'من نحن', element: <P.About /> },
  '/faq': { title: 'الأسئلة الشائعة', element: <P.Faq /> },
  '/contact': { title: 'تواصل معنا', element: <P.Contact /> },
  '/terms': { title: 'الشروط والأحكام', element: <P.Terms /> },
  '/privacy': { title: 'الخصوصية', element: <P.Privacy /> },
  '/login': { title: 'تسجيل الدخول', element: <P.AuthSoon title="تسجيل الدخول" /> },
  '/register': { title: 'حساب جديد', element: <P.AuthSoon title="حساب جديد" /> },
}

export const notFound = { title: 'غير موجودة', element: <P.NotFound /> }
