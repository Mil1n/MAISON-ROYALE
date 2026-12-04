import type { ReactNode } from 'react';
import '../stakeControls.css';

type Props = {
  options: ReactNode;
  detail?: string;
  children: ReactNode;
};

export function StakeControls({ options, detail, children }: Props) {
  return (
    <div className="controls-bar stake-controls" role="group" aria-label="Управление ставкой">
      <div className="stake-options">{options}</div>
      <div className="stake-action">
        {detail && <span className="stake-detail">{detail}</span>}
        {children}
      </div>
    </div>
  );
}
