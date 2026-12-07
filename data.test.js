import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busCalendar, busDiagrams, trainTimes } from './data.js';
import { toMinutes } from './logic.js';

test('運行日程は 2026-04-01〜2027-03-31 の全日を、A/B/C/休 で持つ', () => {
  const d = new Date(2026, 3, 1);
  let days = 0;
  while (d <= new Date(2027, 2, 31)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    assert.match(busCalendar[key] ?? '', /^[ABC休]$/, key);
    d.setDate(d.getDate() + 1);
    days++;
  }
  assert.equal(Object.keys(busCalendar).length, days);
});

test('PDFとの照合（抜き取り）', () => {
  assert.equal(busCalendar['2026-12-07'], 'A');
  assert.equal(busCalendar['2026-12-12'], 'B');
  assert.equal(busCalendar['2026-08-12'], '休');
  assert.equal(busCalendar['2027-01-26'], 'C');
  assert.equal(busCalendar['2026-05-31'], 'A'); // 日曜でも運行
});

test('時刻はすべて HH:MM で昇順', () => {
  for (const list of [trainTimes, ...Object.values(busDiagrams)]) {
    for (const t of list) assert.match(t, /^([01]\d|2[0-3]):[0-5]\d$/);
    const m = list.map(toMinutes);
    assert.deepEqual(m, [...m].sort((a, b) => a - b));
  }
});
