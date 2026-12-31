import type { Metadata, Viewport } from 'next'
import { Cairo } from 'next/font/google'
import type { ReactNode } from 'react'
import { BottomNav } from '@/components/layout/bottom-nav'
import { Footer } from '@/components/layout/footer'
import { Header } from '@/components/layout/header'
import { NavProgress } from '@/components/nav-progress'
import { Pwa } from '@/components/pwa'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import './globals.css'

const cairo = Cairo({ subsets: ['arabic', 'latin'], variable: '--font-cairo' })
const description = 'منصة مصرية تربط العملاء بالصنايعية ومقدمي الخدمات المهنية الأفراد.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | صنايعية أفراد في مصر`, template: `%s | ${SITE_NAME}` },
  description,
  openGraph: { type: 'website', locale: 'ar_EG', siteName: SITE_NAME, title: SITE_NAME, description, images: '/icons/icon-512.png' },
  icons: { icon: '/favicon.svg', apple: '/icons/icon-192.png' },
}

export const viewport: Viewport = { themeColor: '#0f4c5c', viewportFit: 'cover' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] font-sans md:pb-0">
        <a href="#main" className="sr-only focus:not-sr-only focus:p-3">تخطَّ إلى المحتوى</a>
        <NavProgress />
        <Header />
        <Pwa />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        <BottomNav />
      </body>
    </html>
  )
}
