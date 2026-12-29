import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from './AuthProvider'

// للتجربة فقط: الحماية الحقيقية في RLS.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <p role="status" className="p-10 text-center">جارٍ التحميل…</p>
  return session ? children : <Navigate to="/login" replace />
}
