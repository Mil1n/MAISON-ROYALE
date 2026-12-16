import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLINKO_COUNTS, PLINKO_ROWS, plinkoTotals } from './plinko';
import { pendingPayout, preparePlinkoDrop } from './plinkoSession';
import { initial, parseSave, recover, stringifySave } from './storage';

afterEach(() => vi.restoreAllMocks());

function mockPaths(...directions: number[]) {
  return vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
    (array as Uint32Array)[0] = directions.shift() ?? 0;
    return array;
  });
}

describe('Plinko drops', () => {
  it('draws independent paths, keeps per-ball history and includes reserved bets in chart equity', () => {
    const save = { ...initial(), balance: 250n, bets: [{ id: 'red', amount: 10n }] };
    const random = mockPaths(0,0,0,0,0,0,0,0, 1,0,1,0,1,0,1,0);
    const { batch, next } = preparePlinkoDrop(save, [], 100n, 2);
    expect(random).toHaveBeenCalledTimes(2 * PLINKO_ROWS);
    expect(batch[0].id).not.toBe(batch[1].id);
    expect(batch.map(r => [r.stake, r.pocket, r.payout])).toEqual([[100n, 0, 2000n], [100n, 4, 0n]]);
    expect(plinkoTotals(batch)).toEqual({ stake: 200n, payout: 2000n, net: 1800n });
    expect(next.balance).toBe(2050n);
    expect(next.plinko.rounds).toEqual([batch[1], batch[0]]);
    expect(next.balanceHistory).toMatchObject([
      { kind: 'start', balance: 260n },
      { kind: 'plinko', id: batch[0].id, balance: 2160n },
      { kind: 'plinko', id: batch[1].id, balance: 2060n },
    ]);
    expect(save).toMatchObject({ balance: 250n, plinko: { rounds: [] }, balanceHistory: [] });
  });

  it('allows overlapping bets up to the visible balance and unlocks each payout once', () => {
    const random = mockPaths();
    const first = preparePlinkoDrop({ ...initial(), balance: 250n }, [], 100n, 2);
    expect(first.next.balance - pendingPayout([first.batch])).toBe(50n);
    expect(() => preparePlinkoDrop(first.next, [first.batch], 26n, 2)).toThrow(/Недостаточно/);
    expect(random).toHaveBeenCalledTimes(2 * PLINKO_ROWS);
    const second = preparePlinkoDrop(first.next, [first.batch], 50n, 1);
    const pending = [first.batch, second.batch];
    expect(second.next.plinko.rounds.map(r => r.stake)).toEqual([50n, 100n, 100n]);
    expect(second.next.balance - pendingPayout(pending)).toBe(0n);
    expect(() => preparePlinkoDrop(second.next, pending, 1n, 1)).toThrow(/Недостаточно/);
    expect(second.next.balance - pendingPayout([second.batch])).toBe(4000n);
    expect(second.next.balance - pendingPayout([])).toBe(5000n);
    expect(recover(parseSave(stringifySave(second.next)))).toEqual(second.next);
  });

  it.each(PLINKO_COUNTS)('supports %i balls with exact large stakes and no extra debit on reload', count => {
    mockPaths();
    const stake = 10n ** 80n;
    const cost = BigInt(count) * stake;
    const save = { ...initial(), balance: cost };
    const { batch, next } = preparePlinkoDrop(save, [], stake, count);
    expect(batch).toHaveLength(count);
    expect(new Set(batch.map(r => r.id)).size).toBe(count);
    expect(next.balanceHistory).toHaveLength(count + 1);
    expect(next.balance - pendingPayout([batch])).toBe(0n);
    expect(next.balance).toBe(cost * 20n);
    expect(recover(parseSave(stringifySave(next)))).toEqual(next);
  });

  it('rejects invalid quantities, stakes and unfunded drops before sampling any paths', () => {
    const random = mockPaths();
    const save = initial();
    for (const count of [NaN, -1, 0, 1.5, 4, 11]) {
      expect(() => preparePlinkoDrop(save, [], 1n, count)).toThrow(RangeError);
    }
    for (const stake of [-1n, 0n, 1001n]) {
      expect(() => preparePlinkoDrop(save, [], stake, 10)).toThrow(RangeError);
    }
    expect(random).not.toHaveBeenCalled();
    expect(save).toEqual(initial());
  });

  it('retains the newest results when a batch crosses both history limits', () => {
    mockPaths();
    const old = preparePlinkoDrop(initial(), [], 1n, 1).next;
    const save = {
      ...old,
      plinko: { rounds: Array.from({ length: 9998 }, (_, i) => ({ ...old.plinko.rounds[0], id: String(i) })) },
      balanceHistory: Array.from({ length: 998 }, (_, i) => ({ ...old.balanceHistory[1], id: String(i) })),
    };
    const { batch, next } = preparePlinkoDrop(save, [], 1n, 5);
    expect(next.plinko.rounds).toHaveLength(10000);
    expect(next.plinko.rounds.slice(0, 5)).toEqual([...batch].reverse());
    expect(next.plinko.rounds.at(-1)?.id).toBe('9994');
    expect(next.balanceHistory).toHaveLength(1000);
    expect(next.balanceHistory[0].id).toBe('3');
    expect(next.balanceHistory.slice(-5).map(p => p.id)).toEqual(batch.map(r => r.id));
  });
});
