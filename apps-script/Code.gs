/**
 * 北漂社工抱怨大會：Google 試算表後端
 * 貼到「擴充功能 > Apps Script」，部署成網頁應用程式：
 *   執行身分：我　／　誰可以存取：所有人
 * 第一次執行 setup() 會建立「抱怨」工作表。
 * 想隱藏某一則，在 D 欄（隱藏）打勾即可。
 * 網頁上的「重來」按鈕會把目前所有抱怨標成隱藏（不會刪除），需要輸入下面的密碼。
 * ※ 只在 Apps Script 裡改密碼，不要把真正的密碼放回 GitHub。
 */
const SHEET = '抱怨';
const RESET_CODE = 'change-me';
const MAX_LEN = 80;

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) sh = ss.insertSheet(SHEET);
  sh.getRange(1, 1, 1, 4).setValues([['id', '時間', '抱怨', '隱藏']]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.getRange('D2:D1000').insertCheckboxes();
  sh.setColumnWidth(3, 420);
}

function sheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET);
  if (!sh) throw new Error('請先執行 setup()');
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 讀取：回傳沒被隱藏的抱怨（最新的在前，最多 500 則）
function doGet() {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return json_({ ok: true, items: [] });
  const rows = sh.getRange(2, 1, n, 4).getValues();
  const items = rows
    .filter(r => r[0] && r[2] && r[3] !== true)
    .map(r => ({ id: String(r[0]), t: String(r[2]).slice(0, MAX_LEN), ts: new Date(r[1]).getTime() || 0 }))
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 500);
  return json_({ ok: true, items });
}

// 寫入：新增一則抱怨
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  if (body.action === 'reset') return reset_(String(body.code || ''));
  let t = String(body.t || '');
  t = t.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, MAX_LEN);
  if (!t) return json_({ ok: false, error: 'empty' });
  if (/^[=+\-@]/.test(t)) t = "'" + t; // 避免被試算表當成公式
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const id = Utilities.getUuid().slice(0, 8);
    sheet_().appendRow([id, new Date(), t, false]);
    return json_({ ok: true, id });
  } finally {
    lock.releaseLock();
  }
}

// 重來：把目前所有抱怨的「隱藏」打勾（資料保留在試算表）
function reset_(code) {
  if (RESET_CODE === 'change-me' || code !== RESET_CODE) return json_({ ok: false, error: 'wrong_code' });
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const sh = sheet_();
    const n = sh.getLastRow() - 1;
    if (n > 0) sh.getRange(2, 4, n, 1).setValues(Array.from({ length: n }, () => [true]));
    return json_({ ok: true, hidden: Math.max(n, 0) });
  } finally {
    lock.releaseLock();
  }
}
