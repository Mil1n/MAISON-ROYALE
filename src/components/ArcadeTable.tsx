import { useState, type CSSProperties } from 'react';
import { cardLabel } from '../blackjack';
import { money } from '../game';
import {
  COLLECT, HIGHER, LOWER, diceFaces, dicePays, dicePrize, describeRound, heistStage, hiLoReturn,
  horses, sectors, sides, winner, winningRanks, type Arcade, type ArcadeGame, type ArcadeHand, type ArcadeRound,
} from '../arcade';
import { arcadeInfo } from '../catalog';
import { MiniGameHistory, MiniGameStake } from './MiniGameControls';
import '../arcade.css';

type Props = {
  game: ArcadeGame; state: Arcade; balance: bigint; duration: number;
  onPlay: (stake:bigint, move?:number) => void; fixedStake?: bigint;
};
type Move = (move:number) => void;
export const revealTime = (game:ArcadeGame, speed:number) =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 :
  (game === 'racing' ? 4850 : game === 'fortune' ? 3400 : game === 'duel' ? 850 : 0) * speed;

function Racer({ color }: {color:string}) {
  return <svg className="racer" viewBox="0 0 108 70" fill="currentColor" aria-hidden="true">
    <g fill="#281911" stroke="#efc68b" strokeWidth=".7">
      <path d="M27 29Q15 20 2 44Q14 34 21 38L29 32"/>
      <path className="stride rear" d="M35 41L18 55L4 57L3 62L22 59L42 46Z"/>
      <path className="stride" d="M32 40L30 53L40 66L45 66L36 51L43 40Z"/>
      <path className="stride" d="M61 40L73 56L95 61L94 56L77 50L71 36Z"/>
      <path className="stride rear" d="M61 41L72 51L61 62L63 66L80 52L69 36Z"/>
      <path d="M23 39C20 22 38 24 48 30Q64 33 73 17L85 12L90 4L91 14L104 29L99 34L84 26Q79 49 62 49L40 46Q27 51 23 39Z"/>
    </g>
    <path d="M38 29H61V43H38Z" fill={color}/><circle cx="91" cy="21" r="1.5" fill="#fff3c9"/>
    <path d="M45 25Q49 12 63 8L68 16L55 26Z" fill={color}/>
    <circle cx="69" cy="9" r="6" fill="#e5b993"/><path d="M62 9Q66 -6 76 6L80 8Z" fill={color}/>
    <path d="M62 14L70 24L86 21M48 24L58 29L48 39" stroke="#f9e3b1" strokeWidth="4" fill="none"/>
  </svg>;
}

function Race({round,busy,choice,select}:{round?:ArcadeRound;busy:boolean;choice:number;select:Move}) {
  const first = round ? winner(round.draws[0]) : -1;
  return <div className="racetrack">
    {horses.map(({name,chance,tenths,color},i) => {
      const offset = (i*37 + (round?.draws[0] ?? 0)) % 23;
      return <button key={i} type="button" className="lane" aria-pressed={i===choice} disabled={busy}
        onClick={() => select(i)} style={{'--silk':color} as CSSProperties}>
        <span><b>{name}</b><small>{chance}% · {(tenths/10).toLocaleString('ru-RU')}×</small></span>
        <span className="stretch"><span key={round?.id} className="runner"
          style={{'--finish': (first === -1 ? 0 : first === i ? 100 : 73+offset)+'%',
            '--early':(18+offset)+'%', '--middle':(50+(offset*7)%27)+'%'} as CSSProperties}>
          <Racer color={color}/>
        </span></span>
        <b>{!busy && first === i ? '★' : i+1}</b>
      </button>;
    })}
  </div>;
}

function Fortune({round}:{round?:ArcadeRound}) {
  const index = round?.draws[0] ?? 0;
  return <div className="prize-ring" aria-label="Колесо из 16 секторов">
    <div key={round?.id} className="prize-disk" style={{'--stop':(1800-index*22.5)+'deg'} as CSSProperties}>
      {sectors.map((label,i) => <span key={i} style={{transform:'rotate('+i*22.5+'deg)'}}>
        {label}{label !== '★' && '×'}
      </span>)}
    </div>
    <b>♛</b>
  </div>;
}

