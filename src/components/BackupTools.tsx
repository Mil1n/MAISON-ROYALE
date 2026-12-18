import { useRef } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, ShieldCheck } from 'lucide-react';
import { parseProfileBook, serializeBook, compactBook, type PlayerProfile, type ProfileBook } from '../profiles';
import { parseSave, recover, stringifySave } from '../storage';

function download(data:string, name:string) {
  const blob=new Blob([data],{type:'application/json'});
  const url=URL.createObjectURL(blob), anchor=document.createElement('a');
  anchor.href=url;
  anchor.download='maison-royale-'+name+'-'+new Date().toISOString().slice(0,10)+'.json';
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function exportSave(player:PlayerProfile) {
  download(stringifySave(player.save,2),player.name.replace(/[^\p{L}\p{N}-]+/gu,'-'));
}
type Props = {
  book:ProfileBook; disabled:boolean; storageError:boolean; damaged:string|null;
  replace:(book:ProfileBook)=>void; notify:(message:string)=>void;
};
export function BackupTools({book,disabled,storageError,damaged,replace,notify}:Props) {
  const input=useRef<HTMLInputElement>(null);
  const latest = useRef(book);
  latest.current = book;
  const profile=book.profiles.find(p=>p.id===book.activeId)!;
  async function restore(file?:File) {
    if (!file || disabled) return;
    try {
      if(file.size>20_000_000) throw new Error('Файл больше 20 МБ.');
      const raw = await file.text();
      if (!input.current || latest.current!==book) throw new Error('За время чтения данные изменились. Повторите импорт.');
      const all = JSON.parse(raw)?.format==='maison-royale-profiles';
      const restored = all ? parseProfileBook(raw) : {...book,profiles:book.profiles.map(p=>p===profile?
        {...p,save:recover(parseSave(raw))}:p)};
      const warning = damaged !== null
        ? 'Исходные данные всех профилей повреждены и будут перезаписаны. Сначала скачайте оригинал.\n\n'
        : '';
      const question = all ? 'Заменить ВСЕ профили резервной копией? Профилей в файле: '+restored.profiles.length :
        'Заменить сохранение профиля «'+profile.name+'» данными из файла?';
      if (!window.confirm(warning + question)) return;
      replace(restored);
    } catch (e) {notify(e instanceof Error?e.message:'Не удалось прочитать файл.');}
    finally {if(input.current)input.current.value='';}
  }
  return <>
    <div className="bottom-tools">
      <span><ShieldCheck size={15}/> Только виртуальные фишки.</span>
      <div>
        <button disabled={disabled} onClick={()=>exportSave(profile)}><ArrowDownToLine size={14}/> Экспорт</button>
        <button disabled={disabled} onClick={()=>download(serializeBook(book),'all')}><ArrowDownToLine size={14}/> Все профили</button>
        <button disabled={disabled} onClick={()=>input.current?.click()}><ArrowUpFromLine size={14}/> Импорт</button>
      </div>
    </div>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={e=>void restore(e.target.files?.[0])}/>
    {damaged !== null && <p className="storage-warning" role="alert">Сохранение не читается. Импортируйте копию или скачайте исходные данные.
      <button className="club-btn" onClick={()=>download(damaged,'original')}>Скачать оригинал</button></p>}
    {storageError && <p className="storage-warning" role="alert">Запись недоступна. Скачайте все профили и проверьте свободное место.</p>}
    <details className="storage-tools" open={storageError || undefined}>
      <summary>Управление хранилищем</summary>
      <p>Перед сокращением истории скачайте все профили. Останутся последние 100 записей каждого журнала. Уровни, награды, коллекции, баланс и открытые партии сохранятся.</p>
      <button className="club-btn" disabled={disabled || damaged!==null} onClick={()=>{
        if(window.confirm('Удалить старые записи во всех профилях, оставив последние 100 в каждом журнале?')) replace(compactBook(book));
      }}>Сократить историю</button>
    </details>
  </>;
}
