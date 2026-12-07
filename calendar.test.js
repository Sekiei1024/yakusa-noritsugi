import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchShift } from './calendar.js';

const fake = (ok, body) => async () => ({ ok, json: async () => body });

test('returns the first shift as Date objects when multiple shifts exist', async () => {
  const fetchFn = fake(true, {
    shifts: [
      { start: '2026-12-07T17:00:00+09:00', end: '2026-12-08T00:00:00+09:00' },
      { start: '2026-12-07T20:00:00+09:00', end: '2026-12-07T22:00:00+09:00' },
    ],
  });
  const result = await fetchShift('https://example.test/shifts', fetchFn, new Date(2026, 11, 7, 12, 0));
  assert.equal(result.start.getTime(), new Date('2026-12-07T17:00:00+09:00').getTime());
  assert.equal(result.end.getTime(), new Date('2026-12-08T00:00:00+09:00').getTime());
});

test('returns null when shifts array is empty', async () => {
  const result = await fetchShift('https://example.test/shifts', fake(true, { shifts: [] }), new Date(2026, 11, 7, 12, 0));
  assert.equal(result, null);
});

test('rejects when response is not ok', async () => {
  await assert.rejects(() =>
    fetchShift('https://example.test/shifts', fake(false, { shifts: [] }), new Date(2026, 11, 7, 12, 0))
  );
});

test('rejects when response body is missing shifts array', async () => {
  await assert.rejects(() =>
    fetchShift('https://example.test/shifts', fake(true, { foo: 1 }), new Date(2026, 11, 7, 12, 0))
  );
});

test('rejects when shift dates are invalid', async () => {
  await assert.rejects(() =>
    fetchShift(
      'https://example.test/shifts',
      fake(true, { shifts: [{ start: 'abc', end: 'def' }] }),
      new Date(2026, 11, 7, 12, 0)
    )
  );
});

test('rejects when res.json() throws', async () => {
  const badJsonFetch = async () => ({
    ok: true,
    json: async () => {
      throw new SyntaxError('bad');
    },
  });
  await assert.rejects(
    () => fetchShift('https://example.test/shifts', badJsonFetch, new Date(2026, 11, 7, 12, 0)),
    SyntaxError
  );
});

test('passes the given url to fetchFn', async () => {
  let calledUrl;
  const spyFetch = async (url) => {
    calledUrl = url;
    return { ok: true, json: async () => ({ shifts: [] }) };
  };
  await fetchShift('https://example.test/x', spyFetch, new Date(2026, 11, 7, 12, 0));
  assert.equal(calledUrl, 'https://example.test/x');
});

test('skips a shift that started yesterday', async () => {
  const fetchFn = fake(true, {
    shifts: [
      { start: '2026-12-06T20:00:00+09:00', end: '2026-12-07T01:00:00+09:00' },
      { start: '2026-12-07T17:00:00+09:00', end: '2026-12-07T22:00:00+09:00' },
    ],
  });
  const result = await fetchShift('https://example.test/shifts', fetchFn, new Date(2026, 11, 7, 12, 0));
  assert.equal(result.start.getTime(), new Date('2026-12-07T17:00:00+09:00').getTime());
  assert.equal(result.end.getTime(), new Date('2026-12-07T22:00:00+09:00').getTime());
});

test('returns null when only a shift from yesterday remains', async () => {
  const fetchFn = fake(true, {
    shifts: [
      { start: '2026-12-06T20:00:00+09:00', end: '2026-12-07T01:00:00+09:00' },
    ],
  });
  const result = await fetchShift('https://example.test/shifts', fetchFn, new Date(2026, 11, 7, 12, 0));
  assert.equal(result, null);
});
