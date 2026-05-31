/**
 * Категория размера для совместного размещения (один номер — один тип и одна категория).
 * Значения: XSmall | Small | Medium | Large (в БД и API).
 */

const VALID = new Set(['XSmall', 'Small', 'Medium', 'Large']);

function normType(typeName) {
  return String(typeName || '').trim().toLowerCase();
}

function inferSizeCategory({ typeName, weightKg, breedLabel }) {
  const t = normType(typeName);
  const breed = String(breedLabel || '').toLowerCase();
  const w = weightKg != null && weightKg !== '' ? Number(weightKg) : null;
  const finiteW = Number.isFinite(w) ? w : null;

  if (t.includes('хомяк') || t.includes('попуг') || t.includes('кролик')) {
    return 'XSmall';
  }
  if (/хомяк|попуг|кролик|канар|волнист|корелл|ара|какаду/i.test(breed)) {
    return 'XSmall';
  }

  if (t.includes('кошка') || t.includes('кот')) {
    if (finiteW == null) return 'Medium';
    if (finiteW < 3.5) return 'Small';
    if (finiteW <= 8) return 'Medium';
    return 'Large';
  }

  if (t.includes('собака')) {
    if (finiteW == null) return 'Medium';
    if (finiteW < 10) return 'Small';
    if (finiteW <= 25) return 'Medium';
    return 'Large';
  }

  return 'Medium';
}

function coerceCategory(value) {
  const s = String(value || '').trim();
  if (VALID.has(s)) return s;
  const map = {
    xsmall: 'XSmall', xs: 'XSmall', очень: 'XSmall', микро: 'XSmall',
    small: 'Small', малый: 'Small', мелк: 'Small',
    medium: 'Medium', средн: 'Medium',
    large: 'Large', крупн: 'Large', больш: 'Large'
  };
  const low = s.toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (low.includes(k)) return v;
  }
  return null;
}

function sizeCategoryLabelRu(cat) {
  const m = {
    XSmall: 'очень малый (грызуны, птицы, мелкие животные)',
    Small: 'малый',
    Medium: 'средний',
    Large: 'крупный'
  };
  return m[cat] || cat;
}

module.exports = {
  inferSizeCategory,
  coerceCategory,
  sizeCategoryLabelRu,
  VALID_SIZE_CATEGORIES: [...VALID]
};
