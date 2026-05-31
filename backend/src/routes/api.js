const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getPool, sql } = require('../config/db');
const { ROLES } = require('../constants/roles');
const { authenticate, clientOnly, staffAccess, adminOnly } = require('../middleware/auth');
const { isValidPhoneBY, validateFullNameRu } = require('../utils/validation');
const { getStaticHints, augmentHintsWithOptionalLlm } = require('../petSpecialHints');
const { inferSizeCategory, coerceCategory, sizeCategoryLabelRu, VALID_SIZE_CATEGORIES } = require('../petSizeCategory');
const { getBreedTypicalStats } = require('../breedTypicalStats');

const router = express.Router();

/** Люкс и VIP: любой размер питомца при брони и в поиске свободных номеров. */
function isLuxOrVipRoomTypeName(typeName) {
  const t = String(typeName || '').trim();
  if (!t) return false;
  if (/люкс/i.test(t)) return true;
  return t.toUpperCase() === 'VIP';
}
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_UPLOAD_FOLDERS = ['users', 'pets', 'services', 'rooms'];

/** Если LLM вернул строки — отдаём только их; иначе встроенный список (fallback). */
function combineSpecialNeedsHints(staticHints, llmHints, maxItems = 18) {
  const llm = Array.isArray(llmHints) ? llmHints.filter(Boolean) : [];
  if (llm.length > 0) {
    const seen = new Set();
    const out = [];
    for (const h of llm) {
      const t = String(h || '').trim();
      const k = t.toLowerCase();
      if (!t || seen.has(k)) continue;
      seen.add(k);
      out.push(t);
      if (out.length >= maxItems) break;
    }
    return out;
  }
  return staticHints.slice(0, maxItems);
}

async function resolveAllowedPetTypeId(pool, raw, { required } = {}) {
  if (raw === undefined || raw === null || raw === '') {
    if (required) {
      return { ok: false, error: 'Укажите вид животного, для которого предназначен номер' };
    }
    return { ok: true, value: null };
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    return { ok: false, error: 'Некорректный вид животного для номера' };
  }
  const chk = await pool.request().input('id', sql.Int, n).query('SELECT PetTypeId FROM PetTypes WHERE PetTypeId = @id');
  if (!chk.recordset[0]) {
    return { ok: false, error: 'Указан неизвестный тип животного' };
  }
  return { ok: true, value: n };
}

/** Строки услуг по брони для карточек (название, количество, сумма строки). */
async function mergeBookingServicesIntoRows(pool, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  const ids = [...new Set(rows.map((r) => Number(r.BookingId)).filter((n) => Number.isFinite(n) && n > 0))];
  if (ids.length === 0) return rows;
  const idList = ids.join(',');
  const result = await pool.request().query(`
    SELECT bs.BookingId, s.ServiceName, bs.Quantity, bs.PriceAtBooking
    FROM BookingServices bs
    INNER JOIN Services s ON s.ServiceId = bs.ServiceId
    WHERE bs.BookingId IN (${idList})
    ORDER BY bs.BookingId, s.ServiceName
  `);
  const byId = new Map();
  for (const row of result.recordset) {
    const bid = Number(row.BookingId);
    if (!byId.has(bid)) byId.set(bid, []);
    const qty = Number(row.Quantity);
    const unit = Number(row.PriceAtBooking);
    const lineTotal = Math.round(qty * unit * 100) / 100;
    byId.get(bid).push({ ServiceName: row.ServiceName, Quantity: qty, LineTotal: lineTotal });
  }
  for (const r of rows) {
    r.BookingServices = byId.get(Number(r.BookingId)) || [];
  }
  return rows;
}

function resolveUploadSubfolder(req) {
  const raw = String(req.query?.folder || '').toLowerCase().trim();
  if (!raw) return '';
  return ALLOWED_UPLOAD_FOLDERS.includes(raw) ? raw : '';
}

