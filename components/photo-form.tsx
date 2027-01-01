'use client'

import { startTransition, useActionState, useEffect, useState, type FormEvent } from 'react'
import { photoAction } from '@/app/actions/artisan'
import type { State } from '@/app/actions/auth'
import { documentAction } from '@/app/actions/reviews'
import { chatPhotoAction } from '@/app/actions/chat'
import { evidenceAction, requestPhotoAction } from '@/app/actions/requests'
import { MAX_IMAGE_BYTES } from '@/lib/profile'
import { Button } from './ui/button'
import { Alert } from './ui/display'
import { Input } from './ui/field'

// يصغر الصورة ويعيد ترميزها JPEG على الهاتف قبل الرفع، فتُحذف بيانات الموقع منها.
export async function compress(file: File, max: number) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.82, 0.65, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= MAX_IMAGE_BYTES) return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
  }
  throw new Error('too large')
}

type Props = { kind: 'avatar' | 'work' | 'request' | 'evidence' | 'chat' | 'identity'; label: string; submit: string; request?: string; doc?: string; onDone?: () => void }

export function PhotoForm({ kind, label, submit, request, doc, onDone }: Props) {
  const action: (state: State, data: FormData) => Promise<State> = kind === 'request' ? requestPhotoAction : kind === 'chat' ? chatPhotoAction : kind === 'identity' ? documentAction : kind === 'evidence' ? evidenceAction : photoAction
  const [state, formAction, pending] = useActionState(action, {})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (state.ok) onDone?.()
    // عند وصول رد جديد فقط
  }, [state])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('photo')
    setProblem('')
    if (!(file instanceof File) || !file.size) return setProblem('اختر صورة.')
    setBusy(true)
    try {
      data.set('photo', await compress(file, kind === 'avatar' ? 512 : 1280))
      startTransition(() => formAction(data))
      form.reset()
    } catch {
      setProblem('تعذّر قراءة الصورة. جرّب صورة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const error = problem || state.error
  return (
    <form onSubmit={send} className="max-w-md space-y-3">
      <input type="hidden" name="kind" value={kind} />
      {request && <input type="hidden" name="request" value={request} />}
      {doc && <input type="hidden" name="doc" value={doc} />}
      <Input label={label} name="photo" type="file" accept="image/*" />
      {kind === 'work' && <Input label="وصف العمل (اختياري)" name="caption" maxLength={200} />}
      {error && <Alert tone="danger">{error}</Alert>}
      {state.ok && !error && <Alert tone="success">{state.ok}</Alert>}
      <Button type="submit" busy={busy || pending} className="w-full">{busy || pending ? 'جارٍ الرفع…' : submit}</Button>
    </form>
  )
}
