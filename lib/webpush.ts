import { createECDH, createPrivateKey, sign } from 'node:crypto'

// Web Push دون محتوى: نرسل «نبضة» موقعة بمفتاح VAPID، وعامل الخدمة يجلب النص بجلسة المستخدم.
export type VapidKeys = { publicKey: string; privateKey: string }

const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/

/** يمنع استخدام الخادم للاتصال بعناوين يختارها المستخدم. */
export function isPushEndpoint(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.port && !url.username && HOSTS.test(url.hostname) && value.length <= 500
  } catch {
    return false
  }
}

export function generateKeys(): VapidKeys {
  const ecdh = createECDH('prime256v1')
  ecdh.generateKeys()
  const d = Buffer.concat([Buffer.alloc(32), ecdh.getPrivateKey()]).subarray(-32)
  return { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: d.toString('base64url') }
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

export function vapidHeader(endpoint: string, keys: VapidKeys, now = Date.now()) {
  const point = Buffer.from(keys.publicKey, 'base64url')
  const key = createPrivateKey({
    format: 'jwk',
    key: { kty: 'EC', crv: 'P-256', d: keys.privateKey, x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') },
  })
  const data = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://sanae3y.vercel.app' })}`
  const signature = sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')
  return `vapid t=${data}.${signature}, k=${keys.publicKey}`
}
