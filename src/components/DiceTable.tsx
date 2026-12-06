import { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Dices } from 'lucide-react';
import type { DiceHand, DicePair, DiceRound } from '../dice';
import { money } from '../game';
import { MiniGameHistory, MiniGameStake } from './MiniGameControls';
import '../miniGames.css';

const pips = [
  [], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
];
const rollSeconds = 0.72;
const sum = ([first, second]: DicePair) => first + second;

type Props = {
  balance: bigint;
  hand: DiceHand | null;
  rounds: readonly DiceRound[];
  rolling: boolean;
  durationScale: number;
  onRoll: (stake?: bigint) => void;
  onRollRevealed: () => void;
};

export function DiceTable({ balance, hand, rounds, rolling, durationScale, onRoll, onRollRevealed }: Props) {
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : rollSeconds * durationScale;

  useEffect(() => {
    if (!rolling) return;
    const timer = setTimeout(onRollRevealed, duration * 1000 + (duration ? 30 : 0));
    return () => clearTimeout(timer);
  }, [rolling, duration, onRollRevealed]);

  const visibleRounds = rolling && !hand ? rounds.slice(1) : rounds;
  const latest = hand ? null : visibleRounds[0];
  const pair = (hand ?? latest)?.rolls.at(-1);
  const revealedPair = rolling ? null : pair;
  const faces = revealedPair ?? [3, 5];

  return (
    <div className="mini-game">
      <div className="mini-layout">
        <section className="mini-table" aria-label="Стол для игры в кости">
          <div className="dice-felt">
            <div className="dice-pair" role={revealedPair ? 'img' : undefined}
              aria-label={revealedPair ? `Выпало ${revealedPair[0]} и ${revealedPair[1]}` : undefined}>
              {faces.map((face, index) => {
                const direction = index === 0 ? 1 : -1;
                return (
                  <motion.div key={index} className="dice-cube" aria-hidden="true" initial={false}
                    animate={rolling && duration ? {
                      rotate: [0, direction * 34, direction * -22, direction * 8, 0],
                      y: [0, -23, -8, -13, 0],
                    } : { rotate: 0, y: 0 }}
                    transition={{ duration, ease: 'easeInOut' }}>
                    {Array.from({ length: 9 }, (_, spot) => (
                      <span key={spot} className={pips[face].includes(spot) ? 'dice-pip' : undefined} />
                    ))}
                  </motion.div>
                );
              })}
            </div>
            <div className="dice-line" aria-hidden="true">PASS LINE</div>
          </div>
          <div className="mini-readout" role="status">
            {rolling ? <strong>Кости катятся…</strong> : hand ? (
              <>
                <strong>Точка {hand.point}</strong>
                <span>Выпало {revealedPair && sum(revealedPair)} · Бросок {hand.rolls.length}</span>
                <span>Повторите {hand.point} до выпадения 7.</span>
              </>
            ) : latest ? (
              <>
                <strong className={latest.net > 0n ? 'positive' : 'negative'}>
                  {latest.net > 0n ? '+' : ''}{money(latest.net)} <small>фишек</small>
                </strong>
                <span>Выпало {revealedPair && sum(revealedPair)} · {latest.outcome === 'win' ? 'Победа' : 'Ставка проиграла'}</span>
                <span>Ставка {money(latest.stake)} · Возврат {money(latest.payout)}</span>
              </>
            ) : null}
          </div>
          <MiniGameStake balance={balance} disabled={rolling} onStake={onRoll}
            continuation={hand ? { stake: hand.stake, onRoll: () => onRoll() } : undefined}
            action={<><Dices size={19} aria-hidden="true" />{hand ? 'Бросить ещё раз' : 'Бросить кости'}</>} />
        </section>
        <aside className="mini-guide" aria-label="Правила Pass Line">
          <h2>Первый бросок</h2>
          <dl>
            <div><dt>7 или 11</dt><dd>Победа</dd></div>
            <div><dt>2, 3 или 12</dt><dd>Проигрыш</dd></div>
            <div><dt>4, 5, 6, 8, 9 или 10</dt><dd>Ваша точка</dd></div>
          </dl>
          <p>Если выпала точка, бросайте снова. Повтор точки даёт победу, 7 завершает раунд проигрышем.</p>
          <p>Победа возвращает двойную ставку.</p>
        </aside>
      </div>
      <MiniGameHistory label="История бросков" rounds={visibleRounds}
        result={round => `Выпало ${sum(round.rolls[round.rolls.length - 1])}${round.point === null ? '' : ` · Точка ${round.point}`}`} />
    </div>
  );
}
