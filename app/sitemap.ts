import type { MetadataRoute } from 'next'
import { professions } from '@/lib/professions'
import { SITE_URL } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '', '/community', '/services', '/categories', '/search', '/how-it-works', '/about', '/contact', '/faq', '/terms', '/privacy',
    ...professions.map((p) => `/categories/${p.slug}`),
  ]
  return paths.map((p) => ({ url: `${SITE_URL}${p}` }))
}
