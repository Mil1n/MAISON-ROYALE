import { ArrowDownRight, ArrowRight, BookOpen, CalendarDays, CheckCircle2, Gem, Palette, Sparkles, Trophy } from 'lucide-react';
import type { LoungeData } from '../lounge';
import '../royal-hall.css';

type RoyalGame = 'sudoku' | 'mahjong' | 'pyramid' | 'puzzle' | 'memory';
type RoyalTab = 'campaign' | 'daily' | 'points' | 'interior';
type Props = { data: LoungeData; onGame: (game: RoyalGame) => void; onTab: (tab: RoyalTab) => void };
const games = [
  { id: 'sudoku', title: 'Судоку', skill: 'Логика и внимание', rule: 'Заполните сетку 9 × 9 без повторов.' },
  { id: 'mahjong', title: 'Маджонг', skill: 'Наблюдательность', rule: 'Убирайте свободные пары одинаковых плиток.' },
  { id: 'pyramid', title: 'Пасьянс «Пирамида»', skill: 'Устный счёт', rule: 'Собирайте свободные пары с суммой 13.' },
  { id: 'puzzle', title: 'Пятнашки', skill: 'Пространственное мышление', rule: 'Перемещайте плитки, пока числа не встанут по порядку.' },
  { id: 'memory', title: 'Мемори', skill: 'Память', rule: 'Запоминайте символы и найдите восемь пар.' },
] as const;

