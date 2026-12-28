// A local skill contest. This module has no currency, stakes, wallet, payouts,
// random prizes or external services. One correct logical answer = one point.
export const royalKinds = ['pattern','memory','sliding','match'] as const
export type RoyalKind = typeof royalKinds[number]
export const royalKindLabels: Record<RoyalKind,string> = {
  pattern:'Закономерность',memory:'Память',sliding:'Два хода',match:'Точное совпадение',
}
export const royalSymbols = ['◆','●','▲','■','✦'] as const
export const royalSymbolNames = ['ромб','круг','треугольник','квадрат','звезда'] as const
export type RoyalRounds = 4|8
type RoyalBase = {id:string;names:string[];rounds:RoyalRounds;seed:number;answers:number[];started:string}
export type RoyalContest = RoyalBase & {phase:'handoff'|'preview'|'answer'|'feedback'}
export type RoyalArchive = RoyalBase & {ended:string}
export type RoyalTournamentData = {version:1;active:RoyalContest|null;archive:RoyalArchive[]}
type Pattern = {kind:'pattern';sequence:number[];choices:number[];answer:number}
type Memory = {kind:'memory';grid:number[];choices:number[][];answer:number}
type Sliding = {kind:'sliding';grid:number[];target:number[];choices:number[];answer:number}
type Match = {kind:'match';grid:number[];choices:number[][];answer:number}
export type RoyalTask = Pattern|Memory|Sliding|Match

const integers=(value:unknown,min:number,max:number):value is number=>
  typeof value==='number'&&Number.isSafeInteger(value)&&value>=min&&value<=max
const validNames=(value:unknown):value is string[]=>Array.isArray(value)&&value.length>=2&&value.length<=6&&Array.from(value).every(n=>
  typeof n==='string'&&n===n.trim()&&n.length>0&&n.length<=32&&!/[\x00-\x1f\x7f]/.test(n))&&new Set(value.map(n=>n.toLowerCase())).size===value.length
