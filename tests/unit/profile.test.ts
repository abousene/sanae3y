import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isCleanJpeg, priceText } from '../../lib/profile.ts'

const jpeg = (...segments: number[]) => new Uint8Array([0xff, 0xd8, ...segments, 0xff, 0xda, 0, 2])

test('يقبل JPEG بلا EXIF ويرفض غيره', () => {
  assert.equal(isCleanJpeg(jpeg(0xff, 0xe0, 0, 4, 1, 2)), true)
  assert.equal(isCleanJpeg(jpeg(0xff, 0xe1, 0, 4, 1, 2)), false)
  assert.equal(isCleanJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), false)
})

test('نص السعر', () => {
  assert.equal(priceText('from', 100), 'يبدأ من: 100 ج.م')
  assert.equal(priceText('inspection', 100), 'حسب المعاينة')
})
