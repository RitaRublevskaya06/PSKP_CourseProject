function messageClass(msg) {
  if (!msg) return '';
  const text = String(msg).toLowerCase().trim();
  if (text.startsWith('ошибка:')) return 'message-error';
  const errHints = ['не удалось', 'ошибк', 'нельзя', 'failed', 'invalid', 'cannot', ' error', 'невер', 'невозможно', 'request failed', 'нужно ', 'нужно:', 'нужен', 'укажите', 'некоррект', 'занят', 'не совпада', 'не найден', 'заблок', 'отказ', 'отклон', 'превыш', 'уже существ', 'уже есть', 'недоступ', 'некорректн'];
  if (errHints.some((h) => text.includes(h))) return 'message-error';
  return 'message-ok';
}

export default function SimpleForm({ title, subtitle, fields, onSubmit, message, submitText = 'Сохранить' }) {
  const labels = {
    email: 'Email',
    password: 'Пароль',
    fullName: 'ФИО',
    phone: 'Телефон',
    avatarUrl: 'Ссылка на фото',
    petName: 'Имя питомца',
    petTypeId: 'ID типа питомца',
    breed: 'Порода',
    checkInDate: 'Дата заезда (YYYY-MM-DD)',
    checkOutDate: 'Дата выезда (YYYY-MM-DD)',
    roomId: 'ID номера',
    petId: 'ID питомца',
    specialRequests: 'Особые пожелания',
    bookingId: 'ID бронирования',
    rating: 'Оценка (1-5)',
    comment: 'Комментарий',
    cameraName: 'Название камеры',
    streamUrl: 'Ссылка на поток',
    isActive: 'Активна (true/false)',
    roomNumber: 'Номер комнаты',
    roomTypeId: 'ID типа комнаты',
    maxPets: 'Максимум питомцев',
    pricePerNight: 'Цена за ночь',
    serviceName: 'Название услуги',
    description: 'Описание',
    price: 'Цена',
    notes: 'Комментарий'
  };

  return (
    <section>
      {title ? <h3>{title}</h3> : null}
      {subtitle ? <p className="form-subtitle">{subtitle}</p> : null}
      <form onSubmit={onSubmit} className="form">
        {fields.map((name) => (
          <input
            key={name}
            name={name}
            type={name.toLowerCase().includes('password') ? 'password' : 'text'}
            placeholder={labels[name] || name}
            required={name !== 'phone' && name !== 'breed' && name !== 'avatarUrl' && name !== 'specialRequests' && name !== 'comment'}
          />
        ))}
        <button type="submit">{submitText}</button>
      </form>
      {message && <p className={messageClass(message)}>{message}</p>}
    </section>
  );
}
