'use client'

import { startTransition, useActionState, useState } from 'react'
import { locationAction } from '@/app/actions/artisan'
import { Button } from './ui/button'
import { Alert } from './ui/display'
import { Input } from './ui/field'

export function LocationForm({ saved, radius }: { saved: boolean; radius: number }) {
  const [state, formAction, pending] = useActionState(locationAction, {})
  const [km, setKm] = useState(String(radius))
  const [problem, setProblem] = useState('')

  const send = (entries: Record<string, string>) => {
    const data = new FormData()
    for (const [k, v] of Object.entries(entries)) data.set(k, v)
    startTransition(() => formAction(data))
  }
  const locate = () => {
    setProblem('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => send({ lat: String(coords.latitude), lng: String(coords.longitude), radius: km }),
      () => setProblem('تعذّر تحديد الموقع. تأكد من تشغيل الموقع والسماح للمتصفح.'),
      { timeout: 10000, enableHighAccuracy: true },
    )
  }

  return (
    <div className="max-w-md space-y-3">
      <p>{saved ? 'موقعك محفوظ.' : 'لم تحفظ موقعك بعد.'}</p>
      <Input label="أقصى مسافة تخدمها (كم)" type="number" min="1" max="200" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} />
      {(problem || state.error) && <Alert tone="danger">{problem || state.error}</Alert>}
      {state.ok && !problem && <Alert tone="success">{state.ok}</Alert>}
      <Button onClick={locate} disabled={pending} className="w-full">حفظ موقعي الحالي</Button>
      {saved && <Button variant="outline" disabled={pending} onClick={() => send({ remove: '1' })} className="w-full">حذف موقعي</Button>}
    </div>
  )
}
