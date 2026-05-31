import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api, uploadFile } from '../api';
import { useAuth } from '../auth/AuthContext';
import ConfirmModal from '../components/common/ConfirmModal';
import { applyPhoneMask, formatMoney, formatRuDateNumeric, isPhoneCompleteBY, messageClass, statusClass, statusRu, validateFullNameClient, partitionBookingsByStatus, roomPurposeParagraph, ROOM_SIZE_CATEGORY_OPTIONS, sizeCategoryLabelRu, formatKgRu } from './pageHelpers';

/** Назначение номера по шаблону 101–301 (как в каталоге для клиента). */
const ROOM_PURPOSE_BY_NUMBER = {
  '101': 'Назначение: вольер на улице для собак',
  '102': 'Назначение: клетка для грызунов',
  '103': 'Назначение: комната для кошек',
  '201': 'Назначение: комната для собак',
  '202': 'Назначение: комната для кошек',
  '301': 'Назначение: комната для кошек'
};

async function loadPhotoMap(entityType, ids, token) {
  const normalizePhotoPath = (path) => {
    const raw = String(path || '').trim();
    if (!raw) return '';
    if (raw.startsWith('/uploads/')) return raw.replace('/uploads/', '/api/uploads/');
    return raw;
  };
  const entries = await Promise.all(ids.map(async (id) => {
    try {
      const files = await api(`/api/files/${entityType}/${id}`, { token });
      return [id, normalizePhotoPath(files?.[0]?.FilePath || '')];
    } catch {
      return [id, ''];
    }
  }));
  return Object.fromEntries(entries);
}

