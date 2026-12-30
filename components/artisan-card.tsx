import Link from 'next/link'
import type { ReactNode } from 'react'
import { mediaUrl } from '@/lib/media'
import { Badge } from './ui/display'

type Props = { id: string; name: string; place: string; avatar: string | null; icon: string; available: boolean; children?: ReactNode }

export function ArtisanCard({ id, name, place, avatar, icon, available, children }: Props) {
  return (
    <Link href={`/artisans/${id}`} className="flex h-full items-center gap-3 rounded-2xl border border-brand-100 bg-white p-4 hover:shadow-md">
      {avatar
        ? <img src={mediaUrl(avatar)} alt="" loading="lazy" className="size-16 shrink-0 rounded-full object-cover" />
        : <span aria-hidden="true" className="text-4xl">{icon}</span>}
      <span>
        <span className="block text-lg font-semibold">{name}</span>
        <span className="block text-muted">{place}</span>
        {children}
        {available && <Badge tone="success">متاح الآن</Badge>}
      </span>
    </Link>
  )
}
