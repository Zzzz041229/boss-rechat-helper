var VERSION = '1.1.1';
var STORE_KEY = 'wb_rechat_cfg_v1';
var PANEL_ID = 'wb-rechat-panel';

var DEFAULTS = {
  // today | yesterday | yesterdayAndBefore | date | dateAndBefore | all
  timeScope: 'yesterday',
  // 指定日期，支持 “2026-11-27” “11-27” “11月27日”，多个用逗号
  timeDates: '',
  previewInclude: '',
  previewExclude: '',
  messages: '',
  rotate: true,
  maxSend: 50,
  maxShow: 60,
  minDelay: 3500,
  maxDelay: 7000,
  autoScroll: true,
  previewOnly: false,
  listSelector: '',
  inputSelector: '',
  sendSelector: ''
};

function loadCfg() {
  var cfg = {};
  var k;
  for (k in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) cfg[k] = DEFAULTS[k];
  }
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      for (k in saved) {
        if (Object.prototype.hasOwnProperty.call(cfg, k)) cfg[k] = saved[k];
      }
    }
  } catch (e) {}
  return cfg;
}

function saveCfg(cfg) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
  } catch (e) {}
}
