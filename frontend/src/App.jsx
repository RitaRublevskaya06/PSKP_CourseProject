export { default } from './AppRoutes';
import { StreamPreview } from './components/StreamPreview';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { HomePage, PublicReviewsPage, RoomsPage, ServicesPage } from './pages/publicPages';
import {
  LoginPage,
  RegisterPage,
  ClientProfilePage,
  ClientPetsPage,
  ClientSearchPage,
  ClientBookingsPage,
  ClientCreateBookingPage,
  ClientReviewPage,
  ClientVideoPage
} from './pages/clientPages';
import { StaffPage, StaffCarePage, StaffReceptionPage, StaffCamerasPage, careRecordActionLabel, careRecordNotesDisplay } from './pages/staffPages';
import {
  AdminReviewsPage,
  AdminPage,
  AdminRoomsPage,
  AdminServicesPage,
  AdminBookingsPage,
  AdminEmployeesPage
} from './pages/adminPages';
import { ROLE_IDS } from './constants';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="reviews" element={<PublicReviewsPage />} />
        <Route path="rooms" element={<RoomsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="login" element={<LoginPage />} />

        <Route path="client" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><Navigate to="/" replace /></ProtectedRoute>} />
        <Route path="client/profile" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientProfilePage /></ProtectedRoute>} />
        <Route path="client/pets" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientPetsPage /></ProtectedRoute>} />
        <Route path="client/search" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientSearchPage /></ProtectedRoute>} />
        <Route path="client/create-booking" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientCreateBookingPage /></ProtectedRoute>} />
        <Route path="client/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientBookingsPage /></ProtectedRoute>} />
        <Route path="client/review" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientReviewPage /></ProtectedRoute>} />
        <Route path="client/video" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientVideoPage /></ProtectedRoute>} />

        <Route path="staff" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffPage /></ProtectedRoute>} />
        <Route path="staff/pet-info" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><Navigate to="/staff" replace /></ProtectedRoute>} />
        <Route path="staff/care" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCarePage /></ProtectedRoute>} />
        <Route path="staff/reception" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffReceptionPage /></ProtectedRoute>} />
        <Route path="staff/cameras" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCamerasPage /></ProtectedRoute>} />

        <Route path="admin/reviews" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminReviewsPage /></ProtectedRoute>} />
        <Route path="admin" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminPage /></ProtectedRoute>} />
        <Route path="admin/rooms" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminRoomsPage /></ProtectedRoute>} />
        <Route path="admin/services" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminServicesPage /></ProtectedRoute>} />
        <Route path="admin/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminBookingsPage /></ProtectedRoute>} />
        <Route path="admin/employees" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminEmployeesPage /></ProtectedRoute>} />
      </Route>
    </Routes>
  );
}
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { HomePage, PublicReviewsPage, RoomsPage, ServicesPage } from './pages/publicPages';
import {
  LoginPage,
  RegisterPage,
  ClientProfilePage,
  ClientPetsPage,
  ClientSearchPage,
  ClientBookingsPage,
  ClientCreateBookingPage,
  ClientReviewPage,
  ClientVideoPage
} from './pages/clientPages';
import { StaffPage, StaffCarePage, StaffReceptionPage, StaffCamerasPage, careRecordActionLabel, careRecordNotesDisplay } from './pages/staffPages';
import {
  AdminReviewsPage,
  AdminPage,
  AdminRoomsPage,
  AdminServicesPage,
  AdminBookingsPage,
  AdminEmployeesPage
} from './pages/adminPages';
import { ROLE_IDS } from './constants';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="reviews" element={<PublicReviewsPage />} />
        <Route path="rooms" element={<RoomsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="login" element={<LoginPage />} />

        <Route path="client" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><Navigate to="/" replace /></ProtectedRoute>} />
        <Route path="client/profile" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientProfilePage /></ProtectedRoute>} />
        <Route path="client/pets" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientPetsPage /></ProtectedRoute>} />
        <Route path="client/search" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientSearchPage /></ProtectedRoute>} />
        <Route path="client/create-booking" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientCreateBookingPage /></ProtectedRoute>} />
        <Route path="client/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientBookingsPage /></ProtectedRoute>} />
        <Route path="client/review" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientReviewPage /></ProtectedRoute>} />
        <Route path="client/video" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientVideoPage /></ProtectedRoute>} />

        <Route path="staff" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffPage /></ProtectedRoute>} />
        <Route path="staff/pet-info" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><Navigate to="/staff" replace /></ProtectedRoute>} />
        <Route path="staff/care" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCarePage /></ProtectedRoute>} />
        <Route path="staff/reception" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffReceptionPage /></ProtectedRoute>} />
        <Route path="staff/cameras" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCamerasPage /></ProtectedRoute>} />

        <Route path="admin/reviews" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminReviewsPage /></ProtectedRoute>} />
        <Route path="admin" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminPage /></ProtectedRoute>} />
        <Route path="admin/rooms" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminRoomsPage /></ProtectedRoute>} />
        <Route path="admin/services" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminServicesPage /></ProtectedRoute>} />
        <Route path="admin/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminBookingsPage /></ProtectedRoute>} />
        <Route path="admin/employees" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminEmployeesPage /></ProtectedRoute>} />
      </Route>
    </Routes>
  );
}

function LegacyLoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    try {
      await login(form.get('email'), form.get('password'));
      nav('/');
    } catch (err) {
      setMsg(err.message);
    }
  }
  return <SimpleForm title="Аутентификация" fields={['email', 'password']} onSubmit={submit} message={msg} submitText="Войти" />;
}