async function upsertMainEntityPhoto(pool, { entityType, entityId, filePath }) {
  const cleanPath = String(filePath || '').trim();
  if (!cleanPath) return;
  const normalizedPath = cleanPath.startsWith('/uploads/') ? cleanPath.replace('/uploads/', '/api/uploads/') : cleanPath;
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input('entityType', sql.NVarChar(50), entityType)
      .input('entityId', sql.Int, entityId)
      .query(`
        UPDATE Files
        SET IsMain = 0
        WHERE EntityType = @entityType AND EntityId = @entityId AND DeletedAt IS NULL
      `);
    await new sql.Request(tx)
      .input('entityType', sql.NVarChar(50), entityType)
      .input('entityId', sql.Int, entityId)
      .input('fileName', sql.NVarChar(255), `${entityType.toLowerCase()}-${entityId}`)
      .input('filePath', sql.NVarChar(500), normalizedPath)
      .input('mimeType', sql.NVarChar(100), normalizedPath.startsWith('/api/uploads/') ? 'image/upload' : 'image/url')
      .query(`
        INSERT INTO Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain)
        VALUES (@entityType, @entityId, @fileName, @filePath, @mimeType, 1)
      `);
    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const sub = resolveUploadSubfolder(req);
    const dest = sub ? path.join(uploadsDir, sub) : uploadsDir;
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${Math.floor(Math.random() * 1000000)}${safeExt}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

function bookingNumber() {
  return `BK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function parseWeightKgInput(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw).trim().replace(/\s/g, '').replace(/,/g, '.');
  if (s === '' || s === '.') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function stayNightsCount(checkInDate, checkOutDate) {
  const a = new Date(`${String(checkInDate).slice(0, 10)}T12:00:00`);
  const b = new Date(`${String(checkOutDate).slice(0, 10)}T12:00:00`);
  const d = Math.round((b.getTime() - a.getTime()) / 86400000);
  return Math.max(1, d);
}

async function averageNightPriceForStayEstimate(pool, sizeCat, petTypeId) {
  const sc = String(sizeCat || 'Medium').trim() || 'Medium';
  const pid = Number(petTypeId);
  const petOk = Number.isFinite(pid) && pid > 0;

  const q1 = await pool.request()
    .input('sizeCat', sql.NVarChar(20), sc)
    .input('petTypeId', sql.Int, petOk ? pid : 1)
    .query(`
      SELECT AVG(CAST(r.PricePerNight AS DECIMAL(12,2))) AS AvgNight
      FROM Rooms r
      INNER JOIN RoomTypes rt ON r.RoomTypeId = rt.RoomTypeId
      WHERE r.IsActive = 1
        AND (rt.TypeName IN (N'Люкс', N'VIP') OR r.SizeCategory = @sizeCat)
        AND (r.AllowedPetTypeId IS NULL OR r.AllowedPetTypeId = @petTypeId)
    `);
  let v = Number(q1.recordset[0]?.AvgNight);
  if (Number.isFinite(v)) return v;

  const q2 = await pool.request()
    .input('sizeCat', sql.NVarChar(20), sc)
    .query(`
      SELECT AVG(CAST(r.PricePerNight AS DECIMAL(12,2))) AS AvgNight
      FROM Rooms r
      INNER JOIN RoomTypes rt ON r.RoomTypeId = rt.RoomTypeId
      WHERE r.IsActive = 1
        AND (rt.TypeName IN (N'Люкс', N'VIP') OR r.SizeCategory = @sizeCat)
    `);
  v = Number(q2.recordset[0]?.AvgNight);
  if (Number.isFinite(v)) return v;

  const q3 = await pool.request().query(`
    SELECT AVG(CAST(r.PricePerNight AS DECIMAL(12,2))) AS AvgNight
    FROM Rooms r
    WHERE r.IsActive = 1
  `);
  v = Number(q3.recordset[0]?.AvgNight);
  return Number.isFinite(v) ? v : null;
}

function normalizeEntityType(entityType) {
  const value = String(entityType || '').toLowerCase();
  if (value === 'user') return 'User';
  if (value === 'pet') return 'Pet';
  if (value === 'service') return 'Service';
  if (value === 'room') return 'Room';
  return null;
}

async function resolveBreedForPet(pool, breedId, petTypeId) {
  if (breedId === undefined || breedId === null || breedId === '') {
    return { ok: true, breedId: null, breedName: null };
  }
  const id = Number(breedId);
  if (!Number.isFinite(id) || id <= 0) {
    return { ok: false, error: 'Некорректная порода' };
  }
  const r = await pool.request()
    .input('breedId', sql.Int, id)
    .input('petTypeId', sql.Int, petTypeId)
    .query(`
      SELECT BreedName FROM Breeds
      WHERE BreedId = @breedId AND PetTypeId = @petTypeId AND IsActive = 1
    `);
  if (!r.recordset[0]) {
    return { ok: false, error: 'Выберите породу из списка для выбранного типа питомца' };
  }
  return { ok: true, breedId: id, breedName: r.recordset[0].BreedName };
}

async function resolvePetBreedInput(pool, body, petTypeId) {
  const custom = String(body?.breedCustom ?? '').trim();
  if (custom) {
    return { ok: true, breedId: null, breedName: custom };
  }
  return resolveBreedForPet(pool, body?.breedId, petTypeId);
}

function validateWeightMeasuredDateInput(measuredRaw) {
  if (measuredRaw === undefined || measuredRaw === null || String(measuredRaw).trim() === '') {
    return { ok: true };
  }
  const s = String(measuredRaw).trim();
  const day = /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s.slice(0, 10);
  const d = new Date(`${day}T12:00:00`);
  if (Number.isNaN(d.getTime())) {
    return { ok: false, error: 'Некорректная дата замера веса' };
  }
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);
  if (d > endToday) {
    return { ok: false, error: 'Дата замера веса не может быть позже текущей даты' };
  }
  return { ok: true };
}

function resolveWeightMeasuredAt(weightRaw, measuredRaw) {
  const w = parseWeightKgInput(weightRaw);
  if (w == null || !Number.isFinite(w)) return null;
  if (measuredRaw === undefined || measuredRaw === null || measuredRaw === '') {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }
  const s = String(measuredRaw).trim();
  const day = /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : String(measuredRaw).slice(0, 10);
  const d = new Date(`${day}T12:00:00`);
  return Number.isNaN(d.getTime()) ? new Date(new Date().setHours(0, 0, 0, 0)) : d;
}

router.get('/health', async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request().query('SELECT 1 AS ok');
    res.json({ status: 'OK', message: 'ZooHotel API works' });
  } catch (error) {
    res.status(500).json({ status: 'ERROR', message: error.message });
  }
});

router.get('/public/hotel-info', (req, res) => {
  res.json({
    name: 'ZooHotel',
    description: 'Гостиница для животных с онлайн-наблюдением и услугами ухода.',
    rules: ['Вакцинация обязательна', 'Заселение по бронированию', 'Индивидуальный уход доступен']
  });
});

router.get('/public/rooms', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT r.RoomId, r.RoomNumber, r.MaxPets, r.PricePerNight, r.IsActive, r.Purpose, r.SizeCategory, r.AllowedPetTypeId,
             rt.TypeName,
             f.FilePath AS PhotoUrl
      FROM Rooms r
      INNER JOIN RoomTypes rt ON r.RoomTypeId = rt.RoomTypeId
      LEFT JOIN Files f ON f.EntityType = 'Room' AND f.EntityId = r.RoomId
        AND f.IsMain = 1 AND f.DeletedAt IS NULL
      WHERE r.IsActive = 1
      ORDER BY r.RoomNumber
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить номера' });
  }
});

router.get('/public/services', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT s.ServiceId, s.ServiceName, s.Description, s.DescriptionFull, s.DurationMinutes, s.IsPopular, s.Price,
             f.FilePath AS PhotoUrl
      FROM Services s
      LEFT JOIN Files f ON f.EntityType = 'Service' AND f.EntityId = s.ServiceId
        AND f.IsMain = 1 AND f.DeletedAt IS NULL
      WHERE s.IsActive = 1
      ORDER BY s.SortOrder, s.ServiceName
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить услуги' });
  }
});

/** Дополнительные услуги к брони (чекбоксы на форме оформления брони). */
router.get('/public/booking-extra-services', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT ServiceId, ServiceName, Description, Price
      FROM Services
      WHERE IsActive = 1 AND IsBookingExtra = 1
      ORDER BY SortOrder, ServiceName
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить дополнительные услуги' });
  }
});

router.get('/public/reviews', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT TOP 50 rv.ReviewId, rv.Rating, rv.Comment, rv.CreatedAt, rv.AdminReply,
             b.BookingNumber, p.PetName, u.FullName AS ClientName
      FROM Reviews rv
      INNER JOIN Bookings b ON b.BookingId = rv.BookingId
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN Users u ON u.UserId = b.ClientId
      WHERE ISNULL(rv.IsHidden, 0) = 0
      ORDER BY rv.CreatedAt DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить отзывы' });
  }
});

router.get('/meta/pet-types', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT PetTypeId, TypeName FROM PetTypes ORDER BY TypeName');
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить типы питомцев' });
  }
});

router.get('/meta/breeds', async (req, res) => {
  const petTypeId = req.query.petTypeId != null && req.query.petTypeId !== '' ? Number(req.query.petTypeId) : null;
  try {
    const pool = await getPool();
    const reqSql = pool.request();
    let query = `
      SELECT BreedId, PetTypeId, BreedName
      FROM Breeds
      WHERE IsActive = 1
    `;
    if (petTypeId && !Number.isNaN(petTypeId)) {
      reqSql.input('petTypeId', sql.Int, petTypeId);
      query += ' AND PetTypeId = @petTypeId';
    }
    query += ' ORDER BY PetTypeId, BreedName';
    const result = await reqSql.query(query);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить породы' });
  }
});

router.post('/auth/register', async (req, res) => {
  const { email, password, fullName, phone } = req.body;
  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'Укажите email, пароль и ФИО' });
  }
  const fn = validateFullNameRu(fullName);
  if (!fn.ok) {
    return res.status(400).json({ error: fn.error });
  }
  if (!isValidPhoneBY(phone)) {
    return res.status(400).json({ error: 'Телефон: укажите полный номер в формате +375 (__) ___-__-__' });
  }

  try {
    const pool = await getPool();
    const existing = await pool.request().input('email', sql.NVarChar, email).query('SELECT UserId FROM Users WHERE Email = @email');
    if (existing.recordset.length > 0) {
      return res.status(409).json({ error: 'Пользователь с таким email уже зарегистрирован' });
    }

    const hash = await bcrypt.hash(password, 10);
    await pool.request()
      .input('email', sql.NVarChar, email)
      .input('passwordHash', sql.NVarChar, hash)
      .input('fullName', sql.NVarChar, fn.value)
      .input('phone', sql.NVarChar, String(phone).trim())
      .query(`
        INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
        VALUES (@email, @passwordHash, @fullName, @phone, 2, 1, 0)
      `);

    return res.status(201).json({ message: 'Регистрация выполнена успешно' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось зарегистрироваться' });
  }
});

router.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Укажите email и пароль' });
  }

  try {
    const pool = await getPool();
    const result = await pool.request().input('email', sql.NVarChar, email).query('SELECT * FROM Users WHERE Email = @email');
    const user = result.recordset[0];

    if (!user || !user.IsActive) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const valid = await bcrypt.compare(password, user.PasswordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const token = jwt.sign(
      { userId: user.UserId, roleId: user.RoleId, email: user.Email },
      process.env.JWT_SECRET || 'secret_key',
      { expiresIn: '24h' }
    );

    return res.json({
      token,
      user: { id: user.UserId, email: user.Email, fullName: user.FullName, roleId: user.RoleId }
    });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка входа' });
  }
});

router.get('/auth/me', authenticate, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('userId', sql.Int, req.user.userId).query(`
      SELECT UserId, Email, FullName, Phone, RoleId, LoyaltyPoints, IsActive, CreatedAt
      FROM Users WHERE UserId = @userId
    `);
    if (!result.recordset[0]) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    return res.json(result.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось загрузить профиль' });
  }
});

router.put('/client/profile', authenticate, clientOnly, async (req, res) => {
  const { fullName, phone, email, password } = req.body;
  const fullNameProvided = Object.prototype.hasOwnProperty.call(req.body || {}, 'fullName');
  const phoneProvided = Object.prototype.hasOwnProperty.call(req.body || {}, 'phone');
  const emailProvided = Object.prototype.hasOwnProperty.call(req.body || {}, 'email');
  const passwordProvided = Object.prototype.hasOwnProperty.call(req.body || {}, 'password');
  try {
    const pool = await getPool();
    let normalizedFullName = null;
    if (fullNameProvided) {
      const fn = validateFullNameRu(fullName);
      if (!fn.ok) {
        return res.status(400).json({ error: fn.error });
      }
      normalizedFullName = fn.value;
    }
    if (emailProvided && !String(email || '').trim()) {
      return res.status(400).json({ error: 'Email не может быть пустым' });
    }
    if (phoneProvided && String(phone || '').trim() && !isValidPhoneBY(phone)) {
      return res.status(400).json({ error: 'Телефон: укажите полный номер в формате +375 (__) ___-__-__' });
    }
    if (passwordProvided && String(password || '').length > 0 && String(password || '').length < 6) {
      return res.status(400).json({ error: 'Пароль не короче 6 символов' });
    }

    if (emailProvided) {
      const existing = await pool.request()
        .input('email', sql.NVarChar, String(email || '').trim())
        .input('userId', sql.Int, req.user.userId)
        .query('SELECT UserId FROM Users WHERE Email = @email AND UserId <> @userId');
      if (existing.recordset.length > 0) {
        return res.status(409).json({ error: 'Этот email уже занят' });
      }
    }

    const passwordHash = (passwordProvided && String(password || '').length > 0)
      ? await bcrypt.hash(String(password), 10)
      : null;

    await pool.request()
      .input('userId', sql.Int, req.user.userId)
      .input('fullName', sql.NVarChar, fullNameProvided ? normalizedFullName : null)
      .input('phone', sql.NVarChar, phoneProvided ? (String(phone || '').trim() || null) : null)
      .input('email', sql.NVarChar, email || null)
      .input('passwordHash', sql.NVarChar, passwordHash || null)
      .input('fullNameProvided', sql.Bit, fullNameProvided)
      .input('phoneProvided', sql.Bit, phoneProvided)
      .input('emailProvided', sql.Bit, emailProvided)
      .input('passwordProvided', sql.Bit, passwordProvided && Boolean(passwordHash))
      .query(`
        UPDATE Users
        SET FullName = CASE WHEN @fullNameProvided = 1 THEN @fullName ELSE FullName END,
            Phone = CASE WHEN @phoneProvided = 1 THEN @phone ELSE Phone END,
            Email = CASE WHEN @emailProvided = 1 THEN @email ELSE Email END,
            PasswordHash = CASE WHEN @passwordProvided = 1 THEN @passwordHash ELSE PasswordHash END
        WHERE UserId = @userId
      `);
    res.json({ message: 'Профиль обновлён' });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось обновить профиль' });
  }
});

router.get('/client/pets/:petId/special-needs-hints', authenticate, clientOnly, async (req, res) => {
  try {
    const petId = Number(req.params.petId);
    if (!Number.isFinite(petId) || petId <= 0) {
      return res.status(400).json({ error: 'Некорректный идентификатор питомца' });
    }
    const pool = await getPool();
    const row = await pool.request()
      .input('petId', sql.Int, petId)
      .input('ownerId', sql.Int, req.user.userId)
      .query(`
        SELECT COALESCE(br.BreedName, p.Breed) AS BreedLabel, pt.TypeName
        FROM Pets p
        INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
        LEFT JOIN Breeds br ON br.BreedId = p.BreedId
        WHERE p.PetId = @petId AND p.OwnerId = @ownerId
      `);
    if (!row.recordset[0]) {
      return res.status(404).json({ error: 'Питомец не найден' });
    }
    const { BreedLabel, TypeName } = row.recordset[0];
    const staticHints = getStaticHints(BreedLabel, TypeName);
    const llmHints = await augmentHintsWithOptionalLlm(BreedLabel, TypeName);
    res.json({ hints: combineSpecialNeedsHints(staticHints, llmHints) });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось получить подсказки' });
  }
});

router.get('/meta/special-needs-hints', authenticate, clientOnly, async (req, res) => {
  try {
    const petTypeId = Number(req.query.petTypeId || 0);
    const breedLabel = String(req.query.breedLabel || '').trim();
    const pool = await getPool();
    let typeName = '';
    if (petTypeId > 0) {
      const tr = await pool.request()
        .input('id', sql.Int, petTypeId)
        .query('SELECT TypeName FROM PetTypes WHERE PetTypeId = @id');
      typeName = tr.recordset[0]?.TypeName || '';
    }
    const staticHints = getStaticHints(breedLabel, typeName);
    const llmHints = await augmentHintsWithOptionalLlm(breedLabel, typeName);
    res.json({ hints: combineSpecialNeedsHints(staticHints, llmHints) });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось получить подсказки' });
  }
});

router.get('/meta/breed-typical-stats', authenticate, clientOnly, async (req, res) => {
  try {
    const petTypeId = Number(req.query.petTypeId || 0);
    const breedLabel = String(req.query.breedLabel || '').trim();
    if (!breedLabel) {
      return res.json({
        typicalWeightKg: null,
        typicalLifespanYears: null,
        suggestedSizeCategory: null,
        sizeCategoryLabelRu: null,
        source: 'empty'
      });
    }
    const pool = await getPool();
    let typeName = '';
    if (petTypeId > 0) {
      const tr = await pool.request()
        .input('id', sql.Int, petTypeId)
        .query('SELECT TypeName FROM PetTypes WHERE PetTypeId = @id');
      typeName = tr.recordset[0]?.TypeName || '';
    }
    const stats = await getBreedTypicalStats(breedLabel, typeName);
    res.json({
      ...stats,
      sizeCategoryLabelRu: sizeCategoryLabelRu(stats.suggestedSizeCategory)
    });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось получить справку по породе' });
  }
});

router.get('/client/pets', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('ownerId', sql.Int, req.user.userId).query(`
      SELECT p.PetId, p.OwnerId, p.PetName, p.PetTypeId, p.BreedId, p.BirthDate, p.Weight, p.WeightMeasuredAt, p.SpecialNeeds, p.FeedingSchedule, p.SizeCategory,
             COALESCE(br.BreedName, p.Breed) AS Breed,
             pt.TypeName, f.FilePath AS PhotoUrl
      FROM Pets p
      INNER JOIN PetTypes pt ON p.PetTypeId = pt.PetTypeId
      LEFT JOIN Breeds br ON br.BreedId = p.BreedId
      LEFT JOIN Files f ON f.EntityType = 'Pet' AND f.EntityId = p.PetId AND f.IsMain = 1 AND f.DeletedAt IS NULL
      WHERE p.OwnerId = @ownerId
      ORDER BY p.PetId DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить питомцев' });
  }
});

router.post('/client/pets', authenticate, clientOnly, async (req, res) => {
  const {
    petName, petTypeId, breedId, breedCustom, birthDate, weight, weightMeasuredAt, specialNeeds, feedingSchedule
  } = req.body;
  if (!petName || !petTypeId) {
    return res.status(400).json({ error: 'Укажите имя питомца и тип' });
  }

  try {
    const pool = await getPool();
    const resolved = await resolvePetBreedInput(pool, req.body, Number(petTypeId));
    if (!resolved.ok) {
      return res.status(400).json({ error: resolved.error });
    }
    const weightVal = parseWeightKgInput(weight);
    const wmCheck = validateWeightMeasuredDateInput(weightMeasuredAt);
    if (!wmCheck.ok) {
      return res.status(400).json({ error: wmCheck.error });
    }
    const wMeasured = resolveWeightMeasuredAt(weight, weightMeasuredAt);
    const typeRow = await pool.request()
      .input('id', sql.Int, Number(petTypeId))
      .query('SELECT TypeName FROM PetTypes WHERE PetTypeId = @id');
    const petSizeCat = inferSizeCategory({
      typeName: typeRow.recordset[0]?.TypeName,
      weightKg: Number.isFinite(weightVal) ? weightVal : null,
      breedLabel: resolved.breedName
    });

    const insertResult = await pool.request()
      .input('ownerId', sql.Int, req.user.userId)
      .input('petName', sql.NVarChar, petName)
      .input('petTypeId', sql.Int, petTypeId)
      .input('breedId', sql.Int, resolved.breedId)
      .input('breedName', sql.NVarChar, resolved.breedName)
      .input('birthDate', sql.Date, birthDate || null)
      .input('weight', sql.Decimal(9, 3), Number.isFinite(weightVal) ? weightVal : null)
      .input('weightMeasuredAt', sql.Date, wMeasured)
      .input('specialNeeds', sql.NVarChar(sql.MAX), specialNeeds || null)
      .input('feedingSchedule', sql.NVarChar(500), feedingSchedule || null)
      .input('sizeCategory', sql.NVarChar(20), petSizeCat)
      .query(`
        INSERT INTO Pets (OwnerId, PetName, PetTypeId, BreedId, Breed, BirthDate, Weight, WeightMeasuredAt, SpecialNeeds, FeedingSchedule, SizeCategory)
        OUTPUT INSERTED.PetId
        VALUES (@ownerId, @petName, @petTypeId, @breedId, @breedName, @birthDate, @weight, @weightMeasuredAt, @specialNeeds, @feedingSchedule, @sizeCategory)
      `);

    const newPetId = insertResult.recordset[0]?.PetId;
    res.status(201).json({ message: 'Питомец добавлен', petId: newPetId });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось создать питомца' });
  }
});

