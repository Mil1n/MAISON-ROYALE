import { randomIndex } from './game';
import { cardLabel } from './blackjack';

export const arcadeGames = ['racing', 'fortune', 'hilo', 'duel', 'yacht', 'heist'] as const;
export type ArcadeGame = typeof arcadeGames[number];
export const isArcade = (id: unknown): id is ArcadeGame => arcadeGames.some(game => game === id);
export type ArcadeHand = {
  game: ArcadeGame; id: string; date: string; stake: bigint;
  draws: number[]; moves: number[];
};
export type ArcadeRound = ArcadeHand & { payout: bigint; net: bigint };
export type Arcade = { hand: ArcadeHand | null; rounds: ArcadeRound[] };
export const horses = [
  { name: 'Шёлк', chance: 30, tenths: 32, color: '#68dbbd' },
  { name: 'Рубин', chance: 24, tenths: 40, color: '#fa817a' },
  { name: 'Комета', chance: 18, tenths: 53, color: '#ffd37f' },
  { name: 'Граф', chance: 12, tenths: 80, color: '#80bfff' },
  { name: 'Ника', chance: 10, tenths: 96, color: '#f5b5da' },
  { name: 'Оникс', chance: 6, tenths: 160, color: '#b5a0ff' },
];
export const sectors = [0,1,0,2,0,1,0,3,0,1,0,2,0,1,0,'★'] as const;
export const bonus = [2,4,8];
export const sides = ['Дракон', 'Тигр', 'Ничья'];
export const dicePays = [
  ['Пять одинаковых', 12], ['Каре', 3], ['Большой стрит', 3], ['Фулл-хаус', 2],
  ['Малый стрит', 1], ['Тройка', 1], ['Без комбинации', 0],
] as const;
export function dicePrize(dice: number[]) {
  const values = [...new Set(dice)].sort();
  const max = Math.max(...values.map(face => dice.filter(d => d === face).length));
  const run = ['12345','23456'].includes(values.join(''));
  const straight = ['1234','2345','3456'].some(seq => values.join('').includes(seq));
  return dicePays[max === 5 ? 0 : max === 4 ? 1 : run ? 2 :
    max === 3 && values.length === 2 ? 3 : straight ? 4 : max === 3 ? 5 : 6];
}

function check(ok: unknown): asserts ok {
  if (!ok) throw new RangeError('Недопустимый ход или повреждённая партия.');
}
const inRange = (v: number, size: number) => Number.isInteger(v) && v >= 0 && v < size;
export function winner(draw: number) {
  check(inRange(draw, 100));
  return horses.findIndex(horse => (draw -= horse.chance) < 0);
}
export function duelSide([a,b]: number[]) {
  return a % 13 === b % 13 ? 2 : a % 13 > b % 13 ? 0 : 1;
}
export function wheelPrize([index,pick]: number[]) {
  const sector = sectors[index];
  return sector === '★' ? bonus[pick] : sector;
}
const drawLimits: Record<ArcadeGame, number[]> = {
  racing: [100], fortune: [sectors.length, bonus.length], duel: [52,52],
  hilo: Array(6).fill(52), yacht: Array(15).fill(6), heist: [90,4,4,4,4,3],
};

export function createHand(game: ArcadeGame, stake: bigint): ArcadeHand {
  check(isArcade(game) && stake > 0n);
  const draws = drawLimits[game].map(randomIndex);
  if (game === 'duel') while (draws[0] === draws[1]) draws[1] = randomIndex(52);
  return { game, stake, id: crypto.randomUUID(), date: new Date().toISOString(), draws, moves: [] };
}

// Replaying the same immutable deal also validates every move when importing a save.
export const COLLECT = -1;
export const LOWER = 0, HIGHER = 1;
export const winningRanks = (card: number, direction: number) => direction === HIGHER ? 12 - card % 13 : card % 13;
export function hiLoReturn(hand: ArcadeHand, moves = hand.moves) {
  let top = hand.stake, bottom = 1n;
  for (const [i, direction] of moves.entries()) {
    const count = winningRanks(hand.draws[i], direction);
    if (!count) return 0n;
    top *= 1248n;
    bottom *= BigInt(count * 100);
  }
  return top / bottom;
}
export function diceFaces({draws, moves}: ArcadeHand) {
  const faces = draws.slice(0,5).map(x => x + 1);
  moves.forEach((mask, turn) => {
    if (mask === COLLECT) return;
    faces.forEach((_, i) => { if (!(mask & (1 << i))) faces[i] = draws[5 * (turn + 1) + i] + 1; });
  });
  return faces;
}
export function heistStage({ draws, moves }: ArcadeHand) {
  const code = draws[0] + 10;
  const solved = moves.indexOf(code);
  const signals = solved < 0 ? [] : moves.slice(solved + 1, solved + 5);
  return { code, solved, signals };
}

