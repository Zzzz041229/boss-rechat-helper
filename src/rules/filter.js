/**
 * 纯筛选规则：不依赖 DOM，可单测。
 * row 形状：{ name, job, preview, time }
 * time 可能是：刚刚 / 22:36 / 昨天 / 昨天 22:36 / 前天 / 周一 / 11月27日 / 2025年11月27日 / 11-27
 */

function normText(s) {
  return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function normTime(t) {
  return String(t == null ? '' : t).replace(/\s+/g, '').trim();
}

function p2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d, n) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

// 同一天判断用字符串键，避免时区/时分干扰
function dayKey(d) {
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
}

var WEEK_NUM = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0 };

/**
 * 把列表里的时间文本解析成「那一天 00:00」，解析不出返回 null。
 * @param {string} time
 * @param {Date} [now] 用于推算“昨天/周一/11月27日”的基准日
 */
function parseTimeDate(time, now) {
  var t = normTime(time);
  if (!t) return null;
  var base = startOfDay(now || new Date());

  // 今天：刚刚 / 今天 / 22:36 / 3分钟前 / 2小时前
  if (t === '刚刚' || t === '今天' || /^\d{1,2}:\d{2}$/.test(t)) return base;
  if (/^\d{1,3}(分钟|小时|秒)前$/.test(t)) return base;

  if (/^昨天/.test(t)) return addDays(base, -1);
  if (/^前天/.test(t)) return addDays(base, -2);
  if (/^大前天/.test(t)) return addDays(base, -3);

  var w = t.match(/^(?:周|星期)([一二三四五六日天])$/);
  if (w) {
    var diff = (base.getDay() - WEEK_NUM[w[1]] + 7) % 7;
    if (diff === 0) diff = 7; // 显示“周一”说明不是今天（今天会显示时分）
    return addDays(base, -diff);
  }

  // 2025年11月27日 / 2025-11-27 / 2025/11/27
  var full = t.match(/^(\d{4})[年\-/.](\d{1,2})[月\-/.](\d{1,2})日?$/);
  if (full) return new Date(+full[1], +full[2] - 1, +full[3]);

  // 11月27日 / 11-27 / 11/27（默认今年，若晚于今天则算去年）
  var md = t.match(/^(\d{1,2})[月\-/.](\d{1,2})日?$/);
  if (md) {
    var m = +md[1];
    var day = +md[2];
    if (m >= 1 && m <= 12 && day >= 1 && day <= 31) {
      var d = new Date(base.getFullYear(), m - 1, day);
      if (startOfDay(d) > base) d = new Date(base.getFullYear() - 1, m - 1, day);
      return d;
    }
    return null;
  }
  return null;
}

// 今天的会话
function isToday(time, now) {
  var t = normTime(time);
  if (!t) return false;
  if (t === '刚刚' || t === '今天' || /^\d{1,2}:\d{2}$/.test(t)) return true;
  var d = parseTimeDate(t, now);
  return !!d && dayKey(d) === dayKey(now || new Date());
}

function isYesterday(time, now) {
  var d = parseTimeDate(time, now);
  if (!d) return false;
  return dayKey(d) === dayKey(addDays(startOfDay(now || new Date()), -1));
}

// 前天及更早
function isBeforeYesterday(time, now) {
  var d = parseTimeDate(time, now);
  if (!d) return false;
  return startOfDay(d).getTime() < addDays(startOfDay(now || new Date()), -1).getTime();
}

// 把 “11-27,11月26日” 之类的输入解析成日期数组（升序）
function parseDateList(str, now) {
  var base = now || new Date();
  var out = [];
  var seen = {};
  String(str == null ? '' : str)
    .split(/[,，、;；\s]+/)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return !!s; })
    .forEach(function (s) {
      var d = parseTimeDate(s, base);
      if (!d) return;
      var k = dayKey(d);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(startOfDay(d));
    });
  out.sort(function (a, b) { return a - b; });
  return out;
}

/**
 * 时间范围判断
 * @param {string} time 页面上的时间文本
 * @param {string} scope today | yesterday | yesterdayAndBefore | date | dateAndBefore | all
 * @param {string|Date[]} [dates] 指定日期，字符串 “11-27,11-26” 或已解析数组
 * @param {Date} [now]
 */
