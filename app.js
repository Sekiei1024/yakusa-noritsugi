import { buildView } from './view.js';
import { buildBaitoView } from './baito.js';
import { fetchShift } from './calendar.js';
import { owariasahiToObata, obataToOwariasahi, meitetsuDayType } from './meitetsu-data.js';

// 古い読み込み結果で新しい表示を上書きしない
let baitoGen = 0;

function renderBus(now) {
  const v = buildView(now);
  const app = document.getElementById('app');
  if (v.message) {
    app.innerHTML = `<p class="message">${v.message}</p>`;
    return;
  }
  app.innerHTML = `
    <h1>次のおすすめバス</h1>
    <p class="bus">${v.main.bus} 発</p>
    <p class="train">→ 八草 ${v.main.train}発の電車${v.main.run ? '（走れば間に合う！）' : `（待ち${v.main.wait}分）`}</p>
    ${v.next ? `<p class="next">その次：${v.next.bus} 発</p>` : ''}`;
}

async function renderBaito(now) {
  const gen = ++baitoGen;
  const el = document.getElementById('baito');
  const url = localStorage.getItem('calendarUrl');
  if (!url) {
    el.innerHTML = `
      <h2>バイト</h2>
      <form id="url-form">
        <label for="calendar-url">カレンダー中継のURL</label>
        <input id="calendar-url" type="url" required autocomplete="off">
        <button type="submit">保存</button>
      </form>`;
    el.querySelector('#url-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const value = el.querySelector('#calendar-url').value.trim();
      if (!value) return;
      localStorage.setItem('calendarUrl', value);
      renderBaito(new Date());
    });
    return;
  }

  let shift;
  try {
    shift = await fetchShift(url, fetch, now);
  } catch {
    if (gen !== baitoGen) return;
    el.innerHTML = `
      <h2>バイト</h2>
      <p class="message">カレンダーを読み込めませんでした</p>
      <button type="button" id="reset-url">URLを入れ直す</button>`;
    el.querySelector('#reset-url').addEventListener('click', () => {
      localStorage.removeItem('calendarUrl');
      renderBaito(new Date());
    });
    return;
  }
  if (gen !== baitoGen) return;

  if (!shift) {
    el.innerHTML = '';
    return;
  }

  const type = meitetsuDayType(now);
  const v = buildBaitoView(now, shift, {
    outbound: owariasahiToObata[type],
    returns: obataToOwariasahi[type],
  });

  let body = '';
  if (v.outbound) {
    const { dep, arr, late } = v.outbound;
    body = `
      <p class="baito-main">尾張旭 ${dep} 発</p>
      <p class="baito-sub">→ 小幡 ${arr} 着${late ? '<span class="late">（遅れそう）</span>' : ''}</p>`;
  } else if (v.returns) {
    body = `
      <p class="baito-main">小幡 ${v.returns[0]} 発</p>
      ${v.returns[1] ? `<p class="baito-sub">その次：${v.returns[1]} 発</p>` : ''}`;
  } else if (v.message) {
    body = `<p class="message">${v.message}</p>`;
  }
  el.innerHTML = `<h2>${v.title}</h2>${body}`;
}

function render() {
  const now = new Date();
  // カレンダーが読めなくてもバスの欄は出す
  renderBus(now);
  renderBaito(now).catch(() => {
    document.getElementById('baito').innerHTML =
      '<h2>バイト</h2><p class="message">バイトの欄を表示できませんでした</p>';
  });
}

render();
// ホーム画面から開き直したとき、前に開いた時刻のまま残らないようにする
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
