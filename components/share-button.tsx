'use client'

import { Icon } from './ui/icons'

/** قائمة المشاركة في الموبايل، وإلا واتساب مباشرة. */
export function ShareButton({ path, text, label = 'مشاركة', className = '' }: { path: string; text: string; label?: string; className?: string }) {
  async function share() {
    const url = new URL(path, location.origin).href
    if (navigator.share) {
      // إلغاء المستخدم للمشاركة ليس خطأ
      await navigator.share({ text, url }).catch(() => {})
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener,noreferrer')
    }
  }
  return (
    <button type="button" onClick={share} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 font-semibold text-brand-700 hover:bg-brand-50 ${className}`}>
      <Icon name="share" className="size-5" />{label}
    </button>
  )
}
