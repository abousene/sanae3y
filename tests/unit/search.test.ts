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

test('فلاتر البحث: حدود الأرقام وتقريب الموقع', () => {
  const f = parseSearch({ lat: '30.0444', lng: '31.2357', sort: 'near', min_years: '-1', page: 'x', max_price: '150', available: 'on' })
  assert.deepEqual([f.lat, f.lng, f.sort, f.minYears, f.page, f.maxPrice, f.available], [30.04, 31.24, 'near', undefined, 1, 150, true])
  assert.equal(parseSearch({ lat: '51.5', lng: '0' }).lat, undefined)
  assert.equal(parseSearch({ max_km: '5' }).maxKm, undefined)
  assert.equal(parseSearch({ sort: 'constructor' }).sort, '')
})
