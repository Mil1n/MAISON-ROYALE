import { ArrowRight, Star, ShoppingBag, Trophy, Users, ChartNoAxesCombined, BookOpen, Brain, Palette, Compass, CalendarDays } from 'lucide-react';
import { useState, type Ref, type CSSProperties } from 'react';
import type { Save } from '../storage';
import hall from '../assets/lobby/hall.webp';
import roulette from '../assets/lobby/roulette.webp';
import blackjack from '../assets/lobby/blackjack.webp';
import baccarat from '../assets/lobby/baccarat.webp';
import videopoker from '../assets/lobby/videopoker.webp';
import slots from '../assets/lobby/slots.webp';
import holdem from '../assets/lobby/holdem.webp';
import dice from '../assets/lobby/dice.webp';
import plinko from '../assets/lobby/plinko.webp';
import safe from '../assets/lobby/safe.webp';
import treasure from '../assets/lobby/treasure.webp';
import '../lobby.css';

import { arcadeGames, isArcade, type ArcadeGame } from '../arcade';
import { arcadeInfo, categories, gameTabs, type Game } from '../catalog';
import { levelInfo } from '../club';

const covers = {
  safe: { src: safe, subtitle: 'Подберите код за 4 попытки' },
  treasure: { src: treasure, subtitle: 'Найдите изумруды и заберите выигрыш' },
  roulette: { src: roulette, subtitle: 'Американское колесо' },
  blackjack: { src: blackjack, subtitle: 'Двадцать одно' },
  baccarat: { src: baccarat, subtitle: 'Punto Banco' },
  videopoker: { src: videopoker, subtitle: 'Jacks or Better' },
  slots: { src: slots, subtitle: 'Золотая линия' },
  holdem: { src: holdem, subtitle: 'Техасский покер' },
  dice: { src: dice, subtitle: 'Pass Line' },
  plinko: { src: plinko, subtitle: 'Шарик и карманы выплат' },
} satisfies Record<Exclude<Game,ArcadeGame>, { src: string; subtitle: string }>;
export function Cover({id}:{id:Game}) {
  if (!isArcade(id)) return <img src={covers[id].src} alt="" decoding="async"/>;
  const i = arcadeGames.indexOf(id);
  return <span aria-hidden="true" className="royale-art"
    style={{'--column':(i%3)*50+'%', '--row':i>2?'100%':'0%'} as CSSProperties}/>;
}
import type { LoungeTab } from './LogicLounge';
export type Lounge = 'club'|'shop'|'tournament'|LoungeTab;
type Props = {
  save: Save;
  onEnter: (game: Game) => void;
  headingRef: Ref<HTMLHeadingElement>;
  onFavorite: (game:Game) => void;
  open: (tab:Lounge) => void;
};

export function GameLobby({save,onEnter,headingRef,onFavorite,open}:Props) {
  const [filter,setFilter] = useState('Все');
  const {favorites,count,tournament} = save.club;
  const {level,title} = levelInfo(count);
  const started = Boolean(save.club.visited || count || save.bets.length || save.activeGame !== 'roulette' || save.rounds.length);
  const chosen = save.activeGame;
  const last = gameTabs.find(g=>g.id===chosen)!;
  const games = gameTabs.filter(g=>filter==='Все'||(filter==='Избранное'?favorites:categories[filter]).includes(g.id));
  return <div className="game-lobby">
    <section className="lobby-hero" aria-labelledby="lobby-title">
      {started ? <Cover id={last.id}/> : <img className="lobby-hero-image" src={hall} alt="" fetchPriority="high"/>}
      <div className="lobby-hero-copy">
        <div className="lobby-overline">MAISON ROYALE　 /　 {gameTabs.length} ИГР</div>
        <h1 id="lobby-title" tabIndex={-1} ref={headingRef}>Игровой <em>зал</em></h1>
        <p>{started ? 'Ваш последний стол' : 'Общий баланс виртуальных фишек для всех столов.'}</p>
        <button type="button" className="lobby-continue" onClick={()=>onEnter(last.id)}>
          <span>{started?'Продолжить':'Начать игру'}<small>{last.label}</small></span><ArrowRight size={20}/>
        </button>
      </div>
    </section>
    <div className="lounge-actions">
      <button onClick={()=>open('club')}><Trophy/> <span>Мой клуб<small>{title} · Уровень {level}</small></span></button>
      <button onClick={()=>open('shop')}><ShoppingBag/> <span>Магазин<small>Оформление и коллекция</small></span></button>
      <button onClick={()=>open('tournament')}><Users/> <span>Вечер с друзьями<small>{tournament?'Мой турнир':'Турнир на 2–6 игроков'}</small></span></button>
      <button onClick={()=>document.getElementById('finances')?.scrollIntoView()}><ChartNoAxesCombined/> <span>Статистика<small>Баланс и результаты</small></span></button>
    </div>
    <section className="logic-lobby" aria-label="Зал навыков">
      <div className="logic-lobby-head"><div className="lobby-overline">MAISON ROYALE / SKILL LOUNGE</div><h2>Royal <em>Club</em></h2><p>Самостоятельный зал логических игр, кампания, ежедневная головоломка и дружеские соревнования. Без ставок и изменения баланса.</p></div>
      <div className="logic-lobby-grid">
        <button onClick={()=>open('academy')}><BookOpen/><span><b>Академия</b><small>Правила и упражнения</small></span><ArrowRight size={16}/></button>
        <button onClick={()=>open('logic')}><Brain/><span><b>Логический зал</b><small>Судоку, маджонг, пасьянс, мемори</small></span><ArrowRight size={16}/></button>
        <button onClick={()=>open('interior')}><Palette/><span><b>Интерьер клуба</b><small>Свет, сукно, карты</small></span><ArrowRight size={16}/></button>
        <button onClick={()=>open('points')}><Trophy/><span><b>Турнир по очкам</b><small>Многоборье и архив</small></span><ArrowRight size={16}/></button>
        <button onClick={()=>open('campaign')}><Compass/><span><b>Кампания</b><small>Главы и испытания</small></span><ArrowRight size={16}/></button>
        <button onClick={()=>open('daily')}><CalendarDays/><span><b>Задание дня</b><small>Головоломка по дате UTC</small></span><ArrowRight size={16}/></button>
      </div>
    </section>
    <section className="lobby-library" aria-label="Выберите игру">
      <div className="lobby-filters">
        {['Все','Избранное',...Object.keys(categories)].map(label=>
          <button key={label} aria-pressed={filter===label} onClick={()=>setFilter(label)}>{label}</button>)}
      </div>
      {!games.length && <p>Нажмите звезду на карточке игры, чтобы закрепить её в избранном.</p>}
      <ul className="lobby-cards">
        {games.map(({id,label})=><li key={id}>
          <button className="lobby-card" data-table={id} onClick={()=>onEnter(id)}>
            <Cover id={id}/>
            {isArcade(id) && <span className="lobby-new">Новинка</span>}
            <span className="lobby-card-label"><span><strong>{label}</strong>
              <small>{isArcade(id)?arcadeInfo[id].caption:covers[id].subtitle}</small></span></span>
          </button>
          <button className="lobby-star" aria-label={'Избранное · '+label} aria-pressed={favorites.includes(id)}
            onClick={()=>onFavorite(id)}><Star size={18}/></button>
        </li>)}
      </ul>
    </section>
  </div>;
}
