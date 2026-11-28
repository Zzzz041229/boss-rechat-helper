/**
 * 纯筛选规则：不依赖 DOM，可单测。
 * row 形状：{ name, job, preview, time }
 */

function normText(s) {
  return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function normTime(t) {
  return String(t == null ? '' : t).replace(/\s+/g, '').trim();
}

// 今天的会话：刚刚 / 09:12
function isToday(time) {
  var t = normTime(time);
  if (!t) return false;
  return t === '刚刚' || /^\d{1,2}:\d{2}$/.test(t);
}

// 昨天 / 昨天 09:12
function isYesterday(time) {
  return /^昨天/.test(normTime(time));
}

// 前天及更早：前天 / 周一 / 03-12 / 2025-03-12 / 2025年3月12日
function isBeforeYesterday(time) {
  var t = normTime(time);
  if (!t) return false;
  return /^前天/.test(t) ||
    /^周[一二三四五六日天]$/.test(t) ||
    /^\d{1,2}[-/]\d{1,2}$/.test(t) ||
    /^\d{4}[-/年]\d{1,2}/.test(t);
}

function inScope(time, scope) {
  if (scope === 'all') return true;
  if (scope === 'yesterdayAndBefore') {
    if (isYesterday(time) || isBeforeYesterday(time)) return true;
    // 无时间标记时不当作“更早”，避免误发
    return false;
  }
  return isYesterday(time);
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

function scopeLabel(scope) {
  if (scope === 'all') return '不限时间';
  if (scope === 'yesterdayAndBefore') return '昨天及更早';
  return '仅“昨天”';
}

/**
 * 只看时间 + 消息预览（名字下面第二行）。职位名不参与筛选。
 * @returns {{ok: boolean, reason: string}}
 */
function matchRow(row, cfg) {
  var c = cfg || {};
  if (!row || !row.name) return { ok: false, reason: '无姓名' };
  if (!inScope(row.time, c.timeScope || 'yesterday')) {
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
