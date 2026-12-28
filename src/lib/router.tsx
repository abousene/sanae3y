import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

// موجّه صغير للمسارات الثابتة. عند الحاجة لمعاملات وحراسة (المرحلة 2)
// يُستبدل بـ react-router دون تغيير الصفحات: الواجهة هنا Link و usePath فقط.
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

const getPath = () => window.location.pathname.replace(/\/+$/, '') || '/'

export const usePath = () => useSyncExternalStore(subscribe, getPath)

export function navigate(to: string) {
  if (to !== getPath()) {
    window.history.pushState(null, '', to)
    listeners.forEach((l) => l())
  }
  window.scrollTo(0, 0)
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }

export function Link({ to, onClick, ...props }: LinkProps) {
  const path = usePath()
  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
  return <a {...props} href={to} aria-current={path === to ? 'page' : undefined} onClick={handleClick} />
}
