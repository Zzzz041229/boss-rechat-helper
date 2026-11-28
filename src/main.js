function showFatal(msg) {
  var box = document.getElementById('wb-rc-fatal');
  if (!box) {
    box = document.createElement('div');
    box.id = 'wb-rc-fatal';
    box.style.cssText = 'position:fixed;left:12px;top:12px;z-index:2147483600;background:#d4380d;' +
      'color:#fff;padding:10px 14px;border-radius:8px;font:12px/1.5 sans-serif;max-width:520px;white-space:pre-wrap';
    if (document.body) document.body.appendChild(box);
  }
  box.textContent = '复聊脚本启动失败：' + msg;
}

function markTitle(suffix) {
  try {
    var base = document.title.replace(/^\[[^\]]*\]\s*/, '');
    document.title = '[' + suffix + '] ' + base;
  } catch (e) {}
}

function faceReady() {
  return new Promise(function (resolve) {
    if (document.body) return resolve(true);
    var n = 0;
    var timer = setInterval(function () {
      n++;
      if (document.body) { clearInterval(timer); resolve(true); }
      else if (n > 100) { clearInterval(timer); resolve(false); }
    }, 100);
  });
}

async function boot() {
  await faceReady();
  if (!document.body) { console.warn('[BOSS复聊] body 未就绪，放弃注入'); return; }

  if (document.getElementById(PANEL_ID)) {
    console.warn('[BOSS复聊] 已存在面板，跳过重复注入');
    return;
  }

  var cssOK = false;
  try { cssOK = injectCSS(); } catch (e) {}

  try {
    buildPanel();
    markTitle('✓复聊 v' + VERSION + (cssOK ? '' : ' 样式受限'));
    console.info('[BOSS复聊] v' + VERSION + ' 已注入：' + location.href);
  } catch (e) {
    markTitle('✓复聊 v' + VERSION + ' 失败');
    showFatal((e && e.message) || String(e));
    console.error('[BOSS复聊] 启动失败', e);
  }
}

// SPA 切换：面板被路由重渲染掉时补回来
function watchPage() {
  var lastUrl = location.href;
  setInterval(function () {
    if (document.getElementById(PANEL_ID)) {
      if (location.href !== lastUrl) lastUrl = location.href;
      return;
    }
    if (location.href !== lastUrl) lastUrl = location.href;
    if (!document.body) return;
    if (state.running) return;
    try {
      if (!injectCSS()) {}
      buildPanel();
      console.info('[BOSS复聊] 面板已重新挂载');
    } catch (e) {
      console.warn('[BOSS复聊] 重新挂载失败', e);
    }
  }, 2500);
}

boot().then(function () { watchPage(); });