export function evaluateHand(hand: ArcadeHand): bigint | null {
  const {game, draws, moves, stake} = hand;
  check(isArcade(game) && stake > 0n && Array.isArray(draws) && Array.isArray(moves));
  const limits = drawLimits[game];
  check(draws.length === limits.length && draws.every((v,i) => inRange(v,limits[i])));
  check(moves.length <= 12 && moves.every(Number.isInteger));
  const [a,b] = draws;
  const [choice] = moves;
  switch (game) {
    case 'racing':
      check(moves.length === 1 && inRange(choice, horses.length));
      return winner(a) === choice ? stake * BigInt(horses[choice].tenths) / 10n : 0n;
    case 'fortune':
      check(!moves.length);
      return stake * BigInt(wheelPrize(draws));
    case 'duel':
      check(a !== b && moves.length === 1 && inRange(choice,3));
      return duelSide(draws) === choice ? stake * (choice === 2 ? 16n : 2n) : 0n;
    case 'hilo':
      check(moves.length <= 5);
      for (const [i, direction] of moves.entries()) {
        if (direction === COLLECT) {
          check(i > 0 && i === moves.length - 1);
          return hiLoReturn(hand,moves.slice(0,i));
        }
        check(inRange(direction,2) && winningRanks(draws[i],direction));
        const diff = draws[i+1] % 13 - draws[i] % 13;
        if (direction === HIGHER ? diff <= 0 : diff >= 0) {
          check(i === moves.length - 1);
          return 0n;
        }
      }
      return moves.length === 5 ? hiLoReturn(hand) : null;
    case 'yacht':
      check(moves.length <= 2 && moves.every((mask,i) =>
        inRange(mask,31) || (mask === COLLECT && i === moves.length - 1)));
      return moves.length === 2 || moves.at(-1) === COLLECT
        ? stake * BigInt(dicePrize(diceFaces(hand))[1]) : null;
    case 'heist': {
      const {code, solved} = heistStage(hand);
      const guesses = solved < 0 ? moves : moves.slice(0,solved+1);
      check(guesses.length <= 7 && guesses.every(n => inRange(n-10,90)) &&
        new Set(guesses).size === guesses.length);
      if (solved < 0) return guesses.length === 7 ? 0n : null;
      check(guesses.at(-1) === code);
      const rest = moves.slice(solved+1);
      check(rest.length <= 5);
      for (const [i, button] of rest.entries()) {
        if (i === 4) {
          check(inRange(button,3));
          return button === draws[5] ? 0n : stake * 3n / 2n;
        }
        check(inRange(button,4));
        if (button !== draws[i+1]) {
          check(i === rest.length - 1);
          return 0n;
        }
      }
      return null;
    }
  }
}

export function playArcade(state: Arcade, game: ArcadeGame, stake: bigint, move?: number) {
  const current = state.hand ?? createHand(game,stake);
  check(current.game === game && current.stake === stake && (!state.hand || move !== undefined));
  const hand = move === undefined ? current : { ...current, moves: [...current.moves,move] };
  const payout = evaluateHand(hand);
  if (payout === null) return { hand, rounds: state.rounds, round: null };
  const round = { ...hand, payout, net: payout - stake };
  return { hand: null, rounds: [round,...state.rounds].slice(0,10000), round };
}

export function describeRound(round: ArcadeRound) {
  const {game,draws,moves} = round;
  switch (game) {
    case 'racing': return horses[winner(draws[0])].name + ' · ваш выбор — ' + horses[moves[0]].name;
    case 'fortune': return (sectors[draws[0]] === '★' ? 'Бонус · ' : '') + wheelPrize(draws) + '×';
    case 'duel': return draws.map(cardLabel).join(' / ') + ' · ' + sides[duelSide(draws)];
    case 'hilo': return draws.slice(0, 1 + moves.filter(m => m !== COLLECT).length).map(cardLabel).join(' → ');
    case 'yacht': return dicePrize(diceFaces(round))[0] + ' · ' + diceFaces(round).join(' ');
    case 'heist': return round.payout ? 'Золото найдено' : heistStage(round).solved < 0
      ? 'Код ' + (draws[0]+10) : moves.length === heistStage(round).solved + 6 ? 'Пустая ячейка' : 'Тревога';
  }
}

export function parseArcade(value: unknown): Arcade {
  check(value && typeof value === 'object' && 'hand' in value && 'rounds' in value &&
    Array.isArray(value.rounds) && value.rounds.length <= 10000);
  const ids = new Set<string>();
  function parse(item: unknown) {
    check(item && typeof item === 'object');
    const { game, id, date, stake, moves, draws, payout, net } = item as Record<string,unknown>;
    check(isArcade(game) && typeof id === 'string' && id.length > 0 && id.length < 100 && !ids.has(id) &&
      typeof date === 'string' && Number.isFinite(Date.parse(date)) &&
      typeof stake === 'string' && /^[1-9]\d*$/.test(stake) && Array.isArray(moves) && Array.isArray(draws));
    ids.add(id);
    const hand: ArcadeHand = { game,id,date,stake: BigInt(stake),moves,draws };
    const paid = evaluateHand(hand);
    if (paid === null) {
      check(payout === undefined && net === undefined);
      return hand;
    }
    check(payout === paid.toString() && net === (paid - hand.stake).toString());
    return { ...hand, payout: paid, net: paid - hand.stake };
  }
  const hand = value.hand === null ? null : parse(value.hand);
  check(!hand || !('payout' in hand));
  const rounds = value.rounds.map(item => {
    const round = parse(item);
    check('payout' in round);
    return round;
  });
  return {hand,rounds};
}
