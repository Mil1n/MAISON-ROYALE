import {describe,it,expect} from 'vitest'
import {abandonRoyalTournament,advanceRoyalTurn,beginRoyalTurn,hideRoyalMemory,newRoyalTournamentData,parseRoyalTournamentData,royalKinds,royalRanking,royalSeat,royalTask,startRoyalTournament,submitRoyalAnswer,type RoyalTournamentData} from './royal-tournament'
const start=(n=3,rounds:4|8=4,seed=12)=>startRoyalTournament(newRoyalTournamentData(),Array.from({length:n},(_,i)=>'Игрок '+(i+1)),rounds,seed)
const equal=(a:number[],b:number[])=>a.every((v,i)=>v===b[i])
const adjacent=(a:number,b:number)=>Math.abs(Math.floor(a/3)-Math.floor(b/3))+Math.abs(a%3-b%3)===1
function move(grid:number[],tile:number){const z=grid.indexOf(0),i=grid.indexOf(tile);if(!adjacent(z,i))return null;const result=[...grid];[result[z],result[i]]=[result[i],result[z]];return result}
describe('Royal Club skill-only tournament',()=>{
  it('rotates first seat, gives each participant every discipline equally',()=>{
    for(let n=2;n<=6;n++){
      const c=start(n,8).active!,perSeat=Array.from({length:n},()=>new Map<string,number>())
      for(let round=0;round<c.rounds;round++){
        expect(royalSeat(c,round*n).seat).toBe(round%n)
        const seats=[]
        for(let i=0;i<n;i++){const t=round*n+i,{seat}=royalSeat(c,t),kind=royalTask(c,t).kind;seats.push(seat);perSeat[seat].set(kind,(perSeat[seat].get(kind)||0)+1)}
        expect(new Set(seats).size).toBe(n)
      }
      perSeat.forEach(g=>royalKinds.forEach(k=>expect(g.get(k)).toBe(2)))
    }
  })
  it('generates exactly one correct answer, deterministic legitimate grid tasks, distinct comparable memory variants',()=>{
    for(const seed of [0,1,7,99,12345,2**32-1]){
      const c=start(6,8,seed).active!
      for(let turn=0;turn<c.names.length*c.rounds;turn++){
        const t=royalTask(c,turn);expect(royalTask(c,turn)).toEqual(t);expect(t.choices).toHaveLength(4);expect(new Set(t.choices.map(x=>JSON.stringify(x))).size).toBe(4)
        if(t.kind==='pattern'){expect(t.sequence[2]).toBe(t.choices[t.answer]);expect(t.sequence.slice(0,2)).toEqual(t.sequence.slice(3))}
        if(t.kind==='memory'||t.kind==='match'){
          expect(t.choices.filter(x=>equal(x,t.grid))).toHaveLength(1);expect(t.choices[t.answer]).toEqual(t.grid)
          for(const [i,x] of t.choices.entries())if(i!==t.answer)expect(x.filter((v,j)=>v!==t.grid[j])).toHaveLength(2)
          if(t.kind==='memory')expect(t.grid.filter(Boolean)).toHaveLength(4)
        }
        if(t.kind==='sliding'){
          expect(t.grid[4]).toBe(0);expect(equal(t.grid,t.target)).toBe(false)
          const shortest=t.choices.filter(tile=>{const first=move(t.grid,tile)!;expect(first).not.toBeNull();expect(equal(first,t.target)).toBe(false);return first.some(v=>v!==0&&move(first,v)?.every((x,i)=>x===t.target[i]))})
          expect(shortest).toEqual([t.choices[t.answer]])
        }
      }
      for(const round of [1,5]){
        const grids=Array.from({length:6},(_,i)=>royalTask(c,round*6+i)).map(t=>t.kind==='memory'&&t.grid.join(''))
        expect(new Set(grids).size).toBe(6)
      }
    }
  })
  it('strict handoff, memory hide, one answer, explicit advance, resume without second scoring',()=>{
    let d=start(2)
    expect(()=>submitRoyalAnswer(d,0)).toThrow()
    d=beginRoyalTurn(d);expect(d.active?.phase).toBe('answer')
    expect(()=>submitRoyalAnswer(d,4)).toThrow()
    const first=royalTask(d.active!,0).answer
    d=submitRoyalAnswer(d,first);expect(d.active?.phase).toBe('feedback')
    expect(()=>submitRoyalAnswer(d,first)).toThrow()
    d=parseRoyalTournamentData(JSON.parse(JSON.stringify(d)));expect(royalRanking(d.active!)[0].score).toBe(1)
    d=advanceRoyalTurn(d);d=beginRoyalTurn(d);d=submitRoyalAnswer(d,royalTask(d.active!,1).answer);d=advanceRoyalTurn(d)
    d=beginRoyalTurn(d);expect(d.active?.phase).toBe('preview')
    expect(()=>submitRoyalAnswer(d,0)).toThrow();d=hideRoyalMemory(d);expect(d.active?.phase).toBe('answer')
    d=parseRoyalTournamentData(JSON.parse(JSON.stringify(d)));expect(()=>hideRoyalMemory(d)).toThrow()
    expect(royalTask(d.active!,2).kind).toBe('memory')
  })
  it('archives deterministic tied rankings only after explicit final pass; abandoning keeps archive',()=>{
    let d=start(3)
    const id=d.active!.id
    for(let i=0;i<12;i++){
      d=beginRoyalTurn(d);if(d.active!.phase==='preview')d=hideRoyalMemory(d)
      d=submitRoyalAnswer(d,royalTask(d.active!,i).answer)
      expect(d.archive).toHaveLength(0)
      d=advanceRoyalTurn(d)
    }
    expect(d.active).toBeNull();expect(d.archive[0].id).toBe(id)
    expect(royalRanking(d.archive[0]).map(x=>[x.score,x.place,x.answered])).toEqual([[4,1,4],[4,1,4],[4,1,4]])
    d=startRoyalTournament(d,['А','Б'],4,0);d=abandonRoyalTournament(d)
    expect(d.active).toBeNull();expect(d.archive).toHaveLength(1)
    expect(parseRoyalTournamentData(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })
  it('rejects forged phase and sparse/out-of-range/oversized imports and duplicate names',()=>{
    const d=start(2),c=d.active!
    for(const bad of [{...d,version:2},{...d,active:{...c,phase:'feedback'}},{...d,active:{...c,phase:'preview'}},{...d,active:{...c,answers:[4]}},{...d,active:{...c,answers:Array(1)}},{...d,active:{...c,names:['A','a']}},{...d,active:{...c,started:'2026-02-31T12:00:00.000Z'}},{...d,archive:Array(25).fill(null)}]){
      expect(()=>parseRoyalTournamentData(bad)).toThrow()
    }
    expect(()=>startRoyalTournament(d,['A','B'],4)).toThrow()
    expect(()=>startRoyalTournament(newRoyalTournamentData(),['A','a'],4)).toThrow()
    expect(()=>startRoyalTournament(newRoyalTournamentData(),['A','B'],3 as 4)).toThrow()
    expect(()=>parseRoyalTournamentData({...d,active:{...c,answers:Array(8).fill(0),phase:'answer'}})).toThrow()
  })
  it('retains shared place with different participant scores without tiebreak based on name',()=>{
    let d=start(3),c=d.active!
    const answers=Array.from({length:12},(_,i)=>{const a=royalTask(c,i).answer;return royalSeat(c,i).seat===2?(a+1)%4:a})
    const rank=royalRanking({...c,answers})
    expect(rank.map(x=>[x.score,x.place])).toEqual([[4,1],[4,1],[0,3]])
  })
})
