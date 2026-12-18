import { describe, expect, it } from 'vitest';
import { items, levelInfo, parseClub, shopAction } from './club';
import { arcadeTurn } from './arcadeSession';
import { createTournament, parseTournament, ranking, tournamentTurn } from './tournament';
import { initial, parseSave, recordBalance, stringifySave, type Save } from './storage';
import { addProfile, compactBook, parseProfileBook, serializeBook, updateProfileSave } from './profiles';
import { finances } from './finance';

describe('club',()=>{
  it('charges once, equips exclusively by group and preserves ownership after reload',()=>{
    let save=shopAction(initial(),'knight');
    expect(save.balance).toBe(9500n);
    save=shopAction(save,'knight');
    expect(save.club.equipped).toEqual([]);
    save=shopAction(shopAction(save,'knight'),'crown');
    expect(save.club.equipped).toEqual(['crown']);
    expect(save.balance).toBe(9000n);
    for (const id of items) save=shopAction(save,id);
    expect(save.club.equipped).toHaveLength(6);
    expect(parseSave(stringifySave(save))).toEqual(save);
    expect(()=>shopAction({...initial(),balance:99n},'crown')).toThrow();
    expect(()=>parseClub({...save.club,equipped:['knight','crown']})).toThrow();
    expect(()=>parseClub({...save.club,owned:[]})).toThrow();
    expect(()=>parseClub({...save.club,music:-1})).toThrow();
    expect(()=>parseClub({...save.club,favorites:['invalid']})).toThrow();
  });
  it('rebuilds achievements and levels from real v8 data',()=>{
    const wire=JSON.parse(stringifySave(initial()));
    delete wire.club;
    delete wire.arcade;
    wire.version=8;
    wire.safe.rounds=Array.from({length:10},(_,i)=>({id:String(i),date:new Date().toISOString(),
      code:'123',guesses:['123'],stake:'10',payout:'120',net:'110'}));
    const save=parseSave(JSON.stringify(wire));
    expect(save.club).toMatchObject({earned:['locksmith'],played:['safe'],count:10});
    expect(levelInfo(save.club.count)).toMatchObject({level:2,progress:0});
    expect(parseSave(stringifySave(save))).toEqual(save);
  });
  it('does not count purchases or top-ups as game results',()=>{
    const start:Save={...initial(),activeGame:'fortune'};
    const buy=recordBalance(start,shopAction(start,'blue'),'shop');
    const next=arcadeTurn(buy,'fortune',100n).next;
    const end=recordBalance(next,{...next,balance:next.balance+800n},'topup');
    expect(end.club.count).toBe(1);
    const all=finances(end,end.balanceHistory,'all',0);
    expect(all.count).toBe(1);
    expect(all.points.at(-1)?.balance).toBe(end.balance);
    const filtered=finances(end,end.balanceHistory,'fortune',30);
    expect(filtered.points.at(-1)?.balance).toBe(next.arcade.rounds[0].net);
    expect(filtered.stake).toBe(100n);
    expect(finances(end,end.balanceHistory,'yacht',0).count).toBe(0);
  });
  it('exports all profiles, compacts history without losing progress or a reserved game',()=>{
    let book=addProfile(parseProfileBook(null),'b',{name:'Иван',avatar:'rook'},false);
    let save:Save={...initial(),activeGame:'fortune',screen:'table'};
    for(let i=0;i<110;i++)save=arcadeTurn(save,'fortune',1n).next;
    save=arcadeTurn({...save,activeGame:'heist'},'heist',100n).next;
    book=updateProfileSave(book,book.activeId,save);
    expect(parseProfileBook(serializeBook(book))).toEqual(book);
    const small=compactBook(book);
    const first=small.profiles[0].save;
    expect(first.club.count).toBe(110);
    expect(first.arcade.hand).toEqual(save.arcade.hand);
    expect(first.arcade.rounds).toHaveLength(100);
    expect(first.balanceHistory).toHaveLength(100);
    expect(small.profiles[1]).toEqual(book.profiles[1]);
    expect(parseProfileBook(serializeBook(small))).toEqual(small);
  });
});

describe('evening tournament',()=>{
  it('rotates players, ranks exact balances, stops at the limit and never spends personal funds',()=>{
    let t=createTournament(['А','Б','В'],3,'fortune');
    const accounts=[1000n,1000n,1000n];
    for(let i=0;i<9;i++){
      const before=ranking(t);
      expect(before.active.name).toBe(t.names[i%3]);
      expect(before.round).toBe(Math.floor(i/3)+1);
      t=tournamentTurn(t);
      accounts[i%3]+=t.rounds[0].net;
    }
    const result=ranking(t);
    expect(result.finished).toBe(true);
    expect(result.scores.map(s=>s.balance)).toEqual(accounts.sort((a,b)=>Number(b-a)));
    expect(()=>tournamentTurn(t)).toThrow();
    const save=initial();
    save.club.tournament=t;
    const restored=parseSave(stringifySave(save));
    expect(restored.balance).toBe(10000n);
    expect(restored.club.count).toBe(0);
    expect(restored.club.tournament).toEqual(t);
    expect(()=>parseTournament(JSON.parse(stringifySave(save)).club.tournament.rounds)).toThrow();
  });
  it('keeps the active player until a hand finishes and rejects duplicate participants',()=>{
    const t=tournamentTurn(createTournament(['А','Б'],5,'yacht'));
    expect(ranking(t).active.name).toBe('А');
    expect(ranking(tournamentTurn(t,-1)).active.name).toBe('Б');
    expect(()=>createTournament(['А',' а '],3,'racing')).toThrow();
    expect(()=>createTournament(['А','Б'],11,'racing')).toThrow();
  });
});
