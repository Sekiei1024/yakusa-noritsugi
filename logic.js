export const RIDE_MIN = 5;      // バス乗車時間
export const WALK_MIN = 3;      // バス到着からホームまで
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
      const onPlatform = toMinutes(bus) + RIDE_MIN + WALK_MIN;
      const i = trains.findIndex(t => t >= onPlatform);
      if (i === -1) return [];
      const wait = trains[i] - onPlatform;
      if (wait > MAX_WAIT_MIN) return [];
      return [{ bus, train: trainTimes.find(t => toMinutes(t) === trains[i]), wait }];
    });
}
