// 页面上出现的时间写法：刚刚 / 22:36 / 今天 / 昨天 / 昨天 22:36 / 前天 / 周一 / 11月27日 / 2025年11月27日 / 11-27
var TIME_RE = new RegExp('^(' +
  '刚刚|今天|昨天.*|前天.*|大前天.*|' +
  '周[一二三四五六日天]|星期[一二三四五六日天]|' +
  '\\d{1,3}(分钟|小时|秒)前|\\d{1,2}:\\d{2}|' +
  '\\d{4}年\\d{1,2}月\\d{1,2}日|\\d{1,2}月\\d{1,2}日|' +
  '\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}' +
  ')$');

function visible(el) {
  if (!el || el.nodeType !== 1) return false;
  var r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  var st;
  try { st = getComputedStyle(el); } catch (e) { return true; }
  if (st.display === 'none' || st.visibility === 'hidden') return false;
  if (st.opacity !== '' && Number(st.opacity) === 0) return false;
  return true;
}

function textOf(el) {
  if (!el) return '';
  return String(el.innerText != null ? el.innerText : el.textContent || '')
    .replace(/\u00a0/g, ' ')
    .trim();
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getListRoot() {
  var cfg = state.cfg || DEFAULTS;
  if (cfg.listSelector) {
    try {
      var custom = document.querySelector(cfg.listSelector);
      if (custom) return custom;
    } catch (e) {}
  }
  var best = null;
  var bestScore = 0;
  for (var i = 0; i < SEL.listRoots.length; i++) {
    var list;
    try { list = document.querySelectorAll(SEL.listRoots[i]); } catch (e) { continue; }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      if (!visible(el)) continue;
      var score = el.getBoundingClientRect().height;
      if (score > bestScore) { bestScore = score; best = el; }
    }
  }
  return best;
}

// 找出这一行里的时间文本（最内层、靠右）
function findTimeEl(row) {
  var rowRect = row.getBoundingClientRect();
  var all = row.querySelectorAll('*');
  var hit = null;
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    if (el.children.length) continue;
    var t = (el.textContent || '').trim();
    if (!t || t.length > 14) continue;
    if (!TIME_RE.test(t)) continue;
    var r = el.getBoundingClientRect();
    if (r.left < rowRect.left + rowRect.width * 0.5) continue;
    hit = el;
  }
  return hit;
}

function looksLikeRow(el) {
  if (!el || el.nodeType !== 1) return false;
  var r = el.getBoundingClientRect();
  if (r.width < 160 || r.width > 620) return false;
  if (r.height < 44 || r.height > 130) return false;
  // 会话列表在左侧列，避免把右侧聊天区的块当成会话行
  if (r.left > window.innerWidth * 0.66) return false;
  var hasAvatar = !!el.querySelector('img') ||
    !!el.querySelector('[class*="avatar"],[class*="Avatar"]');
  if (!hasAvatar) return false;
  var txt = textOf(el);
  if (!txt) return false;
  var lines = txt.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  return lines.length >= 2;
}

function parseRow(el) {
  var rect = el.getBoundingClientRect();
  var lines = textOf(el).split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  var timeEl = findTimeEl(el);
  var time = timeEl ? (timeEl.textContent || '').trim() : '';
  if (time) {
    lines = lines.filter(function (s) { return s !== time; });
    var re = new RegExp('\\s*' + escapeRe(time) + '$');
    if (lines.length) lines[0] = lines[0].replace(re, '').trim();
  }
  var name = lines[0] || '';
  var sub = lines.slice(1).filter(Boolean);
  var job = sub[0] || '';
  var preview = sub.slice(1).join(' ');
  return {
    el: el,
    name: name,
    job: job,
    preview: preview,
    time: time,
    raw: lines.join(' | '),
    top: rect.top,
    fp: name + '|' + job
  };
}

// 当前渲染出来的会话行
function collectRows() {
  var root = getListRoot();
  var scope = root || document.body;
  var all;
  try { all = scope.querySelectorAll('div,li,a'); } catch (e) { return []; }
  var cands = [];
  var i;
  for (i = 0; i < all.length; i++) {
    if (looksLikeRow(all[i])) cands.push(all[i]);
  }
  // 只保留最内层（不包含其它候选）
  var inner = [];
  for (i = 0; i < cands.length; i++) {
    var el = cands[i];
    var containsOther = false;
    for (var j = 0; j < cands.length; j++) {
      if (cands[j] !== el && el.contains(cands[j])) { containsOther = true; break; }
    }
    if (!containsOther) inner.push(el);
  }
  var rows = inner.map(parseRow).filter(function (r) { return !!r.name; });
  rows.sort(function (a, b) { return a.top - b.top; });
  // 去重
  var seen = {};
  var out = [];
  for (i = 0; i < rows.length; i++) {
    var key = rows[i].fp + '|' + rows[i].time;
    if (seen[key]) continue;
    seen[key] = 1;
    out.push(rows[i]);
  }
  return out;
}

