import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { governorates } from '../../lib/governorates.ts'
import { professions } from '../../lib/professions.ts'
import { isEmail, normalizePhone, passwordError } from '../../lib/validation.ts'

test('توحيد رقم الموبايل', () => {
  for (const input of ['01012345678', '+201012345678', '201012345678', '00201012345678', '010 1234-5678', '٠١٠١٢٣٤٥٦٧٨'])
    assert.equal(normalizePhone(input), '01012345678', input)
  for (const input of ['', '0101234567', '01312345678', '+15551234567', 'abc']) assert.equal(normalizePhone(input), null, input)
})

test('البريد وكلمة المرور', () => {
  assert.ok(isEmail('a@b.co'))
  assert.ok(!isEmail('a@b'))
  assert.ok(passwordError('1234567'))
  assert.equal(passwordError('12345678'), null)
})

test('معرفات الواجهة موجودة في قاعدة البيانات', () => {
  const dir = new URL('../../supabase/migrations/', import.meta.url)
  const sql = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n')
  for (const { slug } of [...professions, ...governorates]) assert.ok(sql.includes(`'${slug}'`), slug)
})
