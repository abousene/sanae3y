import Link from 'next/link'
import type { ReactNode } from 'react'
import { Avatar } from './avatar'
import { Badge } from './ui/display'
import { Icon } from './ui/icons'

type Props = { id: string; name: string; place: string; avatar: string | null; icon: string; available: boolean; children?: ReactNode }

export function ArtisanCard({ id, name, place, avatar, icon, available, children }: Props) {
  return (
    <Link href={`/artisans/${id}`} className="flex h-full flex-col rounded-3xl border border-brand-100 bg-white p-4 shadow-sm hover:shadow-md">
      <span className="flex items-start gap-3">
        <span className="relative">
          <Avatar path={avatar} name={name} className="size-20 text-3xl" />
          <span aria-hidden="true" className="absolute -bottom-1 -start-1 rounded-full bg-white px-1 text-lg shadow">{icon}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-extrabold">{name}</span>
          <span className="block text-sm text-muted">{place}</span>
          <span className="block">{children}</span>
          {available && <Badge tone="success">متاح الآن</Badge>}
        </span>
      </span>
      <span className="mt-auto flex items-center justify-end gap-1 pt-3 text-sm font-bold text-brand-700">
        عرض الملف <Icon name="chevron" className="size-4" />
      </span>
    </Link>
  )
}
