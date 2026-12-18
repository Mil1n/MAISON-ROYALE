import { useEffect, useRef, useState } from 'react';
import { describeRound, arcadeGames, type ArcadeGame } from '../arcade';
import { gameTabs } from '../catalog';
import { createTournament, ranking, tournamentStake, tournamentTurn, type Tournament } from '../tournament';
import { money } from '../game';
import { sound } from '../audio';
import { ArcadeTable, revealTime } from './ArcadeTable';

type Props = {
  contest:Tournament|null; update:(next:Tournament|null)=>boolean;
  names:string[]; speed:number; audio:boolean;
};
export function TournamentPanel({contest,update,names,speed,audio}:Props) {
  const [players,setPlayers] = useState([names[0],names[1]??(names[0]==='Гость'?'Игрок 2':'Гость')]);
  const [game,setGame] = useState<ArcadeGame>('racing');
  const [limit,setLimit] = useState(3);
  const [error,setError] = useState('');
  const [duration,setDuration] = useState(0);
  const [passed,setPassed] = useState(false);
  const timer = useRef<number|undefined>(undefined);
  useEffect(()=>()=>window.clearTimeout(timer.current),[]);
  if (!contest) return <div className="club">
    <p>Играйте по очереди на одном устройстве. Стартовый баланс каждого — 1 000, ставка — 100. Побеждает наибольший остаток. Личные фишки и уровни не меняются.</p>
    <form className="tourney-form" onSubmit={e=>{
      e.preventDefault();
      try {if(update(createTournament(players,limit,game))) {setPassed(true);setError('');}}
      catch(e){setError((e as Error).message);}
    }}>
      <label>Стол<select value={game} onChange={e=>setGame(e.target.value as ArcadeGame)}>
        {arcadeGames.map(id=><option key={id} value={id}>{gameTabs.find(g=>g.id===id)!.label}</option>)}
      </select></label>
      <label>Раундов на игрока<select value={limit} onChange={e=>setLimit(+e.target.value)}>
        {[3,5,10].map(n=><option key={n}>{n}</option>)}</select></label>
      {players.map((name,i)=><label key={i}>Игрок {i+1}
        <input maxLength={32} list="local-names" required value={name}
          onChange={e=>setPlayers(players.map((s,k)=>k===i?e.target.value:s))}/></label>)}
      <datalist id="local-names">{names.map(n=><option key={n}>{n}</option>)}</datalist>
      <button className="club-btn" type="button" disabled={players.length>=6} onClick={()=>setPlayers([...players,names[players.length]??''])}>Добавить игрока</button>
      <button className="club-btn" type="button" disabled={players.length<=2} onClick={()=>setPlayers(players.slice(0,-1))}>Убрать последнего</button>
      {error && <p role="alert">{error}</p>}
      <button className="club-btn" type="submit">Начать турнир</button>
    </form>
  </div>;
  const view = duration ? {...contest,rounds:contest.rounds.slice(1)} : contest;
  const {active,scores,round,finished} = ranking(view);
  const ready = passed || !!contest.hand || !contest.rounds.length || !!duration;
  function play(_:bigint,move?:number) {
    if (!contest || duration || finished) return;
    const next = tournamentTurn(contest,move);
    if (!update(next)) return;
    if (next.hand) {sound('chip',audio);return;}
    const delay = revealTime(next.game,speed);
    setDuration(delay);
    setPassed(false);
    const done = ()=>{setDuration(0);sound(next.rounds[0].net>0n?'win':'chip',audio);};
    if (delay) timer.current=window.setTimeout(done,delay);
    else done();
  }
  const last = view.rounds[0];
  return <div className="club contest">
    <h3>{gameTabs.find(g=>g.id===contest.game)!.label} · {finished?'Финал':'Раунд '+round+' из '+contest.limit}</h3>
    <div className="club-facts">{scores.map(row=><span key={row.name}>{row.name}<b>{money(row.balance)}</b></span>)}</div>
    {last && !duration && !contest.hand && <p>{contest.names[(view.rounds.length-1)%contest.names.length]} · {describeRound(last)} · {last.net>0n?'+':''}{money(last.net)} фишек</p>}
    {finished ? <h3>🏆 {scores.filter(row=>row.balance===scores[0].balance).map(row=>row.name).join(' и ')}</h3> :
      ready ? <>
        <p>Ходит <b>{active.name}</b> · Ставка 100</p>
        <ArcadeTable key={active.name} game={contest.game} state={contest} balance={active.balance}
          fixedStake={tournamentStake} onPlay={play} duration={duration}/>
      </> : <button className="club-btn" onClick={()=>setPassed(true)}>Передать ход · {active.name}</button>}
    <button className="club-btn end-contest" disabled={!!duration} onClick={()=>{
      if(finished || window.confirm('Завершить турнир и удалить его результаты?')) update(null);
    }}>{finished?'Новый турнир':'Прервать турнир'}</button>
  </div>;
}
