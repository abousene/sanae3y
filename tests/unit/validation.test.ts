import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
  const sql = readFileSync(new URL('../../supabase/migrations/20261229151150_roles_and_auth.sql', import.meta.url), 'utf8')
  for (const { slug } of [...professions, ...governorates]) assert.ok(sql.includes(`'${slug}'`), slug)
})

test('كل مهنة في قسم عرض واحد', async () => {
  const { professionGroups } = await import('../../lib/professions.ts')
  const slugs = professionGroups.flatMap((g) => g.items.map((p) => p.slug))
  assert.deepEqual([...slugs].sort(), professions.map((p) => p.slug).sort())
})
