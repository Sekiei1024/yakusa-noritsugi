// GASリレーから今日の最初のバイトシフトを取得する
export async function fetchShift(url, fetchFn = fetch, now = new Date()) {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`HTTP ${res.status ?? 'error'}`);
  const body = await res.json();
  if (!body || typeof body !== 'object' || !Array.isArray(body.shifts)) {
    throw new Error('Invalid response format');
  }
  const shifts = body.shifts.map((s) => {
    const start = new Date(s?.start);
    const end = new Date(s?.end);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new Error('Invalid shift time');
    }
    return { start, end };
  });
  // 前日から日付をまたぐ予定は除く
  return (
    shifts.find(
      (s) =>
        s.start.getFullYear() === now.getFullYear() &&
        s.start.getMonth() === now.getMonth() &&
        s.start.getDate() === now.getDate()
    ) ?? null
  );
}
