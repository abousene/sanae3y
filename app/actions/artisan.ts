'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { webClient } from '@/lib/supabase/server'
import * as artisan from '@/services/artisan'
import type { State } from './auth'

async function session() {
  const client = await webClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  return { client, uid: user.id }
}

function done(result: { error?: string }, ok: string): State {
  if (result.error) return { error: result.error }
  revalidatePath('/account/artisan')
  return { ok }
}

export async function detailsAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  const input = { ...Object.fromEntries(data), work_days: data.getAll('work_days'), subcategories: data.getAll('subcategories') }
  return done(await artisan.saveDetails(client, uid, input), 'تم حفظ الملف.')
}

export async function serviceAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await artisan.saveService(client, uid, Object.fromEntries(data)), 'تم حفظ الخدمة.')
}

export async function photoAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  const kind = data.get('kind') === 'avatar' ? 'avatar' : 'work'
  return done(await artisan.addPhoto(client, uid, kind, data.get('photo'), String(data.get('caption') ?? '').trim()), 'تم رفع الصورة.')
}

export async function captionAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await artisan.updatePhoto(client, uid, Object.fromEntries(data)), 'تم الحفظ.')
}

export async function deleteServiceAction(data: FormData) {
  const { client, uid } = await session()
  await artisan.deleteService(client, uid, String(data.get('id')))
  revalidatePath('/account/artisan')
}

export async function deletePhotoAction(data: FormData) {
  const { client, uid } = await session()
  await artisan.deletePhoto(client, uid, String(data.get('id')))
  revalidatePath('/account/artisan')
}

export async function coverageAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await artisan.saveCoverage(client, uid, { areas: data.getAll('areas'), governorates: data.getAll('governorates') }), 'تم حفظ المناطق.')
}

export async function locationAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await artisan.saveLocation(client, uid, Object.fromEntries(data)), data.has('remove') ? 'تم حذف الموقع.' : 'تم حفظ الموقع.')
}
