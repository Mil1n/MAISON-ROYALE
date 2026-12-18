import { useState, type FormEvent, type ReactNode } from 'react';
import { History } from 'lucide-react';
import { money, parseMoneyInput } from '../game';
import { StakeControls } from './StakeControls';
import { StakePicker, type StakeSelection } from './StakePicker';

type StakeProps = {
  balance: bigint;
  disabled?: boolean;
  action: ReactNode;
  onStake: (stake: bigint) => void;
  inPlay?: { stake: bigint; note: ReactNode } | null;
  continuation?: { stake: bigint; onRoll: () => void };
};

export function MiniGameStake({ balance, disabled = false, action, onStake, continuation, inPlay }: StakeProps) {
  const [selected, setSelected] = useState<StakeSelection>(() =>
    inPlay ? { mode: 'custom', value: inPlay.stake.toString() } : { mode: 'chip', value: '100' });
  const [error, setError] = useState('');
  const selection = selected.mode === 'allin' ? { ...selected, value: balance.toString() } : selected;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    if (continuation) {
      continuation.onRoll();
      return;
    }
    const stake = parseMoneyInput(selection.value);
    if (stake === null || stake <= 0n) {
      setError('Введите целую сумму от 1 фишки.');
      return;
    }
    if (stake > balance) {
      setError('Недостаточно фишек для этой ставки.');
      return;
    }
    setError('');
    onStake(stake);
  }

  if (inPlay && inPlay.note===null) return null;
  if (inPlay) return <p className="vault-note">{inPlay.note}</p>;

  return (
    <form onSubmit={submit} noValidate>
      <StakeControls options={continuation ? (
        <p className="mini-reserved">Ставка в раунде <strong>{money(continuation.stake)} фишек</strong></p>
      ) : (
        <StakePicker balance={balance} selection={selection} disabled={disabled} error={error}
          hint="От 1 фишки" onChange={next => { setSelected(next); setError(''); }} />
      )}>
        <button type="submit" className="spin-button" aria-disabled={disabled}>{action}</button>
      </StakeControls>
    </form>
  );
}

type HistoryRound = { id: string; date: string; stake: bigint; payout: bigint; net: bigint };

export function MiniGameHistory<T extends HistoryRound>({
  label, rounds, result, limit = 10,
}: {
  label: string;
  rounds: readonly T[];
  result: (round: T) => string;
  limit?: number;
}) {
  return (
    <details className="mini-history">
      <summary><History aria-hidden="true" size={17} />{label}</summary>
      {rounds.length ? (
        <div className="mini-history-scroll">
          <table>
            <thead><tr><th>Время</th><th>Результат</th><th>Ставка</th><th>Возврат</th><th>Итог</th></tr></thead>
            <tbody>{rounds.slice(0, limit).map(round => (
              <tr key={round.id}>
                <td>{new Date(round.date).toLocaleString('ru-RU', {
                  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                })}</td>
                <td>{result(round)}</td>
                <td>{money(round.stake)}</td>
                <td>{money(round.payout)}</td>
                <td className={round.net > 0n ? 'positive' : round.net < 0n ? 'negative' : ''}>{round.net > 0n ? '+' : ''}{money(round.net)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p>Здесь появятся завершённые раунды.</p>}
    </details>
  );
}