function inScope(time, scope, dates, now) {
  var s = scope || 'yesterday';
  if (s === 'all') return true;
  var base = startOfDay(now || new Date());
  var d = parseTimeDate(time, now);
  if (!d) return false; // 无时间标记不当作任何范围，避免误发
  d = startOfDay(d);

  if (s === 'today') return d.getTime() === base.getTime();
  if (s === 'yesterday') return d.getTime() === addDays(base, -1).getTime();
  if (s === 'yesterdayAndBefore') return d.getTime() <= addDays(base, -1).getTime();

  var list = Array.isArray(dates) ? dates : parseDateList(dates, now);
  if (!list.length) return false;
  if (s === 'dateAndBefore') return d.getTime() <= startOfDay(list[list.length - 1]).getTime();
  for (var i = 0; i < list.length; i++) {
    if (d.getTime() === startOfDay(list[i]).getTime()) return true;
  }
  return false;
}

function splitKeywords(str) {
  return String(str == null ? '' : str)
    .split(/[,，、;；|\n]+/)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return !!s; });
}

// 去掉所有空白（含全角空格），避免“单价高 提供车”和“单价高提供车”匹配不上
function squash(s) {
  return String(s == null ? '' : s).replace(/[\s\u00a0\u3000]+/g, '');
}

// 去掉消息预览开头的气泡标签，如 “[送达]”“【已读】”
function stripTags(s) {
  return String(s == null ? '' : s).replace(/^\s*[\[【(（][^\]】)）]{1,10}[\]】)）]\s*/, '');
}

var PUNCT_RE = /[\s\u00a0\u3000!！?？。.，,、;；:：'"“”‘’`()（）\[\]【】{}<>《》~～·…—\-_/\\|]+/g;

// 比 squash 更宽松：再去掉标点、统一小写
function loose(s) {
  return stripTags(s).replace(PUNCT_RE, '').toLowerCase();
}

// 空关键词＝不过滤；关键词可以只是原文的一部分，包含即命中（先精确，再忽略标点）
function hitAny(text, keywords) {
  if (!keywords || !keywords.length) return true;
  var t = squash(text);
  var tl = loose(text);
  for (var i = 0; i < keywords.length; i++) {
    var raw = keywords[i];
    var k = squash(raw);
    if (!k) continue;
    if (t.indexOf(k) >= 0) return true;
    var kl = loose(raw);
    if (kl && tl.indexOf(kl) >= 0) return true;
  }
  return false;
}

function scopeLabel(scope, dates, now) {
  var s = scope || 'yesterday';
  if (s === 'all') return '不限时间';
  if (s === 'today') return '仅今天';
  if (s === 'yesterdayAndBefore') return '昨天及更早';
  if (s === 'date' || s === 'dateAndBefore') {
    var list = Array.isArray(dates) ? dates : parseDateList(dates, now);
    if (!list.length) return '指定日期（还没填日期）';
    var txt = list.map(function (d) { return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }).join('、');
    return s === 'date' ? ('仅 ' + txt) : (txt + ' 及更早');
  }
  return '仅“昨天”';
}

/**
 * 只看时间 + 消息预览（名字下面第二行）。职位名不参与筛选。
 * @returns {{ok: boolean, reason: string}}
 */
function matchRow(row, cfg) {
  var c = cfg || {};
  if (!row || !row.name) return { ok: false, reason: '无姓名' };
  if (!inScope(row.time, c.timeScope || 'yesterday', c.timeDates, c.now)) {
    return { ok: false, reason: '时间不符(' + (row.time || '无时间') + ')' };
  }
  var pvInc = splitKeywords(c.previewInclude);
  var pvExc = splitKeywords(c.previewExclude);

  if (!hitAny(row.preview, pvInc)) return { ok: false, reason: '消息未命中' };
  if (pvExc.length && hitAny(row.preview, pvExc)) return { ok: false, reason: '消息命中排除词' };
  return { ok: true, reason: '' };
}

function parseMessages(str) {
  return String(str == null ? '' : str)
    .split(/\n+/)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return !!s; });
}

function pickMessage(messages, index, rotate) {
  if (!messages || !messages.length) return '';
  if (!rotate) return messages[0];
  return messages[index % messages.length];
}

// #testable-exports-start
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normText: normText,
    normTime: normTime,
    startOfDay: startOfDay,
    addDays: addDays,
    dayKey: dayKey,
    parseTimeDate: parseTimeDate,
    parseDateList: parseDateList,
    isToday: isToday,
    isYesterday: isYesterday,
    isBeforeYesterday: isBeforeYesterday,
    inScope: inScope,
    splitKeywords: splitKeywords,
    squash: squash,
    stripTags: stripTags,
    loose: loose,
    hitAny: hitAny,
    scopeLabel: scopeLabel,
    matchRow: matchRow,
    parseMessages: parseMessages,
    pickMessage: pickMessage
  };
}
// #testable-exports-end
