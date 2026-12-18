import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { balanceCoordinates } from '../balanceChart';
import { money } from '../game';
import { finances } from '../finance';
import { gameTabs, type Game } from '../catalog';
import type { BalancePoint, Save } from '../storage';
import '../balanceChart.css';

const labels: Record<BalancePoint['kind'], string> = {
  shop:'Магазин',racing:'Скачки',fortune:'Колесо фортуны',hilo:'Больше или меньше',duel:'Дракон и тигр',yacht:'Ятзи',heist:'Ограбление банка',
  start: 'Начало наблюдения', roulette: 'Рулетка', blackjack: 'Блэкджек',
  baccarat: 'Баккара', videopoker:'Видеопокер', dice:'Кости', slots:'Слоты', holdem:'Холдем', plinko:'Плинко',
  safe:'Взлом сейфа', treasure:'Сокровищница', topup: 'Пополнение', withdraw: 'Вывод фишек', reset: 'Сброс баланса', admin: 'Корректировка баланса',
};

export function BalanceChart({ points, save }: { points: BalancePoint[]; save: Save }) {
  const [windowSize, setWindowSize] = useState(30);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter,setFilter] = useState<Game|'all'>('all');
  const {points:visible,count,stake,paid,net} = finances(save,points,filter,windowSize);
  const title = filter==='all'?'Изменение баланса':'Чистый результат';
  const { coordinates, minimum, maximum } = balanceCoordinates(visible);
  const selectedIndex = selectedId === null ? -1 : visible.findIndex(p => p.id === selectedId);
  const index = selectedIndex < 0 ? visible.length - 1 : selectedIndex;
  const selected = visible[index];
  const mark = coordinates[index];
  const line = coordinates.map(p => `${p.x},${p.y}`).join(' ');
  return <section id="finances" className="balance-chart" aria-labelledby="balance-chart-title">
    <div className="balance-chart-heading"><h2 id="balance-chart-title"><BarChart3 size={18} /> {title}</h2>
      <label>Стол<select aria-label="Стол для статистики" value={filter}
        onChange={event=>{setFilter(event.target.value as Game|'all');setSelectedId(null);}}>
        <option value="all">Все игры</option>
        {gameTabs.map(({id,label})=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Период <select aria-label="Период графика баланса" value={windowSize} onChange={e => { setWindowSize(Number(e.target.value)); setSelectedId(null); }}>
        <option value={30}>30 событий</option><option value={100}>100 событий</option><option value={0}>Вся история</option>
      </select></label>
    </div>
    <div className="club-facts">
      <span>Партий<b>{count}</b></span><span>Ставки<b>{money(stake)}</b></span>
      <span>Возврат<b>{money(paid)}</b></span><span>Итог игр<b className={net<0n?'negative':'positive'}>{net>0n?'+':''}{money(net)}</b></span>
    </div>
    {selected ? <>
      <div className="balance-chart-values"><span>Максимум <b>{money(maximum)}</b></span><span>Минимум <b>{money(minimum)}</b></span></div>
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" aria-label={`${title} по ${visible.length} событиям. Минимум ${money(minimum)}, максимум ${money(maximum)} фишек.`}>
        {[30, 110, 190].map(y => <line key={y} x1="20" x2="980" y1={y} y2={y} className="balance-chart-grid" />)}
        {coordinates.length > 1 && <polygon points={`20,205 ${line} 980,205`} className="balance-chart-fill" />}
        <polyline points={line} className="balance-chart-line" />
        <line x1={mark.x} x2={mark.x} y1="20" y2="205" className="balance-chart-cursor" />
        <circle cx={mark.x} cy={mark.y} r="5" className="balance-chart-dot" />
      </svg>
      <label className="balance-chart-slider">Выберите событие
        <input type="range" min={0} max={visible.length - 1} value={index} disabled={visible.length < 2}
          aria-label="Событие на графике баланса" aria-valuetext={`${labels[selected.kind]}: ${money(selected.balance)} фишек`}
          onChange={e => setSelectedId(visible[Number(e.target.value)].id)} />
      </label>
      <div className="balance-chart-selection" aria-live="polite"><span>{labels[selected.kind]} <time dateTime={selected.date}>{new Date(selected.date).toLocaleString('ru-RU')}</time></span><strong>{money(selected.balance)} <small>фишек</small></strong></div>
    </> : <p className="balance-chart-empty">В выбранной истории пока нет событий.</p>}
    <p className="balance-chart-note">График показывает {filter==='all'?'общий баланс с учётом пополнений, покупок и списаний':'накопленный итог выбранного стола с начала периода'}. Сводка учитывает только партии с сохранённой записью за этот период. История графика ограничена 1 000 событиями.</p>
  </section>;
}
