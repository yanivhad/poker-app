import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSeasonsParam, sortSeasonsDesc, pickCurrentSeason } from '../src/utils/seasons'

test('parseSeasonsParam: missing or empty means all seasons', () => {
  assert.equal(parseSeasonsParam(undefined), null)
  assert.equal(parseSeasonsParam(''), null)
  assert.equal(parseSeasonsParam(' , '), null)
})

test('parseSeasonsParam: comma list and repeated params', () => {
  assert.deepEqual(parseSeasonsParam('2025-2026,2026-2027'), ['2025-2026', '2026-2027'])
  assert.deepEqual(parseSeasonsParam(['2025-2026', '2026-2027,2025-2026']), ['2025-2026', '2026-2027'])
})

test('sortSeasonsDesc: newest first, no blanks or duplicates', () => {
  assert.deepEqual(sortSeasonsDesc(['2025-2026', null, '2026-2027', '2025-2026']), ['2026-2027', '2025-2026'])
})

test('pickCurrentSeason: prefers gang current season, else newest event season', () => {
  assert.equal(pickCurrentSeason(['2025-2026', '2026-2027', null], ['2024-2025']), '2026-2027')
  assert.equal(pickCurrentSeason([null], ['2024-2025', '2025-2026']), '2025-2026')
  assert.equal(pickCurrentSeason([], []), null)
})
