import { useState, type CSSProperties } from 'react';
import { Check, Layers, Lightbulb, Palette } from 'lucide-react';
import { appearances, type Appearance } from '../lounge';
import { royalPresets, activePreset, interiorGroups, interiorLabels, interiorPalette, presetAppearance, originalInterior, updateInteriorOption } from '../royal-interior';
import './royal-interior.css';

function RoomPreview({value,compact=false}:{value:Appearance;compact?:boolean}){
 const style={
  '--royal-wall':interiorPalette.hall[value.hall],
  '--royal-light':interiorPalette.light[value.light],
  '--royal-desk':interiorPalette.felt[value.felt],
  '--royal-tile':interiorPalette.cards[value.cards],
 } as CSSProperties;
 const description=`Предпросмотр: ${interiorLabels.hall[value.hall]}, ${interiorLabels.light[value.light]}, ${interiorLabels.felt[value.felt]}, ${interiorLabels.cards[value.cards]}`;
 return <div className={'royal-room-scene'+(compact?' royal-room-compact':'')} style={style} role={compact?undefined:'img'} aria-label={compact?undefined:description} aria-hidden={compact?true:undefined}>
  <div className="royal-room-wall" aria-hidden="true">
   <div className="royal-room-arch"><div className="royal-room-moon"/><div className="royal-room-star">✧</div></div>
   <div className="royal-room-shelf royal-room-shelf-left"><i/><i/><i/><i/></div>
   <div className="royal-room-shelf royal-room-shelf-right"><i/><i/><i/></div>
   <div className="royal-room-lamp"><i/><span/></div>
   <div className="royal-room-floor"/>
   <div className="royal-room-desk">
    <div className="royal-room-board">{[1,2,3,4,5,6,7,8,0].map((n,i)=><span key={i} data-empty={!n}>{n||''}</span>)}</div>
    <div className="royal-room-notebook"><i/><i/><i/></div>
    <div className="royal-room-plant"><i/><i/><i/><span/></div>
   </div>
  </div>
  {!compact&&<span className="royal-room-caption"><Layers size={15}/> Мастерская головоломок · живой предпросмотр</span>}
 </div>
}

export function RoyalInterior({value,update}:{value:Appearance;update:(next:Appearance)=>boolean}){
 const [notice,setNotice]=useState('');
 const current=activePreset(value);
 function apply(next:Appearance,description:string){
  setNotice(update(next)?description:'Не удалось сохранить оформление. Попробуйте ещё раз.');
 }
 return <section className="royal-interior" aria-labelledby="royal-interior-title">
  <header className="royal-interior-head">
   <span className="royal-interior-eyebrow"><Palette size={15}/> ROYAL CLUB · ЛОГИЧЕСКИЙ ЗАЛ</span>
   <h2 id="royal-interior-title">Свой интерьер</h2>
   <p>Выберите готовую атмосферу или настройте детали отдельно. Меняется только оформление зала головоломок, без ставок, покупок и изменений баланса.</p>
  </header>
  <div className="royal-interior-main">
   <div className="royal-interior-preview">
    <RoomPreview value={value}/>
    <div className="royal-room-description"><span><Lightbulb size={16}/> Сейчас</span><strong>{royalPresets.find(p=>p.id===current)?.title??'Индивидуальный интерьер'}</strong><small>{interiorLabels.hall[value.hall]} · {interiorLabels.light[value.light]}</small></div>
   </div>
   <div className="royal-presets">
    <h3>Три атмосферы</h3>
    {royalPresets.map(p=><button type="button" className="royal-preset" aria-pressed={current===p.id} key={p.id} onClick={()=>apply(presetAppearance(p.id),'Выбрано: '+p.title)}>
     <RoomPreview value={p.appearance} compact/>
     <span><strong>{p.title}</strong><small>{p.detail}</small></span>
     {current===p.id?<Check aria-hidden="true" size={18}/>:<span aria-hidden="true" className="royal-preset-indicator"/>}
    </button>)}
   </div>
  </div>
  <div className="royal-interior-custom">
   <h3>Точная настройка</h3>
   <p>«Из коллекции» возвращает исходный вид плиток и покрытия. Изменения применяются сразу и сохраняются в текущем профиле.</p>
   <div className="royal-interior-groups">
    {(Object.keys(appearances) as (keyof Appearance)[]).map(key=><fieldset key={key} className="royal-option-group">
     <legend>{interiorGroups[key]}</legend>
     <div>{appearances[key].map(option=><button type="button" aria-pressed={value[key]===option} key={option} onClick={()=>apply(updateInteriorOption(value,key,option),'Оформление изменено.')}>
      <span className="royal-color-chip" style={{background:interiorPalette[key][option]}} aria-hidden="true"/>{interiorLabels[key][option]}
     </button>)}</div>
    </fieldset>)}
   </div>
   <button type="button" className="logic-action royal-interior-reset" onClick={()=>apply(originalInterior(),'Исходное оформление восстановлено.')}>Вернуть исходное оформление</button>
   <p className="royal-interior-status" role="status">{notice}</p>
  </div>
 </section>
}
