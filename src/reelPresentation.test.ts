import { describe, expect, it } from 'vitest';
import { reelTravel, remainingRevealTime, revealDelay } from './reelPresentation';

describe('reel display only', () => {
  it('aligns the correct final three rows at a range of zoomed row heights', () => {
    for (const height of [62, 78.9, 94, 117.5]) {
      for (let from=0; from<15;from++) for(let to=0;to<15;to++){
        const {steps,rows,offset}=reelTravel(from,to,15);
        expect((from+steps)%15).toBe(to);
        expect(rows).toBe(steps+3);
        expect(parseFloat(offset)/100*rows*height).toBeCloseTo(-steps*height,8);
      }
    }
  });
  it('retains existing animation timing or respects reduced motion', () => {
    expect(revealDelay(1,false)).toBe(1530);
    expect(revealDelay(.6,false)).toBe(934);
    expect(revealDelay(1.5,false)).toBe(2275);
    expect(revealDelay(1,true)).toBe(0);
  });
  it('returns zero after background throttling and never extends a deadline', () => {
    expect(remainingRevealTime(1530,500)).toBe(1030);
    expect(remainingRevealTime(1530,1530)).toBe(0);
    expect(remainingRevealTime(1530,90000)).toBe(0);
  });
});
