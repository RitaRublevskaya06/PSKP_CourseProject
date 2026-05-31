import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { roomPurposeParagraph, sizeCategoryLabelRu } from './pageHelpers';

const byn = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'BYN' });
const formatMoney = (value) => byn.format(Number(value || 0));

const ROOM_PURPOSE_BY_NUMBER = {
  '101': 'Назначение: вольер на улице для собак',
  '102': 'Назначение: клетка для грызунов',
  '103': 'Назначение: комната для кошек',
  '201': 'Назначение: комната для собак',
  '202': 'Назначение: комната для кошек',
  '301': 'Назначение: комната для кошек'
};

export function HomePage() {
  const faqCards = [
    { title: 'Кого мы заселяем', answer: ['Клинически здоровых привитых питомцев', 'С любым рационом (включая натуральный)', 'Требующих особый уход НЕ инфекционного происхождения', 'Мы НЕ принимаем животных с признаками инфекций'] },
    { title: 'Как забронировать номер',  answer: ['Онлайн', 'Оплата: наличные (по прибытию с питомцем)', 'Период — от 1 дня (день заезда и выезда оплачиваются полностью)', 'Перед бронированием — гостевой визит'] },
    { title: 'Что взять с собой',  answer: ['Питомца', 'Корм (или купить у нас)', 'Наполнитель (или купить у нас)', 'Миску, совок, лоток (или новые у нас)', 'По желанию: игрушки, лежанку, домик, когтеточку'] }
  ];
  const prices = [
    { title: 'Номер для кошек', price: '20 BYN/день', points: ['Возможен медицинский уход (согласовывается)'] },
    { title: 'Номер для собак', price: 'от 27 BYN/день', points: ['Для собак весом от 10 кг — 37 BYN/день', 'Медицинский уход по назначению врача'] },
    { title: 'Номер для грызунов', price: '15 BYN/день', points: ['Кролики, морские свинки, хомяки, крысы, шиншиллы', 'Просторные клетки, колесо, домик, сено входит в стоимость'] },
    { title: 'Номер для попугаев', price: '18 BYN/день', points: ['Волнистые, корелла, жако, ара, неразлучники', 'Большая клетка, жердочки, игрушки, затемнение по режиму сна'] }
  ];

  return (
    <section className="home-page">
      <div className="card">
        <img src="/api/uploads/rooms/glavnaya.jpg" alt="Зоогостиница ZooHotel" className="home-hero-image" />
      </div>

      <div className="card home-copy home-copy-tight">
        <h3>О нас</h3>
        <p>Гостиница для животных — это место, где ваш питомец будет чувствовать себя как дома.</p>
        <p>Мы создали пансионат с заботой о каждом хвосте, лапе и клюве. Наша команда — это не просто сотрудники, а люди, которые искренне любят животных.</p>
        <p>В отеле круглосуточно поддерживается комфортная температура, работает система вентиляции и видеонаблюдения. Мы строго соблюдаем санитарные нормы и принимаем только здоровых, вакцинированных питомцев.</p>
        <p>Наша цель — дать вам спокойствие во время отпуска или командировки. Каждый постоялец получает индивидуальный уход, своевременное кормление и внимание. Мы всегда на связи и готовы прислать вам фото- или видеоотчёт.</p>
        <p>Гостиница работает 365 дней в году. Приезжайте знакомиться — мы проводим гостевые визиты бесплатно.</p>
      </div>

      <div className="card">
        <h3>Заселение в зоогостиницу</h3>
        <div className="faq-grid">
          {faqCards.map((card) => (
            <article className="faq-hover-card" key={card.title}>
              <div className="faq-front">
                <span className="faq-front-title">{card.title}</span>
                <span className="faq-front-hint">{card.hint}</span>
              </div>
              <div className="faq-back">{card.answer.map((line) => <p key={line}>• {line}</p>)}</div>
            </article>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Наши цены</h3>
        <div className="price-grid">
          {prices.map((p) => (
            <article className="price-card" key={p.title}>
              <h4>{p.title}</h4>
              <p className="price-value">{p.price}</p>
              {p.points.map((point) => <p key={point}>◆ {point}</p>)}
              <Link to="/rooms" className="link-button">Подробнее</Link>
            </article>
          ))}
        </div>
      </div>

      <div className="card home-copy home-copy-tight">
        <h3>Мы вас слышим</h3>
        <p>Оставляйте ваши комментарии и идеи — мы всегда готовы доработать наши условия.</p>
        <p>Отправим видеоотчёт о довольном питомце</p>
        <p>Постоянно улучшаем условия в гостинице</p>
        <p>Быстро отвечаем на любые вопросы</p>
      </div>

      <div className="card home-copy home-copy-tight">
        <h3>Контакты</h3>
        <p>Телефоны: +375 (29) 123-45-67 (круглосуточно), +375 (11) 112-33-47 (администратор)</p>
        <p>Адрес: г. Минск, ул. Примерная, д. 10 (отель для животных)</p>
        <p>Время работы: пансионат — 24/7, администрация — 9:00–21:00</p>
        <p>Instagram: @zoohotel_example</p>
        <p>Telegram: t.me/zoohotel</p>
        <p>Viber: +375291234567</p>
      </div>
    </section>
  );
}

export function PublicReviewsPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/public/reviews').then(setRows).catch(() => setRows([])); }, []);
  return (
    <section>
      <h3>Отзывы клиентов</h3>
      {rows.length === 0 ? <p>Пока нет отзывов</p> : rows.map((r) => (
        <div className="card" key={r.ReviewId}>
          <strong>{r.BookingNumber}</strong>
          <p>Клиент: {r.ClientName}</p>
          <p>Питомец: {r.PetName}</p>
          <p>Оценка: {r.Rating}/5</p>
          <p>Комментарий: {r.Comment || 'нет'}</p>
          {r.AdminReply ? <p className="admin-reply-public"><strong>Ответ гостиницы:</strong> {r.AdminReply}</p> : null}
        </div>
      ))}
    </section>
  );
}

export function RoomsPage() {
  const [items, setItems] = useState([]);
  useEffect(() => { api('/api/public/rooms').then(setItems).catch(() => setItems([])); }, []);
  return (
    <section>
      <h3>Каталог номеров/вольеров</h3>
      <div className="grid">
        {items.map((r) => (
          <div className="card catalog-card" key={r.RoomId}>
            {r.PhotoUrl ? <img src={r.PhotoUrl} alt={`Номер ${r.RoomNumber}`} className="catalog-thumb" /> : <div className="catalog-thumb-placeholder">Фото</div>}
            <strong>Номер {r.RoomNumber}</strong>
            <p>ID номера: {r.RoomId}</p>
            <p>Тип: {r.TypeName}</p>
            {r.SizeCategory ? <p>Размер: {sizeCategoryLabelRu(r.SizeCategory)}</p> : null}
            {(() => { const line = roomPurposeParagraph(r, ROOM_PURPOSE_BY_NUMBER); return line ? <p>{line}</p> : null; })()}
            <p>Макс. питомцев: {r.MaxPets}</p>
            <p>Цена за ночь: {formatMoney(r.PricePerNight)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ServicesPage() {
  const [items, setItems] = useState([]);
  useEffect(() => { api('/api/public/services').then(setItems).catch(() => setItems([])); }, []);
  return (
    <section>
      <h3>Прайс дополнительных услуг</h3>
      <div className="grid">
        {items.map((s) => (
          <div className="card catalog-card" key={s.ServiceId}>
            {s.PhotoUrl ? <img src={s.PhotoUrl} alt={s.ServiceName} className="catalog-thumb" /> : <div className="catalog-thumb-placeholder">Фото</div>}
            <strong>{s.ServiceName}</strong>
            <p>{s.Description || 'Описание отсутствует'}</p>
            <p>Стоимость: {formatMoney(s.Price)}</p>
            {typeof s.DurationMinutes === 'number' && s.DurationMinutes > 0 ? <p>Длительность: {s.DurationMinutes} мин.</p> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