function getListContainer() {
  if (state.cfg && state.cfg.listSelector) {
    try {
      var custom = document.querySelector(state.cfg.listSelector);
      if (custom) {
        var sc = custom;
        while (sc && sc !== document.body) {
          var st = getComputedStyle(sc);
          if (/(auto|scroll)/.test(st.overflowY) && sc.scrollHeight > sc.clientHeight + 20) return sc;
          sc = sc.parentElement;
        }
        return custom;
      }
    } catch (e) {}
  }
  var rows = collectRows();
  var start = rows.length ? rows[0].el.parentElement : getListRoot();
  var el = start;
  while (el && el !== document.body && el !== document.documentElement) {
    var st2;
    try { st2 = getComputedStyle(el); } catch (e) { break; }
    if (/(auto|scroll)/.test(st2.overflowY) && el.scrollHeight > el.clientHeight + 20) return el;
    el = el.parentElement;
  }
  return start || null;
}

function atBottom(box) {
  return box.scrollTop + box.clientHeight >= box.scrollHeight - 8;
}

/**
 * 自动滚动把整个会话列表扫一遍，返回去重后的行数据（不含元素依赖）
 */
async function scanAllRows() {
  var cfg = state.cfg || DEFAULTS;
  var map = {};
  var out = [];
  var container = getListContainer();

  function absorb() {
    var rows = collectRows();
    var added = 0;
    for (var i = 0; i < rows.length; i++) {
      var key = rows[i].fp + '|' + rows[i].time;
      if (map[key]) continue;
      map[key] = 1;
      out.push(rows[i]);
      added++;
    }
    state.scanned = out.length;
    updateUI();
    return added;
  }

  if (!container) {
    absorb();
    return out;
  }

  var startTop = container.scrollTop;
  container.scrollTop = 0;
  await sleep(260);

  var stale = 0;
  for (var step = 0; step < 90; step++) {
    if (state.abort) break;
    var added = absorb();
    if (atBottom(container)) break;
    if (!cfg.autoScroll) break;
    stale = added ? 0 : stale + 1;
    if (stale >= 6) break;
    container.scrollTop = container.scrollTop + Math.max(200, container.clientHeight * 0.75);
    await sleep(420);
  }
  absorb();
  try { container.scrollTop = startTop; } catch (e) {}
  return out;
}

function matchVisible(target) {
  var rows = collectRows();
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].name !== target.name) continue;
    if (target.job && rows[i].job && rows[i].job !== target.job) continue;
    return rows[i].el;
  }
  return null;
}

/**
 * 在当前列表里找到目标会话的元素（会边滚动边找）
 */
async function findRowElement(target) {
  // 先在当前视口找，避免每次发送都跳回列表顶部
  var here = matchVisible(target);
  if (here) return here;

  var container = getListContainer();
  if (container) {
    try { container.scrollTop = 0; } catch (e) {}
    await sleep(180);
  }
  for (var step = 0; step < 90; step++) {
    if (state.abort) return null;
    var rows = collectRows();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].name !== target.name) continue;
      if (target.job && rows[i].job && rows[i].job !== target.job) continue;
      return rows[i].el;
    }
    if (!container || atBottom(container)) break;
    container.scrollTop = container.scrollTop + Math.max(200, container.clientHeight * 0.75);
    await sleep(380);
  }
  var rows2 = collectRows();
  for (var j = 0; j < rows2.length; j++) {
    if (rows2[j].name === target.name) return rows2[j].el;
  }
  return null;
}

// 模拟完整鼠标序列，React 绑在 mousedown 上时也能触发
function realClick(el) {
  if (!el) return;
  try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
  var r = el.getBoundingClientRect();
  var x = r.left + r.width / 2;
  var y = r.top + r.height / 2;
  var types = ['mousedown', 'mouseup', 'click'];
  for (var i = 0; i < types.length; i++) {
    try {
      el.dispatchEvent(new MouseEvent(types[i], {
        bubbles: true, cancelable: true, view: window,
        clientX: x, clientY: y, button: 0
      }));
    } catch (e) {}
  }
}