function LegacyClientProfilePage() {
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

  useEffect(() => {
    setFullName(user?.fullName || '');
    setEmail(user?.email || '');
  }, [user?.fullName, user?.email]);

  useEffect(() => {
    if (!user?.id || !token) return;
    api('/api/auth/me', { token })
      .then((me) => setPhone(me?.Phone ? applyPhoneMask(me.Phone) : ''))
      .catch(() => setPhone(''));
    api(`/api/files/user/${user.id}`, { token })
      .then((files) => setAvatarUrl(files[0]?.FilePath || ''))
      .catch(() => setAvatarUrl(''));
  }, [user?.id, token]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return undefined;
    }
    const preview = URL.createObjectURL(avatarFile);
    setAvatarPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [avatarFile]);

  async function onAvatarFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateImageFile(file);
    if (error) {
      setAvatarFile(null);
      setPickedFileName('');
      setMsg(`Ошибка: ${error}`);
      return;
    }
    setAvatarFile(file);
    setPickedFileName(file.name);
    setMsg(`Файл выбран: ${file.name}`);
  }

  async function submit(e) {
    e.preventDefault();
    try {
      const fn = validateFullNameClient(fullName);
      if (!fn.ok) {
        setMsg(`Ошибка: ${fn.msg}`);
        return;
      }
      const phoneNorm = applyPhoneMask(phone);
      if (phoneNorm && !isPhoneCompleteBY(phoneNorm)) {
        setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__ или очистите поле');
        return;
      }
      if (showPasswordChange) {
        if (!password.trim()) {
          setMsg('Ошибка: введите новый пароль');
          return;
        }
        if (password !== passwordConfirm) {
          setMsg('Ошибка: пароль и подтверждение не совпадают');
          return;
        }
      }
      const body = {
        fullName: fullName.trim(),
        phone: phoneNorm.trim() || null,
        email: email.trim()
      };
      if (showPasswordChange && password.trim()) {
        body.password = password.trim();
      }
      await api('/api/client/profile', {
        method: 'PUT',
        token,
        body
      });
      let nextAvatar = String(avatarUrl || '').trim();
      if (avatarFile) {
        const uploaded = await uploadFile('/api/files/upload', avatarFile, { token, folder: 'users' });
        nextAvatar = uploaded.filePath;
      }
      if (nextAvatar) {
        await api('/api/files/link', {
          method: 'POST',
          token,
          body: {
            entityType: 'User',
            entityId: user.id,
            fileName: 'avatar',
            filePath: nextAvatar,
            mimeType: nextAvatar.startsWith('/api/uploads/') ? 'image/upload' : 'image/url',
            isMain: true
          }
        });
        setAvatarUrl(nextAvatar);
      }
      await refreshUser();
      setAvatarFile(null);
      setPickedFileName('');
      setPassword('');
      setPasswordConfirm('');
      setShowPasswordChange(false);
      setMsg('Профиль обновлен');
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }

  return (
    <section className="grid">
      <div className="card profile-card">
        <h3>Профиль клиента</h3>
        <div className="avatar-wrap">
          {avatarPreview ? (
            <img src={avatarPreview} alt="avatar-preview" className="avatar" />
          ) : avatarUrl ? (
            <img src={avatarUrl} alt="avatar" className="avatar" />
          ) : (
            <div className="avatar-placeholder">Фото</div>
          )}
        </div>
        <p><strong>Email:</strong> {user?.email}</p>
      </div>
      <div className="card">
        <h3>Изменить данные профиля</h3>
        <form className="form" onSubmit={submit}>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="ФИО" />
          <input
            value={phone}
            onChange={(e) => setPhone(applyPhoneMask(e.target.value))}
            placeholder="+375 (__) ___-__-__"
          />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" />
          <input
            value={avatarUrl}
            onChange={(e) => {
              setAvatarUrl(e.target.value);
              setAvatarFile(null);
              setPickedFileName('');
            }}
            placeholder="Ссылка на фото"
          />
          <input type="file" accept="image/*" onChange={onAvatarFileChange} />
          {pickedFileName && <p>Выбрано с устройства: {pickedFileName}</p>}
          {!showPasswordChange ? (
            <button type="button" onClick={() => { setShowPasswordChange(true); setPassword(''); setPasswordConfirm(''); setMsg(''); }}>
              Сменить пароль
            </button>
          ) : (
            <>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Новый пароль"
                type="password"
              />
              <input
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                placeholder="Подтверждение нового пароля"
                type="password"
              />
              <button type="button" onClick={() => { setShowPasswordChange(false); setPassword(''); setPasswordConfirm(''); setMsg(''); }}>
                Отменить смену пароля
              </button>
            </>
          )}
          <button type="submit">Сохранить</button>
        </form>
        {msg && <p className={messageClass(msg)}>{msg}</p>}
      </div>
    </section>
  );
}