router.put('/client/pets/:petId', authenticate, clientOnly, async (req, res) => {
  const {
    petName, petTypeId, breedId, breedCustom, birthDate, weight, weightMeasuredAt, specialNeeds, feedingSchedule
  } = req.body;
  try {
    const pool = await getPool();
    const petId = Number(req.params.petId);
    const cur = await pool.request()
      .input('petId', sql.Int, petId)
      .input('ownerId', sql.Int, req.user.userId)
      .query('SELECT PetTypeId, BreedId, Breed FROM Pets WHERE PetId = @petId AND OwnerId = @ownerId');
    if (!cur.recordset[0]) {
      return res.status(404).json({ error: 'Питомец не найден' });
    }
    const row0 = cur.recordset[0];
    const effectiveTypeId = Number(petTypeId || row0.PetTypeId);
    const breedProvided =
      Object.prototype.hasOwnProperty.call(req.body || {}, 'breedId') ||
      Object.prototype.hasOwnProperty.call(req.body || {}, 'breedCustom');

    let nextBreedId = row0.BreedId ?? null;
    let nextBreedName = row0.Breed ?? null;

    const typeChanged = Boolean(petTypeId) && Number(petTypeId) !== Number(row0.PetTypeId);

    if (breedProvided) {
      const resolved = await resolvePetBreedInput(pool, req.body, effectiveTypeId);
      if (!resolved.ok) {
        return res.status(400).json({ error: resolved.error });
      }
      nextBreedId = resolved.breedId;
      nextBreedName = resolved.breedName;
    } else if (typeChanged && row0.BreedId != null) {
      const chk = await resolveBreedForPet(pool, row0.BreedId, effectiveTypeId);
      if (!chk.ok) {
        return res.status(400).json({ error: 'Для нового типа питомца укажите породу заново' });
      }
      nextBreedId = chk.breedId;
      nextBreedName = chk.breedName;
    }

    const breedUpdate = breedProvided || (typeChanged && row0.BreedId != null);

    const weightVal = parseWeightKgInput(weight);
    const finiteWeight = Number.isFinite(weightVal) ? weightVal : null;
    const wmCheck = validateWeightMeasuredDateInput(weightMeasuredAt);
    if (!wmCheck.ok) {
      return res.status(400).json({ error: wmCheck.error });
    }
    const wMeasured = finiteWeight != null
      ? resolveWeightMeasuredAt(weight, weightMeasuredAt)
      : null;

    const effTypeRow = await pool.request()
      .input('id', sql.Int, effectiveTypeId)
      .query('SELECT TypeName FROM PetTypes WHERE PetTypeId = @id');
    const nextSizeCat = inferSizeCategory({
      typeName: effTypeRow.recordset[0]?.TypeName,
      weightKg: finiteWeight,
      breedLabel: nextBreedName
    });

    const result = await pool.request()
      .input('petId', sql.Int, petId)
      .input('ownerId', sql.Int, req.user.userId)
      .input('petName', sql.NVarChar, petName || null)
      .input('petTypeId', sql.Int, petTypeId || null)
      .input('breedId', sql.Int, nextBreedId)
      .input('breedName', sql.NVarChar, nextBreedName)
      .input('birthDate', sql.Date, birthDate || null)
      .input('weight', sql.Decimal(9, 3), finiteWeight)
      .input('weightMeasuredAt', sql.Date, wMeasured)
      .input('specialNeeds', sql.NVarChar(sql.MAX), specialNeeds || null)
      .input('feedingSchedule', sql.NVarChar(500), feedingSchedule || null)
      .input('breedUpdate', sql.Bit, breedUpdate ? 1 : 0)
      .input('sizeCategory', sql.NVarChar(20), nextSizeCat)
      .query(`
        UPDATE Pets
        SET PetName = COALESCE(@petName, PetName),
            PetTypeId = COALESCE(@petTypeId, PetTypeId),
            BreedId = CASE WHEN @breedUpdate = 1 THEN @breedId ELSE BreedId END,
            Breed = CASE WHEN @breedUpdate = 1 THEN @breedName ELSE Breed END,
            BirthDate = @birthDate,
            Weight = @weight,
            WeightMeasuredAt = @weightMeasuredAt,
            SpecialNeeds = @specialNeeds,
            FeedingSchedule = @feedingSchedule,
            SizeCategory = @sizeCategory
        WHERE PetId = @petId AND OwnerId = @ownerId
      `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Питомец не найден' });
    }
    res.json({ message: 'Данные питомца обновлены' });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось обновить данные питомца' });
  }
});

router.delete('/client/pets/:petId', authenticate, clientOnly, async (req, res) => {
  const petId = Number(req.params.petId);
  const ownerId = req.user.userId;
  const pool = await getPool();

  /** Брони, из‑за которых нельзя удалить питомца: ожидает, завершено официально, подтверждено с будущим/текущим периодом или гость ещё не выписан */
  const blockingBookingsSql = `
    SELECT COUNT(*) AS c FROM Bookings
    WHERE PetId = @petId AND ClientId = @ownerId
      AND (
        StatusId = 1
        OR StatusId = 4
        OR (
          StatusId = 2 AND (
            CheckOutDate >= CAST(GETDATE() AS DATE)
            OR (ActualCheckInAt IS NOT NULL AND ActualCheckOutAt IS NULL)
          )
        )
      )
  `;

  try {
    const own = await pool.request()
      .input('petId', sql.Int, petId)
      .input('ownerId', sql.Int, ownerId)
      .query('SELECT PetId FROM Pets WHERE PetId = @petId AND OwnerId = @ownerId');
    if (!own.recordset[0]) {
      return res.status(404).json({ error: 'Питомец не найден' });
    }

    const active = await pool.request()
      .input('petId', sql.Int, petId)
      .input('ownerId', sql.Int, ownerId)
      .query(blockingBookingsSql);
    if (Number(active.recordset[0]?.c || 0) > 0) {
      return res.status(409).json({
        error: 'Нельзя удалить питомца: есть активные или завершённые бронирования. Отмените ожидающие/подтверждённые будущие брони, дождитесь выезда по текущей брони либо оставьте питомца в истории после официально завершённого проживания.'
      });
    }

    const transaction = new sql.Transaction(pool);
    try {
      await transaction.begin();
      const removableWhere = `
        PetId = @petId AND ClientId = @ownerId
          AND (
            StatusId = 3
            OR (
              StatusId = 2
              AND CheckOutDate < CAST(GETDATE() AS DATE)
              AND NOT (ActualCheckInAt IS NOT NULL AND ActualCheckOutAt IS NULL)
            )
          )
      `.replace(/\s+/g, ' ').trim();

      const delBookingServices = new sql.Request(transaction)
        .input('petId', sql.Int, petId)
        .input('ownerId', sql.Int, ownerId)
        .query(`DELETE FROM BookingServices WHERE BookingId IN (SELECT BookingId FROM Bookings WHERE ${removableWhere})`);
      await delBookingServices;

      await new sql.Request(transaction)
        .input('petId', sql.Int, petId)
        .input('ownerId', sql.Int, ownerId)
        .query(`DELETE FROM Reviews WHERE BookingId IN (SELECT BookingId FROM Bookings WHERE ${removableWhere})`);

      await new sql.Request(transaction)
        .input('petId', sql.Int, petId)
        .input('ownerId', sql.Int, ownerId)
        .query(`DELETE FROM CareRecords WHERE BookingId IN (SELECT BookingId FROM Bookings WHERE ${removableWhere})`);

      await new sql.Request(transaction)
        .input('petId', sql.Int, petId)
        .input('ownerId', sql.Int, ownerId)
        .query(`DELETE FROM Bookings WHERE ${removableWhere}`);

      const result = await new sql.Request(transaction)
        .input('petId', sql.Int, petId)
        .input('ownerId', sql.Int, ownerId)
        .query('DELETE FROM Pets WHERE PetId = @petId AND OwnerId = @ownerId');

      if (!result.rowsAffected[0]) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Питомец не найден' });
      }
      await transaction.commit();
    } catch (inner) {
      if (transaction._aborted === false) {
        await transaction.rollback();
      }
      throw inner;
    }

    res.json({ message: 'Питомец удалён' });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось удалить питомца' });
  }
});

router.post('/client/bookings/search', authenticate, clientOnly, async (req, res) => {
  const { checkInDate, checkOutDate, petTypeId, breed, weight, specialNeeds, ageYears } = req.body;
  if (!checkInDate || !checkOutDate) {
    return res.status(400).json({ error: 'Укажите даты заезда и выезда' });
  }
  if (new Date(checkInDate) >= new Date(checkOutDate)) {
    return res.status(400).json({ error: 'Дата выезда должна быть позже даты заезда' });
  }

  try {
    const pool = await getPool();
    const typeRow = await pool.request()
      .input('id', sql.Int, petTypeId || 1)
      .query('SELECT TypeName FROM PetTypes WHERE PetTypeId = @id');
    const searchTypeName = typeRow.recordset[0]?.TypeName || '';
    const weightKg = parseWeightKgInput(weight);
    const sizeCat = inferSizeCategory({
      typeName: searchTypeName,
      weightKg,
      breedLabel: breed || ''
    });

    const availableRooms = await pool.request()
      .input('checkInDate', sql.Date, checkInDate)
      .input('checkOutDate', sql.Date, checkOutDate)
      .input('petTypeId', sql.Int, petTypeId || 1)
      .input('sizeCat', sql.NVarChar(20), sizeCat)
      .query(`
        SELECT r.RoomId, r.RoomNumber, r.PricePerNight, r.MaxPets, r.Purpose, r.SizeCategory, rt.TypeName,
               COUNT(b.BookingId) AS OccupiedCount
        FROM Rooms r
        INNER JOIN RoomTypes rt ON r.RoomTypeId = rt.RoomTypeId
        LEFT JOIN Bookings b
          ON b.RoomId = r.RoomId
          AND b.StatusId IN (1, 2)
          AND b.CheckInDate < @checkOutDate
          AND b.CheckOutDate > @checkInDate
        LEFT JOIN Pets bp ON bp.PetId = b.PetId
        WHERE r.IsActive = 1
          AND (rt.TypeName IN (N'Люкс', N'VIP') OR r.SizeCategory = @sizeCat)
          AND (r.AllowedPetTypeId IS NULL OR r.AllowedPetTypeId = @petTypeId)
        GROUP BY r.RoomId, r.RoomNumber, r.PricePerNight, r.MaxPets, r.Purpose, r.SizeCategory, rt.TypeName, r.AllowedPetTypeId
        HAVING COUNT(b.BookingId) < r.MaxPets
           AND SUM(CASE WHEN b.BookingId IS NOT NULL AND bp.PetTypeId <> @petTypeId THEN 1 ELSE 0 END) = 0
           AND (
             MAX(CASE WHEN rt.TypeName IN (N'Люкс', N'VIP') THEN 1 ELSE 0 END) = 1
             OR SUM(CASE WHEN b.BookingId IS NOT NULL AND bp.PetTypeId = @petTypeId AND bp.SizeCategory IS NOT NULL AND bp.SizeCategory <> @sizeCat THEN 1 ELSE 0 END) = 0
           )
      `);

    if (availableRooms.recordset.length === 0) {
      const nights = stayNightsCount(checkInDate, checkOutDate);
      let lostRev = null;
      try {
        const avgN = await averageNightPriceForStayEstimate(pool, sizeCat, petTypeId || 1);
        if (avgN != null) {
          lostRev = Math.round(nights * avgN * 100) / 100;
        }
      } catch (_) {
        lostRev = null;
      }

      const breedStr = breed != null ? String(breed).trim() : '';
      await pool.request()
        .input('email', sql.NVarChar, req.user.email)
        .input('petTypeId', sql.Int, petTypeId || 1)
        .input('checkInDate', sql.Date, checkInDate)
        .input('checkOutDate', sql.Date, checkOutDate)
        .input('notes', sql.NVarChar(sql.MAX), JSON.stringify({
          breed: breedStr || null,
          weight: weightKg,
          sizeCategory: sizeCat,
          specialNeeds: specialNeeds || null,
          ageYears: ageYears || null
        }))
        .input('sizeCat', sql.NVarChar(20), sizeCat)
        .input('breedLabel', sql.NVarChar(200), breedStr || null)
        .input('weightKg', sql.Decimal(9, 3), weightKg)
        .input('lostRev', sql.Decimal(12, 2), lostRev)
        .query(`
          INSERT INTO UnfulfilledRequests (UserEmail, PetTypeId, DesiredCheckInDate, DesiredCheckOutDate, Notes,
            SizeCategory, BreedLabel, WeightKg, LostRevenueEstimate)
          VALUES (@email, @petTypeId, @checkInDate, @checkOutDate, @notes,
            @sizeCat, @breedLabel, @weightKg, @lostRev)
        `);

      const alternatives = await pool.request()
        .input('checkInDate', sql.Date, checkInDate)
        .input('checkOutDate', sql.Date, checkOutDate)
        .input('sizeCat', sql.NVarChar(20), sizeCat)
        .input('petTypeId', sql.Int, petTypeId || 1)
        .query(`
          SELECT TOP 8 b.RoomId, r.RoomNumber,
            DATEADD(DAY, 1, b.CheckOutDate) AS SuggestedCheckIn,
            DATEADD(DAY, DATEDIFF(DAY, @checkInDate, @checkOutDate) + 1, b.CheckOutDate) AS SuggestedCheckOut,
            rt.TypeName, r.PricePerNight, r.SizeCategory, r.Purpose, r.MaxPets
          FROM Bookings b
          INNER JOIN Rooms r ON r.RoomId = b.RoomId
          INNER JOIN RoomTypes rt ON r.RoomTypeId = rt.RoomTypeId
          WHERE b.StatusId IN (1, 2)
            AND r.IsActive = 1
            AND (rt.TypeName IN (N'Люкс', N'VIP') OR r.SizeCategory = @sizeCat)
            AND (r.AllowedPetTypeId IS NULL OR r.AllowedPetTypeId = @petTypeId)
          ORDER BY b.CheckOutDate ASC
        `);

      return res.json({
        availableRooms: [],
        alternatives: alternatives.recordset,
        appliedSizeCategory: sizeCat,
        appliedSizeCategoryRu: sizeCategoryLabelRu(sizeCat)
      });
    }

    return res.json({
      availableRooms: availableRooms.recordset,
      alternatives: [],
      appliedSizeCategory: sizeCat,
      appliedSizeCategoryRu: sizeCategoryLabelRu(sizeCat)
    });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка поиска доступных мест' });
  }
});

