import { isArcade, parseArcade, playArcade, type Arcade, type ArcadeGame } from './arcade';

export type Tournament = Arcade & { names: string[]; limit: number; game: ArcadeGame };
export const tournamentStake = 100n;

export function createTournament(names: string[], limit: number, game: ArcadeGame): Tournament {
  if (!Array.isArray(names) || names.length < 2 || names.length > 6 ||
    !names.every(name => typeof name === 'string' && name.trim() && name.length <= 32) ||
    ![3,5,10].includes(limit) || !isArcade(game)) throw new Error('Нужно от двух до шести участников с именами.');
  const cleaned = names.map(name => name.trim().normalize('NFC'));
  if (new Set(cleaned.map(n => n.toLowerCase())).size !== cleaned.length) throw new Error('Укажите разные имена.');
  return { names: cleaned, limit, game, hand: null, rounds: [] };
}

export function ranking(t: Tournament) {
  const turn = t.rounds.length;
  const count = t.names.length;
  const scores = t.names.map(name => ({ name, balance: 1000n }));
  t.rounds.forEach((r, i) => { scores[(turn - 1 - i) % count].balance += r.net; });
  const active = scores[turn % count];
  scores.sort((a,b) => a.balance > b.balance ? -1 : a.balance === b.balance ? 0 : 1);
  return { active, scores, finished: turn === count * t.limit, round: Math.floor(turn / count) + 1 };
}

export function tournamentTurn(t: Tournament, move?: number): Tournament {
  if (ranking(t).finished) throw new Error('Турнир завершён.');
  const {hand,rounds} = playArcade(t,t.game,tournamentStake,move);
  return {...t,hand,rounds};
}

export function parseTournament(value: unknown): Tournament {
  if (!value || typeof value !== 'object') throw new Error('Неверные данные турнира.');
  const {names,limit,game} = value as Tournament;
  const t = createTournament(names,limit,game);
  const state = parseArcade(value);
  const entries = state.hand ? [...state.rounds,state.hand] : state.rounds;
  if (entries.length > limit * names.length || entries.some(r => r.game !== game || r.stake !== tournamentStake)) {
    throw new Error('Проверьте результаты турнира.');
  }
  return {...t,...state};
}
