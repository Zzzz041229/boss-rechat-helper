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

function isScrollable(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.scrollHeight <= el.clientHeight + 20) return false;
  var st;
  try { st = getComputedStyle(el); } catch (e) { return false; }
  if (!/(auto|scroll|overlay)/.test(st.overflowY)) return false;
  return true;
}

function getListContainer() {
  state.containerFrom = '';
  if (state.cfg && state.cfg.listSelector) {
    try {
      var custom = document.querySelector(state.cfg.listSelector);
      if (custom) {
        var sc = custom;
        while (sc && sc !== document.body) {
          if (isScrollable(sc)) return sc;
          sc = sc.parentElement;
        }
        return custom;
      }
    } catch (e) {}
  }

  var rows = collectRows();
  var start = rows.length ? rows[0].el.parentElement : getListRoot();

  // 1) 从第一行的父节点往上找可滚动的祖先
  var el = start;
  while (el && el !== document.body && el !== document.documentElement) {
    if (isScrollable(el)) { state.containerFrom = '祖先'; return el; }
    el = el.parentElement;
  }

  // 2) 用元素命中测试从会话行中心往上找（应对滚动容器不在祖先链上的情况）
  if (rows.length) {
    try {
      var r = rows[0].el.getBoundingClientRect();
      var hit = document.elementFromPoint(r.left + Math.min(60, r.width / 2), r.top + r.height / 2);
      var h = hit;
      while (h && h !== document.body && h !== document.documentElement) {
        if (isScrollable(h)) { state.containerFrom = '命中测试'; return h; }
        h = h.parentElement;
      }
    } catch (e) {}
  }

  // 3) 在列表根节点里找内容最高的可滚动元素
  var root = getListRoot();
  if (root) {
    var best = null;
    var bestH = 0;
    var kids;
    try { kids = root.querySelectorAll('*'); } catch (e) { kids = []; }
    for (var i = 0; i < kids.length && i < 400; i++) {
      var k = kids[i];
      if (!isScrollable(k)) continue;
      if (k.scrollHeight > bestH) { bestH = k.scrollHeight; best = k; }
    }
    if (best) { state.containerFrom = '列表内查找'; return best; }
  }

  state.containerFrom = '无（改用页面滚动）';
  return null;
}

function atBottom(box) {
  return box.scrollTop + box.clientHeight >= box.scrollHeight - 8;
}

// 取当前滚动位置：有容器用容器，没有就用页面
function getScrollTop(container) {
  if (container) return container.scrollTop;
  return window.scrollY || (document.scrollingElement ? document.scrollingElement.scrollTop : 0);
}

function getScrollMax(container) {
  if (container) return Math.max(0, container.scrollHeight - container.clientHeight);
  var doc = document.scrollingElement || document.documentElement;
  return Math.max(0, doc.scrollHeight - window.innerHeight);
}

function setScrollTop(container, top) {
  if (container) { container.scrollTop = top; return; }
  window.scrollTo(0, top);
}

// 有些自绘滚动容器只认滚轮事件，scrollTop 赋值会被忽略
function wheelScroll(container, dy) {
  var target = container || getListRoot() || document.body;
  try {
    target.dispatchEvent(new WheelEvent('wheel', {
      deltaY: dy, deltaMode: 0, bubbles: true, cancelable: true, view: window
    }));
  } catch (e) {}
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

  var viewH = container ? container.clientHeight : window.innerHeight;
  var stepPx = Math.max(220, viewH * 0.75);
  log('扫描容器：' + (container
    ? ('已找到（' + state.containerFrom + '），内容 ' + Math.round(container.scrollHeight) + 'px / 可视 ' + Math.round(container.clientHeight) + 'px')
    : '未找到独立滚动列表，改用页面滚动'));

  var startTop = getScrollTop(container);
  setScrollTop(container, 0);
  await sleep(300);

  var stale = 0;
  var blind = 0;
  var lastTop = -1;
  for (var step = 0; step < 160; step++) {
    if (state.abort) break;
    var added = absorb();
    var top = getScrollTop(container);
    var max = getScrollMax(container);

    if (top >= max - 8) { log('已到列表底部（第 ' + (step + 1) + ' 屏）'); break; }
    if (!cfg.autoScroll) { log('未开启自动下滑，只读取当前屏'); break; }

    stale = added ? 0 : stale + 1;
    if (stale >= 10) { log('连续 10 屏没有新会话，停止下滑'); break; }

    setScrollTop(container, top + stepPx);
    await sleep(430);

    var top2 = getScrollTop(container);
    if (Math.abs(top2 - top) < 4) {
      // scrollTop 没生效，补发滚轮事件
      wheelScroll(container, stepPx);
      await sleep(430);
      var top3 = getScrollTop(container);
      if (Math.abs(top3 - top) < 4) {
        blind++;
        if (blind === 1) log('列表没有响应滚动（scrollTop 和滚轮都无效），继续按当前内容扫描');
        if (blind >= 3) { log('无法继续下滑，已按当前内容收集'); break; }
      } else {
        blind = 0;
      }
    } else {
      blind = 0;
    }

    if (step % 3 === 2 || added) {
      log('扫描中：第 ' + (step + 1) + ' 屏，累计 ' + out.length + ' 个会话');
    }
    lastTop = top;
  }
  absorb();
  try { setScrollTop(container, startTop); } catch (e) {}
  log('扫描结束：共收集 ' + out.length + ' 个会话');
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
  var stepPx = Math.max(220, (container ? container.clientHeight : window.innerHeight) * 0.75);
  setScrollTop(container, 0);
  await sleep(200);
  for (var step = 0; step < 120; step++) {
    if (state.abort) return null;
    var rows = collectRows();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].name !== target.name) continue;
      if (target.job && rows[i].job && rows[i].job !== target.job) continue;
      return rows[i].el;
    }
    var top = getScrollTop(container);
    if (top >= getScrollMax(container) - 8) break;
    setScrollTop(container, top + stepPx);
    await sleep(400);
    if (Math.abs(getScrollTop(container) - top) < 4) {
      wheelScroll(container, stepPx);
      await sleep(400);
      if (Math.abs(getScrollTop(container) - top) < 4) break;
    }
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
