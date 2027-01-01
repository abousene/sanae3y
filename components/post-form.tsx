'use client'

import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { createPostAction } from '@/app/actions/posts'
import type { State } from '@/app/actions/auth'
import { compress } from './photo-form'
import { Button } from './ui/button'
import { Alert } from './ui/display'
import { Input, Select, Textarea } from './ui/field'

type Option = { slug: string; name: string }
type Props = { offer?: boolean; professions?: Option[]; governorates?: Option[] }

export function PostForm({ offer = false, professions = [], governorates = [] }: Props) {
  const [state, formAction, pending] = useActionState<State, FormData>(createPostAction, {})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const file = data.get('photo')
    setProblem('')
    setBusy(true)
    try {
      if (file instanceof File && file.size) data.set('photo', await compress(file, 1280))
      startTransition(() => formAction(data))
    } catch {
      setProblem('تعذّر قراءة الصورة. جرّب صورة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const error = problem || state.error
  return (
    <form onSubmit={send} className="max-w-md space-y-4">
      {offer ? (
        <input type="hidden" name="kind" value="offer" />
      ) : (
        <fieldset>
          <legend className="mb-1 font-semibold">نوع المنشور</legend>
          <div className="grid grid-cols-2 gap-2">
            {[['question', 'سؤال'], ['post', 'منشور']].map(([value, label]) => (
              <label key={value} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-400 bg-white font-semibold has-checked:border-brand-700 has-checked:bg-brand-100">
                <input type="radio" name="kind" value={value} defaultChecked={value === 'question'} className="size-4 accent-brand-700" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Input label={offer ? 'عنوان الخدمة' : 'العنوان (اختياري)'} name="title" minLength={5} maxLength={100} required={offer} />
      <Textarea label={offer ? 'وصف الخدمة' : 'اكتب هنا'} name="body" minLength={offer ? 10 : 2} maxLength={2000} rows={5} required />
      {offer ? (
        <Input label="السعر يبدأ من، بالجنيه (اختياري)" name="price" type="number" min="1" inputMode="numeric" />
      ) : (
        <>
          <Select label="المهنة (اختياري)" name="profession">
            <option value="">بدون تحديد</option>
            {professions.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </Select>
          <Select label="المحافظة (اختياري)" name="governorate">
            <option value="">بدون تحديد</option>
            {governorates.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
          </Select>
        </>
      )}
      <Input label="صورة (اختياري)" name="photo" type="file" accept="image/*" />
      <p className="text-sm text-muted">يظهر للجميع باسمك. لا تكتب رقم هاتف أو عنوانك.</p>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" busy={busy || pending} className="w-full">{busy || pending ? 'جارٍ النشر…' : 'نشر'}</Button>
    </form>
  )
}
