import { StakePicker, type StakeSelection } from './StakePicker';
import { StakeControls } from './StakeControls';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import { History, RotateCw } from 'lucide-react';
import { money, parseMoneyInput } from '../game';
import {
  isSlotStake, slotSymbolAt, SLOT_CHERRY_PAIR_RETURN, SLOT_RTP, SLOT_STRIP, SLOT_SYMBOLS,
  type SlotRound, type SlotStops, type SlotSymbol,
} from '../slots';
import { reelTimings, reelTravel, revealDelay, remainingRevealTime } from '../reelPresentation';
import '../slots.css';

type Props = {
  balance: bigint;
  rounds: SlotRound[];
  disabled: boolean;
  durationScale: number;
  revealId: string | null;
  onSpin: (stake: bigint) => void;
  onRoundRevealed: (round: SlotRound) => void;
};

const initialStops: SlotStops = [10, 4, 0];
const paySymbols = ['crown', 'diamond', 'bell', 'lemon', 'cherry'] as const;
const signed = (chips: bigint) => `${chips > 0n ? '+' : ''}${money(chips)}`;
const outcomeClass = (chips: bigint) => chips > 0n ? 'positive' : chips < 0n ? 'negative' : '';

function SymbolIcon({ symbol }: { symbol: SlotSymbol }) {
  return <span aria-hidden="true" className={`slots-symbol slots-symbol--${symbol}`} />;
}

