import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinutes } from './logic.js';
import { owariasahiToObata, obataToOwariasahi, meitetsuDayType } from './meitetsu-data.js';

test('meitetsuDayType: 平日の水曜日は weekday', () => {
  assert.equal(meitetsuDayType(new Date(2026, 11, 9, 12, 0)), 'weekday');
});

test('meitetsuDayType: 土曜日は holiday', () => {
  assert.equal(meitetsuDayType(new Date(2026, 11, 12, 12, 0)), 'holiday');
});

test('meitetsuDayType: 平日の祝日は holiday', () => {
  assert.equal(meitetsuDayType(new Date(2027, 0, 11, 12, 0)), 'holiday');
});

test('meitetsuDayType: 年末年始は holiday', () => {
  assert.equal(meitetsuDayType(new Date(2026, 11, 30, 12, 0)), 'holiday');
});

test('時刻表: 4リストすべてが空でない', () => {
  for (const dayType of ['weekday', 'holiday']) {
    assert.ok(owariasahiToObata[dayType].length > 0, `owariasahiToObata.${dayType} is empty`);
    assert.ok(obataToOwariasahi[dayType].length > 0, `obataToOwariasahi.${dayType} is empty`);
  }
});

test('時刻表: 形式が HH:MM で、時刻が厳密に昇順である', () => {
  const hhmm = /^\d{2}:\d{2}$/;
  for (const dayType of ['weekday', 'holiday']) {
    const toObata = owariasahiToObata[dayType];
    for (let i = 0; i < toObata.length; i++) {
      assert.match(toObata[i].dep, hhmm);
      assert.match(toObata[i].arr, hhmm);
      if (i > 0) {
        assert.ok(
          toMinutes(toObata[i].dep) > toMinutes(toObata[i - 1].dep),
          `owariasahiToObata.${dayType}[${i}] (${toObata[i].dep}) <= ${toObata[i - 1].dep}`,
        );
      }
    }

    const toOwariasahi = obataToOwariasahi[dayType];
    for (let i = 0; i < toOwariasahi.length; i++) {
      assert.match(toOwariasahi[i], hhmm);
      if (i > 0) {
        assert.ok(
          toMinutes(toOwariasahi[i]) > toMinutes(toOwariasahi[i - 1]),
          `obataToOwariasahi.${dayType}[${i}] (${toOwariasahi[i]}) <= ${toOwariasahi[i - 1]}`,
        );
      }
    }
  }
});

test('owariasahiToObata: 所要時間は 5〜15 分の範囲内', () => {
  for (const dayType of ['weekday', 'holiday']) {
    for (const { dep, arr } of owariasahiToObata[dayType]) {
      const diff = toMinutes(arr) - toMinutes(dep);
      assert.ok(diff >= 5 && diff <= 15, `owariasahiToObata.${dayType} ${dep}->${arr} diff=${diff}`);
    }
  }
});
