import { randomIndex } from './game';

type Hand = { id: string; date: string; stake: bigint };
type Round<H extends Hand> = H & { payout: bigint; net: bigint };
export type SafeHand = Hand & { code: string; guesses: string[] };
export type SafeRound = Round<SafeHand>;
export type TreasureHand = Hand & { traps: number[]; opened: number[] };
export type TreasureRound = Round<TreasureHand>;

function checkStake(stake: bigint) {
  if (typeof stake !== 'bigint' || stake <= 0n) throw new RangeError('Ставка должна быть целым числом от 1 фишки.');
}

function newHand(stake: bigint): Hand {
  checkStake(stake);
  return { id: crypto.randomUUID(), date: new Date().toISOString(), stake };
}

/** Draw without replacement. Only the initial deal uses randomness, never a move or a reload. */
function sample<T>(choices: readonly T[], count: number) {
  const pool = [...choices];
  return Array.from({ length: count }, () => pool.splice(randomIndex(pool.length), 1)[0]);
}

function settle<H extends Hand>(hand: H, payout: bigint | null) {
  if (payout === null) return { hand, round: null };
  return { hand: null, round: { ...hand, payout, net: payout - hand.stake } };
}

export const SAFE_DIGITS = '123456789';
export const SAFE_RETURNS = [12, 5, 2, 1] as const;
export type Clue = 'exact' | 'misplaced' | 'absent';

export function safeClues(code: string, guess: string): Clue[] {
  return [...guess].map((digit, index) =>
    code[index] === digit ? 'exact' : code.includes(digit) ? 'misplaced' : 'absent');
}

function validCode(code: string) {
  return typeof code === 'string' && /^[1-9]{3}$/.test(code) && new Set(code).size === 3;
}

export function startSafe(stake: bigint): SafeHand {
  return { ...newHand(stake), code: sample([...SAFE_DIGITS], 3).join(''), guesses: [] };
}

/** null means there is still a decision to make. Zero is a settled loss. */
export function safePayout({ stake, code, guesses }: SafeHand): bigint | null {
  checkStake(stake);
  if (!validCode(code) || !Array.isArray(guesses) || guesses.length > SAFE_RETURNS.length ||
      !guesses.every(validCode) || guesses.slice(0, -1).includes(code)) {
    throw new RangeError('Нужны три разные цифры от 1 до 9 и доступная попытка.');
  }
  if (new Set(guesses).size !== guesses.length) throw new RangeError('Этот код уже проверяли.');
  if (guesses.at(-1) === code) return stake * BigInt(SAFE_RETURNS[guesses.length - 1]);
  return guesses.length === SAFE_RETURNS.length ? 0n : null;
}

export function guessSafe(hand: SafeHand, guess: string) {
  const next = { ...hand, guesses: [...hand.guesses, guess] };
  return settle(next, safePayout(next));
}

export const TRAP_COUNTS = [3, 5, 8] as const;
export const TREASURE_CELLS = Array.from({ length: 25 }, (_, index) => index);
const size = TREASURE_CELLS.length;
const validCount = (count: number) => TRAP_COUNTS.some(option => option === count);

export function startTreasure(stake: bigint, count: number): TreasureHand {
  if (!validCount(count)) throw new RangeError('Выберите число ловушек.');
  return { ...newHand(stake), traps: sample(TREASURE_CELLS, count), opened: [] };
}

/** 96% divided by the probability of finding this many gems. Round down only once. */
export function treasureReturn(stake: bigint, traps: number, gems: number): bigint {
  checkStake(stake);
  if (!validCount(traps) || !Number.isInteger(gems) || gems < 1 || gems > size - traps) {
    throw new RangeError('Неверное число ловушек или камней.');
  }
  let numerator = stake * 96n, denominator = 100n;
  for (let i = 0; i < gems; i++) {
    numerator *= BigInt(size - i);
    denominator *= BigInt(size - traps - i);
  }
  return numerator / denominator;
}

function validCells(cells: number[]) {
  return Array.isArray(cells) && cells.length <= size && new Set(cells).size === cells.length &&
    cells.every(index => Number.isInteger(index) && index >= 0 && index < size);
}

export function treasurePayout({ stake, traps, opened }: TreasureHand, collect = false): bigint | null {
  checkStake(stake);
  if (!validCells(traps) || !validCount(traps.length) || !validCells(opened) ||
      opened.length > size - traps.length || opened.slice(0, -1).some(cell => traps.includes(cell))) {
    throw new RangeError('Недопустимый ход в сокровищнице.');
  }
  if (collect && !opened.length) throw new RangeError('Сначала откройте ячейку.');
  if (traps.includes(opened[opened.length - 1])) return 0n;
  if (!collect && opened.length < size - traps.length) return null;
  return treasureReturn(stake, traps.length, opened.length);
}

export function playTreasure(hand: TreasureHand, move: number | 'collect') {
  if ('payout' in hand) throw new RangeError('Раунд уже завершён.');
  const next = move === 'collect' ? hand : { ...hand, opened: [...hand.opened, move] };
  return settle(next, treasurePayout(next, move === 'collect'));
}
