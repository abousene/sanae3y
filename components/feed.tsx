import Link from 'next/link'
import type { FeedItem, Viewer } from '@/services/posts'
import { POSTS_PER_PAGE } from '@/services/posts'
import { PostCard } from './post-card'

const pill = 'flex min-h-11 items-center rounded-full border border-brand-100 bg-white px-4 text-sm font-bold aria-[current=page]:border-brand-700 aria-[current=page]:bg-brand-700 aria-[current=page]:text-white'

export function FeedTabs({ path, kind, tabs }: { path: string; kind: string; tabs: [string, string][] }) {
  return (
    <nav aria-label="تصفية" className="flex gap-2">
      {tabs.map(([value, label]) => (
        <Link key={value} href={value ? `${path}?kind=${value}` : path} aria-current={kind === value ? 'page' : undefined} className={pill}>{label}</Link>
      ))}
    </nav>
  )
}

export function FeedList({ items, viewer, path, kind, page }: { items: FeedItem[]; viewer: Viewer; path: string; kind: string; page: number }) {
  const href = (n: number) => `${path}?${new URLSearchParams({ ...(kind && { kind }), page: String(n) })}`
  const more = items.length > 0 && page * POSTS_PER_PAGE < items[0].total
  return (
    <>
      <ul className="space-y-4">
        {items.map((p) => <li key={p.id}><PostCard item={p} viewer={viewer} /></li>)}
      </ul>
      <p className="flex justify-between gap-3">
        {page > 1 && <Link className={pill} href={href(page - 1)}>الأحدث</Link>}
        {more && <Link className={`${pill} ms-auto`} href={href(page + 1)}>المزيد</Link>}
      </p>
    </>
  )
}
