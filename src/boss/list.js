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
  // 太远的视为虚拟列表/懒加载内容，不排除，但要有限制防止扫到整个文档
  if (r.width < 140 || r.width > 700) return false;
  if (r.height < 40 || r.height > 170) return false;
  // 会话列表在左侧列，避免把右侧聊天区的块当成会话行
  if (r.left > window.innerWidth * 0.66) return false;
  if (Math.abs(r.top) > 20000) return false;
  var txt = textOf(el);
  if (!txt) return false;
  var lines = txt.split('\n');
  var n = 0;
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].trim()) { n++; if (n >= 2) break; }
  }
  return n >= 2;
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
  var out = collectRowsIn(root);
  // 列表根节点识别错了（找得到元素但里面没有会话行）时，退回整页找
  if (!out.length && root) out = collectRowsIn(null);
  return out;
}

function collectRowsIn(root) {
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

function rowKey(r) {
  return r.fp + '|' + r.time;
}

// 内容溢出＝这一层就是滚动层。注意：overflow:hidden 的元素同样可以设置 scrollTop
function overflowsY(el) {
  if (!el || el.nodeType !== 1) return false;
  return el.scrollHeight > el.clientHeight + 4;
}

/**
 * 找到会话列表的滚动层。
 * 关键改动：不再要求 overflow 必须是 auto/scroll —— 很多自绘列表用 overflow:hidden，
 * 但 scrollTop 赋值照样有效，只按“内容是否溢出”判断才不会漏。
 */
function getListContainer(force) {
  if (!force && state.containerReady) {
    if (state._container && document.contains(state._container)) return state._container;
    if (!state._container) return null;
  }
  state.containerFrom = '';

  if (state.cfg && state.cfg.listSelector) {
    try {
      var custom = document.querySelector(state.cfg.listSelector);
      if (custom) {
        var sc = custom;
        while (sc && sc !== document.body) {
          if (overflowsY(sc)) { state.containerFrom = '自定义选择器'; return cacheContainer(sc); }
          sc = sc.parentElement;
        }
        if (overflowsY(custom)) { state.containerFrom = '自定义选择器'; return cacheContainer(custom); }
      }
    } catch (e) {}
  }

  var rows = collectRows();
  var start = rows.length ? rows[0].el.parentElement : getListRoot();

  // 1) 从第一行的父节点往上找第一个内容溢出的祖先（最内层溢出的就是滚动层）
  var el = start;
  while (el && el !== document.body && el !== document.documentElement) {
    if (overflowsY(el)) { state.containerFrom = '溢出的祖先'; return cacheContainer(el); }
    el = el.parentElement;
  }

  // 2) 用元素命中测试从会话行中心往上找（应对滚动层不在祖先链上的情况）
  if (rows.length) {
    try {
      var r = rows[0].el.getBoundingClientRect();
      var hit = document.elementFromPoint(r.left + Math.min(60, r.width / 2), r.top + r.height / 2);
      var h = hit;
      while (h && h !== document.body && h !== document.documentElement) {
        if (overflowsY(h)) { state.containerFrom = '命中测试'; return cacheContainer(h); }
        h = h.parentElement;
      }
    } catch (e) {}
  }

  // 3) 全页扫一遍内容最高的溢出元素（限制在左半屏，避免命中聊天区）
  var all;
  try { all = document.querySelectorAll('div'); } catch (e) { all = []; }
  var best = null;
  var bestH = 0;
  var limit = Math.min(all.length, 4000);
  for (var i = 0; i < limit; i++) {
    var k = all[i];
    if (!overflowsY(k)) continue;
    var kr = k.getBoundingClientRect();
    if (kr.width < 180) continue;
    if (kr.left > window.innerWidth * 0.66) continue;
    if (k.scrollHeight > bestH) { bestH = k.scrollHeight; best = k; }
  }
  if (best) { state.containerFrom = '全页查找'; return cacheContainer(best); }

  state.containerFrom = '无（用浏览器原生滚动）';
  state.containerReady = true;
  state._container = null;
  return null;
}

function cacheContainer(el) {
  state._container = el;
  state.containerReady = true;
  return el;
}

function getScrollTop(container) {
  if (container) return container.scrollTop;
  return window.scrollY || (document.scrollingElement ? document.scrollingElement.scrollTop : 0);
}

/**
 * 滚动指纹：只要「行集合」或「首/末行在视口里的位置」有变化，就说明真的滚动了。
 * 这套判断和具体是哪个元素在滚无关，因此不用先猜容器也能验证滚动生效。
 */
function scrollFingerprint() {
  var rows = collectRows();
  if (!rows.length) return 'none';
  var first = rows[0];
  var last = rows[rows.length - 1];
  var ft = Math.round(first.el.getBoundingClientRect().top);
  var lt = Math.round(last.el.getBoundingClientRect().top);
  return rows.length + '|' + first.fp + '@' + ft + '|' + last.fp + '@' + lt;
}

// 让浏览器自己把最后/第一行滚进视野：不管滚动层在哪一层，原生都处理得了
function nudgeByRow(rows, dir) {
  if (!rows.length) return;
  var el = dir > 0 ? rows[rows.length - 1].el : rows[0].el;
  try {
    el.scrollIntoView({ block: dir > 0 ? 'end' : 'start', inline: 'nearest', behavior: 'instant' });
  } catch (e) {
    try { el.scrollIntoView(dir > 0); } catch (e2) {}
  }
}

/**
 * 下滑一屏。三套策略依次试，任一有效即返回 true。
 * @returns {Promise<boolean>} 是否真的动了（false＝已经到底/动不了）
 */
async function scrollStep(dir) {
  dir = dir || 1;
  var rows = collectRows();
  var before = scrollFingerprint();
  var container = getListContainer();
  var cTop0 = container ? container.scrollTop : 0;
  var y0 = window.scrollY || 0;
  var stepPx = Math.max(200, Math.round((container ? container.clientHeight : window.innerHeight) * 0.8));

  function movedYet() {
    if (scrollFingerprint() !== before) return true;
    if (container && Math.abs(container.scrollTop - cTop0) >= 2) return true;
    if (Math.abs((window.scrollY || 0) - y0) >= 2) return true;
    return false;
  }

  // 策略 1：浏览器原生滚动（最可靠，能穿过任意嵌套的滚动层）
  nudgeByRow(rows, dir);
  await sleep(420);
  if (movedYet()) return true;

  // 策略 2：直接写滚动层的 scrollTop
  if (container) {
    container.scrollTop = cTop0 + dir * stepPx;
    await sleep(380);
    if (movedYet()) return true;
  }

  // 策略 3：把这一行向上的每一层「内容溢出」的祖先都往下推一次（不管哪层在滚，总有一层中）
  if (rows.length) {
    var p = rows[0].el.parentElement;
    var pushed = false;
    var guard = 0;
    while (p && p !== document.body && p !== document.documentElement && guard < 20) {
      if (p.scrollHeight > p.clientHeight + 4) {
        p.scrollTop = p.scrollTop + dir * Math.max(200, Math.round(p.clientHeight * 0.8));
        pushed = true;
      }
      p = p.parentElement;
      guard++;
    }
    if (pushed) {
      await sleep(400);
      if (movedYet()) return true;
    }
  }

  // 策略 4：页面滚动
  window.scrollBy(0, dir * stepPx);
  await sleep(380);
  if (movedYet()) return true;

  // 策略 5：滚轮事件兜底（个别自绘滚动层只认这个）
  var target = container || getListRoot() || document.body;
  try {
    target.dispatchEvent(new WheelEvent('wheel', {
      deltaY: dir * stepPx, deltaMode: 0, bubbles: true, cancelable: true, view: window
    }));
  } catch (e) {}
  await sleep(420);
  return movedYet();
}

// 回到列表最顶部
async function gotoTop() {
  var container = getListContainer();
  var prev = null;
  for (var i = 0; i < 40; i++) {
    var rows = collectRows();
    if (rows.length) {
      try {
        rows[0].el.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
      } catch (e) {}
    }
    if (container) container.scrollTop = 0;
    try { window.scrollTo(0, 0); } catch (e) {}
    await sleep(260);
    var f = scrollFingerprint();
    if (f === prev) break;
    prev = f;
  }
}

/**
 * 自动下滑收集会话行。
 * 列表是无限加载的（往下永远有新内容），所以不追求“到底”，
 * 而是按「最多收集」设定的条数停：收集满 N 条就结束。
 */
async function scanAllRows() {
  var cfg = state.cfg || DEFAULTS;
  var map = {};
  var out = [];
  var container = getListContainer(true);
  var limit = Math.max(0, Number(cfg.scanLimit) || 0);

  function absorb() {
    var rows = collectRows();
    var added = 0;
    for (var i = 0; i < rows.length; i++) {
      var key = rowKey(rows[i]);
      if (map[key]) continue;
      map[key] = 1;
      out.push(rows[i]);
      added++;
    }
    state.scanned = out.length;
    updateUI();
    return added;
  }

  log('滚动方式：' + (container
    ? ('独立滚动层（' + state.containerFrom + '），内容 ' + Math.round(container.scrollHeight) +
       'px / 可视 ' + Math.round(container.clientHeight) + 'px')
    : '未找到独立滚动层，改用浏览器原生滚动'));
  log('本次最多收集 ' + (limit ? (limit + ' 条会话') : '不限（一直往下滑）'));

  await gotoTop();
  absorb();
  log('已回到列表顶部，当前 ' + out.length + ' 个会话');

  var t0 = Date.now();
  var stale = 0;
  for (var step = 0; step < 600; step++) {
    if (state.abort) break;

    if (limit && out.length >= limit) {
      log('已达到「最多收集 ' + limit + ' 条」，停止下滑');
      break;
    }
    if (!cfg.autoScroll) { log('未勾选自动下滑，只读当前屏'); break; }
    if (Date.now() - t0 > 8 * 60 * 1000) { log('下滑已超过 8 分钟，强制停止（可调小「最多收集」）'); break; }

    var moved = await scrollStep(1);
    if (!moved) { log('列表不再响应下滑（第 ' + (step + 1) + ' 屏），收集到此为止'); break; }

    var added = absorb();
    stale = added ? 0 : stale + 1;
    if (added) log('下滑第 ' + (step + 1) + ' 屏，新增 ' + added + ' 个，累计 ' + out.length + ' 个');
    else if (step % 5 === 4) log('下滑第 ' + (step + 1) + ' 屏，暂无新增（累计 ' + out.length + ' 个）');
    if (stale >= 10) { log('连续 ' + stale + ' 屏没有新会话，停止下滑'); break; }
  }
  absorb();
  log('收集结束：共 ' + out.length + ' 个会话');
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
 * 找目标会话的元素（当前屏找不到才从头滑着找）
 */
async function findRowElement(target) {
  var here = matchVisible(target);
  if (here) return here;

  await gotoTop();
  for (var step = 0; step < 200; step++) {
    if (state.abort) return null;
    var el = matchVisible(target);
    if (el) return el;
    if (!(await scrollStep(1))) break;
  }
  return matchVisible(target);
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

function shortClass(el) {
  if (!el) return '';
  var c = String(el.className || '').trim();
  if (!c) return '';
  c = c.split(/\s+/).filter(Boolean).slice(0, 3).join('.');
  return (el.tagName || '').toLowerCase() + (c ? '.' + c : '');
}

/**
 * 诊断：把滚动层、祖先链、三套策略的实测结果全打印出来。
 * 用户只要点一下「诊断滚动」并把日志发回来，就能定位到底卡在哪一层。
 */
async function diagScroll() {
  if (state.running) { log('正在执行中，先停止再诊断'); return; }
  log('———— 滚动诊断 ————');
  log('窗口：' + window.innerWidth + '×' + window.innerHeight + '，页面可滚高度 ' +
    (document.scrollingElement ? document.scrollingElement.scrollHeight : '-'));

  var rows = collectRows();
  log('识别到会话行：' + rows.length + ' 个');
  if (!rows.length) {
    log('⚠ 一个会话行都没识别到 —— 这是首要问题（不是滚动问题）。');
    log('请确认：左侧会话列表已加载出来；或把「高级设置 → 会话列表」填上列表的 css 选择器。');
  } else {
    var f = rows[0];
    log('首行：' + f.name + ' ｜时间=' + (f.time || '无') + ' ｜宽高=' +
      Math.round(f.el.getBoundingClientRect().width) + '×' + Math.round(f.el.getBoundingClientRect().height));
    var l = rows[rows.length - 1];
    log('末行：' + l.name + ' ｜时间=' + (l.time || '无'));
  }

  // 祖先链
  if (rows.length) {
    log('向上逐层检查（内容溢出＝能滚）：');
    var el = rows[0].el;
    var depth = 0;
    while (el && el !== document.documentElement && depth < 16) {
      var st;
      try { st = getComputedStyle(el); } catch (e) { st = {}; }
      var of = el.scrollHeight > el.clientHeight + 4;
      log('  ' + (depth === 0 ? '行→ ' : '↑ ') + shortClass(el) +
        ' ｜overflow=' + (st.overflowY || '?') +
        ' ｜内容 ' + Math.round(el.scrollHeight) + ' / 可视 ' + Math.round(el.clientHeight) +
        ' ｜scrollTop=' + Math.round(el.scrollTop) +
        (of ? '  ← 可滚' : ''));
      el = el.parentElement;
      depth++;
    }
  }

  var container = getListContainer(true);
  log('脚本选中的滚动层：' + (container
    ? (shortClass(container) + '（来源：' + state.containerFrom + '）')
    : '没有（将用浏览器原生滚动 + 页面滚动）'));

  if (!rows.length) {
    log('———— 诊断结束 ——');
    return;
  }

  // 实测三套策略
  var before = scrollFingerprint();
  var c0 = container ? container.scrollTop : 0;
  var y0 = window.scrollY || 0;
  log('测试下滑一屏…');
  var moved = await scrollStep(1);
  var c1 = container ? container.scrollTop : 0;
  var y1 = window.scrollY || 0;
  log('结果：' + (moved ? '✅ 滚动生效' : '❌ 动不了（已经到底，或列表不响应脚本滚动）') +
    ' ｜滚动层 scrollTop ' + Math.round(c0) + '→' + Math.round(c1) +
    ' ｜页面 ' + Math.round(y0) + '→' + Math.round(y1));

  var rows2 = collectRows();
  log('滚后会话行：' + rows2.length + ' 个' + (rows2.length > rows.length
    ? ('，新增 ' + (rows2.length - rows.length) + ' 个')
    : '（数量没变，如果 scrollTop 变了说明列表是虚拟滚动/懒加载）'));
  log('———— 诊断结束 ——');
}
