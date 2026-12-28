export type CampaignProgress={version:1;completed:string[]};
type Common={id:string;title:string;description:string;hint:string;explanation:string};
type Choice=Common&{kind:'choice';display?:string[];options:string[];answer:number};
type Grid=Common&{kind:'grid';given:number[];solution:number[]};
type Path=Common&{kind:'path';size:number;start:number;end:number;walls:number[];costs:number[];limit:number;example:number[]};
type Lights=Common&{kind:'lights';size:number;initial:number[];example:number[]};
export type Challenge=Choice|Grid|Path|Lights;
export const chapters:{title:string;subtitle:string;symbol:string;tasks:Challenge[]}[]=[
 {title:'Галерея закономерностей',subtitle:'Наблюдение и первые шаги',symbol:'◇',tasks:[
 {id:'gallery-steps',title:'Мраморная лестница',kind:'choice',description:'Каждая ступень выше предыдущей на одно и то же число. Найдите следующую.',display:['4','9','14','19','?'],options:['23','24','25','29'],answer:1,hint:'Вычтите любую пару соседних чисел.',explanation:'Разность равна 5. Следующая ступень: 19 + 5 = 24.'},
 {id:'gallery-mosaic',title:'Мозаика гербов',kind:'choice',description:'Орнамент повторяет один блок из трёх символов. Какой символ будет следующим?',display:['◆','●','✦','◆','●','✦','◆','?'],options:['◆','✦','●','■'],answer:2,hint:'Посмотрите на второй символ каждого блока.',explanation:'Блок ◆ ● ✦ повторяется; после ◆ всегда идёт ●.'},
 {id:'gallery-seats',title:'Три портрета',kind:'choice',description:'Анна расположена левее Бориса. Вера не на крайнем месте. Каков порядок слева направо?',options:['Вера, Анна, Борис','Борис, Вера, Анна','Анна, Борис, Вера','Анна, Вера, Борис'],answer:3,hint:'Вера занимает единственное среднее место.',explanation:'Вера в центре; Анна левее Бориса, значит Анна слева, Борис справа.'},
 {id:'gallery-path',title:'Дорога к фонтану',kind:'path',description:'Соберите маршрут от входа к фонтану не более чем за 6 шагов. Только по соседним клеткам, без диагоналей.',size:4,start:0,end:15,walls:[1,6,9,10],costs:Array(16).fill(1),limit:6,example:[0,4,8,12,13,14,15],hint:'Начните вниз и держитесь левого края.',explanation:'Маршрут вниз трижды и вправо трижды занимает 6 шагов — меньше невозможно.'}
 ]},
 {title:'Библиотека мастеров',subtitle:'Комбинации и ограничения',symbol:'✧',tasks:[
 {id:'library-steps',title:'Полки архива',kind:'choice',description:'Разности между соседними числами увеличиваются на 2. Найдите следующее число.',display:['2','5','10','17','26','?'],options:['35','37','38','39'],answer:1,hint:'Разности: 3, 5, 7, 9.',explanation:'Следующая разность 11, значит 26 + 11 = 37.'},
 {id:'library-grid',title:'Тайна четырёх печатей',kind:'grid',description:'Заполните сетку 4×4 числами 1–4. В каждой строке, столбце и квадрате 2×2 каждое число встречается один раз.',given:[1,0,3,4,0,4,1,0,2,1,0,3,4,0,2,1],solution:[1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1],hint:'В первой строке отсутствует только 2.',explanation:'Проверяйте каждую строку, столбец и квадрат. Все группы должны содержать 1, 2, 3, 4.'},
 {id:'library-lights',title:'Лампы читального зала',kind:'lights',description:'Погасите все лампы. Нажатие переключает выбранную лампу и соседние по стороне.',size:3,initial:[],example:[0,4,8],hint:'Начните с верхнего левого угла; затем проверьте центр и нижний правый.',explanation:'Нажатия в верхнем левом углу, центре и нижнем правом углу гасят все лампы; повторное нажатие отменяет себя.'},
 {id:'library-order',title:'Ключи библиотекаря',kind:'choice',description:'Из четырёх ключей серебряный стоит непосредственно после золотого. Медный раньше золотого, а чёрный позже серебряного. Какой порядок верный?',options:['Медный, золотой, серебряный, чёрный','Золотой, медный, серебряный, чёрный','Медный, серебряный, золотой, чёрный','Чёрный, медный, золотой, серебряный'],answer:0,hint:'Объедините золотой и серебряный в соседнюю пару.',explanation:'Медный должен идти перед парой золотой–серебряный, чёрный — после неё.'}
 ]},
 {title:'Обсерватория',subtitle:'Планирование и дедукция',symbol:'✦',tasks:[
 {id:'observatory-route',title:'Лунный сад',kind:'path',description:'Маршрут должен стоить не больше 8 единиц. Вход бесплатный, цена клетки указана на ней. Обходите дорогие клетки и стены.',size:5,start:0,end:24,walls:[7,12,17],costs:[1,4,4,4,4,1,4,1,1,1,1,4,1,4,1,1,4,1,4,1,1,1,1,1,1],limit:8,example:[0,5,10,15,20,21,22,23,24],hint:'Нижний и левый края стоят по одной единице.',explanation:'Путь по левому и нижнему краям занимает 8 шагов по цене 1; это минимальная возможная стоимость.'},
 {id:'observatory-grid',title:'Карта созвездий',kind:'grid',description:'Восстановите числа 1–4: без повторов в каждой строке, столбце и квадрате 2×2.',given:[3,4,1,0,2,0,0,0,0,3,0,0,0,0,0,1],solution:[3,4,1,2,2,1,4,3,1,3,2,4,4,2,3,1],hint:'В первой строке отсутствует 2, а в верхнем левом квадрате — 1.',explanation:'В первой строке последняя клетка — 2; вторая строка, второй столбец — 1. Далее исключайте повторения по строкам, столбцам и квадратам 2×2.'},
 {id:'observatory-lights',title:'Звёздный свет',kind:'lights',description:'Погасите все лампы на поле 4×4. Нажатие меняет выбранную лампу и соседние по сторонам.',size:4,initial:[],example:[1,4,6,9,11,14],hint:'Можно пробовать любые ходы и отменять их тем же нажатием. Сравните соседние углы и середины.',explanation:'Один из путей: нажать клетки первой строки №2, второй строки №1 и №3, третьей строки №2 и №4, четвёртой строки №3.'},
 {id:'observatory-code',title:'Код обсерватории',kind:'choice',description:'Трёхзначный код содержит разные цифры от 1 до 6. Первая вдвое больше третьей, вторая на 1 больше третьей, сумма цифр равна 9. Найдите код.',options:['432','423','634','321','531'],answer:0,hint:'Если третья цифра x, сумма равна 2x+(x+1)+x.',explanation:'4x+1=9, значит x=2. Первая цифра 4, вторая 3, третья 2.'}
 ]}
];
export function toggleLights(board:number[],size:number,index:number):number[]{
 if(!Number.isInteger(index)||index<0||index>=size*size)return [...board];
 return board.map((v,i)=>Math.abs(Math.floor(i/size)-Math.floor(index/size))+Math.abs(i%size-index%size)<=1?1-v:v);
}
for(const chapter of chapters)for(const task of chapter.tasks)if(task.kind==='lights')task.initial=task.example.reduce((board,i)=>toggleLights(board,task.size,i),Array(task.size**2).fill(0));
export const newCampaignProgress=():CampaignProgress=>({version:1,completed:[]});
export function parseCampaignProgress(value:unknown):CampaignProgress{
 if(!value||typeof value!=='object')return newCampaignProgress();
 const raw=value as Record<string,unknown>;
 if(raw.version!==1||!Array.isArray(raw.completed)||raw.completed.length>256)return newCampaignProgress();
 const saved=new Set(raw.completed.filter((id):id is string=>typeof id==='string'&&id.length<=40));
 const completed:string[]=[];
 for(const chapter of chapters){const ids=chapter.tasks.map(t=>t.id);completed.push(...ids.filter(id=>saved.has(id)));if(!ids.every(id=>saved.has(id)))break;}
 return {version:1,completed};
}
export function unlockedChapter(progress:CampaignProgress,index:number):boolean{
 return Number.isInteger(index)&&index>=0&&index<chapters.length&&chapters.slice(0,index).every(c=>c.tasks.every(t=>progress.completed.includes(t.id)));
}
export function completeChallenge(value:CampaignProgress,id:string):CampaignProgress{
 const progress=parseCampaignProgress(value),index=chapters.findIndex(c=>c.tasks.some(t=>t.id===id));
 return unlockedChapter(progress,index)?parseCampaignProgress({...progress,completed:[...new Set([...progress.completed,id])]}):progress;
}
export function validGrid(task:Grid,board:number[]):boolean{
 if(board.length!==16||board.some((n,i)=>!Number.isInteger(n)||n<1||n>4||(task.given[i]!==0&&task.given[i]!==n)))return false;
 for(let i=0;i<4;i++){const row=board.slice(i*4,i*4+4),col=board.filter((_,k)=>k%4===i),r=Math.floor(i/2)*2,c=i%2*2,box=[board[r*4+c],board[r*4+c+1],board[(r+1)*4+c],board[(r+1)*4+c+1]];if([row,col,box].some(group=>new Set(group).size!==4))return false;}
 return true;
}
export function pathCost(task:Path,path:number[]):number{
 if(!path.length||path[0]!==task.start||path.length>task.size**2||new Set(path).size!==path.length)return Infinity;
 let cost=0;
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(!Number.isInteger(b)||b<0||b>=task.size**2||task.walls.includes(b)||Math.abs(a%task.size-b%task.size)+Math.abs(Math.floor(a/task.size)-Math.floor(b/task.size))!==1)return Infinity;cost+=task.costs[b];}
 return cost;
}
export function solved(task:Challenge,answer:number|number[]|null):boolean{
 if(task.kind==='choice')return answer===task.answer;
 if(!Array.isArray(answer))return false;
 if(task.kind==='grid')return validGrid(task,answer);
 if(task.kind==='path')return answer.at(-1)===task.end&&pathCost(task,answer)<=task.limit;
 return answer.length===task.size**2&&answer.every(v=>v===0);
}
