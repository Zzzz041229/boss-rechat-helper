function setHTML(el, html) {
  try {
    el.innerHTML = html;
    return el.childNodes.length > 0;
  } catch (e) {
    try {
      var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
      var box = doc.body.firstChild;
      if (!box) return false;
      while (box.firstChild) el.appendChild(box.firstChild);
      return el.childNodes.length > 0;
    } catch (e2) {
      return false;
    }
  }
}

function panelHTML() {
  return '' +
    '<div class="wb-rc-hd">' +
      '昨日会话复聊 <span class="wb-rc-ver">v' + VERSION + '</span>' +
      '<span id="wb-rc-fold" title="收起/展开">－</span>' +
    '</div>' +
    '<div class="wb-rc-body">' +
      '<div class="wb-rc-row"><label>时间范围</label>' +
        '<select id="wb-rc-scope">' +
          '<option value="today">仅今天</option>' +
          '<option value="yesterday">仅“昨天”</option>' +
          '<option value="yesterdayAndBefore">昨天及更早</option>' +
          '<option value="date">指定日期</option>' +
          '<option value="dateAndBefore">指定日期及更早</option>' +
          '<option value="all">不限（全部会话）</option>' +
        '</select>' +
      '</div>' +
      '<div class="wb-rc-row"><label>指定日期</label>' +
        '<input id="wb-rc-date" type="date">' +
        '<input id="wb-rc-dates" placeholder="或 11-27,11-26">' +
      '</div>' +
      '<div class="wb-rc-hint">选“指定日期”时生效；可点日历，也可直接填 11月27日 / 11-27，多个用逗号。</div>' +

      '<div class="wb-rc-sec">消息预览筛选（名字下面第二行，填其中一段即可）</div>' +
      '<div class="wb-rc-row"><label>消息含</label><input id="wb-rc-pvin" placeholder="如 急聘 或 单价高提供车"></div>' +
      '<div class="wb-rc-row"><label>消息排除</label><input id="wb-rc-pvex" placeholder="如 不合适"></div>' +

      '<div class="wb-rc-sec">复聊内容（每行一条，按顺序轮换）</div>' +
      '<textarea id="wb-rc-msgs" rows="4" placeholder="第一条内容&#10;第二条内容"></textarea>' +
      '<label class="wb-rc-chk"><input type="checkbox" id="wb-rc-rotate"> 多条轮换发送（不勾＝只用第一条）</label>' +

      '<div class="wb-rc-sec">执行设置</div>' +
      '<div class="wb-rc-row"><label>最多收集</label><input id="wb-rc-scan" type="number" min="0" max="9999" step="50"></div>' +
      '<div class="wb-rc-hint">列表往下是无限加载的，不用等它到底：填 200 就是「往下滑、收集满 200 条会话就停」。填 0＝一直滑。</div>' +
      '<div class="wb-rc-row"><label>最多发送</label><input id="wb-rc-max" type="number" min="1" max="999" step="1"></div>' +
      '<div class="wb-rc-row"><label>最多显示</label><input id="wb-rc-mshow" type="number" min="1" max="9999" step="1"></div>' +
      '<div class="wb-rc-hint">「最多显示」只决定日志里列多少条，<b>不影响能扫到多早</b>；扫描范围由「最多收集」决定。</div>' +
      '<div class="wb-rc-row"><label>间隔(ms)</label><input id="wb-rc-min" type="number" min="1000" max="600000" step="500">' +
        '<span>~</span><input id="wb-rc-maxd" type="number" min="1000" max="600000" step="500"></div>' +
      '<label class="wb-rc-chk"><input type="checkbox" id="wb-rc-scroll"> 自动滚动列表以收集全部会话</label>' +
      '<label class="wb-rc-chk"><input type="checkbox" id="wb-rc-preview"> 只预览不发送（先看会命中谁）</label>' +

      '<details class="wb-rc-adv"><summary>高级设置（选择器，识别不到时填）</summary>' +
        '<div class="wb-rc-row"><label>会话列表</label><input id="wb-rc-listsel" placeholder="自动识别"></div>' +
        '<div class="wb-rc-row"><label>输入框</label><input id="wb-rc-insel" placeholder="自动识别"></div>' +
        '<div class="wb-rc-row"><label>发送按钮</label><input id="wb-rc-sndsel" placeholder="自动识别"></div>' +
      '</details>' +

      '<div class="wb-rc-btns">' +
        '<button id="wb-rc-detect" type="button">检测列表</button>' +
        '<button id="wb-rc-diag" type="button">诊断滚动</button>' +
        '<button id="wb-rc-start" type="button">开始复聊</button>' +
        '<button id="wb-rc-stop" type="button" disabled>停止</button>' +
      '</div>' +
      '<div class="wb-rc-status" id="wb-rc-status">已扫描 0 · 符合 0 · 已发 0</div>' +
      '<div class="wb-rc-log" id="wb-rc-log"></div>' +
      '<div class="wb-rc-tip">流程：先把左侧列表一路下滑到底收集全部会话 → 再从顶部往下滑，滑到符合条件的人就发。只看时间 + 名字下面第二行（消息预览），关键词写其中一小段就能命中，空格差异忽略；不修改会话数据、不上传内容，配置只存本机。</div>' +
    '</div>';
}

