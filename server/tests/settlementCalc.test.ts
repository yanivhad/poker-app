import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateSettlements, rawNetNIS, roundNetsFair } from '../src/utils/settlementCalc'

const paidBy = (tx: { from: string; amount: number }[], id: string) =>
  tx.filter(t => t.from === id).reduce((a, t) => a + t.amount, 0)
const receivedBy = (tx: { to: string; amount: number }[], id: string) =>
  tx.filter(t => t.to === id).reduce((a, t) => a + t.amount, 0)

// Seeded random so a failure can be reproduced
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }
}

function randomEvent(rand: () => number, chipsMatch = true) {
  const n     = 3 + Math.floor(rand() * 8)
  const buyIn = Array.from({ length: n }, () => 1 + Math.floor(rand() * 3))
  const total = buyIn.reduce((a, b) => a + b, 0) * 500
  const cuts  = Array.from({ length: n - 1 }, () => Math.floor(rand() * (total / 10 + 1)) * 10).sort((a, b) => a - b)
  const edges = [0, ...cuts, total]
  const chips = buyIn.map((_, i) => edges[i + 1] - edges[i])
  if (!chipsMatch) chips[0] += (Math.floor(rand() * 41) - 20) * 10 // miscounted chips
  return chips.map((c, i) => ({ id: 'p' + i, name: 'p' + i, netNIS: rawNetNIS(c, buyIn[i]) }))
}

test('event from the bug report: bigger loser no longer pays less', () => {
  // Old code: the player who lost 31 paid 0 while the one who lost 21 paid 25
  const raw = [285, -149, -40, -21, -31, 135, -92, -87]
  const balances = raw.map((netNIS, i) => ({ id: 'p' + i, name: 'p' + i, netNIS }))
  const tx = calculateSettlements(balances)
  assert.ok(paidBy(tx, 'p4') >= paidBy(tx, 'p3'))
})

test('rounded nets are multiples of 25 and add up to 0', () => {
  const rand = rng(1)
  for (let t = 0; t < 2000; t++) {
    const nets = randomEvent(rand, t % 2 === 0).map(b => b.netNIS)
    const r = roundNetsFair(nets)
    assert.equal(r.reduce((a, b) => a + b, 0), 0)
    for (const v of r) assert.equal(Math.abs(v % 25), 0)
  }
})

test('rounding never moves a player more than 25 from the exact result when chips match', () => {
  const rand = rng(2)
  for (let t = 0; t < 2000; t++) {
    const nets = randomEvent(rand).map(b => b.netNIS)
    roundNetsFair(nets).forEach((v, i) => assert.ok(Math.abs(v - nets[i]) < 25, `${nets[i]} -> ${v}`))
  }
})

test('whoever lost more always pays the same or more, and whoever won more gets the same or more', () => {
  const rand = rng(3)
  for (let t = 0; t < 5000; t++) {
    const balances = randomEvent(rand, t % 3 !== 0)
    const tx = calculateSettlements(balances)
    for (const a of balances) for (const b of balances) {
      if (a.netNIS < b.netNIS && b.netNIS < 0) {
        assert.ok(paidBy(tx, a.id) >= paidBy(tx, b.id),
          `lost ${-a.netNIS} paid ${paidBy(tx, a.id)}, lost ${-b.netNIS} paid ${paidBy(tx, b.id)}`)
      }
      if (a.netNIS > b.netNIS && b.netNIS > 0) {
        assert.ok(receivedBy(tx, a.id) >= receivedBy(tx, b.id))
      }
    }
  }
})

test('players with the same result pay the same', () => {
  const balances = [
    { id: 'w', name: 'w', netNIS: 90 },
    { id: 'a', name: 'a', netNIS: -30 },
    { id: 'b', name: 'b', netNIS: -30 },
    { id: 'c', name: 'c', netNIS: -30 },
  ]
  const tx = calculateSettlements(balances)
  assert.equal(paidBy(tx, 'a'), paidBy(tx, 'b'))
  assert.equal(paidBy(tx, 'b'), paidBy(tx, 'c'))
})

test('total paid equals total received, all transfers are positive multiples of 25', () => {
  const rand = rng(4)
  for (let t = 0; t < 2000; t++) {
    const tx = calculateSettlements(randomEvent(rand))
    for (const x of tx) { assert.ok(x.amount > 0); assert.equal(x.amount % 25, 0) }
  }
})
