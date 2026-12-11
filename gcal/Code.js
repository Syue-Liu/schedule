/**
 * 我們的班表 → Google 行事曆（自動同步）
 *
 * 用法（建議用電腦）：
 *   1. 到 https://script.google.com 按「新專案」，把裡面原本的程式全部刪掉，貼上這整份，按 💾 儲存
 *   2. 上面的函式選「setup」，按「▶ 執行」，照畫面允許存取
 *      （會看到「Google 尚未驗證這個應用程式」：按「進階」→「前往…（不安全）」→「允許」；這是你自己的程式，只有你能用）
 *   3. 完成！Google 行事曆會多一個「我們的班表」，之後每 10 分鐘自動更新一次
 *
 * 只會動「我們的班表」這一個行事曆，不會碰你其他的行事曆。
 * 想停止：函式選「stop」按執行；想整個拿掉：stop 之後在 Google 行事曆把「我們的班表」刪掉。
 * 想讓另一半也看到：Google 行事曆 →「我們的班表」旁的 ⋮ →「設定和共用」→「與特定使用者共用」→ 加對方的 Gmail。
 */

// ── 可以改的設定 ──────────────────────────────
var SYNC_CODE = '__SYNC_CODE__';   // 班表的同步代碼（從班表複製時已經幫你填好）
var CAL_NAME = '我們的班表';        // Google 行事曆裡的名字
var SHOW = {
  syue: true,       // 學的班別
  ling: true,       // 綾的班別
  commonOff: true,  // 兩個人都休假那天，合成一筆「❤️ 共同休假」
  events: true      // 行程（學的、綾的、一起的）
};
var DAYS_BACK = 14, DAYS_AHEAD = 120;   // 同步今天往前幾天、往後幾天
// ── 下面不用改 ────────────────────────────────

var PROJECT = '__PROJECT__', API_KEY = '__API_KEY__';
var LABEL = { both: '一起', syue: '學', ling: '綾' };
var DEF_SHIFTS = {
  syue: [{ name: '學休', off: true }, { name: '休＋加班', off: false }, { name: '學巡檢', off: false }, { name: '學晚班', off: false }],
  ling: [{ name: '綾休', off: true }, { name: '綾晚班', off: false }, { name: '', off: false }, { name: '', off: false }]
};

/** 第一次：建立行事曆、同步一次、每 10 分鐘自動同步 */
function setup() {
  if (!SYNC_CODE || SYNC_CODE.indexOf('__') === 0) throw new Error('請先把最上面的 SYNC_CODE 改成班表的同步代碼');
  var cal = getCal_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sync') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(10).create();
  var r = sync();
  Logger.log('✅ 設定好了！Google 行事曆「' + cal.getName() + '」：新增 ' + r.add + ' 筆、更新 ' + r.upd + ' 筆、刪除 ' + r.del + ' 筆' + (r.more ? '（還沒做完，10 分鐘後會繼續）' : '') + '。之後每 10 分鐘自動同步。');
}

/** 停止自動同步（行事曆本身留著） */
function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sync') ScriptApp.deleteTrigger(t); });
  Logger.log('已停止自動同步。不要這個行事曆的話，到 Google 行事曆把「' + CAL_NAME + '」刪掉。');
}

/** 把班表同步到行事曆：多的刪掉、少的補上、改過的重建 */
function sync() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { add: 0, upd: 0, del: 0, more: true };
  try {
    var t0 = Date.now(), raw = fetchDoc_(), cal = getCal_();
    var now = new Date(), from = ymd_(new Date(now.getFullYear(), now.getMonth(), now.getDate() - DAYS_BACK)), to = ymd_(new Date(now.getFullYear(), now.getMonth(), now.getDate() + DAYS_AHEAD));
    var want = buildEvents(raw, from, to, SHOW), byKey = {};
    want.forEach(function (w) { byKey[w.key] = w; });
    var have = {}, res = { add: 0, upd: 0, del: 0, more: false };
    var list = cal.getEvents(toDate_(from), toDate_(addDays_(to, 1)));
    for (var i = 0; i < list.length; i++) {
      var ev = list[i], k = ev.getTag('bbKey');
      if (!k) continue;                       // 自己手動加的，不動
      if (have[k] || !byKey[k]) { if (!guard_(t0, res)) break; ev.deleteEvent(); if (!have[k]) res.del++; continue; }
      have[k] = ev;
    }
    for (var j = 0; j < want.length && !res.more; j++) {
      var w = want[j], ex = have[w.key];
      if (ex && ex.getTag('bbSig') === w.sig) continue;
      if (!guard_(t0, res)) break;
      if (ex) { ex.deleteEvent(); res.upd++; } else res.add++;
      createEvent_(cal, w);
    }
    PropertiesService.getScriptProperties().setProperty('lastSync', new Date().toISOString());
    return res;
  } finally { lock.releaseLock(); }
}