const validDate=(value:unknown):value is string=>typeof value==='string'&&value.length===24&& Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value
const validId=(value:unknown):value is string=>typeof value==='string'&&/^[a-zA-Z0-9-]{1,60}$/.test(value)
const validRounds=(value:unknown):value is RoyalRounds=>value===4||value===8
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
function rng(seed:number){let s=seed>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
function shuffle<T>(values:readonly T[],r:()=>number){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const mixSeed=(seed:number,value:number)=> (seed^Math.imul(value+1,0x9e3779b1))>>>0
const equal=(a:number[],b:number[])=>a.length===b.length&&a.every((x,i)=>x===b[i])
const swap=(a:number[],i:number,j:number)=>{const copy=[...a];[copy[i],copy[j]]=[copy[j],copy[i]];return copy}
const adjacent=(a:number,b:number)=>Math.abs(Math.floor(a/3)-Math.floor(b/3))+Math.abs(a%3-b%3)===1
function transformIndex(i:number,op:number){let r=Math.floor(i/3),c=i%3;if(op>=4)c=2-c;for(let j=0;j<op%4;j++)[r,c]=[c,2-r];return r*3+c}
function transform(grid:number[],op:number){const out=Array<number>(9);grid.forEach((v,i)=>out[transformIndex(i,op)]=v);return out}
function gridOptions(base:number[],r:()=>number){
  const swaps=shuffle(range(9).flatMap(i=>range(9).filter(j=>j>i&&base[j]!==base[i]).map(j=>[i,j] as const)),r)
  return [base,...swaps.slice(0,3).map(([i,j])=>swap(base,i,j))]
}
export function royalSeat(contest:Pick<RoyalBase,'names'|'rounds'>,turn:number){
  const n=contest.names.length
  if(!integers(turn,0,n*contest.rounds-1))throw Error('Недопустимый ход турнира.')
  const round=Math.floor(turn/n)
  return {round,seat:(round+turn%n)%n}
}
export function royalTask(contest:Pick<RoyalBase,'seed'|'names'|'rounds'>,turn:number):RoyalTask{
  const {round,seat}=royalSeat(contest,turn),kind=royalKinds[round%royalKinds.length]
  const common=rng(mixSeed(contest.seed,round)),r=rng(mixSeed(contest.seed,turn+100))
  if(kind==='pattern'){
    const [a,b,c,d]=shuffle(range(royalSymbols.length),r)
    const sequence=[a,b,c,a,b],choices=shuffle([a,b,c,d],r)
    return {kind,sequence,choices,answer:choices.indexOf(c)}
  }
  if(kind==='memory'){
    // One shape per round, rotated/reflected per player. All participants receive
    // equivalent visual complexity and exactly four marked cells. Distinct poses
    // are guaranteed by requiring a full eight-element symmetry orbit.
    let base:number[]=[]
    for(let i=0;i<64;i++){
      const marks=new Set(shuffle(range(9),common).slice(0,4))
      const candidate=range(9).map(n=>Number(marks.has(n)))
      if(new Set(range(8).map(op=>transform(candidate,op).join(''))).size===8){base=candidate;break}
    }
    if(!base.length)base=[1,1,0,1,0,0,0,1,0]
    const wrong=gridOptions(base,common),op=shuffle(range(8),common)[seat]
    const grid=transform(base,op)
    const choices=shuffle(wrong.map(option=>transform(option,op)),r)
    return {kind,grid,choices,answer:choices.findIndex(x=>equal(x,grid))}
  }
  if(kind==='sliding'){
    // Rotate the target and relabel its tiles. The starting blank is always
    // center, four moves are legal, exactly one leads to the target in two moves.
    const labels=shuffle(range(8).map(i=>i+1),r),op=shuffle(range(8),common)[seat]
    const target=transform([...labels,0],op)
    const corner=target.indexOf(0),edge=shuffle(range(9).filter(i=>adjacent(i,corner)),r)[0]
    const grid=swap(swap(target,corner,edge),edge,4)
    const choices=shuffle(range(9).filter(i=>adjacent(i,4)).map(i=>grid[i]),r)
    return {kind,grid,target,choices,answer:choices.indexOf(target[4])}
  }
  // Exact-match task: each distractor swaps two unequal cells, preserving symbol counts.
  const base=shuffle([0,0,0,1,1,1,2,2,2],common),wrong=gridOptions(base,common)
  const op=shuffle(range(8),common)[seat],labels=shuffle(range(royalSymbols.length),r).slice(0,3)
  const convert=(grid:number[])=>transform(grid,op).map(n=>labels[n])
  const grid=convert(base),choices=shuffle(wrong.map(convert),r)
  return {kind,grid,choices,answer:choices.findIndex(x=>equal(x,grid))}
}

export function newRoyalTournamentData():RoyalTournamentData{return {version:1,active:null,archive:[]}}
function parseBase(value:unknown,finished:boolean):RoyalBase{
  if(!value||typeof value!=='object')throw Error('Проверьте сохранённый турнир клуба.')
  const a=value as RoyalBase
  if(!validId(a.id)||!validNames(a.names)||!validRounds(a.rounds)||!integers(a.seed,0,2**32-1)||!validDate(a.started)||!Array.isArray(a.answers)||
    a.answers.length>a.names.length*a.rounds||(finished&&a.answers.length!==a.names.length*a.rounds)||
    !Array.from(a.answers).every((v,i)=>integers(v,0,royalTask(a,i).choices.length-1)))throw Error('Проверьте ходы турнира клуба.')
  return {id:a.id,names:[...a.names],rounds:a.rounds,seed:a.seed,answers:[...a.answers],started:a.started}
}
export function parseRoyalTournamentData(value:unknown):RoyalTournamentData{
  if(!value||typeof value!=='object')throw Error('Проверьте турнирные данные.')
  const raw=value as RoyalTournamentData
  if(raw.version!==1||!Array.isArray(raw.archive)||raw.archive.length>24)throw Error('Проверьте архив турнира клуба.')
  let active:RoyalContest|null=null
  if(raw.active!==null){
    const base=parseBase(raw.active,false),phase=raw.active.phase
    const total=base.names.length*base.rounds
    if(!['handoff','preview','answer','feedback'].includes(phase)||
      (phase==='feedback'?base.answers.length===0:base.answers.length>=total)||
      (phase==='preview'&&royalTask(base,base.answers.length).kind!=='memory'))throw Error('Недопустимый этап турнира.')
    active={...base,phase}
  }
  const archive=Array.from(raw.archive).map(a=>{const base=parseBase(a,true);if(!validDate(a.ended)||a.ended<base.started)throw Error('Проверьте дату турнира.');return {...base,ended:a.ended}})
  if(new Set(archive.map(a=>a.id)).size!==archive.length||(active&&archive.some(a=>a.id===active?.id)))throw Error('Повтор турнира в архиве.')
  return {version:1,active,archive}
}
export function startRoyalTournament(data:RoyalTournamentData,players:string[],rounds:RoyalRounds,seed=Math.floor(Math.random()*2**32)):RoyalTournamentData{
  const names=players.map(p=>p.trim())
  if(data.active)throw Error('Сначала завершите текущий турнир.')
  if(!validNames(names)||!validRounds(rounds)||!integers(seed,0,2**32-1))throw Error('Укажите уникальные имена 2–6 участников и число раундов.')
  return {...data,active:{id:crypto.randomUUID(),names,rounds,seed,answers:[],started:new Date().toISOString(),phase:'handoff'}}
}
function requireActive(data:RoyalTournamentData,phase:RoyalContest['phase']){
  if(!data.active||data.active.phase!==phase)throw Error('Этот шаг уже выполнен или недоступен.')
  return data.active
}
export function beginRoyalTurn(data:RoyalTournamentData):RoyalTournamentData{
  const a=requireActive(data,'handoff')
  return {...data,active:{...a,phase:royalTask(a,a.answers.length).kind==='memory'?'preview':'answer'}}
}
export function hideRoyalMemory(data:RoyalTournamentData):RoyalTournamentData{
  const a=requireActive(data,'preview')
  if(royalTask(a,a.answers.length).kind!=='memory')throw Error('Сейчас другой вид задания.')
  return {...data,active:{...a,phase:'answer'}}
}
export function submitRoyalAnswer(data:RoyalTournamentData,choice:number):RoyalTournamentData{
  const a=requireActive(data,'answer'),task=royalTask(a,a.answers.length)
  if(!integers(choice,0,task.choices.length-1))throw Error('Выберите один из доступных ответов.')
  return {...data,active:{...a,answers:[...a.answers,choice],phase:'feedback'}}
}
export function advanceRoyalTurn(data:RoyalTournamentData):RoyalTournamentData{
  const a=requireActive(data,'feedback')
  if(a.answers.length<a.names.length*a.rounds)return {...data,active:{...a,phase:'handoff'}}
  const {phase:_,...record}=a
  void _
  const now=new Date().toISOString(),ended=now<a.started?a.started:now
  return {...data,active:null,archive:[{...record,ended},...data.archive].slice(0,24)}
}
export function abandonRoyalTournament(data:RoyalTournamentData):RoyalTournamentData{return {...data,active:null}}
export function royalRanking(contest:RoyalBase){
  const scores=contest.names.map((name,seat)=>({name,seat,score:0,answered:0}))
  contest.answers.forEach((v,i)=>{const {seat}=royalSeat(contest,i);scores[seat].answered++;if(v===royalTask(contest,i).answer)scores[seat].score++})
  const sorted=[...scores].sort((a,b)=>b.score-a.score||a.seat-b.seat)
  return sorted.map((s,i)=>({...s,place:i===0||s.score!==sorted[i-1].score?i+1:sorted.findIndex(x=>x.score===s.score)+1}))
}
