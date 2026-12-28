import {useState,type FormEvent,type ReactNode} from 'react'
import {Brain,CheckCircle2,Grid3X3,Shapes,Trophy,Users,ArrowRight} from 'lucide-react'
import {abandonRoyalTournament,advanceRoyalTurn,beginRoyalTurn,hideRoyalMemory,royalKindLabels,royalRanking,royalSeat,royalSymbolNames,royalSymbols,royalTask,startRoyalTournament,submitRoyalAnswer,type RoyalRounds,type RoyalTask,type RoyalTournamentData} from '../royal-tournament'
import '../royal-tournament.css'
type Props={data:RoyalTournamentData;names:string[];onChange:(next:RoyalTournamentData)=>boolean}
const instructions={
  pattern:'В последовательности повторяется один и тот же блок из трёх символов. Какой символ должен быть следующим?',
  memory:'Запомните четыре отмеченные клетки. Скрытие сетки необратимо для этого хода.',
  sliding:'Слева текущая раскладка, справа цель. Перемещать можно только соседнюю с пустым местом плитку. Выберите первый ход, который позволяет получить цель ещё одним ходом.',
  match:'Найдите единственную раскладку, полностью совпадающую с образцом. Форма и положение символов важны; дополнительные попытки не предусмотрены.',
}
const glyphNames=(g:number)=>royalSymbolNames[g]
function Button({children,onClick,primary=false,disabled=false}:{children:ReactNode;onClick:()=>void;primary?:boolean;disabled?:boolean}){
  return <button type="button" className={'rt-action'+(primary?' rt-primary':'')} disabled={disabled} onClick={onClick}>{children}</button>
}
function Grid({values,variant,label}:{values:number[];variant:'memory'|'symbol'|'tile';label?:string}){
  const describe=variant==='memory'?'отмечены '+values.flatMap((v,i)=>v?['ряд '+(Math.floor(i/3)+1)+', столбец '+(i%3+1)]:[]).join('; '):
    values.map((v,i)=>'ряд '+(Math.floor(i/3)+1)+', столбец '+(i%3+1)+': '+(variant==='symbol'?glyphNames(v):v===0?'пусто':v)).join('; ')
  return <div className={'rt-grid rt-grid-'+variant} role="img" aria-label={(label?label+': ':'')+describe}>
    {values.map((v,i)=><span key={i} aria-hidden="true" data-value={v}>{variant==='memory'?(v?'●':'·'):variant==='symbol'?royalSymbols[v]:v||'—'}</span>)}
  </div>
}
function TaskView({task,preview,hide,answer}:{task:RoyalTask;preview:boolean;hide:()=>void;answer:(n:number)=>void}){
  return <div className="rt-task">
    <div><p className="rt-kicker">ЗАДАНИЕ · {royalKindLabels[task.kind].toUpperCase()}</p><h4>{royalKindLabels[task.kind]}</h4><p>{task.kind==='memory'&&!preview?'Выберите точную копию скрытой сетки. Показать образец повторно нельзя.':instructions[task.kind]}</p></div>
    {task.kind==='pattern'&&<>
      <div className="rt-pattern" aria-label={'Последовательность: '+task.sequence.map(glyphNames).join(', ')+', неизвестный символ'}>{task.sequence.map((v,i)=><span key={i} data-value={v} aria-hidden="true">{royalSymbols[v]}</span>)}<span aria-hidden="true" className="rt-missing">?</span></div>
      <div className="rt-symbol-choices">{task.choices.map((v,i)=><button type="button" key={i} aria-label={'Выбрать символ: '+glyphNames(v)} data-value={v} onClick={()=>answer(i)}>{royalSymbols[v]}</button>)}</div>
    </>}
    {task.kind==='memory'&&preview&&<div className="rt-preview"><Grid values={task.grid} variant="memory" label="Сетка для запоминания"/><Button primary onClick={hide}>Скрыть сетку и ответить <ArrowRight size={16}/></Button><small>Без таймера. Перед ходом договоритесь об одинаковом времени просмотра.</small></div>}
    {(task.kind==='memory'&&!preview||task.kind==='match')&&<>
      {task.kind==='match'&&<div className="rt-preview"><b>Образец</b><Grid values={task.grid} variant="symbol" label="Образец"/></div>}
      <div className="rt-grid-choices">{task.choices.map((v,i)=><button type="button" key={i} className="rt-choice" onClick={()=>answer(i)}><span>Вариант {i+1}</span><Grid values={v} variant={task.kind==='memory'?'memory':'symbol'}/></button>)}</div>
    </>}
    {task.kind==='sliding'&&<><div className="rt-sliding"><div><b>Сейчас</b><Grid values={task.grid} variant="tile" label="Текущая раскладка"/></div><div><b>Цель</b><Grid values={task.target} variant="tile" label="Целевая раскладка"/></div></div><div className="rt-symbol-choices">{task.choices.map((v,i)=><button type="button" key={i} onClick={()=>answer(i)} aria-label={'Передвинуть плитку '+v}>{v}</button>)}</div></>}
  </div>
}
function Leaderboard({ranking,rounds}:{ranking:ReturnType<typeof royalRanking>;rounds:number}){
  return <div className="rt-rank" aria-label="Турнирная таблица">{ranking.map(r=><article key={r.seat} className="rt-player">
    <span className="rt-place" aria-label={'Место '+r.place}>{r.place===1?'✦':r.place}</span>
    <div><strong>{r.name}</strong><small>Ответов {r.answered} / {rounds}</small></div><b>{r.score} / {rounds}</b>
  </article>)}</div>
}
function initialPlayers(names:string[]){
  const used=new Set<string>()
  return [0,1].map(i=>{let name=names[i]?.trim().slice(0,32)||'Игрок '+(i+1);if(used.has(name.toLowerCase())){let j=i+1;while(used.has(('Участник '+j).toLowerCase()))j++;name='Участник '+j}used.add(name.toLowerCase());return name})
}
export function RoyalTournament({data,names,onChange}:Props){
  const [players,setPlayers]=useState(()=>initialPlayers(names)),[rounds,setRounds]=useState<RoyalRounds>(4)
  const [error,setError]=useState(''),[completed,setCompleted]=useState<string|null>(null)
  function apply(action:()=>RoyalTournamentData){try{
    const next=action()
    if(onChange(next)){setError('');if(data.active&&!next.active&&next.archive[0]?.id===data.active.id)setCompleted(next.archive[0].id);return true}
    setError('Не удалось сохранить ход. Проверьте локальное хранилище и повторите.');return false
  }catch(e){setError(e instanceof Error?e.message:'Не удалось выполнить ход.');return false}}
  function start(e:FormEvent){e.preventDefault();if(apply(()=>startRoyalTournament(data,players,rounds)))setCompleted(null)}
  const active=data.active
  const turn=active?(active.phase==='feedback'?active.answers.length-1:active.answers.length):0
  const who=active?royalSeat(active,turn):null
  const task=active?royalTask(active,turn):null
  const final=completed?data.archive.find(a=>a.id===completed):undefined
  function newPlayer(){setPlayers(old=>{if(old.length>=6)return old;const used=new Set(old.map(n=>n.trim().toLowerCase()));let name=names[old.length]?.trim().slice(0,32)||'';let i=old.length+1;if(!name||used.has(name.toLowerCase())){while(used.has(('Игрок '+i).toLowerCase()))i++;name='Игрок '+i}return [...old,name]})}
  return <section className="rt-contest" aria-label="Royal Club · Турнир навыков">
    <header className="rt-banner"><div><p className="rt-kicker">ROYAL CLUB · ЛИГА ЛОГИКИ</p><h3>Турнир четырёх дисциплин</h3><p>2–6 участников на одном экране. Только задания на навыки: один верный ответ — одно очко. Без ставок, фишек, призов или выплат.</p></div><Trophy aria-hidden="true" size={40}/></header>
    {error&&<p role="alert" className="rt-alert">{error}</p>}
    {!active?<div className="rt-home">
      {final&&<div className="rt-finale"><CheckCircle2 size={26}/><div><h4>Турнир завершён</h4><p>Результаты сохранены. При равном счёте участники делят место.</p></div><Leaderboard ranking={royalRanking(final)} rounds={final.rounds}/></div>}
      <div className="rt-disciplines" aria-label="Дисциплины">{[[Shapes,'Закономерность','Визуальная последовательность'],[Brain,'Память','Четыре клетки сетки'],[Grid3X3,'Два хода','Логика перемещения'],[CheckCircle2,'Совпадение','Найдите точную копию']].map(([Icon,title,sub])=>{const Glyph=Icon as typeof Shapes;return <article key={String(title)}><Glyph size={24} aria-hidden="true"/><strong>{String(title)}</strong><small>{String(sub)}</small></article>})}</div>
      <form className="rt-form" onSubmit={start}>
        <h4><Users size={20}/> Участники</h4>
        <label>Раундов на участника<select value={rounds} onChange={e=>setRounds(Number(e.target.value) as RoyalRounds)}><option value={4}>4 · один цикл</option><option value={8}>8 · два цикла</option></select></label>
        <div className="rt-names">{players.map((v,i)=><label key={i}>Участник {i+1}<input required maxLength={32} value={v} onChange={e=>setPlayers(a=>a.map((n,j)=>i===j?e.target.value:n))}/></label>)}</div>
        <div className="rt-actions"><Button disabled={players.length>=6} onClick={newPlayer}>Добавить участника</Button><Button disabled={players.length<=2} onClick={()=>setPlayers(a=>a.slice(0,-1))}>Убрать последнего</Button></div>
        <p>Все получают одинаковое число заданий и одинаковую сложность в каждом раунде. Первый участник меняется от раунда к раунду; таймеров и бонусов за скорость нет. Честная игра зависит от договорённости передавать экран без подсказок.</p>
        <button type="submit" className="rt-action rt-primary">Начать турнир навыков</button>
      </form>
    </div>:who&&task&&<>
      <div className="rt-progress"><strong>Раунд {who.round+1} / {active.rounds}</strong><span>Ходы {active.answers.length} / {active.names.length*active.rounds}</span><progress aria-label="Завершённые ходы" value={active.answers.length} max={active.names.length*active.rounds}/></div>
      <Leaderboard ranking={royalRanking(active)} rounds={active.rounds}/>
      <div className="rt-turn"><div><span className="rt-kicker">{active.phase==='feedback'?'РЕЗУЛЬТАТ ХОДА':'ТЕКУЩИЙ УЧАСТНИК'}</span><strong>{active.names[who.seat]}</strong></div><span>{royalKindLabels[task.kind]}</span></div>
      {active.phase==='handoff'?<div className="rt-handoff"><Users aria-hidden="true" size={34}/><h4>Передайте экран следующему участнику</h4><p>Задание ещё скрыто. Когда участник готов, откройте его. Другие участники не подсказывают.</p><Button primary onClick={()=>apply(()=>beginRoyalTurn(data))}>Открыть задание · {active.names[who.seat]}</Button></div>:
        active.phase==='feedback'?<div className="rt-feedback" role="status"><h4>{active.answers[turn]===task.answer?'Верно · +1 очко':'Не совпало · 0 очков'}</h4><p>Ответ сохранён. Другие задания не показаны.</p><Button primary onClick={()=>apply(()=>advanceRoyalTurn(data))}>{active.answers.length===active.names.length*active.rounds?'Завершить и сохранить итоги':'Передать ход следующему'}</Button></div>:
        <TaskView task={task} preview={active.phase==='preview'} hide={()=>apply(()=>hideRoyalMemory(data))} answer={n=>apply(()=>submitRoyalAnswer(data,n))}/>}
      <div className="rt-actions"><Button onClick={()=>{if(window.confirm('Прервать незавершённый турнир? Его текущие очки не попадут в архив; завершённые турниры сохранятся.'))apply(()=>abandonRoyalTournament(data))}}>Прервать турнир</Button><small>Текущий этап сохраняется после каждого действия. Можно вернуться позже.</small></div>
    </>}
    <section className="rt-archive"><h4>Архив результатов</h4><p>Последние 24 завершённых турнира. При равном счёте место общее, имя не определяет победителя.</p>
      {!data.archive.length?<p>После первого турнира здесь появится итоговая таблица.</p>:data.archive.map(a=><details key={a.id} className="rt-record" open={a.id===completed||undefined}><summary>{new Date(a.ended).toLocaleDateString('ru-RU')} · {a.names.length} участника · {a.rounds} раунда</summary><Leaderboard ranking={royalRanking(a)} rounds={a.rounds}/></details>)}
    </section>
  </section>
}
