# アルバイトの電車 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 八草ノリツギに、Google カレンダーの「バイト」予定から行き（尾張旭→小幡）と帰り（小幡発）の電車を出す欄を足す。

**Architecture:** 計算（`baito.js`）、名鉄の時刻表（`meitetsu-data.js`）、カレンダー読み込み（`calendar.js` と Apps Script の `gas/Code.gs`）を分け、`app.js` でバスの欄の下に並べる。既存の `logic.js` の `toMinutes` を使う。

**Tech Stack:** これまでと同じ（ES モジュール、ライブラリなし、`node --test`）＋ Google Apps Script。

**Spec:** `docs/superpowers/specs/2026-12-07-baito-train-design.md`

## Global Constraints

- 予定名がちょうど「バイト」、時刻つき（終日でない）予定だけ。複数なら開始が早い方
- 行き：小幡着 ≦ 開始 − 25分（徒歩15分＋10分前）の電車のうち最も遅いもの。出発済みなら次の電車＋「遅れそう」
- 帰り：今の時刻以降（ちょうど含む）に小幡を出る電車を早い順に2本。終了が翌日0:00以降なら出さない
- 名鉄：平日／土休日。土日と祝日（＋年末年始の土休日ダイヤ日）は土休日
- 中継役の URL はリポジトリに書かない。端末の `localStorage` キー `calendarUrl` に保存
- カレンダーが読めなくてもバスの欄は必ず出す
- 文言：`カレンダーを読み込めませんでした`／`今日の帰りの電車はもうありません`／`乗れる電車がもうありません`／遅れそうな時 `（遅れそう）`

## Review Focus

1. 平日の祝日（例 2027-01-11 成人の日）→ 土休日の時刻表を使う。Task 2 でテスト
2. 終了がちょうど 24:00（翌 00:00）→ 帰りを出さない。23:59 終了なら出す。Task 1 でテスト
3. 勤務開始ちょうどに開いた → 帰りを出す（行きではない）。Task 1 でテスト
4. カレンダー読み込み失敗・URL 未設定 → バスの欄は出たまま、バイト欄に理由。Task 3・4 でテスト
5. 終日の「バイト」予定 → 無視する。Task 3（Code.gs、ユーザーと手動確認）

---

### Task 1: アルバイトの計算

**Files:** Create `baito.js`, Test `baito.test.js`

**Interfaces:**
- Consumes: `toMinutes` from `logic.js`
- Produces（`baito.js`）:
  - `outbound(trains: {dep: string, arr: string}[], startMin: number, nowMin: number) -> {dep, arr, late: boolean} | null`
  - `returnTrains(deps: string[], nowMin: number) -> string[]`（最大2本）
  - `buildBaitoView(now: Date, shift: {start: Date, end: Date}, timetable: {outbound: {dep,arr}[], returns: string[]}) -> { title: string, outbound?: {dep,arr,late}, returns?: string[], message?: string }`
    - `title` は `"バイト（17:00〜24:00）"`（翌日0:00は `24:00` と書く）
    - now < start → `outbound`（null なら `message: '乗れる電車がもうありません'`）
    - now ≥ start かつ end < 翌日0:00 → `returns`（空なら `message: '今日の帰りの電車はもうありません'`）
    - now ≥ start かつ end ≥ 翌日0:00 → `title` だけ

- [ ] **Step 1: 失敗するテストを書く**

```js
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
```

- [ ] **Step 2:** `node --test` → FAIL（`baito.js` が無い）
- [ ] **Step 3:** `baito.js` を実装
- [ ] **Step 4:** `node --test` → 全 PASS
- [ ] **Step 5:** Commit `feat: アルバイトの電車の計算を追加`

---

### Task 2: 名鉄の時刻表と祝日

**Files:** Create `meitetsu-data.js`, Test `meitetsu-data.test.js`

**Interfaces:**
- Produces（`meitetsu-data.js`）:
  - `owariasahiToObata: { weekday: {dep, arr}[], holiday: {dep, arr}[] }`（尾張旭発・小幡着、栄町方面）
  - `obataToOwariasahi: { weekday: string[], holiday: string[] }`（小幡発、尾張瀬戸方面で尾張旭に停まる電車）
  - `holidays: string[]`（2026-04-01〜2027-03-31 の祝日・振替休日と、名鉄が土休日ダイヤで走る年末年始の日）
  - `meitetsuDayType(now: Date) -> 'weekday' | 'holiday'`（土日または `holidays` に入っていれば `'holiday'`）

