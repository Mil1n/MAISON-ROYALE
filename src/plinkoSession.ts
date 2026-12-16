import { PLINKO_COUNTS, playPlinko, type PlinkoBatch } from './plinko';
import { recordBalance, type Save } from './storage';

/** The save already includes every result. Only landed payouts can fund new bets. */
export function pendingPayout(batches: readonly PlinkoBatch[]) {
  let total = 0n;
  for (const batch of batches) for (const round of batch) total += round.payout;
  return total;
}

export function preparePlinkoDrop(save: Save, pending: readonly PlinkoBatch[], stake: bigint, count: number) {
  if (!PLINKO_COUNTS.some(option => count === option) || typeof stake !== 'bigint' || stake <= 0n) {
    throw new RangeError('Выберите количество шариков и целую ставку от 1 фишки.');
  }
  if (stake * BigInt(count) > save.balance - pendingPayout(pending)) {
    throw new RangeError('Недостаточно фишек на все шарики.');
  }

  // Commit one snapshot for the whole click, with one chart point and history row per ball.
  const batch = Array.from({ length: count }, () => playPlinko(stake));
  let next = save;
  for (const round of batch) {
    next = recordBalance(next, { ...next, balance: next.balance + round.net }, 'plinko', round.id);
  }
  const rounds = [...batch].reverse().concat(save.plinko.rounds).slice(0, 10000);
  return { batch, next: { ...next, plinko: { rounds } } };
}
