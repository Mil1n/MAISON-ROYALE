import type { BalancePoint, Save } from './storage';
import { gameTabs, type Game } from './catalog';
import { historyFor, type Result } from './club';

export function finances(save: Save, events: BalancePoint[], filter: Game|'all', size: number) {
  const relevant = filter === 'all' ? events : events.filter(point => point.kind === filter);
  const visible = size ? relevant.slice(-size) : relevant;
  const ids = new Set(visible.map(point=>point.id));
  const results = new Map<string,Result>();
  const games = new Set(visible.map(p=>p.kind));
  for (const {id} of gameTabs) {
    if (!games.has(id)) continue;
    for (const row of historyFor(save,id)) if (ids.has(row.id)) results.set(row.id,row);
  }
  let net=0n, stake=0n, paid=0n, count=0;
  const points: BalancePoint[] = [];
  for (const event of visible) {
    const row = results.get(event.id);
    if (row) {
      count++;
      net+=row.net;
      stake+=row.stake;
      paid+=row.payout;
    }
    if (filter==='all') points.push(event);
    else if (row) points.push({...event,balance:net});
  }
  return {points,count,stake,paid,net};
}