- [ ] **Step 1:** 名鉄公式サイトで 尾張旭駅（栄町方面）と小幡駅（尾張瀬戸方面）の平日・土休日の時刻を確認する。尾張旭発の各電車の小幡着は列車ごとの時刻表で確認する。年末年始の土休日ダイヤ日を確認する。転記元をユーザーに伝える
- [ ] **Step 2: テストを書く**（`meitetsuDayType` の平日／土曜／平日祝日 2027-01-11、全時刻が HH:MM 昇順、全電車で dep < arr かつ所要 5〜15 分）
- [ ] **Step 3:** `node --test` → FAIL
- [ ] **Step 4:** `meitetsu-data.js` を書く
- [ ] **Step 5:** `node --test` → 全 PASS
- [ ] **Step 6:** ユーザーに時刻を公式サイトと見比べてもらう
- [ ] **Step 7:** Commit `feat: 名鉄瀬戸線の時刻表を追加`

---

### Task 3: カレンダーの読み込み

**Files:** Create `gas/Code.gs`, `calendar.js`, Test `calendar.test.js`

**Interfaces:**
- 中継役の応答（JSON）：`{ "shifts": [{ "start": "2026-12-07T17:00:00+09:00", "end": "2026-12-08T00:00:00+09:00" }] }`（今日の「バイト」時刻つき予定、開始順）
- Produces（`calendar.js`）: `fetchShift(url: string, fetchFn = fetch) -> Promise<{start: Date, end: Date} | null>`（予定なしは null、通信失敗・形が違う時は throw）

- [ ] **Step 1:** `gas/Code.gs` に `doGet()` を書く：`CalendarApp.getDefaultCalendar().getEventsForDay(new Date())` から `getTitle() === 'バイト'` かつ `!isAllDayEvent()` を開始順で返す。`ContentService` で JSON。タイムゾーンは Apps Script のプロジェクト設定 `Asia/Tokyo`
- [ ] **Step 2: テストを書く**（偽の `fetchFn` で：予定あり→最初の1件の Date、`shifts: []`→null、`ok: false`→throw、JSON の形が違う→throw）
- [ ] **Step 3:** `node --test` → FAIL
- [ ] **Step 4:** `calendar.js` を実装
- [ ] **Step 5:** `node --test` → 全 PASS
- [ ] **Step 6:** ユーザーに Apps Script を設定してもらう（新しいプロジェクトに Code.gs を貼る → デプロイ → ウェブアプリ、実行ユーザー「自分」、アクセス「全員」→ 許可 → URL を控える）。手順を案内し、ブラウザでその URL を開いて今日の予定が JSON で出ることを確認
- [ ] **Step 7:** Commit `feat: カレンダー読み込みを追加`

---

### Task 4: 画面に組み込んで公開

**Files:** Modify `app.js`, `index.html`

**Interfaces:**
- Consumes: `buildView`（既存）、`buildBaitoView`、`fetchShift`、`owariasahiToObata`、`obataToOwariasahi`、`meitetsuDayType`
- バスの欄を先に描き、そのあとバイト欄を非同期で足す（読み込み失敗でバスが消えないように）
- `localStorage.calendarUrl` が無い：バイト欄に URL 入力欄と「保存」ボタン（`<label>` 付き）。保存したら再描画
- 読み込み失敗：`カレンダーを読み込めませんでした`
- 予定なし：バイト欄を出さない

- [ ] **Step 1:** `app.js`・`index.html` を変更
- [ ] **Step 2:** `node --test` → 全 PASS
- [ ] **Step 3:** ブラウザで確認（スマホサイズ）：URL 未設定の表示、保存後のバイト欄、URL を壊したときにバスの欄が残ること
- [ ] **Step 4:** Commit `feat: アルバイトの欄を画面に追加`
- [ ] **Step 5:** ユーザーの了承を得て `git push`、公開ページをスマホで開き URL を貼ってもらう