function Ornament() {
  return <svg className="rh-ornament" viewBox="0 0 360 260" aria-hidden="true" focusable="false">
    <defs><linearGradient id="rh-metal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f3d9a1"/><stop offset=".55" stopColor="#b99251"/><stop offset="1" stopColor="#f7e4ba"/></linearGradient></defs>
    <g fill="none" stroke="url(#rh-metal)" strokeWidth="1.1">
      <circle cx="180" cy="130" r="105" opacity=".55"/><circle cx="180" cy="130" r="92" opacity=".32"/>
      <path d="M180 11 317 130 180 249 43 130Z" opacity=".45"/><path d="M180 35 289 130 180 225 71 130Z"/>
      <path d="M180 60 255 130 180 200 105 130Z" opacity=".7"/><path d="M180 82 230 130 180 178 130 130Z" fill="#d5b474" fillOpacity=".12"/>
      <path d="M180 98 210 130 180 162 150 130Z" fill="#e6c785" fillOpacity=".18"/><path d="M180 11V60m0 140v49M43 130h62m150 0h62M85 50l38 39m114 82 38 39M275 50l-38 39m-114 82-38 39" opacity=".55"/>
      <circle cx="180" cy="130" r="8" fill="#ead093" strokeWidth="2"/>
    </g><g fill="#d8b67a"><circle cx="180" cy="25" r="3"/><circle cx="180" cy="235" r="3"/><circle cx="75" cy="130" r="3"/><circle cx="285" cy="130" r="3"/></g>
  </svg>
}
function Illustration({game}:{game:RoyalGame}) {
  // Original decorative miniature diagrams: not screenshots or playable boards.
  if(game==='sudoku') return <div className="rh-art rh-art-sudoku" aria-hidden="true"><div className="rh-mini-sudoku">{Array.from('530070000600195000098000060800060003400803001700020006060000280000419005000080079',n=>n==='0'?'':n).map((v,i)=><span key={i} className={v?'rh-filled':''}>{v}</span>)}</div></div>;
  if(game==='mahjong') return <div className="rh-art rh-art-mahjong" aria-hidden="true"><div className="rh-mini-mahjong"><i>✿</i><i>●</i><i>✧</i><i>●</i><i>✿</i><i>✧</i></div></div>;
  if(game==='pyramid') return <div className="rh-art rh-art-pyramid" aria-hidden="true"><div className="rh-mini-pyramid"><span>13</span><div><span>6</span><span>7</span></div><div><span>4</span><span>9</span><span>8</span></div></div></div>;
  if(game==='puzzle') return <div className="rh-art rh-art-puzzle" aria-hidden="true"><div className="rh-mini-puzzle">{[1,2,3,4,5,6,7,8,9,10,12,15,13,14,11,0].map((n,i)=><span key={i} className={n===0?'rh-empty':n===11||n===12||n===15?'rh-highlight':''}>{n||''}</span>)}</div></div>;
  return <div className="rh-art rh-art-memory" aria-hidden="true"><div className="rh-mini-memory">{['✦','?','◆','?','?','◆','?','✦'].map((v,i)=><span className={v==='?'?'rh-hidden':''} key={i}>{v}</span>)}</div></div>;
}
const format = new Intl.NumberFormat('ru-RU');
export function RoyalHall({data,onGame,onTab}:Props) {
  const completed=games.reduce((total,g)=>total+(data.completed[g.id]??0),0);
  const explored=games.filter(g=>(data.completed[g.id]??0)>0).length;
  return <section className="royal-hall" aria-labelledby="rh-title">
    <header className="rh-hero">
      <Ornament/>
      <div className="rh-hero-copy">
        <p className="rh-kicker"><Gem size={16}/> MAISON ROYALE · ROYAL CLUB</p>
        <h2 id="rh-title">Зал логики <em>и мастерства</em></h2>
        <p className="rh-intro">Небольшие интеллектуальные игры, собственный темп и спокойная атмосфера. Выберите занятие по настроению.</p>
        <span className="rh-safe"><CheckCircle2 size={15}/> Без ставок и выплат · офлайн</span>
      </div>
      <div className="rh-hero-stats"><div><strong>{format.format(completed)}</strong><span>Решено игр</span></div><div><strong>{explored}<small> / {games.length}</small></strong><span>Направлений с результатом</span></div></div>
    </header>
    <div className="rh-quick-grid">
      <button className="rh-feature rh-campaign" type="button" onClick={()=>onTab('campaign')}>
        <span className="rh-feature-icon"><BookOpen size={24}/></span><span className="rh-feature-copy"><b>Кампания мастерства</b><span>Последовательность логических заданий. Продолжайте в удобном темпе.</span><small>Открыть кампанию <ArrowRight size={14}/></small></span><ArrowDownRight className="rh-feature-arrow" size={21}/>
      </button>
      <button className="rh-feature rh-daily" type="button" onClick={()=>onTab('daily')}>
        <span className="rh-feature-icon"><CalendarDays size={24}/></span><span className="rh-feature-copy"><b>Задание дня</b><span>Одна головоломка на сегодня. Без обязательной серии и спешки.</span><small>Открыть задание <ArrowRight size={14}/></small></span><ArrowDownRight className="rh-feature-arrow" size={21}/>
      </button>
    </div>
    <div className="rh-section-heading"><div><p className="rh-kicker">КОЛЛЕКЦИЯ ГОЛОВОЛОМОК</p><h3>Выберите игру</h3></div><span>5 самостоятельных игр</span></div>
    <div className="rh-games">
      {games.map((g,index)=><button key={g.id} type="button" className={`rh-game rh-game-${g.id}`} onClick={()=>onGame(g.id)} aria-label={g.title} aria-describedby={`rh-desc-${g.id}`}>
        <span className="rh-game-number">0{index+1}</span><Illustration game={g.id}/>
        <span className="rh-game-info"><span className="rh-skill">{g.skill}</span><strong>{g.title}</strong><span id={`rh-desc-${g.id}`} className="rh-rule">{g.rule}</span><span className="rh-game-bottom"><small>Решено: {format.format(data.completed[g.id]??0)}</small><span className="rh-play">Открыть <ArrowRight size={14}/></span></span></span>
      </button>)}
    </div>
    <div className="rh-extras"><button type="button" onClick={()=>onTab('points')}><Trophy size={20}/><span><b>Турнир по очкам</b><small>Локальные задания для компании</small></span><ArrowRight size={18}/></button><button type="button" onClick={()=>onTab('interior')}><Palette size={20}/><span><b>Интерьер клуба</b><small>Оформите пространство по вкусу</small></span><ArrowRight size={18}/></button></div>
    <p className="rh-footer"><Sparkles size={14}/> Прогресс хранится на этом устройстве. Миниатюры — декоративные схемы головоломок.</p>
  </section>
}
