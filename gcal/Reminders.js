/**
 * 共同活動提醒：只把「一起」且勾選「提醒我」的活動同步到專用私人日曆。
 * 在自己的 Google Apps Script 專案執行 setup；要停止則執行 stop。
 * 請勿分享複製後的程式碼。來源只讀，沒有寄信或邀請功能。
 */
var SYNC_CODE = __SYNC_CODE_JSON__, PROJECT = __PROJECT_JSON__, API_KEY = __API_KEY_JSON__;
var ZONE = 'Asia/Taipei', NAME = '共同活動提醒';
var MARK = 'schedule-shared-reminder:v1:', HANDLER = 'syncSharedReminders';
var ID_PROP = 'sharedRemindersCalendarId', MISSING_PROP = 'sharedRemindersMissing';

function setup() {
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var source = readSource_(), props = PropertiesService.getScriptProperties();
    var today = Utilities.formatDate(new Date(), ZONE, 'yyyy-MM-dd');
    var plan = project_(source, today, addDays_(today, 120));
    var id = props.getProperty(ID_PROP);
    var cal = id ? getCalendar_(id) : CalendarApp.createCalendar(NAME, {
      summary: '由「我們的班表」同步的共同活動提醒，不含班別或備註。',
      timeZone: ZONE
    });
    if (!id) props.setProperty(ID_PROP, cal.getId());
    apply_(cal, props, plan, today, addDays_(today, 120));
    if (!ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === HANDLER; })) {
      ScriptApp.newTrigger(HANDLER).timeBased().everyMinutes(10).create();
    }
    Logger.log('已設定「共同活動提醒」。僅同步勾選的活動，共 ' + plan.length + ' 筆。');
  } finally { lock.releaseLock(); }
}

function stop() {
  ScriptApp.getProjectTriggers().forEach(function(t){
    if(t.getHandlerFunction() === HANDLER) ScriptApp.deleteTrigger(t);
  });
  Logger.log('已停止同步，保留專用日曆。');
}

function syncSharedReminders() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var props = PropertiesService.getScriptProperties(), id = props.getProperty(ID_PROP);
    var cal = getCalendar_(id);
    var today = Utilities.formatDate(new Date(), ZONE, 'yyyy-MM-dd'), until = addDays_(today, 120);
    apply_(cal, props, project_(readSource_(),today,until),today,until);
  } finally { lock.releaseLock(); }
}

function getCalendar_(id) {
  var cal = id && CalendarApp.getCalendarById(id);
  if (!cal || !cal.isOwnedByMe() || cal.isMyPrimaryCalendar()) {
    throw new Error('找不到自己擁有的專用日曆，已停止此次同步。');
  }
  return cal;
}

function readSource_() {
  if (typeof SYNC_CODE !== 'string' || !SYNC_CODE) throw new Error('請從已同步的班表複製設定程式。');
  var path = 'projects/' + PROJECT + '/databases/(default)/documents/banbiao/' + encodeURIComponent(SYNC_CODE);
  var url = 'https://firestore.googleapis.com/v1/' + path + '?mask.fieldPaths=events';
  // Do not write to Firestore or log the URL, sync code, or response.
  var res;
  try { res = UrlFetchApp.fetch(url + '&key=' + encodeURIComponent(API_KEY), { muteHttpExceptions: true }); }
  catch (_) { throw new Error('班表來源暫時連不上，本次未更新。'); }
  if (res.getResponseCode() !== 200) throw new Error('無法驗證班表來源，本次未更新。');
  return decode_(JSON.parse(res.getContentText()), path);
}

function record_(o){ return !!o && typeof o==='object' && !Array.isArray(o); }
function decode_(doc, expected){
  if (!record_(doc) || doc.name !== expected || typeof doc.updateTime !== 'string')
    throw new Error('班表來源不符，本次未更新。');
  var field = doc.fields && doc.fields.events;
  // Missing data is not an empty roster. Never clear an existing mirror for a missing map.
  if (!record_(field) || !record_(field.mapValue))
    throw new Error('找不到有效的行程資料。本次未更新；若是新班表，請先新增一筆行程。');
  var fields = field.mapValue.fields;
  if (fields !== undefined && !record_(fields)) throw new Error('行程資料格式不符，本次未更新。');
  return Object.keys(fields || {}).map(function(id){
    var map = fields[id] && fields[id].mapValue, f = map && map.fields;
    if (!/^e[a-z0-9]{4,30}$/.test(id) || !record_(f)) throw new Error('行程資料不完整，本次未更新。');
    function str(k){ return f[k] && f[k].stringValue; }
    function flag(k){ return f[k] && f[k].booleanValue; }
    if (!validDate_(str('date')) || typeof str('title') !== 'string' ||
        (f.remind !== undefined && typeof flag('remind') !== 'boolean'))
      throw new Error('行程資料不完整，本次未更新。');
    if (str('who')!=='both' || flag('remind')!==true) return null;
    var e={id:id,title:str('title').trim(),date:str('date'),end:str('end')||'',
      time:str('time')||'',etime:str('etime')||'',yearly:flag('yearly')===true};
    if (!e.title || (e.end && (!validDate_(e.end) || e.end<e.date)) ||
        (e.time && !validTime_(e.time)) || (e.etime && (!e.time || !validTime_(e.etime))))
      throw new Error('提醒活動資料不完整，本次未更新。');
    return e;
  }).filter(Boolean);
}