export function AdminReviewsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [replyDraft, setReplyDraft] = useState({});
  const load = () => api('/api/admin/reviews', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [token]);
  useEffect(() => {
    setReplyDraft((prev) => {
      const next = { ...prev };
      rows.forEach((r) => { if (next[r.ReviewId] === undefined) next[r.ReviewId] = r.AdminReply || ''; });
      return next;
    });
  }, [rows]);
  async function saveReply(reviewId) {
    try {
      await api(`/api/admin/reviews/${reviewId}/reply`, { method: 'PUT', token, body: { adminReply: replyDraft[reviewId] ?? '' } });
      setMsg('Ответ к отзыву сохранён');
      load();
    } catch (e) { setMsg(`Ошибка: ${e.message}`); }
  }
  async function hideReview(reviewId, tag) {
    try {
      await api(`/api/admin/reviews/${reviewId}/hide`, {
        method: 'PUT',
        token,
        body: { moderationTag: tag, moderationNote: tag === 'spam' ? 'Помечено как спам' : 'Помечено как агрессивный контент' }
      });
      setMsg('Отзыв скрыт с публикации');
      load();
    } catch (e) { setMsg(`Ошибка: ${e.message}`); }
  }
  return (
    <section>
      <div className="row"><Link to="/reviews">Публичная лента отзывов</Link></div>
      <h3>Отзывы — модерация и ответы</h3>
      <p className="muted-hint">Ответ клиенту публикуется на странице отзывов. «Скрыть» убирает отзыв из публичной ленты (спам или оскорбления) — запись в базе сохраняется.</p>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {rows.length === 0 ? <p>Нет отзывов</p> : rows.map((r) => (
        <div className="card" key={r.ReviewId}>
          <strong>{r.BookingNumber}</strong>
          {r.IsHidden ? <p className="muted-hint"><strong>Скрыт с публикации:</strong> {r.ModerationTag === 'aggressive' ? 'агрессия' : 'спам'}{r.ModerationNote ? ` — ${r.ModerationNote}` : ''}</p> : null}
          <p>Клиент: {r.ClientName} ({r.ClientEmail})</p>
          <p>Питомец: {r.PetName}</p>
          <p>Оценка: {r.Rating}/5</p>
          <p>Текст: {r.Comment || '—'}</p>
          <div className="form">
            <label htmlFor={`reply-${r.ReviewId}`}>Ответ гостиницы (виден всем на странице «Отзывы»)</label>
            <textarea
              id={`reply-${r.ReviewId}`}
              rows={3}
              value={replyDraft[r.ReviewId] ?? ''}
              onChange={(e) => setReplyDraft((p) => ({ ...p, [r.ReviewId]: e.target.value }))}
              placeholder="Благодарим за отзыв, уточнения по брони…"
            />
            <div className="row">
              <button type="button" onClick={() => saveReply(r.ReviewId)}>Сохранить ответ</button>
              {!r.IsHidden && (
                <>
                  <button type="button" onClick={() => hideReview(r.ReviewId, 'spam')}>Скрыть (спам)</button>
                  <button type="button" onClick={() => hideReview(r.ReviewId, 'aggressive')}>Скрыть (агрессия)</button>
                </>
              )}
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

function formatUnfulfilledDemandPeriod(s) {
  const ciMin = formatRuDateNumeric(s.MinDesiredCheckIn);
  const ciMax = formatRuDateNumeric(s.MaxDesiredCheckIn);
  const coMin = formatRuDateNumeric(s.MinDesiredCheckOut);
  const coMax = formatRuDateNumeric(s.MaxDesiredCheckOut);
  if (!ciMin && !coMax) return '—';
  if (Number(s.RequestsCount) === 1 || (ciMin === ciMax && coMin === coMax)) {
    return `${ciMin || '—'} — ${coMax || coMin || '—'}`;
  }
  const checkInPart = ciMin === ciMax ? ciMin : `${ciMin} – ${ciMax}`;
  const checkOutPart = coMin === coMax ? coMax : `${coMin} – ${coMax}`;
  return `заезд ${checkInPart}, выезд ${checkOutPart}`;
}

export function AdminPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState([]);
  useEffect(() => { api('/api/admin/unfulfilled-demand/stats', { token }).then(setStats).catch(() => setStats([])); }, [token]);
  return (
    <section>
      <h3>Статистика нереализованного спроса</h3>
      {stats.length === 0 ? <p>Нет данных</p> : (
        <div className="grid">
          {stats.map((s, i) => (
            <div className="card" key={`${s.PetType}-${s.BreedLabel}-${s.SizeCategory}-${i}`}>
              <strong>{s.PetType}</strong>
              <p>Порода: {s.BreedLabel || '—'}</p>
              <p>Категория размера для номера: {s.SizeCategory ? sizeCategoryLabelRu(s.SizeCategory) : '—'}</p>
              <p>Желаемый период: {formatUnfulfilledDemandPeriod(s)}</p>
              <p>Запросов: {s.RequestsCount}</p>
              <p>Средний вес в заявках: {s.AvgWeightKg != null ? `${formatKgRu(s.AvgWeightKg)} кг` : '—'}</p>
              <p>Ориентировочно за проживание: {s.AvgLostRevenue != null ? formatMoney(s.AvgLostRevenue) : '—'}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminRoomsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [petTypes, setPetTypes] = useState([]);
  const [msg, setMsg] = useState('');
  const [createPhotoPath, setCreatePhotoPath] = useState('');
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoom, setEditRoom] = useState({
    roomNumber: '',
    roomTypeId: '',
    maxPets: '',
    pricePerNight: '',
    isActive: true,
    photoPath: '',
    purpose: '',
    sizeCategory: 'Medium',
    allowedPetTypeId: ''
  });
  const [roomToDelete, setRoomToDelete] = useState(null);

  async function onRoomPhotoFile(e, mode) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await uploadFile('/api/files/upload', file, { token, folder: 'rooms' });
      if (mode === 'create') setCreatePhotoPath(data.filePath);
      else setEditRoom((p) => ({ ...p, photoPath: data.filePath }));
      setMsg('Файл сохранён');
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
    e.target.value = '';
  }

  async function load() {
    const rooms = await api('/api/admin/rooms', { token }).catch(() => []);
    const photoMap = await loadPhotoMap('Room', rooms.map((r) => r.RoomId), token);
    const enriched = rooms.map((r) => ({ ...r, PhotoUrl: photoMap[r.RoomId] || '' }));
    setRows(enriched);
    return enriched;
  }
  useEffect(() => {
    api('/api/admin/room-types', { token }).then(setRoomTypes).catch(() => setRoomTypes([]));
    api('/api/meta/pet-types').then(setPetTypes).catch(() => setPetTypes([]));
    load();
  }, [token]);

  const roomTypesForEdit = useMemo(() => {
    if (!editingRoomId) return roomTypes;
    const row = rows.find((x) => x.RoomId === editingRoomId);
    if (!row) return roomTypes;
    const inList = roomTypes.some((rt) => String(rt.RoomTypeId) === String(row.RoomTypeId));
    if (inList) return roomTypes;
    return [{ RoomTypeId: row.RoomTypeId, TypeName: row.RoomTypeName || '—' }, ...roomTypes];
  }, [editingRoomId, rows, roomTypes]);

  async function create(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const roomNumber = String(f.get('roomNumber') || '').trim();
    try {
      await api('/api/admin/rooms', {
        method: 'POST',
        token,
        body: {
          roomNumber,
          roomTypeId: Number(f.get('roomTypeId')),
          maxPets: Number(f.get('maxPets')),
          pricePerNight: Number(f.get('pricePerNight')),
          isActive: true,
          photoPath: createPhotoPath,
          purpose: String(f.get('purpose') || '').trim() || null,
          sizeCategory: String(f.get('sizeCategory') || 'Medium').trim(),
          allowedPetTypeId: Number(f.get('allowedPetTypeId'))
        }
      });
      await load();
      setCreatePhotoPath('');
      setMsg('Номер добавлен');
      e.target.reset();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  async function remove(roomId) {
    try {
      await api(`/api/admin/rooms/${roomId}`, { method: 'DELETE', token });
      await load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  async function saveRoom(roomId) {
    try {
      await api(`/api/admin/rooms/${roomId}`, {
        method: 'PUT',
        token,
        body: {
          roomNumber: editRoom.roomNumber,
          roomTypeId: Number(editRoom.roomTypeId),
          maxPets: Number(editRoom.maxPets),
          pricePerNight: Number(editRoom.pricePerNight),
          isActive: Boolean(editRoom.isActive),
          photoPath: editRoom.photoPath,
          purpose: String(editRoom.purpose || '').trim() || null,
          sizeCategory: String(editRoom.sizeCategory || 'Medium').trim(),
          allowedPetTypeId: editRoom.allowedPetTypeId === '' ? null : Number(editRoom.allowedPetTypeId)
        }
      });
      setMsg('Номер обновлен');
      setEditingRoomId(null);
      await load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  return (
    <section>
      <h3>Управлять номерами</h3>
      <p className="form-subtitle">Добавить номер</p>
      <form className="form" onSubmit={create}>
        <input name="roomNumber" placeholder="Номер комнаты" required />
        <select id="admin-new-room-type" name="roomTypeId" required defaultValue="">
          <option value="" disabled>Стандарт / Люкс / VIP</option>
          {roomTypes.map((rt) => (
            <option value={rt.RoomTypeId} key={rt.RoomTypeId}>{rt.TypeName}</option>
          ))}
        </select>
        <textarea name="purpose" rows={2} placeholder="Назначение номера (необязательно)" />
        <select id="admin-new-room-allowed-pet" name="allowedPetTypeId" required defaultValue="" aria-label="Вид животного для номера">
          <option value="" disabled>Вид животного для номера</option>
          {petTypes.map((pt) => (
            <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>
          ))}
        </select>
        <select name="sizeCategory" required defaultValue="Medium" aria-label="Категория размера для номера">
          {ROOM_SIZE_CATEGORY_OPTIONS.map((o) => (
            <option value={o.value} key={o.value}>{o.label}</option>
          ))}
        </select>
        <input name="maxPets" placeholder="Максимум питомцев" type="number" required />
        <input name="pricePerNight" placeholder="Цена за ночь" type="number" step="0.01" required />
        <div className="form-photo-block">
          <input
            id="new-room-photo-path"
            value={createPhotoPath}
            onChange={(e) => setCreatePhotoPath(e.target.value)}
            placeholder="Ссылка на фото"
          />
          <input id="new-room-photo-file" type="file" accept="image/*" onChange={(e) => onRoomPhotoFile(e, 'create')} />
        </div>
        <button type="submit">Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <p className="form-subtitle">Редактировать/удалить номер</p>
      {rows.map((r) => (
        <div className="card" key={r.RoomId}>
          <strong>Номер {r.RoomNumber}</strong>
          <p>ID номера: {r.RoomId}</p>
          <p>Тип: {r.RoomTypeName || '—'}</p>
          {(() => { const line = roomPurposeParagraph(r, ROOM_PURPOSE_BY_NUMBER); return line ? <p>{line}</p> : null; })()}
          <p>Категория размера: {sizeCategoryLabelRu(r.SizeCategory)}</p>
          <p>Вид животного в номере: {r.AllowedPetTypeName || 'не задан'}</p>
          <p>Максимум питомцев: {r.MaxPets}</p>
          <p>Цена за ночь: {formatMoney(r.PricePerNight)}</p>
          <p>Статус: {r.IsActive ? 'Активен' : 'Неактивен'}</p>
          {editingRoomId === r.RoomId ? (
            <div className="form">
              <input value={editRoom.roomNumber} onChange={(e) => setEditRoom((p) => ({ ...p, roomNumber: e.target.value }))} placeholder="Номер комнаты" />
              <select
                id={`admin-edit-room-type-${r.RoomId}`}
                value={editRoom.roomTypeId}
                onChange={(e) => setEditRoom((p) => ({ ...p, roomTypeId: e.target.value }))}
                aria-label="Тип номера"
              >
                {roomTypesForEdit.map((rt) => (
                  <option value={String(rt.RoomTypeId)} key={rt.RoomTypeId}>{rt.TypeName}</option>
                ))}
              </select>
              <textarea
                rows={2}
                value={editRoom.purpose}
                onChange={(e) => setEditRoom((p) => ({ ...p, purpose: e.target.value }))}
                placeholder="Назначение номера"
              />
              <select
                id={`admin-edit-room-pet-type-${r.RoomId}`}
                value={editRoom.allowedPetTypeId}
                onChange={(e) => setEditRoom((p) => ({ ...p, allowedPetTypeId: e.target.value }))}
                aria-label="Вид животного для номера"
              >
                <option value="">Любой (не рекомендуется)</option>
                {petTypes.map((pt) => (
                  <option value={String(pt.PetTypeId)} key={pt.PetTypeId}>{pt.TypeName}</option>
                ))}
              </select>
              <select
                value={editRoom.sizeCategory}
                onChange={(e) => setEditRoom((p) => ({ ...p, sizeCategory: e.target.value }))}
                aria-label="Категория размера для номера"
              >
                {ROOM_SIZE_CATEGORY_OPTIONS.map((o) => (
                  <option value={o.value} key={o.value}>{o.label}</option>
                ))}
              </select>
              <input value={editRoom.maxPets} onChange={(e) => setEditRoom((p) => ({ ...p, maxPets: e.target.value }))} placeholder="Максимум питомцев" type="number" />
              <input value={editRoom.pricePerNight} onChange={(e) => setEditRoom((p) => ({ ...p, pricePerNight: e.target.value }))} placeholder="Цена за ночь" type="number" step="0.01" />
              <div className="form-photo-block">
                <input
                  id={`edit-room-photo-${r.RoomId}`}
                  value={editRoom.photoPath}
                  onChange={(e) => setEditRoom((p) => ({ ...p, photoPath: e.target.value }))}
                  placeholder="Ссылка на фото"
                />
                <input id={`edit-room-file-${r.RoomId}`} type="file" accept="image/*" onChange={(e) => onRoomPhotoFile(e, 'edit')} />
              </div>
              <select value={String(editRoom.isActive)} onChange={(e) => setEditRoom((p) => ({ ...p, isActive: e.target.value === 'true' }))}>
                <option value="true">Активен</option>
                <option value="false">Неактивен</option>
              </select>
              <div className="row">
                <button type="button" onClick={() => saveRoom(r.RoomId)}>Сохранить изменения</button>
                <button type="button" onClick={() => setEditingRoomId(null)}>Отмена</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button
                type="button"
                onClick={() => {
                  setEditingRoomId(r.RoomId);
                  setEditRoom({
                    roomNumber: String(r.RoomNumber || ''),
                    roomTypeId: String(r.RoomTypeId || ''),
                    maxPets: String(r.MaxPets || ''),
                    pricePerNight: String(r.PricePerNight || ''),
                    isActive: Boolean(r.IsActive),
                    photoPath: r.PhotoUrl || '',
                    purpose: String(r.Purpose || '').replace(/^Назначение:\s*/i, '').trim(),
                    sizeCategory: String(r.SizeCategory || 'Medium'),
                    allowedPetTypeId: r.AllowedPetTypeId != null && r.AllowedPetTypeId !== '' ? String(r.AllowedPetTypeId) : ''
                  });
                }}
              >
                Редактировать
              </button>
              <button type="button" onClick={() => setRoomToDelete(r.RoomId)}>Удалить</button>
            </div>
          )}
        </div>
      ))}
      <ConfirmModal
        open={Boolean(roomToDelete)}
        title="Удалить номер?"
        text="Если номер участвует в бронированиях, удаление может завершиться ошибкой."
        onCancel={() => setRoomToDelete(null)}
        onConfirm={() => {
          if (roomToDelete) remove(roomToDelete);
          setRoomToDelete(null);
        }}
      />
    </section>
  );
}

export function AdminServicesPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [createPhotoPath, setCreatePhotoPath] = useState('');
  const [createIsBookingExtra, setCreateIsBookingExtra] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [editService, setEditService] = useState({ serviceName: '', description: '', price: '', isActive: true, isBookingExtra: false, photoPath: '' });
  const [serviceToDelete, setServiceToDelete] = useState(null);

  async function onServicePhotoFile(e, mode) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await uploadFile('/api/files/upload', file, { token, folder: 'services' });
      if (mode === 'create') setCreatePhotoPath(data.filePath);
      else setEditService((p) => ({ ...p, photoPath: data.filePath }));
      setMsg('Файл сохранён');
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
    e.target.value = '';
  }

  async function load() {
    const services = await api('/api/admin/services', { token }).catch(() => []);
    const photoMap = await loadPhotoMap('Service', services.map((s) => s.ServiceId), token);
    const enriched = services.map((s) => ({ ...s, PhotoUrl: photoMap[s.ServiceId] || '' }));
    setRows(enriched);
    return enriched;
  }
  useEffect(() => { load(); }, [token]);

  async function create(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const serviceName = String(f.get('serviceName') || '').trim();
    try {
      await api('/api/admin/services', {
        method: 'POST',
        token,
        body: { serviceName, description: f.get('description'), price: Number(f.get('price')), isActive: true, isBookingExtra: createIsBookingExtra, photoPath: createPhotoPath }
      });
      await load();
      setCreatePhotoPath('');
      setCreateIsBookingExtra(false);
      setMsg('Услуга добавлена');
      e.target.reset();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  async function remove(serviceId) {
    try {
      await api(`/api/admin/services/${serviceId}`, { method: 'DELETE', token });
      await load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  async function saveService(serviceId) {
    try {
      await api(`/api/admin/services/${serviceId}`, {
        method: 'PUT',
        token,
        body: {
          serviceName: editService.serviceName,
          description: editService.description,
          price: Number(editService.price),
          isActive: Boolean(editService.isActive),
          isBookingExtra: Boolean(editService.isBookingExtra),
          photoPath: editService.photoPath
        }
      });
      setMsg('Услуга обновлена');
      setEditingServiceId(null);
      await load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  return (
    <section>
      <h3>Управлять услугами</h3>
      <p className="form-subtitle">Добавить услугу</p>
      <form className="form" onSubmit={create}>
        <input name="serviceName" placeholder="Название услуги" required />
        <input name="description" placeholder="Описание" />
        <input name="price" type="number" step="0.01" placeholder="Цена" required />
        <label style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: 4 }}>
          <input type="checkbox" checked={createIsBookingExtra} onChange={(e) => setCreateIsBookingExtra(e.target.checked)} />
          <span>Дополнительная услуга</span>
        </label>
        <div className="form-photo-block">
          <input
            id="new-service-photo-path"
            value={createPhotoPath}
            onChange={(e) => setCreatePhotoPath(e.target.value)}
            placeholder="Ссылка на фото"
          />
          <input id="new-service-photo-file" type="file" accept="image/*" onChange={(e) => onServicePhotoFile(e, 'create')} />
        </div>
        <button type="submit">Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <p className="form-subtitle">Редактировать/удалить услуги</p>
      {rows.map((s) => (
        <div className="card" key={s.ServiceId}>
          <strong>{s.ServiceName}</strong>
          <p>ID услуги: {s.ServiceId}</p>
          <p>Краткое описание: {s.Description || 'нет'}</p>
          <p>Полное описание: {s.DescriptionFull || 'нет'}</p>
          <p>Длительность: {s.DurationMinutes ? `${s.DurationMinutes} мин` : 'не указана'}</p>
          <p>Популярная: {s.IsPopular ? 'Да' : 'Нет'}</p>
          <p>Дополнительная услуга при брони: {s.IsBookingExtra ? 'да' : 'нет'}</p>
          <p>Цена: {formatMoney(s.Price)}</p>
          <p>Статус: {s.IsActive ? 'Активна' : 'Неактивна'}</p>
          {editingServiceId === s.ServiceId ? (
            <div className="form">
              <input value={editService.serviceName} onChange={(e) => setEditService((p) => ({ ...p, serviceName: e.target.value }))} placeholder="Название услуги" />
              <input value={editService.description} onChange={(e) => setEditService((p) => ({ ...p, description: e.target.value }))} placeholder="Описание" />
              <input value={editService.price} onChange={(e) => setEditService((p) => ({ ...p, price: e.target.value }))} type="number" step="0.01" placeholder="Цена" />
              <div className="form-photo-block">
                <input
                  id={`edit-service-photo-${s.ServiceId}`}
                  value={editService.photoPath}
                  onChange={(e) => setEditService((p) => ({ ...p, photoPath: e.target.value }))}
                  placeholder="Ссылка на фото"
                />
                <input id={`edit-service-file-${s.ServiceId}`} type="file" accept="image/*" onChange={(e) => onServicePhotoFile(e, 'edit')} />
              </div>
              <select value={String(editService.isActive)} onChange={(e) => setEditService((p) => ({ ...p, isActive: e.target.value === 'true' }))}>
                <option value="true">Активна</option>
                <option value="false">Неактивна</option>
              </select>
              <label style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <input type="checkbox" checked={editService.isBookingExtra} onChange={(e) => setEditService((p) => ({ ...p, isBookingExtra: e.target.checked }))} />
                <span>Дополнительная услуга</span>
              </label>
              <div className="row">
                <button type="button" onClick={() => saveService(s.ServiceId)}>Сохранить изменения</button>
                <button type="button" onClick={() => setEditingServiceId(null)}>Отмена</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button
                type="button"
                onClick={() => {
                  setEditingServiceId(s.ServiceId);
                  setEditService({
                    serviceName: s.ServiceName || '',
                    description: s.Description || '',
                    price: String(s.Price || ''),
                    isActive: Boolean(s.IsActive),
                    isBookingExtra: Boolean(s.IsBookingExtra),
                    photoPath: s.PhotoUrl || ''
                  });
                }}
              >
                Редактировать
              </button>
              <button type="button" onClick={() => setServiceToDelete(s.ServiceId)}>Удалить</button>
            </div>
          )}
        </div>
      ))}
      <ConfirmModal
        open={Boolean(serviceToDelete)}
        title="Удалить услугу?"
        text="После удаления услуга исчезнет из прайса."
        onCancel={() => setServiceToDelete(null)}
        onConfirm={() => {
          if (serviceToDelete) remove(serviceToDelete);
          setServiceToDelete(null);
        }}
      />
    </section>
  );
}

export function AdminBookingsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/admin/bookings/calendar', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [token]);
  async function action(bookingId, type) {
    try {
      await api(`/api/admin/bookings/${bookingId}/${type}`, { method: 'POST', token });
      setMsg(type === 'confirm' ? 'Бронирование подтверждено' : 'Бронирование отклонено');
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  const { active, completed, cancelled } = partitionBookingsByStatus(rows);

  function adminBookingCard(b) {
    return (
      <div className="card" key={b.BookingId}>
        <strong>{b.BookingNumber}</strong>
        <p>Статус: <span className={statusClass(b.StatusName)}>{statusRu(b.StatusName)}</span></p>
        <p>Клиент: {b.ClientName}{b.ClientEmail ? ` (${b.ClientEmail})` : ''}</p>
        <p>Питомец: {b.PetName}</p>
        <p>Номер: {b.RoomNumber}</p>
        <p>Период: {formatRuDateNumeric(b.CheckInDate)} — {formatRuDateNumeric(b.CheckOutDate)}</p>
        {b.SpecialRequests ? <p><strong>Особенности / пожелания к брони:</strong> {b.SpecialRequests}</p> : null}
        {b.PetSpecialNeeds ? <p><strong>Особенности питомца (карточка):</strong> {b.PetSpecialNeeds}</p> : null}
        {b.BookingServices?.length ? (
          <div style={{ marginTop: 8 }}>
            <p><strong>Услуги по брони</strong></p>
            <ul className="muted-hint" style={{ margin: '4px 0 0', paddingLeft: 20 }}>
              {b.BookingServices.map((row, i) => (
                <li key={`${b.BookingId}-bs-${i}`}>
                  {row.ServiceName}: количество {row.Quantity}, сумма строки {formatMoney(row.LineTotal)}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {b.StatusName === 'Pending' ? (
          <div className="row">
            <button type="button" onClick={() => action(b.BookingId, 'confirm')}>Подтвердить</button>
            <button type="button" onClick={() => action(b.BookingId, 'reject')}>Отклонить</button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section>
      <h3>Управлять бронированиями (календарь занятости)</h3>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {rows.length === 0 ? <p>Нет данных</p> : (
        <>
          <h4 className="booking-section-title">Активные</h4>
          {active.length === 0 ? <p className="muted-hint">Нет активных бронирований.</p> : active.map(adminBookingCard)}
          <h4 className="booking-section-title">Завершённые</h4>
          {completed.length === 0 ? (
            <p className="muted-hint">Пока нет завершённых бронирований в выборке (или выезд ещё не оформлен в журнале приёма/выдачи).</p>
          ) : (
            completed.map(adminBookingCard)
          )}
          <h4 className="booking-section-title">Отменённые (не старше 7 дней)</h4>
          {cancelled.length === 0 ? <p className="muted-hint">Нет отменённых бронирований в окне отображения.</p> : cancelled.map(adminBookingCard)}
        </>
      )}
    </section>
  );
}

export function AdminEmployeesPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [createPhone, setCreatePhone] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [edit, setEdit] = useState({ fullName: '', phone: '', password: '' });
  const [toDeactivate, setToDeactivate] = useState(null);
  const load = () => api('/api/admin/employees', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [token]);

  async function create(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const fullName = String(f.get('fullName') || '').trim();
    const fn = validateFullNameClient(fullName);
    if (!fn.ok) return setMsg(`Ошибка: ${fn.msg}`);
    const phoneNorm = applyPhoneMask(createPhone);
    if (phoneNorm && !isPhoneCompleteBY(phoneNorm)) return setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__ или оставьте пустым');
    try {
      await api('/api/admin/employees', {
        method: 'POST',
        token,
        body: { email: String(f.get('email') || '').trim(), password: String(f.get('password') || ''), fullName, phone: phoneNorm.trim() || null }
      });
      setMsg('Сотрудник добавлен');
      e.target.reset();
      setCreatePhone('');
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  async function save() {
    if (!editingId) return;
    const fn = validateFullNameClient(edit.fullName);
    if (!fn.ok) return setMsg(`Ошибка: ${fn.msg}`);
    const phoneNorm = applyPhoneMask(edit.phone);
    if (phoneNorm && !isPhoneCompleteBY(phoneNorm)) return setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__ или оставьте пустым');
    try {
      const body = { fullName: edit.fullName.trim(), phone: phoneNorm.trim() || null };
      if (edit.password.trim()) body.password = edit.password;
      await api(`/api/admin/employees/${editingId}`, { method: 'PUT', token, body });
      setMsg('Данные сохранены');
      setEditingId(null);
      setEdit({ fullName: '', phone: '', password: '' });
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  async function deactivate(userId) {
    try {
      await api(`/api/admin/employees/${userId}`, { method: 'DELETE', token });
      setMsg('Сотрудник деактивирован');
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  return (
    <section>
      <h3>Управление сотрудниками</h3>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <form onSubmit={create} className="form">
        <p className="form-subtitle">Добавить сотрудника</p>
        <input name="email" type="email" placeholder="Email (логин)" required />
        <input name="password" type="password" placeholder="Пароль" required />
        <input name="fullName" placeholder="ФИО" required />
        <input value={createPhone} onChange={(ev) => setCreatePhone(applyPhoneMask(ev.target.value))} placeholder="+375 (__) ___-__-__" autoComplete="tel" />
        <button type="submit">Создать</button>
      </form>
      <p className="form-subtitle employees-edit-title">Редактировать/удалить сотрудников</p>
      {rows.map((u) => (
        <div className="card" key={u.UserId}>
          <strong>{u.FullName}</strong>
          <p>Email: {u.Email}</p>
          <p>Телефон: {u.Phone || '—'}</p>
          <p>Статус: {u.IsActive ? 'Активен' : 'Неактивен'}</p>
          {editingId === u.UserId ? (
            <div className="form">
              <input value={edit.fullName} onChange={(e) => setEdit((p) => ({ ...p, fullName: e.target.value }))} placeholder="ФИО" />
              <input value={edit.phone} onChange={(e) => setEdit((p) => ({ ...p, phone: applyPhoneMask(e.target.value) }))} placeholder="Телефон" />
              <input value={edit.password} onChange={(e) => setEdit((p) => ({ ...p, password: e.target.value }))} type="password" placeholder="Новый пароль (необязательно)" />
              <div className="row">
                <button type="button" onClick={save}>Сохранить</button>
                <button type="button" onClick={() => { setEditingId(null); setEdit({ fullName: '', phone: '', password: '' }); }}>Отмена</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button
                type="button"
                disabled={!u.IsActive}
                onClick={() => {
                  setEditingId(u.UserId);
                  setEdit({ fullName: u.FullName || '', phone: u.Phone ? applyPhoneMask(u.Phone) : '', password: '' });
                }}
              >
                Редактировать
              </button>
              <button type="button" disabled={!u.IsActive} onClick={() => setToDeactivate(u.UserId)}>Деактивировать</button>
            </div>
          )}
        </div>
      ))}
      <ConfirmModal
        open={Boolean(toDeactivate)}
        title="Деактивировать сотрудника?"
        text="Учётная запись будет отключена (IsActive = 0), вход станет невозможен."
        onCancel={() => setToDeactivate(null)}
        onConfirm={() => {
          if (toDeactivate) deactivate(toDeactivate);
          setToDeactivate(null);
        }}
      />
    </section>
  );
}
