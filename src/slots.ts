import { randomIndex, type Money } from './game';

export const SLOT_SYMBOLS = {
  cherry: { label: 'Вишни', multiplier: 5 },
  lemon: { label: 'Лимоны', multiplier: 10 },
  bell: { label: 'Колокола', multiplier: 25 },
  diamond: { label: 'Бриллианты', multiplier: 50 },
  crown: { label: 'Короны', multiplier: 150 },
} as const;

export type SlotSymbol = keyof typeof SLOT_SYMBOLS;
export type SlotStops = readonly [number, number, number];
export type SlotRound = {
  id: string;
  date: string;
  stake: Money;
  stops: SlotStops;
  payout: Money;
  net: Money;
};

// Each reel uses this strip and picks an independent, uniformly random stop.
// The strip order and paytable define the stored rounds in save version 6.
export const SLOT_STRIP = [
  'cherry', 'lemon', 'bell', 'cherry', 'diamond',
  'lemon', 'cherry', 'bell', 'lemon', 'cherry',
  'crown', 'lemon', 'diamond', 'cherry', 'bell',
] as const satisfies readonly SlotSymbol[];

export const SLOT_CHERRY_PAIR_RETURN = 1;
export const SLOT_RTP = 96;

export const isSlotStake = (stake: unknown): stake is Money => typeof stake === 'bigint' && stake > 0n;

export function validSlotStops(value: unknown): value is SlotStops {
  return Array.isArray(value) && value.length === 3 && Array.from(value).every(stop =>
    typeof stop === 'number' && Number.isInteger(stop) && stop >= 0 && stop < SLOT_STRIP.length
  );
}

export function slotSymbolAt(index: number): SlotSymbol {
  return SLOT_STRIP[(index % SLOT_STRIP.length + SLOT_STRIP.length) % SLOT_STRIP.length];
}

export function evaluateSlots(stake: Money, stops: SlotStops): Pick<SlotRound, 'payout' | 'net'> {
  if (!isSlotStake(stake) || !validSlotStops(stops)) throw new RangeError('Некорректная ставка или остановки барабанов.');
  const [first, second, third] = stops.map(slotSymbolAt);
  const multiplier = first === second && second === third
    ? SLOT_SYMBOLS[first].multiplier
    : [first, second, third].filter(symbol => symbol === 'cherry').length === 2 ? SLOT_CHERRY_PAIR_RETURN : 0;
  const payout = stake * BigInt(multiplier);
  return { payout, net: payout - stake };
}

export function playSlots(stake: Money): SlotRound {
  const stops: SlotStops = [
    randomIndex(SLOT_STRIP.length), randomIndex(SLOT_STRIP.length), randomIndex(SLOT_STRIP.length),
  ];
  return { id: crypto.randomUUID(), date: new Date().toISOString(), stake, stops, ...evaluateSlots(stake, stops) };
}
