import { parseCampaignProgress, type CampaignProgress } from './royal-campaign';
import { parseDailyProgress, type DailyProgress } from './royal-daily';
import { parsePuzzleRecords, type PuzzleRecords } from './royal-puzzles';
import { parseRoyalTournamentData, type RoyalTournamentData } from './royal-tournament';

// Skill games and point tournaments are separate from the virtual-chip tables.
// No wallet, payout, stake or real-money operation is involved.
export const skillGames = ['academy','sudoku','mahjong','pyramid','puzzle','memory'] as const;
export type SkillGame = typeof skillGames[number];
export const appearances = {
  hall: ['classic','emerald','midnight','amber','burgundy'],
  light: ['normal','soft','bright'],
  felt: ['original','emerald','burgundy','navy'],
  cards: ['original','ivory','gold','slate'],
} as const;
export type Appearance = {[K in keyof typeof appearances]:(typeof appearances)[K][number]};
export const defaultAppearance:Appearance = {hall:'classic',light:'normal',felt:'original',cards:'original'};
export type SkillContest = {id:string; names:string[]; rounds:number; seed:number; turn:number; scores:number[]; started:string};
export type SkillArchive = {id:string; names:string[]; scores:number[]; rounds:number; ended:string};
export type ClubRoom={name:string;appearance:Appearance};
export type LoungeData = {appearance:Appearance; completed:Record<SkillGame,number>; contest:SkillContest|null; archive:SkillArchive[]; rooms:ClubRoom[];
  royalCampaign?:CampaignProgress; royalDaily?:DailyProgress; royalRecords?:PuzzleRecords; royalTournament?:RoyalTournamentData;};