router.post('/client/bookings', authenticate, clientOnly, async (req, res) => {
  const { petId, roomId, checkInDate, checkOutDate, specialRequests } = req.body;
  const ackRaw = req.body.vaccinationDocsAcknowledged;
  const vaccinationDocsAcknowledged = ackRaw === true || ackRaw === 'true' || ackRaw === 1 || ackRaw === '1';
  if (!vaccinationDocsAcknowledged) {
    return res.status(400).json({ error: 'Подтвердите, что при заселении питомца будут предъявлены документы о прививках (ветпаспорт и записи о прививках)' });
  }
  if (!petId || !roomId || !checkInDate || !checkOutDate) {
    return res.status(400).json({ error: 'Не заполнены обязательные поля бронирования' });
  }
  if (new Date(checkInDate) >= new Date(checkOutDate)) {
    return res.status(400).json({ error: 'Дата выезда должна быть позже даты заезда' });
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (String(checkInDate).slice(0, 10) < todayStr) {
    return res.status(400).json({ error: 'Дата заезда не может быть в прошлом' });
  }

  const transaction = new sql.Transaction(await getPool());
  try {
    await transaction.begin();
    const bookingReq = new sql.Request(transaction);
    const bookingNo = bookingNumber();

    const petResult = await bookingReq
      .input('petId', sql.Int, petId)
      .input('ownerId', sql.Int, req.user.userId)
      .query(`
        SELECT p.PetId, p.PetTypeId, p.Weight, p.SizeCategory,
               pt.TypeName,
               COALESCE(br.BreedName, p.Breed) AS BreedLabel
        FROM Pets p
        INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
        LEFT JOIN Breeds br ON br.BreedId = p.BreedId
        WHERE p.PetId = @petId AND p.OwnerId = @ownerId
      `);
    if (!petResult.recordset[0]) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Питомец не найден или не принадлежит вам' });
    }
    const petRow = petResult.recordset[0];
    const petTypeId = Number(petRow.PetTypeId);
    const newPetSizeCat = petRow.SizeCategory || inferSizeCategory({
      typeName: petRow.TypeName,
      weightKg: petRow.Weight,
      breedLabel: petRow.BreedLabel
    });

    const petOverlap = await new sql.Request(transaction)
      .input('petId', sql.Int, petId)
      .input('checkInDate', sql.Date, checkInDate)
      .input('checkOutDate', sql.Date, checkOutDate)
      .query(`
        SELECT TOP 1 BookingId
        FROM Bookings
        WHERE PetId = @petId
          AND StatusId IN (1, 2)
          AND CheckInDate < @checkOutDate
          AND CheckOutDate > @checkInDate
      `);
    if (petOverlap.recordset[0]) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Этот питомец уже забронирован на пересекающийся период' });
    }

    const roomPriceResult = await bookingReq.input('roomId', sql.Int, roomId).query(`
      SELECT r.PricePerNight, r.MaxPets, r.SizeCategory, r.AllowedPetTypeId, rt.TypeName AS RoomTypeName
      FROM Rooms r
      INNER JOIN RoomTypes rt ON rt.RoomTypeId = r.RoomTypeId
      WHERE r.RoomId = @roomId AND r.IsActive = 1
    `);
    if (!roomPriceResult.recordset[0]) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Номер не найден' });
    }
    const roomRow = roomPriceResult.recordset[0];
    const roomSizeCat = String(roomRow.SizeCategory || 'Medium');
    const roomTypeName = String(roomRow.RoomTypeName || '');
    const relaxSizeForLuxVip = isLuxOrVipRoomTypeName(roomTypeName);
    const roomAllowedPetTypeId = roomRow.AllowedPetTypeId;
    if (roomAllowedPetTypeId != null && Number(roomAllowedPetTypeId) !== petTypeId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Этот номер не предназначен для выбранного вида животного' });
    }
    if (!relaxSizeForLuxVip && roomSizeCat !== newPetSizeCat) {
      await transaction.rollback();
      return res.status(400).json({
        error: `Этот номер рассчитан на размещение питомцев категории «${sizeCategoryLabelRu(roomSizeCat)}», а ваш питомец по данным карточки относится к «${sizeCategoryLabelRu(newPetSizeCat)}». Выберите другой номер.`
      });
    }
    const maxPets = Number(roomRow.MaxPets);

    const overlapResult = await new sql.Request(transaction)
      .input('roomId', sql.Int, roomId)
      .input('checkInDate', sql.Date, checkInDate)
      .input('checkOutDate', sql.Date, checkOutDate)
      .query(`
        SELECT b.BookingId, p.PetTypeId, p.Weight, p.SizeCategory,
               pt.TypeName, COALESCE(br.BreedName, p.Breed) AS BreedLabel
        FROM Bookings b
        INNER JOIN Pets p ON p.PetId = b.PetId
        INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
        LEFT JOIN Breeds br ON br.BreedId = p.BreedId
        WHERE b.RoomId = @roomId
          AND b.StatusId IN (1, 2)
          AND b.CheckInDate < @checkOutDate
          AND b.CheckOutDate > @checkInDate
      `);
    const overlaps = overlapResult.recordset;
    if (overlaps.length >= maxPets) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Превышена вместимость номера на выбранные даты' });
    }
    const hasDifferentType = overlaps.some((x) => Number(x.PetTypeId) !== petTypeId);
    if (hasDifferentType) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Нельзя размещать разные виды животных в одном номере на пересекающиеся даты' });
    }
    const sizeConflict = !relaxSizeForLuxVip && overlaps.some((x) => {
      if (Number(x.PetTypeId) !== petTypeId) return false;
      const oCat = x.SizeCategory || inferSizeCategory({
        typeName: x.TypeName,
        weightKg: x.Weight,
        breedLabel: x.BreedLabel
      });
      return oCat !== newPetSizeCat;
    });
    if (sizeConflict) {
      await transaction.rollback();
      return res.status(400).json({
        error: 'В этом номере на выбранные даты уже есть питомец другого размера (например, мелкий и крупный не соседствуют). Выберите другой номер или даты.'
      });
    }

    const pricePerNight = Number(roomRow.PricePerNight);
    const nights = Math.max(1, Math.ceil((new Date(checkOutDate) - new Date(checkInDate)) / 86400000));
    let totalPrice = pricePerNight * nights;

    const rawServices = Array.isArray(req.body.services) ? req.body.services : [];
    const qtyByService = new Map();
    for (const item of rawServices) {
      const sid = Number(item?.serviceId);
      if (!Number.isFinite(sid) || sid <= 0) {
        if (item && item.serviceId != null && item.serviceId !== '') {
          await transaction.rollback();
          return res.status(400).json({ error: 'Некорректный идентификатор дополнительной услуги' });
        }
        continue;
      }
      const q = Math.max(1, Math.floor(Number(item?.quantity)) || 1);
      qtyByService.set(sid, (qtyByService.get(sid) || 0) + q);
    }
    const resolvedServiceLines = [];
    for (const [serviceId, qty] of qtyByService.entries()) {
      const servicePriceResult = await new sql.Request(transaction)
        .input('serviceId', sql.Int, serviceId)
        .query('SELECT Price FROM Services WHERE ServiceId = @serviceId AND IsActive = 1 AND IsBookingExtra = 1');
      const price = servicePriceResult.recordset[0]?.Price;
      if (!price) {
        await transaction.rollback();
        return res.status(400).json({ error: 'Указана недопустимая или недоступная дополнительная услуга' });
      }
      resolvedServiceLines.push({ serviceId, qty, price: Number(price) });
    }
    for (const line of resolvedServiceLines) {
      totalPrice += line.price * line.qty;
    }

    const bookingInsert = await new sql.Request(transaction)
      .input('bookingNumber', sql.NVarChar, bookingNo)
      .input('clientId', sql.Int, req.user.userId)
      .input('petId', sql.Int, petId)
      .input('roomId', sql.Int, roomId)
      .input('checkInDate', sql.Date, checkInDate)
      .input('checkOutDate', sql.Date, checkOutDate)
      .input('specialRequests', sql.NVarChar(sql.MAX), specialRequests || null)
      .input('statusId', sql.Int, 1)
      .input('vaccinationDocsAcknowledged', sql.Bit, 1)
      .query(`
        INSERT INTO Bookings (BookingNumber, ClientId, PetId, RoomId, CheckInDate, CheckOutDate, StatusId, SpecialRequests, VaccinationDocsAcknowledged)
        OUTPUT INSERTED.BookingId
        VALUES (@bookingNumber, @clientId, @petId, @roomId, @checkInDate, @checkOutDate, @statusId, @specialRequests, @vaccinationDocsAcknowledged)
      `);

    const bookingId = bookingInsert.recordset[0].BookingId;

    for (const line of resolvedServiceLines) {
      await new sql.Request(transaction)
        .input('bookingId', sql.Int, bookingId)
        .input('serviceId', sql.Int, line.serviceId)
        .input('quantity', sql.Int, line.qty)
        .input('priceAtBooking', sql.Decimal(10, 2), line.price)
        .query(`
          INSERT INTO BookingServices (BookingId, ServiceId, Quantity, PriceAtBooking)
          VALUES (@bookingId, @serviceId, @quantity, @priceAtBooking)
        `);
    }

    await new sql.Request(transaction)
      .input('bookingId', sql.Int, bookingId)
      .input('totalPrice', sql.Decimal(10, 2), totalPrice)
      .query('UPDATE Bookings SET TotalPrice = @totalPrice WHERE BookingId = @bookingId');

    await transaction.commit();
    return res.status(201).json({ message: 'Бронирование создано', bookingId, bookingNumber: bookingNo, totalPrice });
  } catch (error) {
    if (transaction._aborted === false) {
      await transaction.rollback();
    }
    return res.status(500).json({ error: 'Ошибка создания бронирования' });
  }
});

router.get('/client/bookings', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('clientId', sql.Int, req.user.userId).query(`
      SELECT b.BookingId, b.BookingNumber, b.CheckInDate, b.CheckOutDate, b.TotalPrice, b.CreatedAt, b.IsPaid,
             b.VaccinationDocsAcknowledged,
             bs.StatusName, r.RoomNumber, p.PetName
      FROM Bookings b
      INNER JOIN BookingStatuses bs ON b.StatusId = bs.StatusId
      INNER JOIN Rooms r ON b.RoomId = r.RoomId
      INNER JOIN Pets p ON b.PetId = p.PetId
      WHERE b.ClientId = @clientId
      ORDER BY
        CASE b.StatusId WHEN 4 THEN 0 WHEN 2 THEN 1 WHEN 1 THEN 2 WHEN 3 THEN 3 ELSE 4 END,
        b.CreatedAt DESC,
        b.BookingId DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить бронирования' });
  }
});

router.get('/client/bookings/completed', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('clientId', sql.Int, req.user.userId).query(`
      SELECT b.BookingId, b.BookingNumber, b.CheckInDate, b.CheckOutDate, r.RoomNumber, p.PetName
      FROM Bookings b
      INNER JOIN Rooms r ON r.RoomId = b.RoomId
      INNER JOIN Pets p ON p.PetId = b.PetId
      WHERE b.ClientId = @clientId AND b.StatusId = 4
      ORDER BY b.CheckInDate DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить завершенные бронирования' });
  }
});

