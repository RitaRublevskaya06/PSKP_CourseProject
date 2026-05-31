import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, uploadFile } from '../api';
import { useAuth } from '../auth/AuthContext';
import ConfirmModal from '../components/common/ConfirmModal';
import { StreamPreview } from '../components/StreamPreview';
import { bookingPaidRu, messageClass, statusClass, statusRu, applyPhoneMask, isPhoneCompleteBY, validateFullNameClient, formatRuDateNumeric, partitionBookingsByStatus, roomPurposeParagraph, roomPurposeShortSuffix, sizeCategoryLabelRu, formatKgRu, parseKgInput } from './pageHelpers';

const ROOM_PURPOSE_BY_NUMBER = {
  '101': 'Назначение: вольер на улице для собак',
  '102': 'Назначение: клетка для грызунов',
  '103': 'Назначение: комната для кошек',
  '201': 'Назначение: комната для собак',
  '202': 'Назначение: комната для кошек',
  '301': 'Назначение: комната для кошек'
};
const byn = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'BYN' });
const formatMoney = (value) => byn.format(Number(value || 0));
const toDateInputValue = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Что входит в тариф проживания: справочно, без чекбоксов (цены 0 BYN = без доплаты). Размещение — в расчёте ниже. */
const STAY_INCLUDED_LINES = [
  { title: 'Проживание в выбранном номере на указанные даты', priceLabel: 'по тарифу за ночь (см. ниже)' },
  { title: 'Вода, миски и кормушка по норме заезда', amount: 0 },
  { title: 'Подстилка / лежак и базовое оснащение вольера', amount: 0 },
  { title: 'Ежедневная уборка жилой зоны', amount: 0 },
  { title: 'Контроль на ресепшене в рамках базового ухода', amount: 0 }
];
const validateImageFile = (file) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) ? 'Поддерживаются только JPG, PNG, WEBP и GIF' : (file.size > 5 * 1024 * 1024 ? 'Размер файла не должен превышать 5 МБ' : '');
/** Человекочитаемая дата для подсказок (например «9 мая 2026 г.») */
function formatRuDateLong(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
/** Возраст по дате рождения относительно сегодня */
function formatPetAgeLabel(birthIso) {
  if (!birthIso) return 'не указан';
  const birth = new Date(`${String(birthIso).slice(0, 10)}T12:00:00`);
  const now = new Date();
  if (Number.isNaN(birth.getTime())) return 'не указан';
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) return 'не указан';
  const years = Math.floor(months / 12);
  const mo = months % 12;
  if (years === 0) {
    if (mo === 0) return 'меньше месяца';
    return mo === 1 ? '1 месяц' : mo < 5 ? `${mo} месяца` : `${mo} месяцев`;
  }
  const yLabel = years === 1 ? '1 год' : years < 5 ? `${years} года` : `${years} лет`;
  if (mo === 0) return yLabel;
  const mLabel = mo === 1 ? '1 мес.' : `${mo} мес.`;
  return `${yLabel} ${mLabel}`;
}

/** Номер для выбранного вида: AllowedPetTypeId из БД; пусто = без ограничения (старые данные). */
function roomAllowedForPet(room, petTypeId) {
  if (petTypeId == null || petTypeId === '' || Number.isNaN(Number(petTypeId))) return true;
  if (room.AllowedPetTypeId == null || room.AllowedPetTypeId === '') return true;
  return Number(room.AllowedPetTypeId) === Number(petTypeId);
}

function resolveBreedPayload(breedInputStr, petTypeId, breeds) {
  const s = String(breedInputStr || '').trim();
  if (!s) return { breedId: null, breedCustom: null };
  const hit = breeds.find((b) => String(b.PetTypeId) === String(petTypeId) && b.BreedName.toLowerCase() === s.toLowerCase());
  if (hit) return { breedId: hit.BreedId, breedCustom: null };
  return { breedId: null, breedCustom: s };
}

