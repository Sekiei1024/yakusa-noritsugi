import { toMinutes } from './logic.js';

const WALK_MIN = 15;   // 小幡駅からバイト先まで
const EARLY_MIN = 10;  // 勤務開始の何分前に着きたいか

const pad = (n) => String(n).padStart(2, '0');
const minutesOf = (d) => d.getHours() * 60 + d.getMinutes();

export function outbound(trains, startMin, nowMin) {
  const deadline = startMin - WALK_MIN - EARLY_MIN;
  const ok = trains.filter(t => toMinutes(t.arr) <= deadline);
  const best = ok[ok.length - 1];
  if (best && toMinutes(best.dep) >= nowMin) return { ...best, late: false };
  const next = trains.find(t => toMinutes(t.dep) >= nowMin);
  return next ? { ...next, late: toMinutes(next.arr) > deadline } : null;
}

export function returnTrains(deps, nowMin) {
  return deps.filter(d => toMinutes(d) >= nowMin).slice(0, 2);
}

export function buildBaitoView(now, shift, timetable) {
  const { start, end } = shift;
  const nextMidnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  const endsAfterMidnight = end >= nextMidnight;
  // 翌日0:00は「24:00」と書く
  const endLabel = endsAfterMidnight
    ? `${24 + Math.floor((end - nextMidnight) / 3600000)}:${pad(end.getMinutes())}`
    : `${pad(end.getHours())}:${pad(end.getMinutes())}`;
  const title = `バイト（${pad(start.getHours())}:${pad(start.getMinutes())}〜${endLabel}）`;

  if (now < start) {
    const o = outbound(timetable.outbound, minutesOf(start), minutesOf(now));
    return o ? { title, outbound: o } : { title, message: '乗れる電車がもうありません' };
  }
  if (endsAfterMidnight) return { title };
  const r = returnTrains(timetable.returns, minutesOf(now));
  return r.length ? { title, returns: r } : { title, message: '今日の帰りの電車はもうありません' };
}
