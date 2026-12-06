import { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { money } from '../game';
import { PLINKO_MULTIPLIERS, PLINKO_ROWS, type PlinkoRound, type PlinkoStep } from '../plinko';
import { MiniGameHistory, MiniGameStake } from './MiniGameControls';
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

function flight(path: readonly PlinkoStep[]) {
  let x = 50;
  const left = [`${x}%`], top = [`${startHeight}%`];
  for (const [row, direction] of path.entries()) {
    left.push(`${x}%`);
    top.push(`${rowHeight(row) - 2}%`);
    x += (direction - 0.5) * pocketWidth;
    left.push(`${x}%`);
    const nextHeight = row + 1 < PLINKO_ROWS ? rowHeight(row + 1) - 2 : endHeight;
    top.push(`${(rowHeight(row) + nextHeight) / 2}%`);
  }
  left.push(`${x}%`);
  top.push(`${endHeight}%`);
  return { left, top };
}

type Props = {
  balance: bigint;
  rounds: readonly PlinkoRound[];
  revealId: string | null;
  durationScale: number;
  onDrop: (stake: bigint) => void;
  onRoundRevealed: (round: PlinkoRound) => void;
};

export function PlinkoTable({ balance, rounds, revealId, durationScale, onDrop, onRoundRevealed }: Props) {
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : dropSeconds * durationScale;
  const pending = rounds[0]?.id === revealId ? rounds[0] : null;
  const visibleRounds = pending ? rounds.slice(1) : rounds;
  const latest = visibleRounds[0];

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => onRoundRevealed(pending), duration * 1000 + (duration ? 30 : 0));
    return () => clearTimeout(timer);
  }, [pending, duration, onRoundRevealed]);

  return (
    <div className="mini-game">
      <div className="mini-layout">
        <section className="mini-table" aria-label="Стол Плинко">
          <div className="plinko-board">
            <div className="plinko-field" aria-hidden="true">
              {pegs.map((style, peg) => <span className="plinko-peg" key={peg} style={style} />)}
              {pending && duration ? (
                <motion.span key={pending.id} className="plinko-ball"
                  initial={{ left: '50%', top: `${startHeight}%` }} animate={flight(pending.path)}
                  transition={{ duration, ease: 'linear' }} />
              ) : (
                <span className="plinko-ball" style={{
                  left: `${!pending && latest ? pocketCenter(latest.pocket) : 50}%`,
                  top: `${!pending && latest ? endHeight : startHeight}%`,
                }} />
              )}
            </div>
            <ol className="plinko-pockets" aria-label="Множители карманов слева направо">
              {PLINKO_MULTIPLIERS.map((multiplier, index) => (
                <li key={index} data-multiplier={multiplier}
                  aria-current={!pending && latest?.pocket === index ? 'true' : undefined}>
                  {multiplier}×
                </li>
              ))}
            </ol>
          </div>
          <div className="mini-readout" role="status">
            {pending ? <strong>Шарик падает…</strong> : latest ? (
              <>
                <strong className={latest.net > 0n ? 'positive' : 'negative'}>
                  {latest.net > 0n ? '+' : ''}{money(latest.net)} <small>фишек</small>
                </strong>
                <span>Множитель {PLINKO_MULTIPLIERS[latest.pocket]}× · Карман {latest.pocket + 1}</span>
                <span>Ставка {money(latest.stake)} · Возврат {money(latest.payout)}</span>
              </>
            ) : null}
          </div>
          <MiniGameStake balance={balance} disabled={Boolean(pending)} onStake={onDrop}
            action={<><ArrowDown size={19} aria-hidden="true" />Бросить шарик</>} />
        </section>
        <aside className="mini-guide" aria-label="Выплаты Плинко">
          <h2>Выплаты</h2>
          <dl>
            <div><dt>Крайние карманы</dt><dd>20×</dd></div>
            <div><dt>Ближе к краю</dt><dd>6× или 2×</dd></div>
            <div><dt>Три в центре</dt><dd>0×</dd></div>
          </dl>
          <p>Шарик проходит {PLINKO_ROWS} рядов. На каждом штифте он с равной вероятностью отклоняется влево или вправо.</p>
          <p>Множитель показывает полный возврат, включая ставку.</p>
        </aside>
      </div>
      <MiniGameHistory label="История Плинко" rounds={visibleRounds}
        result={round => `Карман ${round.pocket + 1} · ${PLINKO_MULTIPLIERS[round.pocket]}×`} />
    </div>
  );
}
