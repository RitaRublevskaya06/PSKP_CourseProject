/** BY mobile: +375 (__) ___-__-__ — 9 цифр после кода страны */
function phoneDigitsAfter375(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('375')) {
    d = d.slice(3);
  }
  return d.slice(0, 9);
}

function isValidPhoneBY(phone) {
  return phoneDigitsAfter375(phone).length === 9;
}

/** ФИО: не пусто и не только цифры/пробелы — нужна хотя бы одна буква (лат. или кириллица) */
function validateFullNameRu(fullName) {
  const t = String(fullName || '').trim();
  if (!t) {
    return { ok: false, error: 'Укажите ФИО' };
  }
  if (!/[a-zA-Zа-яА-ЯёЁіІўЎ]/.test(t)) {
    return { ok: false, error: 'ФИО должно содержать буквы; нельзя только цифры' };
  }
  return { ok: true, value: t };
}

module.exports = {
  phoneDigitsAfter375,
  isValidPhoneBY,
  validateFullNameRu
};
