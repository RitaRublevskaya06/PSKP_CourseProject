import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api';
import { ROLE_IDS, ROLE_LABEL } from '../constants';

function ScrollToTopFab() {
  const { pathname, search } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const root = document.documentElement;
      const body = document.body;
      const height = Math.max(root.scrollHeight, body?.scrollHeight || 0, root.clientHeight);
      const canScroll = height > window.innerHeight + 48;
      setVisible(canScroll && window.scrollY > 220);
    };
    update();
    const t1 = setTimeout(update, 120);
    const t2 = setTimeout(update, 500);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [pathname, search]);

  if (!visible) return null;
  return createPortal(
    <button
      type="button"
      className="scroll-top-fab"
      aria-label="Наверх"
      title="Наверх"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      ↑
    </button>,
    document.body
  );
}

export default function Layout() {
  const { user, token, logout } = useAuth();
  const role = user?.roleId;
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isClientCabinetOpen, setIsClientCabinetOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (role !== ROLE_IDS.CLIENT) return;
    const params = new URLSearchParams(location.search);
    if (params.get('cabinet') === '1') {
      setIsClientCabinetOpen(true);
      params.delete('cabinet');
      const nextSearch = params.toString();
      navigate(
        { pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' },
        { replace: true }
      );
    }
  }, [location.pathname, location.search, navigate, role]);

  useEffect(() => {
    if (!user?.id || !token) {
      setAvatarUrl('');
      return;
    }
    api(`/api/files/user/${user.id}`, { token })
      .then((files) => setAvatarUrl(files[0]?.FilePath || ''))
      .catch(() => setAvatarUrl(''));
  }, [user?.id, token]);

  return (
    <main className="container">
      <div className="layout-head-plain">
      <header className="app-header">
        <div className="brand-block">
          <h1>ZooHotel</h1>
          <p className="subtitle">Веб-приложение гостиницы для питомцев</p>
        </div>
        <div className="statusbar top-right-controls">
          {user ? (
            <div className="user-tools">
              <div className="header-avatar-wrap" title="Фото пользователя">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="avatar" className="header-avatar" />
                ) : (
                  <div className="header-avatar-placeholder" aria-label="Плейсхолдер фото пользователя">
                    {((user.fullName || user.name || user.email || '?').trim()[0] || '?').toUpperCase()}
                  </div>
                )}
              </div>
              <span>{user.fullName || user.name} ({ROLE_LABEL[user.roleId]})</span>
              {role === ROLE_IDS.CLIENT && (
                <button type="button" className="cabinet-turquoise-btn" onClick={() => setIsClientCabinetOpen(true)}>
                  Кабинет
                </button>
              )}
              <button type="button" className="danger-btn" onClick={logout}>Выйти</button>
            </div>
          ) : (
            <div className="guest-tools">
              <span>Режим гостя</span>
              <Link to="/register">Регистрация</Link>
              <Link to="/login">Вход</Link>
            </div>
          )}
        </div>
      </header>

      <nav className="menu">
        <NavLink to="/" end>Главная</NavLink>
        {role === ROLE_IDS.ADMIN && <NavLink to="/admin/employees" end>Сотрудники</NavLink>}
        <NavLink to={role === ROLE_IDS.ADMIN ? '/admin/services' : '/services'} end>Услуги</NavLink>
        <NavLink to={role === ROLE_IDS.ADMIN ? '/admin/rooms' : '/rooms'} end>Номера</NavLink>
        <NavLink to={role === ROLE_IDS.ADMIN ? '/admin/reviews' : '/reviews'} end>Отзывы</NavLink>

        {role === ROLE_IDS.CLIENT && (
          <>
            <NavLink to="/client/search" end>Поиск мест</NavLink>
            <NavLink to="/client/create-booking" end>Бронирование</NavLink>
          </>
        )}
        {(role === ROLE_IDS.EMPLOYEE || role === ROLE_IDS.ADMIN) && (
          <>
            <NavLink to="/staff" end>Постояльцы</NavLink>
            <NavLink to="/staff/care" end>Уход</NavLink>
            <NavLink to="/staff/reception" end>Прием/выдача</NavLink>
            <NavLink to="/staff/cameras" end>Камеры</NavLink>
          </>
        )}
        {role === ROLE_IDS.ADMIN && (
          <>
            <NavLink to="/admin" end>Спрос</NavLink>
            <NavLink to="/admin/bookings" end>Брони</NavLink>
          </>
        )}
      </nav>
      </div>

      {isClientCabinetOpen && (
        <div className="modal-overlay" onClick={() => setIsClientCabinetOpen(false)}>
          <div className="modal-card modal-cabinet" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title-center">Мой кабинет</h3>
            <div className="modal-cabinet-actions">
              <button type="button" className="modal-nav-btn" onClick={() => { navigate('/client/profile'); setIsClientCabinetOpen(false); }}>Профиль</button>
              <button type="button" className="modal-nav-btn" onClick={() => { navigate('/client/pets'); setIsClientCabinetOpen(false); }}>Мои питомцы</button>
              <button type="button" className="modal-nav-btn" onClick={() => { navigate('/client/bookings'); setIsClientCabinetOpen(false); }}>Мои брони</button>
              <button type="button" className="modal-nav-btn" onClick={() => { navigate('/client/review'); setIsClientCabinetOpen(false); }}>Мои отзывы</button>
              <button type="button" className="modal-nav-btn" onClick={() => { navigate('/client/video'); setIsClientCabinetOpen(false); }}>Онлайн-видео</button>
            </div>
          </div>
        </div>
      )}

      <Outlet />
      <ScrollToTopFab />
    </main>
  );
}