router.patch('/client/bookings/:bookingId/cancel', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('bookingId', sql.Int, Number(req.params.bookingId))
      .input('clientId', sql.Int, req.user.userId)
      .query(`
        UPDATE Bookings
        SET StatusId = 3
        WHERE BookingId = @bookingId AND ClientId = @clientId AND StatusId IN (1, 2)
      `);
    if (!result.rowsAffected[0]) {
      return res.status(400).json({ error: 'Это бронирование нельзя отменить (возможно, оно уже отменено или завершено)' });
    }
    return res.json({ message: 'Бронирование отменено' });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка при отмене бронирования' });
  }
});

router.post('/client/reviews', authenticate, clientOnly, async (req, res) => {
  const { bookingId, rating, comment } = req.body;
  if (!bookingId || !rating) {
    return res.status(400).json({ error: 'Нужно выбрать бронирование и указать оценку' });
  }
  try {
    const pool = await getPool();
    const bookingCheck = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('clientId', sql.Int, req.user.userId)
      .query('SELECT BookingId FROM Bookings WHERE BookingId = @bookingId AND ClientId = @clientId AND StatusId = 4');
    if (!bookingCheck.recordset[0]) {
      return res.status(400).json({ error: 'Отзыв можно оставить только по вашему завершенному бронированию' });
    }

    await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('rating', sql.Int, rating)
      .input('comment', sql.NVarChar(sql.MAX), comment || null)
      .query(`
        INSERT INTO Reviews (BookingId, Rating, Comment)
        VALUES (@bookingId, @rating, @comment)
      `);
    res.status(201).json({ message: 'Отзыв сохранен' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка сохранения отзыва' });
  }
});

router.get('/client/reviews', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('clientId', sql.Int, req.user.userId).query(`
      SELECT rv.ReviewId, rv.BookingId, rv.Rating, rv.Comment, rv.CreatedAt, rv.AdminReply, b.BookingNumber
      FROM Reviews rv
      INNER JOIN Bookings b ON b.BookingId = rv.BookingId
      WHERE b.ClientId = @clientId
      ORDER BY rv.CreatedAt DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить отзывы' });
  }
});

router.put('/client/reviews/:reviewId', authenticate, clientOnly, async (req, res) => {
  const { rating, comment } = req.body;
  if (!rating) {
    return res.status(400).json({ error: 'Нужно указать оценку' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('reviewId', sql.Int, Number(req.params.reviewId))
      .input('clientId', sql.Int, req.user.userId)
      .input('rating', sql.Int, rating)
      .input('comment', sql.NVarChar(sql.MAX), comment || null)
      .query(`
        UPDATE rv
        SET rv.Rating = @rating, rv.Comment = @comment
        FROM Reviews rv
        INNER JOIN Bookings b ON b.BookingId = rv.BookingId
        WHERE rv.ReviewId = @reviewId AND b.ClientId = @clientId
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Отзыв не найден' });
    }
    res.json({ message: 'Отзыв обновлен' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления отзыва' });
  }
});

router.delete('/client/reviews/:reviewId', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('reviewId', sql.Int, Number(req.params.reviewId))
      .input('clientId', sql.Int, req.user.userId)
      .query(`
        DELETE rv
        FROM Reviews rv
        INNER JOIN Bookings b ON b.BookingId = rv.BookingId
        WHERE rv.ReviewId = @reviewId AND b.ClientId = @clientId
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Отзыв не найден' });
    }
    res.json({ message: 'Отзыв удален' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления отзыва' });
  }
});

router.get('/admin/reviews', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT rv.ReviewId, rv.BookingId, rv.Rating, rv.Comment, rv.CreatedAt,
             rv.AdminReply, rv.IsHidden, rv.ModerationNote, rv.ModerationTag,
             b.BookingNumber, p.PetName, u.FullName AS ClientName, u.Email AS ClientEmail
      FROM Reviews rv
      INNER JOIN Bookings b ON b.BookingId = rv.BookingId
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN Users u ON u.UserId = b.ClientId
      ORDER BY rv.CreatedAt DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить отзывы для модерации' });
  }
});

router.put('/admin/reviews/:reviewId/reply', authenticate, adminOnly, async (req, res) => {
  const { adminReply } = req.body;
  const reviewId = Number(req.params.reviewId);
  if (!reviewId) {
    return res.status(400).json({ error: 'Некорректный отзыв' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('reviewId', sql.Int, reviewId)
      .input('adminReply', sql.NVarChar(sql.MAX), adminReply != null ? String(adminReply) : '')
      .query(`
        UPDATE Reviews
        SET AdminReply = @adminReply
        WHERE ReviewId = @reviewId
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Отзыв не найден' });
    }
    return res.json({ message: 'Ответ к отзыву сохранён' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось сохранить ответ' });
  }
});

router.put('/admin/reviews/:reviewId/hide', authenticate, adminOnly, async (req, res) => {
  const { moderationNote, moderationTag } = req.body;
  const reviewId = Number(req.params.reviewId);
  if (!reviewId) {
    return res.status(400).json({ error: 'Некорректный отзыв' });
  }
  const tag = moderationTag === 'aggressive' ? 'aggressive' : 'spam';
  const note = moderationNote != null ? String(moderationNote).slice(0, 300) : null;
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('reviewId', sql.Int, reviewId)
      .input('note', sql.NVarChar(300), note)
      .input('tag', sql.NVarChar(40), tag)
      .query(`
        UPDATE Reviews
        SET IsHidden = 1, ModerationNote = @note, ModerationTag = @tag
        WHERE ReviewId = @reviewId
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Отзыв не найден' });
    }
    return res.json({ message: 'Отзыв скрыт с публикации' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось скрыть отзыв' });
  }
});

router.get('/client/cameras/live', authenticate, clientOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('clientId', sql.Int, req.user.userId).query(`
      SELECT b.BookingId, p.PetName, r.RoomNumber, c.StreamUrl
      FROM Bookings b
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN Rooms r ON r.RoomId = b.RoomId
      LEFT JOIN Cameras c ON c.RoomId = b.RoomId AND c.IsActive = 1
      WHERE b.ClientId = @clientId AND b.StatusId = 2
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить трансляции' });
  }
});

router.get('/files/:entityType/:entityId', authenticate, async (req, res) => {
  const entityType = normalizeEntityType(req.params.entityType);
  const entityId = Number(req.params.entityId);
  if (!entityType || !entityId) {
    return res.status(400).json({ error: 'Некорректный тип сущности или идентификатор' });
  }

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('entityType', sql.NVarChar(50), entityType)
      .input('entityId', sql.Int, entityId)
      .query(`
        SELECT FileId, FileName, FilePath, MimeType, IsMain, CreatedAt
        FROM Files
        WHERE EntityType = @entityType AND EntityId = @entityId AND DeletedAt IS NULL
        ORDER BY IsMain DESC, CreatedAt DESC
      `);
    return res.json(result.recordset);
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось загрузить файлы' });
  }
});

router.get('/admin/uploads/list', authenticate, adminOnly, async (req, res) => {
  try {
    const folder = String(req.query.folder || '').toLowerCase().trim();
    if (!ALLOWED_UPLOAD_FOLDERS.includes(folder)) {
      return res.status(400).json({ error: 'Укажите folder: users, pets, services или rooms' });
    }
    const dir = path.join(uploadsDir, folder);
    if (!fs.existsSync(dir)) {
      return res.json([]);
    }
    const names = fs.readdirSync(dir).filter((name) => {
      const ext = path.extname(name).toLowerCase();
      return ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext);
    });
    const items = names.map((fileName) => ({
      fileName,
      filePath: `/api/uploads/${folder}/${fileName}`
    }));
    items.sort((a, b) => a.fileName.localeCompare(b.fileName, 'ru'));
    return res.json(items);
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось прочитать папку загрузок' });
  }
});

router.post('/files/upload', authenticate, upload.single('file'), async (req, res) => {
  if (![ROLES.CLIENT, ROLES.ADMIN].includes(req.user.roleId)) {
    return res.status(403).json({ error: 'Недостаточно прав для загрузки файла' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'Нужно выбрать файл' });
  }
  const sub = resolveUploadSubfolder(req);
  const rel = sub ? `${sub}/${req.file.filename}` : req.file.filename;
  const filePath = `/api/uploads/${rel}`;
  return res.status(201).json({
    message: 'Файл загружен',
    filePath,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype
  });
});

router.post('/files/link', authenticate, async (req, res) => {
  const { entityType, entityId, fileName, filePath, mimeType, isMain } = req.body;
  const normalizedType = normalizeEntityType(entityType);
  const normalizedEntityId = Number(entityId);
  if (!normalizedType || !normalizedEntityId || !filePath) {
    return res.status(400).json({ error: 'Укажите entityType, entityId и filePath' });
  }

  try {
    const pool = await getPool();
    if (normalizedType === 'User' && normalizedEntityId !== req.user.userId) {
      return res.status(403).json({ error: 'Нельзя прикрепить файл к чужому пользователю' });
    }

    if (normalizedType === 'Pet') {
      const petOwnerCheck = await pool.request()
        .input('petId', sql.Int, normalizedEntityId)
        .input('ownerId', sql.Int, req.user.userId)
        .query('SELECT PetId FROM Pets WHERE PetId = @petId AND OwnerId = @ownerId');
      if (!petOwnerCheck.recordset[0]) {
        return res.status(403).json({ error: 'Нельзя прикрепить файл к этому питомцу' });
      }
    }

    if (['Service', 'Room'].includes(normalizedType) && req.user.roleId !== ROLES.ADMIN) {
      return res.status(403).json({ error: 'Только администратор может прикреплять файлы к услугам и номерам' });
    }

    const tx = new sql.Transaction(pool);
    await tx.begin();

    if (isMain) {
      await new sql.Request(tx)
        .input('entityType', sql.NVarChar(50), normalizedType)
        .input('entityId', sql.Int, normalizedEntityId)
        .query(`
          UPDATE Files
          SET IsMain = 0
          WHERE EntityType = @entityType AND EntityId = @entityId AND DeletedAt IS NULL
        `);
    }

    const inserted = await new sql.Request(tx)
      .input('entityType', sql.NVarChar(50), normalizedType)
      .input('entityId', sql.Int, normalizedEntityId)
      .input('fileName', sql.NVarChar(255), fileName || 'image')
      .input('filePath', sql.NVarChar(500), filePath)
      .input('fileSize', sql.Int, null)
      .input('mimeType', sql.NVarChar(100), mimeType || null)
      .input('isMain', sql.Bit, Boolean(isMain))
      .query(`
        INSERT INTO Files (EntityType, EntityId, FileName, FilePath, FileSize, MimeType, IsMain)
        OUTPUT INSERTED.FileId
        VALUES (@entityType, @entityId, @fileName, @filePath, @fileSize, @mimeType, @isMain)
      `);

    await tx.commit();
    return res.status(201).json({ message: 'Файл привязан', fileId: inserted.recordset[0].FileId });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось привязать файл' });
  }
});

router.get('/staff/current-guests', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT b.BookingId, b.BookingNumber, b.CheckInDate, b.CheckOutDate, bs.StatusName,
             r.RoomNumber, p.PetId, p.PetName, pt.TypeName, u.FullName AS ClientName, b.IsPaid
      FROM Bookings b
      INNER JOIN Rooms r ON r.RoomId = b.RoomId
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
      INNER JOIN BookingStatuses bs ON bs.StatusId = b.StatusId
      INNER JOIN Users u ON u.UserId = b.ClientId
      WHERE b.StatusId IN (1, 2)
        AND CAST(GETDATE() AS DATE) BETWEEN b.CheckInDate AND b.CheckOutDate
      ORDER BY b.CheckInDate, r.RoomNumber
    `);
    await mergeBookingServicesIntoRows(pool, result.recordset);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить постояльцев' });
  }
});

router.get('/staff/upcoming-guests', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT b.BookingId, b.BookingNumber, b.CheckInDate, b.CheckOutDate, bs.StatusName,
             r.RoomNumber, p.PetId, p.PetName, pt.TypeName, u.FullName AS ClientName,
             p.SpecialNeeds, p.FeedingSchedule, b.IsPaid
      FROM Bookings b
      INNER JOIN Rooms r ON r.RoomId = b.RoomId
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
      INNER JOIN BookingStatuses bs ON bs.StatusId = b.StatusId
      INNER JOIN Users u ON u.UserId = b.ClientId
      WHERE b.StatusId IN (1, 2)
        AND CAST(b.CheckInDate AS DATE) > CAST(GETDATE() AS DATE)
        AND CAST(b.CheckInDate AS DATE) <= DATEADD(day, 14, CAST(GETDATE() AS DATE))
      ORDER BY b.CheckInDate, r.RoomNumber
    `);
    await mergeBookingServicesIntoRows(pool, result.recordset);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить предстоящие заезды' });
  }
});

