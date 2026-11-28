function condSummary() {
  var cfg = state.cfg;
  var inc = splitKeywords(cfg.previewInclude);
  var exc = splitKeywords(cfg.previewExclude);
  return scopeLabel(cfg.timeScope, cfg.timeDates) +
    ' ｜消息含=' + (inc.length ? inc.join(' / ') : '不限') +
    ' ｜消息排除=' + (exc.length ? exc.join(' / ') : '无') +
    ' ｜最多发送=' + cfg.maxSend;
}

// 时间分布 + 覆盖范围，用来判断列表到底滑到了哪一天
function logCoverage(rows) {
  if (!rows.length) return '';
  var tally = {};
  rows.forEach(function (r) { var k = r.time || '无时间'; tally[k] = (tally[k] || 0) + 1; });
  var list = Object.keys(tally).map(function (k) {
    var d = parseTimeDate(k);
    return { k: k, n: tally[k], t: d ? d.getTime() : -1 };
  }).sort(function (a, b) { return b.t - a.t; });
  log('时间分布：' + list.map(function (x) { return x.k + '×' + x.n; }).join('，'));
  if (!list.length) return '';
  log('列表覆盖：最新「' + list[0].k + '」→ 最旧「' + list[list.length - 1].k + '」');
  return list[list.length - 1].k;
}

async function detectList() {
  if (state.running) { log('正在执行中，先停止再检测'); return; }
  readInputs();
  log('———— 检测 ————');
  log('当前地址：' + location.href);
  log('当前条件：' + condSummary());
  var root = getListRoot();
  log('会话列表根节点：' + (root ? ('已找到 (' + shortClass(root) + ')') : '未找到，将退化为整页识别'));

  var rows;
  if (state.cfg.autoScroll) {
    log('开始下滑收集会话（最多 ' + (state.cfg.scanLimit || '不限') + ' 条）…');
    rows = await scanAllRows();
  } else {
    rows = collectRows();
    log('当前渲染会话：' + rows.length + ' 个（未勾选自动下滑，只读当前屏）');
  }
  log('共解析会话：' + rows.length + ' 个');
  if (rows.length) {
    var noTime = rows.filter(function (r) { return !r.time; }).length;
    log('其中无时间标记：' + noTime + ' 个' + (noTime ? '（不会被处理）' : ''));
    log('首个会话解析原文：' + rows[0].raw.slice(0, 110));
    logCoverage(rows);
  }

  var input = getChatInput();
  log('聊天输入框：' + (input ? ('已找到 <' + input.tagName.toLowerCase() + '>') : '未找到（先点开一个会话再看）'));
  var send = findSendButton();
  log('发送按钮：' + (send ? ('已找到「' + textOf(send) + '」' + (isEnabled(send) ? ' 可点' : ' 当前不可点(输入框为空时正常)')) : '未找到'));

  var kws = splitKeywords(state.cfg.previewInclude);
  var hit = 0;
  var miss = {};
  var shown = Math.min(Math.max(1, state.cfg.maxShow || 999), rows.length);
  rows.slice(0, shown).forEach(function (r, i) {
    var m = matchRow(r, state.cfg);
    if (m.ok) hit++;
    else miss[m.reason] = (miss[m.reason] || 0) + 1;
    log('  #' + (i + 1) + ' ' + r.name + ' ｜时间=' + (r.time || '-') +
      ' ｜消息=' + (r.preview || '-') +
      ' ｜' + (m.ok ? '✅命中' : '✖' + m.reason));
    if (!m.ok && m.reason === '消息未命中' && kws.length) {
      log('      ↳ 实际比对文本：「' + loose(r.preview).slice(0, 46) + '」');
      log('      ↳ 关键词归一化：「' + kws.map(function (k) { return loose(k); }).join(' / ') + '」');
    }
  });
  if (rows.length > shown) {
    log('  …其余 ' + (rows.length - shown) + ' 个未展示（「最多显示」当前为 ' + state.cfg.maxShow + '，调大即可全部列出）');
  }
  log('展示 ' + shown + ' 个中命中 ' + hit + ' 个');
  var mk = Object.keys(miss).sort(function (a, b) { return miss[b] - miss[a]; });
  if (mk.length) log('未命中分类：' + mk.map(function (k) { return k + ' ' + miss[k]; }).join('，'));
  if (!hit) log('提示：点「诊断滚动」可以看到列表到底滑到了哪里、滚动层是否响应。');
}

/**
 * 主流程（按你说的两步走）：
 *   1. 先把左侧列表一路下滑到底，把全部会话信息收集下来
 *   2. 再从顶部往下滑，滑到符合条件的会话就发，发完继续往下，直到发够/到底
 */
