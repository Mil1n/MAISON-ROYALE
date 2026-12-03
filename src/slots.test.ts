import { afterEach, describe, expect, it, vi } from 'vitest';
import { evaluateSlots, playSlots, SLOT_RTP, SLOT_STRIP, slotSymbolAt, validSlotStops, type SlotStops } from './slots';

afterEach(() => vi.restoreAllMocks());

describe('golden line slots', () => {
  it.each([
    [[0, 3, 6], 5n], [[1, 5, 8], 10n], [[2, 7, 14], 25n],
    [[4, 12, 4], 50n], [[10, 10, 10], 150n],
    [[0, 6, 4], 1n], [[0, 4, 6], 1n], [[4, 0, 6], 1n],
    [[0, 4, 7], 0n], [[1, 4, 1], 0n],
  ] as const)('settles stops %j with a %s× return', (stops, multiplier) => {
    const stake = 10n ** 80n;
    expect(evaluateSlots(stake, stops)).toEqual({ payout: stake * multiplier, net: stake * (multiplier - 1n) });
  });

  it('pays exactly 96% on average across all independent reel stops', () => {
    let gross = 0n;
    for (let first = 0; first < SLOT_STRIP.length; first++) {
      for (let second = 0; second < SLOT_STRIP.length; second++) {
        for (let third = 0; third < SLOT_STRIP.length; third++) {
          gross += evaluateSlots(1n, [first, second, third]).payout;
        }
      }
    }
    expect(gross * 100n).toBe(BigInt(SLOT_STRIP.length ** 3) * BigInt(SLOT_RTP));
    expect(SLOT_RTP).toBe(96);
  });

  it('draws three independent stops after rejecting a sample outside the unbiased range', () => {
    const samples = [0xffffffff, 2, 7, 14];
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
      (array as Uint32Array)[0] = samples.shift()!;
      return array;
    });
    expect(playSlots(20n)).toMatchObject({ stops: [2, 7, 14], payout: 500n, net: 480n });
    expect(random).toHaveBeenCalledTimes(4);
  });

  it('wraps reel art at either end of the strip', () => {
    expect(slotSymbolAt(-1)).toBe(SLOT_STRIP.at(-1));
    expect(slotSymbolAt(SLOT_STRIP.length)).toBe(SLOT_STRIP[0]);
  });

  it('rejects stakes and stops outside the exact game rules', () => {
    expect(() => evaluateSlots(0n, [0, 1, 2])).toThrow(RangeError);
    const invalidStops: unknown[] = [[-1, 0, 1], [0, 1, 15], [0, 1], [0, 1, 2.5], Array(3)];
    for (const stops of invalidStops) {
      expect(validSlotStops(stops)).toBe(false);
      expect(() => evaluateSlots(1n, stops as SlotStops)).toThrow(RangeError);
    }
  });
});
