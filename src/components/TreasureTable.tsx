import { useState, type CSSProperties } from 'react';
import { Gem, OctagonX, Trophy } from 'lucide-react';
import { money } from '../game';
import { TRAP_COUNTS, TREASURE_CELLS, treasureReturn, type TreasureHand, type TreasureRound } from '../vault';
import { MiniGameHistory, MiniGameStake } from './MiniGameControls';
import '../vault.css';

type Props = {
  balance: bigint;
  hand: TreasureHand | null;
  rounds: readonly TreasureRound[];
  durationScale: number;
  onStart: (stake: bigint, traps: number) => void;
  onMove: (move: number | 'collect') => void;
};

function Emerald() {
  return <svg className="emerald" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M17 3H47L59 16V48L47 61H17L5 48V16Z" fill="#087557" stroke="#99ffd9" strokeWidth="2"/>
    <path d="M17 3H47L40 16H24Z" fill="#b9ffda"/>
    <path d="M5 16L17 3L24 16L17 23Z" fill="#48df94"/>
    <path d="M5 16L17 23V41L5 48Z" fill="#0ab899"/>
    <path d="M5 48L17 41L24 48L17 61Z" fill="#aeffdf"/>
    <path d="M17 61L24 48H40L47 61Z" fill="#26dba4"/>
    <path d="M47 61L40 48L47 41L59 48Z" fill="#059477"/>
    <path d="M59 48L47 41V23L59 16Z" fill="#6dfaba"/>
    <path d="M59 16L47 23L40 16L47 3Z" fill="#0c9561"/>
    <path d="M24 16H40L47 23V41L40 48H24L17 41V23Z" fill="#00704d" stroke="#53e8ae" strokeWidth="1.5"/>
    <path d="M24 17L39 17L18 39V23Z" fill="#3fd393" opacity=".65"/>
    <path d="M17 1L19 12L30 14L19 16L17 27L15 16L4 14L15 12Z" fill="#fff"/>
  </svg>;
}

function gemCount(round: TreasureRound) {
  return round.opened.length - (round.payout === 0n ? 1 : 0);
}

export function TreasureTable({ balance, hand, rounds, durationScale, onStart, onMove }: Props) {
  const [selected, setSelected] = useState(hand?.traps.length ?? rounds[0]?.traps.length ?? 5);
  const latest = !hand && rounds[0]?.traps.length === selected ? rounds[0] : null;
  const board = hand ?? latest;
  const traps = hand?.traps.length ?? selected;
  const found = hand?.opened.length ?? 0;
  const totalGems = TREASURE_CELLS.length - traps;
  const remaining = TREASURE_CELLS.length - found;
  const safe = remaining - traps;
  const chance = (safe * 100 / remaining).toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  const stake = hand?.stake ?? 100n;
  const firstRow = Math.max(1, Math.min(found, totalGems - 4));
  const best = rounds.reduce((record, round) =>
    round.payout && round.traps.length === traps ? Math.max(record, round.opened.length) : record, 0);

  return <div className="mini-game vault-game" style={{ '--vault-speed': durationScale } as CSSProperties}>
    <div className="mini-layout">
      <section className="mini-table" aria-label="Поле сокровищницы">
        <div className="vault-stage treasure-stage" data-preview={!board}>
          <div className="treasure-grid" role="group" aria-label="25 ячеек">
            {TREASURE_CELLS.map(cell => {
              const opened = board?.opened.includes(cell);
              const visible = opened || Boolean(latest);
              const trap = visible && board?.traps.includes(cell);
              const face = !visible ? 'closed' : trap ? 'trap' : 'gem';
              return <button type="button" key={cell} data-face={face} data-hidden={Boolean(latest && !opened)}
                aria-label={`Ячейка ${cell + 1}, ${!visible ? 'закрыта' : trap ? 'ловушка' : 'изумруд'}`}
                disabled={!hand || opened} onClick={() => onMove(cell)}>
                {face === 'closed' ? <span className="treasure-star" aria-hidden="true">✦</span> :
                  trap ? <OctagonX aria-hidden="true" /> : <Emerald/>}
              </button>;
            })}
          </div>
          <div className="treasure-info">
            {hand ? <>
              <div className="vault-heading">Изумруды · {found} из {totalGems}</div>
              <div className="treasure-odds" role="status">
                <span>Шанс на камень <b>{chance}%</b></span>
                <span>После следующего <b>{money(treasureReturn(stake, traps, found + 1))}</b></span>
              </div>
              <button type="button" className="spin-button treasure-collect" disabled={!found} onClick={() => onMove('collect')}>
                {found ? `Забрать ${money(treasureReturn(stake, traps, found))}` : 'Откройте ячейку'}
              </button>
            </> : <>
              <div className="treasure-result" role="status">
                {latest ? <>
                  <strong className={latest.net > 0n ? 'positive' : latest.net < 0n ? 'negative' : ''}>
                    {latest.payout === 0n ? 'Ловушка' : gemCount(latest) === totalGems ? 'Все камни найдены' : 'Итог'}
                    {' · '}{latest.net > 0n ? '+' : ''}{money(latest.net)}
                  </strong>
                  <span>Изумрудов · {gemCount(latest)} &nbsp; Возврат · {money(latest.payout)}</span>
                </> : <>
                  <strong><Emerald/>Ищите изумруды</strong>
                  <span>Заберите фишки до первой ловушки.</span>
                </>}
              </div>
              <div className="trap-options" role="group" aria-label="Количество ловушек">
                <span>Ловушки</span>
                {TRAP_COUNTS.map(count => <button key={count} type="button" aria-pressed={count === traps}
                  onClick={() => setSelected(count)}>{count}</button>)}
              </div>
              <span className="treasure-chance">Камень на первом ходу · {chance}%</span>
            </>}
          </div>
        </div>
        <MiniGameStake balance={balance} onStake={value => onStart(value, traps)}
          inPlay={hand && { stake: hand.stake, note: <>Ставка <b>{money(stake)}</b> · Ловушек <b>{traps}</b> · Камней осталось <b>{safe}</b></> }}
          action={<><Gem size={18} aria-hidden="true"/>{rounds.length ? 'Новое поле' : 'Начать поиск'}</>} />
      </section>
      <aside className="mini-guide">
        <h2>{hand ? 'Возврат в фишках' : 'Пример выплаты'}</h2>
        {best > 0 && <p className="vault-record"><Trophy size={17} aria-hidden="true"/>Рекорд при {traps} ловушках · {best} из {totalGems}</p>}
        <p>Ставка · {money(stake)} &nbsp; Ловушки · {traps}</p>
        <dl>{Array.from({ length: 5 }, (_, i) => firstRow + i).map(n =>
          <div key={n} aria-current={found === n ? 'step' : undefined}>
            <dt>Изумрудов · {n}</dt><dd>{money(treasureReturn(stake, traps, n))}</dd>
          </div>)}</dl>
        <p>После каждого камня решайте, забрать фишки или открыть ещё одну ячейку. Ловушка сжигает всю ставку.</p>
        <p>За последний изумруд фишки начисляются автоматически. Суммы включают ставку.</p>
      </aside>
    </div>
    <MiniGameHistory label="История сокровищницы" rounds={rounds} result={round =>
      `Изумрудов · ${gemCount(round)} · ${round.payout === 0n ? 'Ловушка' : 'Забрано'}`}/>
  </div>;
}
