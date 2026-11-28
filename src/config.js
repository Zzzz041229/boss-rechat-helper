var VERSION = '1.2.1';
var STORE_KEY = 'wb_rechat_cfg_v1';
var PANEL_ID = 'wb-rechat-panel';
// 配置结构版本：升级时用来纠正老配置里的默认值
var CFG_VER = 2;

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
  // 一次最多收集多少条会话就停止下滑（列表是无限加载的，不用等它到底）；0＝一直滑
  scanLimit: 200,
  // 日志里最多列多少条；999＝基本等于全部
  maxShow: 999,
  cfgVer: CFG_VER,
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
  var savedVer = 0;
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      savedVer = Number(saved.cfgVer) || 0;
      for (k in saved) {
        if (Object.prototype.hasOwnProperty.call(cfg, k)) cfg[k] = saved[k];
      }
    }
  } catch (e) {}
  // 老配置（1.1.0/1.1.1 存过 maxShow=60）升级成“全部展示”
  if (savedVer < CFG_VER) {
    cfg.maxShow = DEFAULTS.maxShow;
    cfg.cfgVer = CFG_VER;
  }
  return cfg;
}

function saveCfg(cfg) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
  } catch (e) {}
}
