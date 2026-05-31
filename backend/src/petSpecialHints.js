/**
 * Статические подсказки по типу/породе (работают без внешних API).
 * Опционально дополняются LLM: сначала Groq (GROQ_API_KEY*), затем OpenAI (OPENAI_API_KEY*).
 */

const COMMON = [
  'Аллергии на корм или компоненты',
  'Чувствительный желудок',
  'Стресс при смене обстановки',
  'Нужен привычный режим кормления',
  'Требуется ежедневная активность / выгул'
];

const BY_TYPE = {
  Собака: [
    'Склонность к дисплазии суставов',
    'Риск ожирения при недостатке нагрузки',
    'Чувствительность к жаре или холоду',
    'Линька / специфический уход за шерстью'
  ],
  Кошка: [
    'Риск МКБ / контроль воды',
    'Чувствительность к стрессу',
    'Особенности шерсти (длинношёрстные)'
  ],
  Хомяк: ['Ночная активность', 'Требуется грызть продукты для зубов', 'Чувствительность к сквознякам'],
  Попугай: ['Шум и стресс от одиночества', 'Требования к температуре вольера'],
  Кролик: ['Чувствительный ЖКТ', 'Риск перегрева', 'Нужен сено и абразив для зубов']
};

const BY_BREED_KEYWORD = [
  { test: /лабрадор|золотист|ретривер/i, hints: ['Склонность к лишнему весу', 'Активные прогулки'] },
  { test: /немец|овчарк/i, hints: ['Нагрузка на суставы', 'Нужна умственная стимуляция'] },
  { test: /хаски|хаск/i, hints: ['Высокая потребность в нагрузке', 'Склонность к побегам'] },
  { test: /перс|персидск/i, hints: ['Уход за шерстью', 'Чувствительность к жаре'] },
  { test: /мейн-кун|мейн кун/i, hints: ['Контроль сердца у взрослых', 'Долгое созревание'] },
  { test: /британск/i, hints: ['Риск МКБ', 'Контроль веса'] },
  { test: /сиамск/i, hints: ['Вокальный характер', 'Стресс от скуки'] }
];

function uniq(arr) {
  const seen = new Set();
  return arr.filter((x) => {
    const k = String(x || '').trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function getStaticHints(breedLabel, typeName) {
  const breed = String(breedLabel || '').trim();
  const type = String(typeName || '').trim();
  const out = [...COMMON];
  if (type && BY_TYPE[type]) out.push(...BY_TYPE[type]);
  for (const row of BY_BREED_KEYWORD) {
    if (row.test.test(breed)) out.push(...row.hints);
  }
  return uniq(out).slice(0, 14);
}

function hintPromptUserContent(breed, typeName) {
  return (
    `Вид животного: ${typeName}. Порода или описание: "${breed}". `
    + 'Перечисли до 6 коротких пунктов, которые ЧАСТО встречаются у таких животных в гостинице (поведение, уход, типичные риски здоровья). '
    + 'Пиши осторожно: без категоричных диагнозов, без «у всех», формулировки вроде «возможна склонность к…». '
    + 'Одна короткая фраза на строку, без нумерации, на русском.'
  );
}

function normalizeApiBase(base) {
  return String(base || '').replace(/\/$/, '');
}

/**
 * OpenAI-совместимый POST .../chat/completions
 */
async function fetchChatCompletionHints(apiKey, apiBase, model, breed, typeName) {
  const base = normalizeApiBase(apiBase);
  if (!base || !apiKey || !model) return [];
  const url = `${base}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: hintPromptUserContent(breed, typeName) }],
      max_tokens: 400,
      temperature: 0.35
    })
  });
  if (!res.ok) return [];
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || '';
  return text
    .split(/\r?\n/)
    .map((s) => s.replace(/^[\d]+[\.)]\s*/, '').replace(/^[•\-–]\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Сначала GROQ_API_KEY, GROQ_API_KEY_2 (Groq OpenAI-compatible API),
 * затем OPENAI_API_KEY, OPENAI_API_KEY_2.
 */
async function augmentHintsWithOptionalLlm(breedLabel, typeName) {
  const breed = String(breedLabel || '').trim();
  const type = String(typeName || '').trim();

  const groqBase = process.env.GROQ_API_BASE || 'https://api.groq.com/openai/v1';
  const groqModel = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
  const groqKeys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2].filter(Boolean);

  for (const key of groqKeys) {
    try {
      const ll = await fetchChatCompletionHints(key, groqBase, groqModel, breed, type);
      if (ll.length) return ll.slice(0, 10);
    } catch {
      /* следующий ключ или OpenAI */
    }
  }

  const openaiBase = process.env.OPENAI_API_BASE || 'https://api.openai.com/v1';
  const openaiModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const openaiKeys = [process.env.OPENAI_API_KEY, process.env.OPENAI_API_KEY_2].filter(Boolean);

  for (const key of openaiKeys) {
    try {
      const ll = await fetchChatCompletionHints(key, openaiBase, openaiModel, breed, type);
      if (ll.length) return ll.slice(0, 10);
    } catch {
      /* следующий ключ или только статика */
    }
  }

  return [];
}

module.exports = {
  getStaticHints,
  augmentHintsWithOptionalLlm
};
