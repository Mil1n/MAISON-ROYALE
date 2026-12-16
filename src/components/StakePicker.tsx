import { useId } from 'react';
import { money } from '../game';

const denominations = [10n, 50n, 100n, 500n, 1000n, 5000n, 10000n, 50000n, 100000n]
  .map((value, color) => ({ value, color }));

export type StakeSelection = { mode: 'chip' | 'custom' | 'allin'; value: string };

type Props = {
  selection: StakeSelection;
  onChange: (selection: StakeSelection) => void;
  balance: bigint;
  disabled?: boolean;
  minimum?: bigint;
  step?: bigint;
  extraChip?: bigint;
  label?: string;
  hint?: string;
  allInHint?: string;
  error?: string;
};

export function StakePicker({
  selection, onChange, balance, disabled, minimum = 1n, step = 1n,
  extraChip, label = 'ВЫБЕРИТЕ СУММУ', hint, allInHint, error,
}: Props) {
  const id = useId();
  const maximum = balance - balance % step;
  const chips = extraChip === undefined ? denominations : [
    ...denominations, { value: extraChip, color: 1 },
  ].sort((left, right) => left.value < right.value ? -1 : 1);
  return (
    <div className="chip-picker">
      <span className="control-label" id={id}>{label}</span>
      <div className="chips" role="group" aria-labelledby={id}>
        {chips.filter(({ value }) => value >= minimum && value % step === 0n).map(({ value, color }) => {
          const pressed = selection.mode === 'chip' && selection.value === value.toString();
          return (
            <button key={value.toString()} type="button" className={`chip chip-${color} ${pressed ? 'selected' : ''}`}
              disabled={disabled} aria-label={`Фишка ${money(value)}`} aria-pressed={pressed}
              onClick={() => onChange({ mode: 'chip', value: value.toString() })}>
              <span>{value >= 10000n ? `${value / 1000n}к` : money(value)}</span>
            </button>
          );
        })}
      </div>
      <div className="amount-controls">
        <label className={`custom-bet ${selection.mode === 'custom' ? 'active' : ''}`}>
          <span>Своя сумма</span>
          <input type="text" inputMode="numeric" autoComplete="off" disabled={disabled}
            aria-label="Своя сумма ставки" aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            value={selection.value} onChange={event => onChange({ mode: 'custom', value: event.target.value })} />
        </label>
        <button type="button" className={`all-in-button ${selection.mode === 'allin' ? 'active' : ''}`}
          disabled={disabled || maximum < minimum} aria-pressed={selection.mode === 'allin'}
          onClick={() => onChange({ mode: 'allin', value: maximum.toString() })}>
          All In <small>{allInHint ?? (step === 1n ? 'Весь баланс' : 'Макс. ставка')}</small>
        </button>
      </div>
      {hint && <p className="amount-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="stake-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
