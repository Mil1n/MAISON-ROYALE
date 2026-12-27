import { gameTabs, isGame, type Game } from './catalog';
import { isArcade } from './arcade';
import { parseTournament, type Tournament } from './tournament';
import type { Save } from './storage';
import { parseLounge, type LoungeData } from './lounge';

export const shop = {
  crown:    { group:'Аватар', title:'Корона', icon:'♛', cost:500n },
  knight:   { group:'Аватар', title:'Конь', icon:'♞', cost:500n },
  sun:      { group:'Рамка', title:'Солнечная', icon:'☀', cost:300n },
  frost:    { group:'Рамка', title:'Ледяная', icon:'❄', cost:300n },
  gold:     { group:'Фишки', title:'Золото', icon:'◉', cost:800n },
  platinum: { group:'Фишки', title:'Платина', icon:'◉', cost:1200n },
  wine:     { group:'Сукно', title:'Бордо', icon:'◆', cost:600n },
  blue:     { group:'Сукно', title:'Сапфир', icon:'◆', cost:600n },
  ruby:     { group:'Колода', title:'Рубин', icon:'♥', cost:450n },
  midnight: { group:'Колода', title:'Полночь', icon:'♠', cost:450n },
  night:    { group:'Зал', title:'Ночной Париж', icon:'☾', cost:1500n },
  amber:    { group:'Зал', title:'Янтарь', icon:'✦', cost:1500n },
} as const;
export type Item = keyof typeof shop;
export const items = Object.keys(shop) as Item[];
export const achievements = {
  locksmith: ['Медвежатник','Открыть сейф с первой попытки'],
  royal: ['Королевская рука','Собрать роял-флеш в видеопокере'],
  gems: ['Искатель сокровищ','Открыть 10 изумрудов подряд'],
  regular: ['Завсегдатай','Сыграть за 10 разными столами'],
  explorer: ['Гранд-тур','Сыграть за всеми 16 столами'],
  five: ['Пять из пяти','Собрать пять одинаковых костей в Ятзи'],
  bank: ['Идеальный план','Добыть золото в банке'],
} as const;
export type Badge = keyof typeof achievements;
export const badges = Object.keys(achievements) as Badge[];
export type Club = {
  visited:boolean; favorites: Game[]; owned: Item[]; equipped: Item[]; music: number; effects: number;
  played: Game[]; earned: Badge[]; count: number; tournament: Tournament | null; lounge?: LoungeData;
};
export function newClub(): Club {
  return { visited:false,favorites:[], owned:[], equipped:[], music:0, effects:75, played:[], earned:[], count:0, tournament:null };
}
function list<T extends string>(value: unknown, valid: (id: T) => boolean): T[] {
  if (!Array.isArray(value) || new Set(value).size !== value.length ||
      !value.every(id => typeof id === 'string' && valid(id as T))) throw new Error('Проверьте коллекцию профиля.');
  return value;
}
export function parseClub(value: unknown): Club {
  if (!value || typeof value !== 'object') throw new Error('Нет данных клуба.');
  const {visited,favorites,owned,equipped,music,effects,played,earned,count,tournament} = value as Club;
  const collection = list<Item>(owned,id => items.includes(id));
  const worn = list<Item>(equipped,id => collection.includes(id));
  if (typeof visited!=='boolean' || new Set(worn.map(id => shop[id].group)).size !== worn.length ||
    ![music,effects].every(v => Number.isInteger(v) && v >= 0 && v <= 100) ||
    !Number.isSafeInteger(count) || count < 0) throw new Error('Проверьте параметры профиля.');
  return {
    visited,favorites:list<Game>(favorites,isGame),owned:collection,equipped:worn,music,effects,
    played:list<Game>(played,isGame),earned:list<Badge>(earned,id => badges.includes(id)),count,
    tournament:tournament === null ? null : parseTournament(tournament),
    ...((value as Club).lounge===undefined?{}:{lounge:parseLounge((value as Club).lounge)}),
  };
}
export function shopAction(save: Save, id: Item) {
  const {club,balance} = save;
  const item = shop[id];
  const price = club.owned.includes(id) ? 0n : item.cost;
  if (price > balance) throw new Error('Недостаточно свободных фишек.');
  const equipped = club.equipped.filter(key => shop[key].group !== item.group);
  if (!club.equipped.includes(id)) equipped.push(id);
  const owned = price ? [...club.owned,id] : club.owned;
  return { ...save, balance:balance-price, club:{...club,owned,equipped} };
}
export function levelInfo(count: number) {
  const level = Math.floor(count / 10) + 1;
  const title = level >= 20 ? 'Легенда' : level >= 10 ? 'Маэстро' : level >= 5 ? 'Знаток' : level >= 2 ? 'Завсегдатай' : 'Гость';
  return {level,title,progress:count % 10};
}
export type Result = { id:string; date:string; stake:bigint; net:bigint; payout:bigint };
export function historyFor(save: Save, game: Game): readonly Result[] {
  return game === 'roulette' ? save.rounds : isArcade(game)
    ? save.arcade.rounds.filter(row => row.game === game) : save[game].rounds;
}

// Keep earned badges even when older rounds fall out of the history window.
export function progress(save: Save, game?: Game): Club {
  const { club } = save;
  const played = new Set(club.played), earned = new Set(club.earned);
  let count = club.count;
  if (game) {
    played.add(game);
    count++;
  } else {
    count = 0;
    for (const {id} of gameTabs) {
      const n = historyFor(save,id).length;
      if (n) played.add(id);
      count += n;
    }
  }
  if (played.size >= 10) earned.add('regular');
  if (played.size === gameTabs.length) earned.add('explorer');
  const recent = <T,>(rows:T[]) => game ? rows.slice(0,1) : rows;
  if (recent(save.safe.rounds).some(r => r.payout && r.guesses.length === 1)) earned.add('locksmith');
  if (recent(save.videopoker.rounds).some(r => r.category === 'royal')) earned.add('royal');
  if (recent(save.treasure.rounds).some(r => r.opened.length - (r.payout ? 0 : 1) >= 10)) earned.add('gems');
  for (const r of recent(save.arcade.rounds)) {
    if (r.game === 'yacht' && r.payout === 12n * r.stake) earned.add('five');
    if (r.game === 'heist' && r.payout) earned.add('bank');
  }
  return {...club,count,played:[...played],earned:[...earned]};
}