// 一次最多跑 4.5 分鐘（Apps Script 一次最多 6 分鐘），沒做完下次繼續
function guard_(t0, res) { if (Date.now() - t0 > 270000) { res.more = true; return false; } return true; }

function createEvent_(cal, w) {
  var ev;
  if (w.allDay) ev = cal.createAllDayEvent(w.title, toDate_(w.start), toDate_(w.end), { description: w.desc });
  else ev = cal.createEvent(w.title, twDate_(w.start, w.stime), twDate_(w.edate, w.etime), { description: w.desc });
  ev.setTag('bbKey', w.key); ev.setTag('bbSig', w.sig);
  if (w.color && CalendarApp.EventColor[w.color]) ev.setColor(CalendarApp.EventColor[w.color]);
  Utilities.sleep(80);   // 太快建太多筆 Google 會擋
}

function getCal_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('calId'), cal = id && CalendarApp.getCalendarById(id);
  if (!cal) {
    cal = CalendarApp.getCalendarsByName(CAL_NAME)[0] || CalendarApp.createCalendar(CAL_NAME, { summary: '從「我們的班表」自動同步（每 10 分鐘）', color: CalendarApp.Color.PINK, timeZone: 'Asia/Taipei' });
    props.setProperty('calId', cal.getId());
  }
  return cal;
}

// 讀雲端的班表（Firestore REST）：只拿班別和行程，不拿寵物、花園那些
function fetchDoc_() {
  var base = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/banbiao/' + encodeURIComponent(SYNC_CODE);
  var mask = ['sd_syue', 'sd_ling', 'ss_syue', 'ss_ling', 'events', 'scheduleData', 'shiftSets'].map(function (f) { return 'mask.fieldPaths=' + f; }).join('&');
  var r = UrlFetchApp.fetch(base + '?' + mask + '&key=' + API_KEY, { muteHttpExceptions: true });
  if (r.getResponseCode() === 403 || r.getResponseCode() === 400) r = UrlFetchApp.fetch(base + '?' + mask, { muteHttpExceptions: true });
  if (r.getResponseCode() === 404) throw new Error('找不到同步代碼「' + SYNC_CODE + '」的班表，檢查最上面的 SYNC_CODE');
  if (r.getResponseCode() !== 200) throw new Error('讀不到班表（' + r.getResponseCode() + '）：' + r.getContentText().slice(0, 200));
  var f = JSON.parse(r.getContentText()).fields || {}, o = {};
  Object.keys(f).forEach(function (k) { o[k] = fv_(f[k]); });
  return o;
}
function fv_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('mapValue' in v) { var o = {}, f = v.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = fv_(f[k]); }); return o; }
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fv_);
  return null;
}