router.get('/staff/bookings/active', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT b.BookingId, b.BookingNumber, b.StatusId, bs.StatusName, b.CheckInDate, b.CheckOutDate,
             b.ActualCheckInAt, b.ActualCheckOutAt, b.IsPaid, b.VaccinationDocsAcknowledged,
             p.PetId, p.PetName, pt.TypeName, r.RoomId, r.RoomNumber
      FROM Bookings b
      INNER JOIN BookingStatuses bs ON bs.StatusId = b.StatusId
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
      INNER JOIN Rooms r ON r.RoomId = b.RoomId
      WHERE b.StatusId IN (1, 2)
      ORDER BY b.CheckInDate DESC, b.BookingId DESC
    `);
    await mergeBookingServicesIntoRows(pool, result.recordset);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить список бронирований' });
  }
});

router.get('/staff/pets/:petId', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('petId', sql.Int, Number(req.params.petId)).query(`
      SELECT p.PetId, p.PetName, COALESCE(br.BreedName, p.Breed) AS Breed, p.Weight, p.WeightMeasuredAt, p.BirthDate, p.SpecialNeeds, p.FeedingSchedule,
             pt.TypeName, u.FullName AS OwnerName, f.FilePath AS PhotoUrl
      FROM Pets p
      INNER JOIN PetTypes pt ON pt.PetTypeId = p.PetTypeId
      INNER JOIN Users u ON u.UserId = p.OwnerId
      LEFT JOIN Breeds br ON br.BreedId = p.BreedId
      LEFT JOIN Files f ON f.EntityType = 'Pet' AND f.EntityId = p.PetId AND f.IsMain = 1 AND f.DeletedAt IS NULL
      WHERE p.PetId = @petId
    `);
    if (!result.recordset[0]) {
      return res.status(404).json({ error: 'Питомец не найден' });
    }
    return res.json(result.recordset[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка загрузки данных питомца' });
  }
});

router.post('/staff/care-records', authenticate, staffAccess, async (req, res) => {
  const { bookingId, petId, careType, notes } = req.body;
  const allowedTypes = ['Feeding', 'Walking', 'Medication'];
  if (!bookingId || !petId || !allowedTypes.includes(careType)) {
    return res.status(400).json({ error: 'Некорректные данные записи ухода' });
  }
  try {
    const pool = await getPool();
    const bookingCheck = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('petId', sql.Int, petId)
      .query(`
        SELECT BookingId
        FROM Bookings
        WHERE BookingId = @bookingId
          AND PetId = @petId
          AND StatusId = 2
          AND ActualCheckInAt IS NOT NULL
          AND ActualCheckOutAt IS NULL
      `);
    if (!bookingCheck.recordset[0]) {
      return res.status(400).json({ error: 'Отметка ухода доступна только для фактически заселённого питомца' });
    }
    await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('employeeId', sql.Int, req.user.userId)
      .input('petId', sql.Int, petId)
      .input('careType', sql.NVarChar(20), careType)
      .input('careDateTime', sql.DateTime, new Date())
      .input('notes', sql.NVarChar(sql.MAX), notes || null)
      .query(`
        INSERT INTO CareRecords (BookingId, EmployeeId, PetId, CareType, CareDateTime, Notes)
        VALUES (@bookingId, @employeeId, @petId, @careType, @careDateTime, @notes)
      `);
    res.status(201).json({ message: 'Запись ухода добавлена' });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось сохранить запись ухода' });
  }
});

router.post('/staff/bookings/:bookingId/check-in', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const bookingId = Number(req.params.bookingId);
    const canCheckIn = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .query(`
        SELECT b.BookingId, b.RoomId, b.PetId, p.PetTypeId, r.MaxPets
        FROM Bookings b
        INNER JOIN Pets p ON p.PetId = b.PetId
        INNER JOIN Rooms r ON r.RoomId = b.RoomId
        WHERE b.BookingId = @bookingId
          AND b.StatusId = 2
          AND b.ActualCheckInAt IS NULL
      `);
    const row = canCheckIn.recordset[0];
    if (!row) {
      return res.status(400).json({ error: 'Нельзя оформить приём для этого бронирования' });
    }

    const roomState = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('roomId', sql.Int, row.RoomId)
      .input('petTypeId', sql.Int, row.PetTypeId)
      .query(`
        SELECT
          SUM(CASE WHEN b2.StatusId = 2 AND b2.ActualCheckInAt IS NOT NULL AND b2.ActualCheckOutAt IS NULL THEN 1 ELSE 0 END) AS OccupiedNow,
          SUM(CASE WHEN b2.StatusId = 2 AND b2.ActualCheckInAt IS NOT NULL AND b2.ActualCheckOutAt IS NULL AND p2.PetTypeId <> @petTypeId THEN 1 ELSE 0 END) AS MixedTypes
        FROM Bookings b2
        INNER JOIN Pets p2 ON p2.PetId = b2.PetId
        WHERE b2.RoomId = @roomId
          AND b2.BookingId <> @bookingId
      `);
    const occupied = Number(roomState.recordset[0]?.OccupiedNow || 0);
    const mixed = Number(roomState.recordset[0]?.MixedTypes || 0);
    if (occupied >= Number(row.MaxPets || 0)) {
      return res.status(400).json({ error: 'Нельзя оформить приём: в номере нет свободных мест' });
    }
    if (mixed > 0) {
      return res.status(400).json({ error: 'Нельзя оформить приём: в номере уже проживает другой вид животных' });
    }

    const result = await pool.request().input('bookingId', sql.Int, bookingId).query(`
      UPDATE Bookings
      SET StatusId = 2, ActualCheckInAt = GETDATE()
      WHERE BookingId = @bookingId AND StatusId = 2 AND ActualCheckInAt IS NULL
    `);
    if (!result.rowsAffected[0]) {
      return res.status(400).json({ error: 'Нельзя оформить приём для этого бронирования' });
    }
    return res.json({ message: 'Приём оформлен' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось оформить приём' });
  }
});

router.post('/staff/bookings/:bookingId/check-out', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('bookingId', sql.Int, Number(req.params.bookingId)).query(`
      UPDATE Bookings
      SET StatusId = 4, ActualCheckOutAt = GETDATE()
      WHERE BookingId = @bookingId
        AND StatusId = 2
        AND ActualCheckInAt IS NOT NULL
        AND ActualCheckOutAt IS NULL
    `);
    if (!result.rowsAffected[0]) {
      return res.status(400).json({ error: 'Нельзя оформить выдачу для этого бронирования' });
    }
    return res.json({ message: 'Выдача оформлена' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось оформить выдачу' });
  }
});

router.put('/staff/bookings/:bookingId/paid', authenticate, staffAccess, async (req, res) => {
  const bookingId = Number(req.params.bookingId);
  if (!Number.isFinite(bookingId) || bookingId <= 0) {
    return res.status(400).json({ error: 'Некорректный идентификатор бронирования' });
  }
  const isPaid = Boolean(req.body?.isPaid);
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('isPaid', sql.Bit, isPaid ? 1 : 0)
      .query(`
        UPDATE Bookings
        SET IsPaid = @isPaid
        WHERE BookingId = @bookingId AND StatusId IN (1, 2, 4)
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Бронирование не найдено или недоступно для отметки оплаты' });
    }
    return res.json({ message: 'Отметка оплаты сохранена', isPaid });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось сохранить отметку оплаты' });
  }
});

router.get('/staff/cameras', authenticate, staffAccess, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT r.RoomId, r.RoomNumber, c.CameraId, c.CameraName, c.StreamUrl, c.IsActive
      FROM Rooms r
      LEFT JOIN Cameras c ON c.RoomId = r.RoomId
      WHERE r.IsActive = 1
      ORDER BY r.RoomNumber
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить список камер' });
  }
});

router.get('/staff/care-records', authenticate, staffAccess, async (req, res) => {
  const days = Math.max(1, Number(req.query.days || 7));
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('days', sql.Int, days)
      .query(`
        SELECT cr.CareRecordId, cr.CareType, cr.CareDateTime, cr.Notes,
               b.BookingNumber, r.RoomNumber, p.PetName, u.FullName AS EmployeeName
        FROM CareRecords cr
        INNER JOIN Bookings b ON b.BookingId = cr.BookingId
        INNER JOIN Rooms r ON r.RoomId = b.RoomId
        INNER JOIN Pets p ON p.PetId = cr.PetId
        INNER JOIN Users u ON u.UserId = cr.EmployeeId
        WHERE cr.CareDateTime >= DATEADD(day, -@days, GETDATE())
        ORDER BY cr.CareDateTime DESC
      `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить историю ухода' });
  }
});

router.delete('/staff/care-records', authenticate, staffAccess, async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((x) => Number(x)).filter((x) => Number.isFinite(x) && x > 0) : [];
  if (ids.length === 0) {
    return res.status(400).json({ error: 'Нужно передать ids для удаления' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('ids', sql.NVarChar(sql.MAX), ids.join(','))
      .query(`
        DELETE FROM CareRecords
        WHERE CareRecordId IN (SELECT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ','))
      `);
    return res.json({ message: 'Записи ухода удалены', deleted: result.rowsAffected?.[0] || 0 });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось удалить записи ухода' });
  }
});

router.get('/staff/reception-history', authenticate, staffAccess, async (req, res) => {
  const days = Math.max(1, Number(req.query.days || 7));
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('days', sql.Int, days)
      .query(`
        SELECT b.BookingId, b.BookingNumber, r.RoomNumber, p.PetName, u.FullName AS ClientName,
               b.ActualCheckInAt, b.ActualCheckOutAt, b.IsPaid
        FROM Bookings b
        INNER JOIN Rooms r ON r.RoomId = b.RoomId
        INNER JOIN Pets p ON p.PetId = b.PetId
        INNER JOIN Users u ON u.UserId = b.ClientId
        WHERE (b.ActualCheckInAt IS NOT NULL AND b.ActualCheckInAt >= DATEADD(day, -@days, GETDATE()))
           OR (b.ActualCheckOutAt IS NOT NULL AND b.ActualCheckOutAt >= DATEADD(day, -@days, GETDATE()))
        ORDER BY COALESCE(b.ActualCheckOutAt, b.ActualCheckInAt) DESC
      `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить историю приёма/выдачи' });
  }
});

router.delete('/staff/reception-history', authenticate, staffAccess, async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((x) => Number(x)).filter((x) => Number.isFinite(x) && x > 0) : [];
  if (ids.length === 0) {
    return res.status(400).json({ error: 'Нужно передать ids для очистки' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('ids', sql.NVarChar(sql.MAX), ids.join(','))
      .query(`
        UPDATE b
        SET
          ActualCheckOutAt = NULL,
          ActualCheckInAt = NULL,
          StatusId = 1
        FROM Bookings b
        WHERE b.BookingId IN (SELECT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ','))
      `);
    return res.json({ message: 'Отметки приёма/выдачи очищены', updated: result.rowsAffected?.[0] || 0 });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось очистить отметки приёма/выдачи' });
  }
});

router.put('/staff/cameras/:roomId', authenticate, staffAccess, async (req, res) => {
  const { cameraName, streamUrl, isActive } = req.body;
  const roomId = Number(req.params.roomId);
  try {
    const pool = await getPool();
    const trimmedUrl = streamUrl != null ? String(streamUrl).trim() : '';
    const existing = await pool.request()
      .input('roomId', sql.Int, roomId)
      .query('SELECT StreamUrl FROM Cameras WHERE RoomId = @roomId');
    const prevUrl = existing.recordset[0]?.StreamUrl ?? null;
    // Пустое поле при редактировании не стирает уже сохранённую ссылку (удобно выключить камеру без повторного ввода URL)
    const effectiveStreamUrl = trimmedUrl !== '' ? trimmedUrl : prevUrl;

    await pool.request()
      .input('roomId', sql.Int, roomId)
      .input('cameraName', sql.NVarChar, cameraName || `Camera room ${roomId}`)
      .input('streamUrl', sql.NVarChar(500), effectiveStreamUrl)
      .input('isActive', sql.Bit, typeof isActive === 'boolean' ? isActive : true)
      .query(`
        MERGE Cameras AS target
        USING (SELECT @roomId AS RoomId) AS source
        ON target.RoomId = source.RoomId
        WHEN MATCHED THEN
          UPDATE SET CameraName = @cameraName, StreamUrl = @streamUrl, IsActive = @isActive
        WHEN NOT MATCHED THEN
          INSERT (RoomId, CameraName, StreamUrl, IsActive)
          VALUES (@roomId, @cameraName, @streamUrl, @isActive);
      `);
    res.json({ message: 'Настройки камеры обновлены' });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось обновить камеру' });
  }
});

const BASE_ROOM_CLASS_NAMES = new Set(['Стандарт', 'Люкс', 'VIP']);

async function assertBaseRoomClassTypeId(pool, roomTypeId) {
  const id = Number(roomTypeId);
  if (!Number.isFinite(id) || id < 1) {
    return { ok: false, error: 'Укажите тип номера: Стандарт, Люкс или VIP' };
  }
  const r = await pool.request().input('id', sql.Int, id).query('SELECT TypeName FROM RoomTypes WHERE RoomTypeId = @id');
  const name = r.recordset[0]?.TypeName;
  if (!name) return { ok: false, error: 'Тип номера не найден' };
  if (!BASE_ROOM_CLASS_NAMES.has(String(name).trim())) {
    return { ok: false, error: 'Тип номера: только Стандарт, Люкс или VIP; размер задаётся отдельным полем' };
  }
  return { ok: true };
}

router.get('/admin/room-types', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT RoomTypeId, TypeName, BasePrice
      FROM RoomTypes
      WHERE TypeName IN (N'Стандарт', N'Люкс', N'VIP')
      ORDER BY CASE TypeName WHEN N'Стандарт' THEN 1 WHEN N'Люкс' THEN 2 WHEN N'VIP' THEN 3 ELSE 4 END
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить типы номеров' });
  }
});

