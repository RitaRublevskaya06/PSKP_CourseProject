export default function ConfirmModal({ open, title, text, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="row">
          <button type="button" onClick={onConfirm}>Да, удалить</button>
          <button type="button" onClick={onCancel}>Отмена</button>
        </div>
      </div>
    </div>
  );
}
