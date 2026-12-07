# 帰りのバス乗り継ぎアプリ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 八草駅で電車の待ちが5分以内になるバス乗車時刻を、スマホで開いてすぐ見られるウェブページを作る。

**Architecture:** 計算部分（`logic.js`）、時刻表データ（`data.js`）、画面（`index.html` + `app.js`）の3つに分ける。すべてブラウザの ES モジュールで、サーバー処理なし。GitHub Pages で公開する。

**Tech Stack:** HTML / CSS / JavaScript（ES モジュール、ライブラリなし）、テストは Node.js 標準の `node --test`。

**Spec:** `docs/superpowers/specs/2026-12-07-bus-train-connection-design.md`

## 変更（PDF確認後・土日対応、以下のタスク本文より優先）

- バスは期間ごとではなく「日付 → A/B/C/休」の運行日程＋A・B・C の3ダイヤ。`findPeriod` とそのテストは削除する
- Task 2 の Produces を置き換え：
  - `busCalendar: Record<"YYYY-MM-DD", "A"|"B"|"C"|"休">`（令和8年度 4/1〜3/31 の全日）
  - `busDiagrams: { A: string[], B: string[], C: string[] }`（愛知工業大学 → 八草駅）
  - `trainTimes: string[]`（八草駅 高蔵寺方面。公式の駅時刻表は平日・土休日で同じ1枚なので1つだけ。祝日一覧も不要）
  - テスト：busCalendar が 2026-04-01〜2027-03-31 の全日を持つこと、値が A/B/C/休 のみ、ダイヤと電車の時刻が HH:MM 昇順
- Task 3：`buildView(now, data = { busCalendar, busDiagrams, trainTimes })`
  - 文言：「休」→ `今日はバスの運行がありません`、日程に無い日 → `今日のバス時刻表がありません`、候補なし → `今日のおすすめバスはもうありません`（土日用の文言は削除）
  - テスト：平日A／土曜B／休／日程外／候補なし／最後の1本で next が null

## Global Constraints

- バス乗車時間 5分、バス到着からホームまで 3分、待ち時間 0〜5分を「おすすめ」とする
- 電車：愛知環状鉄道 八草駅 高蔵寺方面、平日のみ
- バス時刻表：PDF 2枚から1年分、期間（夏休みなど）ごとに分けて入れ、今日の日付で自動選択
- 時刻はすべて24時間表記 `HH:MM`
- インターネットから時刻表を取得しない（データはファイル内に固定）
- 条件に合うバスが今日もう無いとき：「今日のおすすめバスはもうありません」
- 外部ライブラリを追加しない

## Review Focus

1. 土曜・日曜に開いた → 「土日祝の時刻表はまだ入っていません」と出る（落ちない）。Task 3 でテスト
2. 今日の日付がどの期間にも入らない（PDFの期間の隙間、年末年始など）→ 「今日のバス時刻表がありません」と出る。Task 1 でテスト
3. 今ちょうど発車するバス（今の時刻＝バス時刻）→ 表示に含める。Task 1 でテスト
4. 待ち時間がちょうど 0分・5分 → 含める、6分 → 含めない。Task 1 でテスト
5. 最終電車より後にホームへ着くバス → 候補にならず、エラーにもならない。Task 1 でテスト

---

### Task 1: 計算部分

**Files:**
- Create: `logic.js`
- Test: `logic.test.js`
- Create: `package.json`（`{"type": "module"}` のみ）、`.gitignore`（空でよい）

**Interfaces:**
- Produces:
  - `toMinutes(hhmm: string) -> number`（`"15:20"` → `920`）
  - `findPeriod(periods: Period[], date: string /* "YYYY-MM-DD" */) -> Period | null`
    - `Period = { name: string, from: "YYYY-MM-DD", to: "YYYY-MM-DD", times: string[] }`、`from`〜`to` は両端を含む。最初に合ったものを返す
  - `recommend(busTimes: string[], trainTimes: string[], nowMinutes: number) -> {bus: string, train: string, wait: number}[]`
    - バス時刻 ≥ `nowMinutes` のバスについて、ホーム着（バス＋8分）以降の最初の電車との待ちが 0〜5分のものを、バス時刻順で全部返す
  - 定数 `RIDE_MIN = 5`, `WALK_MIN = 3`, `MAX_WAIT_MIN = 5` を export

- [ ] **Step 1: フォルダで `git init` し、`package.json` と `.gitignore` を作る**

- [ ] **Step 2: 失敗するテストを書く（`logic.test.js`、`node:test` と `node:assert/strict`）**

```js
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
```

- [ ] **Step 3: 失敗を確認** — Run: `node --test` / Expected: FAIL（`logic.js` が無い）

- [ ] **Step 4: `logic.js` に上記3関数と定数を実装** — `findPeriod` は `"YYYY-MM-DD"` の文字列比較でよい（日付オブジェクト不要）

- [ ] **Step 5: 成功を確認** — Run: `node --test` / Expected: 全テスト PASS

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: 乗り継ぎ計算を追加"`

---

### Task 2: 時刻表データ

**Files:**
- Create: `data.js`
- Create: `data.test.js`
- 置き場所：ユーザーのバス時刻表 PDF 2枚を `timetables/` に置いてもらう（元資料として保存）

**Interfaces:**
- Consumes: `toMinutes`（テストで使用）
- Produces:
  - `busPeriods: Period[]`（Task 1 の `Period` 形。学校 → 八草駅 方面の平日の乗車時刻）
  - `trainWeekday: string[]`（八草駅 高蔵寺方面 平日の発車時刻、昇順）

