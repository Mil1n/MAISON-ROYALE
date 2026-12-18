import { describe, expect, it } from 'vitest';
import { COLLECT, HIGHER, LOWER, createHand, diceFaces, dicePrize, duelSide, evaluateHand,
  hiLoReturn, horses, parseArcade, playArcade, wheelPrize, winner, type ArcadeHand, type ArcadeGame } from './arcade';
import { arcadeTurn } from './arcadeSession';
import { initial, parseSave, reservedChips, stringifySave, type Save } from './storage';

function deal(game:ArcadeGame,draws:number[],moves:number[]=[],stake=100n):ArcadeHand {
  return {...createHand(game,stake),draws,moves};
}
describe('royale tables',()=>{
  it('implements the advertised odds and exact payouts of every horse',()=>{
    for (const [i,horse] of horses.entries()) {
      const wins=Array.from({length:100},(_,n)=>n).filter(n=>winner(n)===i);
      expect(wins.length).toBe(horse.chance);
      const stake=10n**70n+3n;
      expect(evaluateHand(deal('racing',[wins[0]],[i],stake))).toBe(stake*BigInt(horse.tenths)/10n);
      expect(evaluateHand(deal('racing',[wins[0]],[(i+1)%6]))).toBe(0n);
    }
    expect(()=>winner(100)).toThrow();
  });
  it('maps all 48 sector/bonus combinations without applying the bonus twice',()=>{
    let sum=0;
    for(let i=0;i<16;i++)for(let j=0;j<3;j++)sum+=wheelPrize([i,j]);
    expect(sum).toBe(47);
    expect(evaluateHand(deal('fortune',[15,2]))).toBe(800n);
  });
  it('enumerates a whole duel deck, including ace low and three possible ties per card',()=>{
    const counts=[0,0,0];
    for(let a=0;a<52;a++)for(let b=0;b<52;b++)if(a!==b)counts[duelSide([a,b])]++;
    expect(counts).toEqual([1248,1248,156]);
    expect(evaluateHand(deal('duel',[0,12],[1]))).toBe(200n);
    expect(evaluateHand(deal('duel',[0,13],[2]))).toBe(1600n);
    expect(evaluateHand(deal('duel',[0,13],[0]))).toBe(0n);
    expect(()=>evaluateHand(deal('duel',[0,0],[2]))).toThrow();
  });
  it('supports early collection, automatic settlement, equality and loss in hi-lo',()=>{
    const cards=[0,12,0,12,0,12];
    expect(evaluateHand(deal('hilo',cards,[HIGHER]))).toBeNull();
    expect(evaluateHand(deal('hilo',cards,[HIGHER,COLLECT]))).toBe(104n);
    expect(evaluateHand(deal('hilo',cards,[1,0,1,0,1]))).toBe(121n);
    expect(evaluateHand(deal('hilo',[1,14,2,3,4,5],[LOWER]))).toBe(0n);
    expect(hiLoReturn(deal('hilo',[11,12,11,0,0,0],[1,0],3n))).toBe(38n);
    expect(()=>evaluateHand(deal('hilo',cards,[LOWER]))).toThrow();
    expect(()=>evaluateHand(deal('hilo',cards,[COLLECT]))).toThrow();
    expect(()=>evaluateHand(deal('hilo',[2,1,2,3,4,5],[1,0]))).toThrow();
  });
  it.each([
    [[1,1,1,1,1],12], [[2,2,2,2,1],3], [[6,3,4,5,2],3], [[1,2,3,4,5],3], [[1,1,1,2,2],2],
    [[6,3,4,5,3],1], [[1,3,4,5,6],1], [[1,1,1,2,4],1], [[1,1,2,2,4],0],
  ] as const)('pays one best combination for %j',(faces,prize)=>{
    expect(dicePrize([...faces])[1]).toBe(prize);
  });
  it('only rerolls the dice not held and terminates on the third throw',()=>{
    const hand=deal('yacht',[0,1,2,3,4,...Array(10).fill(5)],[5]);
    expect(diceFaces(hand)).toEqual([1,6,3,6,6]);
    expect(evaluateHand(hand)).toBeNull();
    expect(evaluateHand({...hand,moves:[5,COLLECT]})).toBe(100n);
    expect(evaluateHand({...hand,moves:[5,0]})).toBe(1200n);
    expect(()=>evaluateHand({...hand,moves:[31]})).toThrow();
  });
  it('requires all stages of the heist in order',()=>{
    const run=(moves:number[])=>evaluateHand(deal('heist',[77,0,1,2,3,1],moves));
    expect(run([10,11,12,13,14,15,16])).toBe(0n);
    expect(run([10,87,0,1])).toBeNull();
    expect(run([87,0,2])).toBe(0n);
    expect(run([87,0,1,2,3,1])).toBe(0n);
    expect(run([87,0,1,2,3,0])).toBe(150n);
    for(const bad of [[10,10],[87,4],[87,0,2,3],[87,0,1,2,3,4]]) expect(()=>run(bad)).toThrow();
  });
});
describe('persistent arcade state',()=>{
  it('rejects string or array guesses in a bank save before numeric coercion',()=>{
    const hand = {...deal('heist',[77,0,1,2,3,1]),stake:'100'};
    for (const moves of [['87'],[[87]],['42',42]]) {
      expect(()=>parseArcade({hand:{...hand,moves},rounds:[]})).toThrow();
    }
  });
  it.each(['hilo','heist','yacht'] as const)('reserves and restores a single %s stake',game=>{
    const save:Save={...initial(),screen:'table',activeGame:game};
    const {next}=arcadeTurn(save,game,300n);
    const parsed=parseSave(stringifySave(next));
    expect(parsed).toEqual(next);
    expect(reservedChips(parsed)).toBe(300n);
    expect(parsed.balance).toBe(9700n);
    expect(()=>arcadeTurn(next,game,1n,1)).toThrow();
    expect(()=>arcadeTurn(save,game,10001n)).toThrow();
    expect(()=>parseSave(stringifySave({...next,safe:{hand:{id:'safe',date:new Date().toISOString(),stake:50n,code:'123',guesses:[]},rounds:[]}}))).toThrow();
  });
  it('validates completed payouts and rejects repeated ids and moves',()=>{
    const save:Save={...initial(),activeGame:'yacht'};
    const {next}=arcadeTurn(save,'yacht',300n);
    const settled=arcadeTurn(next,'yacht',300n,COLLECT);
    expect(settled.next.balance).toBe(9700n+settled.round!.payout);
    expect(settled.next.club.count).toBe(1);
    expect(parseSave(stringifySave(settled.next))).toEqual(settled.next);
    const raw=JSON.parse(stringifySave(settled.next)).arcade;
    const r=raw.rounds[0];
    for(const change of [{payout:'-1'},{net:'00'},{moves:[-1,-1]},{draws:[]},{game:'unknown'}]) {
      expect(()=>parseArcade({hand:null,rounds:[{...r,...change}]})).toThrow();
    }
    expect(()=>parseArcade({hand:null,rounds:[r,r]})).toThrow();
    expect(()=>parseArcade({hand:r,rounds:[]})).toThrow();
  });
  it('cannot start a second game over an active hand',()=>{
    const state=playArcade({hand:null,rounds:[]},'heist',100n);
    expect(()=>playArcade(state,'fortune',100n)).toThrow();
  });
})
