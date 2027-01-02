'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { pushLater } from '@/lib/push-later'
import { webClient } from '@/lib/supabase/server'
import * as posts from '@/services/posts'
import type { State } from './auth'

async function session() {
  pushLater()
  const client = await webClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  return { client, uid: user.id }
}
const text = (data: FormData, key: string) => String(data.get(key) ?? '')

function done(result: { error?: string }, ok: string): State {
  if (result.error) return { error: result.error }
  revalidatePath('/', 'layout')
  return { ok }
}

export async function createPostAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  const result = await posts.createPost(client, uid, Object.fromEntries(data), data.get('photo'))
  if (!result.id) return { error: result.error }
  revalidatePath('/', 'layout')
  redirect(text(data, 'kind') === 'offer' ? '/services' : `/community/${result.id}`)
}

export async function deletePostAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const result = await posts.deletePost(client, text(data, 'id'))
  if (result.error) return { error: result.error }
  revalidatePath('/', 'layout')
  redirect(text(data, 'back') === 'services' ? '/services' : '/community')
}

export async function commentAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await posts.addComment(client, text(data, 'post'), text(data, 'body')), '')
}

export async function deleteCommentAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await posts.deleteComment(client, text(data, 'id')), '')
}

export async function reportContentAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const result = await posts.reportContent(client, text(data, 'kind'), text(data, 'id'), text(data, 'reason'))
  return result.error ? { error: result.error } : { ok: 'وصل بلاغك وسنراجعه.' }
}
