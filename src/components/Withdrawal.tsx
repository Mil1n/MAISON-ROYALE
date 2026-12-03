import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CreditCard, Landmark, ShieldCheck, Wallet } from 'lucide-react';
import { money, parseMoneyInput } from '../game';
import '../withdrawal.css';

type WithdrawalProps = {
  balance: bigint;
  imageSrc: string;
  onWithdraw: (amount: bigint) => string | null;
  onClose: () => void;
};

type Method = 'sbp' | 'card';

export function Withdrawal({ balance, imageSrc, onWithdraw, onClose }: WithdrawalProps) {
  const [method, setMethod] = useState<Method>('sbp');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [withdrawn, setWithdrawn] = useState<bigint | null>(null);
  const completed = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const amountId = `${id}-amount`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const validBalance = typeof balance === 'bigint' && balance >= 0n;

  useEffect(() => {
    if (withdrawn !== null) closeRef.current?.focus();
  }, [withdrawn]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (completed.current) return;
    const value = parseMoneyInput(amount);
    if (!validBalance) {
      setError('Не удалось определить доступный баланс. Закройте окно и попробуйте снова.');
      return;
    }
    if (value === null || value <= 0n) {
      setError('Введите положительную целую сумму.');
      return;
    }
    if (value > balance) {
      setError('Сумма превышает доступный баланс.');
      return;
    }
    const failure = onWithdraw(value);
    if (failure !== null) {
      setError(failure);
      return;
    }
    completed.current = true;
    setWithdrawn(value);
  }

  if (withdrawn !== null) {
    return (
      <div className="withdrawal withdrawal--result">
        <figure className="withdrawal__result">
          <img
            className="withdrawal__result-image"
            src={imageSrc}
            alt="Горилла — шуточный результат вывода средств"
          />
          <figcaption className="withdrawal__result-caption" role="status">
            Списано {money(withdrawn)} фишек. Осталось {money(balance)}.
          </figcaption>
        </figure>
        <button ref={closeRef} type="button" className="withdrawal__submit" onClick={onClose}>
          Закрыть
        </button>
      </div>
    );
  }

  return (
    <div className="withdrawal">
      <p className="withdrawal__intro">Выберите способ и сумму вывода виртуальных фишек.</p>
      <div className="withdrawal__balance">
        <span className="withdrawal__balance-label"><Wallet size={16} aria-hidden="true" /> Доступно к выводу</span>
        <strong>{validBalance ? money(balance) : '—'} <small>фишек</small></strong>
      </div>

      <form className="withdrawal__form" onSubmit={submit} noValidate>
        <fieldset className="withdrawal__methods">
          <legend>Способ вывода</legend>
          <div className="withdrawal__method-grid">
            <label className={`withdrawal__method ${method === 'sbp' ? 'is-selected' : ''}`}>
              <input type="radio" aria-label="СБП" name={`${id}-method`} value="sbp" checked={method === 'sbp'} onChange={() => setMethod('sbp')} />
              <Landmark size={21} aria-hidden="true" />
              <span>СБП<small>Демо-счёт</small></span>
              <span className="withdrawal__radio" aria-hidden="true" />
            </label>
            <label className={`withdrawal__method ${method === 'card' ? 'is-selected' : ''}`}>
              <input type="radio" aria-label="Банковская карта" name={`${id}-method`} value="card" checked={method === 'card'} onChange={() => setMethod('card')} />
              <CreditCard size={21} aria-hidden="true" />
              <span>Банковская карта<small>Демо-карта</small></span>
              <span className="withdrawal__radio" aria-hidden="true" />
            </label>
          </div>
        </fieldset>

        <div className="withdrawal__recipient" aria-live="polite">
          <span>Получатель</span>
          <strong>{method === 'sbp' ? 'Демонстрационный счёт СБП' : 'Демо-карта •••• 0000'}</strong>
          <small>Учебный пример · реквизиты не нужны</small>
        </div>

        <div className="withdrawal__amount-field">
          <label htmlFor={amountId}>Сумма вывода</label>
          <div className={`withdrawal__amount-box ${error ? 'has-error' : ''}`}>
            <input
              id={amountId}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              placeholder="Например, 1 000"
              value={amount}
              onChange={event => { setAmount(event.target.value); setError(''); }}
              aria-invalid={Boolean(error)}
              aria-describedby={`${hintId}${error ? ` ${errorId}` : ''}`}
            />
            <span className="withdrawal__amount-unit">фишек</span>
            <button
              type="button"
              className="withdrawal__max"
              disabled={!validBalance || balance === 0n}
              onClick={() => { setAmount(balance.toString()); setError(''); }}
            >
              Всё
            </button>
          </div>
          <p id={hintId} className="withdrawal__hint">Целое число от 1 до доступного баланса.</p>
          {error && <p id={errorId} className="withdrawal__error" role="alert">{error}</p>}
        </div>

        <button type="submit" className="withdrawal__submit">
          Вывести средства <ArrowUpRight size={17} aria-hidden="true" />
        </button>
        <p className="withdrawal__demo-note"><ShieldCheck size={15} aria-hidden="true" /><span>Демонстрационная форма. Реальные выплаты не выполняются.</span></p>
      </form>
    </div>
  );
}
