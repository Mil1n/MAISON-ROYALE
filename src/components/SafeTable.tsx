import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowLeftRight, Check, Delete, LockKeyhole, LockKeyholeOpen, Trophy, X } from 'lucide-react';
import { money } from '../game';
import { SAFE_DIGITS, SAFE_RETURNS, safeClues, type SafeHand, type SafeRound } from '../vault';
import { MiniGameHistory, MiniGameStake } from './MiniGameControls';
import '../vault.css';

const clues = {
  exact: { icon: Check, text: 'На месте' },
  misplaced: { icon: ArrowLeftRight, text: 'В другом месте' },
  absent: { icon: X, text: 'Нет в коде' },
};

type Props = {
  balance: bigint;
  hand: SafeHand | null;
  rounds: readonly SafeRound[];
  durationScale: number;
  onStart: (stake: bigint) => void;
  onGuess: (guess: string) => void;
};

function Dial({ unlocked }: { unlocked: boolean }) {
  const Lock = unlocked ? LockKeyholeOpen : LockKeyhole;
  return <div className="safe-dial" data-unlocked={unlocked} aria-hidden="true">
    <svg viewBox="0 0 200 200">
      {Array.from({ length: 100 }, (_, i) => <g key={i} transform={`rotate(${i * 3.6} 100 100)`}>
        <path d={i % 5 === 0 ? 'M100 6v11' : 'M100 6v5'} strokeWidth={i % 5 === 0 ? 2 : 1} />
        {i % 10 === 0 && <text x="100" y="31" textAnchor="middle">{i}</text>}
      </g>)}
    </svg>
    <div><Lock size="40%" /></div>
  </div>;
}

function CodePanel({ hand, onGuess }: Pick<Props, 'onGuess'> & { hand: SafeHand }) {
  const [draft, setDraft] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const attempt = hand.guesses.length;
  const repeated = hand.guesses.includes(draft);
  const ready = draft.length === 3 && !repeated;
  const feedback = hand.guesses.map(guess => safeClues(hand.code, guess));

  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);

  function addDigit(digit: string) {
    panel.current?.focus({ preventScroll: true });
    setDraft(current => current.length < 3 && !current.includes(digit) ? current + digit : current);
  }
  function erase() {
    panel.current?.focus({ preventScroll: true });
    setDraft(current => current.slice(0, -1));
  }
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[1-9]$/.test(event.key)) {
      addDigit(event.key);
    } else if (event.key === 'Backspace') {
      erase();
    } else if (event.key === 'Enter' && event.target === event.currentTarget) {
      if (ready && !event.repeat) onGuess(draft);
    } else return;
    event.preventDefault();
  }

  return <div className="safe-panel" tabIndex={-1} ref={panel} onKeyDown={keyboard}
    role="group" aria-label="Введите три разные цифры от 1 до 9">
    <div className="vault-heading" role="status">
      {repeated ? 'Этот код уже проверяли' : `Попытка ${attempt + 1} из ${SAFE_RETURNS.length} · Ставка ${money(hand.stake)}`}
    </div>
    <div className="safe-console">
      <ol className="safe-rows" aria-label="Попытки и множители">
        {SAFE_RETURNS.map((factor, row) => {
          const active = row === attempt;
          const digits = active ? draft : hand.guesses[row];
          return <li key={row} aria-current={active ? 'step' : undefined}>
            {[0, 1, 2].map(position => {
              const clue = feedback[row]?.[position];
              const Icon = clue && clues[clue].icon;
              return <span key={position} className="safe-digit" data-clue={clue}>
                {digits?.[position] ?? '·'}
                {Icon && <><Icon aria-hidden="true" /><span className="sr-only">{clues[clue].text}</span></>}
              </span>;
            })}
            <b>{factor}×</b>
          </li>;
        })}
      </ol>
      <div className="safe-keys">
        {[...SAFE_DIGITS].map(digit => {
          const seen = hand.guesses.map((guess, row) => feedback[row][guess.indexOf(digit)]);
          const hint = seen.includes('exact') ? 'exact' : seen.find(Boolean);
          return <button type="button" key={digit} data-clue={hint}
            aria-label={`Цифра ${digit}${hint ? ', ' + clues[hint].text : ''}`}
            disabled={draft.includes(digit) || draft.length === 3} onClick={() => addDigit(digit)}>{digit}</button>;
        })}
        <button type="button" disabled={!draft} aria-label="Стереть последнюю цифру" onClick={erase}><Delete size={19}/></button>
        <button type="button" className="safe-check" disabled={!ready} onClick={() => onGuess(draft)}>Проверить</button>
      </div>
    </div>
    <div className="safe-legend">
      {Object.entries(clues).map(([name, { icon: Icon, text }]) =>
        <span key={name} data-clue={name}><Icon aria-hidden="true" size={15}/>{text}</span>)}
    </div>
  </div>;
}