/* ── 算出行事曆應該有哪些（跟班表「匯出總表」一樣的標題） ── */
function buildEvents(raw, from, to, show) {
  show = show || SHOW;
  var sd = { syue: {}, ling: {} }, ss = { syue: null, ling: null }, out = [];
  ['syue', 'ling'].forEach(function (u) {
    if (raw['sd_' + u] != null) { try { sd[u] = JSON.parse(raw['sd_' + u]) || {}; } catch (e) { } }
    if (raw['ss_' + u] != null) { try { var s = JSON.parse(raw['ss_' + u]); if (s && s.length) ss[u] = s; } catch (e) { } }
  });
  if (raw.sd_syue == null && raw.sd_ling == null && raw.scheduleData) { try { var r0 = JSON.parse(raw.scheduleData); sd = { syue: r0.syue || {}, ling: r0.ling || {} }; } catch (e) { } }
  if (!ss.syue && !ss.ling && raw.shiftSets) { try { var s0 = JSON.parse(raw.shiftSets); ss.syue = s0.syue; ss.ling = s0.ling; } catch (e) { } }
  ['syue', 'ling'].forEach(function (u) { var a = (ss[u] || DEF_SHIFTS[u]).slice(0, 4); while (a.length < 4) a.push(DEF_SHIFTS[u][a.length] || { name: '' }); ss[u] = a; });
  function on(s) { return !!(s && String(s.name || '').trim()); }
  function idxOf(u, day) {
    var p = parts_(day), raw1 = (sd[u][p.y + '_' + pad_(p.m)] || {})[p.d];
    if (raw1 === -1) return 0;
    var idx = raw1 || (u === 'ling' && new Date(p.y, p.m - 1, p.d).getDay() === 0 && on(ss.ling[0]) ? 1 : 0);
    return on(ss[u][idx - 1]) ? idx : 0;
  }
  for (var day = from; day <= to; day = addDays_(day, 1)) {
    var sh = {}, off = {};
    ['syue', 'ling'].forEach(function (u) { var i = idxOf(u, day); sh[u] = i ? ss[u][i - 1] : null; off[u] = !!(sh[u] && sh[u].off); });
    var next = addDays_(day, 1);
    if (show.commonOff && off.syue && off.ling) {
      out.push(ev_('off:' + day, '❤️ 共同休假', day, next, '學：' + sh.syue.name + '\n綾：' + sh.ling.name, 'GREEN'));
      continue;
    }
    ['syue', 'ling'].forEach(function (u) {
      if (show[u] && sh[u]) out.push(ev_('sh:' + u + ':' + day, LABEL[u] + ' ' + sh[u].name, day, next, '', u === 'syue' ? 'PALE_BLUE' : 'PALE_RED'));
    });
  }
  if (show.events && raw.events && typeof raw.events === 'object') {
    Object.keys(raw.events).forEach(function (id) {
      var e = raw.events[id];
      if (!/^e[a-z0-9]{4,30}$/.test(id) || !e || typeof e.title !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return;
      var end = /^\d{4}-\d{2}-\d{2}$/.test(e.end || '') && e.end > e.date ? e.end : '', span = end ? dayDiff_(e.date, end) : 0;
      var time = /^\d{2}:\d{2}$/.test(e.time || '') ? e.time : '', etime = time && /^\d{2}:\d{2}$/.test(e.etime || '') ? e.etime : '';
      var who = LABEL[e.who] ? e.who : 'both', emoji = typeof e.emoji === 'string' ? e.emoji : '', note = typeof e.note === 'string' ? e.note : '';
      var starts = [e.date];
      if (e.yearly) for (var yr = +from.slice(0, 4) - 1; yr <= +to.slice(0, 4); yr++) { var s = yr + e.date.slice(4); if (s > e.date && addDays_(s, 0) === s) starts.push(s); }
      starts.forEach(function (s) {
        var last = addDays_(s, span);
        if (last < from || s > to) return;
        var title = (emoji ? emoji + ' ' : '') + (who !== 'both' ? LABEL[who] + ' ' : '') + e.title, key = 'ev:' + id + ':' + s;
        if (time && (!span || etime)) {
          var w = ev_(key, title, s, null, note, 'YELLOW');
          w.allDay = false; w.stime = time;
          var sm = toMin_(time), em = etime ? toMin_(etime) : -1;
          if (etime && (span || em > sm)) { w.edate = last; w.etime = etime; }
          else { var t = sm + 60; w.edate = t >= 1440 ? addDays_(s, 1) : s; w.etime = pad_(Math.floor(t % 1440 / 60)) + ':' + pad_(t % 60); }
          w.sig = sig_(w); out.push(w);
        } else out.push(ev_(key, title, s, addDays_(last, 1), [time ? time + ' 開始' : '', note].filter(Boolean).join('\n'), 'YELLOW'));
      });
    });
  }
  return out;
}
function ev_(key, title, start, end, desc, color) { var w = { key: key, title: title, start: start, end: end, desc: desc || '', color: color, allDay: true }; w.sig = sig_(w); return w; }
// 內容的指紋：改了標題、時間、備註就不一樣，下次同步會重建那一筆
function sig_(w) {
  var str = JSON.stringify([w.title, w.allDay, w.start, w.end, w.stime || '', w.edate || '', w.etime || '', w.desc, w.color]), h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
}

function pad_(n) { return (n < 10 ? '0' : '') + n; }
function parts_(s) { return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) }; }
function ymd_(t) { return t.getFullYear() + '-' + pad_(t.getMonth() + 1) + '-' + pad_(t.getDate()); }
function addDays_(s, n) { var p = parts_(s); return ymd_(new Date(p.y, p.m - 1, p.d + n)); }
function dayDiff_(a, b) { var p = parts_(a), q = parts_(b); return Math.round((Date.UTC(q.y, q.m - 1, q.d) - Date.UTC(p.y, p.m - 1, p.d)) / 86400000); }
function toMin_(t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }
function toDate_(s) { var p = parts_(s); return new Date(p.y, p.m - 1, p.d); }
// 行程的時間都是台灣時間
function twDate_(day, time) { var p = parts_(day); return new Date(Date.UTC(p.y, p.m - 1, p.d, +time.slice(0, 2) - 8, +time.slice(3, 5))); }

if (typeof module !== 'undefined') module.exports = { buildEvents: buildEvents, sync: sync, setup: setup, fv_: fv_ };
