import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { audioKind } from '../../lib/audio.ts'
import { qr } from '../../lib/qr.ts'

const url = 'https://sanae3y.vercel.app/artisans/69e537ed-e6e2-4987-8079-7dfc47cd6a04'
const digest = (m: boolean[][]) => createHash('sha256').update(m.map((r) => r.map(Number).join('')).join('\n')).digest('hex').slice(0, 16)

test('رمز QR لرابط الملف', () => {
  const m = qr(url)
  assert.equal(m.length, 37)
  // مصفوفة قُرئت بقارئ QR حقيقي أثناء التطوير
  assert.equal(digest(m), '7ea9731526610c82')
})

test('أطوال خارج السعة', () => {
  assert.equal(qr('x'.repeat(213)).length, 57)
  assert.throws(() => qr('x'.repeat(214)))
})

test('نوع التسجيل من بايتاته', () => {
  const bytes = (text: string) => new TextEncoder().encode(text)
  assert.equal(audioKind(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))?.ext, 'webm')
  assert.equal(audioKind(bytes('\0\0\0\u0018ftypmp42'))?.ext, 'm4a')
  assert.equal(audioKind(bytes('OggS'))?.ext, 'ogg')
  assert.equal(audioKind(bytes('<script>')), null)
})
