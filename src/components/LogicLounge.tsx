import { useState } from 'react';
import { BookOpen, Crown, Trophy, CheckCircle, Brain, Palette, Compass, CalendarDays } from 'lucide-react';
import { saveRoom, enterRoom, skillGames, lessons, playSkillTurn, createSkillContest, questionFor, type LoungeData, type SkillGame, type PyramidCard } from '../lounge';
import { RoyalHall } from './RoyalHall';
import { RoyalCampaign } from './RoyalCampaign';
import { RoyalDaily } from './RoyalDaily';
import { RoyalPuzzles, type LogicGame } from './RoyalPuzzles';
import { RoyalInterior } from './RoyalInterior';
import { RoyalTournament } from './RoyalTournament';
import { newCampaignProgress, parseCampaignProgress } from '../royal-campaign';
import { newDailyProgress, mergeDailyProgress } from '../royal-daily';
import { newPuzzleRecords } from '../royal-puzzles';
import { newRoyalTournamentData } from '../royal-tournament';
import '../lounge.css';
import '../royal-shell.css';

export const loungeTabs=['academy','logic','campaign','daily','interior','points','rooms'] as const;
export type LoungeTab=typeof loungeTabs[number];
export function isLoungeTab(value:unknown):value is LoungeTab{return (loungeTabs as readonly unknown[]).includes(value)}
export const loungeTitles:Record<LoungeTab,string>={academy:'Академия',logic:'Логический зал',campaign:'Кампания',daily:'Задание дня',interior:'Интерьер клуба',points:'Турнир по очкам',rooms:'Комнаты и коллекция'};
type Props={tab:LoungeTab;data:LoungeData;names:string[];update:(fn:(old:LoungeData)=>LoungeData)=>boolean;onTab:(tab:LoungeTab)=>void};
const tabs=[['logic','Логический зал',Brain],['campaign','Кампания',Compass],['daily','Задание дня',CalendarDays],['academy','Академия',BookOpen],['points','Турнир по очкам',Trophy],['interior','Интерьер',Palette],['rooms','Комнаты и коллекция',Crown]] as const;
const namesMap:Record<SkillGame,string>={academy:'Академия',sudoku:'Судоку',mahjong:'Маджонг',pyramid:'Пирамида',puzzle:'Пятнашки',memory:'Мемори'};
function Action({children,onClick,disabled=false,primary=false}:{children:React.ReactNode;onClick:()=>void;disabled?:boolean;primary?:boolean}){
 return <button type="button" className={'logic-action'+(primary?' logic-primary':'')} onClick={onClick} disabled={disabled}>{children}</button>
}
export function LogicLounge({tab,data,names,update,onTab}:Props){
 const [game,setGame]=useState<LogicGame|null>(null);
 const [practice,setPractice]=useState(false);
 const [legacy,setLegacy]=useState(()=>!!data.contest);
 const finished=(g:SkillGame)=>update(old=>({...old,completed:{...old.completed,[g]:Math.min(1e9,old.completed[g]+1)}}));
 function navigate(next:LoungeTab){setGame(null);onTab(next)}
 // A second event can arrive before React has rendered the persisted profile.
 // Reject stale tournament/record mutations instead of overwriting newer progress.
 function guarded<T>(expected:T,read:(old:LoungeData)=>T,apply:(old:LoungeData)=>LoungeData){
  let accepted=false;
  try {
   const saved=update(old=>{if(JSON.stringify(read(old))!==JSON.stringify(expected))return old;accepted=true;return apply(old)});
   return saved&&accepted;
  }catch{return false}
 }
 function updateDaily(next:ReturnType<typeof newDailyProgress>){
  try{return update(old=>({...old,royalDaily:mergeDailyProgress(old.royalDaily??newDailyProgress(),next)}))}catch{return false}
 }
 return <div className="logic-lounge royal-hub">
  <p className="logic-safe"><CheckCircle size={16}/> Royal Club · самостоятельные логические игры и соревнования по навыкам. Без ставок, выплат и изменения баланса фишек.</p>
  <div className="logic-tabs" role="tablist" aria-label="Разделы Royal Club">{tabs.map(([key,label,Icon])=><button type="button" key={key} role="tab" aria-selected={tab===key} onClick={()=>navigate(key)}><Icon size={18}/>{label}</button>)}</div>
  {tab==='logic'&&(game?<><div className="logic-row royal-game-top"><Action onClick={()=>setGame(null)}>← Все логические игры</Action><strong>{namesMap[game]}</strong></div>
    <RoyalPuzzles key={game} game={game} records={data.royalRecords??newPuzzleRecords()} onComplete={records=>guarded(data.royalRecords??newPuzzleRecords(),old=>old.royalRecords??newPuzzleRecords(),old=>({...old,royalRecords:records,completed:{...old.completed,[game]:Math.min(1e9,old.completed[game]+1)}}))}/>
   </>:<RoyalHall data={data} onGame={setGame} onTab={navigate}/>)}
  {tab==='campaign'&&<RoyalCampaign progress={data.royalCampaign??newCampaignProgress()} onChange={next=>update(old=>({...old,royalCampaign:parseCampaignProgress({version:1,completed:[...new Set([...(old.royalCampaign?.completed??[]),...next.completed])]})}))}/>}
  {tab==='daily'&&<RoyalDaily progress={data.royalDaily??newDailyProgress()} onChange={updateDaily}/>}
  {tab==='academy'&&<><div className="logic-row"><Action primary={!practice} onClick={()=>setPractice(false)}>Правила и вопросы</Action><Action primary={practice} onClick={()=>setPractice(true)}>Учебная раздача 21</Action></div>{practice?<Practice21 onComplete={()=>finished('academy')}/>:<Academy onComplete={()=>finished('academy')}/>}</>}
  {tab==='interior'&&<RoyalInterior value={data.appearance} update={appearance=>update(old=>({...old,appearance}))}/>}
  {tab==='points'&&<><div className="royal-mode-switch"><Action primary={!legacy} onClick={()=>setLegacy(false)}>Многоборье Royal Club</Action><Action primary={legacy} onClick={()=>setLegacy(true)}>Классический блиц{data.contest?' · продолжить':''}</Action></div>{legacy?<Points data={data} names={names} update={update}/>:<RoyalTournament data={data.royalTournament??newRoyalTournamentData()} names={names} onChange={next=>guarded(data.royalTournament??newRoyalTournamentData(),old=>old.royalTournament??newRoyalTournamentData(),old=>({...old,royalTournament:next}))}/>}</>}
  {tab==='rooms'&&<Rooms data={data} update={update} onInterior={()=>navigate('interior')}/>}
 </div>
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
const cardRank=(n:number)=>n===1?'A':n===11?'J':n===12?'Q':n===13?'K':String(n);
const cardSuits=['♠','♥','♣','♦'];
function Card({card,select,disabled,onClick,location}:{card:PyramidCard;select:boolean;disabled?:boolean;onClick:()=>void;location:string}){
 return <button type="button" className="pyramid-card" data-red={card.suit%2===1} aria-pressed={select} disabled={disabled} aria-label={location+' '+cardRank(card.rank)+cardSuits[card.suit]} onClick={onClick}><b>{cardRank(card.rank)}</b><span>{cardSuits[card.suit]}</span></button>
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