export function newLounge():LoungeData {
  return {appearance:{...defaultAppearance},completed:{academy:0,sudoku:0,mahjong:0,pyramid:0,puzzle:0,memory:0},contest:null,archive:[],rooms:[]};
}
const integer=(n:unknown,min:number,max:number):n is number=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
const date=(v:unknown):v is string=>typeof v==='string'&&v.length<=40&&Number.isFinite(Date.parse(v));
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,60}$/.test(v);
function namesValid(v:unknown):v is string[]{return Array.isArray(v)&&v.length>=2&&v.length<=6&&v.every(n=>typeof n==='string'&&n===n.trim()&&n.length>0&&n.length<=32)&&new Set(v.map(n=>n.toLowerCase())).size===v.length;}
const validRounds=(n:unknown):n is number=>[3,5,10].includes(n as number);
const scoresValid=(v:unknown,n:number,rounds:number):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(x=>integer(x,0,rounds*100)&&x%100===0);
export function parseLounge(value:unknown):LoungeData {
  if(!value||typeof value!=='object')throw new Error('Проверьте данные логического зала.');
  const raw=value as LoungeData;const {appearance,completed,contest,archive}=raw;
  if(!appearance||!Object.entries(appearances).every(([k,opts])=>(opts as readonly string[]).includes(appearance[k as keyof Appearance])))throw new Error('Проверьте оформление зала.');
  if(!completed||!skillGames.every(k=>integer(k==='memory'?(completed[k]??0):completed[k],0,1e9)))throw new Error('Проверьте результаты логических игр.');
  if(contest!==null){
    if(!contest||!id(contest.id)||!namesValid(contest.names)||!validRounds(contest.rounds)||!integer(contest.seed,0,2**32-1)||!integer(contest.turn,0,contest.names.length*contest.rounds-1)||!scoresValid(contest.scores,contest.names.length,contest.rounds)||!date(contest.started))throw new Error('Проверьте турнир.');
    if(contest.scores.some((score,i)=>score>100*Math.max(0,Math.floor((contest.turn+contest.names.length-1-i)/contest.names.length))))throw new Error('Проверьте ход турнира.');
  }
  if(!Array.isArray(archive)||archive.length>50||!archive.every(a=>a&&id(a.id)&&namesValid(a.names)&&validRounds(a.rounds)&&scoresValid(a.scores,a.names.length,a.rounds)&&date(a.ended))||new Set(archive.map(a=>a.id)).size!==archive.length)throw new Error('Проверьте архив турниров.');
  const rawRooms=raw.rooms??[];
  if(!Array.isArray(rawRooms)||rawRooms.length>6||!rawRooms.every(r=>r&&typeof r.name==='string'&&r.name.trim()===r.name&&r.name.length>0&&r.name.length<=30&&r.appearance&&Object.entries(appearances).every(([k,opts])=>(opts as readonly string[]).includes(r.appearance[k as keyof Appearance])))||new Set(rawRooms.map(r=>r.name.toLowerCase())).size!==rawRooms.length)throw Error('Проверьте комнаты клуба.');
  return {appearance:{hall:appearance.hall,light:appearance.light,felt:appearance.felt,cards:appearance.cards},completed:Object.fromEntries(skillGames.map(k=>[k,completed[k]??0])) as LoungeData['completed'],
    rooms:rawRooms.map(r=>({name:r.name,appearance:{...r.appearance}})),
    contest:contest?{...contest,names:[...contest.names],scores:[...contest.scores]}:null,archive:archive.map(a=>({id:a.id,names:[...a.names],scores:[...a.scores],rounds:a.rounds,ended:a.ended})),
    ...(raw.royalCampaign===undefined?{}:{royalCampaign:parseCampaignProgress(raw.royalCampaign)}),
    ...(raw.royalDaily===undefined?{}:{royalDaily:parseDailyProgress(raw.royalDaily)}),
    ...(raw.royalRecords===undefined?{}:{royalRecords:parsePuzzleRecords(raw.royalRecords)}),
    ...(raw.royalTournament===undefined?{}:{royalTournament:parseRoyalTournamentData(raw.royalTournament)})};
}
export function saveRoom(data:LoungeData,name:string):LoungeData {
 const trimmed=name.trim();
 if(!trimmed||trimmed.length>30||data.rooms.length>=6||data.rooms.some(r=>r.name.toLowerCase()===trimmed.toLowerCase()))throw Error('Укажите уникальное имя (до 30 символов), максимум шесть комнат.');
 return {...data,rooms:[...data.rooms,{name:trimmed,appearance:{...data.appearance}}]};
}
export function enterRoom(data:LoungeData,index:number):LoungeData {
 if(!Number.isInteger(index)||!data.rooms[index])throw Error('Комната недоступна.');
 return {...data,appearance:{...data.rooms[index].appearance}};
}
export function memoryDeal(rand=Math.random){return mixed(Array.from({length:16},(_,i)=>i%8),rand)}
export function createSkillContest(players:string[],rounds:number,seed=Math.floor(Math.random()*2**32)):SkillContest{
  const names=players.map(x=>x.trim());
  if(!namesValid(names)||!validRounds(rounds))throw new Error('Укажите уникальные имена 2–6 игроков и число раундов.');
  return {id:crypto.randomUUID(),names,rounds,seed:seed>>>0,turn:0,scores:names.map(()=>0),started:new Date().toISOString()};
}
export type Question={prompt:string;choices:string[];answer:number;explain:string};
function randomSeed(seed:number){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32}}
function mixed<T>(a:T[],rand=Math.random):T[]{const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]]}return out}
export function questionFor(c:SkillContest):Question{
  const r=randomSeed((c.seed+Math.imul(c.turn+1,2654435761))>>>0),a=2+Math.floor(r()*8),b=2+Math.floor(r()*7),n=3+Math.floor(r()*6);
  const type=Math.floor(c.turn/c.names.length)%3;
  const [prompt,value,explain]=type===0?[a+' × '+b+' + '+n,a*b+n,'Сначала умножение, затем сложение.']:type===1?[a+', '+(a+b)+', '+(a+2*b)+', '+(a+3*b)+', …',a+4*b,'Каждый следующий член увеличивается на '+b+'.']:[(a+b)+' + ? = '+(a+b+n),n,'Вычтите '+(a+b)+' из '+(a+b+n)+'.'];
  const choices=mixed([value,value+1,value+b,value+n+10].map(String),r);
  // If b=1 it could collide; b>=2 and n>=3 ensure unique alternatives.
  return {prompt,choices,answer:choices.indexOf(String(value)),explain};
}
export function playSkillTurn(data:LoungeData,answer:number):{data:LoungeData;correct:boolean;finished:boolean}{
  const c=data.contest;
  if(!c||!integer(answer,0,3)||c.turn>=c.names.length*c.rounds)throw Error('Нет активного раунда.');
  const correct=questionFor(c).answer===answer,scores=[...c.scores];
  if(correct)scores[c.turn%c.names.length]+=100;
  const turn=c.turn+1,finished=turn===c.names.length*c.rounds;
  const next=finished?{...data,contest:null,archive:[{id:c.id,names:c.names,scores,rounds:c.rounds,ended:new Date().toISOString()},...data.archive].slice(0,50)}:{...data,contest:{...c,turn,scores}};
  return {data:next,correct,finished};
}
export const lessons:Question[]=[
  {prompt:'Блэкджек: сколько очков у карт 8, 4 и 7?',choices:['17','19','21','22'],answer:1,explain:'8 + 4 + 7 = 19. Сумма карт считается до 21; ставки в тренировке нет.'},
  {prompt:'Блэкджек: какие значения может иметь туз?',choices:['1 или 11','5 или 15','Только 1','Только 10'],answer:0,explain:'Туз может считаться за 1 или 11, чтобы сумма не превышала 21.'},
  {prompt:'Шесть граней кубика обозначены 1–6. Сколько разных результатов у одного броска?',choices:['4','5','6','12'],answer:2,explain:'У обычной кости шесть граней. Здесь нет ставок и выплат.'},
  {prompt:'В Ятзи какой набор составляет фулл-хаус?',choices:['2, 2, 2, 3, 3','1, 2, 3, 4, 5','4, 4, 4, 4, 1','2, 3, 4, 5, 6'],answer:0,explain:'Тройка одинаковых костей и пара других одинаковых образуют фулл-хаус.'},
  {prompt:'В рулетке Maison Royale есть 0 и 00. Цвет этих двух карманов?',choices:['Красный','Чёрный','Зелёный','Белый'],answer:2,explain:'0 и 00 — зелёные карманы. Это вопрос о правилах, не рекомендация по ставкам.'},
  {prompt:'Покер: какая комбинация содержит пять последовательных карт?',choices:['Пара','Стрит','Фулл-хаус','Каре'],answer:1,explain:'Стрит — пять последовательных рангов. Масть не обязана совпадать.'},
  {prompt:'В сейфе три цифры. Подсказка «на месте» означает…',choices:['Цифры нет','Цифра есть, позиция верна','Цифра есть, позиция другая','Раунд закончился'],answer:1,explain:'Такая подсказка отмечает совпадение цифры и её позиции.'},
  {prompt:'Плинко: можно ли точно узнать карман до падения шарика только по анимации?',choices:['Да, всегда','Нет, анимация показывает результат','Да, если нажать быстрее','Да, по цвету'],answer:1,explain:'Анимация не является способом предсказать случайный результат.'}
];

