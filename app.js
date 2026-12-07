import { buildView } from './view.js';

function render() {
  const v = buildView(new Date());
  const app = document.getElementById('app');
  if (v.message) {
    app.innerHTML = `<p class="message">${v.message}</p>`;
    return;
  }
  app.innerHTML = `
    <h1>次のおすすめバス</h1>
    <p class="bus">${v.main.bus} 発</p>
    <p class="train">→ 八草 ${v.main.train}発の電車（待ち${v.main.wait}分）</p>
    ${v.next ? `<p class="next">その次：${v.next.bus} 発</p>` : ''}`;
}

render();
// ホーム画面から開き直したとき、前に開いた時刻のまま残らないようにする
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
