import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outbound, returnTrains, buildBaitoView } from './baito.js';
import { toMinutes } from './logic.js';

const T = [{ dep: '16:10', arr: '16:20' }, { dep: '16:21', arr: '16:30' }, { dep: '16:30', arr: '16:40' }];
// 17:00開始 → 締切 16:35
test('outbound: 締切までに着く最も遅い電車', () => assert.deepEqual(outbound(T, toMinutes('17:00'), toMinutes('15:00')), { dep: '16:21', arr: '16:30', late: false }));
test('outbound: 締切ちょうどに着く電車は間に合う', () => assert.equal(outbound(T, toMinutes('17:05'), 0).dep, '16:30'));
test('outbound: 出発済みなら次の電車を late で', () => assert.deepEqual(outbound(T, toMinutes('17:00'), toMinutes('16:25')), { dep: '16:30', arr: '16:40', late: true }));
test('outbound: もう電車が無い', () => assert.equal(outbound(T, toMinutes('17:00'), toMinutes('16:31')), null));
test('returnTrains: 今ちょうども含め早い順に2本', () => assert.deepEqual(returnTrains(['21:00', '21:10', '21:20'], toMinutes('21:00')), ['21:00', '21:10']));
test('returnTrains: 残り1本', () => assert.deepEqual(returnTrains(['21:00', '21:10'], toMinutes('21:05')), ['21:10']));

const tt = { outbound: T, returns: ['20:05', '20:15', '20:25'] };
const shift = (s, e) => ({ start: new Date(2026, 11, 9, ...s), end: new Date(2026, 11, ...e) });
test('開始前は行き', () => {
  const v = buildBaitoView(new Date(2026, 11, 9, 15, 0), shift([17, 0], [9, 20, 0]), tt);
  assert.equal(v.title, 'バイト（17:00〜20:00）'); assert.equal(v.outbound.dep, '16:21'); assert.equal(v.returns, undefined);
});
test('開始ちょうどは帰り', () => assert.deepEqual(buildBaitoView(new Date(2026, 11, 9, 17, 0), shift([17, 0], [9, 20, 0]), tt).returns, ['20:05', '20:15']));
test('24:00終了は帰りを出さない', () => {
  const v = buildBaitoView(new Date(2026, 11, 9, 21, 0), shift([17, 0], [10, 0, 0]), tt);
  assert.equal(v.title, 'バイト（17:00〜24:00）'); assert.equal(v.returns, undefined); assert.equal(v.message, undefined);
});
test('23:59終了なら帰りを出す（無ければ文言）', () => assert.equal(buildBaitoView(new Date(2026, 11, 9, 21, 0), shift([17, 0], [9, 23, 59]), tt).message, '今日の帰りの電車はもうありません'));
test('開始前で乗れる電車が無い', () => assert.equal(buildBaitoView(new Date(2026, 11, 9, 16, 50), shift([17, 0], [9, 20, 0]), tt).message, '乗れる電車がもうありません'));
