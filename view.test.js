import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildView } from './view.js';

// 実データに依存しないテスト用データ
const data = {
  busCalendar: { '2026-12-07': 'A', '2026-12-12': 'B', '2026-12-13': '休' },
  busDiagrams: { A: ['15:20', '15:50'], B: ['16:20'], C: [] },
  trainTimes: ['15:31', '16:01', '16:31'],
};

test('平日A：おすすめとその次', () => {
  const v = buildView(new Date(2026, 11, 7, 15, 0), data);
  assert.deepEqual(v.main, { bus: '15:20', train: '15:31', wait: 3 });
  assert.equal(v.next.bus, '15:50');
});
test('最後の1本だけ残っているとき next は null', () => {
  assert.equal(buildView(new Date(2026, 11, 7, 15, 30), data).next, null);
});
test('候補なし', () => {
  assert.equal(buildView(new Date(2026, 11, 7, 16, 0), data).message, '今日のおすすめバスはもうありません');
});
test('土曜のBダイヤ', () => {
  assert.equal(buildView(new Date(2026, 11, 12, 15, 0), data).main.bus, '16:20');
});
test('休の日', () => {
  assert.equal(buildView(new Date(2026, 11, 13, 15, 0), data).message, '今日はバスの運行がありません');
});
test('日程に無い日', () => {
  assert.equal(buildView(new Date(2027, 3, 1, 15, 0), data).message, '今日のバス時刻表がありません');
});
test('日付は端末の現地時刻で決まる（深夜0時台でも前日にならない）', () => {
  assert.equal(buildView(new Date(2026, 11, 13, 0, 30), data).message, '今日はバスの運行がありません');
});