function Face({card}:{card?:number}) {
  return <span className={card === undefined ? 'arc-card arc-back' : 'arc-card'}
    style={{color:card === undefined ? undefined : Math.floor(card/13)%2 ? '#ac273b' : '#1f2927'}}>
    {card === undefined ? '♜' : cardLabel(card)}
  </span>;
}

function HiLo({hand,round,play}:{hand:ArcadeHand|null;round?:ArcadeRound;play:Move}) {
  const deal = hand ?? round;
  const cards = deal?.draws.slice(0,1+deal.moves.filter(x=>x!==COLLECT).length) ?? [];
  const card = cards.at(-1);
  return <>
    <div className="arc-row">{cards.map((v,i)=><Face key={i} card={v}/>)}{!deal && <Face/>}{!round && <Face/>}</div>
    {hand && card !== undefined && <>
      <div className="arc-row">{[LOWER,HIGHER].map(direction => {
        const count = winningRanks(card,direction);
        return <button key={direction} disabled={!count} onClick={()=>play(direction)}>
          {direction ? '↑ Больше' : '↓ Меньше'}<small>{count}/13 · {money(hiLoReturn(hand,[...hand.moves,direction]))} ф.</small>
        </button>;
      })}</div>
      {hand.moves.length > 0 && <button className="arc-collect" onClick={()=>play(COLLECT)}>Забрать {money(hiLoReturn(hand))}</button>}
    </>}
  </>;
}

function Yacht({hand,round,play}:{hand:ArcadeHand|null;round?:ArcadeRound;play:Move}) {
  const [mask,setMask] = useState(0);
  const faces = hand || round ? diceFaces((hand ?? round)!) : [1,2,3,4,5];
  return <>
    <div className="arc-row dice-tray">{faces.map((face,i)=>
      <button key={i} disabled={!hand} aria-label={'Кость '+(i+1)+' · '+face} aria-pressed={!!hand && !!(mask & (1<<i))}
        onClick={()=>setMask(mask ^ (1<<i))}><span>{'⚀⚁⚂⚃⚄⚅'[face-1]}</span></button>)}</div>
    {hand && <>
      <p>{dicePrize(faces)[0]} · {dicePrize(faces)[1]}× · Удерживайте кости нажатием</p>
      <div className="arc-row">
        <button disabled={mask===31} onClick={()=>play(mask)}>Перебросить · {2-hand.moves.length}</button>
        <button className="arc-collect" onClick={()=>play(COLLECT)}>Завершить</button>
      </div>
    </>}
  </>;
}

const signals = ['♦','♠','♥','♣'];
function Heist({hand,play}:{hand:ArcadeHand|null;play:Move}) {
  const [draft,setDraft] = useState('');
  const [hidden,setHidden] = useState(false);
  if (!hand) return <div className="bank-emblem">♜<small>MAISON ROYALE BANK</small></div>;
  const {code,solved,signals:pressed} = heistStage(hand);
  if (solved < 0) {
    const guess = Number(draft);
    const valid = /^[1-9][0-9]$/.test(draft) && !hand.moves.includes(guess);
    return <>
      <b>I · Подберите код от 10 до 99</b>
      <p>{hand.moves.map(n=>n+(n<code?' ↑':' ↓')).join('  ·  ') || 'Стрелка подскажет, куда двигаться'}</p>
      <form className="arc-row" onSubmit={e=>{e.preventDefault();if(valid){play(guess);setDraft('');}}}>
        <input aria-label="Код банка" inputMode="numeric" autoComplete="off" maxLength={2} placeholder="00"
          value={draft} onChange={e=>setDraft(e.target.value)}/>
        <button disabled={!valid}>Проверить · {7-hand.moves.length}</button>
      </form>
    </>;
  }
  if (pressed.length===4) return <>
    <b>III · В двух ячейках золото. Выберите одну.</b>
    <div className="arc-row lockers">{[0,1,2].map(n=><button key={n} onClick={()=>play(n)}>0{n+1}</button>)}</div>
  </>;
  return <>
    <b>II · Сигнализация</b>
    {!hidden && !pressed.length ? <>
      <p>Запомните последовательность слева направо</p>
      <strong className="signal-code">{hand.draws.slice(1,5).map(n=>signals[n]).join(' ')}</strong>
      <button onClick={()=>setHidden(true)}>Скрыть и повторить</button>
    </> : <>
      <p>Повторите сигналы · {pressed.length} / 4</p>
      <div className="arc-row signals">{signals.map((s,i)=><button key={s} onClick={()=>play(i)}>{s}</button>)}</div>
    </>}
  </>;
}

