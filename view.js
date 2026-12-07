import { recommend } from './logic.js';
import { busCalendar, busDiagrams, trainTimes } from './data.js';

const pad = (n) => String(n).padStart(2, '0');

// toISOString は UTC になるので使わず、端末の現地の年月日から作る
export function buildView(now, data = { busCalendar, busDiagrams, trainTimes }) {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const diagram = data.busCalendar[date];
  if (!diagram) return { message: '今日のバス時刻表がありません' };
  if (diagram === '休') return { message: '今日はバスの運行がありません' };

  const [main, next = null] = recommend(data.busDiagrams[diagram], data.trainTimes, now.getHours() * 60 + now.getMinutes());
  if (!main) return { message: '今日のおすすめバスはもうありません' };
  return { main, next };
}