function LegacyClientPetsPage() {
  const { token } = useAuth();
  const [petTypes, setPetTypes] = useState([]);
  const [breeds, setBreeds] = useState([]);
  const [addPetTypeId, setAddPetTypeId] = useState('');
  const [pets, setPets] = useState([]);
  const [msg, setMsg] = useState('');
  const [editingPetId, setEditingPetId] = useState(null);
  const [editValues, setEditValues] = useState({
    petName: '', breedId: '', petTypeId: '', weight: '', ageYears: ''
  });
  const load = () => api('/api/client/pets', { token }).then(setPets).catch((e) => setMsg(e.message));
  useEffect(() => {
    load();
    api('/api/meta/pet-types').then(setPetTypes).catch(() => setPetTypes([]));
    api('/api/meta/breeds').then(setBreeds).catch(() => setBreeds([]));
  }, []);
  const breedsForType = (typeId) => breeds.filter((b) => String(b.PetTypeId) === String(typeId));
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const ageYears = Number(f.get('ageYears') || 0);
      const birthDate = ageYears > 0 ? `${new Date().getFullYear() - ageYears}-01-01` : null;
      const petTypeId = Number(f.get('petTypeId') || 0);
      const breedRaw = f.get('breedId');
      const breedId = breedRaw === '' || breedRaw == null ? null : Number(breedRaw);
      await api('/api/client/pets', {
        method: 'POST',
        token,
        body: {
          petName: f.get('petName'),
          petTypeId,
          breedId,
          weight: f.get('weight') ? Number(f.get('weight')) : null,
          birthDate
        }
      });
      e.target.reset();
      setAddPetTypeId('');
      load();
    } catch (err) { setMsg(err.message); }
  }

  function startEdit(pet) {
    const ageYears = pet.BirthDate ? Math.max(0, new Date().getFullYear() - new Date(pet.BirthDate).getFullYear()) : '';
    setEditingPetId(pet.PetId);
    setEditValues({
      petName: pet.PetName || '',
      breedId: pet.BreedId != null && pet.BreedId !== '' ? String(pet.BreedId) : '',
      petTypeId: String(pet.PetTypeId || ''),
      weight: pet.Weight ?? '',
      ageYears
    });
  }

  async function saveEdit(petId) {
    try {
      const ageYears = Number(editValues.ageYears || 0);
      const birthDate = ageYears > 0 ? `${new Date().getFullYear() - ageYears}-01-01` : null;
      await api(`/api/client/pets/${petId}`, {
        method: 'PUT',
        token,
        body: {
          petName: editValues.petName,
          petTypeId: Number(editValues.petTypeId),
          breedId: (() => {
            if (editValues.breedId === '' || editValues.breedId == null) return null;
            const n = Number(editValues.breedId);
            return Number.isFinite(n) ? n : null;
          })(),
          weight: editValues.weight ? Number(editValues.weight) : null,
          birthDate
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
      if (editingPetId === petId) {
        setEditingPetId(null);
      }
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }
  return (
    <>
      <div className="row">
        <Link to="/?cabinet=1">Вернуться в кабинет</Link>
      </div>
      <section className="card">
        <h3>Добавить питомца</h3>
        <form className="form" onSubmit={submit}>
          <input name="petName" placeholder="Имя питомца" required />
          <select
            name="petTypeId"
            required
            value={addPetTypeId}
            onChange={(e) => setAddPetTypeId(e.target.value)}
            aria-label="Тип питомца"
          >
            <option value="">Выберите тип питомца</option>
            {petTypes.map((pt) => <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>)}
          </select>
          <select name="breedId">
            <option value="">Порода не указана</option>
            {breedsForType(addPetTypeId).map((b) => (
              <option value={b.BreedId} key={b.BreedId}>{b.BreedName}</option>
            ))}
          </select>
          <input name="ageYears" type="number" min="0" step="1" placeholder="Возраст (лет)" />
          <input name="weight" type="number" min="0.001" step="0.001" placeholder="Вес (кг)" />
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
              <p>Возраст: {p.BirthDate ? `${Math.max(0, new Date().getFullYear() - new Date(p.BirthDate).getFullYear())} лет` : 'не указан'}</p>
              <p>Вес: {p.Weight ?? 'не указан'}{p.Weight ? ' кг' : ''}</p>
              {editingPetId === p.PetId ? (
                <div className="form">
                  <input
                    value={editValues.petName}
                    onChange={(e) => setEditValues((prev) => ({ ...prev, petName: e.target.value }))}
                    placeholder="Имя"
                  />
                  <select
                    value={editValues.petTypeId}
                    onChange={(e) => setEditValues((prev) => ({
                      ...prev,
                      petTypeId: e.target.value,
                      breedId: ''
                    }))}
                  >
                    {petTypes.map((pt) => (
                      <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>
                    ))}
                  </select>
                  <select
                    value={editValues.breedId}
                    onChange={(e) => setEditValues((prev) => ({ ...prev, breedId: e.target.value }))}
                  >
                    <option value="">Порода не указана</option>
                    {breedsForType(editValues.petTypeId).map((b) => (
                      <option value={b.BreedId} key={b.BreedId}>{b.BreedName}</option>
                    ))}
                  </select>
                  <input
                    value={editValues.ageYears}
                    onChange={(e) => setEditValues((prev) => ({ ...prev, ageYears: e.target.value }))}
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Возраст (лет)"
                  />
                  <input
                    value={editValues.weight}
                    onChange={(e) => setEditValues((prev) => ({ ...prev, weight: e.target.value }))}
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="Вес (кг)"
                  />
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

function LegacyClientSearchPage() {
  const { token } = useAuth();
  const [petTypes, setPetTypes] = useState([]);
  const [breeds, setBreeds] = useState([]);
  const [result, setResult] = useState([]);
  const [alt, setAlt] = useState([]);
  const [msg, setMsg] = useState('');
  const [searchPetTypeId, setSearchPetTypeId] = useState('');

  useEffect(() => {
    api('/api/meta/pet-types').then(setPetTypes).catch(() => setPetTypes([]));
    api('/api/meta/breeds').then(setBreeds).catch(() => setBreeds([]));
  }, []);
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
      const breedIdRaw = f.get('breedId');
      const breedRow = breeds.find((b) => String(b.BreedId) === String(breedIdRaw));
      const breedName = breedRow ? breedRow.BreedName : '';
      const data = await api('/api/client/bookings/search', {
        method: 'POST',
        token,
        body: {
          checkInDate: checkIn,
          checkOutDate: checkOut,
          petTypeId,
          breed: breedName,
          weight: f.get('weight') ? Number(f.get('weight')) : null,
          specialNeeds: f.get('specialNeeds'),
          ageYears: f.get('ageYears') ? Number(f.get('ageYears')) : null
        }
      });
      setMsg('');
      setResult(data.availableRooms || []);
      setAlt(data.alternatives || []);
    } catch (err) { setMsg(err.message); }
  }
  return (
    <>
      <section className="card">
        <h3>Поиск доступных мест</h3>
        <form onSubmit={submit} className="form">
          <p><strong>Период размещения:</strong> с ... по ...</p>
          <div className="grid">
            <input name="checkInDate" type="date" required aria-label="Дата заезда" />
            <input name="checkOutDate" type="date" required aria-label="Дата выезда" />
            <select
              name="petTypeId"
              required
              value={searchPetTypeId}
              onChange={(e) => setSearchPetTypeId(e.target.value)}
            >
              <option value="">Тип питомца</option>
              {petTypes.map((pt) => <option value={pt.PetTypeId} key={pt.PetTypeId}>{pt.TypeName}</option>)}
            </select>
            <select name="breedId">
              <option value="">Порода (необязательно)</option>
              {breeds
                .filter((b) => !searchPetTypeId || String(b.PetTypeId) === String(searchPetTypeId))
                .map((b) => <option value={b.BreedId} key={b.BreedId}>{b.BreedName}</option>)}
            </select>
            <input name="ageYears" type="number" min="0" step="1" placeholder="Возраст (лет)" />
            <input name="weight" type="number" min="0.001" step="0.001" placeholder="Вес (кг)" />
          </div>
          <input name="specialNeeds" placeholder="Аллергии и особенности" />
          <button type="submit">Найти</button>
        </form>
        {msg && <p className={messageClass(msg)}>{msg}</p>}
      </section>
      <section>
        <h3>Совпадения</h3>
        {result.length === 0 ? <p>Нет данных</p> : (
          <div className="grid">
            {result.map((r) => (
              <div className="card" key={r.RoomId}>
                <strong>Номер {r.RoomNumber}</strong>
                <p>ID номера: {r.RoomId}</p>
                <p>Тип: {r.TypeName}</p>
                <p>Цена за ночь: {formatMoney(r.PricePerNight)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <h3>Альтернативы при отсутствии совпадений</h3>
        {alt.length === 0 ? <p>Нет данных</p> : (
          <div className="grid">
            {alt.map((a, index) => (
              <div className="card" key={`${a.RoomNumber}-${index}`}>
                <strong>Номер {a.RoomNumber}</strong>
                <p>Предложенный заезд: {String(a.SuggestedCheckIn).slice(0, 10)}</p>
                <p>Предложенный выезд: {String(a.SuggestedCheckOut).slice(0, 10)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function LegacyClientBookingsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/client/bookings', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  async function cancelBooking(bookingId) {
    try {
      await api(`/api/client/bookings/${bookingId}/cancel`, { method: 'PATCH', token });
      setMsg(`Бронирование ${bookingId} отменено`);
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }
  return (
    <section>
      <div className="row">
        <Link to="/?cabinet=1">Вернуться в кабинет</Link>
      </div>
      <h3>Мои бронирования</h3>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {rows.length === 0 ? <p>Нет данных</p> : rows.map((b) => (
        <div key={b.BookingId} className="card">
          <strong>{b.BookingNumber}</strong>
          <p>Статус: <span className={statusClass(b.StatusName)}>{statusRu(b.StatusName)}</span></p>
          <p>Номер: {b.RoomNumber}</p>
          <p>Питомец: {b.PetName}</p>
          <p>Период: {String(b.CheckInDate).slice(0, 10)} - {String(b.CheckOutDate).slice(0, 10)}</p>
          <p>Стоимость: {formatMoney(b.TotalPrice)}</p>
          {b.StatusName === 'Pending' || b.StatusName === 'Confirmed' ? (
            <button type="button" onClick={() => cancelBooking(b.BookingId)}>Отменить</button>
          ) : (
            <p>Отмена недоступна</p>
          )}
        </div>
      ))}
    </section>
  );
}

function LegacyClientCreateBookingPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [pets, setPets] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState({
    petId: '',
    roomId: '',
    checkInDate: '',
    checkOutDate: '',
    specialRequests: ''
  });

  useEffect(() => {
    api('/api/client/pets', { token }).then(setPets).catch(() => setPets([]));
    api('/api/public/rooms').then(setRooms).catch(() => setRooms([]));
  }, [token]);

  const selectedPet = pets.find((p) => String(p.PetId) === String(form.petId));
  const filteredRooms = selectedPet
    ? rooms.filter((r) => {
      if (r.AllowedPetTypeId == null || r.AllowedPetTypeId === '') return true;
      return Number(r.AllowedPetTypeId) === Number(selectedPet.PetTypeId);
    })
    : rooms;

  async function submit(e) {
    e.preventDefault();
    try {
      const data = await api('/api/client/bookings', {
        method: 'POST',
        token,
        body: {
          petId: Number(form.petId),
          roomId: Number(form.roomId),
          checkInDate: form.checkInDate,
          checkOutDate: form.checkOutDate,
          specialRequests: form.specialRequests,
          vaccinationDocsAcknowledged: true
        }
      });
      setMsg(`Создано: ${data.bookingNumber}`);
      setForm({ petId: '', roomId: '', checkInDate: '', checkOutDate: '', specialRequests: '' });
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  return (
    <section>
      <h3>Оформить бронирование</h3>
      <form className="form" onSubmit={submit}>
        <select
          value={form.petId}
          required
          onChange={(e) => setForm((prev) => ({ ...prev, petId: e.target.value }))}
        >
          <option value="">Выберите питомца (ID)</option>
          {pets.map((p) => <option value={p.PetId} key={p.PetId}>{p.PetName} (ID: {p.PetId})</option>)}
        </select>
        <select
          value={form.roomId}
          required
          onChange={(e) => setForm((prev) => ({ ...prev, roomId: e.target.value }))}
        >
          <option value="">Выберите номер (ID)</option>
          {filteredRooms.map((r) => (
            <option value={r.RoomId} key={r.RoomId}>
              Номер {r.RoomNumber} (ID: {r.RoomId}){r.Purpose ? ` — ${String(r.Purpose).replace(/^Назначение:\s*/i, '')}` : ''}
            </option>
          ))}
        </select>
        {selectedPet && filteredRooms.length === 0 ? (
          <p className="message-error">Для выбранного питомца сейчас нет подходящих номеров.</p>
        ) : null}
        <input
          type="date"
          min={toDateInputValue()}
          value={form.checkInDate}
          required
          onChange={(e) => setForm((prev) => ({ ...prev, checkInDate: e.target.value }))}
        />
        <input
          type="date"
          value={form.checkOutDate}
          required
          onChange={(e) => setForm((prev) => ({ ...prev, checkOutDate: e.target.value }))}
        />
        <input
          value={form.specialRequests}
          onChange={(e) => setForm((prev) => ({ ...prev, specialRequests: e.target.value }))}
          placeholder="Особые пожелания"
        />
        <button type="submit">Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
    </section>
  );
}

function LegacyClientReviewPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [completedBookings, setCompletedBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [form, setForm] = useState({ bookingId: '', rating: '5', comment: '' });
  const [reviewToDelete, setReviewToDelete] = useState(null);

  const load = () => {
    api('/api/client/bookings/completed', { token }).then(setCompletedBookings).catch(() => setCompletedBookings([]));
    api('/api/client/reviews', { token }).then(setReviews).catch(() => setReviews([]));
  };
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    try {
      if (editingReviewId) {
        await api(`/api/client/reviews/${editingReviewId}`, {
          method: 'PUT',
          token,
          body: { rating: Number(form.rating), comment: form.comment }
        });
        setMsg('Отзыв обновлен');
      } else {
        await api('/api/client/reviews', {
          method: 'POST',
          token,
          body: { bookingId: Number(form.bookingId), rating: Number(form.rating), comment: form.comment }
        });
        setMsg('Отзыв сохранен');
      }
      setForm({ bookingId: '', rating: '5', comment: '' });
      setEditingReviewId(null);
      load();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }

  async function removeReview(reviewId) {
    try {
      await api(`/api/client/reviews/${reviewId}`, { method: 'DELETE', token });
      setMsg('Отзыв удален');
      if (editingReviewId === reviewId) {
        setEditingReviewId(null);
        setForm({ bookingId: '', rating: '5', comment: '' });
      }
      load();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }

  return (
    <section>
      <div className="row">
        <Link to="/?cabinet=1">Вернуться в кабинет</Link>
      </div>
      <h3>{editingReviewId ? 'Редактировать отзыв' : 'Оставить отзыв'}</h3>
      <form onSubmit={submit} className="form">
        <select
          value={form.bookingId}
          onChange={(e) => setForm((prev) => ({ ...prev, bookingId: e.target.value }))}
          required={!editingReviewId}
          disabled={Boolean(editingReviewId)}
        >
          <option value="">Выберите завершенное бронирование</option>
          {completedBookings.map((b) => (
            <option value={b.BookingId} key={b.BookingId}>{b.BookingNumber}</option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          max="5"
          value={form.rating}
          onChange={(e) => setForm((prev) => ({ ...prev, rating: e.target.value }))}
          placeholder="Оценка (1-5)"
          required
        />
        <input
          value={form.comment}
          onChange={(e) => setForm((prev) => ({ ...prev, comment: e.target.value }))}
          placeholder="Комментарий"
        />
        <button type="submit">Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}

      <h3>Мои отзывы</h3>
      {reviews.length === 0 ? <p>Нет данных</p> : reviews.map((r) => (
        <div className="card" key={r.ReviewId}>
          <strong>{r.BookingNumber}</strong>
          <p>Оценка: {r.Rating}</p>
          <p>Комментарий: {r.Comment || 'нет'}</p>
          {r.AdminReply ? (
            <p className="admin-reply-public"><strong>Ответ гостиницы:</strong> {r.AdminReply}</p>
          ) : null}
          <div className="row">
            <button
              type="button"
              onClick={() => {
                setEditingReviewId(r.ReviewId);
                setForm({ bookingId: String(r.BookingId), rating: String(r.Rating), comment: r.Comment || '' });
              }}
            >
              Редактировать
            </button>
            <button type="button" onClick={() => setReviewToDelete(r.ReviewId)}>Удалить</button>
          </div>
        </div>
      ))}
      <ConfirmModal
        open={Boolean(reviewToDelete)}
        title="Удалить отзыв?"
        text="Это действие нельзя отменить."
        onCancel={() => setReviewToDelete(null)}
        onConfirm={() => {
          if (reviewToDelete) {
            removeReview(reviewToDelete);
          }
          setReviewToDelete(null);
        }}
      />
    </section>
  );
}

function LegacyClientVideoPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/client/cameras/live', { token }).then(setRows).catch(() => setRows([])); }, []);
  return (
    <section>
      <div className="row">
        <Link to="/?cabinet=1">Вернуться в кабинет</Link>
      </div>
      <h3>Онлайн-видеотрансляции</h3>
      <p className="muted-hint">
        Здесь показаны камеры по вашим активным бронированиям (питомец уже заселен, статус «Подтверждено»).
        Трансляция появится, когда администратор или сотрудник укажет ссылку на поток для номера.
        Если видео не грузится, проверьте ссылку или откройте поток в новой вкладке браузера.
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
              <p>
                <a href={c.StreamUrl} target="_blank" rel="noreferrer" className="link-button">Открыть поток в отдельной вкладке</a>
              </p>
            </>
          ) : (
            <p className="muted-hint">
              Видеопоток для этого номера пока не настроен сотрудником гостиницы. Когда ссылка будет добавлена, плеер появится здесь после обновления страницы.
            </p>
          )}
        </div>
      ))}
    </section>
  );
}

function LegacyStaffPage() {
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
          <p>Вес: {data.Weight ?? 'не указан'}{data.Weight ? ' кг' : ''}</p>
          <p>Особенности: {data.SpecialNeeds || 'нет'}</p>
          {data.FeedingSchedule ? <p>Расписание кормления: {data.FeedingSchedule}</p> : null}
        </div>
      )}
    </section>
  );
}

function LegacyStaffCarePage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [bookings, setBookings] = useState([]);
  const [bookingId, setBookingId] = useState('');
  const [careType, setCareType] = useState('Feeding');
  const [notes, setNotes] = useState('');
  const [history, setHistory] = useState([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState([]);
  const loadHistory = () => api('/api/staff/care-records?days=7', { token }).then(setHistory).catch(() => setHistory([]));
  useEffect(() => {
    api('/api/staff/bookings/active', { token }).then(setBookings).catch(() => setBookings([]));
    loadHistory();
  }, [token]);
  async function send() {
    const selected = bookings.find((b) => String(b.BookingId) === String(bookingId));
    if (!selected) {
      setMsg('Ошибка: выберите бронирование');
      return;
    }
    try {
      await api('/api/staff/care-records', {
        method: 'POST',
        token,
        body: {
          bookingId: Number(selected.BookingId),
          petId: Number(selected.PetId),
          careType,
          notes
        }
      });
      const careTypeRu = careType === 'Feeding' ? 'Кормление' : careType === 'Walking' ? 'Выгул' : 'Прием лекарств';
      setMsg(`Отмечено: ${careTypeRu}`);
      loadHistory();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  async function removeSelectedHistory() {
    if (selectedHistoryIds.length === 0) return;
    try {
      await api('/api/staff/care-records', {
        method: 'DELETE',
        token,
        body: { ids: selectedHistoryIds }
      });
      setSelectedHistoryIds([]);
      setMsg('Выбранные записи ухода удалены');
      loadHistory();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  return (
    <section>
      <h3>Отметка выполнения услуг</h3>
      <div className="form">
        <select value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
          <option value="">Выберите бронирование</option>
          {bookings.filter((b) => b.StatusName === 'Confirmed' && b.ActualCheckInAt && !b.ActualCheckOutAt).map((b) => (
            <option value={b.BookingId} key={b.BookingId}>
              {b.BookingNumber} | {statusRu(b.StatusName)} | Номер {b.RoomNumber} | {b.PetName}
            </option>
          ))}
        </select>
        <select value={careType} onChange={(e) => setCareType(e.target.value)}>
          <option value="Feeding">Кормление</option>
          <option value="Walking">Выгул</option>
          <option value="Medication">Прием лекарств</option>
        </select>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Комментарий" />
        <button type="button" onClick={send}>Сохранить отметку</button>
      </div>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <h3 className="section-gap">История ухода за 7 дней</h3>
      <div className="row">
        <button type="button" onClick={removeSelectedHistory} disabled={selectedHistoryIds.length === 0}>Удалить выбранные</button>
      </div>
      {history.length === 0 ? <p>Нет данных</p> : (
        <div className="table-wrap">
          <table className="simple-table">
            <thead>
              <tr>
                <th></th>
                <th>Дата/время</th>
                <th>Бронь</th>
                <th>Номер</th>
                <th>Питомец</th>
                <th>Действие</th>
                <th>Комментарий</th>
                <th>Сотрудник</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.CareRecordId}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedHistoryIds.includes(h.CareRecordId)}
                      onChange={(e) => setSelectedHistoryIds((prev) => (
                        e.target.checked ? [...prev, h.CareRecordId] : prev.filter((id) => id !== h.CareRecordId)
                      ))}
                    />
                  </td>
                  <td>{new Date(h.CareDateTime).toLocaleString('ru-RU')}</td>
                  <td>{h.BookingNumber}</td>
                  <td>{h.RoomNumber}</td>
                  <td>{h.PetName}</td>
                  <td>{careRecordActionLabel(h)}</td>
                  <td>{careRecordNotesDisplay(h)}</td>
                  <td>{h.EmployeeName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function LegacyStaffReceptionPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [bookings, setBookings] = useState([]);
  const [bookingId, setBookingId] = useState('');
  const [history, setHistory] = useState([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState([]);
  const loadHistory = () => api('/api/staff/reception-history?days=7', { token }).then(setHistory).catch(() => setHistory([]));
  const loadBookings = () => api('/api/staff/bookings/active', { token }).then(setBookings).catch(() => setBookings([]));
  useEffect(() => {
    loadBookings();
    loadHistory();
  }, [token]);
  async function submit(path, bookingId) {
    try {
      await api(`/api/staff/bookings/${bookingId}/${path}`, { method: 'POST', token });
      setMsg(path === 'check-in' ? 'Оформлен прием питомца' : 'Оформлена выдача питомца');
      loadHistory();
      loadBookings();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  async function clearSelectedReception() {
    if (selectedHistoryIds.length === 0) return;
    try {
      await api('/api/staff/reception-history', {
        method: 'DELETE',
        token,
        body: { ids: selectedHistoryIds }
      });
      setSelectedHistoryIds([]);
      setMsg('Выбранные отметки приёма/выдачи очищены');
      loadHistory();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  return (
    <section>
      <h3>Оформление приема/выдачи питомца</h3>
      <div className="form">
        <select value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
          <option value="">Выберите бронирование</option>
          {bookings.map((b) => (
            <option value={b.BookingId} key={b.BookingId}>
              {b.BookingNumber} | {statusRu(b.StatusName)} | Номер {b.RoomNumber} | {b.PetName}
            </option>
          ))}
        </select>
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
          <button
            type="button"
            onClick={() => submit('check-out', bookingId)}
            disabled={!bookingId || (() => {
              const b = bookings.find((x) => String(x.BookingId) === String(bookingId));
              return !b || b.StatusName !== 'Confirmed' || !b.ActualCheckInAt || Boolean(b.ActualCheckOutAt);
            })()}
          >
            Оформить выдачу
          </button>
        </div>
      </div>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <h3 className="section-gap">История приема/выдачи за 7 дней</h3>
      <div className="row">
        <button type="button" onClick={clearSelectedReception} disabled={selectedHistoryIds.length === 0}>Очистить выбранные</button>
      </div>
      {history.length === 0 ? <p>Нет данных</p> : (
        <div className="table-wrap">
          <table className="simple-table">
            <thead>
              <tr>
                <th></th>
                <th>Бронь</th>
                <th>Номер</th>
                <th>Питомец</th>
                <th>Клиент</th>
                <th>Прибыл</th>
                <th>Убыл</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.BookingId}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedHistoryIds.includes(h.BookingId)}
                      onChange={(e) => setSelectedHistoryIds((prev) => (
                        e.target.checked ? [...prev, h.BookingId] : prev.filter((id) => id !== h.BookingId)
                      ))}
                    />
                  </td>
                  <td>{h.BookingNumber}</td>
                  <td>{h.RoomNumber}</td>
                  <td>{h.PetName}</td>
                  <td>{h.ClientName}</td>
                  <td>{h.ActualCheckInAt ? new Date(h.ActualCheckInAt).toLocaleString('ru-RU') : '—'}</td>
                  <td>{h.ActualCheckOutAt ? new Date(h.ActualCheckOutAt).toLocaleString('ru-RU') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function LegacyStaffCamerasPage() {
  const { token } = useAuth();
  const [msg, setMsg] = useState('');
  const [rooms, setRooms] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [previewRoomId, setPreviewRoomId] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  useEffect(() => {
    api('/api/public/rooms').then(setRooms).catch(() => setRooms([]));
  }, []);
  useEffect(() => {
    api('/api/staff/cameras', { token }).then(setCameras).catch(() => setCameras([]));
  }, [token, refreshTick]);
  const selectedPreview = cameras.find((c) => String(c.RoomId) === String(previewRoomId));
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api(`/api/staff/cameras/${Number(f.get('roomId'))}`, {
        method: 'PUT',
        token,
        body: {
          cameraName: f.get('cameraName'),
          streamUrl: f.get('streamUrl'),
          isActive: String(f.get('isActive')).toLowerCase() !== 'false'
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
        <select name="roomId" required>
          <option value="">Выберите номер</option>
          {rooms.map((r) => <option value={r.RoomId} key={r.RoomId}>Номер {r.RoomNumber} (ID: {r.RoomId})</option>)}
        </select>
        <input name="cameraName" placeholder="Название камеры" />
        <input name="streamUrl" placeholder="Ссылка на поток" />
        <select name="isActive" defaultValue="true">
          <option value="true">Активна</option>
          <option value="false">Неактивна</option>
        </select>
        <button type="submit">Сохранить</button>
      </form>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      <section className="card">
        <h3>Просмотр камеры по номеру</h3>
        <div className="form">
          <select value={previewRoomId} onChange={(e) => setPreviewRoomId(e.target.value)}>
            <option value="">Выберите номер для просмотра</option>
            {cameras.map((c) => (
              <option value={c.RoomId} key={`cam-${c.RoomId}`}>
                Номер {c.RoomNumber} {c.CameraName ? `| ${c.CameraName}` : '| камера не названа'}
              </option>
            ))}
          </select>
        </div>
        {!selectedPreview ? (
          <p>Выберите номер, чтобы посмотреть поток.</p>
        ) : !selectedPreview.IsActive ? (
          <p className="muted-hint">Камера для этого номера отключена.</p>
        ) : selectedPreview.StreamUrl ? (
          <>
            <StreamPreview streamUrl={selectedPreview.StreamUrl} />
            <p>
              <a href={selectedPreview.StreamUrl} target="_blank" rel="noreferrer" className="link-button">Открыть поток в отдельной вкладке</a>
            </p>
          </>
        ) : (
          <p className="muted-hint">Для выбранного номера поток пока не задан.</p>
        )}
      </section>
    </section>
  );
}

function LegacyAdminReviewsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [replyDraft, setReplyDraft] = useState({});
  const load = () => api('/api/admin/reviews', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [token]);
  useEffect(() => {
    setReplyDraft((prev) => {
      const next = { ...prev };
      rows.forEach((r) => {
        if (next[r.ReviewId] === undefined) {
          next[r.ReviewId] = r.AdminReply || '';
        }
      });
      return next;
    });
  }, [rows]);
  async function saveReply(reviewId) {
    try {
      await api(`/api/admin/reviews/${reviewId}/reply`, {
        method: 'PUT',
        token,
        body: { adminReply: replyDraft[reviewId] ?? '' }
      });
      setMsg('Ответ к отзыву сохранён');
      load();
    } catch (e) {
      setMsg(`Ошибка: ${e.message}`);
    }
  }
  async function hideReview(reviewId, tag) {
    try {
      await api(`/api/admin/reviews/${reviewId}/hide`, {
        method: 'PUT',
        token,
        body: {
          moderationTag: tag,
          moderationNote: tag === 'spam' ? 'Помечено как спам' : 'Помечено как агрессивный контент'
        }
      });
      setMsg('Отзыв скрыт с публикации');
      load();
    } catch (e) {
      setMsg(`Ошибка: ${e.message}`);
    }
  }
  return (
    <section>
      <div className="row">
        <Link to="/reviews">Публичная лента отзывов</Link>
      </div>
      <h3>Отзывы — модерация и ответы</h3>
      <p className="muted-hint">
        Ответ клиенту публикуется на странице отзывов. «Скрыть» убирает отзыв из публичной ленты (спам или оскорбления) — запись в базе сохраняется.
      </p>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {rows.length === 0 ? <p>Нет отзывов</p> : rows.map((r) => (
        <div className="card" key={r.ReviewId}>
          <strong>{r.BookingNumber}</strong>
          {r.IsHidden ? (
            <p className="muted-hint"><strong>Скрыт с публикации:</strong> {r.ModerationTag === 'aggressive' ? 'агрессия' : 'спам'}{r.ModerationNote ? ` — ${r.ModerationNote}` : ''}</p>
          ) : null}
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

function LegacyAdminPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState([]);
  useEffect(() => { api('/api/admin/unfulfilled-demand/stats', { token }).then(setStats).catch(() => setStats([])); }, []);
  return <List title="Статистика нереализованного спроса" items={stats.map((s) => `${s.PetType}: ${s.RequestsCount}`)} />;
}

function LegacyAdminRoomsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoom, setEditRoom] = useState({ roomNumber: '', roomTypeId: '', maxPets: '', pricePerNight: '', isActive: true });
  const [roomToDelete, setRoomToDelete] = useState(null);
  const load = () => api('/api/admin/rooms', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  async function create(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api('/api/admin/rooms', {
        method: 'POST',
        token,
        body: {
          roomNumber: f.get('roomNumber'),
          roomTypeId: Number(f.get('roomTypeId')),
          maxPets: Number(f.get('maxPets')),
          pricePerNight: Number(f.get('pricePerNight')),
          isActive: true
        }
      });
      load();
      setMsg('Номер добавлен');
      e.target.reset();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  async function remove(roomId) {
    try {
      await api(`/api/admin/rooms/${roomId}`, { method: 'DELETE', token });
      load();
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
          isActive: Boolean(editRoom.isActive)
        }
      });
      setMsg('Номер обновлен');
      setEditingRoomId(null);
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }

  return (
    <section>
      <SimpleForm title="Управлять номерами" subtitle="Добавить номер" fields={['roomNumber', 'roomTypeId', 'maxPets', 'pricePerNight']} onSubmit={create} message={msg} />
      <p className="form-subtitle">Редактировать/удалить номер</p>
      {rows.map((r) => (
        <div className="card" key={r.RoomId}>
          <strong>Номер {r.RoomNumber}</strong>
          <p>ID номера: {r.RoomId}</p>
          <p>Тип номера (ID): {r.RoomTypeId}</p>
          <p>Максимум питомцев: {r.MaxPets}</p>
          <p>Цена за ночь: {formatMoney(r.PricePerNight)}</p>
          <p>Статус: {r.IsActive ? 'Активен' : 'Неактивен'}</p>
          {editingRoomId === r.RoomId ? (
            <div className="form">
              <input value={editRoom.roomNumber} onChange={(e) => setEditRoom((p) => ({ ...p, roomNumber: e.target.value }))} placeholder="Номер комнаты" />
              <input value={editRoom.roomTypeId} onChange={(e) => setEditRoom((p) => ({ ...p, roomTypeId: e.target.value }))} placeholder="ID типа комнаты" type="number" />
              <input value={editRoom.maxPets} onChange={(e) => setEditRoom((p) => ({ ...p, maxPets: e.target.value }))} placeholder="Максимум питомцев" type="number" />
              <input value={editRoom.pricePerNight} onChange={(e) => setEditRoom((p) => ({ ...p, pricePerNight: e.target.value }))} placeholder="Цена за ночь" type="number" step="0.01" />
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
                    isActive: Boolean(r.IsActive)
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
          if (roomToDelete) {
            remove(roomToDelete);
          }
          setRoomToDelete(null);
        }}
      />
    </section>
  );
}

function LegacyAdminServicesPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [editService, setEditService] = useState({ serviceName: '', description: '', price: '', isActive: true });
  const [serviceToDelete, setServiceToDelete] = useState(null);
  const load = () => api('/api/admin/services', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  async function create(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api('/api/admin/services', {
        method: 'POST',
        token,
        body: {
          serviceName: f.get('serviceName'),
          description: f.get('description'),
          price: Number(f.get('price')),
          isActive: true
        }
      });
      setMsg('Услуга добавлена');
      load();
      e.target.reset();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  async function remove(serviceId) {
    try {
      await api(`/api/admin/services/${serviceId}`, { method: 'DELETE', token });
      load();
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
          isActive: Boolean(editService.isActive)
        }
      });
      setMsg('Услуга обновлена');
      setEditingServiceId(null);
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  return (
    <section>
      <SimpleForm title="Управлять услугами" subtitle="Добавить услугу" fields={['serviceName', 'description', 'price']} onSubmit={create} message={msg} />
      <p className="form-subtitle">Редактировать/удалить услуги</p>
      {rows.map((s) => (
        <div className="card" key={s.ServiceId}>
          <strong>{s.ServiceName}</strong>
          <p>ID услуги: {s.ServiceId}</p>
          <p>Краткое описание: {s.Description || 'нет'}</p>
          <p>Полное описание: {s.DescriptionFull || 'нет'}</p>
          <p>Длительность: {s.DurationMinutes ? `${s.DurationMinutes} мин` : 'не указана'}</p>
          <p>Популярная: {s.IsPopular ? 'Да' : 'Нет'}</p>
          <p>Цена: {formatMoney(s.Price)}</p>
          <p>Статус: {s.IsActive ? 'Активна' : 'Неактивна'}</p>
          {editingServiceId === s.ServiceId ? (
            <div className="form">
              <input value={editService.serviceName} onChange={(e) => setEditService((p) => ({ ...p, serviceName: e.target.value }))} placeholder="Название услуги" />
              <input value={editService.description} onChange={(e) => setEditService((p) => ({ ...p, description: e.target.value }))} placeholder="Описание" />
              <input value={editService.price} onChange={(e) => setEditService((p) => ({ ...p, price: e.target.value }))} type="number" step="0.01" placeholder="Цена" />
              <select value={String(editService.isActive)} onChange={(e) => setEditService((p) => ({ ...p, isActive: e.target.value === 'true' }))}>
                <option value="true">Активна</option>
                <option value="false">Неактивна</option>
              </select>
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
                    isActive: Boolean(s.IsActive)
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
          if (serviceToDelete) {
            remove(serviceToDelete);
          }
          setServiceToDelete(null);
        }}
      />
    </section>
  );
}

function LegacyAdminBookingsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api('/api/admin/bookings/calendar', { token }).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  async function action(bookingId, type) {
    try {
      await api(`/api/admin/bookings/${bookingId}/${type}`, { method: 'POST', token });
      setMsg(type === 'confirm' ? 'Бронирование подтверждено' : 'Бронирование отклонено');
      load();
    } catch (err) { setMsg(`Ошибка: ${err.message}`); }
  }
  return (
    <section>
      <h3>Управлять бронированиями (календарь занятости)</h3>
      {msg && <p className={messageClass(msg)}>{msg}</p>}
      {rows.map((b) => (
        <div className="card" key={b.BookingId}>
          <strong>{b.BookingNumber}</strong>
          <p>Статус: <span className={statusClass(b.StatusName)}>{statusRu(b.StatusName)}</span></p>
          <p>Клиент: {b.ClientName}</p>
          <p>Питомец: {b.PetName}</p>
          <p>Номер: {b.RoomNumber}</p>
          <p>Период: {b.CheckInDate?.slice(0, 10)} - {b.CheckOutDate?.slice(0, 10)}</p>
          <div className="row">
            <button type="button" onClick={() => action(b.BookingId, 'confirm')} disabled={b.StatusName !== 'Pending'}>Подтвердить</button>
            <button type="button" onClick={() => action(b.BookingId, 'reject')} disabled={b.StatusName !== 'Pending'}>Отклонить</button>
          </div>
        </div>
      ))}
    </section>
  );
}

function LegacyAdminEmployeesPage() {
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
    if (!fn.ok) {
      setMsg(`Ошибка: ${fn.msg}`);
      return;
    }
    const phoneNorm = applyPhoneMask(createPhone);
    if (phoneNorm && !isPhoneCompleteBY(phoneNorm)) {
      setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__ или оставьте пустым');
      return;
    }
    try {
      await api('/api/admin/employees', {
        method: 'POST',
        token,
        body: {
          email: String(f.get('email') || '').trim(),
          password: String(f.get('password') || ''),
          fullName,
          phone: phoneNorm.trim() || null
        }
      });
      setMsg('Сотрудник добавлен');
      e.target.reset();
      setCreatePhone('');
      load();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  async function save() {
    if (!editingId) return;
    const fn = validateFullNameClient(edit.fullName);
    if (!fn.ok) {
      setMsg(`Ошибка: ${fn.msg}`);
      return;
    }
    const phoneNorm = applyPhoneMask(edit.phone);
    if (phoneNorm && !isPhoneCompleteBY(phoneNorm)) {
      setMsg('Ошибка: укажите телефон полностью в формате +375 (__) ___-__-__ или оставьте пустым');
      return;
    }
    try {
      const body = {
        fullName: edit.fullName.trim(),
        phone: phoneNorm.trim() || null
      };
      if (edit.password.trim()) {
        body.password = edit.password;
      }
      await api(`/api/admin/employees/${editingId}`, { method: 'PUT', token, body });
      setMsg('Данные сохранены');
      setEditingId(null);
      setEdit({ fullName: '', phone: '', password: '' });
      load();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
  }
  async function deactivate(userId) {
    try {
      await api(`/api/admin/employees/${userId}`, { method: 'DELETE', token });
      setMsg('Сотрудник деактивирован');
      load();
    } catch (err) {
      setMsg(`Ошибка: ${err.message}`);
    }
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
        <input
          value={createPhone}
          onChange={(ev) => setCreatePhone(applyPhoneMask(ev.target.value))}
          placeholder="+375 (__) ___-__-__"
          autoComplete="tel"
        />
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
                  setEdit({
                    fullName: u.FullName || '',
                    phone: u.Phone ? applyPhoneMask(u.Phone) : '',
                    password: ''
                  });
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
          if (toDeactivate) {
            deactivate(toDeactivate);
          }
          setToDeactivate(null);
        }}
      />
    </section>
  );
}

function List({ title, items }) {
  return (
    <section>
      <h3>{title}</h3>
      {items.length === 0 ? <p>Нет данных</p> : (
        <div className="grid">
          {items.map((x, i) => <div className="card" key={`${x}-${i}`}>{x}</div>)}
        </div>
      )}
    </section>
  );
}


function BookingActionForm({ onAction }) {
  const [bookingId, setBookingId] = useState('');
  return (
    <div className="form">
      <input value={bookingId} onChange={(e) => setBookingId(e.target.value)} placeholder="bookingId" />
      <div className="row">
        <button type="button" onClick={() => onAction('check-in', bookingId)}>Оформить прием</button>
        <button type="button" onClick={() => onAction('check-out', bookingId)}>Оформить выдачу</button>
      </div>
    </div>
  );
}

function PetPhotoForm({ petId, token, onSaved }) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');
  const [pickedFileName, setPickedFileName] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    if (!photoFile) {
      setPreviewUrl('');
      return undefined;
    }
    const preview = URL.createObjectURL(photoFile);
    setPreviewUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [photoFile]);

  async function onFilePick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateImageFile(file);
    if (error) {
      setPhotoFile(null);
      setPickedFileName('');
      setMsg(`Ошибка: ${error}`);
      return;
    }
    setPhotoFile(file);
    setPickedFileName(file.name);
    setMsg(`Файл выбран: ${file.name}`);
  }

  async function save() {
    if (!value.trim() && !photoFile) return;
    try {
      let filePath = value.trim();
      if (photoFile) {
        const uploaded = await uploadFile('/api/files/upload', photoFile, { token, folder: 'pets' });
        filePath = uploaded.filePath;
      }
      await api('/api/files/link', {
        method: 'POST',
        token,
        body: {
          entityType: 'Pet',
          entityId: petId,
          fileName: `pet-${petId}`,
          filePath,
          mimeType: filePath.startsWith('/api/uploads/') ? 'image/upload' : 'image/url',
          isMain: true
        }
      });
      setValue('');
      setPhotoFile(null);
      setPickedFileName('');
      setMsg('Фото сохранено');
      onSaved();
    } catch (error) {
      setMsg(error.message);
    }
  }

  return (
    <div className="form">
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ссылка на фото питомца" />
      <input type="file" accept="image/*" onChange={onFilePick} />
      {pickedFileName && <span>Выбрано с устройства: {pickedFileName}</span>}
      {previewUrl && <img src={previewUrl} alt="Предпросмотр фото питомца" className="upload-preview" />}
      <button type="button" onClick={save}>Сохранить фото</button>
      {msg && <span className={messageClass(msg)}>{msg}</span>}
    </div>
  );
}


export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="reviews" element={<PublicReviewsPage />} />
        <Route path="admin/reviews" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminReviewsPage /></ProtectedRoute>} />
        <Route path="rooms" element={<RoomsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="login" element={<LoginPage />} />

        <Route path="client" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><Navigate to="/" replace /></ProtectedRoute>} />
        <Route path="client/profile" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientProfilePage /></ProtectedRoute>} />
        <Route path="client/pets" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientPetsPage /></ProtectedRoute>} />
        <Route path="client/search" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientSearchPage /></ProtectedRoute>} />
        <Route path="client/create-booking" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientCreateBookingPage /></ProtectedRoute>} />
        <Route path="client/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientBookingsPage /></ProtectedRoute>} />
        <Route path="client/review" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientReviewPage /></ProtectedRoute>} />
        <Route path="client/video" element={<ProtectedRoute allowRoles={[ROLE_IDS.CLIENT]}><ClientVideoPage /></ProtectedRoute>} />

        <Route path="staff" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffPage /></ProtectedRoute>} />
        <Route path="staff/pet-info" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><Navigate to="/staff" replace /></ProtectedRoute>} />
        <Route path="staff/care" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCarePage /></ProtectedRoute>} />
        <Route path="staff/reception" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffReceptionPage /></ProtectedRoute>} />
        <Route path="staff/cameras" element={<ProtectedRoute allowRoles={[ROLE_IDS.EMPLOYEE, ROLE_IDS.ADMIN]}><StaffCamerasPage /></ProtectedRoute>} />
        <Route path="admin" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminPage /></ProtectedRoute>} />
        <Route path="admin/rooms" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminRoomsPage /></ProtectedRoute>} />
        <Route path="admin/services" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminServicesPage /></ProtectedRoute>} />
        <Route path="admin/bookings" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminBookingsPage /></ProtectedRoute>} />
        <Route path="admin/employees" element={<ProtectedRoute allowRoles={[ROLE_IDS.ADMIN]}><AdminEmployeesPage /></ProtectedRoute>} />
      </Route>
    </Routes>
  );
}
