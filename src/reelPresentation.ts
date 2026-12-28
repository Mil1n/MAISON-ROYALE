// Display-only helpers. The already persisted result remains authoritative.
export const reelTimings = [860, 1170, 1490] as const;
export const revealDelay = (scale: number, reduced: boolean) => reduced ? 0 : reelTimings[2] * scale + 40;

export function reelTravel(from: number, to: number, stripLength: number) {
  const steps = stripLength + (to - from + stripLength) % stripLength;
  const rows = steps + 3;
  // CSS percent translations are relative to the strip itself, which has
  // exactly `rows` equal-height cells. Avoid CSS multiplication of variables,
  // and avoid relying on an animation fill mode to hold the final pose.
  return { steps, rows, offset: `${-100 * steps / rows}%` };
}

export function remainingRevealTime(deadline: number, now: number) {
  return Math.max(0, deadline - now);
}