// 把「日历选择」和「手填日期」合成一个字符串
function joinDates(picked, typed) {
  var parts = [];
  if (picked && /^\d{4}-\d{2}-\d{2}$/.test(picked)) parts.push(picked);
  String(typed || '').split(/[,，、;；\s]+/).forEach(function (s) {
    s = s.trim();
    if (s) parts.push(s);
  });
  var seen = {};
  return parts.filter(function (s) {
    if (seen[s]) return false;
    seen[s] = 1;
    return true;
  }).join(',');
}

function readInputs() {
  var cfg = state.cfg || loadCfg();
  var g = function (id) { return document.getElementById(id); };
  if (g('wb-rc-scope')) cfg.timeScope = g('wb-rc-scope').value || 'yesterday';
  cfg.timeDates = joinDates(g('wb-rc-date') ? g('wb-rc-date').value : '', g('wb-rc-dates') ? g('wb-rc-dates').value : '');
  if (g('wb-rc-pvin')) cfg.previewInclude = g('wb-rc-pvin').value.trim();
  if (g('wb-rc-pvex')) cfg.previewExclude = g('wb-rc-pvex').value.trim();
  if (g('wb-rc-msgs')) cfg.messages = g('wb-rc-msgs').value;
  if (g('wb-rc-rotate')) cfg.rotate = !!g('wb-rc-rotate').checked;
  if (g('wb-rc-max')) cfg.maxSend = clampInt(g('wb-rc-max').value, 1, 999, DEFAULTS.maxSend);
  if (g('wb-rc-scan')) cfg.scanLimit = clampInt(g('wb-rc-scan').value, 0, 9999, DEFAULTS.scanLimit);
  if (g('wb-rc-mshow')) cfg.maxShow = clampInt(g('wb-rc-mshow').value, 1, 9999, DEFAULTS.maxShow);
  if (g('wb-rc-min')) cfg.minDelay = clampInt(g('wb-rc-min').value, 1000, 600000, DEFAULTS.minDelay);
  if (g('wb-rc-maxd')) cfg.maxDelay = clampInt(g('wb-rc-maxd').value, 1000, 600000, DEFAULTS.maxDelay);
  if (cfg.maxDelay < cfg.minDelay) cfg.maxDelay = cfg.minDelay;
  if (g('wb-rc-scroll')) cfg.autoScroll = !!g('wb-rc-scroll').checked;
  if (g('wb-rc-preview')) cfg.previewOnly = !!g('wb-rc-preview').checked;
  if (g('wb-rc-listsel')) cfg.listSelector = g('wb-rc-listsel').value.trim();
  if (g('wb-rc-insel')) cfg.inputSelector = g('wb-rc-insel').value.trim();
  if (g('wb-rc-sndsel')) cfg.sendSelector = g('wb-rc-sndsel').value.trim();
  state.cfg = cfg;
  saveCfg(cfg);
  return cfg;
}