router.get('/admin/rooms', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT r.*, rt.TypeName AS RoomTypeName, apt.TypeName AS AllowedPetTypeName
      FROM Rooms r
      INNER JOIN RoomTypes rt ON rt.RoomTypeId = r.RoomTypeId
      LEFT JOIN PetTypes apt ON apt.PetTypeId = r.AllowedPetTypeId
      ORDER BY r.RoomNumber
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить номера' });
  }
});

router.post('/admin/rooms', authenticate, adminOnly, async (req, res) => {
  const { roomNumber, roomTypeId, maxPets, pricePerNight, isActive, photoPath, purpose, sizeCategory, allowedPetTypeId } = req.body;
  if (!roomNumber || !String(roomNumber).trim()) {
    return res.status(400).json({ error: 'Укажите номер комнаты' });
  }
  if (!roomTypeId || !Number.isFinite(Number(roomTypeId))) {
    return res.status(400).json({ error: 'Укажите корректный ID типа номера' });
  }
  if (!maxPets || !Number.isFinite(Number(maxPets)) || Number(maxPets) < 1) {
    return res.status(400).json({ error: 'Укажите максимум питомцев (целое число ≥ 1)' });
  }
  if (pricePerNight == null || !Number.isFinite(Number(pricePerNight)) || Number(pricePerNight) < 0) {
    return res.status(400).json({ error: 'Укажите цену за ночь (число)' });
  }
  const sizeCat = String(sizeCategory || 'Medium').trim();
  if (!VALID_SIZE_CATEGORIES.includes(sizeCat)) {
    return res.status(400).json({ error: 'Некорректная категория размера номера' });
  }
  const purposeTrim = purpose != null && String(purpose).trim() ? String(purpose).trim().slice(0, 500) : null;
  try {
    const pool = await getPool();
    const resolvedPetType = await resolveAllowedPetTypeId(pool, allowedPetTypeId, { required: true });
    if (!resolvedPetType.ok) {
      return res.status(400).json({ error: resolvedPetType.error });
    }
    const typeOk = await assertBaseRoomClassTypeId(pool, roomTypeId);
    if (!typeOk.ok) {
      return res.status(400).json({ error: typeOk.error });
    }
    const inserted = await pool.request()
      .input('roomNumber', sql.NVarChar(20), String(roomNumber).trim())
      .input('roomTypeId', sql.Int, Number(roomTypeId))
      .input('maxPets', sql.Int, Number(maxPets))
      .input('pricePerNight', sql.Decimal(10, 2), Number(pricePerNight))
      .input('isActive', sql.Bit, typeof isActive === 'boolean' ? isActive : true)
      .input('purpose', sql.NVarChar(500), purposeTrim)
      .input('sizeCategory', sql.NVarChar(20), sizeCat)
      .input('allowedPetTypeId', sql.Int, resolvedPetType.value)
      .query(`
        INSERT INTO Rooms (RoomNumber, RoomTypeId, MaxPets, PricePerNight, IsActive, Purpose, SizeCategory, AllowedPetTypeId)
        OUTPUT INSERTED.RoomId
        VALUES (@roomNumber, @roomTypeId, @maxPets, @pricePerNight, @isActive, @purpose, @sizeCategory, @allowedPetTypeId)
      `);
    const roomId = inserted.recordset?.[0]?.RoomId;
    if (roomId && photoPath) {
      await upsertMainEntityPhoto(pool, { entityType: 'Room', entityId: roomId, filePath: photoPath });
    }
    res.status(201).json({ message: 'Номер создан' });
  } catch (error) {
    if (error && (error.number === 2627 || error.number === 2601)) {
      return res.status(409).json({ error: 'Номер с таким обозначением уже существует' });
    }
    return res.status(500).json({ error: 'Не удалось создать номер' });
  }
});

router.put('/admin/rooms/:roomId', authenticate, adminOnly, async (req, res) => {
  const { roomNumber, roomTypeId, maxPets, pricePerNight, isActive, photoPath, purpose, sizeCategory, allowedPetTypeId } = req.body;
  const purposeTrim = Object.prototype.hasOwnProperty.call(req.body, 'purpose')
    ? (String(purpose ?? '').trim() ? String(purpose).trim().slice(0, 500) : null)
    : undefined;
  const sizeProvided = Object.prototype.hasOwnProperty.call(req.body, 'sizeCategory');
  const sizeCat = sizeProvided ? String(sizeCategory || 'Medium').trim() : undefined;
  if (sizeCat !== undefined && !VALID_SIZE_CATEGORIES.includes(sizeCat)) {
    return res.status(400).json({ error: 'Некорректная категория размера номера' });
  }
  try {
    const pool = await getPool();
    const roomIdNum = Number(req.params.roomId);
    if (roomTypeId != null && roomTypeId !== '' && Number.isFinite(Number(roomTypeId))) {
      const nextTypeId = Number(roomTypeId);
      const curRow = await pool.request()
        .input('roomId', sql.Int, roomIdNum)
        .query('SELECT RoomTypeId FROM Rooms WHERE RoomId = @roomId');
      const prevRaw = curRow.recordset[0]?.RoomTypeId;
      const prevTypeId = prevRaw != null && prevRaw !== '' ? Number(prevRaw) : null;
      const typeChanging = !Number.isFinite(prevTypeId) || nextTypeId !== prevTypeId;
      if (typeChanging) {
        const typeOk = await assertBaseRoomClassTypeId(pool, nextTypeId);
        if (!typeOk.ok) {
          return res.status(400).json({ error: typeOk.error });
        }
      }
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'isActive') && req.body.isActive === false) {
      const occ = await pool.request()
        .input('roomId', sql.Int, Number(req.params.roomId))
        .query(`
          SELECT COUNT(*) AS n FROM Bookings
          WHERE RoomId = @roomId AND StatusId IN (1, 2)
        `);
      if (Number(occ.recordset[0]?.n) > 0) {
        return res.status(400).json({
          error: 'Нельзя отключить номер: есть бронирования в статусе «ожидает подтверждения» или «подтверждено»'
        });
      }
    }
    const allowedProvided = Object.prototype.hasOwnProperty.call(req.body, 'allowedPetTypeId');
    let allowedPetSql = '';
    let allowedPetValue = null;
    if (allowedProvided) {
      const resolvedAllowed = await resolveAllowedPetTypeId(pool, allowedPetTypeId, { required: false });
      if (!resolvedAllowed.ok) {
        return res.status(400).json({ error: resolvedAllowed.error });
      }
      allowedPetValue = resolvedAllowed.value;
      allowedPetSql = ', AllowedPetTypeId = @allowedPetTypeId';
    }
    const rq = pool.request()
      .input('roomId', sql.Int, Number(req.params.roomId))
      .input('roomNumber', sql.NVarChar(20), roomNumber || null)
      .input('roomTypeId', sql.Int, roomTypeId || null)
      .input('maxPets', sql.Int, maxPets || null)
      .input('pricePerNight', sql.Decimal(10, 2), pricePerNight || null)
      .input('isActive', sql.Bit, typeof isActive === 'boolean' ? isActive : null);
    if (allowedProvided) {
      rq.input('allowedPetTypeId', sql.Int, allowedPetValue);
    }
    if (purposeTrim !== undefined) {
      rq.input('purpose', sql.NVarChar(500), purposeTrim);
    }
    if (sizeCat !== undefined) {
      rq.input('sizeCategory', sql.NVarChar(20), sizeCat);
    }
    const setPurposeSql = purposeTrim !== undefined ? ', Purpose = @purpose' : '';
    const setSizeSql = sizeCat !== undefined ? ', SizeCategory = @sizeCategory' : '';
    const result = await rq.query(`
        UPDATE Rooms
        SET RoomNumber = COALESCE(@roomNumber, RoomNumber),
            RoomTypeId = COALESCE(@roomTypeId, RoomTypeId),
            MaxPets = COALESCE(@maxPets, MaxPets),
            PricePerNight = COALESCE(@pricePerNight, PricePerNight),
            IsActive = COALESCE(@isActive, IsActive)${setPurposeSql}${setSizeSql}${allowedPetSql}
        WHERE RoomId = @roomId
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Номер не найден' });
    }
    if (photoPath) {
      await upsertMainEntityPhoto(pool, { entityType: 'Room', entityId: Number(req.params.roomId), filePath: photoPath });
    }
    return res.json({ message: 'Номер обновлён' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось обновить номер' });
  }
});

router.delete('/admin/rooms/:roomId', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('roomId', sql.Int, Number(req.params.roomId)).query('DELETE FROM Rooms WHERE RoomId = @roomId');
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Номер не найден' });
    }
    return res.json({ message: 'Номер удалён' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось удалить номер' });
  }
});

router.get('/admin/services', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT * FROM Services ORDER BY ServiceName');
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить услуги' });
  }
});

router.post('/admin/services', authenticate, adminOnly, async (req, res) => {
  const { serviceName, description, price, isActive, photoPath, isBookingExtra } = req.body;
  const extraBit = isBookingExtra === true || isBookingExtra === 'true' || isBookingExtra === 1 || isBookingExtra === '1';
  try {
    const pool = await getPool();
    const inserted = await pool.request()
      .input('serviceName', sql.NVarChar(100), serviceName)
      .input('description', sql.NVarChar(sql.MAX), description || null)
      .input('price', sql.Decimal(10, 2), price)
      .input('isActive', sql.Bit, typeof isActive === 'boolean' ? isActive : true)
      .input('isBookingExtra', sql.Bit, extraBit)
      .query(`
        INSERT INTO Services (ServiceName, Description, Price, IsActive, IsBookingExtra)
        OUTPUT INSERTED.ServiceId
        VALUES (@serviceName, @description, @price, @isActive, @isBookingExtra)
      `);
    const serviceId = inserted.recordset?.[0]?.ServiceId;
    if (serviceId && photoPath) {
      await upsertMainEntityPhoto(pool, { entityType: 'Service', entityId: serviceId, filePath: photoPath });
    }
    res.status(201).json({ message: 'Услуга создана' });
  } catch (error) {
    res.status(500).json({ error: 'Не удалось создать услугу' });
  }
});

router.put('/admin/services/:serviceId', authenticate, adminOnly, async (req, res) => {
  const { serviceName, description, price, isActive, photoPath, isBookingExtra } = req.body;
  const extraBit = typeof isBookingExtra === 'boolean' ? isBookingExtra : null;
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('serviceId', sql.Int, Number(req.params.serviceId))
      .input('serviceName', sql.NVarChar(100), serviceName || null)
      .input('description', sql.NVarChar(sql.MAX), description || null)
      .input('price', sql.Decimal(10, 2), price || null)
      .input('isActive', sql.Bit, typeof isActive === 'boolean' ? isActive : null)
      .input('isBookingExtra', sql.Bit, extraBit)
      .query(`
        UPDATE Services
        SET ServiceName = COALESCE(@serviceName, ServiceName),
            Description = @description,
            Price = COALESCE(@price, Price),
            IsActive = COALESCE(@isActive, IsActive),
            IsBookingExtra = COALESCE(@isBookingExtra, IsBookingExtra)
        WHERE ServiceId = @serviceId
      `);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Услуга не найдена' });
    }
    if (photoPath) {
      await upsertMainEntityPhoto(pool, { entityType: 'Service', entityId: Number(req.params.serviceId), filePath: photoPath });
    }
    return res.json({ message: 'Услуга обновлена' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось обновить услугу' });
  }
});

router.delete('/admin/services/:serviceId', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('serviceId', sql.Int, Number(req.params.serviceId)).query('DELETE FROM Services WHERE ServiceId = @serviceId');
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Услуга не найдена' });
    }
    return res.json({ message: 'Услуга удалена' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось удалить услугу' });
  }
});

router.post('/admin/bookings/:bookingId/confirm', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const bookingId = Number(req.params.bookingId);
    const cur = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .query('SELECT StatusId, CheckOutDate FROM Bookings WHERE BookingId = @bookingId');
    if (!cur.recordset[0]) {
      return res.status(404).json({ error: 'Бронирование не найдено' });
    }
    if (Number(cur.recordset[0].StatusId) !== 1) {
      return res.status(400).json({ error: 'Невозможно подтвердить бронирование: доступно только для статуса «Ожидает подтверждения»' });
    }
    const coRaw = cur.recordset[0].CheckOutDate;
    const dCo = coRaw instanceof Date ? coRaw : new Date(coRaw);
    const coStr = `${dCo.getFullYear()}-${String(dCo.getMonth() + 1).padStart(2, '0')}-${String(dCo.getDate()).padStart(2, '0')}`;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (coStr < todayStr) {
      return res.status(400).json({ error: 'Нельзя подтвердить бронирование: дата выезда уже в прошлом. Отклоните заявку или уточните даты с клиентом.' });
    }
    const result = await pool.request()
      .input('bookingId', sql.Int, bookingId)
      .input('adminId', sql.Int, req.user.userId)
      .query('UPDATE Bookings SET StatusId = 2, ConfirmedBy = @adminId WHERE BookingId = @bookingId AND StatusId = 1');
    if (!result.rowsAffected[0]) {
      return res.status(400).json({ error: 'Невозможно подтвердить бронирование: доступно только для статуса "Ожидает подтверждения"' });
    }
    return res.json({ message: 'Бронирование подтверждено' });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка подтверждения бронирования' });
  }
});

router.post('/admin/bookings/:bookingId/reject', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('bookingId', sql.Int, Number(req.params.bookingId))
      .query('UPDATE Bookings SET StatusId = 3 WHERE BookingId = @bookingId AND StatusId = 1');
    if (!result.rowsAffected[0]) {
      return res.status(400).json({ error: 'Невозможно отклонить бронирование: доступно только для статуса "Ожидает подтверждения"' });
    }
    return res.json({ message: 'Бронирование отклонено' });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка отклонения бронирования' });
  }
});

router.get('/admin/bookings/calendar', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT b.BookingId, b.BookingNumber, b.CheckInDate, b.CheckOutDate, b.CreatedAt, bs.StatusName,
             b.SpecialRequests,
             r.RoomNumber, p.PetName, p.SpecialNeeds AS PetSpecialNeeds,
             u.FullName AS ClientName, u.Email AS ClientEmail
      FROM Bookings b
      INNER JOIN BookingStatuses bs ON bs.StatusId = b.StatusId
      INNER JOIN Rooms r ON r.RoomId = b.RoomId
      INNER JOIN Pets p ON p.PetId = b.PetId
      INNER JOIN Users u ON u.UserId = b.ClientId
      WHERE NOT (b.StatusId = 3 AND b.CreatedAt < DATEADD(day, -7, GETDATE()))
        AND NOT (b.StatusId = 1 AND b.CheckOutDate < CAST(GETDATE() AS DATE))
      ORDER BY
        CASE b.StatusId WHEN 4 THEN 0 WHEN 2 THEN 1 WHEN 1 THEN 2 WHEN 3 THEN 3 ELSE 4 END,
        b.CheckInDate DESC,
        b.BookingId DESC
    `);
    await mergeBookingServicesIntoRows(pool, result.recordset);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить календарь бронирований' });
  }
});

