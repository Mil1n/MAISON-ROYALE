import { afterEach, describe, expect, it, vi } from 'vitest';
import { startBlackjack } from './blackjack';
import {
  addProfile, adjustProfileBalance, editProfile, findProfile, loadProfiles, parseProfileBook,
  persistProfiles, removeProfile, selectProfile, updateProfileSave,
} from './profiles';
import { initial, KEY, stringifySave } from './storage';

const details = { name: 'Анна', avatar: 'heart' } as const;
const makeBook = () => addProfile(parseProfileBook(null), 'anna', details, false);

function mockStorage(raw: string | null) {
  const values = new Map<string, string>(raw === null ? [] : [[KEY, raw]]);
  const setItem = vi.fn((key: string, value: string) => values.set(key, value));
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem });
  return { values, setItem };
}

afterEach(() => vi.unstubAllGlobals());

describe('local profile saves', () => {
  it('migrates the single save into the first profile and restores a reserved hand', () => {
    const deck = Array.from({ length: 52 }, (_, index) => index);
    const hand = startBlackjack(100n, deck).hand;
    expect(hand).not.toBeNull();
    const save = { ...initial(), activeGame: 'blackjack' as const, screen: 'table' as const, balance: 9876n,
      blackjack: { hand, rounds: [] } };
    const raw = stringifySave(save);
    const { values, setItem } = mockStorage(raw);
    const { book } = loadProfiles();
    const player = findProfile(book, book.activeId);
    expect(player).toEqual({ id: 'default', name: 'Игрок', avatar: 'rook', save });
    expect(setItem).not.toHaveBeenCalled();
    expect(persistProfiles(book, raw).status).toBe('saved');
    expect(parseProfileBook(values.get(KEY) ?? null)).toEqual(book);
  });

  it('recovers a legacy roulette payout once across migration and subsequent profile loads', () => {
    const pending = { id: 'pending', date: '2026-12-01T10:00:00.000Z', number: '00' as const,
      bets: [{ id: 'n:00', amount: 100n }], stake: 100n, payout: 3600n, net: 3500n };
    const raw = stringifySave({ ...initial(), balance: 9900n, pending });
    const { values } = mockStorage(raw);
    const book = loadProfiles().book;
    expect(findProfile(book, book.activeId).save).toMatchObject({ balance: 13500n, pending: null, rounds: [pending] });
    expect(persistProfiles(book, raw).status).toBe('saved');
    expect(parseProfileBook(values.get(KEY) ?? null)).toEqual(book);
  });

  it('switches between profiles without moving settings, bets, or history', () => {
    const book = makeBook();
    const player = findProfile(book, 'default');
    const save = { ...player.save, balance: 9900n, bets: [{ id: 'red', amount: 100n }], sound: false };
    const switched = selectProfile(updateProfileSave(book, player.id, save), 'anna');
    expect(findProfile(switched, 'anna').save).toMatchObject({ balance: 10000n, bets: [], sound: true, screen: 'lobby' });
    expect(findProfile(selectProfile(switched, 'default'), 'default').save).toEqual(save);
  });

  it('rejects broken active references and malformed saves in the envelope', () => {
    const { values } = mockStorage(null);
    persistProfiles(makeBook(), null);
    const raw = values.get(KEY)!;
    const wire = JSON.parse(raw);
    expect(() => parseProfileBook(JSON.stringify({ ...wire, activeId: 'missing' }))).toThrow();
    for (const change of [{ id: 'default' }, { name: 'Игрок' }, { avatar: 'toString' }, { save: {} }]) {
      const copy = structuredClone(wire);
      Object.assign(copy.profiles[1], change);
      expect(() => parseProfileBook(JSON.stringify(copy))).toThrow();
    }
  });

  it('leaves changes from another tab on disk when the caller has a stale snapshot', () => {
    const { values, setItem } = mockStorage(null);
    const book = makeBook();
    expect(persistProfiles(book, null).status).toBe('saved');
    const saved = values.get(KEY);
    expect(persistProfiles(selectProfile(book, 'anna'), null)).toEqual({ status: 'changed' });
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(values.get(KEY)).toBe(saved);
  });

  it('reports a quota error without altering the previously stored profile list', () => {
    const { values, setItem } = mockStorage(null);
    const book = makeBook();
    expect(persistProfiles(book, null).status).toBe('saved');
    const saved = values.get(KEY)!;
    setItem.mockImplementationOnce(() => { throw new Error('quota'); });
    expect(persistProfiles(removeProfile(book, 'anna'), saved)).toEqual({ status: 'unavailable' });
    expect(values.get(KEY)).toBe(saved);
  });
});

describe('local profile administration', () => {
  it('creates fresh profiles and edits names without overwriting an existing identity', () => {
    const book = makeBook();
    expect(() => addProfile(book, 'another', { ...details, name: ' АННА ' }, true)).toThrow('уже есть');
    expect(() => addProfile(book, 'anna', { ...details, name: 'Марк' }, true)).toThrow();
    const edited = editProfile(book, 'anna', { name: '  Анна   II ', avatar: 'star' });
    expect(findProfile(edited, 'anna')).toMatchObject({ name: 'Анна II', avatar: 'star', save: findProfile(book, 'anna').save });
    expect(addProfile(edited, 'mark', { name: 'Марк', avatar: 'spade' }, true).activeId).toBe('mark');
  });

  it('logs exact balance adjustments and does not debit chips reserved for a round', () => {
    const original = makeBook();
    const profile = findProfile(original, 'anna');
    const book = updateProfileSave(original, 'anna', { ...profile.save, balance: 9900n, bets: [{ id: 'red', amount: 100n }] });
    const huge = 10n ** 40n;
    const credited = adjustProfileBalance(book, 'anna', huge);
    const debited = adjustProfileBalance(credited, 'anna', -(huge + 9900n));
    const updated = findProfile(debited, 'anna').save;
    expect(updated.balance).toBe(0n);
    expect(updated.bets).toEqual(profile.save.bets.concat({ id: 'red', amount: 100n }));
    expect(updated.balanceHistory.map(({ kind, balance }) => [kind, balance])).toEqual([
      ['start', 10000n], ['admin', 10000n + huge], ['admin', 100n],
    ]);
    expect(findProfile(debited, 'default').save.balance).toBe(10000n);
    expect(() => adjustProfileBalance(debited, 'anna', -1n)).toThrow('доступный баланс');
  });

  it('selects a remaining profile after deletion and keeps at least one profile', () => {
    const book = selectProfile(makeBook(), 'anna');
    const remaining = removeProfile(book, 'anna');
    expect(remaining.activeId).toBe('default');
    expect(remaining.profiles).toEqual([findProfile(book, 'default')]);
    expect(() => removeProfile(remaining, 'default')).toThrow('хотя бы один');
  });
});
