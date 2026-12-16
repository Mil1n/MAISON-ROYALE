import { randomIndex } from './game';

export const PLINKO_MULTIPLIERS = [20, 6, 2, 0, 0, 0, 2, 6, 20] as const;
export const PLINKO_ROWS = PLINKO_MULTIPLIERS.length - 1;
export const PLINKO_RTP = 96.875;

export type PlinkoStep = 0 | 1;
export type PlinkoRound = {
  id: string;
  date: string;
  stake: bigint;
  path: PlinkoStep[];
  pocket: number;
  payout: bigint;
  net: bigint;
};

export function validPlinkoPath(value: unknown): value is PlinkoStep[] {
  return Array.isArray(value) && value.length === PLINKO_ROWS &&
    Array.from(value).every(step => step === 0 || step === 1);
}

export function evaluatePlinko(stake: bigint, path: readonly PlinkoStep[]): Pick<PlinkoRound, 'pocket' | 'payout' | 'net'> {
  if (typeof stake !== 'bigint' || stake <= 0n || !validPlinkoPath(path)) {
    throw new RangeError('Нужны целая ставка от 1 фишки и восемь направлений падения.');
  }
  const pocket = path.reduce<number>((rightTurns, step) => rightTurns + step, 0);
  const payout = stake * BigInt(PLINKO_MULTIPLIERS[pocket]);
  return { pocket, payout, net: payout - stake };
}

export function playPlinko(stake: bigint): PlinkoRound {
  const path = Array.from({ length: PLINKO_ROWS }, (): PlinkoStep => randomIndex(2) === 0 ? 0 : 1);
  return {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    stake,
    path,
    ...evaluatePlinko(stake, path),
  };
}

export const PLINKO_COUNTS = [1, 2, 3, 5, 10] as const;
export type PlinkoBatch = readonly PlinkoRound[];

export function plinkoTotals(rounds: PlinkoBatch) {
  let stake = 0n, payout = 0n;
  for (const round of rounds) {
    stake += round.stake;
    payout += round.payout;
  }
  return { stake, payout, net: payout - stake };
}
