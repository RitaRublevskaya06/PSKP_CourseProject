export function formatKgRu(value) {
  if (value == null || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(n);
}

export function parseKgInput(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw).trim().replace(/\s/g, '').replace(/,/g, '.');
  if (s === '' || s === '.') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const byn = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'BYN' });

export function formatMoney(value) {
  return byn.format(Number(value || 0));
}

/** Дата в формате дд.мм.гггг (для отображения в интерфейсе) */
export function formatRuDateNumeric(value) {
  if (value == null || value === '') return '';
  const raw = String(value);
  const d = raw.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(raw)
    ? new Date(`${raw.slice(0, 10)}T12:00:00`)
    : new Date(value);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString('ru-RU');
}

export function statusRu(status) {
  const map = {
    Pending: 'Ожидает подтверждения',
    Confirmed: 'Подтверждено',
    Cancelled: 'Отменено',
    Completed: 'Завершено'
  };
  return map[status] || status;
}

export function statusClass(status) {
  const map = {
    Pending: 'badge badge-pending',
    Confirmed: 'badge badge-confirmed',
    Cancelled: 'badge badge-cancelled',
    Completed: 'badge badge-completed'
  };
  return map[status] || 'badge';
}

export function messageClass(msg) {
  if (!msg) return '';
  const text = String(msg).toLowerCase().trim();
  if (text.startsWith('ошибка:')) return 'message-error';
  const errHints = ['не удалось', 'ошибк', 'нельзя', 'failed', 'invalid', 'cannot', ' error', 'невер', 'невозможно', 'request failed', 'нужно ', 'нужно:', 'нужен', 'укажите', 'некоррект', 'занят', 'не совпада', 'не найден', 'заблок', 'отказ', 'отклон', 'превыш', 'уже существ', 'уже есть', 'недоступ', 'некорректн'];
  if (errHints.some((h) => text.includes(h))) return 'message-error';
  return 'message-ok';
}

export function applyPhoneMask(value) {
  let d = String(value || '').replace(/\D/g, '');
  if (d.startsWith('375')) d = d.slice(3);
  d = d.slice(0, 9);
  if (!d) return '';
  const p1 = d.slice(0, 2);
  const p2 = d.slice(2, 5);
  const p3 = d.slice(5, 7);
  const p4 = d.slice(7, 9);
  if (d.length <= 2) return `+375 (${p1}`;
  let out = `+375 (${p1})`;
  if (d.length > 2) out += ` ${p2}`;
  if (d.length > 5) out += `-${p3}`;
  if (d.length > 7) out += `-${p4}`;
  return out;
}

export function isPhoneCompleteBY(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('375')) d = d.slice(3);
  return d.length === 9;
}

export function validateFullNameClient(fullName) {
  const t = String(fullName || '').trim();
  if (!t) return { ok: false, msg: 'Укажите ФИО' };
  if (!/[a-zA-Zа-яА-ЯёЁіІўЎ]/.test(t)) {
    return { ok: false, msg: 'ФИО должно содержать буквы; нельзя только цифры' };
  }
  return { ok: true };
}

/** Поле IsPaid из SQL BIT */
export function isBookingPaid(value) {
  return value === true || value === 1 || value === '1';
}

export function bookingPaidRu(value) {
  return isBookingPaid(value) ? 'оплачено (по данным гостиницы)' : 'не отмечено';
}

/** Полная строка для отображения (как в каталоге): из БД или legacy-карты по номеру. */
export function roomPurposeParagraph(room, legacyByNumber) {
  const db = String(room?.Purpose ?? '').trim();
  if (db) {
    return /^назначение\s*:/i.test(db) ? db : `Назначение: ${db}`;
  }
  return String(legacyByNumber?.[String(room?.RoomNumber)] || '');
}

/** Короткий суффикс для подписи в select (без префикса «Назначение:»). */
export function roomPurposeShortSuffix(room, legacyByNumber) {
  const full = roomPurposeParagraph(room, legacyByNumber);
  if (!full) return '';
  return full.replace(/^Назначение:\s*/i, '').trim();
}

/** Для списков бронирований: активные, завершённые, отменённые (по StatusName из API). */
export function partitionBookingsByStatus(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const active = [];
  const completed = [];
  const cancelled = [];
  for (const b of list) {
    const s = b.StatusName;
    if (s === 'Completed') completed.push(b);
    else if (s === 'Cancelled') cancelled.push(b);
    else active.push(b);
  }
  const sortDesc = (a, c) => {
    const ta = new Date(a.CreatedAt || a.CheckInDate || 0).getTime();
    const tb = new Date(c.CreatedAt || c.CheckInDate || 0).getTime();
    return tb - ta;
  };
  active.sort(sortDesc);
  completed.sort(sortDesc);
  cancelled.sort(sortDesc);
  return { active, completed, cancelled };
}

/** Подпись категории размера (как на бэкенде). */
export function sizeCategoryLabelRu(cat) {
  const m = {
    XSmall: 'очень малый',
    Small: 'малый',
    Medium: 'средний',
    Large: 'крупный'
  };
  return m[cat] || cat || '';
}

export const ROOM_SIZE_CATEGORY_OPTIONS = [
  { value: 'XSmall', label: 'Очень малый (грызуны, птицы)' },
  { value: 'Small', label: 'Малый' },
  { value: 'Medium', label: 'Средний' },
  { value: 'Large', label: 'Крупный' }
];
