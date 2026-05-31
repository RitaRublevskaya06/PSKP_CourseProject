/**
 * Типичный вес, продолжительность жизни и категория размера по породе (LLM + статика).
 */

const { inferSizeCategory, coerceCategory } = require('./petSizeCategory');

/** Ориентиры, если порода не сопоставилась с правилами ниже (по виду из БД: Собака, Кошка, …). */
function typeTypicalDefaults(typeName) {
  const t = String(typeName || '').trim().toLowerCase();
  if (t.includes('хомяк')) return { weight: 0.1, life: 2.5, cat: 'XSmall' };
  if (t.includes('попугай')) return { weight: 0.35, life: 18, cat: 'XSmall' };
  if (t.includes('кролик')) return { weight: 2.5, life: 9, cat: 'XSmall' };
  if (t.includes('кошк')) return { weight: 4.5, life: 14, cat: 'Medium' };
  if (t.includes('собак')) return { weight: 18, life: 12, cat: 'Medium' };
  return { weight: 5, life: 10, cat: 'Medium' };
}

const STATIC_BY_BREED = [
  { test: /лабрадор|золотист|ретривер/i, weight: 30, life: 12, cat: 'Large' },
  { test: /немец|овчарк/i, weight: 35, life: 11, cat: 'Large' },
  { test: /хаски|хаск/i, weight: 23, life: 14, cat: 'Medium' },
  { test: /йорк|чихуахуа|той-терьер|пудель мини|шпиц|мопс/i, weight: 4, life: 14, cat: 'Small' },
  { test: /бультерьер|боксёр|ротвейлер|сенбернар|дог/i, weight: 45, life: 10, cat: 'Large' },
  { test: /джек-рассел|джек рассел/i, weight: 8, life: 13, cat: 'Small' },
  { test: /корги/i, weight: 12, life: 12, cat: 'Small' },
  { test: /бигль/i, weight: 12, life: 13, cat: 'Medium' },
  { test: /французский бульдог|француз/i, weight: 12, life: 11, cat: 'Small' },
  { test: /доберман/i, weight: 40, life: 10, cat: 'Large' },
  { test: /чау-чау|чау/i, weight: 25, life: 9, cat: 'Medium' },
  { test: /пудель(?!\s*мини)/i, weight: 22, life: 12, cat: 'Medium' },
  { test: /бульдог(?!\s*франц)/i, weight: 24, life: 8, cat: 'Medium' },
  { test: /британ|шотланд/i, weight: 5, life: 15, cat: 'Medium' },
  { test: /оцикет|абиссин|бенгал|сингапур/i, weight: 4, life: 14, cat: 'Medium' },
  { test: /мейн-кун|мейн кун/i, weight: 7, life: 14, cat: 'Large' },
  { test: /сиамск|сфинкс/i, weight: 4, life: 15, cat: 'Small' },
  { test: /перс|экзот/i, weight: 5, life: 14, cat: 'Medium' },
  { test: /русская голуб|бурман|рэгдолл|турецкий ван|невская|сококе|тойгер|бобтейл|девон|корниш|канадский сфинкс/i, weight: 4.5, life: 14, cat: 'Medium' },
  { test: /жако|амазон/i, weight: 0.45, life: 45, cat: 'XSmall' },
  { test: /арарауна|какаду/i, weight: 1.2, life: 40, cat: 'XSmall' },
  { test: /волнист|корелл|неразлучник/i, weight: 0.04, life: 10, cat: 'XSmall' },
  { test: /фландр/i, weight: 7, life: 8, cat: 'Medium' },
  { test: /ангор/i, weight: 3.5, life: 9, cat: 'Small' },
  { test: /вислоух|голланд/i, weight: 2, life: 9, cat: 'Small' },
  { test: /карликовый/i, weight: 1.5, life: 9, cat: 'XSmall' },
  { test: /кролик|декоратив/i, weight: 2, life: 9, cat: 'XSmall' },
  { test: /сирийск/i, weight: 0.12, life: 2.5, cat: 'XSmall' },
  { test: /джунгар|кэмпбелла|роборовск|китайск/i, weight: 0.05, life: 2.5, cat: 'XSmall' },
  { test: /хомяк|джунгар/i, weight: 0.05, life: 2.5, cat: 'XSmall' }
];

