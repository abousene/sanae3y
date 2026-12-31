import type { SupabaseClient } from '@supabase/supabase-js'
import { isUuid } from '../lib/profile'
import { fail } from './requests'

export type Admin = { role_code: string; role_name: string; permissions: string[] }
type Result = { error?: string }

export async function myAdmin(client: SupabaseClient) {
  const { data } = await client.rpc('my_admin')
  return ((data as Admin[] | null)?.[0] ?? null) as Admin | null
}

/** كل قراءة إدارية دالة في قاعدة البيانات تتحقق من الصلاحية بنفسها. */
export async function query<T>(client: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await client.rpc(fn, args)
  if (error) throw new Error('تعذّر تحميل البيانات')
  return data as T
}

export async function command(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Result> {
  if (Object.entries(args).some(([k, v]) => k === 'p_id' && !isUuid(v as string))) return { error: 'غير متاح.' }
  const { error } = await client.rpc(fn, args)
  return error ? fail(error.message) : {}
}

export async function signedUrls(client: SupabaseClient, bucket: string, paths: string[]) {
  if (!paths.length) return []
  const { data } = await client.storage.from(bucket).createSignedUrls(paths, 300)
  return paths.map((path) => data?.find((d) => d.path === path)?.signedUrl ?? '')
}

/** يسجل القرار، ثم يحذف صور الهوية بعد القبول أو الرفض. */
export async function decideVerification(client: SupabaseClient, id: string, decision: string, note: string): Promise<Result> {
  const result = await command(client, 'review_verification', { p_id: id, p_decision: decision, p_note: note || null })
  if (result.error || decision === 'needs_info') return result
  const documents = await client.from('verification_documents').select('path').eq('request_id', id)
  const paths = documents.data?.map((d) => d.path as string) ?? []
  if (!paths.length) return {}
  const removed = await client.storage.from('identity-docs').remove(paths)
  if (removed.error) return { error: 'حُفظ القرار، وتعذّر حذف صور الهوية.' }
  return command(client, 'admin_purge_documents', { p_id: id })
}