export function ArcadeTable({game,state,balance,duration,onPlay,fixedStake}:Props) {
  const [choice,select] = useState(() => fixedStake ? 0 : state.rounds.find(r=>r.game===game)?.moves[0] ?? 0);
  const info = arcadeInfo[game];
  const {hand} = state;
  const rows = state.rounds.filter(r=>r.game===game);
  const round = hand ? undefined : rows[0];
  const busy = duration>0;
  const play = (move:number) => {if (hand && !busy) onPlay(hand.stake,move);};
  const start = (stake:bigint) => {
    if (!busy && !hand) onPlay(stake,game==='racing'||game==='duel'?choice:undefined);
  };
  return <div className="mini-game arcade" data-game={game} data-busy={busy}
    style={{'--duration':duration+'ms'} as CSSProperties}>
    <div className="mini-layout">
      <section className="mini-table">
        <div className="arc-stage">
          {game==='racing' && <Race {...{round,busy,choice,select}}/>}
          {game==='fortune' && <Fortune round={round}/>}
          {game==='hilo' && <HiLo {...{hand,round,play}}/>}
          {game==='yacht' && <Yacht key={(hand?.id ?? round?.id)+':'+hand?.moves.length} {...{hand,round,play}}/>}
          {game==='heist' && <Heist key={hand?.id} {...{hand,play}}/>}
          {game==='duel' && <>
            <div className="arc-row duel-cards" key={round?.id}>
              {[0,1].map(i=><div key={i}><b>{sides[i]}</b><Face card={round?.draws[i]}/></div>)}
            </div>
            <div className="arc-row">{sides.map((label,i)=><button key={label} aria-pressed={choice===i}
              disabled={busy} onClick={()=>select(i)}>{label}<small>{i===2?16:2}×</small></button>)}</div>
          </>}
        </div>
        <div className="mini-readout" role="status">{busy ? 'Идёт игра…' : round ? <>
          <strong className={round.net>0n?'positive':round.net<0n?'negative':''}>
            {round.net>0n?'+':''}{money(round.net)} <small>фишек</small>
          </strong>
          <span>{describeRound(round)} · Возврат {money(round.payout)}</span>
        </> : hand ? 'Ставка · '+money(hand.stake) : info.caption}</div>
        {fixedStake ? !hand && <button className="spin-button" disabled={busy} onClick={()=>start(fixedStake)}>{info.action} · {money(fixedStake)}</button>
          : <MiniGameStake balance={balance} onStake={start} disabled={busy} action={info.action}
            inPlay={hand && {stake:hand.stake,note:null}}/>}
      </section>
      <aside className="mini-guide">
        <h2>Как играть</h2>
        {info.rules.map(text=><p key={text}>{text}</p>)}
        {game==='yacht' && <dl>{dicePays.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}×</dd></div>)}</dl>}
      </aside>
    </div>
    {!fixedStake && <MiniGameHistory label="История партий" rounds={busy?rows.slice(1):rows} result={describeRound}/>}
  </div>;
}