function staticStats(breedLabel, typeName) {
  const b = String(breedLabel || '');
  for (const row of STATIC_BY_BREED) {
    if (row.test.test(b)) {
      return {
        typicalWeightKg: row.weight,
        typicalLifespanYears: row.life,
        suggestedSizeCategory: row.cat,
        source: 'static'
      };
    }
  }
  const td = typeTypicalDefaults(typeName);
  const inferred = inferSizeCategory({ typeName, weightKg: td.weight, breedLabel: b });
  return {
    typicalWeightKg: td.weight,
    typicalLifespanYears: td.life,
    suggestedSizeCategory: inferred || td.cat,
    source: 'type-default'
  };
}

async function fetchLlmBreedJson(apiKey, apiBase, model, breedLabel, typeName) {
  const base = String(apiBase || '').replace(/\/$/, '');
  const url = `${base}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{
        role: 'user',
        content:
          `Вид животного: ${typeName}. Порода или вариант: "${breedLabel}". `
          + 'Ответь ТОЛЬКО одним JSON-объектом без markdown и без текста вокруг: '
          + '{"typicalWeightKg": число или null, "typicalLifespanYears": число или null, '
          + '"suggestedSizeCategory": одно из "XSmall","Small","Medium","Large"}. '
          + 'Оценки типичные для здоровой взрослой особи; для птиц/грызунов вес в кг.'
      }],
      max_tokens: 200,
      temperature: 0.2
    })
  });
  if (!res.ok) return null;
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || '';
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]);
    const cat = coerceCategory(o.suggestedSizeCategory) || inferSizeCategory({ typeName, weightKg: o.typicalWeightKg, breedLabel });
    return {
      typicalWeightKg: o.typicalWeightKg != null ? Number(o.typicalWeightKg) : null,
      typicalLifespanYears: o.typicalLifespanYears != null ? Number(o.typicalLifespanYears) : null,
      suggestedSizeCategory: cat,
      source: 'llm'
    };
  } catch {
    return null;
  }
}

/**
 * Статика → при наличии ключей Groq/OpenAI — одна попытка LLM.
 */
async function getBreedTypicalStats(breedLabel, typeName) {
  const breed = String(breedLabel || '').trim();
  const type = String(typeName || '').trim();
  if (!breed) {
    const inferred = inferSizeCategory({ typeName: type, weightKg: null, breedLabel: '' });
    return {
      typicalWeightKg: null,
      typicalLifespanYears: null,
      suggestedSizeCategory: inferred,
      source: 'default'
    };
  }

  const groqKeys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2].filter(Boolean);
  const groqBase = process.env.GROQ_API_BASE || 'https://api.groq.com/openai/v1';
  const groqModel = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
  for (const key of groqKeys) {
    try {
      const ll = await fetchLlmBreedJson(key, groqBase, groqModel, breed, type);
      if (ll && ll.suggestedSizeCategory) return ll;
    } catch {
      /* fall through */
    }
  }

  const openaiKeys = [process.env.OPENAI_API_KEY, process.env.OPENAI_API_KEY_2].filter(Boolean);
  const openaiBase = process.env.OPENAI_API_BASE || 'https://api.openai.com/v1';
  const openaiModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  for (const key of openaiKeys) {
    try {
      const ll = await fetchLlmBreedJson(key, openaiBase, openaiModel, breed, type);
      if (ll && ll.suggestedSizeCategory) return ll;
    } catch {
      /* fall through */
    }
  }

  return staticStats(breed, type);
}

module.exports = { getBreedTypicalStats, staticStats };
