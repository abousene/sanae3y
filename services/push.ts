import type { SupabaseClient } from '@supabase/supabase-js'
import { generateKeys, isPushEndpoint, vapidHeader, type VapidKeys } from '../lib/webpush'

// PUSH_SECRET متغير في الخادم فقط. غيابه يعطل إشعارات الموبايل دون التأثير على الباقي.
const secret = () => process.env.PUSH_SECRET?.trim() || null

export async function pushKeys(client: SupabaseClient): Promise<VapidKeys | null> {
  const p_secret = secret()
  if (!p_secret) return null
  const read = async (args: Record<string, string>) => {
    const { data, error } = await client.rpc('push_keys', { p_secret, ...args })
    if (error) throw new Error(`push_keys: ${error.message}`)
    return (data as { public_key: string | null; private_key: string | null }[])[0]
  }
  try {
    let row = await read({})
    if (!row.public_key) {
      const keys = generateKeys()
      row = await read({ p_public: keys.publicKey, p_private: keys.privateKey })
    }
    return { publicKey: row.public_key!, privateKey: row.private_key! }
  } catch (e) {
    console.error(e)
    return null
  }
}

/** يرسل نبضة لأجهزة أصحاب الإشعارات الجديدة. */
export async function flushPush(client: SupabaseClient) {
  const keys = await pushKeys(client)
  if (!keys) return
  const { data, error } = await client.rpc('push_claim', { p_secret: secret() })
  if (error) throw new Error(`push_claim: ${error.message}`)
  await Promise.allSettled((data as { endpoint: string }[]).filter((d) => isPushEndpoint(d.endpoint)).map(async ({ endpoint }) => {
    const res = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { Authorization: vapidHeader(endpoint, keys), TTL: '86400', Urgency: 'high', 'Content-Length': '0' },
    })
    // الاشتراك انتهى: نحذفه
    if (res.status === 404 || res.status === 410) await client.rpc('push_drop', { p_secret: secret(), p_endpoint: endpoint })
  }))
}
