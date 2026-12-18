import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isGame } from '../catalog';
import { achievements, historyFor } from '../club';
import { money } from '../game';
import { sound } from '../audio';
import type { Save } from '../storage';

export function Rewards({save,busy}:{save:Save;busy:boolean}) {
  const prior = useRef(save.club);
  const [message,setMessage] = useState('');
  useEffect(()=>{
    if (busy || save.club.count === prior.current.count) return;
    const earned = save.club.earned.filter(id=>!prior.current.earned.includes(id));
    const delta = save.club.count-prior.current.count;
    prior.current = save.club;
    const recent = save.balanceHistory.slice(-delta);
    const big = recent.flatMap(event=>{
      if(!isGame(event.kind)) return [];
      const row = historyFor(save,event.kind).find(r=>r.id===event.id);
      return row && row.payout>=10n*row.stake ? [row.net] : [];
    });
    const text:string[]=earned.map(id=>achievements[id][0]);
    if (big.length) text.unshift('Крупный выигрыш · +'+money(big.reduce((a,b)=>a+b,0n)));
    if (text.length) {
      sound('jackpot',save.sound);
      setMessage(text.join(' · '));
    }
  },[save,busy]);
  useEffect(()=>{
    if (!message) return;
    const timer=setTimeout(()=>setMessage(''),3600);
    return ()=>clearTimeout(timer);
  },[message]);
  if(!message) return null;
  return <div className="royal-win" role="status">
    {Array.from({length:18},(_,i)=><i key={i} style={{'--n':i} as CSSProperties} aria-hidden="true">✦</i>)}
    <strong>♛　{message}</strong>
  </div>;
}
