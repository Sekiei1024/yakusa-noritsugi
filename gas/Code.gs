/**
 * オーナーのデフォルトGoogleカレンダーから、今日の「バイト」予定（終日以外）の
 * 開始・終了時刻のみをJSONで返すWebアプリリレー。
 *
 * デプロイ設定: ウェブアプリ（実行ユーザー: 自分 / アクセス: 全員）
 * 注意: デプロイ後のURLは絶対にリポジトリへコミットしないこと。
 */
function doGet() {
  const tz = 'Asia/Tokyo';
  const fmt = "yyyy-MM-dd'T'HH:mm:ssXXX";
  const events = CalendarApp.getDefaultCalendar().getEventsForDay(new Date());
  const shifts = events
    .filter((e) => e.getTitle() === 'バイト' && !e.isAllDayEvent())
    .sort((a, b) => a.getStartTime().getTime() - b.getStartTime().getTime())
    .map((e) => ({
      start: Utilities.formatDate(e.getStartTime(), tz, fmt),
      end: Utilities.formatDate(e.getEndTime(), tz, fmt),
    }));

  return ContentService
    .createTextOutput(JSON.stringify({ shifts }))
    .setMimeType(ContentService.MimeType.JSON);
}
