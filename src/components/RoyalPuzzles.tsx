import {useState,useRef,useEffect,type ReactNode} from 'react';
import {adjacent,mahjongFree,pyramidFree,slidingSolved,validSudoku,type PyramidCard} from '../lounge';
import {levels,completedRecord,memoryPuzzle,royalSudoku,sudokuCandidates,royalSliding,slidingHint,royalMahjong,mahjongHint,royalPyramid,pyramidHint,type LogicGame,type Difficulty,type PuzzleRecords} from '../royal-puzzles';
import '../royal-puzzles.css';
export type {LogicGame,PuzzleRecords} from '../royal-puzzles';
type Props={game:LogicGame;records:PuzzleRecords;onComplete:(next:PuzzleRecords)=>boolean};
type GameProps={difficulty:Difficulty;finish:(moves:number,assisted:boolean)=>boolean;restart:()=>void};
const titles={sudoku:'Судоку',mahjong:'Маджонг',pyramid:'Пирамида',puzzle:'Пятнашки',memory:'Мемори'};
const labels={easy:'Лёгкий',normal:'Обычный',hard:'Сложный',classic:'Классический'};
function Button({children,onClick,disabled=false}:{children:ReactNode;onClick:()=>void;disabled?:boolean}){return <button className="logic-action" type="button" disabled={disabled} onClick={onClick}>{children}</button>}
export function RoyalPuzzles({game,records,onComplete}:Props){
 const [level,setLevel]=useState<Difficulty>(game==='pyramid'?'classic':'normal'),[round,next]=useState(0);
 const d=levels[game].includes(level)?level:levels[game][0],r=records[game]?.[d];
 const restart=()=>next(x=>x+1);
 const finish=(moves:number,assisted:boolean)=>onComplete(completedRecord(records,game,d,moves,assisted));
 const Component={memory:Memory,sudoku:Sudoku,puzzle:Sliding,mahjong:Mahjong,pyramid:Pyramid}[game];
 return <section className="royal-puzzles"><header className="royal-puzzle-header"><div><small>ROYAL PUZZLES · ЗАЛ НАВЫКОВ</small><h3>{titles[game]}</h3><p>Локальные рекорды, без ставок и призов. Лучший результат учитывает только игры без помощи.</p></div><div className="royal-levels" role="group" aria-label="Сложность">{levels[game].map(v=><button type="button" key={v} aria-pressed={d===v} onClick={()=>{if(d!==v){setLevel(v);restart()}}}>{labels[v]}</button>)}</div><div className="royal-puzzle-stats"><span>Решено <b>{r?.completed??0}</b></span><span>Без помощи · рекорд ходов/попыток <b>{r?.best??'—'}</b></span><span>С помощью <b>{r?.assisted??0}</b></span></div></header>
 <Component key={game+':'+d+':'+round} difficulty={d} finish={finish} restart={restart}/></section>
}
function useRound<T>(initial:()=>T,finish:GameProps['finish']){
 const [value,setValue]=useState(initial),[history,setHistory]=useState<T[]>([]),[steps,setSteps]=useState(0),[hints,setHints]=useState(0),[undos,setUndos]=useState(0),[result,setResult]=useState<boolean|null>(null),[message,setMessage]=useState('');
 const locked=useRef(false);
 function apply(next:T,won=false){if(locked.current)return;setHistory(old=>[...old.slice(-299),value]);setValue(next);setSteps(n=>n+1);if(won){locked.current=true;setResult(finish(steps+1,hints>0||undos>0));}}
 function undo(){if(!history.length||locked.current)return;setValue(history.at(-1)!);setHistory(old=>old.slice(0,-1));setUndos(n=>n+1);setMessage('Последний ход отменён. Попытки сохранены.')}
 function assist(text:string){if(locked.current)return;setHints(n=>n+1);setMessage(text)}
 return {value,apply,undo,assist,steps,hints,undos,result,message,setMessage,done:result!==null,canUndo:history.length>0&&result===null};
}
function Controls({round,restart,hint,extra}:{round:Summary;restart:()=>void;hint:()=>void;extra?:ReactNode}){
 return <><div className="royal-control-bar"><span>Ходы / попытки: <b>{round.steps}</b></span><span>Подсказки: {round.hints} · Отмены: {round.undos}</span><div className="royal-buttons">{extra}<Button disabled={!round.canUndo} onClick={round.undo}>Отменить ход</Button><Button disabled={round.done} onClick={hint}>Подсказка</Button><Button onClick={restart}>Новая игра</Button></div></div><p className="royal-message" role="status">{round.message||'Выберите плитку или клетку.'}</p>{round.done&&<div className="logic-result" role="status"><b>Решено!</b> {round.result?'Результат сохранён.':'Не удалось сохранить результат.'}</div>}</>
}
// Controls uses only read-only summary and actions.
type Summary=Pick<ReturnType<typeof useRound<unknown>>,'steps'|'hints'|'undos'|'canUndo'|'undo'|'done'|'message'|'result'>;
function Bar({round,...rest}:{round:Summary;restart:()=>void;hint:()=>void;extra?:ReactNode}){return <Controls round={round} {...rest}/>}
function Sudoku({difficulty,finish,restart}:GameProps){
 const [p]=useState(()=>royalSudoku(difficulty)),r=useRound(()=>p.given,finish),[selected,select]=useState<number|null>(null);
 function put(n:number,at=selected){if(at===null||p.given[at]||r.done||r.value[at]===n)return;const a=[...r.value];a[at]=n;r.setMessage('');r.apply(a,validSudoku(a))}
 function hint(){if(selected===null){r.assist('Выберите незаполненную клетку.');return}const cs=sudokuCandidates(r.value,selected);r.assist(cs.length===1?'Единственный допустимый кандидат: '+cs[0]+'. Строка, столбец и блок исключают остальные.':cs.length?'Допустимые кандидаты по текущему полю: '+cs.join(', ')+'. Проверьте блок и соседние строки.':'Кандидатов нет: проверьте предыдущие числа.')}
 return <div className="logic-box"><p>Заполните сетку. В каждой строке, столбце и квадрате 3 × 3 числа 1–9 встречаются по одному разу. Подсказка объясняет кандидатов, не заполняя клетку.</p><div className="logic-board sudoku-board" role="group" aria-label="Поле судоку">{r.value.map((n,i)=><button type="button" key={i} className={'sudoku-cell'+([2,5].includes(i%9)?' box-right':'')+([2,5].includes(Math.floor(i/9))?' box-bottom':'')} aria-label={'Клетка '+(Math.floor(i/9)+1)+', '+(i%9+1)+(n?', число '+n:', пусто')} aria-pressed={selected===i} data-given={!!p.given[i]} data-conflict={!!n&&!sudokuCandidates(r.value,i).includes(n)} disabled={r.done||!!p.given[i]} onClick={()=>select(i)} onKeyDown={e=>{if(/^[1-9]$/.test(e.key)){e.preventDefault();select(i);put(+e.key,i)}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();select(i);put(0,i)}}}>{n||''}</button>)}</div><div className="logic-number-pad">{Array.from({length:9},(_,i)=><Button key={i} disabled={selected===null||r.done} onClick={()=>put(i+1)}>{i+1}</Button>)}</div><Bar round={r} restart={restart} hint={hint} extra={<Button disabled={selected===null||r.done} onClick={()=>put(0)}>Стереть</Button>}/></div>
}
const symbols=['◆','●','✦','☘','☀','♥','▲','■','☾','✿','☂','♫'];
function Memory({difficulty,finish,restart}:GameProps){
 const [deck]=useState(()=>memoryPuzzle(difficulty)),r=useRound<number[]>(()=>[],finish),[open,setOpen]=useState<number[]>([]);
 useEffect(()=>{if(open.length!==2)return;const timer=window.setTimeout(()=>setOpen([]),1000);return()=>window.clearTimeout(timer)},[open]);
 function tap(i:number){if(r.done||open.length===2||open.includes(i)||r.value.includes(i))return;if(!open.length){setOpen([i]);return}const a=open[0],pair=deck[a]===deck[i],next=pair?[...r.value,a,i]:r.value;r.apply(next,next.length===deck.length);setOpen(pair?[]:[a,i]);r.setMessage(pair?'Совпадение!':'Запомните обе плитки.');}
 function hint(){const free=deck.map((n,i)=>({n,i})).filter(({i})=>!r.value.includes(i));const first=free[0];if(!first)return;const second=free.find(x=>x.i!==first.i&&x.n===first.n)!;setOpen([first.i,second.i]);r.assist('Открыта пара для запоминания. Она не засчитана — найдите её самостоятельно.')}
 return <div className="logic-box"><p>Откройте две плитки и запомните их. Совпадающие пары остаются видимыми. Пар: {r.value.length/2}/{deck.length/2}.</p><div className="logic-board memory-board">{deck.map((n,i)=>{const shown=open.includes(i)||r.value.includes(i);return <button type="button" key={i} className="logic-tile" disabled={r.done||shown||open.length===2} aria-pressed={shown} aria-label={'Плитка '+(i+1)+(shown?', '+symbols[n]:', закрыта')} onClick={()=>tap(i)}>{shown?symbols[n]:'?'}</button>})}</div><Bar round={{...r,undo:()=>{setOpen([]);r.undo()}}} restart={restart} hint={hint}/></div>
}
function Sliding({difficulty,finish,restart}:GameProps){
 const r=useRound(()=>royalSliding(difficulty).board,finish);
 function tap(i:number){const z=r.value.indexOf(0);if(!adjacent(z,i)||r.done)return;const a=[...r.value];[a[z],a[i]]=[a[i],a[z]];r.setMessage('');r.apply(a,slidingSolved(a))}
 function hint(){const step=slidingHint(r.value);if(step)r.assist('Плитка '+step.n+' даёт наименьшее суммарное расстояние до своих мест среди доступных ходов. Это ориентир, не гарантированный кратчайший путь.')}
 return <div className="logic-box"><p>Перемещайте плитки в пустую клетку и соберите числа 1–15 по порядку. Новая раскладка получена допустимыми ходами, поэтому решаема.</p><div className="logic-board sliding-board">{r.value.map((n,i)=>n?<button type="button" key={n} className="sliding-tile" disabled={!adjacent(i,r.value.indexOf(0))||r.done} aria-label={'Плитка '+n} onClick={()=>tap(i)}>{n}</button>:<span key="empty" className="sliding-empty" aria-label="Пустая клетка"/>)}</div><Bar round={r} restart={restart} hint={hint}/></div>
}
function Mahjong({difficulty,finish,restart}:GameProps){
 const r=useRound(()=>royalMahjong(difficulty).board,finish),[selected,select]=useState<number|null>(null),[marked,mark]=useState<number[]>([]);
 function tap(i:number){if(!mahjongFree(r.value,i)||r.done)return;mark([]);if(selected===null||selected===i){select(selected===i?null:i);return}if(r.value[selected]!==r.value[i]){select(i);r.setMessage('Требуются одинаковые свободные плитки.');return}const next=[...r.value];next[selected]=next[i]=null;r.apply(next,next.every(x=>x===null));select(null);r.setMessage('Пара удалена.')}
 function hint(){const pair=mahjongHint(r.value);mark(pair??[]);r.assist(pair?'Выделены одинаковые плитки с открытым боковым краем.':'Свободных пар нет. Отмените предыдущие ходы или начните новую раскладку.')}
 return <div className="logic-box"><p>Удаляйте одинаковые плитки, свободные слева или справа. Осталось: {r.value.filter(n=>n!==null).length}.</p><div className="logic-board mahjong-board">{r.value.map((n,i)=>n===null?<span key={i} className="tile-empty"/>:<button key={i} type="button" className="logic-tile" disabled={r.done||!mahjongFree(r.value,i)} aria-pressed={selected===i} data-hint={marked.includes(i)} aria-label={'Плитка '+(i+1)+', '+(n+1)} onClick={()=>tap(i)}><b>{['●','│','◆'][Math.floor(n/6)]}</b><small>{n%6+1}</small></button>)}</div><Bar round={{...r,undo:()=>{select(null);mark([]);r.undo()}}} restart={restart} hint={hint}/></div>
}
const ranks=(n:number)=>['','A','2','3','4','5','6','7','8','9','10','J','Q','K'][n];
type Position=number|'waste';
function Pyramid({finish,restart}:GameProps){
 const r=useRound(()=>{const d=royalPyramid().deck;return {board:d.slice(0,28) as (PyramidCard|null)[],stock:d.slice(28),waste:[] as PyramidCard[]}},finish),[selected,select]=useState<Position|null>(null),[marked,mark]=useState<Position[]>([]);
 const {board,stock,waste}=r.value;
 function tap(i:Position){if(r.done||typeof i==='number'&&!pyramidFree(board,i))return;mark([]);const get=(p:Position)=>p==='waste'?waste.at(-1):board[p];const card=get(i);if(!card)return;if(i===selected){select(null);return}const prev=selected!==null?get(selected):null;
 if(card.rank===13||prev&&prev.rank+card.rank===13){const remove=card.rank===13?[i]:[i,selected!];const next=[...board];let nextW=[...waste];for(const pos of remove){if(pos==='waste')nextW=nextW.slice(0,-1);else next[pos]=null}r.apply({...r.value,board:next,waste:nextW},next.every(x=>x===null));select(null);r.setMessage(card.rank===13?'Король — 13, убран отдельно.':'Сумма пары равна 13.')}else{select(i);if(prev)r.setMessage('Нужна сумма 13.');}}
 function draw(){if(r.done)return;select(null);mark([]);if(stock.length)r.apply({...r.value,stock:stock.slice(1),waste:[...waste,stock[0]]});else if(waste.length)r.apply({...r.value,stock:[...waste],waste:[]});}
 function hint(){const pair=pyramidHint(board,waste);mark(pair);r.assist(pair.length===2?'Выделенная пара даёт сумму 13.':pair.length===1?'Выделенный король убирается отдельно.':'Откройте следующую карту из колоды или отмените ход.')}
 function card(c:PyramidCard,i:Position){return <button key={i} type="button" className="pyramid-card" data-red={c.suit%2===1} data-hint={marked.includes(i)} aria-pressed={selected===i} disabled={r.done||typeof i==='number'&&!pyramidFree(board,i)} aria-label={(i==='waste'?'Открытая карта':'Карта '+(i+1))+' '+ranks(c.rank)+['♠','♥','♣','♦'][c.suit]} onClick={()=>tap(i)}><b>{ranks(c.rank)}</b><span>{['♠','♥','♣','♦'][c.suit]}</span></button>}
 return <div className="logic-box"><p>Классическая пирамида: убирайте свободные карты с суммой 13, короля отдельно. Новые раскладки имеют путь решения; другие последовательности могут привести в тупик. Осталось: {board.filter(Boolean).length}.</p><div className="pyramid-board">{Array.from({length:7},(_,row)=><div className="pyramid-row" key={row}>{Array.from({length:row+1},(_,col)=>{const i=row*(row+1)/2+col;return board[i]?card(board[i]!,i):<span key={i} className="pyramid-gap"/>})}</div>)}</div><div className="pyramid-stock"><Button disabled={r.done||(!stock.length&&!waste.length)} onClick={draw}>Колода · {stock.length} {stock.length?'':'↻'}</Button>{waste.length?card(waste.at(-1)!,'waste'):null}</div><Bar round={{...r,undo:()=>{select(null);mark([]);r.undo()}}} restart={restart} hint={hint}/></div>
}
