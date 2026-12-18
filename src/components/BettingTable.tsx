import { motion } from 'framer-motion';
import { color, money, wins, type Bet, type Pocket } from '../game';

type Props = {
  bets: Bet[];
  place: (id: string) => void;
  disabled: boolean;
  result: Pocket | null;
};

export function BettingTable({ bets, place, disabled, result }: Props) {
  const stacks = new Map<string, { amount: bigint; count: number }>();
  for (const { id, amount } of bets) {
    const stack = stacks.get(id) ?? { amount: 0n, count: 0 };
    stack.amount += amount;
    stack.count++;
    stacks.set(id, stack);
  }

  function cell(id: string, label: string, cls: string, style?: React.CSSProperties) {
    const stack = stacks.get(id);
    const name = id === 'red' ? 'Красное' : id === 'black' ? 'Чёрное' : label;
    const winner = result !== null && wins(id, result);
    return <button key={id} style={style} disabled={disabled} onClick={() => place(id)}
      className={`bet-cell ${cls} ${winner ? 'winning' : ''}`}
      aria-label={`Ставка: ${name}${stack ? `, поставлено ${money(stack.amount)} фишек` : ''}`}>
      <span className="bet-label">{label}</span>
      {stack && <motion.span key={stack.amount} initial={{ scale: .5, y: -8 }} animate={{ scale: 1, y: 0 }}
        className="placed-chip" data-stack={Math.min(3, stack.count)} title={money(stack.amount)}>
        {money(stack.amount)}
      </motion.span>}
    </button>;
  }

  return <>
    <p className="table-scroll-hint" id="table-scroll-hint">← Прокрутите поле, чтобы увидеть все ставки →</p>
    <div className="table-scroll" id="roulette-bets" role="region" aria-label="Поле ставок рулетки"
      aria-describedby="table-scroll-hint" tabIndex={0}>
      <div className="betting-table">
        <div className="number-grid">
          <div className="zero-fields" style={{ gridColumn: 1, gridRow: '1 / 4' }}>
            {cell('n:0', '0', 'zero')}
            {cell('n:00', '00', 'zero double-zero')}
          </div>
          {[3, 2, 1].map((row, r) => Array.from({ length: 12 }, (_, i) => {
            const n = row + i * 3;
            return cell(`n:${n}`, String(n), `number ${color(n)}`, { gridColumn: i + 2, gridRow: r + 1 });
          }))}
          {[3, 2, 1].map((n, i) => cell(`col:${n}`, '2 к 1', 'column', { gridColumn: 14, gridRow: i + 1 }))}
        </div>
        <div className="outside-grid">
          <div className="zero-spacer"/>
          {[1, 2, 3].map(n => cell(`dozen:${n}`, `${(n - 1) * 12 + 1}–${n * 12}`, 'dozen',
            { gridColumn: `${(n - 1) * 4 + 2} / span 4`, gridRow: 1 }))}
          {[['low', '1–18'], ['even', 'ЧЁТ'], ['red', '◆'], ['black', '◆'], ['odd', 'НЕЧЁТ'], ['high', '19–36']]
            .map(([id, label], i) => cell(id, label, `outside ${id}`, { gridColumn: `${i * 2 + 2} / span 2`, gridRow: 2 }))}
        </div>
      </div>
    </div>
  </>;
}
