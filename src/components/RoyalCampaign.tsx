import {useRef,useState,type CSSProperties} from 'react';
import {ArrowLeft,CheckCircle,Lock,MapPin,RotateCcw,Lightbulb,ChevronRight} from 'lucide-react';
import {chapters,completeChallenge,parseCampaignProgress,unlockedChapter,pathCost,toggleLights,solved,type CampaignProgress,type Challenge} from '../royal-campaign';
import '../royal-campaign.css';

type Props={progress:CampaignProgress;onChange:(next:CampaignProgress)=>boolean};
const total=chapters.reduce((n,c)=>n+c.tasks.length,0);
const kindName={choice:'Дедукция',grid:'Числовая сетка',path:'Маршрут',lights:'Световая логика'};
function initial(task:Challenge):number|number[]|null {
 return task.kind==='choice'?null:task.kind==='grid'?[...task.given]:task.kind==='path'?[task.start]:[...task.initial];
}
export function RoyalCampaign({progress:onDisk,onChange}:Props){
 const progress=parseCampaignProgress(onDisk);
 const [active,setActive]=useState<string|null>(null);
 const [answer,setAnswer]=useState<number|number[]|null>(null);
 const [hint,setHint]=useState(false),[feedback,setFeedback]=useState<'wrong'|'solved'|'unsaved'|null>(null);
 const panel=useRef<HTMLElement>(null);
 const taskChapter=chapters.findIndex(c=>c.tasks.some(t=>t.id===active));
 const task=taskChapter>=0&&unlockedChapter(progress,taskChapter)?chapters[taskChapter].tasks.find(t=>t.id===active):undefined;
 const complete=progress.completed.length===total;
 function open(t:Challenge){setActive(t.id);setAnswer(initial(t));setHint(false);setFeedback(null);requestAnimationFrame(()=>panel.current?.focus());}
 function edit(next:number|number[]){setAnswer(next);setFeedback(null);}
 function check(){
  if(!task)return;
  if(!solved(task,answer)){setFeedback('wrong');return;}
  if(progress.completed.includes(task.id)||onChange(completeChallenge(progress,task.id)))setFeedback('solved');else setFeedback('unsaved');
 }
 const nextTask=task?chapters.flatMap(c=>c.tasks).find(t=>!progress.completed.includes(t.id)&&unlockedChapter(progress,chapters.findIndex(c=>c.tasks.includes(t)))):undefined;
 const done=feedback==='solved'||feedback==='unsaved';
 return <section className="royal-campaign" aria-label="Кампания логических испытаний">
  <header className="rc-hero"><div><p className="rc-eyebrow">ROYAL CLUB · КАМПАНИЯ</p><h2>Путь хранителя клуба</h2><p>Три главы, двенадцать логических задач. Изучайте закономерности, восстанавливайте узоры и прокладывайте маршруты в своём темпе.</p><span className="rc-safe"><CheckCircle size={15}/> Без ставок, фишек, призов и ограничений времени</span></div><div className="rc-completion"><b>{progress.completed.length}<span> / {total}</span></b><small>задач пройдено</small><progress aria-label="Прогресс кампании" value={progress.completed.length} max={total}/></div></header>
  {complete&&<div className="rc-banner" role="status"><CheckCircle size={22}/><div><strong>Кампания завершена</strong><p>Все задачи решены. Любую главу можно пройти повторно, не меняя общий прогресс.</p></div></div>}
  {task?<section className="rc-task" tabIndex={-1} ref={panel} aria-label={task.title}>
    <div className="rc-task-top"><button className="rc-btn" type="button" onClick={()=>setActive(null)}><ArrowLeft size={16}/> К главам</button><span>{chapters[taskChapter].title} · {kindName[task.kind]}</span></div>
    <h3>{task.title}</h3><p>{task.description}</p>
    {task.kind==='choice'&&<>{task.display&&<div className="rc-pattern" aria-label={'Последовательность: '+task.display.join(', ')}>{task.display.map((v,i)=><span key={i} data-blank={v==='?'}>{v}</span>)}</div>}<div className="rc-options" role="group" aria-label="Варианты ответа">{task.options.map((v,i)=><button type="button" key={v} aria-pressed={answer===i} disabled={done} onClick={()=>edit(i)}>{v}</button>)}</div></>}
    {task.kind==='grid'&&Array.isArray(answer)&&<div className="rc-board rc-grid" style={{'--rc-size':4} as CSSProperties} role="group" aria-label="Числовая сетка 4 на 4">{answer.map((v,i)=><label key={i} data-given={!!task.given[i]}>{task.given[i]?<span aria-label={`Строка ${Math.floor(i/4)+1}, столбец ${i%4+1}: ${v}`}>{v}</span>:<select value={v} aria-label={`Строка ${Math.floor(i/4)+1}, столбец ${i%4+1}`} disabled={done} onChange={(e)=>edit(answer.map((x,j)=>j===i?Number(e.target.value):x))}><option value={0}>·</option>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select>}</label>)}</div>}
    {task.kind==='path'&&Array.isArray(answer)&&<><div className="rc-board rc-path" style={{'--rc-size':task.size} as CSSProperties} role="group" aria-label="Поле маршрута">{task.costs.map((cost,i)=>{
     const wall=task.walls.includes(i),used=answer.includes(i),last=answer.at(-1)!,reachable=pathCost(task,[...answer,i])<Infinity;
     return <button type="button" key={i} className="rc-path-cell" data-used={used} data-wall={wall} data-current={i===last} disabled={done||wall||!reachable||last===task.end} onClick={()=>edit([...answer,i])} aria-label={`Клетка ${Math.floor(i/task.size)+1}, ${i%task.size+1}: ${wall?'стена':i===task.start?'вход':i===task.end?'цель, стоимость '+cost:'стоимость '+cost}${used?', в маршруте':''}`}>{wall?'▧':i===task.start?'Вход':i===task.end?<span className="rc-goal"><MapPin size={19}/><small>{cost}</small></span>:cost}</button>
    })}</div><div className="rc-task-top"><b>Стоимость: {pathCost(task,answer)} / {task.limit} · шагов: {answer.length-1}</b><button className="rc-btn" type="button" disabled={done||answer.length<=1} onClick={()=>edit(answer.slice(0,-1))}>Отменить шаг</button></div><small>Вход: верхний левый угол · цель: нижний правый угол. Соседние доступные клетки выделены.</small></>}
    {task.kind==='lights'&&Array.isArray(answer)&&<><div className="rc-board rc-lights" style={{'--rc-size':task.size} as CSSProperties} role="group" aria-label="Поле ламп">{answer.map((v,i)=><button type="button" key={i} aria-pressed={Boolean(v)} aria-label={`Лампа ${Math.floor(i/task.size)+1}, ${i%task.size+1}: ${v?'горит':'погашена'}`} disabled={done} data-lit={Boolean(v)} onClick={()=>edit(toggleLights(answer,task.size,i))}><Lightbulb size={24}/></button>)}</div><b>Горит ламп: {answer.filter(Boolean).length}</b></>}
    <div className="rc-controls"><button type="button" className="rc-btn rc-primary" disabled={answer===null||feedback==='solved'} onClick={check}>{feedback==='unsaved'?'Повторить сохранение':'Проверить решение'}</button><button type="button" className="rc-btn" aria-expanded={hint} onClick={()=>setHint(!hint)}><Lightbulb size={16}/> {hint?'Скрыть подсказку':'Подсказка'}</button><button type="button" className="rc-btn" onClick={()=>open(task)}><RotateCcw size={16}/> Начать заново</button></div>
    {hint&&<aside className="rc-note">{task.hint}</aside>}
    {feedback&&<div className="rc-feedback" data-state={feedback} role="status"><strong>{feedback==='wrong'?'Пока не решено':feedback==='unsaved'?'Решение верно, но прогресс не сохранён':'Решение верно!'}</strong><p>{feedback==='wrong'?'Проверьте условия и попробуйте ещё раз.':task.explanation}</p>{feedback==='solved'&&<div className="rc-controls"><button type="button" className="rc-btn" onClick={()=>setActive(null)}>К главам</button>{nextTask&&<button type="button" className="rc-btn rc-primary" onClick={()=>open(nextTask)}>Следующая задача <ChevronRight size={16}/></button>}</div>}</div>}
   </section>:<div className="rc-chapters">{chapters.map((c,index)=>{
     const openChapter=unlockedChapter(progress,index),count=c.tasks.filter(t=>progress.completed.includes(t.id)).length;
     return <article className="rc-chapter" key={c.title} data-locked={!openChapter}><header><span className="rc-chapter-symbol">{c.symbol}</span><div><p className="rc-eyebrow">ГЛАВА {String(index+1).padStart(2,'0')}</p><h3>{c.title}</h3><p>{c.subtitle}</p></div></header><div className="rc-chapter-progress"><span>{count} / {c.tasks.length}</span><progress aria-label={c.title} value={count} max={c.tasks.length}/>{!openChapter&&<Lock size={16}/>}</div>
      {c.tasks.map(t=><button type="button" className="rc-task-link" key={t.id} disabled={!openChapter} onClick={()=>open(t)}><span><b>{t.title}</b><small>{kindName[t.kind]}{progress.completed.includes(t.id)?' · Повторить':''}</small></span>{progress.completed.includes(t.id)?<CheckCircle size={19} aria-label="Решено"/>:openChapter?<ChevronRight size={18}/>:<Lock size={16}/>}</button>)}
      {!openChapter&&<small>Откроется после завершения предыдущей главы.</small>}
     </article>
    })}</div>}
  <p className="rc-foot">Сохраняются только завершённые задачи в локальном профиле клуба. Неоконченные ответы не записываются. Можно вернуться к любой открытой задаче.</p>
 </section>;
}