async function runRechat() {
  if (state.running) return;
  readInputs();
  var cfg = state.cfg;

  var messages = parseMessages(cfg.messages);
  if (!messages.length) {
    log('请先填写复聊内容（每行一条）');
    return;
  }
  if ((cfg.timeScope === 'date' || cfg.timeScope === 'dateAndBefore') && !parseDateList(cfg.timeDates).length) {
    log('时间范围选了“指定日期”，但日期是空的：请点日历选一天，或填 11月27日 / 11-27');
    return;
  }
  if (!getChatInput()) {
    log('未找到聊天输入框，请先点开任意一个会话确认界面正常');
    return;
  }

  state.running = true;
  state.abort = false;
  state.scanned = 0;
  state.matched = 0;
  state.sent = 0;
  state.skipped = 0;
  updateUI();

  // ===== 第 1 步：全量下滑收集 =====
  log('① 开始下滑收集（最多 ' + (cfg.scanLimit || '不限') + ' 条）：' + condSummary());
  var rows;
  try {
    rows = await scanAllRows();
  } catch (e) {
    log('扫描中断：' + ((e && e.message) || e));
    state.running = false;
    updateUI();
    return;
  }
  if (state.abort) { finish('已停止'); return; }

  state.scanned = rows.length;
  var targets = [];
  var reasons = {};
  for (var i = 0; i < rows.length; i++) {
    var m = matchRow(rows[i], cfg);
    if (m.ok) targets.push(rows[i]);
    else reasons[m.reason] = (reasons[m.reason] || 0) + 1;
  }
  state.matched = targets.length;
  updateUI();
  log('① 收集完成：共 ' + rows.length + ' 个会话，符合条件 ' + targets.length + ' 个');
  var rejKeys = Object.keys(reasons).sort(function (a, b) { return reasons[b] - reasons[a]; });
  if (rejKeys.length) {
    log('未命中原因：' + rejKeys.slice(0, 6).map(function (k) { return k + ' ' + reasons[k]; }).join('，'));
  }
  var oldestLabel = logCoverage(rows);

  if (!targets.length) {
    if (cfg.timeScope === 'date' || cfg.timeScope === 'dateAndBefore') {
      log('结论：这 ' + rows.length + ' 个会话里没有「' + scopeLabel(cfg.timeScope, cfg.timeDates) + '」的记录' +
        (oldestLabel ? '，列表最旧只到「' + oldestLabel + '」' : ''));
      log('如果想扫到更早的：把「最多收集」调大（当前 ' + (cfg.scanLimit || '不限') + '）再跑一次，' +
        '脚本会往下滑更多条。');
    } else {
      log('提示：可先把「消息含」清空再跑一次，确认是关键词问题还是时间问题');
    }
    finish('没有符合条件的会话');
    return;
  }

  if (cfg.previewOnly) {
    var show = Math.min(cfg.maxShow, targets.length);
    targets.slice(0, show).forEach(function (t, idx) {
      log('  ' + (idx + 1) + '. ' + t.name + ' ｜' + (t.time || '-') + ' ｜' + (t.preview || '-'));
    });
    if (targets.length > show) {
      log('  …其余 ' + (targets.length - show) + ' 个未显示（“最多显示”当前为 ' + cfg.maxShow + '，可调大）');
    }
    finish('预览模式结束，未发送任何消息');
    return;
  }

  // ===== 第 2 步：从顶部往下滑，逐个发送 =====
  var cap = Math.min(cfg.maxSend, targets.length);
  log('② 回到列表顶部，开始下滑发送：计划 ' + cap + ' 个，间隔 ' + cfg.minDelay + '-' + cfg.maxDelay + 'ms');
  await gotoTop();

  var sentKeys = {};
  var sentIndex = 0;
  for (var t = 0; t < targets.length; t++) {
    if (state.abort) break;
    if (state.sent >= cap) break;
    var target = targets[t];
    if (sentKeys[target.fp]) continue;

    log('下滑查找（' + (t + 1) + '/' + targets.length + '）：' + target.name + '｜' + (target.time || '-'));
    var el = await findRowElement(target);
    if (!el) {
      state.skipped++;
      log('滑到底也没找到这一行，跳过：' + target.name);
      updateUI();
      continue;
    }

    try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
    await sleep(240);
    realClick(el);

    var switched = await waitForChat(target.name, el, 10000);
    if (!switched) {
      var inner = el.querySelector('[class*="name"],[class*="Name"]') || el.querySelector('img');
      if (inner) {
        log('头部名字未确认，二次点击姓名/头像：' + target.name);
        realClick(inner);
        switched = await waitForChat(target.name, el, 7000);
      }
    }
    if (!switched) { state.skipped++; log('切换会话超时，跳过：' + target.name); updateUI(); continue; }
    await sleep(420);
    if (state.abort) break;

    var msg = pickMessage(messages, sentIndex, cfg.rotate);
    var typed = await setInputText(msg);
    if (!typed.ok) { state.skipped++; log('填写内容失败(' + typed.reason + ')：' + target.name); updateUI(); continue; }
    await sleep(260);

    var res = await clickSend();
    if (!res.ok) { state.skipped++; log('发送失败(' + res.reason + ')：' + target.name); updateUI(); continue; }

    state.sent++;
    sentIndex++;
    sentKeys[target.fp] = 1;
    log('已发送 ' + state.sent + '/' + cap + '：' + target.name + '（' + (target.time || '-') + '）');
    updateUI();
    if (state.sent < cap) await sleep(randDelay());
  }

  finish(state.abort ? '已停止' : '全部完成');
}

function finish(reason) {
  state.running = false;
  updateUI();
  log('———— ' + reason + '：已发 ' + state.sent + ' 个，跳过 ' + state.skipped + ' 个 ————');
}

function stopRechat() {
  if (!state.running) return;
  state.abort = true;
  log('收到停止指令，本轮结束后退出');
  updateUI();
}