/** Типичный вес, продолжительность жизни, категория размера — из справочника, ориентира по виду или ИИ (если заданы ключи на сервере). */
function BreedTypicalStatsCard({ stats }) {
  if (!stats || !stats.suggestedSizeCategory) return null;
  return (
    <div className="card" style={{ marginTop: 4 }}>
      <p className="form-subtitle" style={{ marginTop: 0 }}>Справка по породе</p>
      {stats.typicalWeightKg != null && Number.isFinite(Number(stats.typicalWeightKg)) ? (
        <p>Ориентировочный вес взрослой особи: ~{formatKgRu(stats.typicalWeightKg)} кг</p>
      ) : null}
      {stats.typicalLifespanYears != null && Number.isFinite(Number(stats.typicalLifespanYears)) ? (
        <p>Ориентировочная продолжительность жизни: ~{Number(stats.typicalLifespanYears)} лет</p>
      ) : null}
      {stats.sizeCategoryLabelRu ? (
        <p>Категория размера для номера: {stats.sizeCategoryLabelRu}</p>
      ) : null}
    </div>
  );
}
const parseAgeYears = (raw) => {
  const normalized = String(raw || '').replace(',', '.').trim();
  if (!normalized) return 0;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : 0;
};
const normalizeCheckoutDate = (checkInDate, checkOutDate) => {
  if (!checkInDate || !checkOutDate) return checkOutDate;
  if (checkInDate !== checkOutDate) return checkOutDate;
  const d = new Date(`${checkInDate}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return toDateInputValue(d);
};

/** Число ночей по датам (как на сервере: checkout не включён в ночь). */
function bookingNightsCount(checkInDate, checkOutDate) {
  if (!checkInDate || !checkOutDate) return 0;
  const out = normalizeCheckoutDate(checkInDate, checkOutDate);
  const d0 = new Date(`${checkInDate}T00:00:00`);
  const d1 = new Date(`${out}T00:00:00`);
  return Math.max(1, Math.ceil((d1 - d0) / 86400000));
}

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    try { await login(form.get('email'), form.get('password')); nav('/'); } catch (err) { setMsg(err.message); }
  }
  return (
    <section>
      <h3>Аутентификация</h3>
      <form className="form" onSubmit={submit}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Пароль" required />
        <button type="submit">Войти</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
    </section>
  );
}

export function RegisterPage() {
  const [msg, setMsg] = useState('');
  const [phone, setPhone] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    const fullName = String(form.get('fullName') || '');
    const fn = validateFullNameClient(fullName);
    if (!fn.ok) return setMsg(`Ошибка: ${fn.msg}`);
    const phoneNorm = applyPhoneMask(phone);
    if (!isPhoneCompleteBY(phoneNorm)) return setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__');
    try {
      await api('/api/auth/register', { method: 'POST', body: { email: String(form.get('email') || '').trim(), password: String(form.get('password') || ''), fullName: fullName.trim(), phone: phoneNorm } });
      setMsg('Регистрация успешна'); e.target.reset(); setPhone('');
    } catch (err) { setMsg(err.message); }
  }
  return <section><h3>Регистрация</h3><form className="form" onSubmit={submit}><input name="email" type="email" placeholder="Email" required /><input name="password" type="password" placeholder="Пароль" required /><input name="fullName" placeholder="ФИО" required /><input value={phone} onChange={(ev) => setPhone(applyPhoneMask(ev.target.value))} placeholder="+375 (__) ___-__-__" required autoComplete="tel" /><button type="submit">Сохранить</button></form>{msg && <p className={messageClass(msg)}>{msg}</p>}</section>;
}

export function ClientProfilePage() {
  const { token, user, refreshUser } = useAuth();
  const [msg, setMsg] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [pickedFileName, setPickedFileName] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  useEffect(() => { setFullName(user?.fullName || ''); setEmail(user?.email || ''); }, [user?.fullName, user?.email]);
  useEffect(() => { if (!user?.id || !token) return; api('/api/auth/me', { token }).then((me) => setPhone(me?.Phone ? applyPhoneMask(me.Phone) : '')).catch(() => setPhone('')); api(`/api/files/user/${user.id}`, { token }).then((files) => setAvatarUrl(files[0]?.FilePath || '')).catch(() => setAvatarUrl('')); }, [user?.id, token]);
  useEffect(() => { if (!avatarFile) { setAvatarPreview(''); return undefined; } const p = URL.createObjectURL(avatarFile); setAvatarPreview(p); return () => URL.revokeObjectURL(p); }, [avatarFile]);
  async function onAvatarFileChange(e) { const file = e.target.files?.[0]; if (!file) return; const error = validateImageFile(file); if (error) { setAvatarFile(null); setPickedFileName(''); return setMsg(`Ошибка: ${error}`); } setAvatarFile(file); setPickedFileName(file.name); setMsg(`Файл выбран: ${file.name}`); }
  async function submit(e) {
    e.preventDefault();
    try {
      const fn = validateFullNameClient(fullName); if (!fn.ok) return setMsg(`Ошибка: ${fn.msg}`);
      const phoneNorm = applyPhoneMask(phone); if (phoneNorm && !isPhoneCompleteBY(phoneNorm)) return setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__ или очистите поле');
      if (showPasswordChange && !password.trim()) return setMsg('Ошибка: введите новый пароль');
      if (showPasswordChange && password !== passwordConfirm) return setMsg('Ошибка: пароль и подтверждение не совпадают');
      const body = { fullName: fullName.trim(), phone: phoneNorm.trim() || null, email: email.trim() };
      if (showPasswordChange && password.trim()) body.password = password.trim();
      await api('/api/client/profile', { method: 'PUT', token, body });
      let nextAvatar = String(avatarUrl || '').trim();
      if (avatarFile) nextAvatar = (await uploadFile('/api/files/upload', avatarFile, { token, folder: 'users' })).filePath;
      if (nextAvatar) { await api('/api/files/link', { method: 'POST', token, body: { entityType: 'User', entityId: user.id, fileName: 'avatar', filePath: nextAvatar, mimeType: nextAvatar.startsWith('/api/uploads/') ? 'image/upload' : 'image/url', isMain: true } }); setAvatarUrl(nextAvatar); }
      await refreshUser(); setAvatarFile(null); setPickedFileName(''); setPassword(''); setPasswordConfirm(''); setShowPasswordChange(false); setMsg('Профиль обновлен');
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  return <section className="grid"><div className="card profile-card"><h3>Профиль клиента</h3><div className="avatar-wrap">{avatarPreview ? <img src={avatarPreview} alt="avatar-preview" className="avatar" /> : avatarUrl ? <img src={avatarUrl} alt="avatar" className="avatar" /> : <div className="avatar-placeholder">Фото</div>}</div><p><strong>Email:</strong> {user?.email}</p></div><div className="card"><h3>Изменить данные профиля</h3><form className="form" onSubmit={submit}><input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="ФИО" /><input value={phone} onChange={(e) => setPhone(applyPhoneMask(e.target.value))} placeholder="+375 (__) ___-__-__" /><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" /><input value={avatarUrl} onChange={(e) => { setAvatarUrl(e.target.value); setAvatarFile(null); setPickedFileName(''); }} placeholder="Ссылка на фото" /><input type="file" accept="image/*" onChange={onAvatarFileChange} />{pickedFileName && <p>Выбрано с устройства: {pickedFileName}</p>}{!showPasswordChange ? <button type="button" onClick={() => { setShowPasswordChange(true); setPassword(''); setPasswordConfirm(''); setMsg(''); }}>Сменить пароль</button> : <><input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Новый пароль" type="password" /><input value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} placeholder="Подтверждение нового пароля" type="password" /><button type="button" onClick={() => { setShowPasswordChange(false); setPassword(''); setPasswordConfirm(''); setMsg(''); }}>Отменить смену пароля</button></>}<button type="submit">Сохранить</button></form>{msg && <p className={messageClass(msg)}>{msg}</p>}</div></section>;
}

function PetPhotoForm({ petId, token, onSaved }) {
  const [value, setValue] = useState(''); const [msg, setMsg] = useState(''); const [pickedFileName, setPickedFileName] = useState(''); const [photoFile, setPhotoFile] = useState(null); const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => { if (!photoFile) { setPreviewUrl(''); return undefined; } const p = URL.createObjectURL(photoFile); setPreviewUrl(p); return () => URL.revokeObjectURL(p); }, [photoFile]);
  async function onFilePick(e) { const file = e.target.files?.[0]; if (!file) return; const error = validateImageFile(file); if (error) { setPhotoFile(null); setPickedFileName(''); return setMsg(`Ошибка: ${error}`); } setPhotoFile(file); setPickedFileName(file.name); setMsg(`Файл выбран: ${file.name}`); }
  async function save() {
    if (!value.trim() && !photoFile) return;
    try {
      let filePath = value.trim(); if (photoFile) filePath = (await uploadFile('/api/files/upload', photoFile, { token, folder: 'pets' })).filePath;
      await api('/api/files/link', { method: 'POST', token, body: { entityType: 'Pet', entityId: petId, fileName: `pet-${petId}`, filePath, mimeType: filePath.startsWith('/api/uploads/') ? 'image/upload' : 'image/url', isMain: true } });
      setValue(''); setPhotoFile(null); setPickedFileName(''); setMsg('Фото сохранено'); onSaved();
    } catch (error) { setMsg(error.message); }
  }
  return <div className="form"><input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ссылка на фото" /><input type="file" accept="image/*" onChange={onFilePick} />{pickedFileName && <span>Выбрано: {pickedFileName}</span>}{previewUrl && <img src={previewUrl} alt="Предпросмотр фото питомца" className="upload-preview" />}<button type="button" onClick={save}>Сохранить фото</button>{msg && <span className={messageClass(msg)}>{msg}</span>}</div>;
}

export function ClientPetsPage() {
  const { token } = useAuth();
  const [petTypes, setPetTypes] = useState([]);
  const [breeds, setBreeds] = useState([]);
  const [addPetTypeId, setAddPetTypeId] = useState('');
  const [addBreedInput, setAddBreedInput] = useState('');
  const [addHintItems, setAddHintItems] = useState([]);
  const [addHintChecked, setAddHintChecked] = useState({});
  const [addBreedStats, setAddBreedStats] = useState(null);
  const [editHintItems, setEditHintItems] = useState([]);
  const [editHintChecked, setEditHintChecked] = useState({});
  const [editBreedStats, setEditBreedStats] = useState(null);
  const [addPetPhotoUrl, setAddPetPhotoUrl] = useState('');
  const [addPetPhotoFile, setAddPetPhotoFile] = useState(null);
  const [addPetPhotoPickedName, setAddPetPhotoPickedName] = useState('');
  const [pets, setPets] = useState([]);
  const [msg, setMsg] = useState('');
  const [editingPetId, setEditingPetId] = useState(null);
  const [editValues, setEditValues] = useState({
    petName: '',
    breedInput: '',
    petTypeId: '',
    birthDate: '',
    weight: '',
    weightMeasuredAt: '',
    specialNeeds: ''
  });
  const load = () => api('/api/client/pets', { token }).then(setPets).catch((e) => setMsg(e.message));
  useEffect(() => {
    load();
    api('/api/meta/pet-types').then(setPetTypes).catch(() => setPetTypes([]));
    api('/api/meta/breeds').then(setBreeds).catch(() => setBreeds([]));
  }, []);
  const breedsForType = (typeId) => breeds.filter((b) => String(b.PetTypeId) === String(typeId));

  useEffect(() => {
    if (!token || !addPetTypeId || !String(addBreedInput || '').trim()) {
      setAddHintItems([]);
      return undefined;
    }
    const h = setTimeout(() => {
      const q = new URLSearchParams({ petTypeId: String(addPetTypeId), breedLabel: addBreedInput.trim() });
      api(`/api/meta/special-needs-hints?${q}`, { token })
        .then((d) => setAddHintItems(Array.isArray(d.hints) ? d.hints : []))
        .catch(() => setAddHintItems([]));
    }, 450);
    return () => clearTimeout(h);
  }, [addPetTypeId, addBreedInput, token]);

  useEffect(() => {
    if (!token || !addPetTypeId || !String(addBreedInput || '').trim()) {
      setAddBreedStats(null);
      return undefined;
    }
    const h = setTimeout(() => {
      const q = new URLSearchParams({ petTypeId: String(addPetTypeId), breedLabel: addBreedInput.trim() });
      api(`/api/meta/breed-typical-stats?${q}`, { token })
        .then((d) => setAddBreedStats(d && d.source !== 'empty' ? d : null))
        .catch(() => setAddBreedStats(null));
    }, 450);
    return () => clearTimeout(h);
  }, [token, addPetTypeId, addBreedInput]);

  useEffect(() => {
    if (!editingPetId || !token) {
      setEditHintItems([]);
      setEditHintChecked({});
      return undefined;
    }
    api(`/api/client/pets/${editingPetId}/special-needs-hints`, { token })
      .then((d) => setEditHintItems(Array.isArray(d.hints) ? d.hints : []))
      .catch(() => setEditHintItems([]));
    return undefined;
  }, [editingPetId, token]);

  useEffect(() => {
    if (!token || !editingPetId || !editValues.petTypeId || !String(editValues.breedInput || '').trim()) {
      setEditBreedStats(null);
      return undefined;
    }
    const h = setTimeout(() => {
      const q = new URLSearchParams({ petTypeId: String(editValues.petTypeId), breedLabel: editValues.breedInput.trim() });
      api(`/api/meta/breed-typical-stats?${q}`, { token })
        .then((d) => setEditBreedStats(d && d.source !== 'empty' ? d : null))
        .catch(() => setEditBreedStats(null));
    }, 450);
    return () => clearTimeout(h);
  }, [token, editingPetId, editValues.petTypeId, editValues.breedInput]);

  function onAddPetPhotoFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setAddPetPhotoFile(null);
      setAddPetPhotoPickedName('');
      setMsg(`Ошибка: ${err}`);
      e.target.value = '';
      return;
    }
    setAddPetPhotoFile(file);
    setAddPetPhotoPickedName(file.name);
    setAddPetPhotoUrl('');
    e.target.value = '';
  }

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const petTypeId = Number(f.get('petTypeId') || 0);
      const br = resolveBreedPayload(addBreedInput, petTypeId, breeds);
      const birthDate = f.get('birthDate') || null;
      const weightRaw = f.get('weight');
      const wmRaw = f.get('weightMeasuredAt');
      if (weightRaw && wmRaw) {
        const today = new Date().toISOString().slice(0, 10);
        if (String(wmRaw).trim().slice(0, 10) > today) {
          return setMsg('Ошибка: дата замера веса не может быть позже сегодняшней даты');
        }
      }
      const manualSn = String(f.get('specialNeeds') || '').trim();
      const hintsSn = addHintItems.filter((x) => addHintChecked[x]).join('; ');
      const specialNeeds = [manualSn, hintsSn].filter(Boolean).join('. ') || null;
      const data = await api('/api/client/pets', {
        method: 'POST',
        token,
        body: {
          petName: f.get('petName'),
          petTypeId,
          breedId: br.breedId,
          breedCustom: br.breedCustom,
          weight: parseKgInput(weightRaw),
          weightMeasuredAt: weightRaw && wmRaw ? wmRaw : null,
          birthDate,
          specialNeeds
        }
      });
      const petId = data?.petId;
      let photoPath = String(addPetPhotoUrl || '').trim();
      if (addPetPhotoFile) {
        photoPath = (await uploadFile('/api/files/upload', addPetPhotoFile, { token, folder: 'pets' })).filePath;
      }
      if (petId && photoPath) {
        await api('/api/files/link', {
          method: 'POST',
          token,
          body: {
            entityType: 'Pet',
            entityId: petId,
            fileName: `pet-${petId}`,
            filePath: photoPath,
            mimeType: photoPath.startsWith('/api/uploads/') ? 'image/upload' : 'image/url',
            isMain: true
          }
        });
      }
      e.target.reset();
      setAddPetTypeId('');
      setAddBreedInput('');
      setAddHintChecked({});
      setAddHintItems([]);
      setAddBreedStats(null);
      setAddPetPhotoUrl('');
      setAddPetPhotoFile(null);
      setAddPetPhotoPickedName('');
      setMsg('');
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }

  function startEdit(pet) {
    setEditingPetId(pet.PetId);
    setEditHintChecked({});
    setEditValues({
      petName: pet.PetName || '',
      breedInput: pet.Breed || '',
      petTypeId: String(pet.PetTypeId || ''),
      birthDate: pet.BirthDate ? String(pet.BirthDate).slice(0, 10) : '',
      weight: pet.Weight ?? '',
      weightMeasuredAt: pet.WeightMeasuredAt ? String(pet.WeightMeasuredAt).slice(0, 10) : '',
      specialNeeds: pet.SpecialNeeds || ''
    });
  }

  async function saveEdit(petId) {
    try {
      const br = resolveBreedPayload(editValues.breedInput, editValues.petTypeId, breeds);
      if (editValues.weight && editValues.weightMeasuredAt) {
        const today = new Date().toISOString().slice(0, 10);
        if (String(editValues.weightMeasuredAt).trim().slice(0, 10) > today) {
          return setMsg('Ошибка: дата замера веса не может быть позже сегодняшней даты');
        }
      }
      const hintsPart = editHintItems.filter((h) => editHintChecked[h]).join('; ');
      const manualSn = String(editValues.specialNeeds || '').trim();
      const specialNeedsMerged = [manualSn, hintsPart].filter(Boolean).join('. ') || null;
      await api(`/api/client/pets/${petId}`, {
        method: 'PUT',
        token,
        body: {
          petName: editValues.petName,
          petTypeId: Number(editValues.petTypeId),
          breedId: br.breedId,
          breedCustom: br.breedCustom,
          birthDate: editValues.birthDate || null,
          weight: parseKgInput(editValues.weight),
          weightMeasuredAt: editValues.weight ? (editValues.weightMeasuredAt || null) : null,
          specialNeeds: specialNeedsMerged
        }
      });
      setEditingPetId(null);
      setMsg('Данные питомца обновлены');
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function removePet(petId) {
    try {
      await api(`/api/client/pets/${petId}`, { method: 'DELETE', token });
      setMsg('Питомец удален');
      if (editingPetId === petId) setEditingPetId(null);
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }

  const breedDatalistAdd = `breed-options-add-${addPetTypeId || 'none'}`;
  const breedDatalistEdit = `breed-options-edit-${editValues.petTypeId || 'none'}`;

  return (
    <>
      <div className="row"><Link to="/?cabinet=1">Вернуться в кабинет</Link></div>
      <section className="card">
        <h3>Добавить питомца</h3>
        <form className="form form-tight" onSubmit={submit}>
          <input name="petName" placeholder="Имя питомца" required />
          <select name="petTypeId" required value={addPetTypeId} onChange={(e) => { setAddPetTypeId(e.target.value); setAddBreedInput(''); }} aria-label="Тип питомца">
            <option value="">Выберите тип питомца</option>
            {petTypes.map((pt) => <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>)}
          </select>
          <input id="pet-breed-add" list={breedDatalistAdd} value={addBreedInput} onChange={(e) => setAddBreedInput(e.target.value)} placeholder="Порода: любой текст или подсказка из списка" autoComplete="off" disabled={!addPetTypeId} />
          <datalist id={breedDatalistAdd}>
            {breedsForType(addPetTypeId).map((b) => <option value={b.BreedName} key={b.BreedId} />)}
          </datalist>
          <BreedTypicalStatsCard stats={addBreedStats} />
          <label htmlFor="pet-birth">Дата рождения</label>
          <input id="pet-birth" name="birthDate" type="date" max={toDateInputValue()} />
          <input name="weight" type="number" min="0.001" step="0.001" placeholder="Вес (кг)" />
          <label htmlFor="pet-wm">Дата замера веса</label>
          <input id="pet-wm" name="weightMeasuredAt" type="date" max={new Date().toISOString().slice(0, 10)} />
          <label htmlFor="pet-sn">Особенности питомца (аллергии, лекарства, режим)</label>
          <textarea id="pet-sn" name="specialNeeds" rows={3} placeholder="Свой текст или отметьте подсказки ниже" />
          {addHintItems.length > 0 ? (
            <div className="hint-checkboxes" style={{ marginTop: 4 }}>
              {addHintItems.map((h) => (
                <label key={h} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <input type="checkbox" checked={Boolean(addHintChecked[h])} onChange={() => setAddHintChecked((prev) => ({ ...prev, [h]: !prev[h] }))} />
                  <span>{h}</span>
                </label>
              ))}
            </div>
          ) : null}
          <p className="form-subtitle" style={{ marginTop: 8, marginBottom: 4 }}>Фото питомца (необязательно)</p>
          <div className="form-photo-block">
            <input
              id="add-pet-photo-url"
              value={addPetPhotoUrl}
              onChange={(e) => {
                setAddPetPhotoUrl(e.target.value);
                setAddPetPhotoFile(null);
                setAddPetPhotoPickedName('');
              }}
              placeholder="Ссылка на фото"
            />
            <input id="add-pet-photo-file" type="file" accept="image/*" onChange={onAddPetPhotoFile} />
          </div>
          {addPetPhotoPickedName ? <p className="muted-hint" style={{ marginTop: 0 }}>Выбран файл: {addPetPhotoPickedName}</p> : null}
          <button type="submit">Сохранить</button>
        </form>
        {msg && <p className={messageClass(msg)}>{msg}</p>}
      </section>
      <section>
        <h3>Мои питомцы</h3>
        {pets.length === 0 ? <p>Нет данных</p> : pets.map((p) => (
          <div className="card pet-card" key={p.PetId}>
            {p.PhotoUrl ? <img src={p.PhotoUrl} alt={p.PetName} className="pet-thumb-img" /> : <div className="pet-thumb">Фото</div>}
            <div>
              <strong>{p.PetName}</strong>
              <p>ID питомца: {p.PetId}</p>
              <p>{p.TypeName} | {p.Breed || 'Порода не указана'}</p>
              <p>Дата рождения: {p.BirthDate ? formatRuDateNumeric(p.BirthDate) : 'не указана'}</p>
              <p>Возраст: {formatPetAgeLabel(p.BirthDate)}</p>
              <p>
                Вес: {p.Weight != null && p.Weight !== '' ? `${formatKgRu(p.Weight)} кг` : 'не указан'}
                {p.Weight != null && p.Weight !== '' && p.WeightMeasuredAt ? (
                  <span className="muted-hint"> (замер {formatRuDateNumeric(p.WeightMeasuredAt)})</span>
                ) : null}
              </p>
              {p.SpecialNeeds ? <p>Особенности: {p.SpecialNeeds}</p> : null}
              {editingPetId === p.PetId ? (
                <div className="form">
                  <input value={editValues.petName} onChange={(e) => setEditValues((prev) => ({ ...prev, petName: e.target.value }))} placeholder="Имя" />
                  <select value={editValues.petTypeId} onChange={(e) => setEditValues((prev) => ({ ...prev, petTypeId: e.target.value, breedInput: '' }))}>
                    {petTypes.map((pt) => <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>)}
                  </select>
                  <input id="pet-breed-edit" list={breedDatalistEdit} value={editValues.breedInput} onChange={(e) => setEditValues((prev) => ({ ...prev, breedInput: e.target.value }))} placeholder="Порода: любой текст или подсказка" />
                  <datalist id={breedDatalistEdit}>
                    {breedsForType(editValues.petTypeId).map((b) => <option value={b.BreedName} key={b.BreedId} />)}
                  </datalist>
                  <BreedTypicalStatsCard stats={editBreedStats} />
                  <label htmlFor="pet-edit-birth">Дата рождения</label>
                  <input id="pet-edit-birth" value={editValues.birthDate} onChange={(e) => setEditValues((prev) => ({ ...prev, birthDate: e.target.value }))} type="date" max={toDateInputValue()} />
                  <input value={editValues.weight} onChange={(e) => setEditValues((prev) => ({ ...prev, weight: e.target.value }))} type="number" min="0.001" step="0.001" placeholder="Вес (кг)" />
                  <label htmlFor="pet-edit-wm">Дата замера веса</label>
                  <input id="pet-edit-wm" value={editValues.weightMeasuredAt} onChange={(e) => setEditValues((prev) => ({ ...prev, weightMeasuredAt: e.target.value }))} type="date" max={new Date().toISOString().slice(0, 10)} />
                  <label htmlFor="pet-edit-sn">Особенности питомца</label>
                  <textarea id="pet-edit-sn" rows={3} value={editValues.specialNeeds} onChange={(e) => setEditValues((prev) => ({ ...prev, specialNeeds: e.target.value }))} placeholder="Аллергии, лекарства…" />
                  {editHintItems.length > 0 ? (
                    <div className="hint-checkboxes">
                      {editHintItems.map((h) => (
                        <label key={h} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '6px' }}>
                          <input type="checkbox" checked={Boolean(editHintChecked[h])} onChange={() => setEditHintChecked((prev) => ({ ...prev, [h]: !prev[h] }))} />
                          <span>{h}</span>
                        </label>
                      ))}
                    </div>
                  ) : null}
                  <div className="row">
                    <button type="button" onClick={() => saveEdit(p.PetId)}>Сохранить изменения</button>
                    <button type="button" onClick={() => setEditingPetId(null)}>Отмена</button>
                  </div>
                </div>
              ) : (
                <div className="row">
                  <button type="button" onClick={() => startEdit(p)}>Редактировать</button>
                  <button type="button" onClick={() => removePet(p.PetId)}>Удалить</button>
                </div>
              )}
              <PetPhotoForm petId={p.PetId} token={token} onSaved={load} />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

export function ClientSearchPage() {
  const { token } = useAuth();
  const [petTypes, setPetTypes] = useState([]);
  const [breeds, setBreeds] = useState([]);
  const [result, setResult] = useState([]);
  const [alt, setAlt] = useState([]);
  const [msg, setMsg] = useState('');
  const [searchPetTypeId, setSearchPetTypeId] = useState('');
  const [searchBreedId, setSearchBreedId] = useState('');
  const [searchHintItems, setSearchHintItems] = useState([]);
  const [searchHintChecked, setSearchHintChecked] = useState({});
  const [breedStats, setBreedStats] = useState(null);
  const [searchSizeNote, setSearchSizeNote] = useState('');
  useEffect(() => {
    api('/api/meta/pet-types').then(setPetTypes).catch(() => setPetTypes([]));
    api('/api/meta/breeds').then(setBreeds).catch(() => setBreeds([]));
  }, []);
  useEffect(() => {
    if (!token || !searchPetTypeId) {
      setSearchHintItems([]);
      return undefined;
    }
    const breedName = breeds.find((b) => String(b.BreedId) === String(searchBreedId))?.BreedName || '';
    if (!breedName.trim()) {
      setSearchHintItems([]);
      return undefined;
    }
    const h = setTimeout(() => {
      const q = new URLSearchParams({ petTypeId: String(searchPetTypeId), breedLabel: breedName });
      api(`/api/meta/special-needs-hints?${q}`, { token })
        .then((d) => setSearchHintItems(Array.isArray(d.hints) ? d.hints : []))
        .catch(() => setSearchHintItems([]));
    }, 400);
    return () => clearTimeout(h);
  }, [searchPetTypeId, searchBreedId, breeds, token]);

  useEffect(() => {
    if (!token || !searchPetTypeId || !searchBreedId) {
      setBreedStats(null);
      return undefined;
    }
    const breedName = breeds.find((b) => String(b.BreedId) === String(searchBreedId))?.BreedName || '';
    if (!breedName.trim()) {
      setBreedStats(null);
      return undefined;
    }
    const t = setTimeout(() => {
      const q = new URLSearchParams({ petTypeId: String(searchPetTypeId), breedLabel: breedName });
      api(`/api/meta/breed-typical-stats?${q}`, { token })
        .then((d) => setBreedStats(d && d.source !== 'empty' ? d : null))
        .catch(() => setBreedStats(null));
    }, 450);
    return () => clearTimeout(t);
  }, [token, searchPetTypeId, searchBreedId, breeds]);

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const checkIn = String(f.get('checkInDate') || '');
    const checkOut = String(f.get('checkOutDate') || '');
    if (!checkIn || !checkOut) {
      setMsg('Укажите период размещения: с и по');
      setResult([]);
      setAlt([]);
      return;
    }
    if (new Date(checkIn) >= new Date(checkOut)) {
      setMsg('Дата "по" должна быть позже даты "с"');
      setResult([]);
      setAlt([]);
      return;
    }
    try {
      const petTypeId = Number(f.get('petTypeId') || 1);
      const breedRow = breeds.find((b) => String(b.BreedId) === String(searchBreedId));
      const breedName = breedRow ? breedRow.BreedName : '';
      const manualSn = String(f.get('specialNeeds') || '').trim();
      const hintsSn = searchHintItems.filter((x) => searchHintChecked[x]).join('; ');
      const specialNeedsMerged = [manualSn, hintsSn].filter(Boolean).join('. ') || null;
      const data = await api('/api/client/bookings/search', {
        method: 'POST',
        token,
        body: {
          checkInDate: checkIn,
          checkOutDate: checkOut,
          petTypeId,
          breed: breedName,
          weight: parseKgInput(f.get('weight')),
          specialNeeds: specialNeedsMerged,
          ageYears: f.get('ageYears') ? parseAgeYears(f.get('ageYears')) : null
        }
      });
      setMsg('');
      setSearchSizeNote(data.appliedSizeCategoryRu
        ? `Подбор номеров с учётом категории размера: ${data.appliedSizeCategoryRu}.`
        : '');
      setResult(data.availableRooms || []);
      setAlt(data.alternatives || []);
    } catch (err) {
      setMsg(err.message);
    }
  }
  return (
    <>
      <section className="card">
        <h3>Поиск доступных мест</h3>
        <form onSubmit={submit} className="form form-tight">
          <label htmlFor="search-check-in">Заезд</label>
          <input id="search-check-in" name="checkInDate" type="date" min={toDateInputValue()} required aria-label="Дата заезда" />
          <label htmlFor="search-check-out">Выезд</label>
          <input id="search-check-out" name="checkOutDate" type="date" min={toDateInputValue()} required aria-label="Дата выезда" />
          <div className="grid">
            <select name="petTypeId" required value={searchPetTypeId} onChange={(e) => { setSearchPetTypeId(e.target.value); setSearchBreedId(''); }}>
              <option value="">Тип питомца</option>
              {petTypes.map((pt) => <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>)}
            </select>
            <select value={searchBreedId} onChange={(e) => setSearchBreedId(e.target.value)}>
              <option value="">Порода (необязательно)</option>
              {breeds.filter((b) => !searchPetTypeId || String(b.PetTypeId) === String(searchPetTypeId)).map((b) => <option value={b.BreedId} key={b.BreedId}>{b.BreedName}</option>)}
            </select>
            <input name="ageYears" type="number" min="0" step="0.1" placeholder="Возраст (лет, можно дробный)" />
            <input name="weight" type="number" min="0.001" step="0.001" placeholder="Вес (кг)" />
          </div>
          <BreedTypicalStatsCard stats={breedStats} />
          <label htmlFor="search-sn">Особенности питомца</label>
          <textarea id="search-sn" name="specialNeeds" rows={2} placeholder="Аллергии и особенности" />
          {searchHintItems.length > 0 ? (
            <div className="hint-checkboxes">
              {searchHintItems.map((h) => (
                <label key={h} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <input type="checkbox" checked={Boolean(searchHintChecked[h])} onChange={() => setSearchHintChecked((prev) => ({ ...prev, [h]: !prev[h] }))} />
                  <span>{h}</span>
                </label>
              ))}
            </div>
          ) : null}
          <button type="submit">Найти</button>
        </form>
        {msg && <p className={messageClass(msg)}>{msg}</p>}
        {searchSizeNote ? <p className="muted-hint muted-hint-full">{searchSizeNote}</p> : null}
      </section>
      <section>
        <h3>Совпадения</h3>
        {result.length === 0 ? <p>Нет данных</p> : <div className="grid">{result.map((r) => {
          const purposeLine = roomPurposeParagraph(r, ROOM_PURPOSE_BY_NUMBER);
          return (
            <div className="card" key={r.RoomId}>
              <strong>Номер {r.RoomNumber}</strong>
              <p>ID номера: {r.RoomId}</p>
              <p>Тип: {r.TypeName}</p>
              {r.SizeCategory ? <p>Размер: {sizeCategoryLabelRu(r.SizeCategory)}</p> : null}
              {purposeLine ? <p>{purposeLine}</p> : null}
              <p>Цена за ночь: {formatMoney(r.PricePerNight)}</p>
            </div>
          );
        })}</div>}
      </section>
      <section>
        <h3>Альтернативы при отсутствии совпадений</h3>
        <p className="muted-hint muted-hint-full">Номера и даты подобраны с учётом категории размера питомца и допустимого вида животного (как в поиске свободных мест). Показаны ближайшие окна после текущего выезда из номера.</p>
        {alt.length === 0 ? <p>Нет данных</p> : (
          <div className="grid">
            {alt.map((a, index) => {
              const purposeLine = roomPurposeParagraph(a, ROOM_PURPOSE_BY_NUMBER);
              return (
                <div className="card" key={`${a.RoomId}-${index}`}>
                  <strong>Номер {a.RoomNumber}</strong>
                  <p>Тип номера: {a.TypeName || '—'}</p>
                  {a.SizeCategory ? <p>Категория размера: {sizeCategoryLabelRu(a.SizeCategory)}</p> : null}
                  {purposeLine ? <p>{purposeLine}</p> : null}
                  <p>Цена за ночь: {formatMoney(a.PricePerNight)}</p>
                  <p>Вместимость (макс. питомцев): {a.MaxPets ?? '—'}</p>
                  <p>Предложенный заезд: {formatRuDateNumeric(a.SuggestedCheckIn)}</p>
                  <p>Предложенный выезд: {formatRuDateNumeric(a.SuggestedCheckOut)}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

export function ClientBookingsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/client/bookings', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [token]);
  async function cancelBooking(bookingId) {
    try {
      await api(`/api/client/bookings/${bookingId}/cancel`, { method: 'PATCH', token });
      setMsg(`Бронирование ${bookingId} отменено`);
      load();
    } catch (err) { setMsg(err.message); }
  }
  const { active, completed, cancelled } = partitionBookingsByStatus(rows);

  function bookingCard(b) {
    return (
      <div key={b.BookingId} className="card">
        <strong>{b.BookingNumber}</strong>
        <p>Статус: <span className={statusClass(b.StatusName)}>{statusRu(b.StatusName)}</span></p>
        <p>Номер: {b.RoomNumber}</p>
        <p>Питомец: {b.PetName}</p>
        <p>Период: {formatRuDateNumeric(b.CheckInDate)} — {formatRuDateNumeric(b.CheckOutDate)}</p>
        <p>Стоимость: {formatMoney(b.TotalPrice)}</p>
        <p>Оплата: {bookingPaidRu(b.IsPaid)}</p>
        {b.VaccinationDocsAcknowledged ? (
          <p className="muted-hint">При оформлении брони вы подтвердили предъявление документов о прививках при заселении питомца.</p>
        ) : null}
        {b.StatusName === 'Pending' || b.StatusName === 'Confirmed'
          ? <button type="button" onClick={() => cancelBooking(b.BookingId)}>Отменить</button>
          : <p>Отмена недоступна</p>}
      </div>
    );
  }

  return (
    <section>
      <div className="row"><Link to="/?cabinet=1">Вернуться в кабинет</Link></div>
      <h3>Мои бронирования</h3>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {rows.length === 0 ? (
        <p>Нет данных</p>
      ) : (
        <>
          <h4 className="booking-section-title">Активные</h4>
          {active.length === 0 ? <p className="muted-hint">Нет активных бронирований.</p> : active.map(bookingCard)}
          <h4 className="booking-section-title">Завершённые</h4>
          {completed.length === 0 ? <p className="muted-hint">Нет завершённых бронирований.</p> : completed.map(bookingCard)}
          <h4 className="booking-section-title">Отменённые</h4>
          {cancelled.length === 0 ? <p className="muted-hint">Нет отменённых бронирований.</p> : cancelled.map(bookingCard)}
        </>
      )}
    </section>
  );
}

export function ClientCreateBookingPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [pets, setPets] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [bookingExtras, setBookingExtras] = useState([]);
  const [selectedExtraIds, setSelectedExtraIds] = useState({});
  const [form, setForm] = useState({
    petId: '',
    roomId: '',
    checkInDate: '',
    checkOutDate: '',
    specialRequests: '',
    vaccinationAck: false
  });
  const [hintItems, setHintItems] = useState([]);
  const [hintChecked, setHintChecked] = useState({});
  const [hintsLoading, setHintsLoading] = useState(false);

  useEffect(() => {
    api('/api/client/pets', { token }).then(setPets).catch(() => setPets([]));
    api('/api/public/rooms').then(setRooms).catch(() => setRooms([]));
  }, [token]);

  useEffect(() => {
    api('/api/public/booking-extra-services')
      .then((rows) => setBookingExtras(Array.isArray(rows) ? rows : []))
      .catch(() => setBookingExtras([]));
  }, []);

  useEffect(() => {
    if (!form.petId || !token) {
      setHintItems([]);
      setHintChecked({});
      return undefined;
    }
    let cancelled = false;
    setHintsLoading(true);
    api(`/api/client/pets/${form.petId}/special-needs-hints`, { token })
      .then((data) => {
        if (cancelled) return;
        setHintItems(Array.isArray(data.hints) ? data.hints : []);
        setHintChecked({});
      })
      .catch(() => {
        if (!cancelled) {
          setHintItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setHintsLoading(false);
      });
    return () => { cancelled = true; };
  }, [form.petId, token]);

  const selectedPet = pets.find((p) => String(p.PetId) === String(form.petId));
  const selectedPetType = selectedPet?.TypeName || '';
  const filteredRooms = selectedPet
    ? rooms.filter((r) => roomAllowedForPet(r, selectedPet.PetTypeId))
    : [];

  const selectedRoom = rooms.find((r) => String(r.RoomId) === String(form.roomId));
  const nights = form.checkInDate && form.checkOutDate ? bookingNightsCount(form.checkInDate, form.checkOutDate) : 0;
  const staySubtotal = selectedRoom && nights ? Number(selectedRoom.PricePerNight || 0) * nights : 0;
  const extrasSubtotal = bookingExtras.reduce(
    (sum, s) => (selectedExtraIds[String(s.ServiceId)] ? sum + Number(s.Price || 0) : sum),
    0
  );

  function toggleExtra(serviceId) {
    const key = String(serviceId);
    setSelectedExtraIds((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleHint(text) {
    setHintChecked((prev) => ({ ...prev, [text]: !prev[text] }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.vaccinationAck) {
      setMsg('Ошибка: отметьте подтверждение о предъявлении документов о прививках при заселении — без этого бронирование не создаётся.');
      return;
    }
    try {
      const effectiveCheckOutDate = normalizeCheckoutDate(form.checkInDate, form.checkOutDate);
      const fromHints = hintItems.filter((h) => hintChecked[h]);
      const combinedRequests = [form.specialRequests.trim(), fromHints.join('; ')].filter(Boolean).join('. ');
      const data = await api('/api/client/bookings', {
        method: 'POST',
        token,
        body: {
          petId: Number(form.petId),
          roomId: Number(form.roomId),
          checkInDate: form.checkInDate,
          checkOutDate: effectiveCheckOutDate,
          specialRequests: combinedRequests,
          vaccinationDocsAcknowledged: form.vaccinationAck,
          services: bookingExtras
            .filter((s) => selectedExtraIds[String(s.ServiceId)])
            .map((s) => ({ serviceId: Number(s.ServiceId), quantity: 1 }))
        }
      });
      const totalHint = data.totalPrice != null ? ` Ориентировочная сумма по брони: ${formatMoney(data.totalPrice)}.` : '';
      setMsg(form.checkInDate && form.checkInDate === form.checkOutDate
        ? `Создано: ${data.bookingNumber}. Для брони на 1 день дата выезда автоматически сдвинута на следующий день.${totalHint}`
        : `Создано: ${data.bookingNumber}.${totalHint}`);
      setForm({
        petId: '',
        roomId: '',
        checkInDate: '',
        checkOutDate: '',
        specialRequests: '',
        vaccinationAck: false
      });
      setHintChecked({});
      setSelectedExtraIds({});
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }

  return (
    <section>
      <h3>Оформить бронирование</h3>
      <p className="muted-hint muted-hint-full" style={{ marginBottom: 12 }}>
        О прививках: подтверждающие документы (ветпаспорт и записи о прививках) обычно предъявляют при заселении питомца.
        Конкретный перечень зависит от вида животного и правил гостиницы — при необходимости уточните у администратора до заселения.
      </p>
      <form className="form form-tight" onSubmit={submit}>
        <label htmlFor="booking-pet">Питомец</label>
        <select id="booking-pet" value={form.petId} required onChange={(e) => setForm((prev) => ({ ...prev, petId: e.target.value, roomId: '' }))}>
          <option value="">Выберите питомца</option>
          {pets.map((p) => <option value={p.PetId} key={p.PetId}>{p.PetName}</option>)}
        </select>
        <label htmlFor="booking-room">Номер</label>
        <select
          id="booking-room"
          value={form.roomId}
          required={Boolean(form.petId)}
          disabled={!form.petId}
          onChange={(e) => setForm((prev) => ({ ...prev, roomId: e.target.value }))}
        >
          <option value="">Выберите номер</option>
          {filteredRooms.map((r) => {
            const suf = roomPurposeShortSuffix(r, ROOM_PURPOSE_BY_NUMBER);
            return (
              <option value={r.RoomId} key={r.RoomId}>
                Номер {r.RoomNumber}{suf ? ` — ${suf}` : ''}
              </option>
            );
          })}
        </select>
        {selectedPetType && filteredRooms.length === 0 ? (
          <p className="message-error">Для выбранного питомца сейчас нет подходящих номеров.</p>
        ) : null}
        <label htmlFor="booking-in">Дата заезда</label>
        <input id="booking-in" type="date" min={toDateInputValue()} value={form.checkInDate} required onChange={(e) => setForm((prev) => ({ ...prev, checkInDate: e.target.value }))} />
        <label htmlFor="booking-out">Дата выезда</label>
        <input id="booking-out" type="date" min={form.checkInDate || toDateInputValue()} value={form.checkOutDate} required onChange={(e) => setForm((prev) => ({ ...prev, checkOutDate: e.target.value }))} />
        <div className="card" style={{ margin: '12px 0' }}>
          <p className="form-subtitle" style={{ marginTop: 0 }}>В стоимость проживания входит</p>
          <p className="muted-hint booking-card-prose" style={{ marginBottom: 8 }}>
            Ниже — перечень базовых позиций без доплаты. Дополнительные услуги из справочника оплачиваются отдельно — отметьте их в блоке ниже, если нужны.
          </p>
          <ul className="booking-included-list">
            {STAY_INCLUDED_LINES.map((row, idx) => (
              <li key={`incl-${idx}`}>
                <span className="booking-included-list-title">{row.title}</span>
                <span className="booking-included-list-price">
                  {row.priceLabel != null ? row.priceLabel : `${formatMoney(row.amount)} — включено`}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {bookingExtras.length > 0 ? (
          <div className="card" style={{ margin: '12px 0' }}>
            <p className="form-subtitle" style={{ marginTop: 0 }}>Дополнительные услуги к брони</p>
            <div className="hint-checkboxes">
              {bookingExtras.map((s) => (
                <label key={s.ServiceId} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedExtraIds[String(s.ServiceId)])}
                    onChange={() => toggleExtra(s.ServiceId)}
                  />
                  <span className="booking-card-prose" style={{ minWidth: 0 }}>
                    {s.ServiceName}
                    {s.Description ? ` — ${s.Description}` : ''}
                    <span className="muted-hint"> ({formatMoney(s.Price)})</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        ) : null}
        <div className="card" style={{ margin: '12px 0' }} aria-live="polite">
          <p className="form-subtitle" style={{ marginTop: 0 }}>Ориентировочная сумма</p>
          {form.checkInDate && form.checkOutDate && form.roomId ? (
            <>
              <p className="booking-estimate-amount">
                Проживание: {formatMoney(staySubtotal)}
                {extrasSubtotal > 0 ? (
                  <>
                    <br />
                    Доп. услуги: {formatMoney(extrasSubtotal)}
                  </>
                ) : null}
                <br />
                <strong>Итого: {formatMoney(staySubtotal + extrasSubtotal)}</strong>
                {nights ? (
                  <>
                    {' '}
                    <span className="muted-hint">({nights} ноч.)</span>
                  </>
                ) : null}
              </p>
              <p className="muted-hint booking-card-prose" style={{ marginBottom: 0 }}>
                Оплата проживания и отмеченных доп. услуг — при заселении; сумма ориентировочная (фиксируется в брони после сохранения).
              </p>
            </>
          ) : (
            <p className="muted-hint booking-card-prose" style={{ marginBottom: 0 }}>
              Выберите номер и даты заезда/выезда — здесь появится расчёт проживания и выбранных доп. услуг.
            </p>
          )}
        </div>
        {form.petId ? (
          <div className="card" style={{ margin: '8px 0' }}>
            <p className="form-subtitle" style={{ marginTop: 0 }}>Подсказки по особенностям питомца</p>
            {hintsLoading ? <p>Загрузка…</p> : null}
            <div className="hint-checkboxes">
              {hintItems.map((h) => (
                <label key={h} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <input type="checkbox" checked={Boolean(hintChecked[h])} onChange={() => toggleHint(h)} />
                  <span>{h}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}
        <label htmlFor="booking-special">Особенности питомца для брони</label>
        <textarea
          id="booking-special"
          rows={4}
          value={form.specialRequests}
          onChange={(e) => setForm((prev) => ({ ...prev, specialRequests: e.target.value }))}
          placeholder="Аллергии, режим кормления, лекарства…"
        />
        <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginTop: 4 }}>
          <input
            type="checkbox"
            checked={form.vaccinationAck}
            required
            onChange={(e) => setForm((prev) => ({ ...prev, vaccinationAck: e.target.checked }))}
            aria-required="true"
          />
          <span>
            Я ознакомлен(а): при заселении питомца я предъявлю документы о прививках (ветпаспорт и актуальные записи), как того требуют правила гостиницы.
          </span>
        </label>
        <button type="submit">Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
    </section>
  );
}

export function ClientReviewPage() {
  const { token } = useAuth(); const [msg, setMsg] = useState(''); const [completedBookings, setCompletedBookings] = useState([]); const [reviews, setReviews] = useState([]); const [editingReviewId, setEditingReviewId] = useState(null);
  const [form, setForm] = useState({ bookingId: '', rating: '5', comment: '' }); const [reviewToDelete, setReviewToDelete] = useState(null);
  const load = () => { api('/api/client/bookings/completed', { token }).then(setCompletedBookings).catch(() => setCompletedBookings([])); api('/api/client/reviews', { token }).then(setReviews).catch(() => setReviews([])); };
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); try { if (editingReviewId) { await api(`/api/client/reviews/${editingReviewId}`, { method: 'PUT', token, body: { rating: Number(form.rating), comment: form.comment } }); setMsg('Отзыв обновлен'); } else { await api('/api/client/reviews', { method: 'POST', token, body: { bookingId: Number(form.bookingId), rating: Number(form.rating), comment: form.comment } }); setMsg('Отзыв сохранен'); } setForm({ bookingId: '', rating: '5', comment: '' }); setEditingReviewId(null); load(); } catch (err) { setMsg(`Ошибка: ${err.message}`); } }
  async function removeReview(reviewId) { try { await api(`/api/client/reviews/${reviewId}`, { method: 'DELETE', token }); setMsg('Отзыв удален'); if (editingReviewId === reviewId) { setEditingReviewId(null); setForm({ bookingId: '', rating: '5', comment: '' }); } load(); } catch (err) { setMsg(`Ошибка: ${err.message}`); } }
  return <section><div className="row"><Link to="/?cabinet=1">Вернуться в кабинет</Link></div><h3>{editingReviewId ? 'Редактировать отзыв' : 'Оставить отзыв'}</h3><form onSubmit={submit} className="form"><select value={form.bookingId} onChange={(e) => setForm((prev) => ({ ...prev, bookingId: e.target.value }))} required={!editingReviewId} disabled={Boolean(editingReviewId)}><option value="">Выберите завершенное бронирование</option>{completedBookings.map((b) => <option value={b.BookingId} key={b.BookingId}>{b.BookingNumber}</option>)}</select><input type="number" min="1" max="5" value={form.rating} onChange={(e) => setForm((prev) => ({ ...prev, rating: e.target.value }))} placeholder="Оценка (1-5)" required /><input value={form.comment} onChange={(e) => setForm((prev) => ({ ...prev, comment: e.target.value }))} placeholder="Комментарий" /><button type="submit">Сохранить</button></form>{msg && <p className={messageClass(msg)}>{msg}</p>}<h3>Мои отзывы</h3>{reviews.length === 0 ? <p>Нет данных</p> : reviews.map((r) => <div className="card" key={r.ReviewId}><strong>{r.BookingNumber}</strong><p>Оценка: {r.Rating}</p><p>Комментарий: {r.Comment || 'нет'}</p>{r.AdminReply ? <p className="admin-reply-public"><strong>Ответ гостиницы:</strong> {r.AdminReply}</p> : null}<div className="row"><button type="button" onClick={() => { setEditingReviewId(r.ReviewId); setForm({ bookingId: String(r.BookingId), rating: String(r.Rating), comment: r.Comment || '' }); }}>Редактировать</button><button type="button" onClick={() => setReviewToDelete(r.ReviewId)}>Удалить</button></div></div>)}<ConfirmModal open={Boolean(reviewToDelete)} title="Удалить отзыв?" text="Это действие нельзя отменить." onCancel={() => setReviewToDelete(null)} onConfirm={() => { if (reviewToDelete) removeReview(reviewToDelete); setReviewToDelete(null); }} /></section>;
}

export function ClientVideoPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/client/cameras/live', { token }).then(setRows).catch(() => setRows([])); }, [token]);
  return (
    <section>
      <div className="row"><Link to="/?cabinet=1">Вернуться в кабинет</Link></div>
      <h3>Онлайн-видеотрансляции</h3>
      <p className="muted-hint muted-hint-full">
        Здесь показаны камеры по активным бронированиям (питомец заселён, статус «Подтверждено»). Если используется VDO.Ninja: в настройках камеры должна быть сохранена ссылка просмотра (?scene&amp;room=…), а телефон в номере открывает ссылку гостя (?room=…).
      </p>
      {rows.length === 0 ? (
        <p>Сейчас нет активных трансляций: либо нет текущего проживания по брони, либо для номера ещё не настроен поток.</p>
      ) : rows.map((c) => (
        <div className="card" key={c.BookingId}>
          <p><strong>Питомец:</strong> {c.PetName}</p>
          <p><strong>Номер:</strong> {c.RoomNumber}</p>
          {c.StreamUrl ? (
            <>
              <StreamPreview streamUrl={c.StreamUrl} />
              <p><a href={c.StreamUrl} target="_blank" rel="noreferrer" className="link-button">Открыть поток в отдельной вкладке</a></p>
            </>
          ) : (
            <p className="muted-hint">Видеопоток для этого номера пока не настроен сотрудником гостиницы.</p>
          )}
        </div>
      ))}
    </section>
  );
}
