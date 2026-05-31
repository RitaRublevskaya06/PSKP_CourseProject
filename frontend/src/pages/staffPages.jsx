import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { StreamPreview } from '../components/StreamPreview';
import { bookingPaidRu, formatMoney, formatKgRu, isBookingPaid, messageClass, statusClass, statusRu } from './pageHelpers';

function BookingServicesBlock({ items }) {
  if (!items?.length) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <p><strong>Услуги по брони</strong></p>
      <ul className="muted-hint" style={{ margin: '4px 0 0', paddingLeft: 20 }}>
        {items.map((row, i) => (
          <li key={`svc-${i}`}>
            {row.ServiceName}: количество {row.Quantity}, сумма строки {formatMoney(row.LineTotal)}
          </li>
        ))}
      </ul>
    </div>
  );
}

const SERVER_DATETIME_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'UTC',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
});
const formatServerDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return SERVER_DATETIME_FORMATTER.format(date);
};

export function StaffPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [msg, setMsg] = useState('');
  const [data, setData] = useState(null);
  const [petId, setPetId] = useState('');
  const [bookings, setBookings] = useState([]);
  const loadGuests = () => {
    api('/api/staff/current-guests', { token }).then(setRows).catch(() => setRows([]));
    api('/api/staff/upcoming-guests', { token }).then(setUpcoming).catch(() => setUpcoming([]));
  };
  useEffect(() => { loadGuests(); }, [token]);
  useEffect(() => {
    api('/api/staff/bookings/active', { token }).then(setBookings).catch(() => setBookings([]));
  }, [token]);
  async function loadPet(selectedPetId) {
    if (!selectedPetId) return;
    try {
      const pet = await api(`/api/staff/pets/${Number(selectedPetId)}`, { token });
      setData(pet);
      setMsg('');
    } catch (err) {
      setMsg(err.message);
      setData(null);
    }
  }
  return (
    <section>
      <h3>Постояльцы: сейчас в отеле</h3>
      <p className="muted-hint">Бронирования со статусом ожидание или подтверждено, даты заезда и выезда включают сегодняшний день.</p>
      {rows.length === 0 ? <p>Нет данных</p> : rows.map((r) => (
        <div className="card" key={r.BookingId}>
          <strong>{r.BookingNumber}</strong>
          <p>Статус: <span className={statusClass(r.StatusName)}>{statusRu(r.StatusName)}</span></p>
          <p>Номер: {r.RoomNumber}</p>
          <p>Питомец: {r.PetName} ({r.TypeName})</p>
          <p>Клиент: {r.ClientName}</p>
          <p>Период: {String(r.CheckInDate).slice(0, 10)} — {String(r.CheckOutDate).slice(0, 10)}</p>
          <p>Оплата: {bookingPaidRu(r.IsPaid)}</p>
          <BookingServicesBlock items={r.BookingServices} />
        </div>
      ))}

      <h3 className="section-gap">Предстоящие заезды (до 14 дней)</h3>
      <p className="muted-hint">Для планирования корма, уборки и нагрузки: подтверждённые и ожидающие заезды с датой заезда в ближайшие две недели (ещё не в периоде проживания).</p>
      {upcoming.length === 0 ? <p>Нет данных</p> : upcoming.map((r) => (
        <div className="card" key={`up-${r.BookingId}`}>
          <strong>{r.BookingNumber}</strong>
          <p>Заезд: {String(r.CheckInDate).slice(0, 10)} — выезд: {String(r.CheckOutDate).slice(0, 10)}</p>
          <p>Статус: <span className={statusClass(r.StatusName)}>{statusRu(r.StatusName)}</span></p>
          <p>Номер: {r.RoomNumber}</p>
          <p>Питомец: {r.PetName} ({r.TypeName})</p>
          <p>Клиент: {r.ClientName}</p>
          {r.FeedingSchedule ? <p>Кормление: {r.FeedingSchedule}</p> : null}
          {r.SpecialNeeds ? <p>Особые потребности: {r.SpecialNeeds}</p> : null}
          <p>Оплата: {bookingPaidRu(r.IsPaid)}</p>
          <BookingServicesBlock items={r.BookingServices} />
        </div>
      ))}

      <h3 className="section-gap">Просмотр информации о питомцах по бронированиям</h3>
      <p className="muted-hint">Выберите питомца из активных бронирований (текущих и будущих), чтобы увидеть карточку питомца.</p>
      <div className="form">
        <select
          value={petId}
          onChange={(e) => {
            setPetId(e.target.value);
            loadPet(e.target.value);
          }}
        >
          <option value="">Выберите питомца</option>
          {[...new Map(bookings.map((b) => [b.PetId, b])).values()].map((b) => (
            <option value={b.PetId} key={b.PetId}>{b.PetName} (ID: {b.PetId})</option>
          ))}
        </select>
      </div>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {data && (
        <div className="card">
          {data.PhotoUrl ? <img src={data.PhotoUrl} alt={data.PetName} className="pet-thumb-img" /> : <div className="pet-thumb">Фото</div>}
          <p><strong>{data.PetName}</strong> ({data.TypeName})</p>
          <p>Владелец: {data.OwnerName}</p>
          <p>Порода: {data.Breed || 'не указана'}</p>
          <p>Возраст: {data.BirthDate ? `${Math.max(0, new Date().getFullYear() - new Date(data.BirthDate).getFullYear())} лет` : 'не указан'}</p>
          <p>Вес: {data.Weight != null && data.Weight !== '' ? `${formatKgRu(data.Weight)} кг` : 'не указан'}</p>
          <p>Особенности: {data.SpecialNeeds || 'нет'}</p>
          {data.FeedingSchedule ? <p>Расписание кормления: {data.FeedingSchedule}</p> : null}
        </div>
      )}
    </section>
  );
}

