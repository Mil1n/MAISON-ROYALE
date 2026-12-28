import { appearances, defaultAppearance, type Appearance } from './lounge';

export const royalPresets = [
  { id: 'emerald', title: 'Изумрудный салон', detail: 'Зелёные панели, тёплый свет и светлые плитки', appearance: { hall:'emerald', light:'normal', felt:'emerald', cards:'ivory' } },
  { id: 'midnight', title: 'Полночная библиотека', detail: 'Тёмно-синие стены, приглушённый свет и графит', appearance: { hall:'midnight', light:'soft', felt:'navy', cards:'slate' } },
  { id: 'burgundy', title: 'Бордовый кабинет', detail: 'Глубокие винные оттенки и золотистые акценты', appearance: { hall:'burgundy', light:'soft', felt:'burgundy', cards:'gold' } },
] as const satisfies readonly {id:string;title:string;detail:string;appearance:Appearance}[];
export type RoyalPresetId=typeof royalPresets[number]['id'];

export const interiorGroups: Record<keyof Appearance,string>={
 hall:'Обстановка зала',light:'Освещение',felt:'Сукно стола',cards:'Оформление карт',
};
export const interiorLabels: Record<keyof Appearance,Record<string,string>>={
 hall:{classic:'Классический',emerald:'Изумруд',midnight:'Полночь',amber:'Янтарь',burgundy:'Бордовый зал'},
 light:{normal:'Обычный',soft:'Мягкий свет',bright:'Яркий свет'},
 felt:{original:'Из коллекции',emerald:'Изумруд',burgundy:'Бордо',navy:'Сапфир'},
 cards:{original:'Из коллекции',ivory:'Слоновая кость',gold:'Золото',slate:'Графит'},
};
export const interiorPalette: Record<keyof Appearance,Record<string,string>>={
 hall:{classic:'#173a31',emerald:'#245641',midnight:'#203b63',amber:'#6b4625',burgundy:'#572735'},
 light:{normal:'#efc983',soft:'#b59985',bright:'#fff0c8'},
 felt:{original:'#20563f',emerald:'#246d52',burgundy:'#7c3446',navy:'#284b78'},
 cards:{original:'#f9edcf',ivory:'#f7ecd5',gold:'#dbb975',slate:'#c0d0da'},
};
export function presetAppearance(id:RoyalPresetId):Appearance{
 const p=royalPresets.find(x=>x.id===id);
 if(!p)throw Error('Неизвестный интерьер');
 return {...p.appearance};
}
export function activePreset(value:Appearance):RoyalPresetId|null{
 const keys=Object.keys(appearances) as (keyof Appearance)[];
 return royalPresets.find(p=>keys.every(k=>p.appearance[k]===value[k]))?.id??null;
}
export function updateInteriorOption<K extends keyof Appearance>(value:Appearance,key:K,option:Appearance[K]):Appearance{
 if(!(appearances[key] as readonly string[]).includes(option))throw Error('Недопустимая настройка интерьера');
 return {...value,[key]:option};
}
export function originalInterior():Appearance{return {...defaultAppearance}}
