import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinutes, recommend, findPeriod } from './logic.js';

test('toMinutes', () => { assert.equal(toMinutes('15:20'), 920); assert.equal(toMinutes('07:05'), 425); });

test('recommend: 待ち3分のバスを返す', () => {
  assert.deepEqual(recommend(['15:20'], ['15:31'], toMinutes('15:00')),
    [{ bus: '15:20', train: '15:31', wait: 3 }]);
});
test('recommend: 待ち0分と5分は含め、6分は含めない', () => {
  // 15:20発 → ホーム15:28
  assert.equal(recommend(['15:20'], ['15:28'], 0)[0].wait, 0);
  assert.equal(recommend(['15:20'], ['15:33'], 0)[0].wait, 5);
  assert.deepEqual(recommend(['15:20'], ['15:34'], 0), []);
});
test('recommend: 今ちょうど発車するバスは含める', () => {
  assert.equal(recommend(['15:20'], ['15:31'], toMinutes('15:20')).length, 1);
  assert.equal(recommend(['15:20'], ['15:31'], toMinutes('15:21')).length, 0);
});
test('recommend: ホーム着より前の電車は使わず、次の電車で判定する', () => {
  assert.deepEqual(recommend(['15:20'], ['15:27', '15:40'], 0), []); // 15:27は乗れない、15:40は待ち12分
});
test('recommend: 最終電車の後に着くバスは候補にならない', () => {
  assert.deepEqual(recommend(['23:50'], ['23:00'], 0), []);
});
test('recommend: 複数をバス時刻順に返す', () => {
  const r = recommend(['15:50', '15:20'], ['15:31', '16:01'], 0);
  assert.deepEqual(r.map(x => x.bus), ['15:20', '15:50']);
});

const periods = [
  { name: '通常期', from: '2026-04-01', to: '2026-07-19', times: [] },
  { name: '夏休み', from: '2026-07-20', to: '2026-08-31', times: [] },
];
test('findPeriod: 期間の両端を含む', () => {
  assert.equal(findPeriod(periods, '2026-07-19').name, '通常期');
  assert.equal(findPeriod(periods, '2026-07-20').name, '夏休み');
});
test('findPeriod: どの期間にも入らない日は null', () => {
  assert.equal(findPeriod(periods, '2026-09-01'), null);
});
