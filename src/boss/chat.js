function isEditable(el) {
  if (!el || el.nodeType !== 1) return false;
  var tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'INPUT') return true;
  return el.isContentEditable === true || el.getAttribute('contenteditable') === 'true';
}

function getChatInput() {
  var cfg = state.cfg || DEFAULTS;
  var i;
  if (cfg.inputSelector) {
    try {
      var custom = document.querySelector(cfg.inputSelector);
      if (custom && visible(custom)) return custom;
    } catch (e) {}
  }
  var seen = [];
  var cands = [];
  for (i = 0; i < SEL.inputs.length; i++) {
    var list;
    try { list = document.querySelectorAll(SEL.inputs[i]); } catch (e) { continue; }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      if (seen.indexOf(el) >= 0) continue;
      seen.push(el);
      if (!visible(el)) continue;
      if (!isEditable(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 180 || r.height < 16) continue;
      if (r.top < window.innerHeight * 0.35) continue;
      cands.push(el);
    }
  }
  if (!cands.length) return null;
  cands.sort(function (a, b) {
    var ra = a.getBoundingClientRect();
    var rb = b.getBoundingClientRect();
    return rb.width * rb.height - ra.width * ra.height;
  });
  return cands[0];
}

function getInputText(el) {
  if (!el) return '';
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return String(el.value || '');
  return String(el.innerText || el.textContent || '');
}

function setNativeValue(el, value) {
  var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  var desc = Object.getOwnPropertyDescriptor(proto, 'value');
  if (desc && desc.set) desc.set.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function fireInput(el, data) {
  try {
    el.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: false, inputType: 'insertText', data: data || '' }));
  } catch (e) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function clearInput(el) {
  if (!el) return;
  el.focus();
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    setNativeValue(el, '');
    return;
  }
  var sel = window.getSelection();
  var range = document.createRange();
  range.selectNodeContents(el);
  sel.removeAllRanges();
  sel.addRange(range);
  var ok = false;
  try { ok = document.execCommand('delete', false, null); } catch (e) {}
  if (!ok || getInputText(el).trim()) {
    while (el.firstChild) el.removeChild(el.firstChild);
    fireInput(el, '');
  }
  var r2 = document.createRange();
  r2.selectNodeContents(el);
  r2.collapse(false);
  sel.removeAllRanges();
  sel.addRange(r2);
}

function inputHasText(el, text) {
  var now = getInputText(el).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  var want = String(text).replace(/\s+/g, ' ').trim();
  if (!want) return !now;
  return now.indexOf(want.slice(0, Math.min(12, want.length))) >= 0;
}

async function setInputText(text) {
  var el = getChatInput();
  if (!el) return { ok: false, reason: '未找到输入框' };
  try { el.click(); } catch (e) {}
  el.focus();
  clearInput(el);
  await sleep(90);

  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    setNativeValue(el, text);
    await sleep(100);
    return { ok: inputHasText(el, text), reason: 'value' };
  }

  var ok = false;
  try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
  await sleep(80);

  if (!ok || !inputHasText(el, text)) {
    var sel = window.getSelection();
    var range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    var tn = document.createTextNode(text);
    range.insertNode(tn);
    var after = document.createRange();
    after.setStartAfter(tn);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);
    fireInput(el, text);
    await sleep(120);
  }
  return { ok: inputHasText(el, text), reason: ok ? 'execCommand' : 'textNode' };
}

function isEnabled(el) {
  if (!el) return false;
  if (el.disabled) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  var cls = String(el.className || '');
  if (/(^|[\s-])disabled([\s-]|$)/.test(cls)) return false;
  var r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return false;
  return true;
}

function findSendButton() {
  var cfg = state.cfg || DEFAULTS;
  if (cfg.sendSelector) {
    try {
      var custom = document.querySelector(cfg.sendSelector);
      if (custom && visible(custom)) return custom;
    } catch (e) {}
  }
  for (var i = 0; i < SEL.sends.length; i++) {
    var list;
    try { list = document.querySelectorAll(SEL.sends[i]); } catch (e) { continue; }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      if (!visible(el)) continue;
      var t = textOf(el).replace(/\s/g, '');
      if (t && t !== SEL.sendText) continue;
      return el;
    }
  }
  var input = getChatInput();
  if (!input) return null;
  var ir = input.getBoundingClientRect();
  var round = document.querySelectorAll('button,a,div,span');
  var best = null;
  var bestScore = Infinity;
  for (var k = 0; k < round.length; k++) {
    var cand = round[k];
    if (textOf(cand).replace(/\s/g, '') !== SEL.sendText) continue;
    if (cand.children.length > 3) continue;
    if (!visible(cand)) continue;
    var r = cand.getBoundingClientRect();
    if (r.width < 26 || r.height < 16) continue;
    if (r.top < ir.top - 90) continue;
    if (r.left < ir.left - 80) continue;
    var dist = Math.abs(r.top - ir.bottom) + Math.abs(r.right - ir.right) * 0.3;
    if (dist < bestScore) { bestScore = dist; best = cand; }
  }
  return best;
}

function pressEnter(el) {
  var types = ['keydown', 'keypress', 'keyup'];
  for (var i = 0; i < types.length; i++) {
    var ev = new KeyboardEvent(types[i], {
      key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true
    });
    el.dispatchEvent(ev);
  }
}

async function clickSend() {
  var btn = null;
  var deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    btn = findSendButton();
    if (btn && isEnabled(btn)) break;
    await sleep(180);
  }
  if (btn && isEnabled(btn)) {
    try { btn.click(); } catch (e) {}
  } else {
    var input = getChatInput();
    if (!input) return { ok: false, reason: '未找到发送按钮与输入框' };
    pressEnter(input);
  }
  // 校验：输入框被清空即视为发送成功
  var wait = Date.now() + 6000;
  while (Date.now() < wait) {
    var box = getChatInput();
    if (box && !getInputText(box).trim()) return { ok: true, reason: '' };
    await sleep(220);
  }
  return { ok: false, reason: '发送后输入框未清空（可能未点中发送）' };
}

// 在聊天区顶部找会话对象的名字，确认已切换到目标会话
function findHeaderName(name, input) {
  var ir = input.getBoundingClientRect();
  var all = document.querySelectorAll('div,span,h1,h2,h3,a,em,strong');
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    if (el.children.length) continue;
    if ((el.textContent || '').trim() !== name) continue;
    var r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 8) continue;
    if (r.left < ir.left - 60) continue;
    if (r.top > ir.top - 40) continue;
    return el;
  }
  return null;
}

function hasActiveClass(el) {
  if (!el) return false;
  var re = /(active|selected|current|on\b)/i;
  if (re.test(String(el.className || ''))) return true;
  if (el.getAttribute && el.getAttribute('aria-selected') === 'true') return true;
  var p = el.parentElement;
  if (p && re.test(String(p.className || ''))) return true;
  return false;
}

async function waitForChat(name, rowEl, timeout) {
  var start = Date.now();
  var deadline = start + (timeout || 10000);
  while (Date.now() < deadline) {
    if (state.abort) return false;
    var input = getChatInput();
    if (input) {
      if (findHeaderName(name, input)) return true;
      // 头部名字可能是富文本/被截断，退化为“该行已被选中 + 输入框可用”
      if (Date.now() - start > 2600 && rowEl && hasActiveClass(rowEl)) return true;
    }
    await sleep(240);
  }
  return false;
}