/** Комментарий в журнале: без дубля с колонкой «Действие», если это только префикс [Услуга: …]. */
export function careRecordNotesDisplay(h) {
  const raw = String(h?.Notes || '').trim();
  if (!raw) return '—';
  const m = raw.match(/^\[Услуга:\s*([^\]]+)\]\s*(.*)$/s);
  if (!m) return raw;
  const rest = String(m[2] || '').trim();
  return rest || '—';
}

/** Подпись действия в журнале ухода: для услуг из прайса имя берётся из префикса [Услуга: …] в Notes. */
export function careRecordActionLabel(h) {
  const notes = String(h?.Notes || '');
  const m = notes.match(/^\[Услуга:\s*([^\]]+)\]\s*/);
  if (m) return m[1].trim();
  const t = h?.CareType;
  if (t === 'Feeding') return 'Кормление';
  if (t === 'Walking') return 'Выгул';
  if (t === 'Medication') return 'Прием лекарств';
  return String(t || '—');
}

export function StaffCarePage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [bookings, setBookings] = useState([]);
  const [bookingId, setBookingId] = useState('');
  const [careType, setCareType] = useState('');
  const [services, setServices] = useState([]);
  const [notes, setNotes] = useState('');
  const [history, setHistory] = useState([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState([]);
  const loadHistory = () => api('/api/staff/care-records?days=7', { token }).then(setHistory).catch(() => setHistory([]));
  useEffect(() => {
    api('/api/staff/bookings/active', { token }).then(setBookings).catch(() => setBookings([]));
    api('/api/public/services').then((rows) => setServices(Array.isArray(rows) ? rows : [])).catch(() => setServices([]));
    loadHistory();
  }, [token]);
  const serviceOptions = (() => {
    const base = ['Кормление', 'Выгул', 'Прием лекарств'];
    const uniqueDbServices = [];
    const dbSeen = new Set();
    services.forEach((s) => {
      const name = String(s?.ServiceName || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (dbSeen.has(key)) return;
      dbSeen.add(key);
      uniqueDbServices.push(name);
    });
    const fallbackBase = base.filter((name) => !dbSeen.has(name.toLowerCase()));
    return [...uniqueDbServices, ...fallbackBase];
  })();
  function mapCareTypeForApi(rawType) {
    if (rawType === 'Feeding' || rawType === 'Walking' || rawType === 'Medication') return rawType;
    const t = String(rawType || '').toLowerCase();
    if (t.includes('корм') || t.includes('feed')) return 'Feeding';
    if (t.includes('выгул') || t.includes('walk')) return 'Walking';
    return 'Medication';
  }
  async function send() {
    const selected = bookings.find((b) => String(b.BookingId) === String(bookingId));
    if (!selected) return setMsg('Ошибка: выберите бронирование');
    if (!careType) return setMsg('Ошибка: выберите услугу');
    try {
      const mappedCareType = mapCareTypeForApi(careType);
      const finalNotes = ['Feeding', 'Walking', 'Medication'].includes(careType) ? notes : `[Услуга: ${careType}] ${notes || ''}`.trim();
      await api('/api/staff/care-records', { method: 'POST', token, body: { bookingId: Number(selected.BookingId), petId: Number(selected.PetId), careType: mappedCareType, notes: finalNotes } });
      setMsg(`Отмечено: ${careRecordActionLabel({ Notes: finalNotes, CareType: mappedCareType })}`);
      loadHistory();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  async function removeSelectedHistory() {
    if (selectedHistoryIds.length === 0) return;
    try {
      await api('/api/staff/care-records', { method: 'DELETE', token, body: { ids: selectedHistoryIds } });
      setSelectedHistoryIds([]);
      setMsg('Выбранные записи ухода удалены');
      loadHistory();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  return (
    <section>
      <h3>Отметка выполнения услуг</h3>
      <div className="form">
        <select value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
          <option value="">Выберите бронирование</option>
          {bookings.filter((b) => b.StatusName === 'Confirmed' && b.ActualCheckInAt && !b.ActualCheckOutAt).map((b) => (
            <option value={b.BookingId} key={b.BookingId}>{b.BookingNumber} | {statusRu(b.StatusName)} | Номер {b.RoomNumber} | {b.PetName}{isBookingPaid(b.IsPaid) ? ' | оплач.' : ''}</option>
          ))}
        </select>
        <select id="care-type-select" value={careType} onChange={(e) => setCareType(e.target.value)} aria-label="Выберите услугу">
          <option value="">Выберите услугу</option>
          {serviceOptions.map((name) => (
            <option
              value={name === 'Кормление' ? 'Feeding' : name === 'Выгул' ? 'Walking' : name === 'Прием лекарств' ? 'Medication' : name}
              key={`service-option-${name}`}
            >
              {name}
            </option>
          ))}
        </select>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Комментарий" />
        <button type="button" onClick={send}>Сохранить отметку</button>
      </div>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <h3 className="section-gap">История ухода за 7 дней</h3>
      <div className="row"><button type="button" onClick={removeSelectedHistory} disabled={selectedHistoryIds.length === 0}>Удалить выбранные</button></div>
      {history.length === 0 ? <p>Нет данных</p> : <div className="table-wrap"><table className="simple-table"><thead><tr><th></th><th>Дата/время</th><th>Бронь</th><th>Номер</th><th>Питомец</th><th>Действие</th><th>Комментарий</th><th>Сотрудник</th></tr></thead><tbody>{history.map((h) => (
        <tr key={h.CareRecordId}><td><input type="checkbox" checked={selectedHistoryIds.includes(h.CareRecordId)} onChange={(e) => setSelectedHistoryIds((prev) => (e.target.checked ? [...prev, h.CareRecordId] : prev.filter((id) => id !== h.CareRecordId)))} /></td><td>{formatServerDateTime(h.CareDateTime)}</td><td>{h.BookingNumber}</td><td>{h.RoomNumber}</td><td>{h.PetName}</td><td>{careRecordActionLabel(h)}</td><td>{careRecordNotesDisplay(h)}</td><td>{h.EmployeeName}</td></tr>
      ))}</tbody></table></div>}
    </section>
  );
}

export function StaffReceptionPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [bookings, setBookings] = useState([]);
  const [bookingId, setBookingId] = useState('');
  const [history, setHistory] = useState([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState([]);
  const loadHistory = () => api('/api/staff/reception-history?days=7', { token }).then(setHistory).catch(() => setHistory([]));
  const loadBookings = () => api('/api/staff/bookings/active', { token }).then(setBookings).catch(() => setBookings([]));
  useEffect(() => { loadBookings(); loadHistory(); }, [token]);
  async function submit(path, id) {
    try {
      await api(`/api/staff/bookings/${id}/${path}`, { method: 'POST', token });
      setMsg(path === 'check-in' ? 'Оформлен прием питомца' : 'Оформлена выдача питомца');
      loadHistory();
      loadBookings();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  async function clearSelectedReception() { if (selectedHistoryIds.length === 0) return; try { await api('/api/staff/reception-history', { method: 'DELETE', token, body: { ids: selectedHistoryIds } }); setSelectedHistoryIds([]); setMsg('Выбранные отметки приёма/выдачи очищены'); loadHistory(); } catch (err) { setMsg(`Ошибка: ${err.message}`); } }
  async function setPaidFlag(nextPaid) {
    if (!bookingId) return;
    try {
      await api(`/api/staff/bookings/${bookingId}/paid`, { method: 'PUT', token, body: { isPaid: nextPaid } });
      setMsg('Отметка оплаты сохранена');
      loadBookings();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  const selectedBooking = bookings.find((x) => String(x.BookingId) === String(bookingId));
  return (
    <section>
      <h3>Оформление приема/выдачи питомца</h3>
      <div className="form">
        <select value={bookingId} onChange={(e) => setBookingId(e.target.value)}><option value="">Выберите бронирование</option>{bookings.map((b) => <option value={b.BookingId} key={b.BookingId}>{b.BookingNumber} | {statusRu(b.StatusName)} | Номер {b.RoomNumber} | {b.PetName}</option>)}</select>
        {bookingId ? (
          <label className="row" style={{ alignItems: 'center', gap: 10 }}>
            <input
              type="checkbox"
              checked={isBookingPaid(selectedBooking?.IsPaid)}
              disabled={selectedBooking?.StatusName === 'Cancelled'}
              onChange={(e) => setPaidFlag(e.target.checked)}
            />
            <span>Оплачено</span>
          </label>
        ) : null}
        {selectedBooking?.VaccinationDocsAcknowledged ? (
          <p className="muted-hint" style={{ marginTop: 4 }}>
            Клиент при бронировании подтвердил намерение предъявить документы о прививках при заселении питомца.
          </p>
        ) : null}
        <BookingServicesBlock items={selectedBooking?.BookingServices} />
        <div className="row">
          <button
            type="button"
            onClick={() => submit('check-in', bookingId)}
            disabled={!bookingId || (() => {
              const b = bookings.find((x) => String(x.BookingId) === String(bookingId));
              return !b || b.StatusName !== 'Confirmed' || Boolean(b.ActualCheckInAt);
            })()}
          >
            Оформить заезд
          </button>
          <button type="button" onClick={() => submit('check-out', bookingId)} disabled={!bookingId || (() => { const b = bookings.find((x) => String(x.BookingId) === String(bookingId)); return !b || b.StatusName !== 'Confirmed' || !b.ActualCheckInAt || Boolean(b.ActualCheckOutAt); })()}>Оформить выдачу</button>
        </div>
      </div>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <h3 className="section-gap">История приема/выдачи за 7 дней</h3>
      <div className="row"><button type="button" onClick={clearSelectedReception} disabled={selectedHistoryIds.length === 0}>Очистить выбранные</button></div>
      {history.length === 0 ? <p>Нет данных</p> : <div className="table-wrap"><table className="simple-table"><thead><tr><th></th><th>Бронь</th><th>Номер</th><th>Питомец</th><th>Клиент</th><th>Оплата</th><th>Прибыл</th><th>Убыл</th></tr></thead><tbody>{history.map((h) => (
        <tr key={h.BookingId}><td><input type="checkbox" checked={selectedHistoryIds.includes(h.BookingId)} onChange={(e) => setSelectedHistoryIds((prev) => (e.target.checked ? [...prev, h.BookingId] : prev.filter((id) => id !== h.BookingId)))} /></td><td>{h.BookingNumber}</td><td>{h.RoomNumber}</td><td>{h.PetName}</td><td>{h.ClientName}</td><td>{isBookingPaid(h.IsPaid) ? 'да' : 'нет'}</td><td>{formatServerDateTime(h.ActualCheckInAt)}</td><td>{formatServerDateTime(h.ActualCheckOutAt)}</td></tr>
      ))}</tbody></table></div>}
    </section>
  );
}

export function StaffCamerasPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [rooms, setRooms] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [previewRoomId, setPreviewRoomId] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [editRoomId, setEditRoomId] = useState('');
  const [cameraName, setCameraName] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => { api('/api/public/rooms').then(setRooms).catch(() => setRooms([])); }, []);
  useEffect(() => { api('/api/staff/cameras', { token }).then(setCameras).catch(() => setCameras([])); }, [token, refreshTick]);

  useEffect(() => {
    if (!editRoomId) {
      setCameraName('');
      setStreamUrl('');
      setIsActive(true);
      return;
    }
    const cam = cameras.find((c) => String(c.RoomId) === String(editRoomId));
    setCameraName(cam?.CameraName != null ? String(cam.CameraName) : '');
    setStreamUrl(cam?.StreamUrl != null ? String(cam.StreamUrl) : '');
    setIsActive(cam ? Boolean(cam.IsActive) : true);
  }, [editRoomId, cameras]);

  const selectedPreview = cameras.find((c) => String(c.RoomId) === String(previewRoomId));

  async function submit(e) {
    e.preventDefault();
    if (!editRoomId) {
      setMsg('Ошибка: выберите номер');
      return;
    }
    try {
      await api(`/api/staff/cameras/${Number(editRoomId)}`, {
        method: 'PUT',
        token,
        body: {
          cameraName: cameraName.trim() || `Камера номер ${editRoomId}`,
          streamUrl: streamUrl.trim(),
          isActive
        }
      });
      setMsg('Настройки камеры сохранены');
      setRefreshTick((v) => v + 1);
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }

  return (
    <section>
      <h3>Управлять онлайн-трансляциями</h3>
      <form className="form" onSubmit={submit}>
        <label htmlFor="cam-room-select">Номер</label>
        <select
          id="cam-room-select"
          value={editRoomId}
          onChange={(e) => setEditRoomId(e.target.value)}
          required
        >
          <option value="">Выберите номер</option>
          {rooms.map((r) => (
            <option value={r.RoomId} key={r.RoomId}>Номер {r.RoomNumber} (ID: {r.RoomId})</option>
          ))}
        </select>
        <label htmlFor="cam-name-input">Название камеры</label>
        <input
          id="cam-name-input"
          value={cameraName}
          onChange={(e) => setCameraName(e.target.value)}
          placeholder="Например: основная"
          disabled={!editRoomId}
        />
        <label htmlFor="cam-stream-input">Ссылка просмотра (напр. VDO.Ninja ?scene&amp;room=…)</label>
        <input
          id="cam-stream-input"
          value={streamUrl}
          onChange={(e) => setStreamUrl(e.target.value)}
          placeholder="Вставьте ссылку просмотра"
          disabled={!editRoomId}
        />
        <label htmlFor="cam-active-select">Статус</label>
        <select
          id="cam-active-select"
          value={String(isActive)}
          onChange={(e) => setIsActive(e.target.value === 'true')}
          disabled={!editRoomId}
        >
          <option value="true">Активна</option>
          <option value="false">Неактивна</option>
        </select>
        <button type="submit" disabled={!editRoomId}>Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <section className="card">
        <h3>Просмотр камеры по номеру</h3>
        <div className="form"><select value={previewRoomId} onChange={(e) => setPreviewRoomId(e.target.value)}><option value="">Выберите номер для просмотра</option>{cameras.map((c) => <option value={c.RoomId} key={`cam-${c.RoomId}`}>Номер {c.RoomNumber} {c.CameraName ? `| ${c.CameraName}` : '| камера не названа'}</option>)}</select></div>
        {!selectedPreview ? <p>Выберите номер, чтобы посмотреть поток.</p> : !selectedPreview.IsActive ? <p className="muted-hint">Камера для этого номера отключена.</p> : selectedPreview.StreamUrl ? <><StreamPreview streamUrl={selectedPreview.StreamUrl} /><p><a href={selectedPreview.StreamUrl} target="_blank" rel="noreferrer" className="link-button">Открыть поток в отдельной вкладке</a></p></> : <p className="muted-hint">Для выбранного номера поток пока не задан.</p>}
      </section>
    </section>
  );
}
