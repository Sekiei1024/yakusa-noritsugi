// GASリレーから今日の最初のバイトシフトを取得する
export async function fetchShift(url, fetchFn = fetch) {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`HTTP ${res.status ?? 'error'}`);
  const body = await res.json();
  if (!body || typeof body !== 'object' || !Array.isArray(body.shifts)) {
    throw new Error('Invalid response format');
  }
  if (body.shifts.length === 0) return null;
  const s = body.shifts[0];
  const start = new Date(s?.start);
  const end = new Date(s?.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Invalid shift time');
  }
  return { start, end };
}
