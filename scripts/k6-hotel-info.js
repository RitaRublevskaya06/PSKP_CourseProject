/**
 * Нагрузочный сценарий k6: только GET /api/public/hotel-info (без обращения к БД).
 *
 * Запуск из сети Docker Compose (имя сети см. docker network ls):
 *   docker compose up -d
 *   docker run --rm -v "%cd%/scripts:/scripts" --network <ИМЯ_СЕТИ_COMPOSE> ^
 *     grafana/k6 run -e BASE_URL=http://backend:3000 /scripts/k6-hotel-info.js
 *
 * Пример имени сети: pskp_courseproject_default (зависит от имени папки проекта).
 *
 * С хоста, если порт backend проброшен (например 3000:3000 временно):
 *   k6 run -e BASE_URL=http://127.0.0.1:3000 scripts/k6-hotel-info.js
 */
import http from 'k6/http';
import { check } from 'k6';

/** Параметры нагрузки — при необходимости передайте через -e DURATION=1m -e VUS=25 */
export const options = {
  vus: Number(__ENV.VUS || 10),
  duration: __ENV.DURATION || '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const BASE = (__ENV.BASE_URL || 'http://backend:3000').replace(/\/$/, '');

export default function () {
  const res = http.get(`${BASE}/api/public/hotel-info`);
  check(res, {
    'status 200': (r) => r.status === 200,
    'json name': (r) => {
      try {
        const b = r.json();
        return b && typeof b.name === 'string';
      } catch {
        return false;
      }
    },
  });
}
