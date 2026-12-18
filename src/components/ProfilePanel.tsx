import { useId, useRef, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowLeft, Check, Plus, Settings2, UserRoundPen } from 'lucide-react';
import { money, parseMoneyInput } from '../game';
import { PROFILE_AVATARS, PROFILE_NAME_LIMIT, type PlayerProfile, type ProfileAvatar, type ProfileDetails } from '../profiles';
import { reservedChips } from '../storage';
import { Emblem } from './Club';
import '../profiles.css';

export function ProfileIcon({ avatar }: { avatar: ProfileAvatar }) {
  return <span className="profile-icon" data-avatar={avatar} aria-hidden="true">{PROFILE_AVATARS[avatar].symbol}</span>;
}

type ListProps = {
  profiles: PlayerProfile[];
  activeId: string;
  selectedId: string;
  onSelect: (id: string) => void;
  switching?: boolean;
};

function ProfileList({ profiles, activeId, selectedId, onSelect, switching }: ListProps) {
  return (
    <ul className="profile-list" aria-label="Список профилей">
      {profiles.map(profile => (
        <li key={profile.id}>
          <button type="button" className="profile-row" aria-pressed={profile.id === selectedId}
            disabled={switching && profile.id === activeId} onClick={() => onSelect(profile.id)}>
            <Emblem profile={profile} />
            <span className="profile-row-copy">
              <strong>{profile.name}</strong>
              <small title={money(profile.save.balance)}>{money(profile.save.balance)} фишек</small>
            </span>
            {profile.id === activeId && <span className="profile-current" title="Активный профиль">
              <Check size={16} aria-hidden="true"/><span>Активный</span>
            </span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

type EditorProps = {
  existing?: ProfileDetails;
  submitLabel: string;
  onSubmit: (details: ProfileDetails) => string | null;
  onCancel: () => void;
};

function ProfileEditor({ existing, submitLabel, onSubmit, onCancel }: EditorProps) {
  const [name, setName] = useState(existing?.name ?? '');
  const [avatar, setAvatar] = useState<ProfileAvatar>(existing?.avatar ?? 'rook');
  const [error, setError] = useState('');
  const id = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(onSubmit({ name, avatar }) ?? '');
  }

  return (
    <form className="profile-editor" onSubmit={submit} noValidate>
      <label htmlFor={`${id}-name`}>Имя профиля</label>
      <input id={`${id}-name`} type="text" autoComplete="off" autoFocus maxLength={PROFILE_NAME_LIMIT}
        value={name} onChange={event => { setName(event.target.value); setError(''); }}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
      <fieldset className="profile-avatars">
        <legend>Аватар</legend>
        <div>
          {(Object.keys(PROFILE_AVATARS) as ProfileAvatar[]).map(option => (
            <label key={option} title={PROFILE_AVATARS[option].label}>
              <input type="radio" name={`${id}-avatar`} checked={avatar === option}
                aria-label={PROFILE_AVATARS[option].label} onChange={() => setAvatar(option)} />
              <ProfileIcon avatar={option} />
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="profile-error" id={`${id}-error`} role="alert">{error}</p>}
      <div className="profile-form-buttons">
        <button type="button" className="profile-button" onClick={onCancel}>Отмена</button>
        <button type="submit" className="profile-button profile-button--primary">{submitLabel}</button>
      </div>
    </form>
  );
}

type PickerProps = {
  profiles: PlayerProfile[];
  activeId: string;
  onSelect: (id: string) => string | null;
  onCreate: (details: ProfileDetails) => string | null;
  onAdmin: () => void;
};

export function ProfilePicker({ profiles, activeId, onSelect, onCreate, onAdmin }: PickerProps) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  if (creating) {
    return <ProfileEditor submitLabel="Создать и войти" onSubmit={onCreate} onCancel={() => setCreating(false)} />;
  }

  return (
    <div className="profile-picker">
      <p className="profile-local-note">Профили хранятся в этом браузере. У каждого свой баланс и прогресс.</p>
      <ProfileList profiles={profiles} activeId={activeId} selectedId={activeId} switching
        onSelect={id => setError(onSelect(id) ?? '')} />
      {error && <p className="profile-error" role="alert">{error}</p>}
      <div className="profile-picker-actions">
        <button type="button" className="profile-button" onClick={onAdmin}><Settings2 size={16} aria-hidden="true"/> Админ-панель</button>
        <button type="button" className="profile-button profile-button--primary" onClick={() => { setError(''); setCreating(true); }}>
          <Plus size={16} aria-hidden="true"/> Создать профиль
        </button>
      </div>
    </div>
  );
}

type AccountProps = {
  profile: PlayerProfile;
  canDelete: boolean;
  onAdjust: (delta: bigint) => string | null;
  onEdit: () => void;
  onDelete: () => string | null;
  onExport: () => void;
};

function ProfileAccount({ profile, canDelete, onAdjust, onEdit, onDelete, onExport }: AccountProps) {
  const [operation, setOperation] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const submitted = useRef(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const id = useId();
  const reserved = reservedChips(profile.save);

  function submitBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    const chips = parseMoneyInput(amount);
    if (chips === null || chips <= 0n) {
      setNotice({ text: 'Введите положительную целую сумму.', error: true });
      return;
    }
    const credit = operation === 'credit';
    const error = onAdjust(credit ? chips : -chips);
    if (error !== null) {
      setNotice({ text: error, error: true });
      return;
    }
    submitted.current = true;
    setAmount('');
    setNotice({ text: `${credit ? 'Добавлено' : 'Списано'} ${money(chips)} фишек.`, error: false });
  }

  function confirmDelete() {
    const error = onDelete();
    if (error !== null) setNotice({ text: error, error: true });
  }

  return (
    <div className="profile-account">
      <div className="profile-account-heading">
        <Emblem profile={profile} />
        <h3>{profile.name}</h3>
      </div>
      <dl className="profile-wallet">
        <div><dt>Свободный баланс</dt><dd>{money(profile.save.balance)} <small>фишек</small></dd></div>
        {reserved > 0n && <div><dt>В ставках</dt><dd>{money(reserved)} <small>фишек</small></dd></div>}
      </dl>
      <form className="profile-adjust" onSubmit={submitBalance} noValidate>
        <label>Операция
          <select value={operation} onChange={event => { setOperation(event.target.value === 'debit' ? 'debit' : 'credit'); setNotice(null); }}>
            <option value="credit">Добавить фишки</option>
            <option value="debit">Списать фишки</option>
          </select>
        </label>
        <label htmlFor={`${id}-balance`}>Сумма
          <input id={`${id}-balance`} type="text" inputMode="numeric" autoComplete="off" value={amount}
            onChange={event => { submitted.current = false; setAmount(event.target.value); setNotice(null); }}
            aria-invalid={Boolean(notice?.error && !confirming)}
            aria-describedby={notice && !confirming ? `${id}-notice` : undefined} />
        </label>
        <button type="submit" className="profile-button profile-button--primary">{operation === 'credit' ? 'Начислить' : 'Списать'}</button>
      </form>
      {notice && <p className={notice.error ? 'profile-error' : 'profile-feedback'} id={`${id}-notice`}
        role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      <div className="profile-account-actions">
        <button className="profile-button" type="button" onClick={onEdit}><UserRoundPen size={15} aria-hidden="true"/> Изменить профиль</button>
        <button className="profile-button" type="button" onClick={onExport}><ArrowDownToLine size={15} aria-hidden="true"/> Экспорт JSON</button>
        {canDelete && !confirming && <button className="profile-button profile-button--danger" type="button"
          onClick={() => { setNotice(null); setConfirming(true); }}>Удалить профиль</button>}
      </div>
      {confirming && <div className="profile-delete">
        <p>Удалить «{profile.name}» вместе с балансом, ставками и историей?</p>
        <div className="profile-form-buttons">
          <button type="button" className="profile-button" onClick={() => { setConfirming(false); setNotice(null); }}>Отмена</button>
          <button type="button" className="profile-button profile-button--danger" onClick={confirmDelete}>Да, удалить</button>
        </div>
      </div>}
    </div>
  );
}

type AdminProps = {
  profiles: PlayerProfile[];
  activeId: string;
  onBack: () => void;
  onCreate: (details: ProfileDetails) => { id: string | null; error: string | null };
  onEdit: (id: string, details: ProfileDetails) => string | null;
  onAdjust: (id: string, delta: bigint) => string | null;
  onDelete: (id: string) => string | null;
  onExport: (profile: PlayerProfile) => void;
};

export function ProfileAdmin({ profiles, activeId, onBack, onCreate, onEdit, onAdjust, onDelete, onExport }: AdminProps) {
  const [selectedId, setSelectedId] = useState(activeId);
  const [editor, setEditor] = useState<'create' | 'edit' | null>(null);
  const selected = profiles.find(profile => profile.id === selectedId) ?? profiles[0];

  function create(details: ProfileDetails) {
    const result = onCreate(details);
    if (result.id !== null) {
      setSelectedId(result.id);
      setEditor(null);
    }
    return result.error;
  }

  function edit(details: ProfileDetails) {
    const error = onEdit(selected.id, details);
    if (error === null) setEditor(null);
    return error;
  }

  function remove() {
    const error = onDelete(selected.id);
    if (error === null) setSelectedId(activeId);
    return error;
  }

  return (
    <div className="profile-admin">
      <div className="profile-admin-toolbar">
        <button type="button" className="profile-button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true"/> К профилям</button>
        <button type="button" className="profile-button profile-button--primary" onClick={() => setEditor('create')}>
          <Plus size={16} aria-hidden="true"/> Новый профиль
        </button>
      </div>
      <div className="profile-admin-layout">
        <ProfileList profiles={profiles} activeId={activeId} selectedId={selected.id}
          onSelect={id => { setSelectedId(id); setEditor(null); }} />
        <section className="profile-admin-detail" aria-label="Управление выбранным профилем">
          {editor === 'create' ? <ProfileEditor key="create" submitLabel="Создать профиль" onSubmit={create} onCancel={() => setEditor(null)} /> :
            editor === 'edit' ? <ProfileEditor key={selected.id} existing={selected} submitLabel="Сохранить профиль" onSubmit={edit} onCancel={() => setEditor(null)} /> :
            <ProfileAccount key={selected.id} profile={selected} canDelete={profiles.length > 1}
              onAdjust={delta => onAdjust(selected.id, delta)} onEdit={() => setEditor('edit')}
              onDelete={remove} onExport={() => onExport(selected)} />}
        </section>
      </div>
    </div>
  );
}
