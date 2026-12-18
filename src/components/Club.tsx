import { useState } from 'react';
import { Check, LockKeyhole, Trophy } from 'lucide-react';
import { achievements, badges, items, levelInfo, shop, type Item } from '../club';
import { gameTabs } from '../catalog';
import { money } from '../game';
import { PROFILE_AVATARS, type PlayerProfile } from '../profiles';
import type { Save } from '../storage';

export function Emblem({profile}:{profile:PlayerProfile}) {
  const avatar = profile.save.club.equipped.find(id => shop[id].group==='Аватар');
  return <span className="profile-icon member-icon" data-avatar={avatar ?? profile.avatar}
    data-equipped={profile.save.club.equipped.join(' ')} aria-hidden="true">
    {avatar ? shop[avatar].icon : PROFILE_AVATARS[profile.avatar].symbol}
  </span>;
}
export function Member({profile,openShop}:{profile:PlayerProfile;openShop:()=>void}) {
  const {count,played,earned,owned} = profile.save.club;
  const {level,title,progress} = levelInfo(count);
  const left = 10-progress;
  return <div className="club">
    <div className="member-card">
      <Emblem profile={profile}/><div><h3>{profile.name}</h3>
        <span>{title} · Уровень {level}</span>
        <progress aria-label="Прогресс уровня" value={progress} max={10}/>
        <small>До следующего уровня · {left} {left===1?'партия':left<5?'партии':'партий'}</small>
      </div>
    </div>
    <div className="club-facts">
      <span>Партий<b>{money(count)}</b></span><span>Столов<b>{played.length} / {gameTabs.length}</b></span>
      <span>Наград<b>{earned.length} / {badges.length}</b></span>
      <span>Предметов<b>{owned.length} / {items.length}</b></span>
    </div>
    <button className="club-btn" onClick={openShop}>Магазин и коллекция →</button>
    <h3>Достижения</h3>
    <div className="badge-grid">{badges.map(id=>{
      const won = earned.includes(id);
      return <div key={id} data-earned={won}>{won ? <Trophy aria-label="Получено"/> : <LockKeyhole aria-label="Закрыто"/>}
        <span><b>{achievements[id][0]}</b><small>{achievements[id][1]}</small></span></div>;
    })}</div>
  </div>;
}

export function Shop({save,buy}:{save:Save;buy:(id:Item)=>void}) {
  const [collection,setCollection] = useState(false);
  return <div className="club">
    <div className="shop-filter">
      <button className="club-btn" aria-pressed={!collection} onClick={()=>setCollection(false)}>Все предметы</button>
      <button className="club-btn" aria-pressed={collection} onClick={()=>setCollection(true)}>Мои · {save.club.owned.length}</button>
      <strong>{money(save.balance)} фишек</strong>
    </div>
    <p>Покупка сразу меняет оформление этого профиля. Выбранный предмет можно снять или заменить. На шансы в игре он не влияет.</p>
    {collection && !save.club.owned.length && <p>Здесь появятся купленные предметы.</p>}
    <div className="shop-grid">
      {items.filter(id=>!collection || save.club.owned.includes(id)).map(id=>{
        const {group,title,icon,cost} = shop[id];
        const owns = save.club.owned.includes(id), active = save.club.equipped.includes(id);
        return <article key={id} data-item={id}>
          <div className="swatch">{icon}</div>
          <small>{group}</small><b>{title}</b>
          <button className="club-btn" aria-pressed={active} disabled={!owns && save.balance<cost}
            onClick={()=>{if (owns || window.confirm('Купить «'+title+'» за '+money(cost)+' виртуальных фишек?')) buy(id);}}>
            {active ? <><Check size={14}/>Снять</> : owns ? 'Применить' : 'Купить · '+money(cost)}
          </button>
        </article>;
      })}
    </div>
  </div>;
}