- [ ] **Step 1: ユーザーに PDF 2枚を `timetables/` に置いてもらい、読み取る**。どのバス停から乗るか・期間の区分を PDF から書き出し、ユーザーに確認する

- [ ] **Step 2: 電車の時刻表を愛知環状鉄道の公式サイトで確認し、八草駅 高蔵寺方面 平日の時刻を書き出す**。ユーザーに確認する

- [ ] **Step 3: データの形をチェックするテストを書く（`data.test.js`）**

```js
test('時刻はすべて HH:MM で昇順', () => {
  for (const list of [trainWeekday, ...busPeriods.map(p => p.times)]) {
    for (const t of list) assert.match(t, /^([01]\d|2[0-3]):[0-5]\d$/);
    const m = list.map(toMinutes);
    assert.deepEqual(m, [...m].sort((a, b) => a - b));
  }
});
test('期間は from <= to で、重なりがない', () => {
  const ps = [...busPeriods].sort((a, b) => a.from.localeCompare(b.from));
  ps.forEach((p, i) => {
    assert.ok(p.from <= p.to, p.name);
    if (i > 0) assert.ok(ps[i - 1].to < p.from, `${ps[i - 1].name} と ${p.name} が重なる`);
  });
});
```

- [ ] **Step 4: `data.js` を書く**（Step 1・2 で確認した内容をそのまま）

- [ ] **Step 5: 成功を確認** — Run: `node --test` / Expected: 全テスト PASS

- [ ] **Step 6: ユーザーに data.js の時刻を PDF と見比べてもらう**（読み取りミス防止）

- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat: バスと電車の時刻表を追加"`

---

### Task 3: 画面

**Files:**
- Create: `index.html`（スマホ向け、`<meta name="viewport">`、`<script type="module" src="app.js">`）
- Create: `app.js`
- Create: `view.js`、Test: `view.test.js`

**Interfaces:**
- Consumes: `findPeriod`, `recommend`, `busPeriods`, `trainWeekday`
- Produces: `buildView(now: Date) -> {message: string} | {main: {bus, train, wait}, next: {bus, train, wait} | null}`（`view.js`）。`app.js` は `buildView(new Date())` の結果を画面に出すだけ

文言（そのまま使う）：
- 土日：`土日祝の時刻表はまだ入っていません`
- 期間なし：`今日のバス時刻表がありません`
- 候補なし：`今日のおすすめバスはもうありません`
- 表示：見出し `次のおすすめバス`、大きく `15:20 発`、その下 `→ 八草 15:31発の電車（待ち3分）`、小さく `その次：15:50 発`

- [ ] **Step 1: 失敗するテストを書く（`view.test.js`）**。日付は端末の現地時刻で `new Date(2026, m, d, h, min)` として作る

```js
// 実データに依存しないよう、テストでは buildView(now, periods, trains) の第2・第3引数で差し替え可能にする
const periods = [{ name: '通常期', from: '2026-12-01', to: '2026-12-31', times: ['15:20', '15:50'] }];
const trains = ['15:31', '16:01'];
test('平日：おすすめとその次', () => {
  const v = buildView(new Date(2026, 11, 7, 15, 0), periods, trains); // 12/7 月曜
  assert.deepEqual(v.main, { bus: '15:20', train: '15:31', wait: 3 });
  assert.equal(v.next.bus, '15:50');
});
test('最後の1本だけ残っているとき next は null', () => {
  assert.equal(buildView(new Date(2026, 11, 7, 15, 30), periods, trains).next, null);
});
test('候補なし', () => {
  assert.equal(buildView(new Date(2026, 11, 7, 16, 0), periods, trains).message, '今日のおすすめバスはもうありません');
});
test('土曜', () => {
  assert.equal(buildView(new Date(2026, 11, 5, 15, 0), periods, trains).message, '土日祝の時刻表はまだ入っていません');
});
test('期間外', () => {
  assert.equal(buildView(new Date(2027, 0, 4, 15, 0), periods, trains).message, '今日のバス時刻表がありません');
});
```

- [ ] **Step 2: 失敗を確認** — Run: `node --test` / Expected: FAIL（`view.js` が無い）

- [ ] **Step 3: `view.js` に `buildView(now, periods = busPeriods, trains = trainWeekday)` を実装**。日付文字列は `now` の現地の年月日から作る（`toISOString` は UTC になるので使わない）。祝日は判定しない（`// shortcut: 祝日は平日扱い、必要になったら祝日リストを足す`）

- [ ] **Step 4: 成功を確認** — Run: `node --test` / Expected: 全テスト PASS

- [ ] **Step 5: `index.html` と `app.js` を書く**。画面を開いたときに1回計算して表示する。文字は大きく、スマホ縦画面で1画面に収める

- [ ] **Step 6: ブラウザで確認** — ローカルの簡易サーバー（例 `python -m http.server 8000`）で開き（ES モジュールは `file://` では動かない）、スマホサイズ（375×812）で表示を確認。ユーザーにも見てもらう

- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat: 画面を追加"`

---

### Task 4: GitHub Pages で公開

**Files:** なし（公開作業のみ）

- [ ] **Step 1: ユーザーに GitHub アカウントを作ってもらう**（アカウント作成はユーザー本人が行う）

- [ ] **Step 2: ユーザーの了承を得て、GitHub にリポジトリを作り push する**（`gh` が使えれば `gh repo create`）

- [ ] **Step 3: リポジトリの Settings → Pages で `main` ブランチを公開元にする**

- [ ] **Step 4: 公開URLをスマホで開き、表示を確認。「ホーム画面に追加」の手順をユーザーに案内する**
