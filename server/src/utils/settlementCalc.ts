export const ROUND_STEP = 25

/**
 * Rounds every player's net result to a multiple of ROUND_STEP (25 NIS) so that:
 *  1. the rounded results add up to exactly 0 (what losers pay == what winners get), and
 *  2. the order is kept: a player who did worse never ends up with a better rounded
 *     result than a player who did better (a bigger loser always pays the same or more).
 *
 * Rounding each player on its own (Math.round per player) breaks (1): the totals stop
 * matching, and the settlement then cuts someone's payment arbitrarily, which is how a
 * smaller loser could end up paying more than a bigger one.
 *
 * Method (largest remainder): floor everyone to the step below, then hand out the
 * missing steps one by one to the players closest to the next step. Ties go to the
 * player with the higher raw net, so the order is always preserved.
 */
export function roundNetsFair(rawNets: number[], step = ROUND_STEP): number[] {
  const n = rawNets.length
  if (n === 0) return []

  // Work in whole "steps" with a little tolerance for float noise (e.g. 2.9999999).
  const units  = rawNets.map(v => v / step)
  const floors = units.map(u => Math.floor(u + 1e-9))
  const rems   = units.map((u, i) => Math.max(0, u - floors[i]))

  // Steps needed to bring the total to 0. Normally 0 <= k < n; if the chip count
  // did not match the buy-ins it can be bigger or negative, and is spread evenly.
  const k = -floors.reduce((a, b) => a + b, 0)
  const q = Math.floor(k / n)
  const m = k - q * n // 0 <= m < n

  const order = rawNets
    .map((_, i) => i)
    .sort((a, b) => (rems[b] - rems[a]) || (rawNets[b] - rawNets[a]) || (a - b))

  const result = floors.map(f => f + q)
  for (let t = 0; t < m; t++) result[order[t]] += 1

  return result.map(u => (u * step) || 0) // "|| 0" turns -0 into 0
}

/** Net NIS before rounding: every 10 chips are 1 NIS, a buy-in is 500 chips. */
export const rawNetNIS = (finalChips: number, buyIns: number) => (finalChips - buyIns * 500) / 10

// Minimizes the number of transactions to settle all debts.
// Input nets are first rounded fairly to 25 NIS (see roundNetsFair), so every
// player pays or receives exactly their rounded net and no transfer is rounded again.
export function calculateSettlements(balances: { id: string; name: string; netNIS: number }[]) {
  const rounded = roundNetsFair(balances.map(b => b.netNIS))
  const players = balances.map((b, i) => ({ ...b, rounded: rounded[i] }))

  // Sort by size, then by the raw net, so equal rounded amounts keep a stable, fair order.
  const creditors = players.filter(p => p.rounded > 0)
    .sort((a, b) => (b.rounded - a.rounded) || (b.netNIS - a.netNIS))
  const debtors   = players.filter(p => p.rounded < 0)
    .sort((a, b) => (a.rounded - b.rounded) || (a.netNIS - b.netNIS))

  const transactions: { from: string; fromName: string; to: string; toName: string; amount: number }[] = []

  const cred = creditors.map(c => ({ ...c, remaining: c.rounded }))
  const debt = debtors.map(d => ({ ...d, remaining: -d.rounded }))

  let i = 0, j = 0
  while (i < debt.length && j < cred.length) {
    const amount = Math.min(debt[i].remaining, cred[j].remaining)
    transactions.push({
      from:     debt[i].id,
      fromName: debt[i].name,
      to:       cred[j].id,
      toName:   cred[j].name,
      amount,
    })
    debt[i].remaining -= amount
    cred[j].remaining -= amount
    if (debt[i].remaining === 0) i++
    if (cred[j].remaining === 0) j++
  }

  return transactions
}
