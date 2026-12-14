export const RIDE_MIN = 5;      // バス乗車時間
export const WALK_MIN = 3;      // バス到着からホームまで
export const RUN_MIN = 7;       // 走ればバス発車の7分後の電車に間に合う
export const MAX_WAIT_MIN = 5;  // これ以内の待ちならおすすめ

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function recommend(busTimes, trainTimes, nowMinutes) {
  const trains = trainTimes.map(toMinutes).sort((a, b) => a - b);
  return busTimes
    .filter(bus => toMinutes(bus) >= nowMinutes)
    .sort((a, b) => toMinutes(a) - toMinutes(b))
    .flatMap(bus => {
      const busMin = toMinutes(bus);
      const i = trains.findIndex(t => t >= busMin + RUN_MIN);
      if (i === -1) return [];
      const train = trainTimes.find(t => toMinutes(t) === trains[i]);
      if (trains[i] === busMin + RUN_MIN) return [{ bus, train, wait: 0, run: true }];
      const onPlatform = busMin + RIDE_MIN + WALK_MIN;
      const wait = trains[i] - onPlatform;
      if (wait > MAX_WAIT_MIN) return [];
      return [{ bus, train, wait }];
    });
}
