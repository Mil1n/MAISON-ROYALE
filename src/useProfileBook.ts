import {useCallback,useRef,useState} from 'react';
import {findProfile,loadProfiles,persistProfiles,type ProfileBook} from './profiles';
export type ChangeProfiles = (change: (book: ProfileBook) => ProfileBook, required?: boolean, replace?:boolean) => string | null;

export function useProfileBook() {
 const [state, setState] = useState(() => ({ ...loadProfiles(), session: 0, storageError: false }));
 const current = useRef(state);
 const profile = findProfile(state.book, state.book.activeId);

 const getSave = useCallback(() => {
  const { book } = current.current;
  return findProfile(book, book.activeId).save;
 }, []);

 function changeProfiles(change: (book: ProfileBook) => ProfileBook, required = true, replace = false): string | null {
  const live = current.current;
  if (live.session !== state.session || live.book.activeId !== profile.id) return 'Активный профиль уже сменился. Повторите действие.';
  if (live.damaged!==null && !replace) return 'Скачайте исходные данные внизу страницы и импортируйте резервную копию.';
  let book: ProfileBook;
  try {
   book = change(live.book);
  } catch (error) {
   return error instanceof Error ? error.message : 'Не удалось изменить профиль.';
  }

  const write = persistProfiles(book, live.raw);
  if (write.status === 'changed') {
   const latest = loadProfiles();
   const message = 'Сохранение обновилось в другой вкладке. Загружены последние данные.';
   current.current = { ...latest, session: live.session + 1, storageError: false, warning: latest.warning || message };
   setState(current.current);
   return message;
  }

  if (write.status === 'saved') {
   const session = !replace && book.activeId === live.book.activeId ? live.session : live.session + 1;
   current.current = { ...live, book, session, raw: write.raw, storageError: false, damaged:null, warning:replace?'Данные обновлены.':'' };
  } else {
   current.current = { ...live, book: required ? live.book : book, storageError: true };
  }
  setState(current.current);
  return write.status === 'unavailable' && required ? 'Не удалось сохранить изменения. Проверьте хранилище браузера.' : null;
 }

 return {state,profile,getSave,changeProfiles};
}
