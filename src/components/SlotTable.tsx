import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import { History, RotateCw } from 'lucide-react';
import { money, parseMoneyInput } from '../game';
import {
  isSlotStake, slotSymbolAt, SLOT_CHERRY_PAIR_RETURN, SLOT_RTP, SLOT_STRIP, SLOT_SYMBOLS,
  type SlotRound, type SlotStops, type SlotSymbol,
} from '../slots';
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
const reelTimings = [860, 1170, 1490] as const;
const presets = [20n, 100n, 500n, 1000n];
const paySymbols = ['crown', 'diamond', 'bell', 'lemon', 'cherry'] as const;
const signed = (chips: bigint) => `${chips > 0n ? '+' : ''}${money(chips)}`;
const outcomeClass = (chips: bigint) => chips > 0n ? 'positive' : chips < 0n ? 'negative' : '';

function SymbolIcon({ symbol }: { symbol: SlotSymbol }) {
  return <span aria-hidden="true" className={`slots-symbol slots-symbol--${symbol}`} />;
}

function Reel({ from, to, duration }: { from: number; to: number; duration: number }) {
  const spinning = duration > 0;
  // Scroll a full strip plus the forward distance from the old to the new stop.
  const steps = spinning ? SLOT_STRIP.length + (to - from + SLOT_STRIP.length) % SLOT_STRIP.length : 0;
  const start = spinning ? from : to;
  const style = spinning ? { '--slot-travel': -steps, '--slot-duration': `${duration}ms` } as CSSProperties : undefined;
  return (
    <div className="slots-reel">
      <div className={`slots-strip ${spinning ? 'slots-strip--spinning' : ''}`} style={style}>
        {Array.from({ length: steps + 3 }, (_, offset) => (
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
  const [amount, setAmount] = useState('100');
  const [error, setError] = useState('');
  const pending = rounds[0]?.id === revealId ? rounds[0] : null;
  const visibleRounds = pending ? rounds.slice(1) : rounds;
  const latest = visibleRounds[0];
  const spinning = pending !== null;
  const controlsDisabled = disabled || spinning;
  const parsedAmount = parseMoneyInput(amount);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(
      () => onRoundRevealed(pending),
      reduced ? 0 : reelTimings[2] * durationScale + 40,
    );
    return () => clearTimeout(timer);
  }, [pending, reduced, durationScale, onRoundRevealed]);

  function chooseAmount(value: string) {
    setAmount(value);
    setError('');
  }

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
  if (spinning) status = 'Барабаны вращаются…';
  else if (latest) status = latest.net > 0n ? 'Выигрыш' : latest.net === 0n ? 'Ставка возвращена' : 'Без выплаты';

  return (
    <div className="slots-game">
      <div className="slots-layout">
        <section className="slots-machine" aria-label="Игровой автомат">
          <div className="slots-machine-body">
            <div className={`slots-reel-deck ${!spinning && latest?.payout ? 'slots-reel-deck--paid' : ''}`}>
              <div className="slots-reels" role="img" aria-label={spinning ? status : `Средний ряд: ${centerLine}`}>
                {reelTimings.map((timing, index) => (
                  <Reel
                    key={`${revealId ?? 'stopped'}-${index}`}
                    from={previous[index]}
                    to={stops[index]}
                    duration={spinning && !reduced ? timing * durationScale : 0}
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
          <form className="slots-controls" onSubmit={submit} noValidate>
            <label htmlFor="slot-stake">Ставка, фишек</label>
            <input
              autoComplete="off" disabled={controlsDisabled} id="slot-stake" inputMode="numeric"
              aria-describedby={error ? 'slot-stake-error' : undefined} aria-invalid={Boolean(error)}
              type="text" value={amount} onChange={event => chooseAmount(event.target.value)}
            />
            <button type="submit" className="slots-spin" aria-disabled={controlsDisabled}>
              <RotateCw aria-hidden="true" size={19} /> {spinning ? 'Вращение…' : 'Крутить'}
            </button>
            <div className="slots-presets">
              {presets.map(preset => (
                <button
                  key={preset.toString()} type="button" disabled={controlsDisabled}
                  aria-pressed={parsedAmount === preset} onClick={() => chooseAmount(preset.toString())}
                >{money(preset)}</button>
              ))}
            </div>
            {error && <p className="slots-error" id="slot-stake-error" role="alert">{error}</p>}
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
