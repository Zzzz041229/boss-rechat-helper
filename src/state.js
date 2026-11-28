var state = {
  cfg: null,
  running: false,
  abort: false,
  scanned: 0,
  matched: 0,
  sent: 0,
  skipped: 0,
  // 滚动层缓存
  _container: null,
  containerReady: false,
  containerFrom: ''
};

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function randInt(min, max) {
  var a = Number(min) || 0;
  var b = Number(max) || 0;
  if (b < a) { var t = a; a = b; b = t; }
  return Math.floor(a + Math.random() * (b - a + 1));
}

function randDelay() {
  var cfg = state.cfg || DEFAULTS;
  return randInt(cfg.minDelay, cfg.maxDelay);
}

function clampInt(value, min, max, fallback) {
  var n = parseInt(value, 10);
  if (isNaN(n)) n = fallback;
  if (n < min) n = min;
  if (n > max) n = max;
  return n;
}

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function log(msg) {
  var d = new Date();
  var line = pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) + ' ' + msg;
  try { console.log('[BOSS复聊] ' + msg); } catch (e) {}
  var box = document.getElementById('wb-rc-log');
  if (!box) return;
  var row = document.createElement('div');
  row.className = 'wb-rc-line';
  row.textContent = line;
  box.appendChild(row);
  while (box.childNodes.length > 400) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

function clearLog() {
  var box = document.getElementById('wb-rc-log');
  if (box) box.textContent = '';
}

function updateUI() {
  var el = document.getElementById('wb-rc-status');
  if (el) {
    el.textContent = '已扫描 ' + state.scanned + ' · 符合 ' + state.matched +
      ' · 已发 ' + state.sent + (state.skipped ? (' · 跳过 ' + state.skipped) : '');
  }
  var start = document.getElementById('wb-rc-start');
  var stop = document.getElementById('wb-rc-stop');
  if (start) {
    start.disabled = !!state.running;
    start.textContent = state.running ? '执行中…' : '开始复聊';
  }
  if (stop) stop.disabled = !state.running;
}
