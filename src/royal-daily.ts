// A separate daily exercise, no relationship to stake games, club rewards or wallet.
export const DAILY_HISTORY_LIMIT=120;
export type DailyRecord={day:string;taskId:string;answer:number[];correct:boolean};
export type DailyProgress={version:1;history:DailyRecord[]};
type Base={day:string;id:string;title:string;prompt:string;answer:number[];explanation:string};
export type DailyTask=(Base&{kind:'grid';given:number[];blanks:number[]})|(Base&{kind:'sequence';numbers:number[];choices:number[]})|(Base&{kind:'order';labels:string[];clues:string[]});
export const utcDay=(now=new Date())=>now.toISOString().slice(0,10);
function realDay(v:unknown):v is string{return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2000-01-01'&&v<='9999-12-31'&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;}
function randomFor(key:string){let s=2166136261;for(let i=0;i<key.length;i++){s^=key.charCodeAt(i);s=Math.imul(s,16777619)>>>0;}return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
function shuffled<T>(a:readonly T[],r:()=>number){const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
const same=(a:number[],b:number[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function legalAt(grid:number[],idx:number,value:number){const row=Math.floor(idx/4),col=idx%4,br=Math.floor(row/2)*2,bc=Math.floor(col/2)*2;for(let j=0;j<16;j++){if(j===idx||grid[j]!==value)continue;const r=Math.floor(j/4),c=j%4;if(r===row||c===col||r>=br&&r<br+2&&c>=bc&&c<bc+2)return false;}return true;}
/** Exhaustive tiny 4x4 grid proof with early exit after two solutions. */
export function countDailyGridSolutions(given:number[],limit=2):number{
 if(given.length!==16||!given.every(x=>Number.isInteger(x)&&x>=0&&x<=4)||!Number.isInteger(limit)||limit<1||limit>2)return 0;
 const grid=[...given];if(grid.some((v,i)=>v!==0&&!legalAt(grid,i,v)))return 0;let count=0;
 function rec(){if(count>=limit)return;const candidates=grid.map((v,i)=>({i,choices:v===0?[1,2,3,4].filter(n=>legalAt(grid,i,n)):null})).filter(x=>x.choices!==null).sort((a,b)=>a.choices!.length-b.choices!.length);if(!candidates.length){count++;return;}const {i,choices}=candidates[0];for(const n of choices!){grid[i]=n;rec();grid[i]=0;if(count>=limit)break;}}
 rec();return count;
}
function gridTask(day:string,r:()=>number):DailyTask{
 const digits=shuffled([1,2,3,4],r),pattern=[1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1],sol=pattern.map(v=>digits[v-1]);
 const given=[...sol];for(const i of shuffled(Array.from({length:16},(_,i)=>i),r)){const old=given[i];given[i]=0;if(countDailyGridSolutions(given)!==1)given[i]=old;if(given.filter(v=>!v).length===7)break;}
 const blanks=given.flatMap((v,i)=>v?[]:[i]);const answer=blanks.map(i=>sol[i]);
 return {day,id:`royal-daily-v1-${day}-grid`,kind:'grid',title:'Мини-судоку 4 × 4',prompt:'В каждой строке, столбце и квадрате 2 × 2 должны быть все числа от 1 до 4 ровно по одному разу. Заполните пустые клетки.',given,blanks,answer,explanation:`Единственное решение: ${Array.from({length:4},(_,i)=>sol.slice(i*4,i*4+4).join(' · ')).join(' / ')}. Числа проверяются одновременно по строкам, столбцам и блокам 2 × 2.`};
}
function sequenceTask(day:string,r:()=>number):DailyTask{
 const start=2+Math.floor(r()*12),a=2+Math.floor(r()*6),b=a+1+Math.floor(r()*4),growing=r()<.5,numbers=[start],diffs:number[]=[];
 for(let i=0;i<5;i++){const diff=growing?a+i*(b-a):i%2===0?a:b;diffs.push(diff);numbers.push(numbers[i]+diff);}
 const answer=numbers.pop()!;const choices=shuffled([answer,answer-1,answer+2,answer+3+b],r);
 return {day,id:`royal-daily-v1-${day}-sequence`,kind:'sequence',title:'Числовая закономерность',prompt:growing?'Разности между соседними числами увеличиваются на одну и ту же величину. Какое число следующее?':'Два положительных шага чередуются в одном и том же порядке. Какое число следующее?',numbers,choices,answer:[answer],explanation:`Разности: ${diffs.slice(0,4).join(', ')}; следующий шаг ${diffs[4]}. ${numbers.at(-1)} + ${diffs[4]} = ${answer}.`};
}
function orderTask(day:string,r:()=>number):DailyTask{
 const labels=['Книга','Ключ','Часы','Перо'],answer=shuffled([1,2,3,4],r);const name=(n:number)=>labels[n-1];const [a,b,c,d]=answer;
 const clues=shuffled([`«${name(a)}» находится раньше «${name(b)}».`,`«${name(b)}» непосредственно перед «${name(c)}».`,`«${name(c)}» находится раньше «${name(d)}».`],r);
 return {day,id:`royal-daily-v1-${day}-order`,kind:'order',title:'Логический порядок',prompt:'Расположите четыре предмета слева направо, учитывая все условия. Каждый предмет встречается ровно один раз.',labels,clues,answer,explanation:`Сначала ${name(a)}, затем ${name(b)}, сразу после — ${name(c)}, последним ${name(d)}. Это единственный порядок, который удовлетворяет всем трём условиям.`};
}
export function dailyTask(day=utcDay()):DailyTask{
 if(!realDay(day))throw Error('Некорректная дата задачи.');const r=randomFor('royal-daily-v1:'+day),index=Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%3;
 return index===0?gridTask(day,r):index===1?sequenceTask(day,r):orderTask(day,r);
}
export function validDailyAnswer(task:DailyTask,value:unknown):value is number[]{
 if(!Array.isArray(value)||value.length!==task.answer.length||!value.every(Number.isSafeInteger))return false;
 if(task.kind==='sequence')return task.choices.includes(value[0]);
 if(!value.every(n=>n>=1&&n<=4))return false;
 return task.kind!=='order'||new Set(value).size===4;
}
export function isDailyCorrect(task:DailyTask,answer:number[]){return validDailyAnswer(task,answer)&&same(task.answer,answer);}
export const newDailyProgress=():DailyProgress=>({version:1,history:[]});
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
export function parseDailyProgress(value:unknown,today=utcDay()):DailyProgress{
 if(value===undefined)return newDailyProgress();
 if(!realDay(today)||!object(value)||value.version!==1||!Array.isArray(value.history)||value.history.length>DAILY_HISTORY_LIMIT||Object.keys(value).some(k=>!['version','history'].includes(k)))throw Error('Проверьте историю задачи дня.');
 const history:DailyRecord[]=[],days=new Set<string>();
 for(const row of value.history){if(!object(row)||!realDay(row.day)||row.day>today||days.has(row.day)||Object.keys(row).some(k=>!['day','taskId','answer','correct'].includes(k)))throw Error('Проверьте даты задачи дня.');
  const task=dailyTask(row.day);if(row.taskId!==task.id||!validDailyAnswer(task,row.answer)||typeof row.correct!=='boolean'||row.correct!==isDailyCorrect(task,row.answer))throw Error('Проверьте результат задачи дня.');days.add(row.day);history.push({day:row.day,taskId:task.id,answer:[...row.answer],correct:row.correct});}
 return {version:1,history:history.sort((a,b)=>b.day.localeCompare(a.day))};
}
export function completeDaily(progress:DailyProgress,taskId:string,answer:number[],now=new Date()):{next:DailyProgress;record:DailyRecord;practice:boolean}{
 const day=utcDay(now),task=dailyTask(day),validated=parseDailyProgress(progress,day);if(taskId!==task.id)throw Error('День UTC сменился. Откройте новую задачу.');if(!validDailyAnswer(task,answer))throw Error('Заполните все ответы.');
 const prior=validated.history.find(r=>r.day===day);const record={day,taskId:task.id,answer:[...answer],correct:isDailyCorrect(task,answer)};
 if(prior)return {next:progress,record,practice:true};return {next:{version:1,history:[record,...validated.history].slice(0,DAILY_HISTORY_LIMIT)},record,practice:false};
}
// Merges an explicit new record into the latest profile state, never overwriting
// a conflicting previously saved day or dropping another day's record.
export function mergeDailyProgress(current:DailyProgress,next:DailyProgress,today=utcDay()):DailyProgress{
 const a=parseDailyProgress(current,today),b=parseDailyProgress(next,today),map=new Map(a.history.map(r=>[r.day,r]));
 for(const r of b.history){const old=map.get(r.day);if(old&&(!same(old.answer,r.answer)||old.taskId!==r.taskId))throw Error('Результат этого дня уже сохранён.');if(!old)map.set(r.day,r);}
 return {version:1,history:[...map.values()].sort((x,y)=>y.day.localeCompare(x.day)).slice(0,DAILY_HISTORY_LIMIT)};
}
export function dailyShare(record:DailyRecord){return `MAISON ROYALE · Задача дня · ${record.day} (UTC) · ${record.correct?'Решено с первой проверки':'Задача разобрана'} · Без ставок и наград.`;}