router.get('/admin/unfulfilled-demand/stats', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        pt.TypeName AS PetType,
        MIN(ur.PetTypeId) AS PetTypeId,
        COALESCE(ur.BreedLabel, JSON_VALUE(ur.Notes, '$.breed')) AS BreedLabel,
        COALESCE(ur.SizeCategory, JSON_VALUE(ur.Notes, '$.sizeCategory')) AS SizeCategory,
        COUNT(*) AS RequestsCount,
        AVG(TRY_CONVERT(DECIMAL(12,3),
          NULLIF(LTRIM(RTRIM(COALESCE(CAST(ur.WeightKg AS NVARCHAR(32)), JSON_VALUE(ur.Notes, '$.weight')))), N'')
        )) AS AvgWeightKg,
        AVG(CAST(DATEDIFF(day, ur.DesiredCheckInDate, ur.DesiredCheckOutDate) AS DECIMAL(10,2))) AS AvgStayNights,
        AVG(ur.LostRevenueEstimate) AS AvgLostRevenue,
        MIN(ur.DesiredCheckInDate) AS MinDesiredCheckIn,
        MAX(ur.DesiredCheckInDate) AS MaxDesiredCheckIn,
        MIN(ur.DesiredCheckOutDate) AS MinDesiredCheckOut,
        MAX(ur.DesiredCheckOutDate) AS MaxDesiredCheckOut
      FROM UnfulfilledRequests ur
      INNER JOIN PetTypes pt ON pt.PetTypeId = ur.PetTypeId
      GROUP BY pt.TypeName,
        COALESCE(ur.BreedLabel, JSON_VALUE(ur.Notes, '$.breed')),
        COALESCE(ur.SizeCategory, JSON_VALUE(ur.Notes, '$.sizeCategory'))
      ORDER BY RequestsCount DESC, PetType
    `);
    const priceCache = new Map();
    async function nightPrice(sizeKey, petId) {
      const k = `${sizeKey}|${petId}`;
      if (!priceCache.has(k)) {
        priceCache.set(k, await averageNightPriceForStayEstimate(pool, sizeKey, petId));
      }
      return priceCache.get(k);
    }
    const rows = result.recordset.map((r) => ({ ...r }));
    for (const r of rows) {
      const inferredSize = coerceCategory(r.SizeCategory)
        || inferSizeCategory({
          typeName: r.PetType,
          weightKg: r.AvgWeightKg,
          breedLabel: r.BreedLabel || ''
        });
      r.SizeCategory = inferredSize;
      const lost = r.AvgLostRevenue != null ? Number(r.AvgLostRevenue) : NaN;
      if (!Number.isFinite(lost) && r.AvgStayNights != null) {
        const ppn = await nightPrice(inferredSize, r.PetTypeId);
        if (ppn != null) {
          r.AvgLostRevenue = Math.round(Number(r.AvgStayNights) * ppn * 100) / 100;
        }
      }
      delete r.PetTypeId;
      delete r.AvgStayNights;
    }
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить статистику спроса' });
  }
});

router.get('/admin/users', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT u.UserId, u.Email, u.FullName, u.Phone, u.RoleId, r.RoleName, u.IsActive, u.CreatedAt
      FROM Users u
      INNER JOIN Roles r ON r.RoleId = u.RoleId
      ORDER BY u.UserId DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить пользователей' });
  }
});

router.get('/admin/employees', authenticate, adminOnly, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().input('roleId', sql.Int, ROLES.EMPLOYEE).query(`
      SELECT UserId, Email, FullName, Phone, IsActive, CreatedAt
      FROM Users
      WHERE RoleId = @roleId
      ORDER BY UserId DESC
    `);
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: 'Не удалось загрузить сотрудников' });
  }
});

router.post('/admin/employees', authenticate, adminOnly, async (req, res) => {
  const { email, password, fullName, phone } = req.body;
  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'Нужны email, пароль и ФИО' });
  }
  const fn = validateFullNameRu(fullName);
  if (!fn.ok) {
    return res.status(400).json({ error: fn.error });
  }
  if (phone && String(phone).trim() && !isValidPhoneBY(phone)) {
    return res.status(400).json({ error: 'Телефон: укажите полный номер в формате +375 (__) ___-__-__' });
  }
  try {
    const pool = await getPool();
    const existing = await pool.request().input('email', sql.NVarChar, email).query('SELECT UserId FROM Users WHERE Email = @email');
    if (existing.recordset.length > 0) {
      return res.status(409).json({ error: 'Пользователь с таким email уже есть' });
    }
    const hash = await bcrypt.hash(password, 10);
    await pool.request()
      .input('email', sql.NVarChar, email)
      .input('passwordHash', sql.NVarChar, hash)
      .input('fullName', sql.NVarChar, fn.value)
      .input('phone', sql.NVarChar, phone && String(phone).trim() ? String(phone).trim() : null)
      .input('roleId', sql.Int, ROLES.EMPLOYEE)
      .query(`
        INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
        VALUES (@email, @passwordHash, @fullName, @phone, @roleId, 1, 0)
      `);
    return res.status(201).json({ message: 'Сотрудник создан' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось создать сотрудника' });
  }
});

router.put('/admin/employees/:userId', authenticate, adminOnly, async (req, res) => {
  const { fullName, phone, password } = req.body;
  const userId = Number(req.params.userId);
  if (!userId) {
    return res.status(400).json({ error: 'Некорректный идентификатор' });
  }
  try {
    const pool = await getPool();
    const check = await pool.request()
      .input('userId', sql.Int, userId)
      .input('roleId', sql.Int, ROLES.EMPLOYEE)
      .query('SELECT UserId, FullName, Phone FROM Users WHERE UserId = @userId AND RoleId = @roleId');
    const existing = check.recordset[0];
    if (!existing) {
      return res.status(404).json({ error: 'Сотрудник не найден' });
    }
    let nextFullName = existing.FullName;
    if (typeof fullName === 'string' && fullName.trim()) {
      const fn = validateFullNameRu(fullName);
      if (!fn.ok) {
        return res.status(400).json({ error: fn.error });
      }
      nextFullName = fn.value;
    } else if (fullName !== undefined && (!fullName || !String(fullName).trim())) {
      return res.status(400).json({ error: 'ФИО не может быть пустым' });
    }
    let nextPhone = existing.Phone;
    if (phone !== undefined) {
      nextPhone = phone === '' || phone === null ? null : String(phone).trim();
      if (nextPhone && !isValidPhoneBY(nextPhone)) {
        return res.status(400).json({ error: 'Телефон: укажите полный номер в формате +375 (__) ___-__-__' });
      }
    }
    if (password && String(password).length > 0) {
      const hash = await bcrypt.hash(String(password), 10);
      await pool.request()
        .input('userId', sql.Int, userId)
        .input('fullName', sql.NVarChar, nextFullName)
        .input('phone', sql.NVarChar, nextPhone)
        .input('passwordHash', sql.NVarChar, hash)
        .query(`
          UPDATE Users
          SET FullName = @fullName, Phone = @phone, PasswordHash = @passwordHash
          WHERE UserId = @userId
        `);
    } else {
      await pool.request()
        .input('userId', sql.Int, userId)
        .input('fullName', sql.NVarChar, nextFullName)
        .input('phone', sql.NVarChar, nextPhone)
        .query(`
          UPDATE Users
          SET FullName = @fullName, Phone = @phone
          WHERE UserId = @userId
        `);
    }
    return res.json({ message: 'Данные сотрудника обновлены' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось обновить сотрудника' });
  }
});

router.delete('/admin/employees/:userId', authenticate, adminOnly, async (req, res) => {
  const userId = Number(req.params.userId);
  if (!userId || userId === req.user.userId) {
    return res.status(400).json({ error: 'Некорректная операция' });
  }
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('userId', sql.Int, userId)
      .input('roleId', sql.Int, ROLES.EMPLOYEE)
      .query('UPDATE Users SET IsActive = 0 WHERE UserId = @userId AND RoleId = @roleId');
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Сотрудник не найден' });
    }
    return res.json({ message: 'Сотрудник деактивирован' });
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось удалить сотрудника' });
  }
});

router.get('/meta/roles', (req, res) => {
  res.json(ROLES);
});

module.exports = router;
