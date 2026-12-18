import { initial, KEY, parseSaveValue, recordBalance, recover, type Save } from './storage';

export const PROFILE_AVATARS = {
  rook: { symbol: '♜', label: 'Ладья' },
  spade: { symbol: '♠', label: 'Пика' },
  heart: { symbol: '♥', label: 'Черви' },
  diamond: { symbol: '♦', label: 'Бубны' },
  club: { symbol: '♣', label: 'Трефы' },
  star: { symbol: '✦', label: 'Звезда' },
} as const;
export const PROFILE_NAME_LIMIT = 32;
export type ProfileAvatar = keyof typeof PROFILE_AVATARS;
export type ProfileDetails = { name: string; avatar: ProfileAvatar };
export type PlayerProfile = ProfileDetails & { id: string; save: Save };
export type ProfileBook = {
  format: 'maison-royale-profiles';
  version: 1;
  activeId: string;
  profiles: PlayerProfile[];
};

const FORMAT = 'maison-royale-profiles';
const DEFAULT_ID = 'default';
const PROFILE_ID = /^[a-z0-9-]{1,64}$/;
const freshSave = (): Save => ({ ...initial(), screen: 'lobby' });
const initialBook = (save: Save = freshSave()): ProfileBook => ({
  format: FORMAT,
  version: 1,
  activeId: DEFAULT_ID,
  profiles: [{ id: DEFAULT_ID, name: 'Игрок', avatar: 'rook', save }],
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function profileName(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Введите имя профиля.');
  const name = value.trim().replace(/\s+/gu, ' ').normalize('NFC');
  if (!name || name.length > PROFILE_NAME_LIMIT) {
    throw new Error(`Введите от 1 до ${PROFILE_NAME_LIMIT} символов в имени.`);
  }
  return name;
}

function isAvatar(value: unknown): value is ProfileAvatar {
  return typeof value === 'string' && Object.hasOwn(PROFILE_AVATARS, value);
}

const nameKey = (name: string) => name.toLocaleLowerCase('ru-RU');

export function parseProfileBook(raw: string | null): ProfileBook {
  if (raw === null) return initialBook();
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || value.format !== FORMAT) return initialBook(recover(parseSaveValue(value)));
  if (value.version !== 1 || typeof value.activeId !== 'string' || !Array.isArray(value.profiles)) {
    throw new Error('Некорректный формат профилей.');
  }
  const profiles = value.profiles.map((profile: unknown): PlayerProfile => {
    if (!isRecord(profile) || typeof profile.id !== 'string' || !PROFILE_ID.test(profile.id) || !isAvatar(profile.avatar)) {
      throw new Error('Некорректный профиль.');
    }
    return { id: profile.id, name: profileName(profile.name), avatar: profile.avatar, save: recover(parseSaveValue(profile.save)) };
  });
  const ids = new Set(profiles.map(profile => profile.id));
  const names = new Set(profiles.map(profile => nameKey(profile.name)));
  if (!ids.has(value.activeId) || ids.size !== profiles.length || names.size !== profiles.length) {
    throw new Error('Некорректный список профилей.');
  }
  return { format: FORMAT, version: 1, activeId: value.activeId, profiles };
}

export function loadProfiles(): { book: ProfileBook; raw: string | null; warning: string; damaged: string | null } {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    return { book: parseProfileBook(raw), raw, warning: '', damaged:null };
  } catch {
    return {
      book: initialBook(),
      raw, damaged:raw,
      warning: 'Не удалось прочитать сохранение. Сейчас открыт временный профиль с начальным балансом.',
    };
  }
}

type WriteResult = { status: 'saved'; raw: string } | { status: 'changed' | 'unavailable' };
export function persistProfiles(book: ProfileBook, previousRaw: string | null): WriteResult {
  try {
    if (localStorage.getItem(KEY) !== previousRaw) return { status: 'changed' };
    const raw = serializeBook(book);
    localStorage.setItem(KEY, raw);
    return { status: 'saved', raw };
  } catch {
    return { status: 'unavailable' };
  }
}

export function findProfile(book: ProfileBook, id: string): PlayerProfile {
  const profile = book.profiles.find(entry => entry.id === id);
  if (!profile) throw new Error('Профиль не найден.');
  return profile;
}

function detailsFor(book: ProfileBook, details: ProfileDetails, currentId?: string): ProfileDetails {
  const name = profileName(details.name);
  if (!isAvatar(details.avatar)) throw new Error('Выберите аватар из списка.');
  if (book.profiles.some(profile => profile.id !== currentId && nameKey(profile.name) === nameKey(name))) {
    throw new Error('Профиль с таким именем уже есть.');
  }
  return { name, avatar: details.avatar };
}

export function addProfile(book: ProfileBook, id: string, details: ProfileDetails, activate: boolean): ProfileBook {
  if (!PROFILE_ID.test(id) || book.profiles.some(profile => profile.id === id)) throw new Error('Не удалось создать профиль. Попробуйте снова.');
  const profile = { id, ...detailsFor(book, details), save: freshSave() };
  return { ...book, activeId: activate ? id : book.activeId, profiles: [...book.profiles, profile] };
}

function updateProfile(book: ProfileBook, id: string, change: (profile: PlayerProfile) => PlayerProfile): ProfileBook {
  const profile = findProfile(book, id);
  const updated = change(profile);
  return { ...book, profiles: book.profiles.map(entry => entry.id === id ? updated : entry) };
}

export function editProfile(book: ProfileBook, id: string, details: ProfileDetails): ProfileBook {
  return updateProfile(book, id, profile => ({ ...profile, ...detailsFor(book, details, id) }));
}

export function selectProfile(book: ProfileBook, id: string): ProfileBook {
  return { ...book, activeId: findProfile(book, id).id };
}

export function updateProfileSave(book: ProfileBook, id: string, save: Save): ProfileBook {
  return updateProfile(book, id, profile => ({ ...profile, save }));
}

export function adjustProfileBalance(book: ProfileBook, id: string, delta: bigint): ProfileBook {
  const { save } = findProfile(book, id);
  if (!delta) throw new Error('Введите положительную целую сумму.');
  const balance = save.balance + delta;
  if (balance < 0n) throw new Error('Сумма превышает доступный баланс.');
  return updateProfileSave(book, id, recordBalance(save, { ...save, balance }, 'admin'));
}

export function removeProfile(book: ProfileBook, id: string): ProfileBook {
  findProfile(book, id);
  if (book.profiles.length === 1) throw new Error('В зале должен остаться хотя бы один профиль.');
  const profiles = book.profiles.filter(profile => profile.id !== id);
  const activeId = book.activeId === id ? profiles[0].id : book.activeId;
  return { ...book, activeId, profiles };
}

export function serializeBook(book:ProfileBook) {
  return JSON.stringify(book, (_key,value:unknown)=>typeof value==='bigint'?value.toString():value);
}

/** Explicit, reversible via backup. Keep open games, wallet, cosmetics and earned badges. */
export function compactBook(book:ProfileBook):ProfileBook {
  return {...book,profiles:book.profiles.map(profile=>{
    const save = {...profile.save};
    for (const id of ['dice','slots','blackjack','holdem','baccarat','videopoker','plinko','safe','treasure'] as const) {
      const current = save[id];
      Object.assign(save,{[id]:{...current,rounds:current.rounds.slice(0,100)}});
    }
    save.rounds = save.rounds.slice(0,100);
    save.arcade = {...save.arcade,rounds:save.arcade.rounds.slice(0,100)};
    save.balanceHistory = save.balanceHistory.slice(-100);
    return {...profile,save};
  })};
}