const sudokuSample='530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const sudokuSolution='534678912672195348198342567859761423426853791713924856961537284287419635345286179';
export function sudokuPuzzle(rand=Math.random){const digits=mixed([1,2,3,4,5,6,7,8,9],rand);const convert=(s:string)=>[...s].map(x=>x==='0'?0:digits[Number(x)-1]);return {given:convert(sudokuSample),solution:convert(sudokuSolution)}}
export function validSudoku(board:number[]){
  if(board.length!==81||!board.every(x=>integer(x,1,9)))return false;
  const all=(a:number[])=>new Set(a).size===9;
  for(let i=0;i<9;i++){
    if(!all(board.slice(i*9,i*9+9))||!all(Array.from({length:9},(_,j)=>board[j*9+i])))return false;
    const r=Math.floor(i/3)*3,c=(i%3)*3;if(!all(Array.from({length:9},(_,j)=>board[(r+Math.floor(j/3))*9+c+j%3])))return false;
  }return true
}
export function adjacent(a:number,b:number){return Math.abs(Math.floor(a/4)-Math.floor(b/4))+Math.abs(a%4-b%4)===1}
export function slidingPuzzle(rand=Math.random){const arr=Array.from({length:16},(_,i)=>(i+1)%16);let previous=-1;for(let n=0;n<100;n++){const z=arr.indexOf(0),opts=arr.map((_,i)=>i).filter(i=>adjacent(i,z)&&i!==previous);const to=opts[Math.floor(rand()*opts.length)];[arr[z],arr[to]]=[arr[to],arr[z]];previous=z}if(slidingSolved(arr)){const z=arr.indexOf(0),to=z-1;[arr[z],arr[to]]=[arr[to],arr[z]]}return arr}
export const slidingSolved=(a:number[])=>a.every((v,i)=>v===(i+1)%16);
export type Tile=number|null;
export function mahjongFree(a:Tile[],i:number){return a[i]!==null&&(i%6===0||a[i-1]===null||i%6===5||a[i+1]===null)}
export function mahjongBoard(rand=Math.random){const board:Tile[]=Array(36).fill(-1),result:Tile[]=Array(36).fill(null),pairIds=mixed(Array.from({length:18},(_,i)=>i),rand);
 for(const id of pairIds){const free=()=>board.map((_,i)=>i).filter(i=>mahjongFree(board,i));const choices=free(),first=choices[Math.floor(rand()*choices.length)];const opts=choices.filter(i=>i!==first),second=opts[Math.floor(rand()*opts.length)];board[first]=board[second]=null;result[first]=result[second]=id}return result}
export type PyramidCard={rank:number;suit:number};
export function pyramidDeal(rand=Math.random){return mixed(Array.from({length:52},(_,i)=>({rank:i%13+1,suit:Math.floor(i/13)})),rand)}
export function pyramidFree(a:(PyramidCard|null)[],i:number){if(!a[i])return false;let row=0;while(i>=(row+1)*(row+2)/2)row++;return row===6||(!a[i+row+1]&&!a[i+row+2])}
