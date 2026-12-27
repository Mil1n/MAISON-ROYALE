import {describe,it,expect} from 'vitest';
import {newLounge,parseLounge,createSkillContest,playSkillTurn,questionFor,sudokuPuzzle,validSudoku,mahjongBoard,mahjongFree,pyramidDeal,pyramidFree,slidingPuzzle,slidingSolved,adjacent,type LoungeData} from './lounge';
describe('skill lounge',()=>{
 it('validates backwards-compatible profiles and rejects invalid settings',()=>{
  const data=newLounge();expect(parseLounge(data)).toEqual(data);
  expect(()=>parseLounge({...data,appearance:{...data.appearance,hall:'unsafe'}})).toThrow();
 });
 it('generates unique-answer questions, archives completed score-only tournaments',()=>{
  let data:LoungeData={...newLounge(),contest:createSkillContest(['Аня','Борис'],3,41)};
  for(let i=0;i<6;i++){const c=data.contest!;const q=questionFor(c);expect(new Set(q.choices).size).toBe(4);const answer=i%2?q.answer:(q.answer+1)%4;const result=playSkillTurn(data,answer);data=result.data;expect(parseLounge(data)).toEqual(data)}
  expect(data.contest).toBeNull();expect(data.archive[0].scores).toEqual([0,300]);expect(data.archive[0].names).toEqual(['Аня','Борис']);
 });
 it('has a valid Sudoku with consistent clues',()=>{for(let i=0;i<15;i++){const p=sudokuPuzzle();expect(validSudoku(p.solution)).toBe(true);expect(p.given.every((n,i)=>n===0||n===p.solution[i])).toBe(true);expect(validSudoku(p.given)).toBe(false)}});
 it('deals every mahjong tile as a removable pair',()=>{for(let i=0;i<20;i++){const board=mahjongBoard();for(let j=0;j<18;j++){const remaining=board.map((v,k)=>({v,k})).filter(x=>x.v!==null&&mahjongFree(board,x.k));const pair=remaining.find(x=>remaining.some(y=>y.k!==x.k&&y.v===x.v));expect(pair).toBeDefined();const other=remaining.find(x=>x.k!==pair!.k&&x.v===pair!.v)!;board[pair!.k]=board[other.k]=null;}expect(board.every(n=>n===null)).toBe(true)}});
 it('sets up a real deck and only exposes unblocked pyramid cards',()=>{const deck=pyramidDeal();expect(new Set(deck.map(c=>c.rank+':'+c.suit)).size).toBe(52);const board:(typeof deck[number]|null)[]=deck.slice(0,28);expect(board.map((_,i)=>pyramidFree(board,i)).filter(Boolean).length).toBe(7);board[21]=board[22]=null;expect(pyramidFree(board,15)).toBe(true)});
 it('shuffles a sliding puzzle via legal moves',()=>{const p=slidingPuzzle();expect(new Set(p).size).toBe(16);expect(slidingSolved(p)).toBe(false);expect(adjacent(3,4)).toBe(false);expect(adjacent(3,7)).toBe(true)});
});