function fillInputs() {
  var cfg = state.cfg;
  var g = function (id) { return document.getElementById(id); };
  if (g('wb-rc-scope')) g('wb-rc-scope').value = cfg.timeScope;
  var dl = String(cfg.timeDates || '').split(',').filter(Boolean);
  var first = dl.length && /^\d{4}-\d{2}-\d{2}$/.test(dl[0]) ? dl[0] : '';
  if (g('wb-rc-date')) g('wb-rc-date').value = first;
  if (g('wb-rc-dates')) g('wb-rc-dates').value = dl.slice(first ? 1 : 0).join(',');
  if (g('wb-rc-pvin')) g('wb-rc-pvin').value = cfg.previewInclude;
  if (g('wb-rc-pvex')) g('wb-rc-pvex').value = cfg.previewExclude;
  if (g('wb-rc-msgs')) g('wb-rc-msgs').value = cfg.messages;
  if (g('wb-rc-rotate')) g('wb-rc-rotate').checked = !!cfg.rotate;
  if (g('wb-rc-max')) g('wb-rc-max').value = cfg.maxSend;
  if (g('wb-rc-scan')) g('wb-rc-scan').value = cfg.scanLimit;
  if (g('wb-rc-mshow')) g('wb-rc-mshow').value = cfg.maxShow;
  if (g('wb-rc-min')) g('wb-rc-min').value = cfg.minDelay;
  if (g('wb-rc-maxd')) g('wb-rc-maxd').value = cfg.maxDelay;
  if (g('wb-rc-scroll')) g('wb-rc-scroll').checked = !!cfg.autoScroll;
  if (g('wb-rc-preview')) g('wb-rc-preview').checked = !!cfg.previewOnly;
  if (g('wb-rc-listsel')) g('wb-rc-listsel').value = cfg.listSelector;
  if (g('wb-rc-insel')) g('wb-rc-insel').value = cfg.inputSelector;
  if (g('wb-rc-sndsel')) g('wb-rc-sndsel').value = cfg.sendSelector;
}

function makeDraggable(panel) {
  var head = panel.querySelector('.wb-rc-hd');
  if (!head) return;
  head.style.cursor = 'move';
  var dragging = false;
  var ox = 0;
  var oy = 0;
  head.addEventListener('mousedown', function (e) {
    if (e.target && e.target.id === 'wb-rc-fold') return;
    var r = panel.getBoundingClientRect();
    dragging = true;
    ox = e.clientX - r.left;
    oy = e.clientY - r.top;
    e.preventDefault();
  });
  document.addEventListener('mousemove', function (e) {
    if (!dragging) return;
    var x = Math.max(4, Math.min(window.innerWidth - 80, e.clientX - ox));
    var y = Math.max(4, Math.min(window.innerHeight - 40, e.clientY - oy));
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
    panel.style.right = 'auto';
  });
  document.addEventListener('mouseup', function () { dragging = false; });
}

function buildPanel() {
  var panel = document.createElement('div');
  panel.id = PANEL_ID;
  // 关键定位内联，避免样式表被 CSP 拦掉后变成一个不可见的普通块
  panel.style.position = 'fixed';
  panel.style.top = '76px';
  panel.style.right = '16px';
  panel.style.width = '344px';
  panel.style.zIndex = '2147483000';
  panel.style.background = '#fff';
  panel.style.border = '1px solid #e3e6eb';
  panel.style.borderRadius = '10px';
  panel.style.boxShadow = '0 8px 28px rgba(15,23,42,.16)';

  var built = setHTML(panel, panelHTML());
  document.body.appendChild(panel);
  if (!built) log('面板构建结果为空，请反馈');

  state.cfg = loadCfg();
  fillInputs();

  document.getElementById('wb-rc-fold').addEventListener('click', function () {
    panel.classList.toggle('wb-rc-folded');
  });
  makeDraggable(panel);
  document.getElementById('wb-rc-detect').addEventListener('click', detectList);
  document.getElementById('wb-rc-diag').addEventListener('click', diagScroll);
  document.getElementById('wb-rc-start').addEventListener('click', function () {
    if (state.running) return;
    runRechat();
  });
  document.getElementById('wb-rc-stop').addEventListener('click', stopRechat);

  var ids = ['wb-rc-scope', 'wb-rc-date', 'wb-rc-dates', 'wb-rc-pvin', 'wb-rc-pvex',
    'wb-rc-msgs', 'wb-rc-rotate', 'wb-rc-max', 'wb-rc-scan', 'wb-rc-mshow', 'wb-rc-min', 'wb-rc-maxd',
    'wb-rc-scroll', 'wb-rc-preview', 'wb-rc-listsel', 'wb-rc-insel', 'wb-rc-sndsel'];
  ids.forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', readInputs);
    if (el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'date')) {
      el.addEventListener('blur', readInputs);
    }
  });

  updateUI();
  return panel;
}