function project_(events, from, until) {
  var out=[];
  events.forEach(function(e){
    var starts=[e.date], span=e.end?Math.round((at_(e.end)-at_(e.date))/86400000):0;
    if(e.yearly) for(var year=+from.slice(0,4);year<=+until.slice(0,4);year++){
      var d=year+e.date.slice(4);
      if(d>e.date && validDate_(d)) starts.push(d);
    }
    starts.forEach(function(day){
      if(day<from || day>until)return;
      var endDay=addDays_(day,span), start=at_(day,e.time), end;
      if(e.time){
        end=e.etime ? at_(endDay,e.etime) : (span ? at_(addDays_(endDay,1)) : new Date(+start+3600000));
        if(+end<=+start) throw new Error('提醒活動結束時間無效，本次未更新。');
      } else end=at_(addDays_(endDay,1));
      // For a non-repeating event the key survives rescheduling.
      var key=e.id+(e.yearly?':'+day.slice(0,4):'');
      out.push({key:key,title:e.title,day:day,endDay:addDays_(endDay,1),allDay:!e.time,start:start,end:end});
    });
  });
  if(out.length>200) throw new Error('提醒筆數超過單次同步上限，本次未更新。');
  return out;
}

function apply_(cal, props, plan, from, until) {
  var want=Object.create(null), have=Object.create(null);
  plan.forEach(function(w){want[w.key]=w;});
  var scheduled=cal.getEvents(at_(from),at_(addDays_(until,1)));
  scheduled.forEach(function(ev){
    var d=ev.getDescription()||'';
    if(d.indexOf(MARK)!==0) return;
    var key=d.slice(MARK.length);
    if(!/^e[a-z0-9]{4,30}(?::\d{4})?$/.test(key))return;
    if(have[key]) throw new Error('專用日曆有重複的同步活動，本次未更新。');
    have[key]=ev;
  });
  var previous = JSON.parse(props.getProperty(MISSING_PROP) || '{}'), pending={};
  plan.forEach(function(w){
    var ev=have[w.key];
    if(!ev){
      var opts={description:MARK+w.key};
      if(w.allDay) cal.createAllDayEvent(w.title,calendarDate_(w.day),calendarDate_(w.endDay),opts);
      else cal.createEvent(w.title,w.start,w.end,opts);
      return;
    }
    if(ev.getTitle()!==w.title)ev.setTitle(w.title);
    if(w.allDay){
      if(!ev.isAllDayEvent() || Utilities.formatDate(ev.getStartTime(),ZONE,'yyyy-MM-dd')!==w.day ||
         Utilities.formatDate(ev.getEndTime(),ZONE,'yyyy-MM-dd')!==w.endDay)
        ev.setAllDayDates(calendarDate_(w.day),calendarDate_(w.endDay));
    } else if(ev.isAllDayEvent() || +ev.getStartTime()!==+w.start || +ev.getEndTime()!==+w.end){
      ev.setTime(w.start,w.end);
    }
  });
  Object.keys(have).forEach(function(k){
    if(want[k]) return;
    var ev=have[k], date=Utilities.formatDate(ev.getStartTime(),ZONE,'yyyy-MM-dd');
    if(date<from || date>until) return;
    // Absence must appear in two successful reads, and only entries created here are mutable.
    if(previous[k]===ev.getId()) ev.deleteEvent(); else pending[k]=ev.getId();
  });
  props.setProperty(MISSING_PROP,JSON.stringify(pending));
}

function at_(d,t){return new Date(d+'T'+(t||'00:00')+':00+08:00');}
function validDate_(s){
  if(typeof s!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
  var t=new Date(s+'T00:00:00Z');return isFinite(+t)&&t.toISOString().slice(0,10)===s;
}
function validTime_(s){return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);}
function addDays_(d,n){return new Date(+new Date(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);}
function calendarDate_(d){
  return Utilities.parseDate(d,Session.getScriptTimeZone(),'yyyy-MM-dd');
}
