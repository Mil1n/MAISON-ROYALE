import {describe,it,expect} from 'vitest';
import {chapters,newCampaignProgress,completeChallenge,parseCampaignProgress,unlockedChapter,solved,toggleLights,pathCost} from './royal-campaign';
describe('royal campaign',()=>{
 it('contains twelve distinct playable tasks in three chapters',()=>{
  const all=chapters.flatMap(c=>c.tasks);expect(all).toHaveLength(12);expect(new Set(all.map(t=>t.id)).size).toBe(12);
  for(const t of all){
   if(t.kind==='choice'){expect(t.options.filter((_,i)=>solved(t,i))).toEqual([t.options[t.answer]]);}
   if(t.kind==='grid'){expect(solved(t,t.solution)).toBe(true);expect(solved(t,t.given)).toBe(false);const duplicate=[...t.solution];duplicate[1]=duplicate[0];expect(solved(t,duplicate)).toBe(false);}
   if(t.kind==='path'){expect(solved(t,t.example)).toBe(true);expect(pathCost(t,t.example)).toBe(t.limit);expect(solved(t,[t.start,t.end])).toBe(false);}
   if(t.kind==='lights'){expect(solved(t,t.initial)).toBe(false);const result=t.example.reduce((board,i)=>toggleLights(board,t.size,i),t.initial);expect(solved(t,result)).toBe(true);}
  }
 });
 it('unlocks only after all previous challenges and completion is idempotent',()=>{
  let p=newCampaignProgress();expect(unlockedChapter(p,0)).toBe(true);expect(unlockedChapter(p,1)).toBe(false);
  expect(completeChallenge(p,chapters[2].tasks[0].id)).toEqual(p);
  for(const [i,c] of chapters.entries()){expect(unlockedChapter(p,i)).toBe(true);for(const t of c.tasks){p=completeChallenge(p,t.id);expect(completeChallenge(p,t.id)).toEqual(p);}}
  expect(p.completed).toHaveLength(12);
 });
 it('validates imported progress and removes duplicates, unknown and locked tasks',()=>{
  const id=chapters[0].tasks[0].id;expect(parseCampaignProgress({version:1,completed:[id,id,'bad',chapters[1].tasks[0].id,4]})).toEqual({version:1,completed:[id]});
  expect(parseCampaignProgress({version:2,completed:[id]})).toEqual(newCampaignProgress());
  expect(parseCampaignProgress({version:1,completed:Array(257).fill(id)})).toEqual(newCampaignProgress());
  expect(parseCampaignProgress(null)).toEqual(newCampaignProgress());
 });
 it('path rejects repeat visits, walls, diagonals and out-of-range cells',()=>{
  const t=chapters[0].tasks[3];if(t.kind!=='path')throw Error('fixture');
  for(const p of [[0,1],[0,5],[0,4,0],[0,16],[1,2],[0,4,8,12,13,14,15,11]])expect(solved(t,p)).toBe(false);
 });
 it('lamp toggles are reversible and never wrap across rows',()=>{
  const board=Array(9).fill(0);const next=toggleLights(board,3,2);expect(next).toEqual([0,1,1,0,0,1,0,0,0]);expect(toggleLights(next,3,2)).toEqual(board);expect(toggleLights(board,3,-1)).toEqual(board);
 });
});
it('both numeric grids have a unique distinct legal solution',()=>{
 const grids=chapters.flatMap(c=>c.tasks).filter(t=>t.kind==='grid');
 expect(grids[0].solution).not.toEqual(grids[1].solution);
 for(const t of grids){
  const found:number[][]=[];
  const walk=(b:number[],i:number)=>{
   if(i===16){if(solved(t,b))found.push(b);return;}
   if(b[i]){walk(b,i+1);return;}
   for(let n=1;n<=4;n++){const r=Math.floor(i/4),c=i%4;if(b.some((v,j)=>v===n&&(Math.floor(j/4)===r||j%4===c||(Math.floor(j/8)===Math.floor(i/8)&&Math.floor(j%4/2)===Math.floor(c/2)))))continue;const next=[...b];next[i]=n;walk(next,i+1);}
  };walk([...t.given],0);expect(found).toEqual([t.solution]);
 }
});
