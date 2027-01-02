import assert from 'node:assert/strict'
import { createPublicKey, verify } from 'node:crypto'
import { test } from 'node:test'
import { generateKeys, isPushEndpoint, vapidHeader } from '../../lib/webpush.ts'

test('توقيع VAPID صحيح', () => {
  for (let i = 0; i < 20; i++) {
    const keys = generateKeys()
    const header = vapidHeader('https://fcm.googleapis.com/fcm/send/abc', keys, 1_000_000)
    const [, jwt, k] = header.match(/^vapid t=(.+), k=(.+)$/)!
    assert.equal(k, keys.publicKey)
    const [head, claims, signature] = jwt.split('.')
    const point = Buffer.from(keys.publicKey, 'base64url')
    const key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } })
    assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')))
    assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url').toString()), { aud: 'https://fcm.googleapis.com', exp: 44200, sub: 'https://sanae3y.vercel.app' })
  }
})

test('عناوين الإشعارات المسموحة فقط', () => {
  assert.ok(isPushEndpoint('https://fcm.googleapis.com/fcm/send/x'))
  assert.ok(isPushEndpoint('https://web.push.apple.com/x'))
  for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://localhost/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'x'])
    assert.ok(!isPushEndpoint(bad), bad)
})