export function SafeTable({ balance, hand, rounds, durationScale, onStart, onGuess }: Props) {
  const latest = rounds[0];
  const unlocked = Boolean(latest?.payout);
  const best = rounds.reduce((record, round) =>
    round.payout && round.guesses.length < record ? round.guesses.length : record, Infinity);
  return <div className="mini-game vault-game" style={{ '--vault-speed': durationScale } as CSSProperties}>
    <div className="mini-layout">
      <section className="mini-table" aria-label="Кодовый замок">
        <div className="vault-stage safe-stage">
          {hand ? <CodePanel key={hand.id + ':' + hand.guesses.length} hand={hand} onGuess={onGuess}/> : (
            <div className="safe-door">
              <div className="safe-hinge"><Dial unlocked={unlocked}/></div>
              <div className="safe-display" role="status">
                <strong>{latest ? unlocked ? 'Сейф открыт' : 'Сейф закрыт' : 'Секретный код'}</strong>
                <div className="safe-wheels" aria-label={latest ? `Код ${latest.code}` : 'Три неизвестные цифры'}>
                  {[...(latest?.code ?? '???')].map((digit, i) => <span key={i}>{digit}</span>)}
                </div>
                {latest ? <>
                  <b className={latest.net > 0n ? 'positive' : latest.net < 0n ? 'negative' : ''}>
                    {latest.net > 0n ? '+' : ''}{money(latest.net)} фишек
                  </b>
                  <span>Попыток · {latest.guesses.length} &nbsp; Возврат · {money(latest.payout)}</span>
                </> : <span>Три разные цифры от 1 до 9.<br/>У вас четыре попытки.</span>}
              </div>
            </div>
          )}
        </div>
        <MiniGameStake balance={balance} onStake={onStart}
          inPlay={hand && { stake: hand.stake, note: <>Введите три разные цифры от 1 до 9. За верный код получите <b>{money(hand.stake * BigInt(SAFE_RETURNS[hand.guesses.length]))}</b> фишек.</> }}
          action={<><LockKeyhole size={17} aria-hidden="true"/>{latest ? 'Новый сейф' : 'Начать взлом'}</>} />
      </section>
      <aside className="mini-guide">
        <h2>Возврат за код</h2>
        {Number.isFinite(best) && <p className="vault-record"><Trophy size={17} aria-hidden="true"/>Личный рекорд · с {best}-й попытки</p>}
        <dl>{SAFE_RETURNS.map((factor, i) =>
          <div key={factor} aria-current={hand?.guesses.length === i ? 'step' : undefined}>
            <dt>Попытка {i + 1}</dt><dd>{factor}×</dd>
          </div>)}</dl>
        <p>Проверяйте цифры по подсказкам. Например, если в коде есть 7, но вы поставили её не туда, появятся стрелки.</p>
        <p>Множители включают ставку. Если код не подошёл четыре раза, ставка сгорает.</p>
      </aside>
    </div>
    <MiniGameHistory label="История сейфов" rounds={rounds}
      result={round => `Код ${round.code} · ${round.payout ? 'Попытка ' + round.guesses.length : 'Не открыт'}`}/>
  </div>;
}
