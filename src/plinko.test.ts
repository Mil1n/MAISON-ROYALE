import { afterEach, describe, expect, it, vi } from 'vitest';
import { evaluatePlinko, playPlinko, PLINKO_MULTIPLIERS, PLINKO_ROWS, PLINKO_RTP, validPlinkoPath, type PlinkoStep } from './plinko';

afterEach(() => vi.restoreAllMocks());

describe('Plinko', () => {
  it('maps all 256 paths to the nine pockets and matches the stated theoretical return', () => {
    const pockets = PLINKO_MULTIPLIERS.map(() => 0);
    const pathCount = 2 ** PLINKO_ROWS;
    let gross = 0n;
    for (let bits = 0; bits < pathCount; bits++) {
      const path = Array.from({ length: PLINKO_ROWS }, (_, row): PlinkoStep => (bits & (1 << row)) ? 1 : 0);
      const { pocket, payout } = evaluatePlinko(1n, path);
      pockets[pocket]++;
      gross += payout;
    }
    expect(pockets).toEqual([1, 8, 28, 56, 70, 56, 28, 8, 1]);
    expect(gross).toBe(248n);
    expect(Number(gross) * 100 / pathCount).toBe(PLINKO_RTP);
  });

  it('draws one direction per row and settles the same path with exact chip amounts', () => {
    const samples = [4, 2, 1, 8, 6, 2, 0, 4];
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
      (array as Uint32Array)[0] = samples.shift()!;
      return array;
    });
    const stake = 10n ** 80n;
    expect(playPlinko(stake)).toMatchObject({
      stake, path: [0, 0, 1, 0, 0, 0, 0, 0], pocket: 1, payout: stake * 6n, net: stake * 5n,
    });
    expect(random).toHaveBeenCalledTimes(PLINKO_ROWS);
  });

  it('rejects nonpositive stakes and any path with missing or invalid directions', () => {
    expect(() => evaluatePlinko(0n, Array(PLINKO_ROWS).fill(0))).toThrow(RangeError);
    for (const path of [[0, 1], Array(PLINKO_ROWS), Array(PLINKO_ROWS).fill('1'), Array(PLINKO_ROWS).fill(2)]) {
      expect(validPlinkoPath(path)).toBe(false);
      expect(() => evaluatePlinko(1n, path)).toThrow(RangeError);
    }
  });
});
