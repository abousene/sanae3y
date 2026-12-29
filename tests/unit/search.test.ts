import assert from 'node:assert/strict'
import { test } from 'node:test'
import { governorates } from '../../lib/governorates.ts'
import { professions } from '../../lib/professions.ts'
import { parseSearch } from '../../lib/search.ts'

const unique = (list: string[]) => new Set(list).size === list.length

test('المهن: 24 بمعرفات وأسماء فريدة', () => {
  assert.equal(professions.length, 24)
  assert.ok(unique(professions.map((p) => p.slug)))
  assert.ok(unique(professions.map((p) => p.name)))
  assert.ok(professions.every((p) => /^[a-z-]+$/.test(p.slug) && p.icon && p.description))
})

test('المحافظات: 27 فريدة', () => {
  assert.equal(governorates.length, 27)
  assert.ok(unique(governorates.map((g) => g.slug)))
  assert.ok(unique(governorates.map((g) => g.name)))
})

test('البحث يقبل المعروف ويهمل غيره', () => {
  assert.equal(parseSearch({ profession: 'plumber' }).profession?.name, 'سباك')
  assert.equal(parseSearch({ governorate: ['giza', 'cairo'] }).governorate?.name, 'الجيزة')
  assert.equal(parseSearch({ profession: '<script>' }).profession, undefined)
  assert.equal(parseSearch({}).governorate, undefined)
})
