import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  guessSafe, playTreasure, safeClues, safePayout, startSafe, startTreasure, treasurePayout,
  treasureReturn, TREASURE_CELLS, TRAP_COUNTS, type SafeHand, type TreasureHand,
} from './vault';

const base = { id: 'round', date: '2026-12-01T10:00:00.000Z', stake: 100n };
const safe: SafeHand = { ...base, code: '197', guesses: [] };
const treasure: TreasureHand = { ...base, traps: [0, 3, 5, 6, 8], opened: [] };
afterEach(() => vi.restoreAllMocks());

describe('safe', () => {
  it('uses each of the 504 codes exactly once over all possible draws', () => {
    const codes = new Set<string>();
    const samples: number[] = [];
    vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
      (array as Uint32Array)[0] = samples.shift()!;
      return array;
    });
    for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 7; c++) {
      samples.push(a, b, c);
      const hand = startSafe(1n);
      expect(safePayout(hand)).toBeNull();
      codes.add(hand.code);
    }
    expect(codes.size).toBe(504);
  });

  it('distinguishes correctly placed, misplaced and absent digits without changing the secret', () => {
    expect(safeClues(safe.code, '172')).toEqual(['exact', 'misplaced', 'absent']);
    const { hand, round } = guessSafe(safe, '172');
    expect(hand).toEqual({ ...safe, guesses: ['172'] });
    expect(round).toBeNull();
    expect(safe.guesses).toEqual([]);
  });

  it.each([12n, 5n, 2n, 1n])('settles a correct code at %ix including the original stake', factor => {
    const index = [12n, 5n, 2n, 1n].indexOf(factor);
    const hand = { ...safe, stake: 10n ** 90n + 1n, guesses: ['123', '456', '789'].slice(0, index) };
    const { hand: after, round } = guessSafe(hand, hand.code);
    expect(after).toBeNull();
    expect(round).toMatchObject({ payout: hand.stake * factor, net: hand.stake * (factor - 1n) });
    expect(() => guessSafe(round!, '284')).toThrow();
  });

  it('loses only after four different misses and rejects any further guess', () => {
    const hand = { ...safe, guesses: ['123', '456', '789'] };
    expect(safePayout(hand)).toBeNull();
    const { round } = guessSafe(hand, '218');
    expect(round).toMatchObject({ payout: 0n, net: -100n });
    expect(() => guessSafe(round!, hand.code)).toThrow();
  });

  it('rejects invalid stakes, repeated guesses, repeated or unknown digits and wrong lengths', () => {
    expect(() => startSafe(0n)).toThrow();
    for (const guess of ['127', '012', '998', '15', '7654', ' 91']) {
      expect(() => guessSafe({ ...safe, guesses: ['127'] }, guess)).toThrow();
    }
  });
});

describe('treasure', () => {
  it.each(TRAP_COUNTS)('places %i distinct traps and settles immediately after the final gem', count => {
    let hand = startTreasure(100n, count);
    expect(hand.traps).toHaveLength(count);
    expect(new Set(hand.traps).size).toBe(count);
    const gems = TREASURE_CELLS.filter(cell => !hand.traps.includes(cell));
    for (const cell of gems.slice(0, -1)) {
      const turn = playTreasure(hand, cell);
      expect(turn.round).toBeNull();
      hand = turn.hand!;
    }
    const last = playTreasure(hand, gems.at(-1)!);
    expect(last.hand).toBeNull();
    const layouts = { 3: 2300n, 5: 53130n, 8: 1081575n };
    expect(last.round?.payout).toBe(96n * layouts[count]);
    expect(() => playTreasure(last.round!, 'collect')).toThrow();
  });

  it('returns exact whole chips at any depth, without rounding between moves', () => {
    expect(treasureReturn(100n, 5, 1)).toBe(120n);
    expect(treasureReturn(100n, 5, 2)).toBe(151n);
    expect(treasureReturn(100n, 5, 3)).toBe(193n);
    expect(treasureReturn(1n, 3, 1)).toBe(1n);
    const stake = 10n ** 80n + 7n;
    expect(treasureReturn(stake, 5, 3)).toBe(stake * 96n * 25n * 24n * 23n / (100n * 20n * 19n * 18n));
  });

  it('keeps the original hand separate when collecting or hitting a trap', () => {
    const next = playTreasure(treasure, 2).hand!;
    expect(treasure.opened).toEqual([]);
    expect(playTreasure(next, 'collect')).toMatchObject({
      hand: null, round: { payout: 120n, net: 20n, opened: [2] },
    });
    expect(playTreasure(next, 0)).toMatchObject({
      hand: null, round: { payout: 0n, net: -100n, opened: [2, 0] },
    });
    expect(next.opened).toEqual([2]);
  });

  it('rejects invalid stakes, trap counts, early collection, revisits and moves after a loss', () => {
    expect(() => startTreasure(-1n, 3)).toThrow();
    expect(() => startTreasure(1n, 4)).toThrow();
    expect(() => playTreasure(treasure, 'collect')).toThrow();
    const hand = { ...treasure, opened: [1] };
    for (const cell of [-1, 25, 1.5, 1]) expect(() => playTreasure(hand, cell)).toThrow();
    expect(() => treasurePayout({ ...hand, opened: [1, 0, 2] })).toThrow();
    expect(() => treasureReturn(1n, 8, 18)).toThrow();
  });
});
