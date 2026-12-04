import { ChevronUp, Coins } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { money } from '../game';
import '../stakeDock.css';

type Props = {
  amount: bigint | null;
  label?: string;
  detail?: string;
  disabled?: boolean;
  error?: string;
  options: ReactNode;
  children: ReactNode;
};

export function StakeDock({ amount, label = 'Ставка', detail, disabled, error, options, children }: Props) {
  const [expanded, setExpanded] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const optionsId = useId();
  const shown = expanded && !disabled;

  useEffect(() => {
    if (disabled) setExpanded(false);
    else if (error) setExpanded(true);
  }, [disabled, error]);

  useEffect(() => {
    if (!shown) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !dock.current?.contains(event.target)) setExpanded(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !dock.current?.contains(document.activeElement)) return;
      setExpanded(false);
      toggle.current?.focus();
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [shown]);

  const formatted = amount === null ? '—' : money(amount);
  return (
    <div className="stake-dock" ref={dock} role="group" aria-label="Управление ставкой">
      <button type="button" className="stake-dock-toggle" ref={toggle} disabled={disabled}
        aria-expanded={shown} aria-controls={optionsId} onClick={() => setExpanded(value => !value)}>
        <Coins size={18} aria-hidden="true" />
        <span className="stake-dock-selection">
          <small>{label}</small>
          <strong title={formatted}>{formatted}</strong>
        </span>
        <ChevronUp size={17} aria-hidden="true" className="stake-dock-chevron" />
      </button>
      <div className="stake-dock-options" id={optionsId} hidden={!shown}>{options}</div>
      <div className="stake-dock-action">
        {detail && <span className="stake-dock-detail" title={detail}>{detail}</span>}
        {children}
      </div>
    </div>
  );
}
