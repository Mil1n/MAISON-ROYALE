import { memo, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { money, parseMoneyInput } from '../game';
import {
  PLINKO_COUNTS, PLINKO_MULTIPLIERS, PLINKO_ROWS, plinkoTotals,
  type PlinkoBatch, type PlinkoRound, type PlinkoStep,
} from '../plinko';
import { MiniGameHistory } from './MiniGameControls';
import { StakeControls } from './StakeControls';
import { StakePicker, type StakeSelection } from './StakePicker';
import '../miniGames.css';

const pocketWidth = 100 / PLINKO_MULTIPLIERS.length;
const startHeight = 3;
const endHeight = 97;
const rowHeight = (row: number) => 12 + row * 10.6;
const pocketCenter = (index: number) => (index + 0.5) * pocketWidth;
const pegs = Array.from({ length: PLINKO_ROWS }, (_, row) =>
  Array.from({ length: row + 1 }, (_, peg) => ({
    left: `${50 + (peg - row / 2) * pocketWidth}%`,
    top: `${rowHeight(row)}%`,
  })),
).flat();
const dropSeconds = 1.65;
const plural = new Intl.PluralRules('ru');

function chipAmount(amount: bigint) {
  const form = plural.select(Number(amount % 100n));
  return `${money(amount)} ${form === 'one' ? 'фишка' : form === 'few' ? 'фишки' : 'фишек'}`;
}

function flight(path: readonly PlinkoStep[], spread: number) {
  let x = 50;
  const left = [`${x + spread * pocketWidth * .6}%`], top = [`${startHeight}%`];
  for (const [row, direction] of path.entries()) {
    const y = rowHeight(row) - 2;
    left.push(`${x}%`);
    top.push(`${y}%`);
    x += (direction - 0.5) * pocketWidth;
    const nextHeight = row + 1 < PLINKO_ROWS ? rowHeight(row + 1) - 2 : endHeight;
    left.push(`${x + spread * .9}%`);
    top.push(`${y + (nextHeight - y) * .28}%`);
  }
  left.push(`${x}%`);
  top.push(`${endHeight}%`);
  return { left, top };
}

type Props = {
  balance: bigint;
  rounds: readonly PlinkoRound[];
  pending: readonly PlinkoBatch[];
  lastDrop: PlinkoBatch | null;
  durationScale: number;
  onDrop: (stake: bigint, count: number) => void;
  onLanded: (batch: PlinkoBatch) => void;
};

type FlightProps = { batch: PlinkoBatch; duration: number; onLanded: Props['onLanded'] };

// Keep each click's animation and timer independent of subsequent clicks and stake edits.
const FallingBalls = memo(function FallingBalls({ batch, duration, onLanded }: FlightProps) {
  useEffect(() => {
    const timer = setTimeout(() => onLanded(batch), duration ? duration * 1000 + 30 : 0);
    return () => clearTimeout(timer);
  }, [batch, duration, onLanded]);

  if (!duration) return null;
  return <>{batch.map((round, index) => {
    const spread = batch.length === 1 ? 0 : 2 * index / (batch.length - 1) - 1;
    const delay = index * Math.min(.06, duration * .23 / batch.length);
    const path = flight(round.path, spread);
    return <motion.span key={round.id} className="plinko-ball" data-tint={index % 3}
      initial={{ left: path.left[0], top: path.top[0] }} animate={path}
      transition={{ delay, duration: duration - delay, ease: 'linear' }}/>;
  })}</>;
});

function PlinkoStake({ balance, onDrop }: Pick<Props, 'balance' | 'onDrop'>) {
  const [count, setCount] = useState<number>(1);
  const [selected, setSelected] = useState<StakeSelection>({ mode: 'chip', value: '100' });
  const maximum = balance / BigInt(count);
  const selection = selected.mode === 'allin' ? { ...selected, value: maximum.toString() } : selected;
  const stake = parseMoneyInput(selection.value);
  const cost = (stake ?? 0n) * BigInt(count);
  const error = cost > balance || (selected.mode === 'allin' && !maximum)
    ? 'Недостаточно фишек на все шарики.'
    : !stake ? 'Введите целую ставку от 1 фишки.' : '';

  return <form className="plinko-stake" onSubmit={event => {
    event.preventDefault();
    if (stake && !error) onDrop(stake, count);
  }}>
    <StakeControls options={
      <StakePicker balance={maximum} selection={selection} onChange={setSelected}
        label="СТАВКА НА ОДИН ШАРИК" allInHint={count > 1 ? 'Поровну' : undefined}
        hint={error ? undefined : 'От 1 фишки'} error={error}/>
    }>
      <span className="plinko-count-label">Шариков за бросок</span>
      <div className="plinko-count" role="group" aria-label="Шариков за бросок">
        {PLINKO_COUNTS.map(n => <button key={n} type="button" aria-pressed={count === n}
          onClick={() => setCount(n)}>{n}</button>)}
      </div>
      <span className="stake-detail" aria-live="polite">{count} × {money(stake ?? 0n)} = <b>{chipAmount(cost)}</b></span>
      <button type="submit" className="spin-button" disabled={Boolean(error)}>
        <ArrowDown size={18} aria-hidden="true"/>
        {count === 1 ? 'Бросить шарик' : `Бросить ${count} ${count < 5 ? 'шарика' : 'шариков'}`}
      </button>
    </StakeControls>
  </form>;
}

export function PlinkoTable({ balance, rounds, pending, lastDrop, durationScale, onDrop, onLanded }: Props) {
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : dropSeconds * durationScale;
  const flying = pending.reduce((total, batch) => total + batch.length, 0);
  const latest = rounds[0];
  const landed = latest && lastDrop?.at(-1) === latest ? lastDrop : rounds.slice(0, 1);
  const { stake, payout, net } = plinkoTotals(landed);
  const hits = PLINKO_MULTIPLIERS.map(() => 0);
  for (const round of landed) hits[round.pocket]++;

  return (
    <div className="mini-game">
      <div className="mini-layout">
        <section className="mini-table" aria-label="Стол Плинко">
          <div className="plinko-board">
            <div className="plinko-field" aria-hidden="true">
              {pegs.map((style, peg) => <span className="plinko-peg" key={peg} style={style} />)}
              {pending.map(batch => <FallingBalls key={batch[0].id} batch={batch} duration={duration} onLanded={onLanded}/>)}
              {!flying && landed.length <= 1 && <span className="plinko-ball" style={{
                left: `${latest ? pocketCenter(latest.pocket) : 50}%`,
                top: `${latest ? endHeight : startHeight}%`,
              }}/>}
            </div>
            <ol className="plinko-pockets" aria-label="Множители карманов слева направо">
              {PLINKO_MULTIPLIERS.map((multiplier, index) => (
                <li key={index} data-multiplier={multiplier} data-hit={hits[index] > 0}
                  aria-label={`Карман ${index + 1}, множитель ${multiplier}, попаданий в последнем броске ${hits[index]}`}>
                  {landed.length > 1 && hits[index] > 0 && <span key={latest.id} className="plinko-hit">{hits[index]}</span>}
                  {multiplier}×
                </li>
              ))}
            </ol>
          </div>
          <div className="plinko-summary" role="status">
            <div>В полёте<b>{flying}</b></div>
            <div>{latest ? <>
              {landed.length === 1 ? `Карман ${latest.pocket + 1} · ${PLINKO_MULTIPLIERS[latest.pocket]}×` : `Последний бросок · ${landed.length}\u00a0шт.`}
              <b>Ставка {money(stake)} · Возврат&nbsp;{money(payout)}</b>
            </> : flying ? 'Можно бросать ещё' : 'Выберите ставку и число шариков'}</div>
            <div>Итог<b className={net > 0n ? 'positive' : net < 0n ? 'negative' : ''}>
              {latest ? `${net > 0n ? '+' : ''}${money(net)}` : '—'}
            </b></div>
          </div>
          <PlinkoStake balance={balance} onDrop={onDrop}/>
        </section>
        <aside className="mini-guide" aria-label="Выплаты Плинко">
          <h2>Выплаты</h2>
          <dl>
            <div><dt>Крайние карманы</dt><dd>20×</dd></div>
            <div><dt>Ближе к краю</dt><dd>6× или 2×</dd></div>
            <div><dt>Три в центре</dt><dd>0×</dd></div>
          </dl>
          <p>Можно бросать снова, пока шарики падают. У каждого своя ставка и независимый путь через {PLINKO_ROWS} рядов.</p>
          <p>Цифры над карманами показывают, сколько шариков попало туда в последнем броске. Множитель включает ставку.</p>
        </aside>
      </div>
      <MiniGameHistory label="История Плинко" rounds={rounds} limit={50}
        result={round => `Карман ${round.pocket + 1} · ${PLINKO_MULTIPLIERS[round.pocket]}×`} />
    </div>
  );
}
