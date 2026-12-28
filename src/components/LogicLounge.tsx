import { useState, useEffect, type CSSProperties } from 'react';
import { BookOpen, Grid3X3, Crown, Trophy, Puzzle, RotateCcw, CheckCircle, Brain, Palette } from 'lucide-react';
import { adjacent, appearances, defaultAppearance, saveRoom, enterRoom, memoryDeal, skillGames, lessons, mahjongBoard, mahjongFree, newLounge, playSkillTurn, createSkillContest, pyramidDeal, pyramidFree, questionFor, slidingPuzzle, slidingSolved, sudokuPuzzle, validSudoku, type Appearance, type LoungeData, type SkillGame, type Tile, type PyramidCard } from '../lounge';
import '../lounge.css';

export type LoungeTab='academy'|'logic'|'interior'|'points'|'rooms';
type Props={tab:LoungeTab;data:LoungeData;names:string[];update:(fn:(old:LoungeData)=>LoungeData)=>boolean;onTab:(tab:LoungeTab)=>void};
const tabs=[['academy','Академия',BookOpen],['logic','Логический зал',Brain],['interior','Интерьер',Palette],['points','Турнир по очкам',Trophy],['rooms','Комнаты и коллекция',Crown]] as const;
const gameList=[['sudoku','Судоку','Заполните сетку 9 × 9','▦'],['mahjong','Маджонг','Удаляйте свободные пары','🀄'],['pyramid','Пасьянс «Пирамида»','Собирайте пары с суммой 13','♠'],['puzzle','Пятнашки','Соберите порядок от 1 до 15','◆'],['memory','Мемори','Найдите восемь пар','✦']] as const;
type LogicGame=typeof gameList[number][0];
const namesMap:Record<SkillGame,string>={academy:'Академия',sudoku:'Судоку',mahjong:'Маджонг',pyramid:'Пирамида',puzzle:'Пятнашки',memory:'Мемори'};
function Action({children,onClick,disabled=false,primary=false}:{children:React.ReactNode;onClick:()=>void;disabled?:boolean;primary?:boolean}){
 return <button type="button" className={'logic-action'+(primary?' logic-primary':'')} onClick={onClick} disabled={disabled}>{children}</button>
}
export function LogicLounge({tab,data,names,update,onTab}:Props){
 const [game,setGame]=useState<LogicGame|null>(null);
 const [practice,setPractice]=useState(false);
 const finished=(g:SkillGame)=>update(old=>({...old,completed:{...old.completed,[g]:Math.min(1e9,old.completed[g]+1)}}));
 return <div className="logic-lounge">
  <p className="logic-safe"><CheckCircle size={16}/> Отдельный зал навыков · без ставок, выплат и изменения баланса фишек.</p>
  <div className="logic-tabs" role="tablist">{tabs.map(([key,label,Icon])=><button type="button" key={key} role="tab" aria-selected={tab===key} onClick={()=>{setGame(null);onTab(key)}}><Icon size={16}/>{label}</button>)}</div>
  {tab==='academy'&&<><div className="logic-row"><Action primary={!practice} onClick={()=>setPractice(false)}>Правила и вопросы</Action><Action primary={practice} onClick={()=>setPractice(true)}>Учебная раздача 21</Action></div>{practice?<Practice21 onComplete={()=>finished('academy')}/>:<Academy onComplete={()=>finished('academy')}/>}</>}
  {tab==='logic'&&(game?<><div className="logic-row"><Action onClick={()=>setGame(null)}>← Все логические игры</Action><strong>{namesMap[game]}</strong></div>
   {game==='sudoku'?<Sudoku onComplete={()=>finished(game)}/>:game==='mahjong'?<Mahjong onComplete={()=>finished(game)}/>:game==='pyramid'?<Pyramid onComplete={()=>finished(game)}/>:game==='memory'?<Memory onComplete={()=>finished(game)}/>:<Sliding onComplete={()=>finished(game)}/>}
  </>:<><div className="logic-cards">{gameList.map(([key,title,description,mark])=><button key={key} type="button" onClick={()=>setGame(key)} className="logic-card"><span className="logic-glyph">{mark}</span><strong>{title}</strong><small>{description}</small><small>Решено: {data.completed[key]}</small></button>)}</div><p>Все игры самостоятельные, работают офлайн и не влияют на фишки.</p></>)}
  {tab==='interior'&&<Interior value={data.appearance} update={appearance=>update(old=>({...old,appearance}))}/>}
  {tab==='points'&&<Points data={data} names={names} update={update}/>}
  {tab==='rooms'&&<Rooms data={data} update={update} onInterior={()=>onTab('interior')}/>}
 </div>
}
const memorySymbols=['◆','●','✦','☘','☀','♥','▲','■'];
function Memory({onComplete}:{onComplete:()=>boolean}){
 const [deck,setDeck]=useState(()=>memoryDeal()),[open,setOpen]=useState<number[]>([]),[matched,setMatched]=useState<number[]>([]),[turns,setTurns]=useState(0),[saved,setSaved]=useState(false),[done,setDone]=useState(false);
 const blocked=open.length===2;
 useEffect(()=>{if(open.length!==2)return;const timer=window.setTimeout(()=>setOpen([]),850);return()=>window.clearTimeout(timer)},[open]);
 function tap(i:number){
  if(blocked||done||open.includes(i)||matched.includes(i))return;
  if(open.length===0){setOpen([i]);return}
  const a=open[0];setTurns(n=>n+1);
  if(deck[a]===deck[i]){const next=[...matched,a,i];setMatched(next);setOpen([]);if(next.length===16){setSaved(onComplete());setDone(true)}}else setOpen([a,i]);
 }
 function restart(){setDeck(memoryDeal());setOpen([]);setMatched([]);setTurns(0);setDone(false);setSaved(false)}
 return <section className="logic-box"><h3>Мемори</h3><p>Откройте две плитки и запомните их. Совпадающие пары остаются видимыми. Никаких ставок, фишек и выплат.</p><div className="logic-row"><b>Пар: {matched.length/2}/8 · попыток: {turns}</b><Action onClick={restart}>Новая раскладка</Action></div><div className="logic-board memory-board">{deck.map((v,i)=>{const shown=open.includes(i)||matched.includes(i);return <button key={i} type="button" className="logic-tile" disabled={blocked||done||shown} aria-label={'Плитка '+(i+1)+(shown?', '+memorySymbols[v]:', закрыта')} aria-pressed={shown} onClick={()=>tap(i)}>{shown?memorySymbols[v]:'?'}</button>})}</div>{done&&<Win saved={saved} onRestart={restart} label="Все пары найдены!"/>}</section>
}
function Rooms({data,update,onInterior}:{data:LoungeData;update:(fn:(old:LoungeData)=>LoungeData)=>boolean;onInterior:()=>void}){
 const [name,setName]=useState(''),[note,setNote]=useState('');
 const stamps=skillGames.filter(g=>data.completed[g]>0);
 return <section className="logic-box"><h3>Локальные комнаты клуба</h3><p>Сохраните до шести именованных вариантов интерьера. Вход в комнату меняет только оформление. Это локальные пресеты: сетевых комнат, ставок, выплат или покупок нет.</p><Action onClick={onInterior}>Настроить интерьер</Action><form className="tourney-form" onSubmit={e=>{e.preventDefault();try{const next=saveRoom(data,name);if(update(()=>next)){setName('');setNote('Комната сохранена.')}}catch(err){setNote((err as Error).message)}}}><label>Имя комнаты<input required maxLength={30} value={name} onChange={e=>setName(e.target.value)}/></label><button type="submit" className="logic-action logic-primary">Сохранить текущий интерьер</button></form>
 {data.rooms.map((r,i)=><div className="logic-row" key={r.name}><b>{r.name}</b><Action onClick={()=>{if(update(old=>enterRoom(old,i)))setNote('Вы вошли в комнату «'+r.name+'».')}}>Войти</Action><Action onClick={()=>{if(window.confirm('Удалить пресет комнаты?'))update(old=>({...old,rooms:old.rooms.filter((_,j)=>j!==i)}))}}>Удалить</Action></div>)}<p role="status">{note}</p>
 <h3>Коллекция значков навыков · {stamps.length}/{skillGames.length}</h3><div className="logic-cards">{skillGames.map(g=><article key={g} className="logic-card"><span className="logic-glyph">{data.completed[g]>0?'✦':'○'}</span><b>{namesMap[g]}</b><small>{data.completed[g]>0?'Получен · '+data.completed[g]+' завершено':'Завершите игру, чтобы открыть'}</small></article>)}</div><p>Значки не имеют стоимости, не меняют баланс и не обмениваются на призы.</p></section>
}
function Academy({onComplete}:{onComplete:()=>boolean}){
 const [index,setIndex]=useState(0),[answer,setAnswer]=useState<number|null>(null),[score,setScore]=useState(0),[finished,setFinished]=useState(false),[saved,setSaved]=useState(false);
 const q=lessons[index];
 if(finished)return <section className="logic-box logic-center"><BookOpen size={36}/><h3>Тренировка завершена</h3><div className="logic-score">{score} / {lessons.length}</div><p>Проверка знаний, не соревнование за фишки. {saved?'Результат сохранён в профиле.':'Результат не удалось сохранить.'}</p><Action primary onClick={()=>{setIndex(0);setScore(0);setAnswer(null);setFinished(false);setSaved(false)}}>Повторить тренировку</Action></section>
 return <section className="logic-box"><div className="logic-row"><h3>Правила за игровым столом</h3><span>{index+1} / {lessons.length}</span></div><progress value={index+(answer===null?0:1)} max={lessons.length}/><p>Ответьте на вопрос, затем прочитайте объяснение. Виртуальный баланс не меняется.</p><h4>{q.prompt}</h4>
 <div className="logic-answers">{q.choices.map((choice,i)=><button type="button" key={i} disabled={answer!==null} data-correct={answer!==null&&i===q.answer} data-wrong={answer===i&&i!==q.answer} onClick={()=>{if(answer!==null)return;setAnswer(i);if(i===q.answer)setScore(s=>s+1)}}>{choice}</button>)}</div>
 {answer!==null&&<div className="logic-explain"><b>{answer===q.answer?'Верно!':'Разберём правило'}</b><p>{q.explain}</p><Action primary onClick={()=>{if(index===lessons.length-1){setSaved(onComplete());setFinished(true)}else{setAnswer(null);setIndex(i=>i+1)}}}>{index===lessons.length-1?'Завершить':'Следующий вопрос'}</Action></div>}
 </section>
}
const practiceHands=[[8,4,7,5],[1,6,9,3],[10,2,4,5],[1,1,7,9]];
function handValue(cards:number[]){let total=cards.reduce((a,b)=>a+(b===1?11:b),0);let aces=cards.filter(x=>x===1).length;while(total>21&&aces>0){total-=10;aces--}return total}
function Practice21({onComplete}:{onComplete:()=>boolean}){
 const [round,setRound]=useState(0),[count,setCount]=useState(2),[done,setDone]=useState(false),[saved,setSaved]=useState(false);
 const hand=practiceHands[round%practiceHands.length],shown=hand.slice(0,count),total=handValue(shown);
 function finish(){setSaved(onComplete());setDone(true)}
 function draw(){const n=count+1;setCount(n);if(handValue(hand.slice(0,n))>=21||n===hand.length){finish()}}
 return <section className="logic-box"><h3>Тренировка счёта карт</h3><p>Учебная, заранее заданная последовательность. Нажмите «Взять карту» и посчитайте сумму до 21. Туз считается за 11, пока это не приводит к перебору, затем за 1. Это демонстрация правил, без дилера, ставок или выигрыша.</p>
 <div className="pyramid-stock">{shown.map((n,i)=><Card key={i} card={{rank:n,suit:i%4}} select={false} disabled onClick={()=>{}} location={'Учебная карта '+(i+1)}/>)}<div className="logic-score">{total}</div></div>
 {!done?<div className="logic-row"><Action primary onClick={draw}>Взять карту</Action><Action onClick={finish}>Завершить упражнение</Action></div>:<><p>{total>21?'Сумма превышает 21 — перебор.':total===21?'Сумма ровно 21.':'Упражнение завершено. Сумма карты: '+total+'.'}</p><Win label="Упражнение завершено" saved={saved} onRestart={()=>{setRound(r=>r+1);setCount(2);setDone(false);setSaved(false)}}/></>}
 </section>
}
function Win({saved,onRestart,label='Решено!' }:{saved:boolean;onRestart:()=>void;label?:string}){
 return <div className="logic-result" role="status"><CheckCircle size={22}/><div><b>{label}</b><p>{saved?'Результат сохранён.':'Не удалось сохранить результат; баланс не изменён.'}</p></div><Action onClick={onRestart}>Новая игра</Action></div>
}
function Sudoku({onComplete}:{onComplete:()=>boolean}){
 const [p,setP]=useState(()=>sudokuPuzzle()),[board,setBoard]=useState(p.given),[selected,setSelected]=useState<number|null>(null),[done,setDone]=useState(false),[saved,setSaved]=useState(false),[hint,setHint]=useState('');
 function restart(){const q=sudokuPuzzle();setP(q);setBoard(q.given);setSelected(null);setDone(false);setSaved(false);setHint('')}
 function put(value:number){if(selected===null||p.given[selected]||done)return;const next=[...board];next[selected]=value;setBoard(next);setHint('');if(validSudoku(next)){setSaved(onComplete());setDone(true)}}
 return <div className="logic-box"><p>Числа от 1 до 9 не должны повторяться в строке, столбце и квадрате 3 × 3. Выберите пустую клетку и число. Светлые числа — условия задачи.</p>
 <div className="logic-board sudoku-board" role="group" aria-label="Поле судоку">{board.map((v,i)=><button key={i} type="button" className={'sudoku-cell'+(i%9===2||i%9===5?' box-right':'')+(Math.floor(i/9)===2||Math.floor(i/9)===5?' box-bottom':'')} aria-label={'Клетка '+(Math.floor(i/9)+1)+', '+(i%9+1)+(v?', число '+v:', пусто')} aria-pressed={selected===i} data-given={!!p.given[i]} data-conflict={!!v&&!p.given[i]&&board.some((n,j)=>j!==i&&n===v&&(Math.floor(j/9)===Math.floor(i/9)||j%9===i%9||(Math.floor(j/27)===Math.floor(i/27)&&Math.floor(j%9/3)===Math.floor(i%9/3))))} disabled={done||!!p.given[i]} onClick={()=>setSelected(i)}>{v||''}</button>)}</div>
 <div className="logic-number-pad">{Array.from({length:9},(_,i)=><Action key={i} onClick={()=>put(i+1)} disabled={selected===null||done}>{i+1}</Action>)}</div>
 <div className="logic-row"><Action disabled={selected===null||done} onClick={()=>put(0)}>Стереть</Action><Action disabled={selected===null||done} onClick={()=>{if(selected!==null){setHint('Подсказка: в выбранной клетке '+p.solution[selected]);put(p.solution[selected]);setHint('Подсказка заполнена.')}}}>Подсказка</Action><Action onClick={restart}>Новая сетка</Action></div>{hint&&<p role="status">{hint}</p>}{done&&<Win saved={saved} onRestart={restart}/>}</div>
}
const suits=['●','│','◆'],tileLabel=(i:number)=>suits[Math.floor(i/6)]+String(i%6+1);
function Mahjong({onComplete}:{onComplete:()=>boolean}){
 const [board,setBoard]=useState<Tile[]>(()=>mahjongBoard()),[selected,setSelected]=useState<number|null>(null),[done,setDone]=useState(false),[saved,setSaved]=useState(false),[message,setMessage]=useState('');
 function restart(){setBoard(mahjongBoard());setSelected(null);setDone(false);setSaved(false);setMessage('')}
 function tap(i:number){if(!mahjongFree(board,i)||done)return;if(selected===null||selected===i){setSelected(selected===i?null:i);return}if(board[selected]!==board[i]){setSelected(i);setMessage('Выберите одинаковые свободные плитки.');return}const next=[...board];next[selected]=next[i]=null;setBoard(next);setSelected(null);setMessage('Пара открыта.');if(next.every(n=>n===null)){setSaved(onComplete());setDone(true)}}
 return <section className="logic-box"><p>Маджонг-солитер с плоской раскладкой. Найдите пару одинаковых плиток; хотя бы одна сторона каждой плитки должна быть свободна. Раскладка создаётся с гарантированным путём решения.</p>
 <div className="logic-row"><b>Осталось: {board.filter(n=>n!==null).length}</b><Action onClick={restart}>Новая раскладка</Action></div>
 <div className="logic-board mahjong-board">{board.map((v,i)=>v===null?<span key={i} className="tile-empty"/>:<button key={i} disabled={!mahjongFree(board,i)||done} type="button" className="logic-tile" data-suit={Math.floor(v/6)} aria-label={'Плитка '+tileLabel(v)} aria-pressed={selected===i} onClick={()=>tap(i)}><b>{suits[Math.floor(v/6)]}</b><small>{v%6+1}</small></button>)}</div><p role="status">{message}</p>{done&&<Win saved={saved} onRestart={restart}/>}</section>
}
function Sliding({onComplete}:{onComplete:()=>boolean}){
 const [board,setBoard]=useState(()=>slidingPuzzle()),[moves,setMoves]=useState(0),[done,setDone]=useState(false),[saved,setSaved]=useState(false);
 function restart(){setBoard(slidingPuzzle());setMoves(0);setDone(false);setSaved(false)}
 function tap(i:number){const z=board.indexOf(0);if(!adjacent(z,i)||done)return;const a=[...board];[a[z],a[i]]=[a[i],a[z]];setBoard(a);setMoves(m=>m+1);if(slidingSolved(a)){setSaved(onComplete());setDone(true)}}
 return <section className="logic-box"><p>Передвигайте плитки на свободное место. Соберите числа по порядку, оставив пустую клетку справа внизу. Каждая раскладка заведомо решаема.</p><div className="logic-row"><b>Ходов: {moves}</b><Action onClick={restart}>Новый пазл</Action></div><div className="logic-board sliding-board">{board.map((v,i)=>v?<button type="button" key={v} disabled={!adjacent(i,board.indexOf(0))||done} className="sliding-tile" aria-label={'Плитка '+v} onClick={()=>tap(i)}>{v}</button>:<span key="empty" className="sliding-empty" aria-label="Пустая клетка"/>)}</div>{done&&<Win saved={saved} onRestart={restart}/>}</section>
}
const cardRank=(n:number)=>n===1?'A':n===11?'J':n===12?'Q':n===13?'K':String(n);
const cardSuits=['♠','♥','♣','♦'];
function Card({card,select,disabled,onClick,location}:{card:PyramidCard;select:boolean;disabled?:boolean;onClick:()=>void;location:string}){
 return <button type="button" className="pyramid-card" data-red={card.suit%2===1} aria-pressed={select} disabled={disabled} aria-label={location+' '+cardRank(card.rank)+cardSuits[card.suit]} onClick={onClick}><b>{cardRank(card.rank)}</b><span>{cardSuits[card.suit]}</span></button>
}
function Pyramid({onComplete}:{onComplete:()=>boolean}){
 const [deck,setDeck]=useState(()=>pyramidDeal()),[board,setBoard]=useState<(PyramidCard|null)[]>(deck.slice(0,28)),[stock,setStock]=useState(deck.slice(28)),[waste,setWaste]=useState<PyramidCard[]>([]),[selected,setSelected]=useState<number|'waste'|null>(null),[done,setDone]=useState(false),[saved,setSaved]=useState(false),[message,setMessage]=useState('');
 function restart(){const d=pyramidDeal();setDeck(d);setBoard(d.slice(0,28));setStock(d.slice(28));setWaste([]);setSelected(null);setDone(false);setSaved(false);setMessage('')}
 function tap(i:number|'waste'){
  if(done||typeof i==='number'&&!pyramidFree(board,i))return;
  const card=i==='waste'?waste.at(-1):board[i];if(!card)return;
  if(selected===i){setSelected(null);return}
  const prev=selected==='waste'?waste.at(-1):selected!==null?board[selected]:null;
  if(card.rank===13||prev&&prev.rank+card.rank===13){
   const remove=card.rank===13?[i]:[i,selected!];const next=[...board];let nextW=[...waste];
   for(const pos of remove){if(pos==='waste')nextW=nextW.slice(0,-1);else next[pos]=null}
   setBoard(next);setWaste(nextW);setSelected(null);setMessage(card.rank===13?'Король убран.':'Пара с суммой 13 убрана.');
   if(next.every(x=>x===null)){setSaved(onComplete());setDone(true)}
  }else if(prev){setSelected(i);setMessage('Нужна сумма 13. Король удаляется отдельно.')}
  else setSelected(i);
 }
 function draw(){if(done)return;setSelected(null);if(stock.length){setWaste(w=>[...w,stock[0]]);setStock(s=>s.slice(1));setMessage('Открыта карта из колоды.')}else if(waste.length){setStock([...waste]);setWaste([]);setMessage('Повторный проход колоды.')}else setMessage('Колода пуста. Можно начать новую игру.')}
 return <section className="logic-box"><p>Классический пасьянс «Пирамида». Убирайте пары открытых карт с суммой 13: туз — 1, валет — 11, дама — 12, король — 13 и убирается один. Закрытые карты нельзя выбирать. Карты из остатка колоды помогают очистить поле.</p><div className="logic-row"><b>На поле: {board.filter(Boolean).length}</b><Action onClick={restart}>Новая раздача</Action></div>
 <div className="pyramid-board">{Array.from({length:7},(_,r)=><div className="pyramid-row" key={r}>{Array.from({length:r+1},(_,c)=>{const i=r*(r+1)/2+c,card=board[i];return card?<Card key={i} card={card} select={selected===i} disabled={done||!pyramidFree(board,i)} onClick={()=>tap(i)} location={'Карта '+(i+1)}/>:<span key={i} className="pyramid-gap"/>})}</div>)}</div>
 <div className="pyramid-stock"><Action onClick={draw} disabled={done}>Колода · {stock.length} {stock.length?'':'↻'}</Action>{waste.length?<Card card={waste.at(-1)!} select={selected==='waste'} onClick={()=>tap('waste')} location="Открытая карта"/>:<span className="pyramid-gap"/>}<small>{message||'Откройте карту из колоды или выберите свободную карту.'}</small></div>{done&&<Win saved={saved} onRestart={restart} label="Пирамида разобрана!"/>}</section>
}
const optionLabels:Record<string,string>={classic:'Классический',emerald:'Изумруд',midnight:'Полночь',amber:'Янтарь',normal:'Обычный',soft:'Мягкий свет',bright:'Яркий свет',original:'Из коллекции',burgundy:'Бордо',navy:'Сапфир',ivory:'Слоновая кость',gold:'Золото',slate:'Графит'};
const optionGroup:Record<keyof Appearance,string>={hall:'Обстановка зала',light:'Освещение',felt:'Сукно стола',cards:'Оформление карт'};
const palette:Record<keyof Appearance,Record<string,string>>={hall:{classic:'#0b211c',emerald:'#23583c',midnight:'#16324c',amber:'#70481e'},light:{normal:'#c9b57e',soft:'#7f6d5f',bright:'#fff1ce'},felt:{original:'#154632',emerald:'#1c674a',burgundy:'#6c293a',navy:'#23466e'},cards:{original:'#fff5da',ivory:'#f7ecd5',gold:'#dbb975',slate:'#526776'}};
function Interior({value,update}:{value:Appearance;update:(a:Appearance)=>boolean}){
 return <section className="logic-box"><p>Меняйте обстановку бесплатно. Выбранные в магазине вещи сохраняются: «Из коллекции» возвращает их оформление. Интерьер влияет только на внешний вид.</p><div className="interior-preview" style={{'--preview-hall':palette.hall[value.hall],'--preview-felt':palette.felt[value.felt],'--preview-card':palette.cards[value.cards],'--preview-light':palette.light[value.light]} as CSSProperties}><div className="interior-lamp">✦</div><div className="interior-table"><span>♣</span><div className="interior-card-demo">A♥</div><span>◆</span></div><b>MAISON ROYALE</b></div>
 {Object.entries(appearances).map(([key,options])=>{const k=key as keyof Appearance;return <div key={k} className="interior-group"><b>{optionGroup[k]}</b><div>{options.map(opt=><button key={opt} type="button" aria-pressed={value[k]===opt} onClick={()=>update({...value,[k]:opt})}><i style={{background:palette[k][opt]}}/>{optionLabels[opt]}</button>)}</div></div>})}
 <Action onClick={()=>update({...defaultAppearance})}>Вернуть исходное оформление</Action></section>
}
function Points({data,names,update}:{data:LoungeData;names:string[];update:(fn:(old:LoungeData)=>LoungeData)=>boolean}){
 const [players,setPlayers]=useState([names[0]||'Игрок 1',names[1]||'Игрок 2']),[rounds,setRounds]=useState(3),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[ready,setReady]=useState(false);
 const contest=data.contest;
 function next(answer:number){try{let result:ReturnType<typeof playSkillTurn>|undefined;const ok=update(old=>{result=playSkillTurn(old,answer);return result.data});if(ok&&result){setFeedback(result.correct?'Ответ верный · +100 очков':'Ответ неверен · 0 очков');setReady(false)}}catch(e){setError((e as Error).message)}}
 return <section className="logic-box points-contest"><p>Локальный логический блиц: 2–6 участников передают устройство друг другу. Верный ответ приносит 100 очков; ошибки не штрафуются. Участники отвечают на задачи одинакового типа, но с разными числами. Никаких ставок и фишек.</p>
 {error&&<p role="alert">{error}</p>}{!contest?<form className="tourney-form" onSubmit={e=>{e.preventDefault();try{const c=createSkillContest(players,rounds);if(update(old=>({...old,contest:c}))){setReady(false);setFeedback('');setError('')}}catch(err){setError((err as Error).message)}}}>
 <label>Раундов на участника<select value={rounds} onChange={e=>setRounds(+e.target.value)}>{[3,5,10].map(r=><option key={r}>{r}</option>)}</select></label>
 {players.map((v,i)=><label key={i}>Участник {i+1}<input required maxLength={32} value={v} onChange={e=>setPlayers(a=>a.map((n,j)=>i===j?e.target.value:n))}/></label>)}
 <Action disabled={players.length>=6} onClick={()=>setPlayers(a=>[...a,names[a.length]||''])}>Добавить участника</Action><Action disabled={players.length<=2} onClick={()=>setPlayers(a=>a.slice(0,-1))}>Убрать последнего</Action><button type="submit" className="logic-action logic-primary">Начать блиц</button></form>:<>
 <div className="logic-row"><h3>Раунд {1+Math.floor(contest.turn/contest.names.length)} / {contest.rounds}</h3><small>Ход {contest.turn+1} из {contest.rounds*contest.names.length}</small></div>
 <div className="points-scores">{contest.names.map((n,i)=><div key={n}><span>{n}</span><b>{contest.scores[i]} оч.</b></div>)}</div>
 {feedback&&<p role="status">{feedback}</p>}{ready?<><h4>{contest.names[contest.turn%contest.names.length]}: {questionFor(contest).prompt}</h4><div className="logic-answers">{questionFor(contest).choices.map((v,i)=><button type="button" key={i} onClick={()=>next(i)}>{v}</button>)}</div></>:<Action primary onClick={()=>setReady(true)}>Передать ход · {contest.names[contest.turn%contest.names.length]}</Action>}
 <Action onClick={()=>{if(window.confirm('Прервать текущий блиц? Архив завершённых турниров останется.'))update(old=>({...old,contest:null}))}}>Прервать блиц</Action></>}
 {!contest&&feedback&&<p role="status">{feedback} · Турнир завершён и добавлен в архив.</p>}
 <h3>Архив результатов</h3>{!data.archive.length?<p>После первого завершённого турнира здесь появится итоговая таблица.</p>:<div className="points-archive">{data.archive.map(a=>{const ranking=a.names.map((n,i)=>({n,score:a.scores[i]})).sort((x,y)=>y.score-x.score);return <article key={a.id}><div className="logic-row"><b>{new Date(a.ended).toLocaleDateString('ru-RU')}</b><small>{a.rounds} раунда(ов)</small></div>{ranking.map(r=><div key={r.n} className="logic-row"><span>{r.score===ranking[0].score?'🏆 ':''}{r.n}</span><b>{r.score} оч.</b></div>)}</article>})}</div>}
 </section>
}
