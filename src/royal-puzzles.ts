import { adjacent, mahjongFree, pyramidFree, sudokuPuzzle, type PyramidCard, type Tile } from './lounge';
export type LogicGame='sudoku'|'mahjong'|'pyramid'|'puzzle'|'memory';
export type Difficulty='easy'|'normal'|'hard'|'classic';
export const levels:Record<LogicGame,Difficulty[]>={sudoku:['easy','normal','hard'],mahjong:['easy','normal','hard'],pyramid:['classic'],puzzle:['easy','normal','hard'],memory:['easy','normal','hard']};
export type PuzzleRecord={completed:number;best:number|null;assisted:number};
export type PuzzleRecords=Partial<Record<LogicGame,Partial<Record<Difficulty,PuzzleRecord>>>>;
export const newPuzzleRecords=():PuzzleRecords=>({});
const isCount=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=1e9;
export function parsePuzzleRecords(value:unknown):PuzzleRecords {
 const out=newPuzzleRecords();
 if(!value||typeof value!=='object')return out;
 for(const g of Object.keys(levels) as LogicGame[]) {
  const section=(value as Record<string,unknown>)[g]; if(!section||typeof section!=='object')continue;
  for(const d of levels[g]) {
   const r=(section as Record<string,unknown>)[d] as PuzzleRecord|undefined;
   if(r&&isCount(r.completed)&&r.completed>0&&isCount(r.assisted)&&r.assisted<=r.completed&&(r.best===null||(isCount(r.best)&&r.best>0&&r.completed>r.assisted))) (out[g]??={})[d]={completed:r.completed,best:r.best,assisted:r.assisted};
  }
 }
 return out;
}
export function completedRecord(records:PuzzleRecords,g:LogicGame,d:Difficulty,moves:number,assisted:boolean):PuzzleRecords {
 if(!levels[g].includes(d)||!isCount(moves)||moves<1)return records;
 const p=records[g]?.[d]??{completed:0,best:null,assisted:0};
 return {...records,[g]:{...records[g],[d]:{completed:Math.min(1e9,p.completed+1),assisted:Math.min(1e9,p.assisted+Number(assisted)),best:assisted?p.best:Math.min(p.best??moves,moves)}}};
}
export function shuffle<T>(input:T[],rand=Math.random):T[]{const a=[...input];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function memoryPuzzle(d:Difficulty,rand=Math.random){const pairs=d==='easy'?6:d==='hard'?12:8;return shuffle(Array.from({length:pairs*2},(_,i)=>i%pairs),rand)}
export function sudokuCandidates(a:number[],i:number){return Array.from({length:9},(_,j)=>j+1).filter(n=>a.every((v,k)=>k===i||v!==n||(Math.floor(k/9)!==Math.floor(i/9)&&k%9!==i%9&&(Math.floor(k/27)!==Math.floor(i/27)||Math.floor(k%9/3)!==Math.floor(i%9/3)))))}
export function countSolutions(a:number[],limit=2):number{
 let count=0; const b=[...a];
 function solve(){if(count>=limit)return;let at=-1,cs:number[]=[];for(let i=0;i<81;i++)if(!b[i]){const opts=sudokuCandidates(b,i);if(!opts.length)return;if(at<0||opts.length<cs.length){at=i;cs=opts;if(cs.length===1)break}}if(at<0){count++;return}for(const n of cs){b[at]=n;solve();b[at]=0;if(count>=limit)return}}
 if(b.length!==81||b.some((n,i)=>n!==0&&!sudokuCandidates(b,i).includes(n)))return 0;solve();return count;
}
export function royalSudoku(d:Difficulty,rand=Math.random){const base=sudokuPuzzle(rand);if(d==='easy'){const a=base.given.slice();for(const i of shuffle(a.map((n,i)=>n? -1:i).filter(i=>i>=0),rand).slice(0,14))a[i]=base.solution[i];return {...base,given:a}}if(d!=='hard')return base;const a=base.given.slice();for(const i of shuffle(a.map((n,i)=>n?i:-1).filter(i=>i>=0),rand)){const old=a[i];a[i]=0;if(countSolutions(a)!==1)a[i]=old;if(a.filter(Boolean).length<=25)break}return {...base,given:a}}
export function royalSliding(d:Difficulty,rand=Math.random){const a=Array.from({length:16},(_,i)=>(i+1)%16);let previous=-1;const path:number[]=[];for(let n=0;n<(d==='easy'?12:d==='hard'?100:40);n++){const z=a.indexOf(0),opts=a.map((_,i)=>i).filter(i=>adjacent(i,z)&&i!==previous);const to=opts[Math.floor(rand()*opts.length)];[a[z],a[to]]=[a[to],a[z]];path.push(a[z]);previous=z}if(a.every((v,i)=>v===(i+1)%16)){const z=a.indexOf(0);[a[z],a[z-1]]=[a[z-1],a[z]];path.push(a[z])}return {board:a,path:path.reverse()}}
export function slidingHint(a:number[]){const z=a.indexOf(0);const distance=(b:number[])=>b.reduce((s,n,i)=>n?s+Math.abs(Math.floor(i/4)-Math.floor((n-1)/4))+Math.abs(i%4-(n-1)%4):s,0);return a.map((n,i)=>({n,i})).filter(({i})=>adjacent(i,z)).map(({n,i})=>{const b=[...a];[b[i],b[z]]=[b[z],b[i]];return {n,i,score:distance(b)}}).sort((a,b)=>a.score-b.score)[0]}
export function royalMahjong(d:Difficulty,rand=Math.random){const size=d==='easy'?12:d==='hard'?36:24;const a:Tile[]=Array(size).fill(-1),result:Tile[]=Array(size).fill(null),path:number[][]=[];for(let p=0;p<size/2;p++){const free=a.map((_,i)=>i).filter(i=>mahjongFree(a,i));const i=free[Math.floor(rand()*free.length)];const rest=free.filter(j=>j!==i);const j=rest[Math.floor(rand()*rest.length)];a[i]=a[j]=null;result[i]=result[j]=p;path.push([i,j])}return {board:result,path}}
export function mahjongHint(a:Tile[]){for(let i=0;i<a.length;i++)if(mahjongFree(a,i))for(let j=i+1;j<a.length;j++)if(mahjongFree(a,j)&&a[i]===a[j])return [i,j];return null}
// Construct a single-deck pyramid from a legal removal path, with kings for singleton steps.
export function royalPyramid(rand=Math.random){const pool=shuffle(Array.from({length:52},(_,i)=>({rank:i%13+1,suit:Math.floor(i/13)})),rand);const board:PyramidCard[]=Array(28),path:number[][]=[];
 const take=(rank:number)=>pool.splice(pool.findIndex(c=>c.rank===rank),1)[0];
 // Bottom-up full rows are exposed; odd rows consume exactly four kings.
 for(let row=6;row>=0;row--){const free=shuffle(Array.from({length:row+1},(_,i)=>row*(row+1)/2+i),rand);
 while(free.length>=2){const [i,j]=free.splice(0,2);const a=pool.find(c=>c.rank<13&&pool.some(o=>o.rank===13-c.rank))!;board[i]=take(a.rank);board[j]=take(13-a.rank);path.push([i,j]);}
 if(free.length){const i=free[0];board[i]=take(13);path.push([i]);}}
 return {deck:[...board,...pool],path};
}
export function pyramidHint(a:(PyramidCard|null)[],waste:PyramidCard[]){const free=a.map((c,i)=>({c,i})).filter(({i})=>pyramidFree(a,i)).map(({c,i})=>({c:c!,i:i as number|'waste'}));if(waste.length)free.push({c:waste.at(-1)!,i:'waste'});for(const {c,i} of free)if(c.rank===13)return [i];for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++)if(free[i].c.rank+free[j].c.rank===13)return [free[i].i,free[j].i];return []}