function Reel({ from, to, duration }: { from: number; to: number; duration: number }) {
  const spinning = duration > 0;
  // Scroll a full strip plus the forward distance from the old to the new stop.
  const travel = spinning ? reelTravel(from, to, SLOT_STRIP.length) : null;
  const start = spinning ? from : to;
  const style = travel ? { '--slot-offset': travel.offset, '--slot-duration': `${duration}ms` } as CSSProperties : undefined;
  return (
    <div className="slots-reel">
      <div className={`slots-strip ${spinning ? 'slots-strip--spinning' : ''}`} style={style}>
        {Array.from({ length: travel?.rows ?? 3 }, (_, offset) => (
          <div className="slots-reel-cell" key={offset}>
            <SymbolIcon symbol={slotSymbolAt(start + offset - 1)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function SlotPaytable() {
  return (
    <aside className="slots-paytable" aria-labelledby="slot-paytable-title">
      <h2 id="slot-paytable-title">Таблица выплат</h2>
      <p>Учитывается только средний ряд.</p>
      <ul>
        {paySymbols.map(symbol => (
          <li key={symbol}>
            <SymbolIcon symbol={symbol} />
            <span>3 × {SLOT_SYMBOLS[symbol].label.toLowerCase()}</span>
            <strong>{SLOT_SYMBOLS[symbol].multiplier}×</strong>
          </li>
        ))}
        <li>
          <SymbolIcon symbol="cherry" />
          <span>2 × вишни</span>
          <strong>{SLOT_CHERRY_PAIR_RETURN}×</strong>
        </li>
      </ul>
      <div className="slots-paytable-note">
        <span>Множители включают ставку.</span>
        <span>Теоретический возврат <strong>{SLOT_RTP}%</strong></span>
      </div>
    </aside>
  );
}

export function SlotTable({ balance, rounds, disabled, durationScale, revealId, onSpin, onRoundRevealed }: Props) {
  const reduced = useReducedMotion();
  const [selection, setSelection] = useState<StakeSelection>({ mode: 'chip', value: '100' });
  const [error, setError] = useState('');
  const pending = rounds[0]?.id === revealId ? rounds[0] : null;
  const visibleRounds = pending ? rounds.slice(1) : rounds;
  const latest = visibleRounds[0];
  const spinning = pending !== null;
  const controlsDisabled = disabled || spinning;
  const parsedAmount = parseMoneyInput(selection.value);

  const pendingRef = useRef(pending);
  const callbackRef = useRef(onRoundRevealed);
  const revealRef = useRef<{ id: string; deadline: number; completed: boolean } | null>(null);
  const pendingId = pending?.id ?? null;
  const reduceMotion = Boolean(reduced);

  // The committed round can be reconstructed by parent renders; its identity,
  // not object identity or an unstable callback, owns the presentation timer.
  useEffect(() => { pendingRef.current = pending; callbackRef.current = onRoundRevealed; }, [pending, onRoundRevealed]);
  useEffect(() => {
    if (!pendingId) { revealRef.current = null; return; }
    let record = revealRef.current;
    if (record?.id !== pendingId) {
      record = { id: pendingId, deadline: Date.now() + revealDelay(durationScale, reduceMotion), completed: false };
      revealRef.current = record;
    }
    const current = record;
    // Switching to reduced motion while the visual is running should reveal
    // the same persisted result; do not extend any existing deadline.
    if (reduceMotion) current.deadline = Math.min(current.deadline, Date.now());
    let timer: ReturnType<typeof setTimeout> | undefined;
    function finishWhenDue() {
      if (timer !== undefined) clearTimeout(timer);
      if (current.completed || revealRef.current !== current) return;
      const delay = remainingRevealTime(current.deadline, Date.now());
      if (delay > 0) { timer = setTimeout(finishWhenDue, delay); return; }
      const round = pendingRef.current;
      if (round?.id !== current.id) return;
      current.completed = true;
      callbackRef.current(round);
    }
    // Timers can be throttled while an iframe/tab is backgrounded. Recheck
    // elapsed wall time on return instead of waiting for animationend.
    timer = setTimeout(finishWhenDue, remainingRevealTime(current.deadline, Date.now()));
    document.addEventListener('visibilitychange', finishWhenDue);
    window.addEventListener('pageshow', finishWhenDue);
    window.addEventListener('focus', finishWhenDue);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener('visibilitychange', finishWhenDue);
      window.removeEventListener('pageshow', finishWhenDue);
      window.removeEventListener('focus', finishWhenDue);
    };
  }, [pendingId, reduceMotion, durationScale]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (controlsDisabled) return;
    if (!isSlotStake(parsedAmount)) {
      setError('Введите целую сумму от 1 фишки.');
      return;
    }
    if (parsedAmount > balance) {
      setError('Недостаточно фишек для этой ставки.');
      return;
    }
    setError('');
    onSpin(parsedAmount);
  }

  const previous = latest?.stops ?? initialStops;
  const stops = pending?.stops ?? previous;
  const centerLine = stops.map(stop => SLOT_SYMBOLS[slotSymbolAt(stop)].label).join(', ');
  let status = 'Сделайте ставку';
  if (spinning) status = reduceMotion ? 'Показываем результат…' : 'Барабаны вращаются…';
  else if (latest) status = latest.net > 0n ? 'Выигрыш' : latest.net === 0n ? 'Ставка возвращена' : 'Без выплаты';

  return (
    <div className="slots-game">
      <div className="slots-layout">
        <section className="slots-machine" aria-label="Игровой автомат">
          <div className="slots-machine-body">
            <div className={`slots-reel-deck ${!spinning && latest?.payout ? 'slots-reel-deck--paid' : ''}`}>
              <div className="slots-reels" role="img" aria-busy={spinning} aria-label={spinning ? status : `Средний ряд: ${centerLine}`}>
                {reelTimings.map((timing, index) => (
                  <Reel
                    key={`${revealId ?? 'stopped'}-${index}`}
                    from={previous[index]}
                    to={stops[index]}
                    duration={spinning && !reduceMotion ? timing * durationScale : 0}
                  />
                ))}
              </div>
            </div>
            <div className="slots-readout" role="status">
              <span>{status}</span>
              {!spinning && latest && (
                <>
                  <strong className={outcomeClass(latest.net)}>{signed(latest.net)} <small>фишек</small></strong>
                  <span className="slots-receipt">Ставка {money(latest.stake)} · Возврат {money(latest.payout)}</span>
                </>
              )}
            </div>
          </div>
          <form onSubmit={submit} noValidate>
            <StakeControls options={
              <StakePicker selection={selection} balance={balance} onChange={next => { setSelection(next); setError(''); }}
                error={error} disabled={controlsDisabled} extraChip={20n} hint="От 1 фишки"/>
            }>
              <button type="submit" className="slots-spin" aria-disabled={controlsDisabled}>
                <RotateCw aria-hidden="true" size={19} /> {spinning ? 'Вращение…' : 'Крутить'}
              </button>
            </StakeControls>
          </form>
        </section>
        <SlotPaytable />
      </div>
      <details className="slots-history">
        <summary><History aria-hidden="true" size={17} /> История слотов</summary>
        {visibleRounds.length ? (
          <div className="slots-history-scroll">
            <table>
              <thead><tr><th>Время</th><th>Комбинация</th><th>Ставка</th><th>Возврат</th><th>Итог</th></tr></thead>
              <tbody>
                {visibleRounds.slice(0, 10).map(round => (
                  <tr key={round.id}>
                    <td>{new Date(round.date).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                    <td><div className="slots-history-line" role="img" aria-label={round.stops.map(stop => SLOT_SYMBOLS[slotSymbolAt(stop)].label).join(', ')}>
                      {round.stops.map((stop, index) => <SymbolIcon key={index} symbol={slotSymbolAt(stop)} />)}
                    </div></td>
                    <td>{money(round.stake)}</td>
                    <td>{money(round.payout)}</td>
                    <td className={outcomeClass(round.net)}>{signed(round.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p>После первого вращения здесь появится результат.</p>}
      </details>
    </div>
  );
}
