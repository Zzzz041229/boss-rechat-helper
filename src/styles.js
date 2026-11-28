var CSS = [
  '#' + PANEL_ID + '{position:fixed;top:76px;right:16px;width:344px;z-index:2147483000;background:#fff;color:#1f2329;',
  'border:1px solid #e3e6eb;border-radius:10px;box-shadow:0 8px 28px rgba(15,23,42,.16);',
  'font:12px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;}',
  '#' + PANEL_ID + ' .wb-rc-hd{display:flex;align-items:center;gap:6px;padding:9px 12px;border-bottom:1px solid #eef0f3;',
  'font-weight:600;font-size:13px;cursor:default;}',
  '#' + PANEL_ID + ' .wb-rc-hd .wb-rc-ver{font-weight:400;color:#98a2b3;font-size:11px;}',
  '#' + PANEL_ID + ' .wb-rc-hd #wb-rc-fold{margin-left:auto;cursor:pointer;color:#98a2b3;padding:0 4px;}',
  '#' + PANEL_ID + ' .wb-rc-body{padding:10px 12px 12px;max-height:calc(100vh - 150px);overflow:auto;}',
  '#' + PANEL_ID + '.wb-rc-folded .wb-rc-body{display:none;}',
  '#' + PANEL_ID + ' .wb-rc-hint{margin:-2px 0 6px;color:#98a2b3;font-size:10.5px;line-height:1.4;}',
  '#' + PANEL_ID + ' .wb-rc-sec{margin:10px 0 6px;color:#667085;font-weight:600;font-size:11px;}',
  '#' + PANEL_ID + ' .wb-rc-row{display:flex;align-items:center;gap:6px;margin-bottom:6px;}',
  '#' + PANEL_ID + ' .wb-rc-row>label{width:64px;flex:0 0 64px;color:#475467;}',
  '#' + PANEL_ID + ' .wb-rc-row>input,#' + PANEL_ID + ' .wb-rc-row>select{flex:1;min-width:0;height:26px;padding:0 7px;',
  'border:1px solid #d9dee7;border-radius:5px;background:#fff;color:#1f2329;font:inherit;outline:none;}',
  '#' + PANEL_ID + ' .wb-rc-row>input:focus,#' + PANEL_ID + ' .wb-rc-row>select:focus{border-color:#4080ff;}',
  '#' + PANEL_ID + ' textarea{width:100%;box-sizing:border-box;padding:6px 7px;border:1px solid #d9dee7;border-radius:5px;',
  'background:#fff;color:#1f2329;font:inherit;resize:vertical;outline:none;}',
  '#' + PANEL_ID + ' textarea:focus{border-color:#4080ff;}',
  '#' + PANEL_ID + ' .wb-rc-chk{display:flex;align-items:center;gap:6px;margin:5px 0;color:#344054;}',
  '#' + PANEL_ID + ' .wb-rc-chk input{margin:0;}',
  '#' + PANEL_ID + ' details.wb-rc-adv{margin-top:8px;color:#475467;}',
  '#' + PANEL_ID + ' details.wb-rc-adv summary{cursor:pointer;font-size:11px;color:#667085;}',
  '#' + PANEL_ID + ' details.wb-rc-adv .wb-rc-row{margin-top:6px;}',
  '#' + PANEL_ID + ' .wb-rc-btns{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;}',
  '#' + PANEL_ID + ' .wb-rc-btns button{flex:1 1 calc(50% - 3px);min-width:calc(50% - 3px);height:30px;border-radius:6px;border:1px solid #d9dee7;background:#fff;',
  'color:#1f2329;font:inherit;cursor:pointer;transition:.15s;}',
  '#' + PANEL_ID + ' .wb-rc-btns button:hover{border-color:#b8c2d0;background:#f7f8fa;}',
  '#' + PANEL_ID + ' .wb-rc-btns button:disabled{opacity:.5;cursor:not-allowed;}',
  '#' + PANEL_ID + ' #wb-rc-start{background:#1677ff;border-color:#1677ff;color:#fff;}',
  '#' + PANEL_ID + ' #wb-rc-start:hover:not(:disabled){background:#0e63df;border-color:#0e63df;}',
  '#' + PANEL_ID + ' #wb-rc-stop{background:#fff;border-color:#ff7875;color:#d4380d;}',
  '#' + PANEL_ID + ' #wb-rc-stop:hover:not(:disabled){background:#fff1f0;}',
  '#' + PANEL_ID + ' .wb-rc-status{margin-top:8px;color:#475467;font-size:11px;}',
  '#' + PANEL_ID + ' .wb-rc-log{margin-top:6px;height:260px;min-height:110px;resize:vertical;overflow:auto;background:#fafbfc;border:1px solid #eef0f3;',
  'border-radius:6px;padding:6px;font:11px/1.5 Consolas,Menlo,monospace;color:#475467;white-space:pre-wrap;word-break:break-all;}',
  '#' + PANEL_ID + ' .wb-rc-log .wb-rc-line{padding:0 0 1px;}',
  '#' + PANEL_ID + ' .wb-rc-tip{margin-top:6px;color:#98a2b3;font-size:10.5px;line-height:1.45;}',
  '#wb-rc-fatal{position:fixed;left:12px;top:12px;z-index:2147483600;background:#d4380d;color:#fff;padding:10px 14px;',
  'border-radius:8px;font:12px/1.5 -apple-system,"Microsoft YaHei",sans-serif;max-width:520px;white-space:pre-wrap;}'
].join('');

function injectCSS() {
  if (document.getElementById('wb-rc-style')) return true;
  try {
    var s = document.createElement('style');
    s.id = 'wb-rc-style';
    s.textContent = CSS;
    document.head.appendChild(s);
    // 被 CSP 丢弃时 sheet 为 null
    return !!s.sheet;
  } catch (e) {
    return false;
  }
}
